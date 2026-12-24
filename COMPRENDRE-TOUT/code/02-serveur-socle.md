# Code 2 : le socle du serveur (dossier `backend/`)

Ces fichiers préparent le terrain : installation, configuration, connexions aux bases, tables, erreurs et sécurité. Les actions visibles par l'utilisateur sont dans la partie 3. Lisez d'abord le cours [03](../03-python-django-api.md).

**Le chemin d'une demande :** `config/urls.py` choisit la vue → `core/jetons.py` vérifie le jeton → `core/droits.py` vérifie le rôle → la vue travaille avec `core/models.py` et `core/bases.py` → en cas de problème, `core/erreurs.py` fabrique la réponse.

## Fichiers de cette partie

- [backend/Dockerfile](#f-backend-dockerfile)
- [backend/.dockerignore](#f-backend-dockerignore)
- [backend/requirements.txt](#f-backend-requirements-txt)
- [backend/requirements-dev.txt](#f-backend-requirements-dev-txt)
- [backend/pyproject.toml](#f-backend-pyproject-toml)
- [backend/lancer_tests.sh](#f-backend-lancer-tests-sh)
- [backend/manage.py](#f-backend-manage-py)
- [backend/config/wsgi.py](#f-backend-config-wsgi-py)
- [backend/config/urls.py](#f-backend-config-urls-py)
- [backend/config/settings.py](#f-backend-config-settings-py)
- [backend/config/settings_test.py](#f-backend-config-settings-test-py)
- [backend/core/bases.py](#f-backend-core-bases-py)
- [backend/core/models.py](#f-backend-core-models-py)
- [backend/core/erreurs.py](#f-backend-core-erreurs-py)
- [backend/core/champs.py](#f-backend-core-champs-py)
- [backend/core/droits.py](#f-backend-core-droits-py)
- [backend/core/jetons.py](#f-backend-core-jetons-py)
- [backend/core/foyers.py](#f-backend-core-foyers-py)
- [backend/core/fiches.py](#f-backend-core-fiches-py)
- [backend/core/requetes.py](#f-backend-core-requetes-py)

<a id="f-backend-dockerfile"></a>

## `backend/Dockerfile`

**Rôle.** Recette de l'image Docker de l'API et du worker.

```text
1  FROM python:3.13-slim
2  WORKDIR /app
```

On part d'un petit Linux avec Python 3.13, et on travaille dans `/app`.

```text
3  ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
```

Deux réglages Python : afficher les messages tout de suite, et ne pas créer de fichiers `.pyc`.

```text
 4  COPY requirements.txt .
 5  # Connexion instable : on recommence, et le cache garde ce qui est déjà téléchargé.
 6  RUN --mount=type=cache,target=/root/.cache/pip \
 7      for essai in 1 2 3 4 5; do \
 8        pip install --retries 10 -r requirements.txt && exit 0; \
 9        echo "Téléchargement interrompu, reprise ($essai/5)"; sleep 5; \
10      done; exit 1
11  COPY . .
```

On copie d'abord la liste des bibliothèques et on les installe, **puis** le code. Docker garde chaque étape en mémoire : si seul le code change, il ne réinstalle pas tout. Après une coupure d'Internet, l'installation reprend jusqu'à cinq fois, avec ce qui est déjà téléchargé.

```text
12  # Le service ne tourne pas en root.
13  RUN useradd --system --create-home agri && mkdir -p media && chown agri media
14  USER agri
```

Crée un utilisateur `agri` sans pouvoirs et l'utilise. Si un pirate entrait, il ne serait pas administrateur du conteneur.

```text
15  EXPOSE 8000
16  CMD ["gunicorn", "config.wsgi", "--bind", "0.0.0.0:8000", "--workers", "2", "--threads", "4", "--timeout", "60"]
```

Port utilisé, puis commande de démarrage. Gunicorn est le vrai serveur web : 2 processus de 4 fils chacun, donc 8 demandes à la fois. Une demande de plus de 60 secondes est coupée.

<a id="f-backend-dockerignore"></a>

## `backend/.dockerignore`

**Rôle.** Fichiers à ne pas copier dans l'image.

```text
1  .venv
2  __pycache__
3  media
4  .coverage
5  htmlcov
```

Environnement Python local, caches, photos et rapports de couverture : inutiles ou privés.

<a id="f-backend-requirements-txt"></a>

## `backend/requirements.txt`

**Rôle.** Bibliothèques nécessaires, avec leur version exacte. Tout le monde obtient ainsi le même programme.

```text
1  Django==6.1.4
2  djangorestframework==3.18.3
3  djangorestframework-simplejwt==5.5.1
```

Django (le cadre web), Django REST Framework (pour faire une API), Simple JWT (les jetons).

```text
4  gunicorn==27.0.1
```

Gunicorn, le serveur web.

```text
5  numpy==2.5.5
6  onnxruntime==1.32.0
7  Pillow==13.0.0
```

Pour l'IA : `numpy` (calculs sur des tableaux), `onnxruntime` (exécute le modèle), `Pillow` (lit les images).

```text
 8  psycopg[binary]==3.3.10
 9  pymongo==4.20.3
10  redis==8.2.1
```

Un connecteur par base : PostgreSQL, MongoDB, Redis.

```text
11  segno==1.6.6
```

`segno` dessine le code QR de `LANCER.bat`.

<a id="f-backend-requirements-dev-txt"></a>

## `backend/requirements-dev.txt`

**Rôle.** Outils des développeurs, absents de l'image finale.

```text
1  -r requirements.txt
```

`-r` inclut le fichier précédent.

```text
2  coverage
3  ruff
```

`coverage` mesure la part du code testée. `ruff` vérifie le style et repère des erreurs.

<a id="f-backend-pyproject-toml"></a>

## `backend/pyproject.toml`

**Rôle.** Réglages de ces deux outils.

```toml
1  [tool.ruff]
2  line-length = 100
3  extend-exclude = ["core/migrations/0001_initial.py"]
```

Lignes de 100 caractères au plus. La migration générée par Django n'est pas vérifiée.

```toml
4  [tool.ruff.lint]
5  select = ["E", "F", "I", "B", "UP"]
```

Règles activées : erreurs (E, F), ordre des imports (I), pièges courants (B), écriture moderne (UP).

```toml
6  [tool.coverage.run]
7  source = ["core"]
8  omit = ["*/tests/*", "*/migrations/*"]
```

La couverture se mesure sur `core`, sans compter les tests ni les migrations.

<a id="f-backend-lancer-tests-sh"></a>

## `backend/lancer_tests.sh`

**Rôle.** Enchaîne toutes les vérifications du serveur.

```bash
1  #!/bin/sh
2  # Lancé dans le conteneur « tests » (voir infra/docker-compose.yml).
3  set -e
```

Arrêt à la première erreur.

```bash
4  pip install --quiet --user -r requirements-dev.txt
5  export PATH="$HOME/.local/bin:$PATH" COVERAGE_FILE=/tmp/.coverage
```

Installe les outils de test et les rend accessibles.

```bash
6  ruff check --no-cache .
```

Vérifie le style.

```bash
7  python manage.py makemigrations --check --dry-run --settings config.settings_test
```

Vérifie qu'aucun changement de table n'a été oublié : si `models.py` et les migrations diffèrent, c'est une erreur.

```bash
8  coverage run manage.py test --settings config.settings_test
```

Lance les tests en mesurant la couverture.

```bash
 9  # Objectif du cahier des charges : au moins 60 %.
10  coverage report --fail-under=60
```

Échoue si moins de 60 % du code est testé. Nous sommes à 87 %.

<a id="f-backend-manage-py"></a>

## `backend/manage.py`

**Rôle.** Télécommande de Django : `python manage.py migrate`, `test`, `worker`…

```python
1  #!/usr/bin/env python
2  """Point d'entrée des commandes Django : migrate, test, worker, etc."""
3  import os
4  import sys
```

Imports.

```python
 6  if __name__ == "__main__":
 7      os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
 8      from django.core.management import execute_from_command_line
 9
10      execute_from_command_line(sys.argv)
```

Indique où est la configuration, puis transmet la commande à Django.

<a id="f-backend-config-wsgi-py"></a>

## `backend/config/wsgi.py`

**Rôle.** Point d'entrée utilisé par Gunicorn. WSGI est la norme qui relie un serveur web et un programme Python.

```python
1  import os
2
3  from django.core.wsgi import get_wsgi_application
4
5  os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
6  application = get_wsgi_application()
```

Indique la configuration et crée l'objet `application`, que Gunicorn appelle à chaque demande.

<a id="f-backend-config-urls-py"></a>

## `backend/config/urls.py`

**Rôle.** Le standard téléphonique : chaque adresse est reliée à une classe Python.

```python
1  from django.urls import path
2
3  from core.vues import alertes, compte, diagnostics, maladies, meteo, signalements, statistiques
```

On importe la fonction `path` et nos fichiers de vues.

```python
5  urlpatterns = [
6      path("api/health", statistiques.Sante.as_view()),
```

`api/health` répond « ok » si le serveur est démarré.

```python
 7      path("api/auth/register", compte.Inscription.as_view()),
 8      path("api/auth/login", compte.Connexion.as_view()),
 9      path("api/auth/refresh", compte.Renouvellement.as_view()),
10      path("api/auth/logout", compte.Deconnexion.as_view()),
```

Inscription, connexion, renouvellement du jeton, déconnexion.

```python
11      path("api/me", compte.MonCompte.as_view()),
12      path("api/users", compte.Comptes.as_view()),
13      path("api/users/<int:id>", compte.Comptes.as_view()),
```

Mon compte, puis la gestion des comptes. `<int:id>` capture un nombre dans l'adresse : `/api/users/7` donne `id=7`.

```python
14      path("api/scans", diagnostics.Diagnostics.as_view()),
15      path("api/scans/<uuid:id>", diagnostics.DetailDiagnostic.as_view()),
16      path("api/scans/<uuid:id>/image", diagnostics.ImageDiagnostic.as_view()),
17      path("api/scans/<uuid:id>/complet", diagnostics.DiagnosticComplet.as_view()),
```

Diagnostics : liste et envoi, détail, photo, diagnostic complet. `<uuid:id>` n'accepte qu'un identifiant UUID.

```python
18      path("api/diseases", maladies.Maladies.as_view()),
19      path("api/diseases/<int:id>", maladies.DetailMaladie.as_view()),
```

Maladies et fiches.

```python
20      path("api/reports", signalements.Signalements.as_view()),
21      path("api/reports/<uuid:id>", signalements.DetailSignalement.as_view()),
```

Foyers signalés.

```python
22      path("api/alerts", alertes.Alertes.as_view()),
23      path("api/alerts/<str:id>", alertes.DetailAlerte.as_view()),
```

Alertes. L'identifiant est un texte, car il vient de MongoDB.

```python
24      path("api/weather", meteo.Meteo.as_view()),
```

Météo et risque de mildiou.

```python
25      path("api/stats", statistiques.Statistiques.as_view()),
26  ]
```

Statistiques de l'administrateur.

<a id="f-backend-config-settings-py"></a>

## `backend/config/settings.py`

**Rôle.** Tous les réglages. Aucune valeur secrète n'est écrite ici : elles viennent des variables d'environnement.

```python
1  """Configuration de l'API et du worker.
2
3  Le même code sert aux deux : seules les variables d'environnement changent, et donc
4  les comptes utilisés sur PostgreSQL, MongoDB et Redis.
5  """
6  import os
7  from datetime import timedelta
8  from pathlib import Path
```

Explication et imports.

```python
10  BASE_DIR = Path(__file__).resolve().parent.parent
11  env = os.environ.get
```

Dossier du serveur. `env` est un raccourci pour lire une variable.

```python
13  SECRET_KEY = os.environ["DJANGO_SECRET_KEY"]  # obligatoire : pas de valeur par défaut
```

`os.environ[...]` avec des crochets : si la clé manque, le programme refuse de démarrer. C'est voulu.

```python
14  DEBUG = env("DJANGO_DEBUG", "0") == "1"
15  ALLOWED_HOSTS = env("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1").split(",")
```

Mode debug éteint par défaut. Adresses autorisées, séparées par des virgules.

```python
17  INSTALLED_APPS = [
18      "django.contrib.contenttypes",
19      "django.contrib.auth",
20      "rest_framework",
21      "core",
22  ]
```

Applications Django utilisées. `core` est la nôtre.

```python
23  MIDDLEWARE = [
24      "django.middleware.security.SecurityMiddleware",
25      "django.middleware.common.CommonMiddleware",
26  ]
```

Deux *middlewares*, des filtres traversés par chaque demande. Nous avons retiré ceux des sessions et des formulaires web : une API mobile n'en a pas besoin.

```python
27  ROOT_URLCONF = "config.urls"
28  WSGI_APPLICATION = "config.wsgi.application"
29  AUTH_USER_MODEL = "core.Utilisateur"
```

Où sont les adresses, le point d'entrée, et notre propre table d'utilisateurs.

```python
30  AUTH_PASSWORD_VALIDATORS = [
31      {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
32      {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
33      {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
34  ]
```

Règles des mots de passe : longueur minimale (8), pas dans la liste des plus courants, pas uniquement des chiffres.

```python
36  # ── PostgreSQL ───────────────────────────────────────────────────────────────
37  PG_HOTES = env("PG_HOST", "127.0.0.1")
```

Adresse(s) de PostgreSQL.

```python
40  def base_postgres(utilisateur, mot_de_passe, sessions):
41      return {
42          "ENGINE": "django.db.backends.postgresql",
43          "NAME": "agrivision",
44          "USER": utilisateur,
45          "PASSWORD": mot_de_passe,
46          "HOST": PG_HOTES,
47          "PORT": ",".join("5432" for _ in PG_HOTES.split(",")),
48          # « read-write » : si plusieurs nœuds sont listés, seul le primaire convient.
49          "OPTIONS": {"target_session_attrs": sessions, "connect_timeout": 3},
50      }
```

Fonction qui fabrique la configuration d'une connexion. `target_session_attrs` indique quel nœud choisir. Si deux hôtes sont donnés, il faut deux ports : la ligne 47 répète 5432.

```python
53  DATABASES = {
54      "default": base_postgres(env("PG_USER", "agri_app"), env("PG_PASSWORD", ""), "read-write"),
55      # Compte en lecture seule pour les statistiques, sur le réplica s'il existe.
56      "lecture": base_postgres("agri_readonly", env("PG_LECTURE_PASSWORD", ""), "prefer-standby")
57      | {"TEST": {"MIRROR": "default"}},
58  }
```

Deux connexions vers la même base. `default` écrit, sur le primaire. `lecture` utilise le compte en lecture seule, de préférence sur la copie. `|` fusionne deux dictionnaires. `MIRROR` : pendant les tests, les deux désignent la même base.

```python
59  DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
```

Les identifiants automatiques sont de grands entiers.

```python
61  # ── MongoDB ──────────────────────────────────────────────────────────────────
62  MONGO_HOSTS = env("MONGO_HOSTS", "127.0.0.1:27017")
63  MONGO_REPLICA_SET = env("MONGO_REPLICA_SET")
64  MONGO_USER = env("MONGO_USER", "agri_app")
65  MONGO_PASSWORD = env("MONGO_PASSWORD", "")
66  MONGO_LECTURE_PASSWORD = env("MONGO_LECTURE_PASSWORD", "")
67  MONGO_BASE = "agrivision"
```

Réglages de MongoDB.

```python
69  # ── Redis ────────────────────────────────────────────────────────────────────
70  REDIS_HOST = env("REDIS_HOST", "127.0.0.1")
71  REDIS_SENTINELS = env("REDIS_SENTINELS", "")
72  REDIS_SENTINEL_PASSWORD = env("REDIS_SENTINEL_PASSWORD", "")
73  REDIS_USER = env("REDIS_USER", "agri_app")
74  REDIS_PASSWORD = env("REDIS_PASSWORD", "")
75  REDIS_DB = 0
```

Réglages de Redis. Il contient 16 bases numérotées ; nous utilisons la 0.

```python
77  # ── API ──────────────────────────────────────────────────────────────────────
78  REST_FRAMEWORK = {
79      "DEFAULT_AUTHENTICATION_CLASSES": ["core.jetons.AuthentificationJWT"],
```

Réglages de l'API. L'authentification est notre classe, qui vérifie aussi la révocation.

```python
80      # Par défaut, toute route exige une connexion.
81      "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
```

**Règle importante** : par défaut, toute route demande d'être connecté. Un oubli ferme une porte au lieu de l'ouvrir.

```python
82      "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
83      "EXCEPTION_HANDLER": "core.erreurs.gestionnaire",
84  }
```

Réponses en JSON uniquement, et notre gestionnaire d'erreurs.

```python
85  SIMPLE_JWT = {
86      "ACCESS_TOKEN_LIFETIME": timedelta(minutes=15),
87      "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
88  }
```

Durée des jetons : 15 minutes pour l'accès, 7 jours pour le renouvellement.

```python
90  # ── Règles métier ────────────────────────────────────────────────────────────
91  RAYON_ALERTE_KM = 10
92  DUREE_FOYER_JOURS = 30
93  CACHE_FICHE_SECONDES = 3600
94  TENTATIVES_CONNEXION_MAX = 5
95  TENTATIVES_CONNEXION_SECONDES = 15 * 60
96  TAILLE_IMAGE_MAX = 5 * 1024 * 1024
```

Règles du projet, au même endroit : rayon de 10 km, foyer actif 30 jours, cache d'une heure, 5 essais de connexion par quart d'heure, photo de 5 Mo.

```python
 98  # ── Diagnostic complet par une IA en ligne (facultatif) ──────────────────────
 99  GEMINI_CLE = env("GEMINI_CLE", "")
100  # Du plus précis au plus rapide. Tous sont interrogés en même temps : avec l'offre gratuite, les
101  # premiers sont souvent saturés, et le dernier répond presque toujours en quelques secondes.
102  GEMINI_MODELES = (
103      env("GEMINI_MODELES") or "gemini-3.8-flash,gemini-3.6-flash,gemini-3.5-flash-lite").split(",")
104  EXPERT_DELAI = 50  # secondes au total : moins que les 60 s de gunicorn
105  EXPERT_PATIENCE = 6  # secondes laissées aux modèles les plus précis
106  EXPERT_PAUSE = 1  # secondes avant le second essai d'un modèle
107  EXPERT_MAX_PAR_JOUR = 20  # par utilisateur, pour protéger le quota gratuit
```

Gemini : la clé, la liste des modèles du plus précis au plus rapide, et les limites de temps. 6 secondes d'avance sont laissées aux plus précis ; 20 diagnostics par jour et par personne protègent le quota gratuit.

```python
109  # ── Météo et risque de mildiou ───────────────────────────────────────────────
110  METEO_URL = "https://api.open-meteo.com/v1/forecast"  # sans clé, usage non commercial
111  METEO_DELAI = 6  # secondes
112  CACHE_METEO_SECONDES = 3600
```

Météo : l'adresse du service, le temps d'attente et la durée de garde dans Redis.

```python
114  MEDIA_ROOT = BASE_DIR / "media"
115  MODELE_DIR = Path(env("MODELE_DIR", BASE_DIR / "modele"))
```

Dossier des photos et dossier du modèle d'IA.

```python
117  LANGUAGE_CODE = "fr"
118  TIME_ZONE = "Africa/Casablanca"
119  USE_TZ = True
```

Langue et fuseau horaire. `USE_TZ` : les dates sont enregistrées en temps universel.

```python
121  LOGGING = {
122      "version": 1,
123      "disable_existing_loggers": False,
124      "formatters": {"simple": {"format": "%(asctime)s %(levelname)s %(name)s : %(message)s"}},
125      "handlers": {"console": {"class": "logging.StreamHandler", "formatter": "simple"}},
126      "loggers": {"core": {"handlers": ["console"], "level": "INFO"}},
127  }
```

Journal : les messages de notre application s'affichent dans la console, avec l'heure et le niveau.

<a id="f-backend-config-settings-test-py"></a>

## `backend/config/settings_test.py`

**Rôle.** Réglages utilisés seulement pendant les tests.

```python
1  """Configuration des tests : base PostgreSQL temporaire, base MongoDB « agrivision_test »
2  et base Redis n° 15. Les comptes de MongoDB et de Redis restent les vrais, avec leurs
3  droits limités : un droit manquant fait donc échouer un test.
4  """
```

Idée essentielle : les tests utilisent les **vrais comptes limités** de MongoDB et de Redis. Si un droit manque, un test échoue.

```python
5  import tempfile
6  from pathlib import Path
7
8  from .settings import *  # noqa: F403
9  from .settings import DATABASES, env
```

Reprend tous les réglages normaux.

```python
11  # Créer puis supprimer la base de test demande le compte administrateur.
12  DATABASES["default"] |= {"USER": "postgres", "PASSWORD": env("PG_ADMIN_PASSWORD")}
```

`|=` modifie le compte PostgreSQL : l'administrateur, seul à pouvoir créer la base de test.

```python
13  MONGO_BASE = "agrivision_test"
14  REDIS_DB = 15
15  MEDIA_ROOT = Path(tempfile.mkdtemp())
```

Bases séparées et dossier temporaire : les vraies données ne risquent rien.

```python
16  # Hachage rapide : les tests créent beaucoup de comptes.
17  PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]
```

Hachage rapide mais faible, acceptable pour de faux comptes seulement.

<a id="f-backend-core-bases-py"></a>

## `backend/core/bases.py`

**Rôle.** Ouvre les connexions à MongoDB et à Redis. Tout le code passe par ici.

```python
1  """Connexions à MongoDB et à Redis. PostgreSQL passe par l'ORM de Django."""
2  from functools import lru_cache
3
4  import redis
5  from django.conf import settings
6  from pymongo import MongoClient
7  from redis.sentinel import Sentinel
```

Imports.

```python
 9  CANAL_FOYERS = "canal:foyers"
10  GEO_FOYERS = "geo:foyers"
11  GEO_UTILISATEURS = "geo:utilisateurs"
12  DATES_FOYERS = "foyers:dates"
```

Noms des clés Redis écrits une seule fois : pas de faute de frappe possible ailleurs.

```python
15  @lru_cache  # un seul client par compte : il gère lui-même plusieurs connexions
```

`@lru_cache` est un *décorateur*. Il garde en mémoire le résultat de la fonction : le premier appel crée le client, les suivants réutilisent le même.

```python
16  def _client_mongo(utilisateur, mot_de_passe):
17      return MongoClient(
18          settings.MONGO_HOSTS.split(","),
19          username=utilisateur,
20          password=mot_de_passe,
21          authSource="agrivision",
22          replicaSet=settings.MONGO_REPLICA_SET,
```

Création du client MongoDB avec la liste des nœuds et le compte.

```python
23          # Écriture validée par la majorité des nœuds : elle survit à une bascule.
24          w="majority",
25          wTimeoutMS=10000,
```

`w="majority"` : une écriture est confirmée quand 2 nœuds sur 3 l'ont reçue. Elle ne disparaîtra pas si le primaire tombe.

```python
26          # Pendant une élection, PyMongo attend un nouveau primaire jusqu'à 15 s.
27          serverSelectionTimeoutMS=15000 if settings.MONGO_REPLICA_SET else 3000,
28          tz_aware=True,
29      )
```

Pendant une élection, attendre jusqu'à 15 secondes au lieu de renvoyer une erreur. C'est pourquoi nous n'avons eu aucun appel en échec pendant la panne.

```python
32  def mongo():
33      return _client_mongo(settings.MONGO_USER, settings.MONGO_PASSWORD)[settings.MONGO_BASE]
```

`mongo()` renvoie la base avec le compte habituel. On écrit ensuite `mongo().signalements`.

```python
36  def mongo_lecture():
37      """Compte en lecture seule, pour les statistiques."""
38      client = _client_mongo("agri_readonly", settings.MONGO_LECTURE_PASSWORD)
39      return client[settings.MONGO_BASE]
```

Même base, avec le compte de lecture seule.

```python
42  @lru_cache
43  def cache():
44      """Client Redis. Avec Sentinel, il demande l'adresse du maître à chaque connexion."""
45      options = {
46          "username": settings.REDIS_USER,
47          "password": settings.REDIS_PASSWORD,
48          "db": settings.REDIS_DB,
49          "decode_responses": True,
50          "socket_connect_timeout": 1,
51          "socket_timeout": 5,
52      }
```

Options de Redis. `decode_responses` : recevoir du texte et non des octets. Délai de connexion d'une seconde : si Redis est en panne, on le sait vite.

```python
53      if not settings.REDIS_SENTINELS:
54          return redis.Redis(host=settings.REDIS_HOST, **options)
```

Sans Sentinel, connexion directe.

```python
55      adresses = [hote.split(":") for hote in settings.REDIS_SENTINELS.split(",")]
56      sentinel = Sentinel(
57          adresses,
58          sentinel_kwargs={
59              "username": "agri_client",
60              "password": settings.REDIS_SENTINEL_PASSWORD,
61              "socket_connect_timeout": 1,
62              "socket_timeout": 1,
63          },
64          **options,
65      )
66      return sentinel.master_for("agrivision")
```

Avec Sentinel : on lui donne les trois adresses, et `master_for` demande qui est le maître à chaque nouvelle connexion. Après une panne, le code suit seul le nouveau maître.

<a id="f-backend-core-models-py"></a>

## `backend/core/models.py`

**Rôle.** Décrit les tables PostgreSQL sous forme de classes Python. C'est l'**ORM** : une classe est une table, un attribut est une colonne, un objet est une ligne.

```python
1  """Tables PostgreSQL (section 10.2 du cahier des charges)."""
2  import uuid
3
4  from django.contrib.auth.base_user import AbstractBaseUser, BaseUserManager
5  from django.db import models
6  from django.db.models import Q
```

Imports. `Q` sert à écrire des conditions.

```python
 9  class GestionnaireUtilisateur(BaseUserManager):
10      def create_user(self, email, password, **champs):
11          # L'email est normalisé en minuscules : « A@x.ma » et « a@x.ma » sont le même compte.
12          utilisateur = self.model(email=email.strip().lower(), **champs)
13          utilisateur.set_password(password)  # hache le mot de passe
14          utilisateur.save(using=self._db)
15          return utilisateur
```

Création d'un compte. L'email est mis en minuscules. `set_password` **hache** le mot de passe : on garde une empreinte, jamais le mot de passe lui-même. `**champs` recueille les autres informations, comme le nom.

```python
17      def get_by_natural_key(self, email):
18          return self.get(email=email.strip().lower())
```

Recherche d'un compte par email, sans tenir compte des majuscules.

```python
21  class Utilisateur(AbstractBaseUser):
22      class Role(models.TextChoices):
23          AGRICULTEUR = "agriculteur"
24          TECHNICIEN = "technicien"
25          ADMINISTRATEUR = "administrateur"
```

Table des utilisateurs et ses trois rôles.

```python
27      nom = models.CharField(max_length=100)
28      email = models.EmailField(unique=True)
29      password = models.CharField(max_length=128, db_column="mot_de_passe_hash")
30      role = models.CharField(max_length=20, choices=Role, default=Role.AGRICULTEUR)
```

Nom, email unique, mot de passe haché, rôle. Tout nouveau compte est agriculteur.

```python
31      # Centre de la zone d'alerte, choisi par l'utilisateur.
32      latitude = models.FloatField(null=True, blank=True)
33      longitude = models.FloatField(null=True, blank=True)
34      consentement_localisation = models.BooleanField(default=False)
35      date_inscription = models.DateTimeField(auto_now_add=True)
```

Zone d'alerte. `null=True` : la valeur peut être absente. Le consentement est faux par défaut : c'est à l'utilisateur de dire oui.

```python
36      last_login = None  # champ de Django dont nous n'avons pas besoin
```

Supprime un champ de Django inutile ici.

```python
38      objects = GestionnaireUtilisateur()
39      USERNAME_FIELD = "email"
40      REQUIRED_FIELDS = ["nom"]
```

Relie le gestionnaire. L'email sert d'identifiant de connexion.

```python
42      class Meta:
43          db_table = "utilisateur"
44          constraints = [
45              models.CheckConstraint(
46                  name="utilisateur_role_valide",
47                  condition=Q(role__in=["agriculteur", "technicien", "administrateur"]),
48              ),
```

Nom de la table, et première contrainte : le rôle est l'un des trois. Même un programme qui contournerait notre code serait refusé par la base.

```python
49              models.CheckConstraint(
50                  name="utilisateur_zone_valide",
51                  condition=Q(latitude=None, longitude=None)
52                  | Q(latitude__range=(-85, 85), longitude__range=(-180, 180)),
53              ),
54          ]
```

Deuxième contrainte : soit pas de position du tout, soit une position valide. `|` signifie « ou ».

```python
57  class Culture(models.Model):
58      nom = models.CharField(max_length=50, unique=True)
59      code_classe_saine = models.CharField(max_length=80, unique=True)
60
61      class Meta:
62          db_table = "culture"
```

Cultures. `code_classe_saine` relie la culture à la classe de l'IA, par exemple `Tomato___healthy`.

```python
65  class Maladie(models.Model):
66      culture = models.ForeignKey(Culture, on_delete=models.PROTECT, related_name="maladies")
67      nom = models.CharField(max_length=100)
68      code_classe = models.CharField(max_length=80, unique=True)
69
70      class Meta:
71          db_table = "maladie"
```

Maladies. `ForeignKey` est une clé étrangère : chaque maladie appartient à une culture. `PROTECT` interdit d'effacer une culture encore utilisée.

```python
74  class ModeleIA(models.Model):
75      version = models.CharField(max_length=50, unique=True)
76      precision_test = models.FloatField(null=True)
77      date = models.DateTimeField(auto_now_add=True)
78
79      class Meta:
80          db_table = "modele_ia"
```

Versions du modèle d'IA. On sait toujours quel modèle a donné quel résultat.

```python
83  class Diagnostic(models.Model):
84      class Resultat(models.TextChoices):
85          MALADE = "malade"
86          SAINE = "saine"
87          INCERTAIN = "incertain"
```

Table des diagnostics et ses trois résultats.

```python
89      # L'identifiant est créé par le téléphone : un renvoi après coupure ne crée pas de doublon.
90      id = models.UUIDField(primary_key=True, default=uuid.uuid4)
```

Identifiant **UUID**, créé par le téléphone. C'est une suite de 36 caractères, pratiquement unique au monde. Il peut donc être choisi sans demander au serveur.

```python
91      utilisateur = models.ForeignKey(
92          Utilisateur, on_delete=models.CASCADE, related_name="diagnostics"
93      )
```

Auteur. `CASCADE` : effacer un compte efface ses diagnostics.

```python
 94      resultat = models.CharField(max_length=10, choices=Resultat)
 95      maladie = models.ForeignKey(Maladie, on_delete=models.PROTECT, null=True)
 96      culture = models.ForeignKey(Culture, on_delete=models.PROTECT, null=True)
 97      modele = models.ForeignKey(ModeleIA, on_delete=models.PROTECT)
 98      chemin_image = models.CharField(max_length=200)
 99      confiance = models.FloatField()
100      # Autres maladies à comparer (numéro et nom), de la plus probable à la moins probable.
101      possibles = models.JSONField(default=list)
102      latitude = models.FloatField(null=True)
103      longitude = models.FloatField(null=True)
104      date = models.DateTimeField()
```

Résultat, maladie ou culture, version du modèle, photo, confiance, position facultative, date.

```python
106      class Meta:
107          db_table = "diagnostic"
108          ordering = ["-date"]
109          indexes = [
110              models.Index(fields=["utilisateur", "-date"], name="diagnostic_historique"),
111              models.Index(fields=["maladie", "date"], name="diagnostic_par_maladie"),
112          ]
```

Tri par défaut du plus récent au plus ancien. Deux index : l'historique d'un utilisateur, et les statistiques par maladie.

```python
113          constraints = [
114              # Le résultat et les clés étrangères ne peuvent pas se contredire.
115              models.CheckConstraint(
116                  name="diagnostic_resultat_coherent",
117                  condition=Q(resultat="malade", maladie__isnull=False, culture__isnull=True)
118                  | Q(resultat="saine", maladie__isnull=True, culture__isnull=False)
119                  | Q(resultat="incertain", maladie__isnull=True, culture__isnull=True),
120              ),
```

Contrainte de cohérence : « malade » exige une maladie, « saine » exige une culture, « incertain » n'a ni l'une ni l'autre.

```python
121              models.CheckConstraint(
122                  name="diagnostic_confiance_valide", condition=Q(confiance__range=(0, 1))
123              ),
124          ]
```

La confiance est entre 0 et 1.

```python
127  class Outbox(models.Model):
128      """Boîte d'envoi : travaux à faire dans MongoDB ou Redis après une écriture PostgreSQL.
129
130      La ligne est écrite dans la même transaction que la donnée. Si une base est en panne,
131      le travail n'est pas perdu : le worker le reprend plus tard.
132      """
```

Boîte d'envoi (*outbox*). Relisez ce commentaire : c'est une des idées les plus importantes du projet.

```python
134      class Type(models.TextChoices):
135          JOURNAL_INFERENCE = "journal_inference"
136          ZONE_ALERTE = "zone_alerte"
137          COMPTE_SUPPRIME = "compte_supprime"
138
139      class Statut(models.TextChoices):
140          EN_ATTENTE = "en_attente"
141          TRAITE = "traite"
142          ECHEC = "echec"
```

Trois types de travaux et trois états.

```python
144      type = models.CharField(max_length=30, choices=Type)
145      charge_utile = models.JSONField(default=dict)
146      statut = models.CharField(max_length=15, choices=Statut, default=Statut.EN_ATTENTE)
147      tentatives = models.PositiveIntegerField(default=0)
148      date = models.DateTimeField(auto_now_add=True)
```

Type, contenu en JSON, état, nombre d'essais, date.

```python
150      class Meta:
151          db_table = "outbox"
152          indexes = [
153              models.Index(
154                  fields=["id"], name="outbox_en_attente", condition=Q(statut="en_attente")
155              )
156          ]
```

Index partiel : il ne contient que les travaux en attente, donc il reste petit.

<a id="f-backend-core-erreurs-py"></a>

## `backend/core/erreurs.py`

**Rôle.** Donne la même forme à toutes les erreurs. L'application peut les traiter à un seul endroit.

```python
 1  """Toutes les erreurs de l'API ont la même forme : {"erreur": code, "message": texte}."""
 2  import logging
 3
 4  from django.db import OperationalError
 5  from pymongo.errors import ConnectionFailure
 6  from redis.exceptions import ConnectionError as RedisConnectionError
 7  from redis.exceptions import TimeoutError as RedisTimeoutError
 8  from rest_framework import status
 9  from rest_framework.exceptions import APIException, ValidationError
10  from rest_framework.response import Response
11
12  journal = logging.getLogger("core")
```

Imports et journal. `as` renomme un import pour éviter une confusion : `ConnectionError` existe déjà en Python.

```python
14  # Toutes les pannes de Redis qui doivent déclencher un plan B.
15  PANNE_REDIS = (RedisConnectionError, RedisTimeoutError)
```

Les pannes de Redis pour lesquelles il existe un plan B.

```python
16  # ConnectionFailure couvre aussi l'absence de primaire et les délais dépassés.
17  PANNE_BASE = (OperationalError, ConnectionFailure, *PANNE_REDIS)
```

Toutes les pannes de base. `*PANNE_REDIS` insère les éléments de l'autre liste.

```python
20  class ErreurApi(APIException):
21      def __init__(self, code_http, code, message):
22          self.status_code = code_http
23          super().__init__(message, code)
```

Notre propre erreur : un code HTTP, un code court pour l'application, un message pour l'humain.

```python
26  def gestionnaire(exc, contexte):
27      # Import ici : rest_framework.views charge lui-même ce module au démarrage.
28      from rest_framework.views import exception_handler
```

Fonction appelée par le cadre à chaque erreur. L'import est placé ici pour éviter une boucle entre fichiers.

```python
30      if isinstance(exc, PANNE_BASE):
31          journal.error("Base indisponible : %s", exc)
32          return Response(
33              {"erreur": "indisponible", "message": "Service momentanément indisponible."},
34              status=status.HTTP_503_SERVICE_UNAVAILABLE,
35              headers={"Retry-After": "5"},
36          )
```

Une base ne répond pas : code **503** et `Retry-After: 5`, « réessayez dans 5 secondes ».

```python
37      reponse = exception_handler(exc, contexte)
38      if reponse is None:
39          return None  # erreur imprévue : Django la journalise et répond 500
```

Sinon, on laisse le cadre préparer la réponse. Une erreur imprévue donnera un code 500.

```python
40      if isinstance(exc, ValidationError):
41          reponse.data = {
42              "erreur": "validation",
43              "message": "Certaines informations sont incorrectes.",
44              "champs": reponse.data,
45          }
```

Erreur de saisie : on précise quels champs sont faux.

```python
46      else:
47          code = exc.get_codes() if isinstance(exc, APIException) else "introuvable"
48          reponse.data = {
49              "erreur": code if isinstance(code, str) else "jeton_invalide",
50              "message": str(reponse.data.get("detail", "")),
51          }
52      return reponse
```

Autres erreurs : on garde le code court et le message.

<a id="f-backend-core-champs-py"></a>

## `backend/core/champs.py`

**Rôle.** Petits outils de validation partagés.

```python
1  """Champs de validation communs à plusieurs routes."""
2  from rest_framework import serializers
```

Import des *serializers*, qui vérifient et convertissent les données.

```python
5  class Latitude(serializers.FloatField):
6      def __init__(self, **options):
7          # Redis GEO n'accepte pas les latitudes au-delà de ±85°.
8          super().__init__(min_value=-85, max_value=85, **options)
```

Une latitude valide. La limite de 85° vient de Redis.

```python
11  class Longitude(serializers.FloatField):
12      def __init__(self, **options):
13          super().__init__(min_value=-180, max_value=180, **options)
```

Une longitude valide.

```python
16  def langue_demandee(request):
17      return "ar" if request.query_params.get("langue") == "ar" else "fr"
```

Lit la langue demandée dans l'adresse (`?langue=ar`). Toute autre valeur donne le français.

<a id="f-backend-core-droits-py"></a>

## `backend/core/droits.py`

**Rôle.** Qui a le droit de faire quoi. RBAC signifie « droits selon le rôle ».

```python
1  """Droits de l'application selon le rôle (RBAC)."""
2  from rest_framework.permissions import BasePermission
3
4  from .models import Utilisateur
5
6  Role = Utilisateur.Role
```

Imports et raccourci `Role`.

```python
 9  class EstTechnicien(BasePermission):
10      def has_permission(self, request, view):
11          return request.user.role in (Role.TECHNICIEN, Role.ADMINISTRATEUR)
```

Vrai si la personne est technicien **ou** administrateur.

```python
14  class EstAdministrateur(BasePermission):
15      def has_permission(self, request, view):
16          return request.user.role == Role.ADMINISTRATEUR
```

Vrai si la personne est administrateur. Une vue utilise ces classes avec `permission_classes = [EstTechnicien]`.

<a id="f-backend-core-jetons-py"></a>

## `backend/core/jetons.py`

**Rôle.** Vérifie les jetons et permet de les annuler.

```python
1  """Jetons JWT : vérification et révocation.
2
3  Un JWT reste valide jusqu'à sa date de fin. Pour pouvoir se déconnecter avant, on note
4  son identifiant (jti) dans Redis pendant le temps qu'il lui reste à vivre.
5  """
```

Le problème : un jeton JWT est valable jusqu'à sa date de fin, comme un billet daté. Pour se déconnecter avant, il faut une liste de billets annulés.

```python
 6  import logging
 7  import time
 8
 9  from rest_framework_simplejwt.authentication import JWTAuthentication
10  from rest_framework_simplejwt.exceptions import InvalidToken
11
12  from .bases import cache
13  from .erreurs import PANNE_REDIS
14
15  journal = logging.getLogger("core")
```

Imports et journal.

```python
18  def revoquer(jeton):
19      reste = int(jeton["exp"] - time.time())
20      if reste > 0:
21          cache().set(f"jwt:revoque:{jeton['jti']}", 1, ex=reste)
```

Annuler : on note le numéro du jeton (`jti`) dans Redis. `ex=reste` : la note s'efface d'elle-même quand le jeton aurait expiré. La liste ne grossit donc jamais.

```python
24  def est_revoque(jeton):
25      return bool(cache().exists(f"jwt:revoque:{jeton['jti']}"))
```

Le jeton est-il dans la liste ?

```python
28  class AuthentificationJWT(JWTAuthentication):
29      def get_validated_token(self, raw_token):
30          jeton = super().get_validated_token(raw_token)
```

Notre authentification complète celle de la bibliothèque. `super()` appelle d'abord la vérification normale : signature et date.

```python
31          try:
32              revoque = est_revoque(jeton)
33          except PANNE_REDIS:
34              # Choix assumé : si Redis est en panne, l'application continue. Le risque est
35              # limité, car un jeton d'accès ne vit que 15 minutes.
36              journal.warning("Redis en panne : révocation non vérifiée.")
37              revoque = False
```

Puis on regarde la liste. Si Redis est en panne, on accepte le jeton. C'est un choix : mieux vaut une application qui marche, sachant que le jeton ne vit que 15 minutes.

```python
38          if revoque:
39              raise InvalidToken("Session terminée.")
40          return jeton
```

Jeton annulé : refus.

<a id="f-backend-core-foyers-py"></a>

## `backend/core/foyers.py`

**Rôle.** Deux règles communes à l'API et au worker.

```python
1  """Foyers : règles communes à l'API et au worker."""
2  import json
3  from datetime import timedelta
4
5  from django.conf import settings
6  from django.utils import timezone
7
8  from .bases import CANAL_FOYERS, cache
```

Imports.

```python
11  def limite_activite():
12      """Un foyer plus ancien que cette date n'est plus actif."""
13      return timezone.now() - timedelta(days=settings.DUREE_FOYER_JOURS)
```

Date limite : aujourd'hui moins 30 jours. Un foyer plus ancien n'est plus actif.

```python
16  def publier(uuid, evenement):
17      """Prévient le worker. Lève une erreur si Redis est en panne."""
18      cache().publish(CANAL_FOYERS, json.dumps({"uuid": uuid, "evenement": evenement}))
```

Publie un message dans le canal Redis : « regarde ce foyer ».

<a id="f-backend-core-fiches-py"></a>

## `backend/core/fiches.py`

**Rôle.** Lit les fiches avec le modèle **cache-aside** : chercher d'abord dans Redis, sinon dans MongoDB, puis garder une copie.

```python
 1  """Lecture des fiches maladies : Redis d'abord, MongoDB sinon (F5)."""
 2  import json
 3  import logging
 4
 5  from django.conf import settings
 6
 7  from .bases import cache, mongo
 8  from .erreurs import PANNE_REDIS
 9
10  journal = logging.getLogger("core")
```

Imports et journal.

```python
13  def cle_cache(maladie_id, langue):
14      return f"fiche:{maladie_id}:{langue}"
```

Nom de la clé, par exemple `fiche:3:ar`.

```python
17  def lire_fiche(maladie_id, langue):
18      """Renvoie la fiche et sa provenance (« redis » ou « mongodb »)."""
19      cle = cle_cache(maladie_id, langue)
20      try:
21          if texte := cache().get(cle):
22              return json.loads(texte), "redis"
```

Cherche dans Redis. `:=` affecte et teste en une fois : « si je trouve un texte, je l'appelle `texte` ».

```python
23      except PANNE_REDIS:
24          journal.warning("Redis en panne : fiche lue dans MongoDB.")
```

Redis en panne : on continue avec MongoDB.

```python
25      fiche = mongo().fiches_maladies.find_one(
26          {"maladie_id": maladie_id, "langue": langue}, {"_id": 0}
27      )
```

Lecture dans MongoDB. `{"_id": 0}` demande de ne pas renvoyer l'identifiant interne.

```python
28      if fiche:
29          try:
30              cache().set(cle, json.dumps(fiche), ex=settings.CACHE_FICHE_SECONDES)
31          except PANNE_REDIS:
32              pass  # la fiche reste disponible, seulement moins vite
33      return fiche, "mongodb"
```

Garde une copie pour une heure. Une panne de Redis ici n'a pas d'importance.

```python
36  def modifier_fiche(maladie_id, langue, champs):
37      resultat = mongo().fiches_maladies.update_one(
38          {"maladie_id": maladie_id, "langue": langue}, {"$set": champs}
39      )
```

Modifie la fiche dans MongoDB. `$set` change seulement les champs donnés.

```python
40      try:
41          cache().delete(cle_cache(maladie_id, langue))
42      except PANNE_REDIS:
43          # L'ancienne version peut rester visible, au plus 1 h (durée de vie du cache).
44          journal.warning("Redis en panne : cache de la fiche %s non effacé.", maladie_id)
```

**Efface** la copie du cache, pour que la prochaine lecture prenne la nouvelle version.

```python
45      return resultat.matched_count == 1
```

Renvoie vrai si une fiche a été trouvée.

<a id="f-backend-core-requetes-py"></a>

## `backend/core/requetes.py`

**Rôle.** Les requêtes avancées à présenter pour le module NoSQL & Big Data.

```python
1  """Les requêtes PostgreSQL et MongoDB à démontrer (section 12 du cahier des charges)."""
2  from django.db import connections
3
4  from .bases import mongo_lecture
```

Imports.

```python
 6  # Jointure de trois tables : maladies les plus détectées, par mois.
 7  MALADIES_PAR_MOIS = """
 8  SELECT to_char(date_trunc('month', d.date), 'YYYY-MM') AS mois,
 9         c.nom AS culture, m.nom AS maladie, COUNT(*) AS total
10  FROM diagnostic d
11  JOIN maladie m ON m.id = d.maladie_id
12  JOIN culture c ON c.id = m.culture_id
13  WHERE d.date >= now() - interval '12 months'
14  GROUP BY 1, 2, 3
15  ORDER BY 1 DESC, 4 DESC
16  """
```

**Jointure** de trois tables. `date_trunc('month', …)` ramène chaque date au premier du mois. `GROUP BY 1, 2, 3` : regrouper par les trois premières colonnes. `COUNT(*)` compte les lignes de chaque groupe.

```python
18  # Fonction fenêtre : LAG lit la ligne du mois précédent pour la même version du modèle.
19  CONFIANCE_PAR_VERSION = """
20  WITH par_mois AS (
21    SELECT mo.version, date_trunc('month', d.date) AS mois,
22           AVG(d.confiance) AS confiance, COUNT(*) AS total
23    FROM diagnostic d JOIN modele_ia mo ON mo.id = d.modele_id
24    GROUP BY 1, 2
25  )
```

`WITH … AS` crée une table provisoire : la confiance moyenne par version et par mois.

```python
26  SELECT version, to_char(mois, 'YYYY-MM') AS mois, total,
27         ROUND(confiance::numeric, 3)::float AS confiance,
28         ROUND((confiance - LAG(confiance) OVER (
29           PARTITION BY version ORDER BY mois
30         ))::numeric, 3)::float AS evolution
31  FROM par_mois
32  ORDER BY version, mois
33  """
```

**Fonction de fenêtre.** `LAG(confiance)` lit la valeur de la ligne précédente. `PARTITION BY version` : chaque version est traitée à part. La différence donne l'évolution d'un mois à l'autre.

```python
36  def sql(requete, parametres=()):
37      """Exécute une requête avec le compte en lecture seule."""
38      with connections["lecture"].cursor() as curseur:
39          curseur.execute(requete, parametres)
40          colonnes = [c.name for c in curseur.description]
41          return [dict(zip(colonnes, ligne, strict=True)) for ligne in curseur.fetchall()]
```

Exécute une requête avec le compte de lecture et transforme chaque ligne en dictionnaire. `zip` associe les noms de colonnes et les valeurs. Les valeurs variables passent par `parametres`, jamais collées dans le texte : c'est la protection contre l'injection SQL.

```python
44  def foyers_par_maladie(longitude, latitude, rayon_km):
45      """$geoNear puis $group : nombre de foyers par maladie autour d'un point."""
46      return list(mongo_lecture().signalements.aggregate([
47          {"$geoNear": {"near": {"type": "Point", "coordinates": [longitude, latitude]},
48                        "distanceField": "distance", "maxDistance": rayon_km * 1000,
49                        "query": {"statut": {"$ne": "rejete"}}}},
50          {"$group": {"_id": "$maladie_id", "total": {"$sum": 1},
51                      "plus_proche_m": {"$min": "$distance"}}},
52          {"$sort": {"total": -1}},
53      ]))
```

**Agrégation MongoDB** en trois étapes. `$geoNear` : foyers proches, avec leur distance. `$group` : un groupe par maladie. `$sort` : du plus grand au plus petit.

```python
56  def foyers_par_semaine(depuis):
57      """Agrégation par semaine : évolution du nombre de foyers."""
58      return list(mongo_lecture().signalements.aggregate([
59          {"$match": {"date": {"$gte": depuis}, "statut": {"$ne": "rejete"}}},
60          {"$group": {"_id": {"$dateTrunc": {"date": "$date", "unit": "week",
61                                             "startOfWeek": "monday"}},
62                      "total": {"$sum": 1}}},
63          {"$sort": {"_id": 1}},
64          {"$project": {"_id": 0, "total": 1,
65                        "semaine": {"$dateToString": {"date": "$_id", "format": "%Y-%m-%d"}}}},
66      ]))
```

Nombre de foyers par semaine. `$match` filtre, `$dateTrunc` ramène au lundi, `$project` choisit les champs de sortie.
