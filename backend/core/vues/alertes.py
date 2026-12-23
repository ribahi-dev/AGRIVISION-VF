"""Alertes reçues par un agriculteur (F10)."""
from bson import ObjectId
from bson.errors import InvalidId
from django.http import Http404
from rest_framework import serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from ..bases import mongo
from .signalements import en_json as foyer_en_json
from .signalements import noms_maladies


class Alertes(APIView):
    def get(self, request):
        # Le statut du foyer est lu dans « signalements » (équivalent d'une jointure) :
        # il n'est pas recopié, donc il est toujours à jour.
        resultats = mongo().alertes.aggregate([
            {"$match": {"utilisateur_id": request.user.id}},
            {"$sort": {"date": -1}},
            {"$limit": 100},
            {"$lookup": {"from": "signalements", "localField": "signalement_uuid",
                         "foreignField": "uuid", "as": "foyer"}},
            {"$unwind": "$foyer"},
        ])
        noms = noms_maladies()
        return Response([
            {
                "id": str(a["_id"]),
                "lue": a["lue"],
                "date": a["date"].isoformat(),
                "foyer": foyer_en_json(a["foyer"], noms, request.user, round(a["distance"])),
            }
            for a in resultats
        ])


class LectureSerializer(serializers.Serializer):
    lue = serializers.BooleanField()


class DetailAlerte(APIView):
    def patch(self, request, id):
        formulaire = LectureSerializer(data=request.data)
        formulaire.is_valid(raise_exception=True)
        try:
            identifiant = ObjectId(id)
        except InvalidId as e:
            raise Http404 from e
        # Le filtre sur utilisateur_id empêche de modifier l'alerte d'un autre.
        resultat = mongo().alertes.update_one(
            {"_id": identifiant, "utilisateur_id": request.user.id},
            {"$set": {"lue": formulaire.validated_data["lue"]}},
        )
        if resultat.matched_count == 0:
            raise Http404
        return Response({"id": id, "lue": formulaire.validated_data["lue"]})
