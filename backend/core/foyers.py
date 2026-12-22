"""Foyers : règles communes à l'API et au worker."""
import json
from datetime import timedelta

from django.conf import settings
from django.utils import timezone

from .bases import CANAL_FOYERS, cache


def limite_activite():
    """Un foyer plus ancien que cette date n'est plus actif."""
    return timezone.now() - timedelta(days=settings.DUREE_FOYER_JOURS)


def publier(uuid, evenement):
    """Prévient le worker. Lève une erreur si Redis est en panne."""
    cache().publish(CANAL_FOYERS, json.dumps({"uuid": uuid, "evenement": evenement}))
