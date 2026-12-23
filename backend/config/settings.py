"""Configuration de l'API et du worker.

Le même code sert aux deux : seules les variables d'environnement changent, et donc
les comptes utilisés sur PostgreSQL, MongoDB et Redis.
"""
import os
from datetime import timedelta
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
env = os.environ.get

SECRET_KEY = os.environ["DJANGO_SECRET_KEY"]  # obligatoire : pas de valeur par défaut
DEBUG = env("DJANGO_DEBUG", "0") == "1"
ALLOWED_HOSTS = env("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1").split(",")

INSTALLED_APPS = [
    "django.contrib.contenttypes",
    "django.contrib.auth",
    "rest_framework",
    "core",
]
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.middleware.common.CommonMiddleware",
]
ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"
AUTH_USER_MODEL = "core.Utilisateur"
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

# ── PostgreSQL ───────────────────────────────────────────────────────────────
PG_HOTES = env("PG_HOST", "127.0.0.1")


def base_postgres(utilisateur, mot_de_passe, sessions):
    return {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": "agrivision",
        "USER": utilisateur,
        "PASSWORD": mot_de_passe,
        "HOST": PG_HOTES,
        "PORT": ",".join("5432" for _ in PG_HOTES.split(",")),
        # « read-write » : si plusieurs nœuds sont listés, seul le primaire convient.
        "OPTIONS": {"target_session_attrs": sessions, "connect_timeout": 3},
    }


DATABASES = {
    "default": base_postgres(env("PG_USER", "agri_app"), env("PG_PASSWORD", ""), "read-write"),
    # Compte en lecture seule pour les statistiques, sur le réplica s'il existe.
    "lecture": base_postgres("agri_readonly", env("PG_LECTURE_PASSWORD", ""), "prefer-standby")
    | {"TEST": {"MIRROR": "default"}},
}
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# ── MongoDB ──────────────────────────────────────────────────────────────────
MONGO_HOSTS = env("MONGO_HOSTS", "127.0.0.1:27017")
MONGO_REPLICA_SET = env("MONGO_REPLICA_SET")
MONGO_USER = env("MONGO_USER", "agri_app")
MONGO_PASSWORD = env("MONGO_PASSWORD", "")
MONGO_LECTURE_PASSWORD = env("MONGO_LECTURE_PASSWORD", "")
MONGO_BASE = "agrivision"

# ── Redis ────────────────────────────────────────────────────────────────────
REDIS_HOST = env("REDIS_HOST", "127.0.0.1")
REDIS_SENTINELS = env("REDIS_SENTINELS", "")
REDIS_SENTINEL_PASSWORD = env("REDIS_SENTINEL_PASSWORD", "")
REDIS_USER = env("REDIS_USER", "agri_app")
REDIS_PASSWORD = env("REDIS_PASSWORD", "")
REDIS_DB = 0

# ── API ──────────────────────────────────────────────────────────────────────
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": ["core.jetons.AuthentificationJWT"],
    # Par défaut, toute route exige une connexion.
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "EXCEPTION_HANDLER": "core.erreurs.gestionnaire",
}
SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=15),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
}

# ── Règles métier ────────────────────────────────────────────────────────────
RAYON_ALERTE_KM = 10
DUREE_FOYER_JOURS = 30
CACHE_FICHE_SECONDES = 3600
TENTATIVES_CONNEXION_MAX = 5
TENTATIVES_CONNEXION_SECONDES = 15 * 60
TAILLE_IMAGE_MAX = 5 * 1024 * 1024

# ── Diagnostic complet par une IA en ligne (facultatif) ──────────────────────
GEMINI_CLE = env("GEMINI_CLE", "")
# Du plus précis au plus rapide. Tous sont interrogés en même temps : avec l'offre gratuite, les
# premiers sont souvent saturés, et le dernier répond presque toujours en quelques secondes.
GEMINI_MODELES = (
    env("GEMINI_MODELES") or "gemini-3.8-flash,gemini-3.6-flash,gemini-3.5-flash-lite").split(",")
EXPERT_DELAI = 50  # secondes au total : moins que les 60 s de gunicorn
EXPERT_PATIENCE = 6  # secondes laissées aux modèles les plus précis
EXPERT_PAUSE = 1  # secondes avant le second essai d'un modèle
EXPERT_MAX_PAR_JOUR = 20  # par utilisateur, pour protéger le quota gratuit

# ── Météo et risque de mildiou ───────────────────────────────────────────────
METEO_URL = "https://api.open-meteo.com/v1/forecast"  # sans clé, usage non commercial
METEO_DELAI = 6  # secondes
CACHE_METEO_SECONDES = 3600

MEDIA_ROOT = BASE_DIR / "media"
MODELE_DIR = Path(env("MODELE_DIR", BASE_DIR / "modele"))

LANGUAGE_CODE = "fr"
TIME_ZONE = "Africa/Casablanca"
USE_TZ = True

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {"simple": {"format": "%(asctime)s %(levelname)s %(name)s : %(message)s"}},
    "handlers": {"console": {"class": "logging.StreamHandler", "formatter": "simple"}},
    "loggers": {"core": {"handlers": ["console"], "level": "INFO"}},
}
