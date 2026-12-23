import json
from datetime import timedelta
from unittest.mock import patch

from django.utils import timezone

from core.meteo import niveau_mildiou, resumer_jours

from .base import TestApi


def heures(*jours):
    """Fabrique une réponse d'Open-Meteo. Un jour : (température, heures très humides)."""
    reponse = {"time": [], "temperature_2m": [], "relative_humidity_2m": [], "precipitation": []}
    hier = timezone.localdate() - timedelta(days=1)
    for rang, (temperature, humides) in enumerate(jours):
        for heure in range(24):
            date = hier + timedelta(days=rang)
            reponse["time"].append(f"{date.isoformat()}T{heure:02}:00")
            reponse["temperature_2m"].append(temperature + heure % 3)
            reponse["relative_humidity_2m"].append(95 if heure < humides else 60)
            reponse["precipitation"].append(0.5 if heure < 2 else 0)
    return reponse


class TestMeteo(TestApi):
    def setUp(self):
        super().setUp()
        self.amina = self.compte("amina")

    def demander(self, reponse, latitude=33.5731, longitude=-7.5898):
        options = {"side_effect": reponse} if isinstance(reponse, Exception) else {
            "return_value": reponse}
        with patch("core.meteo._telecharger", **options) as self.appel:
            return self.amina.get(
                "/api/weather", {"latitude": latitude, "longitude": longitude})

    def test_niveaux_de_risque(self):
        def niveau(*jours):
            return niveau_mildiou(resumer_jours(heures(*jours)))
        self.assertEqual(niveau((12, 8), (12, 6), (20, 0)), "eleve")
        self.assertEqual(niveau((12, 8), (20, 0), (12, 8)), "moyen")  # deux jours séparés
        self.assertEqual(niveau((12, 5), (12, 5)), "faible")  # pas assez d'heures humides
        self.assertEqual(niveau((8, 12), (8, 12)), "faible")  # trop froid

    def test_reponse_et_cache(self):
        premiere = self.demander(heures((12, 8), (13, 9), (20, 0), (21, 0), (22, 0)))
        self.assertEqual(premiere.status_code, 200, premiere.content)
        meteo = premiere.json()
        self.assertEqual((meteo["mildiou"], len(meteo["jours"])), ("eleve", 4))  # sans hier
        self.assertEqual(meteo["jours"][0], {
            "date": timezone.localdate().isoformat(), "min": 13, "max": 15, "pluie_mm": 1.0,
            "heures_humides": 9, "favorable": True})
        # Une position voisine utilise la réponse déjà reçue.
        self.assertEqual(self.demander(heures(), latitude=33.61).json(), meteo)
        self.appel.assert_not_called()

    def test_position_arrondie(self):
        """Le service extérieur reçoit une zone de 10 km, jamais la position du champ."""
        with patch("core.meteo.urllib.request.urlopen") as ouvrir:
            ouvrir.return_value.__enter__.return_value.read.return_value = json.dumps(
                {"hourly": heures((12, 0), (12, 0))})
            self.amina.get("/api/weather", {"latitude": 33.5731, "longitude": -7.5898})
        adresse = ouvrir.call_args.args[0]
        self.assertIn("latitude=33.6&longitude=-7.6&", adresse)
        self.assertNotIn("33.57", adresse)

    def test_pannes(self):
        for panne in (TimeoutError(), {"time": []}):
            reponse = self.demander(panne)
            self.assertEqual(
                (reponse.status_code, reponse.json()["erreur"]), (503, "meteo_indisponible"))
        self.assertEqual(self.amina.get("/api/weather").status_code, 400)
