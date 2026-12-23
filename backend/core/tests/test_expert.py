import json
import time
import urllib.error
from unittest.mock import patch

from core import expert
from core.models import Outbox
from core.worker import effacer_compte

from .base import Composant, TestApi, photo, prediction

REPONSE = {
    "est_une_plante": True, "plante": "Rosier", "nom_scientifique": "Rosa sp.",
    "etat": "maladie", "probleme": "Maladie des taches noires", "maladie_connue": "aucune",
    "certitude": "elevee", "gravite": "moyenne",
    "resume": "Un champignon attaque les feuilles.",
    "symptomes": ["Taches noires"], "causes": ["Humidité"], "traitements": ["Couper les feuilles"],
    "prevention": ["Arroser au pied"], "autres_possibilites": [],
}
ACCORD = {"accord": True}


class TestDiagnosticComplet(TestApi):
    def setUp(self):
        super().setUp()
        self.omar = self.compte("omar")
        reglages = self.settings(GEMINI_CLE="cle-de-test", EXPERT_PAUSE=0)
        reglages.enable()
        self.addCleanup(reglages.disable)
        with patch("core.vues.diagnostics.ia.predire", return_value=prediction(None)):
            self.scan = self.omar.post("/api/scans", {"image": photo()}).json()
        self.url = f"/api/scans/{self.scan['id']}/complet"

    def demander(self, reponse=None, client=None, url=None, corps=ACCORD):
        options = {"side_effect": reponse} if isinstance(reponse, Exception) else {
            "return_value": json.dumps(reponse or REPONSE)}
        with patch("core.expert._appeler", **options) as self.appel:
            return (client or self.omar).post(url or self.url, corps, format="json")

    def test_reponse_gardee_une_fois_par_langue(self):
        self.assertTrue(self.scan["complet_disponible"])
        premiere = self.demander()
        self.assertEqual(premiere.status_code, 201, premiere.content)
        self.assertEqual(premiere.json()["plante"], "Rosier")
        self.assertNotIn("utilisateur_id", premiere.json())
        self.assertEqual(self.demander().status_code, 200)
        self.appel.assert_not_called()
        self.assertEqual(self.demander(url=self.url + "?langue=ar").status_code, 201)
        self.assertEqual(self.appel.call_args.args[1], "arabe standard simple")

    def test_accord_et_vie_privee(self):
        self.assertEqual(self.demander(corps={}).json()["erreur"], "accord_requis")
        self.appel.assert_not_called()
        self.demander()
        self.assertEqual(self.demander(client=self.compte("sara")).status_code, 404)

    def test_erreurs_du_fournisseur(self):
        quota = urllib.error.HTTPError("u", 429, "", {}, None)
        cas = [
            (quota, 429, "complet_quota"), (TimeoutError(), 502, "complet_echec"),
            ({"plante": "Rosier"}, 502, "complet_echec"),
            (REPONSE | {"etat": "parfait"}, 502, "complet_echec"),
        ]
        for reponse, code, erreur in cas:
            r = self.demander(reponse)
            self.assertEqual((r.status_code, r.json()["erreur"]), (code, erreur))
        self.assertEqual(self.admin_mongo.diagnostics_complets.count_documents({}), 0)

    def test_sans_cle_et_limite_du_jour(self):
        with self.settings(GEMINI_CLE=""):
            self.assertEqual(self.demander().json()["erreur"], "complet_inactif")
            detail = self.omar.get(f"/api/scans/{self.scan['id']}").json()
            self.assertFalse(detail["complet_disponible"])
        with self.settings(EXPERT_MAX_PAR_JOUR=0):
            self.assertEqual(self.demander().json()["erreur"], "complet_quota")

    def interroger(self, **modeles):
        """Remplace les trois modèles par des fonctions et renvoie le modèle retenu."""
        def appeler(image, langue, modele, delai):
            self.appels.append(modele)
            return modeles["m" + modele.split("-")[1].replace(".", "_")]()
        self.appels = []
        with patch("core.expert._appeler", side_effect=appeler):
            return expert.diagnostiquer(b"jpeg", "fr")[1]

    @staticmethod
    def apres(secondes):
        def repondre():
            time.sleep(secondes)
            return json.dumps(REPONSE)
        return repondre

    @staticmethod
    def refus(code):
        def repondre():
            raise urllib.error.HTTPError("u", code, "", {}, None)
        return repondre

    def test_le_plus_precis_gagne_s_il_est_rapide(self):
        with self.settings(EXPERT_PATIENCE=5):
            modele = self.interroger(
                m3_8=self.apres(0.2), m3_6=self.apres(0), m3_5=self.apres(0))
        self.assertEqual(modele, "gemini-3.8-flash")

    def test_le_rapide_gagne_si_les_autres_tardent(self):
        debut = time.monotonic()
        with self.settings(EXPERT_PATIENCE=0.2):
            modele = self.interroger(
                m3_8=self.apres(1.5), m3_6=self.apres(1.5), m3_5=self.apres(0))
        self.assertEqual(modele, "gemini-3.5-flash-lite")
        self.assertLess(time.monotonic() - debut, 1)

    def test_pas_d_attente_si_les_precis_ont_echoue(self):
        debut = time.monotonic()
        modele = self.interroger(m3_8=self.refus(503), m3_6=self.refus(429), m3_5=self.apres(0.1))
        self.assertEqual(modele, "gemini-3.5-flash-lite")
        self.assertLess(time.monotonic() - debut, 3)
        # Saturé (503) : second essai. Quota atteint (429) : inutile d'insister.
        self.assertEqual(self.appels.count("gemini-3.8-flash"), 2)
        self.assertEqual(self.appels.count("gemini-3.6-flash"), 1)

    def test_maladie_connue_signalable(self):
        """Notre modèle hésite, l'IA en ligne reconnaît le mildiou : le foyer peut être signalé."""
        def signaler():
            return self.omar.post("/api/reports", {
                "diagnostic_id": self.scan["id"], "latitude": 33.5, "longitude": -7.6})
        self.assertEqual(signaler().json()["erreur"], "plante_non_malade")
        reponse = self.demander(REPONSE | {"maladie_connue": "Tomato___Late_blight"}).json()
        self.assertEqual(reponse["maladie"]["id"], self.mildiou.id)
        self.assertNotIn("maladie_connue", reponse)
        self.assertEqual(signaler().status_code, 201)
        self.assertEqual(signaler().json()["maladie"]["id"], self.mildiou.id)

    def test_maladie_peu_sure_non_signalable(self):
        reponse = self.demander(
            REPONSE | {"maladie_connue": "Tomato___Late_blight", "certitude": "faible"})
        self.assertIsNone(reponse.json()["maladie"])

    def test_requete_envoyee(self):
        """Seules la photo et la consigne partent, et la clé n'est pas dans l'adresse."""
        contenu = {"candidates": [{"content": {"parts": [{"text": json.dumps(REPONSE)}]}}]}
        with patch("core.expert.urllib.request.urlopen") as ouvrir:
            ouvrir.return_value.__enter__.return_value.read.return_value = json.dumps(contenu)
            reponse, _ = expert.diagnostiquer(b"jpeg", "fr")
        self.assertEqual(reponse["etat"], "maladie")
        requete = ouvrir.call_args.args[0]
        self.assertNotIn("cle-de-test", requete.full_url)
        self.assertNotIn(b"omar", requete.data)
        consigne = json.loads(requete.data)["systemInstruction"]["parts"][0]["text"]
        self.assertIn("en français", consigne)

    def test_efface_avec_le_compte(self):
        self.demander()
        self.assertEqual(self.omar.delete(
            "/api/me", {"mot_de_passe": "Olivier-2027!"}, format="json").status_code, 204)
        charge = Outbox.objects.get(type="compte_supprime").charge_utile
        with Composant():
            effacer_compte(charge)
        self.assertEqual(self.admin_mongo.diagnostics_complets.count_documents({}), 0)
