"""Champs de validation communs à plusieurs routes."""
from rest_framework import serializers


class Latitude(serializers.FloatField):
    def __init__(self, **options):
        # Redis GEO n'accepte pas les latitudes au-delà de ±85°.
        super().__init__(min_value=-85, max_value=85, **options)


class Longitude(serializers.FloatField):
    def __init__(self, **options):
        super().__init__(min_value=-180, max_value=180, **options)


def langue_demandee(request):
    return "ar" if request.query_params.get("langue") == "ar" else "fr"
