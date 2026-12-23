"""Météo et risque de mildiou, pour prévenir avant que la maladie n'arrive.

Les prévisions viennent d'Open-Meteo. Le risque suit les « critères de Hutton », utilisés au
Royaume-Uni pour le mildiou de la pomme de terre : deux jours de suite où il fait au moins 10 °C
et où l'air reste très humide (90 % ou plus) pendant six heures.
"""
import json
import logging
import urllib.parse
import urllib.request

from django.conf import settings
from django.utils import timezone
from redis.exceptions import RedisError

from .bases import cache

journal = logging.getLogger("core")

TEMPERATURE_MIN = 10
HUMIDITE_MIN = 90
HEURES_HUMIDES_MIN = 6


def _telecharger(latitude, longitude):
    adresse = settings.METEO_URL + "?" + urllib.parse.urlencode({
        "latitude": latitude, "longitude": longitude,
        "hourly": "temperature_2m,relative_humidity_2m,precipitation",
        # Hier compte aussi : il peut être le premier des deux jours favorables.
        "past_days": 1, "forecast_days": 3, "timezone": settings.TIME_ZONE,
    })
    with urllib.request.urlopen(adresse, timeout=settings.METEO_DELAI) as reponse:
        return json.load(reponse)["hourly"]


def resumer_jours(heures):
    """Passe des valeurs heure par heure à une ligne par jour."""
    jours = {}
    for instant, temperature, humidite, pluie in zip(
            heures["time"], heures["temperature_2m"], heures["relative_humidity_2m"],
            heures["precipitation"], strict=True):
        if temperature is None or humidite is None:
            continue
        jour = jours.setdefault(instant[:10], {"temperatures": [], "humides": 0, "pluie": 0})
        jour["temperatures"].append(temperature)
        jour["humides"] += humidite >= HUMIDITE_MIN
        jour["pluie"] += pluie or 0
    return [{
        "date": date,
        "min": round(min(j["temperatures"])),
        "max": round(max(j["temperatures"])),
        "pluie_mm": round(j["pluie"], 1),
        "heures_humides": j["humides"],
        "favorable": (min(j["temperatures"]) >= TEMPERATURE_MIN
                      and j["humides"] >= HEURES_HUMIDES_MIN),
    } for date, j in jours.items()]


def niveau_mildiou(jours):
    """« eleve » : deux jours favorables de suite. « moyen » : un seul. « faible » : aucun."""
    favorables = [j["favorable"] for j in jours]
    if any(a and b for a, b in zip(favorables, favorables[1:], strict=False)):
        return "eleve"
    return "moyen" if any(favorables) else "faible"


def lire_meteo(latitude, longitude):
    """Prévisions et risque pour une zone, ou None si le service ne répond pas."""
    # Un dixième de degré, soit environ 10 km : assez pour la météo, et le service extérieur
    # ne connaît jamais la position exacte du champ.
    latitude, longitude = round(latitude, 1), round(longitude, 1)
    cle = f"meteo:{latitude}:{longitude}"
    try:
        if texte := cache().get(cle):
            return json.loads(texte)
    except RedisError:
        journal.warning("Redis en panne : météo demandée directement.")
    try:
        jours = resumer_jours(_telecharger(latitude, longitude))
    except (OSError, ValueError, KeyError, TypeError) as e:
        journal.warning("Météo indisponible : %s", type(e).__name__)
        return None
    aujourdhui = timezone.localdate().isoformat()
    meteo = {
        "mildiou": niveau_mildiou(jours),
        "jours": [j for j in jours if j["date"] >= aujourdhui],
    }
    try:
        cache().set(cle, json.dumps(meteo), ex=settings.CACHE_METEO_SECONDES)
    except RedisError:
        pass  # la météo reste disponible, seulement moins vite
    return meteo
