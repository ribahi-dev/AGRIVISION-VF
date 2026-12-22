"""Configuration des tests : base PostgreSQL temporaire, base MongoDB « agrivision_test »
et base Redis n° 15. Les comptes de MongoDB et de Redis restent les vrais, avec leurs
droits limités : un droit manquant fait donc échouer un test.
"""
import tempfile
from pathlib import Path

from .settings import *  # noqa: F403
from .settings import DATABASES, env

# Créer puis supprimer la base de test demande le compte administrateur.
DATABASES["default"] |= {"USER": "postgres", "PASSWORD": env("PG_ADMIN_PASSWORD")}
MONGO_BASE = "agrivision_test"
REDIS_DB = 15
MEDIA_ROOT = Path(tempfile.mkdtemp())
# Hachage rapide : les tests créent beaucoup de comptes.
PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]
