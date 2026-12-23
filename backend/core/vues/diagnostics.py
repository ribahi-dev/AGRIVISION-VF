"""Envoi d'une photo et historique des diagnostics (F3, F4, F7)."""
import logging
import time
import uuid
from datetime import timedelta

from django.conf import settings
from django.db import IntegrityError, transaction
from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404
from django.utils import timezone
from PIL import Image, ImageOps, UnidentifiedImageError
from pymongo.errors import PyMongoError
from rest_framework import serializers
from rest_framework.pagination import PageNumberPagination
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from .. import expert, ia
from ..bases import mongo
from ..champs import Latitude, Longitude, langue_demandee
from ..erreurs import ErreurApi
from ..fiches import lire_fiche
from ..models import Culture, Diagnostic, Maladie, ModeleIA, Outbox

journal = logging.getLogger("core")


class DemandeSerializer(serializers.Serializer):
    id = serializers.UUIDField(required=False)
    image = serializers.FileField()
    date = serializers.DateTimeField(required=False)
    latitude = Latitude(required=False)
    longitude = Longitude(required=False)

    def validate_image(self, fichier):
        if fichier.size > settings.TAILLE_IMAGE_MAX:
            raise serializers.ValidationError("Image trop lourde (5 Mo au maximum).")
        try:
            # Le contenu est vérifié : l'extension du fichier ne prouve rien.
            image = Image.open(fichier, formats=["JPEG", "PNG", "WEBP"])
            if image.width * image.height > 40_000_000:
                raise serializers.ValidationError("Image trop grande.")
            image = ImageOps.exif_transpose(image).convert("RGB")
        except (UnidentifiedImageError, OSError, SyntaxError, ValueError) as e:
            raise serializers.ValidationError("Ce fichier n'est pas une image lisible.") from e
        image.thumbnail((1024, 1024))
        return image

    def validate(self, donnees):
        if ("latitude" in donnees) != ("longitude" in donnees):
            raise serializers.ValidationError("Latitude et longitude vont ensemble.")
        return donnees


def en_json(d):
    return {
        "id": str(d.id),
        "resultat": d.resultat,
        "maladie": d.maladie and {"id": d.maladie_id, "nom": d.maladie.nom},
        "culture": (d.maladie.culture.nom if d.maladie else d.culture and d.culture.nom),
        "confiance": round(d.confiance, 4),
        "possibles": d.possibles,
        "latitude": d.latitude,
        "longitude": d.longitude,
        "date": d.date.isoformat(),
        "modele": d.modele.version,
        # L'application doit afficher clairement qu'un résultat est simulé.
        "simulation": d.modele.version == ia.VERSION_SIMULATION,
        "complet_disponible": expert.disponible(),
    }


def avec_fiche(d, langue):
    donnees = en_json(d)
    if d.maladie_id:
        try:
            donnees["fiche"] = lire_fiche(d.maladie_id, langue)[0]
        except PyMongoError:
            # Le diagnostic est déjà enregistré : on le renvoie même sans la fiche.
            journal.warning("MongoDB en panne : diagnostic renvoyé sans fiche.")
            donnees["fiche"] = None
    return donnees


def maladie_reconnue(document):
    """Maladie de nos fiches reconnue par le diagnostic complet, ou None."""
    if not document or document["certitude"] == "faible":
        return None
    # .get : les documents plus anciens n'ont pas ce champ.
    return Maladie.objects.filter(code_classe=document.get("maladie_connue")).first()


def avec_resumes(donnees, langue):
    """Ajoute à chaque diagnostic le nom trouvé par le diagnostic complet, s'il existe."""
    try:
        documents = list(mongo().diagnostics_complets.find(
            {"diagnostic_id": {"$in": [d["id"] for d in donnees]}},
            {"diagnostic_id": 1, "langue": 1, "plante": 1, "probleme": 1, "est_une_plante": 1},
        ))
    except PyMongoError:
        return donnees  # l'historique reste lisible, sans ces noms
    # La langue demandée passe en dernier : elle remplace l'autre.
    documents.sort(key=lambda x: x["langue"] == langue)
    resumes = {
        x["diagnostic_id"]: {"plante": x["plante"], "probleme": x["probleme"]}
        for x in documents if x["est_une_plante"]
    }
    return [d | {"complet": resumes.get(d["id"])} for d in donnees]


def mes_diagnostics(request):
    # Chacun ne voit que ses propres diagnostics.
    return Diagnostic.objects.filter(utilisateur=request.user).select_related(
        "maladie__culture", "culture", "modele"
    )


class Page(PageNumberPagination):
    page_size = 50


