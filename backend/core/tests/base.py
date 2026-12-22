"""Outils communs aux tests."""
import io
import os

import redis
from django.conf import settings
from django.test import TestCase
from PIL import Image
from pymongo import MongoClient
from rest_framework.test import APIClient

from core import bases, ia
from core.management.commands.initialiser_donnees import Command as InitialiserDonnees
from core.models import Maladie, Utilisateur

MOT_DE_PASSE = "Olivier-2027!"
CASABLANCA = (33.57, -7.59)
A_5_KM = (33.61, -7.59)
RABAT = (34.02, -6.84)


def redis_avec(utilisateur, variable):
    return redis.Redis(
        host=settings.REDIS_HOST, username=utilisateur, password=os.environ[variable],
        db=settings.REDIS_DB, decode_responses=True,
    )


def mongo_avec(utilisateur, variable, auth="agrivision"):
    client = MongoClient(
        settings.MONGO_HOSTS, username=utilisateur, password=os.environ[variable],
        authSource=auth, tz_aware=True,
    )
    return client[settings.MONGO_BASE]


class Composant:
    """Fait tourner un bloc de code avec les comptes MongoDB et Redis du worker.

    L'API et le worker partagent les mêmes fonctions : seuls les comptes changent.
    """

    def __enter__(self):
        self.reglages = {
            "MONGO_USER": "agri_worker", "MONGO_PASSWORD": os.environ["MONGO_WORKER_PASSWORD"],
            "REDIS_USER": "agri_worker", "REDIS_PASSWORD": os.environ["REDIS_WORKER_PASSWORD"],
        }
        self.anciens = {cle: getattr(settings, cle) for cle in self.reglages}
        self._appliquer(self.reglages)

    def __exit__(self, *erreur):
        self._appliquer(self.anciens)

    def _appliquer(self, reglages):
        for cle, valeur in reglages.items():
            setattr(settings, cle, valeur)
        bases.cache.cache_clear()


class TestApi(TestCase):
    databases = {"default", "lecture"}
    # Les comptes administrateurs servent seulement à préparer et vider les bases de test.

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.admin_mongo = mongo_avec("admin", "MONGO_ADMIN_PASSWORD", "admin")
        cls.admin_redis = redis_avec("admin", "REDIS_ADMIN_PASSWORD")

    def setUp(self):
        bases.cache.cache_clear()
        self.admin_redis.flushdb()
        for collection in self.admin_mongo.list_collection_names():
            self.admin_mongo[collection].delete_many({})
        InitialiserDonnees(stdout=io.StringIO()).handle()
        self.mildiou = Maladie.objects.get(code_classe="Tomato___Late_blight")

    def compte(self, nom, role="agriculteur", zone=None):
        """Crée un compte et renvoie un client déjà connecté."""
        utilisateur = Utilisateur.objects.create_user(
            f"{nom}@test.ma", MOT_DE_PASSE, nom=nom, role=role
        )
        client = APIClient()
        session = client.post(
            "/api/auth/login", {"email": utilisateur.email, "mot_de_passe": MOT_DE_PASSE}
        ).json()
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {session['access']}")
        client.session_jwt = session
        client.utilisateur = utilisateur
        if zone:
            reponse = client.patch("/api/me", {
                "latitude": zone[0], "longitude": zone[1], "consentement_localisation": True,
            }, format="json")
            assert reponse.status_code == 200, reponse.content
        return client


def photo(couleur=(40, 120, 40), format="JPEG", exif=None):
    fichier = io.BytesIO()
    options = {"exif": exif} if exif else {}
    Image.new("RGB", (300, 200), couleur).save(fichier, format, **options)
    fichier.seek(0)
    fichier.name = "feuille.jpg"
    return fichier


def prediction(code, confiance=0.93):
    return ia.Prediction(code, confiance, {"x": confiance}, "test-1", 0.95)
