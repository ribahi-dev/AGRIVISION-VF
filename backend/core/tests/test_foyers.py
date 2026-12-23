from datetime import timedelta
from unittest.mock import patch

from django.conf import settings
from django.db import connection
from django.utils import timezone
from redis.exceptions import ConnectionError as PanneRedis

from core import worker
from core.models import Diagnostic, Outbox

from .base import A_5_KM, CASABLANCA, MOT_DE_PASSE, RABAT, Composant, TestApi, photo, prediction


class TestFoyers(TestApi):
    def setUp(self):
        super().setUp()
        self.auteur = self.compte("auteur", zone=CASABLANCA)
        self.voisin = self.compte("voisin", zone=A_5_KM)
        self.lointain = self.compte("lointain", zone=RABAT)
        self.technicien = self.compte("tech", role="technicien")
        self.travailler(worker.traiter_outbox)

    def travailler(self, *fonctions):
        """Exécute des fonctions du worker avec les comptes du worker."""
        with Composant():
            for fonction in fonctions:
                fonction()

    def diagnostiquer(self, client=None, code="Tomato___Late_blight"):
        with patch("core.vues.diagnostics.ia.predire", return_value=prediction(code)):
            return (client or self.auteur).post("/api/scans", {"image": photo()}).json()["id"]

    def signaler(self, client=None, zone=CASABLANCA, diagnostic=None):
        client = client or self.auteur
        reponse = client.post("/api/reports", {
            "diagnostic_id": diagnostic or self.diagnostiquer(client),
            "latitude": zone[0], "longitude": zone[1], "commentaire": "Taches brunes",
        })
        self.assertIn(reponse.status_code, (200, 201), reponse.content)
        return reponse.json()["id"]

    def carte(self, client=None, zone=CASABLANCA, **filtres):
        return (client or self.voisin).get(
            "/api/reports", {"latitude": zone[0], "longitude": zone[1]} | filtres
        )

    def alertes(self, client):
        return client.get("/api/alerts").json()

    def test_alerte_au_voisin_seulement(self):
        self.signaler()
        self.travailler(worker.rattraper)
        alerte, = self.alertes(self.voisin)
        self.assertEqual(alerte["foyer"]["statut"], "en_attente")
        self.assertAlmostEqual(alerte["foyer"]["distance_m"], 4450, delta=100)
        self.assertNotIn("auteur", str(alerte))
        self.assertEqual(self.alertes(self.auteur), [])
        self.assertEqual(self.alertes(self.lointain), [])

    def test_message_puis_rattrapage_sans_doublon(self):
        identifiant = self.signaler()
        message = f'{{"uuid": "{identifiant}"}}'
        self.travailler(lambda: worker.traiter_message(message), worker.rattraper)
        # Cas d'un arrêt juste avant la mise à jour de alertes_creees.
        self.admin_mongo.signalements.update_many({}, {"$set": {"alertes_creees": False}})
        self.travailler(worker.rattraper)
        self.assertEqual(self.admin_mongo.alertes.count_documents({}), 1)

    def test_message_illisible_ignore(self):
        self.travailler(lambda: worker.traiter_message("pas du json"),
                        lambda: worker.traiter_message("[1]"))

    def test_signalement_accepte_sans_redis(self):
        diagnostic = self.diagnostiquer()
        with patch("core.foyers.cache", side_effect=PanneRedis):
            self.signaler(diagnostic=diagnostic)
        self.travailler(worker.rattraper)
        self.assertEqual(len(self.alertes(self.voisin)), 1)

    def test_un_seul_signalement_par_diagnostic(self):
        diagnostic = self.diagnostiquer()
        self.assertEqual(self.signaler(diagnostic=diagnostic), self.signaler(diagnostic=diagnostic))
        self.assertEqual(self.admin_mongo.signalements.count_documents({}), 1)

    def test_signalements_refuses(self):
        def essayer(client, diagnostic):
            return client.post("/api/reports", {
                "diagnostic_id": diagnostic, "latitude": 33, "longitude": -7}).status_code
        self.assertEqual(essayer(self.auteur, self.diagnostiquer(code="Potato___healthy")), 400)
        self.assertEqual(essayer(self.voisin, self.diagnostiquer()), 404)

    def test_carte_redis_puis_mongodb(self):
        self.signaler()
        self.travailler(worker.rattraper)
        avec = self.carte().json()
        with patch("core.vues.signalements.cache", side_effect=PanneRedis):
            sans = self.carte().json()
        self.assertEqual((avec["source"], sans["source"]), ("redis", "mongodb"))
        self.assertEqual([f["id"] for f in avec["foyers"]], [f["id"] for f in sans["foyers"]])
        self.assertEqual(self.carte(zone=RABAT).json()["foyers"], [])
        self.assertEqual(self.carte(maladie_id=self.mildiou.id + 1).json()["foyers"], [])
        self.assertEqual(len(self.carte(statut="en_attente").json()["foyers"]), 1)
        self.assertEqual(self.voisin.get("/api/reports").status_code, 400)

    def test_rejet_par_le_technicien(self):
        identifiant = self.signaler()
        self.travailler(worker.rattraper)
        url = f"/api/reports/{identifiant}"
        self.assertEqual(self.voisin.patch(url, {"statut": "rejete"}).status_code, 403)
        self.assertEqual(self.technicien.patch(url, {"statut": "rejete"}).status_code, 200)
        # Même si le message est perdu, le rattrapage retire le foyer.
        self.travailler(worker.rattraper)
        self.assertEqual(self.admin_redis.zcard("geo:foyers"), 0)
        self.assertEqual(self.admin_redis.zcard("foyers:dates"), 0)
        self.assertEqual(self.carte().json()["foyers"], [])
        self.assertEqual(self.alertes(self.voisin)[0]["foyer"]["statut"], "rejete")
        self.assertEqual(self.carte(statut="rejete").status_code, 403)
        rejetes = self.carte(self.technicien, statut="rejete").json()["foyers"]
        self.assertEqual(len(rejetes), 1)

    def test_confirmation(self):
        identifiant = self.signaler()
        self.technicien.patch(f"/api/reports/{identifiant}", {"statut": "confirme"})
        self.travailler(worker.rattraper)
        self.assertEqual(self.alertes(self.voisin)[0]["foyer"]["statut"], "confirme")

    def test_alerte_lue_par_son_proprietaire(self):
        self.signaler()
        self.travailler(worker.rattraper)
        url = f"/api/alerts/{self.alertes(self.voisin)[0]['id']}"
        self.assertEqual(self.lointain.patch(url, {"lue": True}).status_code, 404)
        self.assertEqual(self.voisin.patch(url, {"lue": True}).status_code, 200)
        self.assertTrue(self.alertes(self.voisin)[0]["lue"])
        self.assertEqual(self.voisin.patch("/api/alerts/abc", {"lue": True}).status_code, 404)

    def test_retrait_du_consentement(self):
        self.voisin.patch("/api/me", {"consentement_localisation": False}, format="json")
        self.travailler(worker.traiter_outbox)
        self.signaler()
        self.travailler(worker.rattraper)
        self.assertEqual(self.alertes(self.voisin), [])

    def test_nettoyage_et_reconstruction(self):
        self.signaler()
        ancien = self.signaler(diagnostic=self.diagnostiquer())
        self.travailler(worker.rattraper)
        date = timezone.now() - timedelta(days=settings.DUREE_FOYER_JOURS + 1)
        self.admin_mongo.signalements.update_one({"uuid": ancien}, {"$set": {"date": date}})
        self.admin_redis.flushdb()  # Redis a tout perdu
        self.travailler(worker.nettoyer)
        self.assertEqual(self.admin_redis.zcard("geo:foyers"), 1)
        self.assertEqual(self.admin_redis.zcard("foyers:dates"), 1)
        self.assertEqual(self.admin_redis.zcard("geo:utilisateurs"), 3)

    def test_suppression_de_compte(self):
        self.signaler()
        self.signaler(self.voisin, A_5_KM)
        self.travailler(worker.traiter_outbox, worker.rattraper)
        image = settings.MEDIA_ROOT / Diagnostic.objects.get(
            utilisateur=self.auteur.utilisateur).chemin_image
        self.assertTrue(image.exists())
        self.assertEqual(self.admin_mongo.journaux_inference.count_documents({}), 2)
        self.auteur.delete("/api/me", {"mot_de_passe": MOT_DE_PASSE}, format="json")
        self.travailler(worker.traiter_outbox)
        self.assertFalse(image.exists())
        self.assertEqual(self.admin_mongo.journaux_inference.count_documents({}), 1)
        self.assertEqual(self.admin_mongo.alertes.count_documents({}), 1)  # celle du voisin
        self.assertEqual(self.admin_mongo.signalements.count_documents({"utilisateur_id": None}), 1)
        self.assertEqual(self.admin_redis.zcard("geo:utilisateurs"), 2)
        self.assertFalse(Outbox.objects.exclude(charge_utile={}).exists())

    def test_outbox_conservee_pendant_une_panne(self):
        self.diagnostiquer()
        with patch("core.worker.mongo", side_effect=PanneRedis), self.assertRaises(PanneRedis):
            worker.traiter_outbox()
        travail = Outbox.objects.get(statut="en_attente")
        self.assertEqual(travail.tentatives, 0)
        self.travailler(worker.traiter_outbox)
        self.assertEqual(self.admin_mongo.journaux_inference.count_documents({}), 1)

    def test_outbox_abandonne_un_travail_impossible(self):
        Outbox.objects.create(type="journal_inference", charge_utile={})
        with self.assertLogs("core.worker", "ERROR"):
            self.travailler(worker.traiter_outbox)
        self.assertEqual(Outbox.objects.get(statut="echec").tentatives, 10)

    def test_statistiques(self):
        self.signaler()
        admin = self.compte("chef", role="administrateur")
        self.assertEqual(self.voisin.get("/api/stats").status_code, 403)
        # Les données du test ne sont pas encore validées (COMMIT) : une autre connexion ne
        # les verrait pas. On réutilise donc la même, avec les droits de agri_readonly.
        def sql(requete, parametres=()):
            with connection.cursor() as curseur:
                curseur.execute("SET LOCAL ROLE agri_readonly")
                curseur.execute(requete, parametres)
                colonnes = [c.name for c in curseur.description]
                lignes = [dict(zip(colonnes, x, strict=True)) for x in curseur.fetchall()]
                curseur.execute("RESET ROLE")
            return lignes

        with patch("core.requetes.sql", side_effect=sql):
            stats = admin.get("/api/stats").json()
        self.assertEqual(stats["foyers_par_statut"], {"en_attente": 1})
        self.assertEqual(stats["maladies_par_mois"][0]["maladie"], "Mildiou de la tomate")
        self.assertEqual(stats["foyers_par_semaine"][0]["total"], 1)