class Diagnostics(APIView):
    parser_classes = [MultiPartParser]

    def get(self, request):
        pagination = Page()
        page = pagination.paginate_queryset(mes_diagnostics(request), request)
        return pagination.get_paginated_response(
            avec_resumes([en_json(d) for d in page], langue_demandee(request)))

    def post(self, request):
        formulaire = DemandeSerializer(data=request.data)
        formulaire.is_valid(raise_exception=True)
        d = formulaire.validated_data
        identifiant = d.get("id") or uuid.uuid4()
        if existant := self._deja_recu(request, identifiant):
            return existant

        cultures = {c.code_classe_saine: c for c in Culture.objects.all()}
        maladies = {m.code_classe: m for m in Maladie.objects.all()}
        debut = time.perf_counter()
        prediction = ia.predire(d["image"], [*cultures, *maladies])
        duree_ms = round((time.perf_counter() - debut) * 1000)

        maladie = maladies.get(prediction.code_classe)
        culture = cultures.get(prediction.code_classe)
        resultat = "malade" if maladie else "saine" if culture else "incertain"
        modele, _ = ModeleIA.objects.get_or_create(
            version=prediction.version, defaults={"precision_test": prediction.precision_test}
        )

        # Nouveau fichier JPEG : les métadonnées de la photo (dont le GPS) disparaissent.
        chemin = f"scans/{request.user.id}/{identifiant}.jpg"
        fichier = settings.MEDIA_ROOT / chemin
        fichier.parent.mkdir(parents=True, exist_ok=True)
        d["image"].save(fichier, "JPEG", quality=85)
        try:
            with transaction.atomic():
                diagnostic = Diagnostic.objects.create(
                    id=identifiant, utilisateur=request.user, resultat=resultat,
                    maladie=maladie, culture=culture, modele=modele, chemin_image=chemin,
                    confiance=prediction.confiance, latitude=d.get("latitude"),
                    possibles=[{"id": maladies[c].id, "nom": maladies[c].nom}
                               for c in prediction.possibles if c in maladies],
                    longitude=d.get("longitude"),
                    date=min(d.get("date") or timezone.now(), timezone.now()),
                )
                Outbox.objects.create(
                    type=Outbox.Type.JOURNAL_INFERENCE,
                    charge_utile={
                        "diagnostic_id": str(identifiant), "scores": prediction.scores,
                        "duree_ms": duree_ms, "version": prediction.version,
                        "date": timezone.now().isoformat(),
                    },
                )
        except IntegrityError:
            # Le même envoi est arrivé deux fois en même temps.
            if existant := self._deja_recu(request, identifiant):
                return existant
            raise
        diagnostic = mes_diagnostics(request).get(id=diagnostic.id)
        return Response(avec_fiche(diagnostic, langue_demandee(request)), status=201)

    def _deja_recu(self, request, identifiant):
        existant = Diagnostic.objects.filter(id=identifiant).only("utilisateur_id").first()
        if existant is None:
            return None
        if existant.utilisateur_id != request.user.id:
            raise ErreurApi(409, "conflit", "Cet identifiant est déjà utilisé.")
        diagnostic = mes_diagnostics(request).get(id=identifiant)
        return Response(avec_fiche(diagnostic, langue_demandee(request)))


class DetailDiagnostic(APIView):
    def get(self, request, id):
        diagnostic = get_object_or_404(mes_diagnostics(request), id=id)
        return Response(avec_fiche(diagnostic, langue_demandee(request)))


class ImageDiagnostic(APIView):
    def get(self, request, id):
        diagnostic = get_object_or_404(mes_diagnostics(request), id=id)
        fichier = settings.MEDIA_ROOT / diagnostic.chemin_image
        if not fichier.is_file():
            raise Http404
        return FileResponse(fichier.open("rb"), content_type="image/jpeg")


class DiagnosticComplet(APIView):
    """Diagnostic complet de n'importe quelle plante (F16).

    Le document est gardé dans MongoDB : sa forme suit la réponse de l'IA, et une même photo
    n'est envoyée qu'une fois par langue.
    """

    def post(self, request, id):
        diagnostic = get_object_or_404(mes_diagnostics(request), id=id)
        langue = langue_demandee(request)
        cle = {"diagnostic_id": str(id), "langue": langue}
        documents = mongo().diagnostics_complets
        if existant := documents.find_one(cle):
            return Response(self._en_json(existant))

        # L'accord est demandé par l'application, puis vérifié ici : la photo va chez un tiers.
        if request.data.get("accord") is not True:
            raise ErreurApi(400, "accord_requis", "L'accord de l'utilisateur est nécessaire.")
        depuis = timezone.now() - timedelta(days=1)
        recents = documents.count_documents(
            {"utilisateur_id": request.user.id, "date": {"$gte": depuis}})
        if recents >= settings.EXPERT_MAX_PAR_JOUR:
            raise ErreurApi(429, "complet_quota", "Limite de la journée atteinte.")
        fichier = settings.MEDIA_ROOT / diagnostic.chemin_image
        if not fichier.is_file():
            raise Http404
        contenu, modele = expert.diagnostiquer(fichier.read_bytes(), langue)
        document = cle | contenu | {
            "utilisateur_id": request.user.id, "modele": modele,
            "date": timezone.now(),
        }
        # upsert : deux demandes simultanées ne créent qu'un document.
        documents.update_one(cle, {"$setOnInsert": document}, upsert=True)
        return Response(self._en_json(documents.find_one(cle)), status=201)

    @staticmethod
    def _en_json(document):
        caches = {"_id", "utilisateur_id", "maladie_connue"}
        maladie = maladie_reconnue(document)
        return {c: v for c, v in document.items() if c not in caches} | {
            "maladie": maladie and {"id": maladie.id, "nom": maladie.nom}}
