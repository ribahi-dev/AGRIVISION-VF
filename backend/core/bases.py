"""Connexions à MongoDB et à Redis. PostgreSQL passe par l'ORM de Django."""
from functools import lru_cache

import redis
from django.conf import settings
from pymongo import MongoClient
from redis.sentinel import Sentinel

CANAL_FOYERS = "canal:foyers"
GEO_FOYERS = "geo:foyers"
GEO_UTILISATEURS = "geo:utilisateurs"
DATES_FOYERS = "foyers:dates"


@lru_cache  # un seul client par compte : il gère lui-même plusieurs connexions
def _client_mongo(utilisateur, mot_de_passe):
    return MongoClient(
        settings.MONGO_HOSTS.split(","),
        username=utilisateur,
        password=mot_de_passe,
        authSource="agrivision",
        replicaSet=settings.MONGO_REPLICA_SET,
        # Écriture validée par la majorité des nœuds : elle survit à une bascule.
        w="majority",
        wTimeoutMS=10000,
        # Pendant une élection, PyMongo attend un nouveau primaire jusqu'à 15 s.
        serverSelectionTimeoutMS=15000 if settings.MONGO_REPLICA_SET else 3000,
        tz_aware=True,
    )


def mongo():
    return _client_mongo(settings.MONGO_USER, settings.MONGO_PASSWORD)[settings.MONGO_BASE]


def mongo_lecture():
    """Compte en lecture seule, pour les statistiques."""
    client = _client_mongo("agri_readonly", settings.MONGO_LECTURE_PASSWORD)
    return client[settings.MONGO_BASE]


@lru_cache
def cache():
    """Client Redis. Avec Sentinel, il demande l'adresse du maître à chaque connexion."""
    options = {
        "username": settings.REDIS_USER,
        "password": settings.REDIS_PASSWORD,
        "db": settings.REDIS_DB,
        "decode_responses": True,
        "socket_connect_timeout": 1,
        "socket_timeout": 5,
    }
    if not settings.REDIS_SENTINELS:
        return redis.Redis(host=settings.REDIS_HOST, **options)
    adresses = [hote.split(":") for hote in settings.REDIS_SENTINELS.split(",")]
    sentinel = Sentinel(
        adresses,
        sentinel_kwargs={
            "username": "agri_client",
            "password": settings.REDIS_SENTINEL_PASSWORD,
            "socket_connect_timeout": 1,
            "socket_timeout": 1,
        },
        **options,
    )
    return sentinel.master_for("agrivision")
