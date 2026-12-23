import io
import tempfile
import uuid
from pathlib import Path
from unittest.mock import patch

from django.conf import settings
from django.db import IntegrityError, transaction
from django.utils import timezone
from PIL import Image
from redis.exceptions import ConnectionError as PanneRedis

from core import ia
from core.models import Culture, Diagnostic, Maladie, ModeleIA, Outbox

from .base import TestApi, photo, prediction


class TestDiagnostics(TestApi):
    def setUp(self):
        super().setUp()
        self.client_api = self.compte("omar")

    def envoyer(self, code, client=None, **champs):
        with patch("core.vues.diagnostics.ia.predire", return_value=prediction(code)):
            return (client or self.client_api).post("/api/scans", {"image": photo()} | champs)

    def test_trois_resultats(self):
        malade = self.envoyer("Tomato___Late_blight")
        self.assertEqual(malade.status_code, 201, malade.content)
        malade = malade.json()
        self.assertEqual(malade["resultat"], "malade")
        self.assertEqual(malade["culture"], "Tomate")
        self.assertIn("symptomes", malade["fiche"])
        saine = self.envoyer("Potato___healthy").json()
        self.assertEqual((saine["resultat"], saine["culture"]), ("saine", "Pomme de terre"))
        self.assertEqual(self.envoyer(None).json()["resultat"], "incertain")
        self.assertEqual(Outbox.objects.filter(type="journal_inference").count(), 3)

    def test_simulation_annoncee_et_stable(self):
        # Un dossier vide : c'est le cas d'un serveur sans modèle installé.
        with tempfile.TemporaryDirectory() as vide, self.settings(MODELE_DIR=Path(vide)):
            ia._charger.cache_clear()
            self.addCleanup(ia._charger.cache_clear)
            a = self.client_api.post("/api/scans", {"image": photo()}).json()
            b = self.client_api.post("/api/scans", {"image": photo()}).json()
        self.assertEqual(a["modele"], "simulation")
        self.assertTrue(a["simulation"])
        self.assertEqual(a["resultat"], b["resultat"])

    def test_modele_installe(self):
        """Le modèle livré se charge et connaît exactement les classes de PostgreSQL."""
        ia._charger.cache_clear()
        classes = {
            *Maladie.objects.values_list("code_classe", flat=True),
            *Culture.objects.values_list("code_classe_saine", flat=True),
        }
        resultat = ia.predire(Image.new("RGB", (640, 480), "green"), classes)
        self.assertNotEqual(resultat.version, ia.VERSION_SIMULATION)
        self.assertEqual(set(resultat.scores), classes | {ia.AUTRE})
        self.assertAlmostEqual(sum(resultat.scores.values()), 1, places=2)
        self.assertIsNone(resultat.code_classe)  # un fond vert uni n'est pas une plante
        reponse = self.client_api.post("/api/scans", {"image": photo()}).json()
        self.assertFalse(reponse["simulation"])

    def test_maladies_a_comparer(self):
        scores = {"Tomato___Early_blight": 0.4, "Tomato___Late_blight": 0.35,
                  "Tomato___healthy": 0.2, "Tomato___Leaf_Mold": 0.04, ia.AUTRE: 0.01}
        attendu = ["Tomato___Early_blight", "Tomato___Late_blight"]
        self.assertEqual(ia.autres_possibles(scores, None), attendu)
        self.assertEqual(ia.autres_possibles(scores, attendu[0]), attendu[1:])
        self.assertEqual(ia.autres_possibles(scores | {ia.AUTRE: 0.5}, None), [])

        hesitant = prediction(None)
        hesitant.possibles = attendu
        with patch("core.vues.diagnostics.ia.predire", return_value=hesitant):
            reponse = self.client_api.post("/api/scans", {"image": photo()}).json()
        noms = [Maladie.objects.get(code_classe=c).nom for c in attendu]
        self.assertEqual([m["nom"] for m in reponse["possibles"]], noms)

    def test_renvoi_sans_doublon(self):
        identifiant = str(uuid.uuid4())
        self.assertEqual(self.envoyer(None, id=identifiant).status_code, 201)
        self.assertEqual(self.envoyer(None, id=identifiant).status_code, 200)
        self.assertEqual(Diagnostic.objects.count(), 1)
        autre = self.compte("sara")
        self.assertEqual(self.envoyer(None, client=autre, id=identifiant).status_code, 409)

    def test_fichiers_refuses(self):
        faux = io.BytesIO(b"<?php echo 1; ?>")
        faux.name = "photo.jpg"
        self.assertEqual(self.client_api.post("/api/scans", {"image": faux}).status_code, 400)
        gif = photo(format="GIF")
        self.assertEqual(self.client_api.post("/api/scans", {"image": gif}).status_code, 400)
        with self.settings(TAILLE_IMAGE_MAX=10):
            lourde = self.client_api.post("/api/scans", {"image": photo()})
        self.assertEqual(lourde.status_code, 400)

    def test_gps_de_la_photo_efface(self):
        exif = Image.Exif()
        exif.get_ifd(0x8825)[1] = "N"
        exif[0x8825] = {1: "N", 2: (33.0, 34.0, 0.0)}
        with patch("core.vues.diagnostics.ia.predire", return_value=prediction(None)):
            self.client_api.post("/api/scans", {"image": photo(exif=exif)})
        enregistree = Image.open(settings.MEDIA_ROOT / Diagnostic.objects.get().chemin_image)
        self.assertEqual(len(enregistree.getexif()), 0)

    def test_diagnostics_prives(self):
        identifiant = self.envoyer("Tomato___Late_blight").json()["id"]
        autre = self.compte("sara")
        for url in (f"/api/scans/{identifiant}", f"/api/scans/{identifiant}/image"):
            self.assertEqual(self.client_api.get(url).status_code, 200)
            self.assertEqual(autre.get(url).status_code, 404)
        self.assertEqual(autre.get("/api/scans").json()["count"], 0)
        self.assertEqual(self.client_api.get("/api/scans").json()["count"], 1)

    def test_contrainte_de_coherence(self):
        modele = ModeleIA.objects.create(version="v")
        with self.assertRaises(IntegrityError), transaction.atomic():
            Diagnostic.objects.create(
                utilisateur=self.client_api.utilisateur, resultat="malade", modele=modele,
                chemin_image="x", confiance=0.9, date=timezone.now(),
            )


class TestFiches(TestApi):
    def test_cache_puis_modification(self):
        omar, admin = self.compte("omar"), self.compte("chef", role="administrateur")
        url = f"/api/diseases/{self.mildiou.id}"
        self.assertEqual(omar.get(url).json()["source"], "mongodb")
        self.assertEqual(omar.get(url).json()["source"], "redis")
        self.assertEqual(omar.patch(url, {"causes": ["x"]}, format="json").status_code, 403)
        self.assertEqual(admin.patch(url, {"causes": ["Pluie"]}, format="json").status_code, 200)
        self.assertEqual(omar.get(url).json()["causes"], ["Pluie"])

    def test_langue_et_panne_de_redis(self):
        omar = self.compte("omar")
        url = f"/api/diseases/{self.mildiou.id}?langue=ar"
        with patch("core.fiches.cache", side_effect=PanneRedis):
            fiche = omar.get(url).json()
        self.assertEqual((fiche["langue"], fiche["source"]), ("ar", "mongodb"))
        self.assertEqual(len(omar.get("/api/diseases").json()), 14)
        self.assertEqual(omar.get("/api/diseases/999999").status_code, 404)
