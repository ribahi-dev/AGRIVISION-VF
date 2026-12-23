"""Inscription, connexion, déconnexion, profil et gestion des comptes (F1, F2, F12)."""
import logging

from django.conf import settings
from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as ErreurDjango
from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import serializers
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from ..bases import cache
from ..champs import Latitude, Longitude
from ..droits import EstAdministrateur
from ..erreurs import PANNE_REDIS, ErreurApi
from ..jetons import est_revoque, revoquer
from ..models import Outbox, Utilisateur

journal = logging.getLogger("core")


class ProfilSerializer(serializers.ModelSerializer):
    latitude = Latitude(required=False, allow_null=True)
    longitude = Longitude(required=False, allow_null=True)

    class Meta:
        model = Utilisateur
        fields = [
            "id", "nom", "email", "role", "latitude", "longitude",
            "consentement_localisation", "date_inscription",
        ]
        read_only_fields = ["email", "role", "date_inscription"]

    def validate(self, donnees):
        if ("latitude" in donnees) != ("longitude" in donnees) or (
            donnees.get("latitude") is None
        ) != (donnees.get("longitude") is None):
            raise serializers.ValidationError("Latitude et longitude vont ensemble.")
        consentement = donnees.get(
            "consentement_localisation", self.instance.consentement_localisation
        )
        if not consentement:
            # Sans consentement, aucune position n'est conservée.
            donnees |= {"latitude": None, "longitude": None}
        return donnees


class InscriptionSerializer(serializers.Serializer):
    nom = serializers.CharField(max_length=100)
    email = serializers.EmailField()
    mot_de_passe = serializers.CharField(max_length=128, trim_whitespace=False)

    def validate_email(self, email):
        email = email.lower()
        if Utilisateur.objects.filter(email=email).exists():
            raise serializers.ValidationError("Un compte existe déjà avec cet email.")
        return email

    def validate_mot_de_passe(self, valeur):
        try:
            validate_password(valeur)
        except ErreurDjango as e:
            raise serializers.ValidationError(e.messages) from e
        return valeur


def nouvelle_session(utilisateur):
    refresh = RefreshToken.for_user(utilisateur)
    return {
        "access": str(refresh.access_token),
        "refresh": str(refresh),
        "utilisateur": ProfilSerializer(utilisateur).data,
    }


