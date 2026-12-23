"""Lecture des fiches maladies : Redis d'abord, MongoDB sinon (F5)."""
import json
import logging

from django.conf import settings

from .bases import cache, mongo
from .erreurs import PANNE_REDIS

journal = logging.getLogger("core")


def cle_cache(maladie_id, langue):
    return f"fiche:{maladie_id}:{langue}"


def lire_fiche(maladie_id, langue):
    """Renvoie la fiche et sa provenance (« redis » ou « mongodb »)."""
    cle = cle_cache(maladie_id, langue)
    try:
        if texte := cache().get(cle):
            return json.loads(texte), "redis"
    except PANNE_REDIS:
        journal.warning("Redis en panne : fiche lue dans MongoDB.")
    fiche = mongo().fiches_maladies.find_one(
        {"maladie_id": maladie_id, "langue": langue}, {"_id": 0}
    )
    if fiche:
        try:
            cache().set(cle, json.dumps(fiche), ex=settings.CACHE_FICHE_SECONDES)
        except PANNE_REDIS:
            pass  # la fiche reste disponible, seulement moins vite
    return fiche, "mongodb"


def modifier_fiche(maladie_id, langue, champs):
    resultat = mongo().fiches_maladies.update_one(
        {"maladie_id": maladie_id, "langue": langue}, {"$set": champs}
    )
    try:
        cache().delete(cle_cache(maladie_id, langue))
    except PANNE_REDIS:
        # L'ancienne version peut rester visible, au plus 1 h (durée de vie du cache).
        journal.warning("Redis en panne : cache de la fiche %s non effacé.", maladie_id)
    return resultat.matched_count == 1
