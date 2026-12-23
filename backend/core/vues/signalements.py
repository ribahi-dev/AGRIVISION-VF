"""Signalement, carte et validation des foyers (F8, F9, F11)."""
import logging
import uuid

from django.conf import settings
from django.http import Http404
from django.shortcuts import get_object_or_404
from django.utils import timezone
from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError
from rest_framework import serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from ..bases import GEO_FOYERS, cache, mongo
from ..champs import Latitude, Longitude
from ..droits import EstTechnicien
from ..erreurs import PANNE_REDIS, ErreurApi
from ..foyers import limite_activite, publier
from ..models import Diagnostic, Maladie, Utilisateur
from .diagnostics import maladie_reconnue

journal = logging.getLogger("core")

# Un diagnostic donne au plus un signalement : l'uuid du signalement est calculé à partir
# de celui du diagnostic. Un renvoi retombe donc sur le même signalement.
ESPACE = uuid.UUID("6f0a4c52-7a0f-4d0e-9d57-3c1f0a5be001")


class NouveauSerializer(serializers.Serializer):
    diagnostic_id = serializers.UUIDField()
    latitude = Latitude()
    longitude = Longitude()
    commentaire = serializers.CharField(max_length=500, allow_blank=True, default="")


class FiltreSerializer(serializers.Serializer):
    latitude = Latitude()
    longitude = Longitude()
    rayon_km = serializers.FloatField(
        min_value=0.1, max_value=1000, default=settings.RAYON_ALERTE_KM
    )
    maladie_id = serializers.IntegerField(required=False)
    statut = serializers.ChoiceField(["en_attente", "confirme", "rejete"], required=False)


def en_json(s, noms, utilisateur, distance=None):
    longitude, latitude = s["position"]["coordinates"]
    return {
        "id": s["uuid"],
        "maladie": {"id": s["maladie_id"], "nom": noms.get(s["maladie_id"], "")},
        "latitude": latitude,
        "longitude": longitude,
        "commentaire": s.get("commentaire", ""),
        "statut": s["statut"],
        "date": s["date"].isoformat(),
        "distance_m": distance,
        # L'identité de l'auteur n'est jamais envoyée.
        "est_le_mien": s.get("utilisateur_id") == utilisateur.id,
    }


def noms_maladies():
    return dict(Maladie.objects.values_list("id", "nom"))


def avec_redis(filtre, zone):
    """GEOSEARCH donne les foyers actifs proches ; MongoDB donne leurs détails."""
    proches = cache().geosearch(
        GEO_FOYERS, longitude=zone["longitude"], latitude=zone["latitude"],
        radius=zone["rayon_km"], unit="km", withdist=True, sort="ASC", count=500,
    )
    distances = {identifiant: round(km * 1000) for identifiant, km in proches}
    filtre = filtre | {"uuid": {"$in": list(distances)}}
    trouves = [(s, distances[s["uuid"]]) for s in mongo().signalements.find(filtre)]
    return sorted(trouves, key=lambda couple: couple[1])


def avec_mongodb(filtre, zone):
    """Même recherche sans Redis, avec l'index géographique de MongoDB."""
    resultats = mongo().signalements.aggregate([
        {"$geoNear": {
            "near": {"type": "Point", "coordinates": [zone["longitude"], zone["latitude"]]},
            "distanceField": "distance", "maxDistance": zone["rayon_km"] * 1000,
            "query": filtre,
        }},
        {"$limit": 500},
    ])
    return [(s, round(s["distance"])) for s in resultats]


class Signalements(APIView):
    def get(self, request):
        formulaire = FiltreSerializer(data=request.query_params)
        formulaire.is_valid(raise_exception=True)
        zone = formulaire.validated_data
        filtre = {"date": {"$gte": limite_activite()}, "statut": {"$ne": "rejete"}}
        if "maladie_id" in zone:
            filtre["maladie_id"] = zone["maladie_id"]
        if "statut" in zone:
            filtre["statut"] = zone["statut"]
        source = "redis"
        if zone.get("statut") == "rejete":
            if request.user.role == Utilisateur.Role.AGRICULTEUR:
                raise ErreurApi(403, "interdit", "Réservé aux techniciens.")
            source = "mongodb"  # les foyers rejetés ne sont plus dans Redis
        else:
            try:
                resultats = avec_redis(filtre, zone)
            except PANNE_REDIS:
                journal.warning("Redis en panne : carte lue dans MongoDB.")
                source = "mongodb"
        if source == "mongodb":
            resultats = avec_mongodb(filtre, zone)
        noms = noms_maladies()
        return Response({
            "source": source,
            "foyers": [en_json(s, noms, request.user, distance) for s, distance in resultats],
        })

    def post(self, request):
        formulaire = NouveauSerializer(data=request.data)
        formulaire.is_valid(raise_exception=True)
        d = formulaire.validated_data
        # Vérification dans PostgreSQL avant d'écrire dans MongoDB (références croisées).
        diagnostic = get_object_or_404(
            Diagnostic, id=d["diagnostic_id"], utilisateur=request.user
        )
        maladie = diagnostic.maladie
        if diagnostic.resultat == Diagnostic.Resultat.INCERTAIN:
            # Notre modèle a hésité, mais le diagnostic complet a pu reconnaître la maladie.
            maladie = maladie_reconnue(mongo().diagnostics_complets.find_one(
                {"diagnostic_id": str(diagnostic.id)}))
        if maladie is None:
            raise ErreurApi(400, "plante_non_malade", "Seule une plante malade se signale.")
        signalement = {
            "uuid": str(uuid.uuid5(ESPACE, str(diagnostic.id))),
            "utilisateur_id": request.user.id,
            "maladie_id": maladie.id,
            "position": {"type": "Point", "coordinates": [d["longitude"], d["latitude"]]},
            "commentaire": d["commentaire"],
            "statut": "en_attente",
            "alertes_creees": False,
            "date": timezone.now(),
        }
        collection = mongo().signalements
        try:
            collection.insert_one(signalement)
            nouveau = True
        except DuplicateKeyError:
            signalement = collection.find_one({"uuid": signalement["uuid"]})
            nouveau = False
        if nouveau:
            try:
                publier(signalement["uuid"], "nouveau")
            except PANNE_REDIS:
                journal.warning("Redis en panne : le rattrapage créera les alertes.")
        reponse = en_json(signalement, noms_maladies(), request.user)
        return Response(reponse, status=201 if nouveau else 200)


class DecisionSerializer(serializers.Serializer):
    statut = serializers.ChoiceField(["confirme", "rejete"])


class DetailSignalement(APIView):
    permission_classes = [EstTechnicien]

    def patch(self, request, id):
        formulaire = DecisionSerializer(data=request.data)
        formulaire.is_valid(raise_exception=True)
        statut = formulaire.validated_data["statut"]
        signalement = mongo().signalements.find_one_and_update(
            {"uuid": str(id)}, {"$set": {"statut": statut}},
            return_document=ReturnDocument.AFTER,
        )
        if signalement is None:
            raise Http404
        try:
            publier(str(id), statut)
        except PANNE_REDIS:
            journal.warning("Redis en panne : le worker appliquera la décision plus tard.")
        return Response(en_json(signalement, noms_maladies(), request.user))
