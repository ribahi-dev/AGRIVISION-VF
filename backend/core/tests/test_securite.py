"""Vérifie que chaque compte se voit refuser les actions dont il n'a pas besoin."""
import redis
from django.conf import settings
from django.db import ProgrammingError, connection, transaction
from pymongo.errors import OperationFailure
from redis.exceptions import NoPermissionError

from .base import TestApi, mongo_avec, redis_avec


class TestPostgres(TestApi):
    def executer(self, compte, requete):
        with transaction.atomic(), connection.cursor() as curseur:
            curseur.execute(f"SET LOCAL ROLE {compte}")
            curseur.execute(requete)

    def test_refus(self):
        interdits = [
            ("agri_app", "CREATE TABLE pirate (id int)"),
            ("agri_app", "DROP TABLE diagnostic"),
            ("agri_app", "UPDATE maladie SET nom = 'x'"),
            ("agri_app", "DELETE FROM outbox"),
            ("agri_worker", "SELECT email FROM utilisateur"),
            ("agri_worker", "SELECT mot_de_passe_hash FROM utilisateur"),
            ("agri_worker", "SELECT * FROM diagnostic"),
            ("agri_worker", "INSERT INTO outbox (type) VALUES ('x')"),
            ("agri_readonly", "INSERT INTO culture (nom) VALUES ('x')"),
            ("agri_readonly", "SELECT email FROM utilisateur"),
            ("agri_readonly", "SELECT latitude FROM diagnostic"),
        ]
        for compte, requete in interdits:
            with self.subTest(compte=compte, requete=requete):
                with self.assertRaisesMessage(ProgrammingError, ""):
                    self.executer(compte, requete)

    def test_acces_utiles(self):
        self.executer("agri_app", "SELECT * FROM utilisateur")
        self.executer("agri_worker", "SELECT latitude FROM utilisateur WHERE id = 1")
        self.executer("agri_readonly", "SELECT COUNT(*) FROM diagnostic")


class TestMongo(TestApi):
    def test_refus(self):
        app = mongo_avec("agri_app", "MONGO_APP_PASSWORD")
        worker = mongo_avec("agri_worker", "MONGO_WORKER_PASSWORD")
        lecture = mongo_avec("agri_readonly", "MONGO_READONLY_PASSWORD")
        interdits = {
            "app supprime un signalement": lambda: app.signalements.delete_many({}),
            "app crée une alerte": lambda: app.alertes.insert_one({}),
            "app lit les journaux": lambda: app.journaux_inference.find_one(),
            "app supprime une collection": lambda: app.drop_collection("signalements"),
            "worker lit les fiches": lambda: worker.fiches_maladies.find_one(),
            "worker crée un signalement": lambda: worker.signalements.insert_one({}),
            "lecture écrit": lambda: lecture.signalements.insert_one({}),
            "lecture lit les comptes": lambda: lecture.client.admin.command("usersInfo"),
        }
        for nom, action in interdits.items():
            with self.subTest(nom):
                with self.assertRaises(OperationFailure) as contexte:
                    action()
                self.assertEqual(contexte.exception.code, 13)  # 13 : non autorisé

    def test_document_invalide_refuse(self):
        with self.assertRaises(OperationFailure) as contexte:
            self.admin_mongo.signalements.insert_one({"uuid": "x", "statut": "inconnu"})
        self.assertEqual(contexte.exception.code, 121)  # 121 : validation


class TestRedis(TestApi):
    def test_refus(self):
        app = redis_avec("agri_app", "REDIS_APP_PASSWORD")
        worker = redis_avec("agri_worker", "REDIS_WORKER_PASSWORD")
        interdits = {
            "app modifie la carte": lambda: app.geoadd("geo:foyers", (-7, 33, "x")),
            "app lit les zones": lambda: app.geosearch(
                "geo:utilisateurs", longitude=-7, latitude=33, radius=1, unit="km"),
            "app liste les clés": lambda: app.keys("*"),
            "app vide la base": lambda: app.flushall(),
            "worker lit un jeton": lambda: worker.get("jwt:revoque:x"),
            "worker publie": lambda: worker.publish("canal:foyers", "x"),
            "worker change la configuration": lambda: worker.config_set("maxmemory", 1),
        }
        for nom, action in interdits.items():
            with self.subTest(nom), self.assertRaises(NoPermissionError):
                action()

    def test_compte_par_defaut_desactive(self):
        with self.assertRaises(redis.AuthenticationError):
            redis.Redis(host=settings.REDIS_HOST).ping()
