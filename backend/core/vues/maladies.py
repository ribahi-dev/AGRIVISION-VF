"""Fiches maladies (F5)."""
from django.http import Http404
from django.shortcuts import get_object_or_404
from rest_framework import serializers
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from ..bases import mongo
from ..champs import langue_demandee
from ..droits import EstAdministrateur
from ..fiches import lire_fiche, modifier_fiche
from ..models import Maladie


class Maladies(APIView):
    def get(self, request):
        fiches = mongo().fiches_maladies.find(
            {"langue": langue_demandee(request)}, {"maladie_id": 1, "nom": 1}
        )
        noms = {f["maladie_id"]: f["nom"] for f in fiches}
        maladies = Maladie.objects.select_related("culture").order_by("culture__nom", "nom")
        return Response([
            {"id": m.id, "nom": noms.get(m.id, m.nom), "culture_id": m.culture_id,
             "culture": m.culture.nom, "code_classe": m.code_classe}
            for m in maladies
        ])


def liste_de_textes():
    texte = serializers.CharField(max_length=500)
    return serializers.ListField(child=texte, max_length=20, required=False)


class FicheSerializer(serializers.Serializer):
    symptomes = liste_de_textes()
    causes = liste_de_textes()
    traitements = liste_de_textes()


class DetailMaladie(APIView):
    def get_permissions(self):
        lecture = self.request.method == "GET"
        return [IsAuthenticated() if lecture else EstAdministrateur()]

    def get(self, request, id):
        maladie = get_object_or_404(Maladie.objects.select_related("culture"), id=id)
        fiche, source = lire_fiche(id, langue_demandee(request))
        if fiche is None:
            raise Http404
        return Response({**fiche, "culture": maladie.culture.nom, "source": source})

    def patch(self, request, id):
        formulaire = FicheSerializer(data=request.data)
        formulaire.is_valid(raise_exception=True)
        if not formulaire.validated_data:
            raise serializers.ValidationError("Aucune modification reçue.")
        if not modifier_fiche(id, langue_demandee(request), formulaire.validated_data):
            raise Http404
        return self.get(request, id)
