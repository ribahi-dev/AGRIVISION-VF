from unittest.mock import patch

from redis.exceptions import ConnectionError as PanneRedis
from rest_framework.test import APIClient

from core.models import Outbox, Utilisateur

from .base import CASABLANCA, MOT_DE_PASSE, TestApi


class TestCompte(TestApi):
    def inscrire(self, **champs):
        donnees = {"nom": "Amina", "email": "Amina@Test.ma", "mot_de_passe": MOT_DE_PASSE}
        return APIClient().post("/api/auth/register", donnees | champs)

    def connecter(self, mot_de_passe=MOT_DE_PASSE, email="amina@test.ma"):
        return APIClient().post(
            "/api/auth/login", {"email": email, "mot_de_passe": mot_de_passe}
        )

    def test_inscription_puis_connexion(self):
        self.assertEqual(self.inscrire().status_code, 201)
        utilisateur = Utilisateur.objects.get(email="amina@test.ma")
        self.assertNotIn(MOT_DE_PASSE, utilisateur.password)  # haché
        self.assertEqual(self.connecter().status_code, 200)

    def test_inscription_ne_permet_pas_de_choisir_son_role(self):
        reponse = self.inscrire(role="administrateur")
        self.assertEqual(reponse.json()["utilisateur"]["role"], "agriculteur")

    def test_inscription_refusee(self):
        self.inscrire()
        self.assertIn("email", self.inscrire().json()["champs"])
        faible = self.inscrire(email="b@test.ma", mot_de_passe="12345678")
        self.assertIn("mot_de_passe", faible.json()["champs"])

    def test_meme_message_si_compte_inconnu(self):
        self.inscrire()
        faux = self.connecter("mauvais")
        inconnu = self.connecter("mauvais", "inconnu@test.ma")
        self.assertEqual(faux.status_code, 401)
        self.assertEqual(faux.json(), inconnu.json())

    def test_blocage_apres_trop_de_tentatives(self):
        self.inscrire()
        for _ in range(5):
            self.assertEqual(self.connecter("mauvais").status_code, 401)
        # Même le bon mot de passe est refusé pendant le blocage.
        self.assertEqual(self.connecter().status_code, 429)
        self.assertGreater(self.admin_redis.ttl("login:amina@test.ma"), 0)

    def test_connexion_reussie_remet_le_compteur_a_zero(self):
        self.inscrire()
        for _ in range(4):
            self.connecter("mauvais")
        self.assertEqual(self.connecter().status_code, 200)
        self.assertEqual(self.connecter("mauvais").status_code, 401)

    def test_deconnexion_revoque_les_deux_jetons(self):
        client = self.compte("omar")
        refresh = {"refresh": client.session_jwt["refresh"]}
        self.assertEqual(APIClient().post("/api/auth/refresh", refresh).status_code, 200)
        self.assertEqual(client.post("/api/auth/logout", refresh).status_code, 204)
        self.assertEqual(client.get("/api/me").status_code, 401)
        self.assertEqual(APIClient().post("/api/auth/refresh", refresh).status_code, 401)

    def test_panne_de_redis(self):
        client = self.compte("omar")
        refresh = {"refresh": client.session_jwt["refresh"]}
        with patch("core.jetons.cache", side_effect=PanneRedis), \
             patch("core.vues.compte.cache", side_effect=PanneRedis):
            self.assertEqual(client.get("/api/me").status_code, 200)
            self.assertEqual(self.connecter(email="omar@test.ma").status_code, 200)
            self.assertEqual(APIClient().post("/api/auth/refresh", refresh).status_code, 503)

    def test_sans_jeton(self):
        reponse = APIClient().get("/api/me")
        self.assertEqual(reponse.status_code, 401)
        self.assertIn("erreur", reponse.json())

    def test_zone_effacee_sans_consentement(self):
        client = self.compte("omar", zone=CASABLANCA)
        self.assertEqual(Outbox.objects.filter(type="zone_alerte").count(), 1)
        profil = client.patch("/api/me", {"consentement_localisation": False}, format="json").json()
        self.assertIsNone(profil["latitude"])

    def test_latitude_seule_refusee(self):
        client = self.compte("omar")
        self.assertEqual(client.patch("/api/me", {"latitude": 33}, format="json").status_code, 400)

    def test_role_non_modifiable_par_le_profil(self):
        client = self.compte("omar")
        client.patch("/api/me", {"role": "administrateur"}, format="json")
        self.assertEqual(client.get("/api/me").json()["role"], "agriculteur")

    def test_suppression_demande_le_mot_de_passe(self):
        client = self.compte("omar")
        refus = client.delete("/api/me", {"mot_de_passe": "faux"}, format="json")
        self.assertEqual(refus.status_code, 403)
        accord = client.delete("/api/me", {"mot_de_passe": MOT_DE_PASSE}, format="json")
        self.assertEqual(accord.status_code, 204)
        self.assertEqual(client.get("/api/me").status_code, 401)

    def test_gestion_des_comptes(self):
        admin = self.compte("chef", role="administrateur")
        omar = self.compte("omar")
        url = f"/api/users/{omar.utilisateur.id}"
        self.assertEqual(omar.patch(url, {"role": "technicien"}).status_code, 403)
        self.assertEqual(omar.get("/api/users").status_code, 403)
        self.assertEqual(admin.patch(url, {"role": "technicien"}).status_code, 200)
        self.assertEqual(len(admin.get("/api/users").json()), 2)
        soi = f"/api/users/{admin.utilisateur.id}"
        self.assertEqual(admin.patch(soi, {"role": "agriculteur"}).status_code, 400)