class Inscription(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        formulaire = InscriptionSerializer(data=request.data)
        formulaire.is_valid(raise_exception=True)
        d = formulaire.validated_data
        # Le rôle n'est pas lu dans la demande : tout nouveau compte est agriculteur.
        utilisateur = Utilisateur.objects.create_user(d["email"], d["mot_de_passe"], nom=d["nom"])
        return Response(nouvelle_session(utilisateur), status=201)


class ConnexionSerializer(serializers.Serializer):
    email = serializers.CharField(max_length=254)
    mot_de_passe = serializers.CharField(max_length=128, trim_whitespace=False)


def compter_tentative(cle):
    """Ajoute une tentative et bloque au-delà de la limite. L'opération est atomique."""
    try:
        lot = cache().pipeline(transaction=True)
        lot.incr(cle)
        # nx : la durée est fixée à la première tentative et n'est pas prolongée ensuite.
        lot.expire(cle, settings.TENTATIVES_CONNEXION_SECONDES, nx=True)
        nombre = lot.execute()[0]
    except PANNE_REDIS:
        journal.warning("Redis en panne : tentatives de connexion non comptées.")
        return
    if nombre > settings.TENTATIVES_CONNEXION_MAX:
        raise ErreurApi(429, "trop_de_tentatives", "Trop de tentatives. Réessayez plus tard.")


class Connexion(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        formulaire = ConnexionSerializer(data=request.data)
        formulaire.is_valid(raise_exception=True)
        email = formulaire.validated_data["email"].strip().lower()
        cle = f"login:{email}"
        compter_tentative(cle)
        utilisateur = authenticate(
            request, username=email, password=formulaire.validated_data["mot_de_passe"]
        )
        if utilisateur is None:
            # Même message si l'email n'existe pas : on ne révèle pas qui a un compte.
            raise ErreurApi(401, "identifiants_invalides", "Email ou mot de passe incorrect.")
        try:
            cache().delete(cle)
        except PANNE_REDIS:
            pass  # le compteur expirera seul
        return Response(nouvelle_session(utilisateur))


def lire_refresh(request):
    try:
        return RefreshToken(str(request.data.get("refresh", "")))
    except TokenError as e:
        raise ErreurApi(401, "jeton_invalide", "Session expirée.") from e


class Renouvellement(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        refresh = lire_refresh(request)
        # Ici, une panne de Redis donne une erreur 503 : on ne prolonge jamais une session
        # sans être sûr qu'elle n'a pas été fermée. L'application réessaiera.
        if est_revoque(refresh):
            raise ErreurApi(401, "jeton_invalide", "Session terminée.")
        return Response({"access": str(refresh.access_token)})


class Deconnexion(APIView):
    def post(self, request):
        refresh = lire_refresh(request)
        if str(refresh["user_id"]) != str(request.user.id):
            raise ErreurApi(403, "interdit", "Ce jeton ne vous appartient pas.")
        revoquer(refresh)
        revoquer(request.auth)
        return Response(status=204)


class MonCompte(APIView):
    def get(self, request):
        return Response(ProfilSerializer(request.user).data)

    def patch(self, request):
        formulaire = ProfilSerializer(request.user, data=request.data, partial=True)
        formulaire.is_valid(raise_exception=True)
        with transaction.atomic():
            # Les deux écritures réussissent ensemble ou échouent ensemble.
            utilisateur = formulaire.save()
            Outbox.objects.create(
                type=Outbox.Type.ZONE_ALERTE, charge_utile={"utilisateur_id": utilisateur.id}
            )
        return Response(formulaire.data)

    def delete(self, request):
        if not request.user.check_password(str(request.data.get("mot_de_passe", ""))):
            raise ErreurApi(403, "mot_de_passe_incorrect", "Mot de passe incorrect.")
        with transaction.atomic():
            diagnostics = list(request.user.diagnostics.values_list("id", "chemin_image"))
            Outbox.objects.create(
                type=Outbox.Type.COMPTE_SUPPRIME,
                charge_utile={
                    "utilisateur_id": request.user.id,
                    "diagnostics": [str(id) for id, _ in diagnostics],
                    "images": [chemin for _, chemin in diagnostics],
                },
            )
            request.user.delete()  # supprime aussi ses diagnostics
        return Response(status=204)


class Comptes(APIView):
    """Administration : liste des comptes et changement de rôle."""

    permission_classes = [EstAdministrateur]

    def get(self, request):
        comptes = Utilisateur.objects.order_by("nom", "id")
        if recherche := request.query_params.get("q"):
            comptes = comptes.filter(email__icontains=recherche)
        return Response(list(comptes.values("id", "nom", "email", "role")[:100]))

    def patch(self, request, id):
        if id == request.user.id:
            # Évite que le dernier administrateur se retire ses propres droits.
            raise ErreurApi(400, "interdit", "Vous ne pouvez pas changer votre propre rôle.")
        role = request.data.get("role")
        if role not in Utilisateur.Role.values:
            raise ErreurApi(400, "role_invalide", "Rôle inconnu.")
        compte = get_object_or_404(Utilisateur, id=id)
        with transaction.atomic():
            compte.role = role
            compte.save(update_fields=["role"])
            # Seuls les agriculteurs reçoivent des alertes : Redis doit être mis à jour.
            Outbox.objects.create(
                type=Outbox.Type.ZONE_ALERTE, charge_utile={"utilisateur_id": compte.id}
            )
        return Response({"id": compte.id, "nom": compte.nom, "email": compte.email, "role": role})
