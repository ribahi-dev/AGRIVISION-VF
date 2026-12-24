"""Menu DEMO-NOSQL.bat. Les pannes sont essayées par le job « demo-nosql » de GitHub."""
import re
from io import StringIO
from unittest.mock import patch

from django.core.management import call_command

from core.models import Utilisateur
from core.worker import rattraper, traiter_outbox

from .base import A_5_KM, CASABLANCA, Composant, TestApi, photo, prediction


class DemoNoSQL(TestApi):
    def lancer(self, *arguments):
        sortie = StringIO()
        call_command("demo_nosql", *arguments, stdout=sortie)
        return sortie.getvalue()

    def test_comptes(self):
        premier = self.lancer("comptes")
        second = self.lancer("comptes")
        self.assertEqual(Utilisateur.objects.filter(email__endswith="@demo.ma").count(), 3)
        mot_de_passe = re.search(r"comptes : (\w+)", second)[1]
        self.assertNotIn(mot_de_passe, premier)
        reponse = self.client.post("/api/auth/login", {
            "email": "technicien@demo.ma", "mot_de_passe": mot_de_passe,
        }, content_type="application/json")
        self.assertEqual(reponse.json()["utilisateur"]["role"], "technicien")

    def test_trajet_sans_foyer(self):
        self.assertIn("Aucun foyer", self.lancer("trajet"))

    def test_trajet(self):
        auteur = self.compte("auteur")
        self.compte("voisin", zone=A_5_KM)
        with patch("core.vues.diagnostics.ia.predire",
                   return_value=prediction("Tomato___Late_blight")):
            diagnostic = auteur.post("/api/scans", {"image": photo()}).json()["id"]
        auteur.post("/api/reports", {
            "diagnostic_id": diagnostic, "latitude": CASABLANCA[0], "longitude": CASABLANCA[1],
        })
        with Composant():
            traiter_outbox()
            rattraper()
        trajet = self.lancer("trajet")
        self.assertIn("alertes_creees : True", trajet)
        self.assertIn("alerte pour le compte", trajet)
        self.assertIn("celui-ci présent", trajet)
