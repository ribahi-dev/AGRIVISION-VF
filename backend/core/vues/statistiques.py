"""Tableau de bord de l'administrateur (F13) et état du service."""
from datetime import timedelta

from django.utils import timezone
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .. import requetes
from ..bases import mongo_lecture
from ..droits import EstAdministrateur


class Sante(APIView):
    """Répond si l'API est démarrée. Ne dit rien sur les bases."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        return Response({"etat": "ok"})


class Statistiques(APIView):
    permission_classes = [EstAdministrateur]

    def get(self, request):
        depuis = timezone.now() - timedelta(weeks=12)
        statuts = mongo_lecture().signalements.aggregate(
            [{"$group": {"_id": "$statut", "total": {"$sum": 1}}}]
        )
        return Response({
            "utilisateurs": requetes.sql(
                "SELECT role, COUNT(*) AS total FROM utilisateur GROUP BY role ORDER BY role"
            ),
            "diagnostics": requetes.sql(
                "SELECT resultat, COUNT(*) AS total FROM diagnostic"
                " GROUP BY resultat ORDER BY resultat"
            ),
            "maladies_par_mois": requetes.sql(requetes.MALADIES_PAR_MOIS + " LIMIT 60"),
            "confiance_par_version": requetes.sql(requetes.CONFIANCE_PAR_VERSION),
            "foyers_par_statut": {s["_id"]: s["total"] for s in statuts},
            "foyers_par_semaine": requetes.foyers_par_semaine(depuis),
        })
