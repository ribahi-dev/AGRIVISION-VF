"""Météo de la zone et risque de mildiou (F17)."""
from rest_framework import serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from ..champs import Latitude, Longitude
from ..erreurs import ErreurApi
from ..meteo import lire_meteo


class PositionSerializer(serializers.Serializer):
    latitude = Latitude()
    longitude = Longitude()


class Meteo(APIView):
    def get(self, request):
        formulaire = PositionSerializer(data=request.query_params)
        formulaire.is_valid(raise_exception=True)
        meteo = lire_meteo(**formulaire.validated_data)
        if meteo is None:
            raise ErreurApi(503, "meteo_indisponible", "La météo est indisponible.")
        return Response(meteo)
