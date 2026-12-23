# Code 6 : les tests du serveur

Un **test automatique** est un petit programme qui utilise notre code et vérifie le résultat. S'il échoue, on sait immédiatement qu'une modification a cassé quelque chose.

**Lire un test :** `assertEqual(a, b)` exige que `a` soit égal à `b`. `assertIn(x, y)` : `x` est dans `y`. `assertRaises(E)` : le code doit provoquer l'erreur `E`. `patch("chemin", …)` remplace provisoirement une fonction par une fausse, par exemple pour simuler une panne.

## Fichiers de cette partie

- [backend/core/tests/base.py](#f-backend-core-tests-base-py)
- [backend/core/tests/test_compte.py](#f-backend-core-tests-test-compte-py)
- [backend/core/tests/test_diagnostics.py](#f-backend-core-tests-test-diagnostics-py)
- [backend/core/tests/test_expert.py](#f-backend-core-tests-test-expert-py)
- [backend/core/tests/test_foyers.py](#f-backend-core-tests-test-foyers-py)
- [backend/core/tests/test_securite.py](#f-backend-core-tests-test-securite-py)
- [backend/core/tests/test_meteo.py](#f-backend-core-tests-test-meteo-py)

<a id="f-backend-core-tests-base-py"></a>

## `backend/core/tests/base.py`

**Rôle.** Outils partagés par tous les tests.

```python
 1  """Outils communs aux tests."""
 2  import io
 3  import os
 4
 5  import redis
 6  from django.conf import settings
 7  from django.test import TestCase
 8  from PIL import Image
 9  from pymongo import MongoClient
10  from rest_framework.test import APIClient
11
12  from core import bases, ia
13  from core.management.commands.initialiser_donnees import Command as InitialiserDonnees
14  from core.models import Maladie, Utilisateur
```

Imports.

```python
16  MOT_DE_PASSE = "Olivier-2027!"
17  CASABLANCA = (33.57, -7.59)
18  A_5_KM = (33.61, -7.59)
19  RABAT = (34.02, -6.84)
```

Un mot de passe et trois lieux : Casablanca, un point à environ 4,5 km, et Rabat, trop loin pour recevoir une alerte.

```python
22  def redis_avec(utilisateur, variable):
23      return redis.Redis(
24          host=settings.REDIS_HOST, username=utilisateur, password=os.environ[variable],
25          db=settings.REDIS_DB, decode_responses=True,
26      )
27
28
29  def mongo_avec(utilisateur, variable, auth="agrivision"):
30      client = MongoClient(
31          settings.MONGO_HOSTS, username=utilisateur, password=os.environ[variable],
32          authSource=auth, tz_aware=True,
33      )
34      return client[settings.MONGO_BASE]
```

Se connecter à Redis ou à MongoDB avec un compte choisi.

```python
37  class Composant:
38      """Fait tourner un bloc de code avec les comptes MongoDB et Redis du worker.
39
40      L'API et le worker partagent les mêmes fonctions : seuls les comptes changent.
41      """
42
43      def __enter__(self):
44          self.reglages = {
45              "MONGO_USER": "agri_worker", "MONGO_PASSWORD": os.environ["MONGO_WORKER_PASSWORD"],
46              "REDIS_USER": "agri_worker", "REDIS_PASSWORD": os.environ["REDIS_WORKER_PASSWORD"],
47          }
48          self.anciens = {cle: getattr(settings, cle) for cle in self.reglages}
49          self._appliquer(self.reglages)
50
51      def __exit__(self, *erreur):
52          self._appliquer(self.anciens)
```

`Composant` s'utilise avec `with`. `__enter__` prend les comptes du worker, `__exit__` remet ceux de l'API. On vérifie ainsi le worker avec ses vrais droits.

```python
54      def _appliquer(self, reglages):
55          for cle, valeur in reglages.items():
56              setattr(settings, cle, valeur)
57          bases.cache.cache_clear()
```

Applique les réglages et oublie l'ancienne connexion Redis.

```python
60  class TestApi(TestCase):
61      databases = {"default", "lecture"}
62      # Les comptes administrateurs servent seulement à préparer et vider les bases de test.
63
64      @classmethod
65      def setUpClass(cls):
66          super().setUpClass()
67          cls.admin_mongo = mongo_avec("admin", "MONGO_ADMIN_PASSWORD", "admin")
68          cls.admin_redis = redis_avec("admin", "REDIS_ADMIN_PASSWORD")
```

Classe mère des tests. Les comptes administrateurs servent uniquement à vider les bases.

```python
70      def setUp(self):
71          bases.cache.cache_clear()
72          self.admin_redis.flushdb()
73          for collection in self.admin_mongo.list_collection_names():
74              self.admin_mongo[collection].delete_many({})
75          InitialiserDonnees(stdout=io.StringIO()).handle()
76          self.mildiou = Maladie.objects.get(code_classe="Tomato___Late_blight")
```

`setUp` est exécuté **avant chaque test** : bases vidées, données de départ remises. Les tests ne s'influencent donc pas.

```python
78      def compte(self, nom, role="agriculteur", zone=None):
79          """Crée un compte et renvoie un client déjà connecté."""
80          utilisateur = Utilisateur.objects.create_user(
81              f"{nom}@test.ma", MOT_DE_PASSE, nom=nom, role=role
82          )
83          client = APIClient()
84          session = client.post(
85              "/api/auth/login", {"email": utilisateur.email, "mot_de_passe": MOT_DE_PASSE}
86          ).json()
87          client.credentials(HTTP_AUTHORIZATION=f"Bearer {session['access']}")
88          client.session_jwt = session
89          client.utilisateur = utilisateur
```

Crée un compte, le connecte et renvoie un client prêt à appeler l'API.

```python
90          if zone:
91              reponse = client.patch("/api/me", {
92                  "latitude": zone[0], "longitude": zone[1], "consentement_localisation": True,
93              }, format="json")
94              assert reponse.status_code == 200, reponse.content
95          return client
```

Lui donne une zone d'alerte si on le demande.

```python
 98  def photo(couleur=(40, 120, 40), format="JPEG", exif=None):
 99      fichier = io.BytesIO()
100      options = {"exif": exif} if exif else {}
101      Image.new("RGB", (300, 200), couleur).save(fichier, format, **options)
102      fichier.seek(0)
103      fichier.name = "feuille.jpg"
104      return fichier
```

Fabrique une fausse photo unie en mémoire.

```python
107  def prediction(code, confiance=0.93):
108      return ia.Prediction(code, confiance, {"x": confiance}, "test-1", 0.95)
```

Fabrique une fausse réponse de l'IA, pour choisir le résultat.

<a id="f-backend-core-tests-test-compte-py"></a>

## `backend/core/tests/test_compte.py`

**Rôle.** Inscription, connexion, sessions et profil.

```python
1  from unittest.mock import patch
2
3  from redis.exceptions import ConnectionError as PanneRedis
4  from rest_framework.test import APIClient
5
6  from core.models import Outbox, Utilisateur
7
8  from .base import CASABLANCA, MOT_DE_PASSE, TestApi
9
```

Imports.

```python
11  class TestCompte(TestApi):
12      def inscrire(self, **champs):
13          donnees = {"nom": "Amina", "email": "Amina@Test.ma", "mot_de_passe": MOT_DE_PASSE}
14          return APIClient().post("/api/auth/register", donnees | champs)
15
16      def connecter(self, mot_de_passe=MOT_DE_PASSE, email="amina@test.ma"):
17          return APIClient().post(
18              "/api/auth/login", {"email": email, "mot_de_passe": mot_de_passe}
19          )
```

Deux raccourcis : s'inscrire et se connecter.

```python
21      def test_inscription_puis_connexion(self):
22          self.assertEqual(self.inscrire().status_code, 201)
23          utilisateur = Utilisateur.objects.get(email="amina@test.ma")
24          self.assertNotIn(MOT_DE_PASSE, utilisateur.password)  # haché
25          self.assertEqual(self.connecter().status_code, 200)
```

Inscription puis connexion. Le mot de passe n'apparaît pas dans la base.

```python
27      def test_inscription_ne_permet_pas_de_choisir_son_role(self):
28          reponse = self.inscrire(role="administrateur")
29          self.assertEqual(reponse.json()["utilisateur"]["role"], "agriculteur")
```

Demander le rôle administrateur à l'inscription ne marche pas.

```python
31      def test_inscription_refusee(self):
32          self.inscrire()
33          self.assertIn("email", self.inscrire().json()["champs"])
34          faible = self.inscrire(email="b@test.ma", mot_de_passe="12345678")
35          self.assertIn("mot_de_passe", faible.json()["champs"])
```

Email déjà pris et mot de passe trop faible sont refusés, avec le nom du champ.

```python
37      def test_meme_message_si_compte_inconnu(self):
38          self.inscrire()
39          faux = self.connecter("mauvais")
40          inconnu = self.connecter("mauvais", "inconnu@test.ma")
41          self.assertEqual(faux.status_code, 401)
42          self.assertEqual(faux.json(), inconnu.json())
```

Réponse identique pour un mauvais mot de passe et un compte inconnu.

```python
44      def test_blocage_apres_trop_de_tentatives(self):
45          self.inscrire()
46          for _ in range(5):
47              self.assertEqual(self.connecter("mauvais").status_code, 401)
48          # Même le bon mot de passe est refusé pendant le blocage.
49          self.assertEqual(self.connecter().status_code, 429)
50          self.assertGreater(self.admin_redis.ttl("login:amina@test.ma"), 0)
```

Après 5 échecs, même le bon mot de passe est bloqué (429), et le blocage a une fin.

```python
52      def test_connexion_reussie_remet_le_compteur_a_zero(self):
53          self.inscrire()
54          for _ in range(4):
55              self.connecter("mauvais")
56          self.assertEqual(self.connecter().status_code, 200)
57          self.assertEqual(self.connecter("mauvais").status_code, 401)
```

Une connexion réussie remet le compteur à zéro.

```python
59      def test_deconnexion_revoque_les_deux_jetons(self):
60          client = self.compte("omar")
61          refresh = {"refresh": client.session_jwt["refresh"]}
62          self.assertEqual(APIClient().post("/api/auth/refresh", refresh).status_code, 200)
63          self.assertEqual(client.post("/api/auth/logout", refresh).status_code, 204)
64          self.assertEqual(client.get("/api/me").status_code, 401)
65          self.assertEqual(APIClient().post("/api/auth/refresh", refresh).status_code, 401)
```

Après la déconnexion, les deux jetons sont refusés.

```python
67      def test_panne_de_redis(self):
68          client = self.compte("omar")
69          refresh = {"refresh": client.session_jwt["refresh"]}
70          with patch("core.jetons.cache", side_effect=PanneRedis), \
71               patch("core.vues.compte.cache", side_effect=PanneRedis):
72              self.assertEqual(client.get("/api/me").status_code, 200)
73              self.assertEqual(self.connecter(email="omar@test.ma").status_code, 200)
74              self.assertEqual(APIClient().post("/api/auth/refresh", refresh).status_code, 503)
```

Redis en panne : lire son profil et se connecter marchent ; renouveler le jeton donne 503.

```python
76      def test_sans_jeton(self):
77          reponse = APIClient().get("/api/me")
78          self.assertEqual(reponse.status_code, 401)
79          self.assertIn("erreur", reponse.json())
```

Sans jeton : 401.

```python
81      def test_zone_effacee_sans_consentement(self):
82          client = self.compte("omar", zone=CASABLANCA)
83          self.assertEqual(Outbox.objects.filter(type="zone_alerte").count(), 1)
84          profil = client.patch("/api/me", {"consentement_localisation": False}, format="json").json()
85          self.assertIsNone(profil["latitude"])
```

Retirer son consentement efface la position.

```python
87      def test_latitude_seule_refusee(self):
88          client = self.compte("omar")
89          self.assertEqual(client.patch("/api/me", {"latitude": 33}, format="json").status_code, 400)
```

Latitude seule refusée.

```python
91      def test_role_non_modifiable_par_le_profil(self):
92          client = self.compte("omar")
93          client.patch("/api/me", {"role": "administrateur"}, format="json")
94          self.assertEqual(client.get("/api/me").json()["role"], "agriculteur")
```

Le rôle ne se change pas par le profil.

```python
 96      def test_suppression_demande_le_mot_de_passe(self):
 97          client = self.compte("omar")
 98          refus = client.delete("/api/me", {"mot_de_passe": "faux"}, format="json")
 99          self.assertEqual(refus.status_code, 403)
100          accord = client.delete("/api/me", {"mot_de_passe": MOT_DE_PASSE}, format="json")
101          self.assertEqual(accord.status_code, 204)
102          self.assertEqual(client.get("/api/me").status_code, 401)
```

Supprimer son compte exige le mot de passe.

```python
104      def test_gestion_des_comptes(self):
105          admin = self.compte("chef", role="administrateur")
106          omar = self.compte("omar")
107          url = f"/api/users/{omar.utilisateur.id}"
108          self.assertEqual(omar.patch(url, {"role": "technicien"}).status_code, 403)
109          self.assertEqual(omar.get("/api/users").status_code, 403)
110          self.assertEqual(admin.patch(url, {"role": "technicien"}).status_code, 200)
111          self.assertEqual(len(admin.get("/api/users").json()), 2)
112          soi = f"/api/users/{admin.utilisateur.id}"
113          self.assertEqual(admin.patch(soi, {"role": "agriculteur"}).status_code, 400)
```

Seul l'administrateur gère les comptes, mais pas le sien.

<a id="f-backend-core-tests-test-diagnostics-py"></a>

## `backend/core/tests/test_diagnostics.py`

**Rôle.** Envoi de photos et fiches.

```python
 1  import io
 2  import tempfile
 3  import uuid
 4  from pathlib import Path
 5  from unittest.mock import patch
 6
 7  from django.conf import settings
 8  from django.db import IntegrityError, transaction
 9  from django.utils import timezone
10  from PIL import Image
11  from redis.exceptions import ConnectionError as PanneRedis
12
13  from core import ia
14  from core.models import Culture, Diagnostic, Maladie, ModeleIA, Outbox
15
16  from .base import TestApi, photo, prediction
```

Imports.

```python
19  class TestDiagnostics(TestApi):
20      def setUp(self):
21          super().setUp()
22          self.client_api = self.compte("omar")
23
24      def envoyer(self, code, client=None, **champs):
25          with patch("core.vues.diagnostics.ia.predire", return_value=prediction(code)):
26              return (client or self.client_api).post("/api/scans", {"image": photo()} | champs)
```

Prépare un compte et un raccourci d'envoi, avec une IA remplacée par une fausse.

```python
28      def test_trois_resultats(self):
29          malade = self.envoyer("Tomato___Late_blight")
30          self.assertEqual(malade.status_code, 201, malade.content)
31          malade = malade.json()
32          self.assertEqual(malade["resultat"], "malade")
33          self.assertEqual(malade["culture"], "Tomate")
34          self.assertIn("symptomes", malade["fiche"])
35          saine = self.envoyer("Potato___healthy").json()
36          self.assertEqual((saine["resultat"], saine["culture"]), ("saine", "Pomme de terre"))
37          self.assertEqual(self.envoyer(None).json()["resultat"], "incertain")
38          self.assertEqual(Outbox.objects.filter(type="journal_inference").count(), 3)
```

Les trois résultats possibles, et un journal demandé pour chacun.

```python
40      def test_simulation_annoncee_et_stable(self):
41          # Un dossier vide : c'est le cas d'un serveur sans modèle installé.
42          with tempfile.TemporaryDirectory() as vide, self.settings(MODELE_DIR=Path(vide)):
43              ia._charger.cache_clear()
44              self.addCleanup(ia._charger.cache_clear)
45              a = self.client_api.post("/api/scans", {"image": photo()}).json()
46              b = self.client_api.post("/api/scans", {"image": photo()}).json()
47          self.assertEqual(a["modele"], "simulation")
48          self.assertTrue(a["simulation"])
49          self.assertEqual(a["resultat"], b["resultat"])
```

Sans modèle, la réponse annonce « simulation » et reste stable.

```python
51      def test_modele_installe(self):
52          """Le modèle livré se charge et connaît exactement les classes de PostgreSQL."""
53          ia._charger.cache_clear()
54          classes = {
55              *Maladie.objects.values_list("code_classe", flat=True),
56              *Culture.objects.values_list("code_classe_saine", flat=True),
57          }
58          resultat = ia.predire(Image.new("RGB", (640, 480), "green"), classes)
59          self.assertNotEqual(resultat.version, ia.VERSION_SIMULATION)
60          self.assertEqual(set(resultat.scores), classes | {ia.AUTRE})
61          self.assertAlmostEqual(sum(resultat.scores.values()), 1, places=2)
62          self.assertIsNone(resultat.code_classe)  # un fond vert uni n'est pas une plante
63          reponse = self.client_api.post("/api/scans", {"image": photo()}).json()
64          self.assertFalse(reponse["simulation"])
```

Avec le **vrai** modèle : ses classes correspondent exactement à celles de PostgreSQL, les probabilités font 1, et un fond vert uni est jugé incertain.

```python
66      def test_maladies_a_comparer(self):
67          scores = {"Tomato___Early_blight": 0.4, "Tomato___Late_blight": 0.35,
68                    "Tomato___healthy": 0.2, "Tomato___Leaf_Mold": 0.04, ia.AUTRE: 0.01}
69          attendu = ["Tomato___Early_blight", "Tomato___Late_blight"]
70          self.assertEqual(ia.autres_possibles(scores, None), attendu)
71          self.assertEqual(ia.autres_possibles(scores, attendu[0]), attendu[1:])
72          self.assertEqual(ia.autres_possibles(scores | {ia.AUTRE: 0.5}, None), [])
73
74          hesitant = prediction(None)
75          hesitant.possibles = attendu
76          with patch("core.vues.diagnostics.ia.predire", return_value=hesitant):
77              reponse = self.client_api.post("/api/scans", {"image": photo()}).json()
78          noms = [Maladie.objects.get(code_classe=c).nom for c in attendu]
79          self.assertEqual([m["nom"] for m in reponse["possibles"]], noms)
```

Les maladies à comparer sont triées, sans plante saine ni maladie déjà annoncée. Elles arrivent bien dans la réponse de l'API.

```python
81      def test_renvoi_sans_doublon(self):
82          identifiant = str(uuid.uuid4())
83          self.assertEqual(self.envoyer(None, id=identifiant).status_code, 201)
84          self.assertEqual(self.envoyer(None, id=identifiant).status_code, 200)
85          self.assertEqual(Diagnostic.objects.count(), 1)
86          autre = self.compte("sara")
87          self.assertEqual(self.envoyer(None, client=autre, id=identifiant).status_code, 409)
```

Renvoyer la même photo ne crée pas de doublon. L'identifiant d'un autre donne 409.

```python
89      def test_fichiers_refuses(self):
90          faux = io.BytesIO(b"<?php echo 1; ?>")
91          faux.name = "photo.jpg"
92          self.assertEqual(self.client_api.post("/api/scans", {"image": faux}).status_code, 400)
93          gif = photo(format="GIF")
94          self.assertEqual(self.client_api.post("/api/scans", {"image": gif}).status_code, 400)
95          with self.settings(TAILLE_IMAGE_MAX=10):
96              lourde = self.client_api.post("/api/scans", {"image": photo()})
97          self.assertEqual(lourde.status_code, 400)
```

Refus d'un faux fichier, d'un format non prévu et d'une photo trop lourde.

```python
 99      def test_gps_de_la_photo_efface(self):
100          exif = Image.Exif()
101          exif.get_ifd(0x8825)[1] = "N"
102          exif[0x8825] = {1: "N", 2: (33.0, 34.0, 0.0)}
103          with patch("core.vues.diagnostics.ia.predire", return_value=prediction(None)):
104              self.client_api.post("/api/scans", {"image": photo(exif=exif)})
105          enregistree = Image.open(settings.MEDIA_ROOT / Diagnostic.objects.get().chemin_image)
106          self.assertEqual(len(enregistree.getexif()), 0)
```

La position GPS cachée dans la photo a disparu du fichier enregistré.

```python
108      def test_diagnostics_prives(self):
109          identifiant = self.envoyer("Tomato___Late_blight").json()["id"]
110          autre = self.compte("sara")
111          for url in (f"/api/scans/{identifiant}", f"/api/scans/{identifiant}/image"):
112              self.assertEqual(self.client_api.get(url).status_code, 200)
113              self.assertEqual(autre.get(url).status_code, 404)
114          self.assertEqual(autre.get("/api/scans").json()["count"], 0)
115          self.assertEqual(self.client_api.get("/api/scans").json()["count"], 1)
```

Les diagnostics d'une personne sont invisibles pour les autres.

```python
117      def test_contrainte_de_coherence(self):
118          modele = ModeleIA.objects.create(version="v")
119          with self.assertRaises(IntegrityError), transaction.atomic():
120              Diagnostic.objects.create(
121                  utilisateur=self.client_api.utilisateur, resultat="malade", modele=modele,
122                  chemin_image="x", confiance=0.9, date=timezone.now(),
123              )
```

La base elle-même refuse un diagnostic « malade » sans maladie.

```python
126  class TestFiches(TestApi):
127      def test_cache_puis_modification(self):
128          omar, admin = self.compte("omar"), self.compte("chef", role="administrateur")
129          url = f"/api/diseases/{self.mildiou.id}"
130          self.assertEqual(omar.get(url).json()["source"], "mongodb")
131          self.assertEqual(omar.get(url).json()["source"], "redis")
132          self.assertEqual(omar.patch(url, {"causes": ["x"]}, format="json").status_code, 403)
133          self.assertEqual(admin.patch(url, {"causes": ["Pluie"]}, format="json").status_code, 200)
134          self.assertEqual(omar.get(url).json()["causes"], ["Pluie"])
```

Première lecture depuis MongoDB, deuxième depuis Redis. Après une modification, la nouvelle version s'affiche.

```python
136      def test_langue_et_panne_de_redis(self):
137          omar = self.compte("omar")
138          url = f"/api/diseases/{self.mildiou.id}?langue=ar"
139          with patch("core.fiches.cache", side_effect=PanneRedis):
140              fiche = omar.get(url).json()
141          self.assertEqual((fiche["langue"], fiche["source"]), ("ar", "mongodb"))
142          self.assertEqual(len(omar.get("/api/diseases").json()), 14)
143          self.assertEqual(omar.get("/api/diseases/999999").status_code, 404)
```

Fiche en arabe, même avec Redis en panne. 14 maladies au total.

<a id="f-backend-core-tests-test-expert-py"></a>

## `backend/core/tests/test_expert.py`

**Rôle.** Diagnostic complet. Gemini est toujours remplacé par une fausse réponse : les tests ne consomment pas de quota.

```python
 1  import json
 2  import time
 3  import urllib.error
 4  from unittest.mock import patch
 5
 6  from core import expert
 7  from core.models import Outbox
 8  from core.worker import effacer_compte
 9
10  from .base import Composant, TestApi, photo, prediction
```

Imports.

```python
12  REPONSE = {
13      "est_une_plante": True, "plante": "Rosier", "nom_scientifique": "Rosa sp.",
14      "etat": "maladie", "probleme": "Maladie des taches noires", "maladie_connue": "aucune",
15      "certitude": "elevee", "gravite": "moyenne",
16      "resume": "Un champignon attaque les feuilles.",
17      "symptomes": ["Taches noires"], "causes": ["Humidité"], "traitements": ["Couper les feuilles"],
18      "prevention": ["Arroser au pied"], "autres_possibilites": [],
19  }
20  ACCORD = {"accord": True}
```

Une réponse type et l'accord.

```python
23  class TestDiagnosticComplet(TestApi):
24      def setUp(self):
25          super().setUp()
26          self.omar = self.compte("omar")
27          reglages = self.settings(GEMINI_CLE="cle-de-test", EXPERT_PAUSE=0)
28          reglages.enable()
29          self.addCleanup(reglages.disable)
30          with patch("core.vues.diagnostics.ia.predire", return_value=prediction(None)):
31              self.scan = self.omar.post("/api/scans", {"image": photo()}).json()
32          self.url = f"/api/scans/{self.scan['id']}/complet"
```

Prépare un diagnostic incertain. La clé est fausse, exprès.

```python
34      def demander(self, reponse=None, client=None, url=None, corps=ACCORD):
35          options = {"side_effect": reponse} if isinstance(reponse, Exception) else {
36              "return_value": json.dumps(reponse or REPONSE)}
37          with patch("core.expert._appeler", **options) as self.appel:
38              return (client or self.omar).post(url or self.url, corps, format="json")
```

Raccourci pour demander un diagnostic complet avec la réponse ou l'erreur voulue.

```python
40      def test_reponse_gardee_une_fois_par_langue(self):
41          self.assertTrue(self.scan["complet_disponible"])
42          premiere = self.demander()
43          self.assertEqual(premiere.status_code, 201, premiere.content)
44          self.assertEqual(premiere.json()["plante"], "Rosier")
45          self.assertNotIn("utilisateur_id", premiere.json())
46          self.assertEqual(self.demander().status_code, 200)
47          self.appel.assert_not_called()
48          self.assertEqual(self.demander(url=self.url + "?langue=ar").status_code, 201)
49          self.assertEqual(self.appel.call_args.args[1], "arabe standard simple")
```

La réponse est gardée : la deuxième demande n'appelle pas Gemini. Une autre langue fait un nouvel appel.

```python
51      def test_accord_et_vie_privee(self):
52          self.assertEqual(self.demander(corps={}).json()["erreur"], "accord_requis")
53          self.appel.assert_not_called()
54          self.demander()
55          self.assertEqual(self.demander(client=self.compte("sara")).status_code, 404)
```

Sans accord, rien n'est envoyé. Une autre personne reçoit 404.

```python
57      def test_erreurs_du_fournisseur(self):
58          quota = urllib.error.HTTPError("u", 429, "", {}, None)
59          cas = [
60              (quota, 429, "complet_quota"), (TimeoutError(), 502, "complet_echec"),
61              ({"plante": "Rosier"}, 502, "complet_echec"),
62              (REPONSE | {"etat": "parfait"}, 502, "complet_echec"),
63          ]
64          for reponse, code, erreur in cas:
65              r = self.demander(reponse)
66              self.assertEqual((r.status_code, r.json()["erreur"]), (code, erreur))
67          self.assertEqual(self.admin_mongo.diagnostics_complets.count_documents({}), 0)
```

Quota, délai dépassé, réponse incomplète ou valeur inconnue : une erreur claire, et rien n'est enregistré.

```python
69      def test_sans_cle_et_limite_du_jour(self):
70          with self.settings(GEMINI_CLE=""):
71              self.assertEqual(self.demander().json()["erreur"], "complet_inactif")
72              detail = self.omar.get(f"/api/scans/{self.scan['id']}").json()
73              self.assertFalse(detail["complet_disponible"])
74          with self.settings(EXPERT_MAX_PAR_JOUR=0):
75              self.assertEqual(self.demander().json()["erreur"], "complet_quota")
```

Sans clé, la fonction est annoncée comme indisponible. La limite du jour est respectée.

```python
77      def interroger(self, **modeles):
78          """Remplace les trois modèles par des fonctions et renvoie le modèle retenu."""
79          def appeler(image, langue, modele, delai):
80              self.appels.append(modele)
81              return modeles["m" + modele.split("-")[1].replace(".", "_")]()
82          self.appels = []
83          with patch("core.expert._appeler", side_effect=appeler):
84              return expert.diagnostiquer(b"jpeg", "fr")[1]
```

Raccourci : remplace chaque modèle par une fonction et renvoie le nom de celui qui est retenu.

```python
86      @staticmethod
87      def apres(secondes):
88          def repondre():
89              time.sleep(secondes)
90              return json.dumps(REPONSE)
91          return repondre
92
93      @staticmethod
94      def refus(code):
95          def repondre():
96              raise urllib.error.HTTPError("u", code, "", {}, None)
97          return repondre
```

Deux fausses réponses : l'une arrive après un délai, l'autre est une erreur HTTP.

```python
 99      def test_le_plus_precis_gagne_s_il_est_rapide(self):
100          with self.settings(EXPERT_PATIENCE=5):
101              modele = self.interroger(
102                  m3_8=self.apres(0.2), m3_6=self.apres(0), m3_5=self.apres(0))
103          self.assertEqual(modele, "gemini-3.8-flash")
```

Le modèle le plus précis gagne s'il répond pendant ses secondes d'avance.

```python
105      def test_le_rapide_gagne_si_les_autres_tardent(self):
106          debut = time.monotonic()
107          with self.settings(EXPERT_PATIENCE=0.2):
108              modele = self.interroger(
109                  m3_8=self.apres(1.5), m3_6=self.apres(1.5), m3_5=self.apres(0))
110          self.assertEqual(modele, "gemini-3.5-flash-lite")
111          self.assertLess(time.monotonic() - debut, 1)
```

S'il tarde, la réponse rapide est gardée, et on n'attend pas les autres.

```python
113      def test_pas_d_attente_si_les_precis_ont_echoue(self):
114          debut = time.monotonic()
115          modele = self.interroger(m3_8=self.refus(503), m3_6=self.refus(429), m3_5=self.apres(0.1))
116          self.assertEqual(modele, "gemini-3.5-flash-lite")
117          self.assertLess(time.monotonic() - debut, 3)
118          # Saturé (503) : second essai. Quota atteint (429) : inutile d'insister.
119          self.assertEqual(self.appels.count("gemini-3.8-flash"), 2)
120          self.assertEqual(self.appels.count("gemini-3.6-flash"), 1)
```

S'il est saturé, inutile d'attendre la fin des secondes d'avance. 503 donne droit à un second essai, 429 non.

```python
122      def test_maladie_connue_signalable(self):
123          """Notre modèle hésite, l'IA en ligne reconnaît le mildiou : le foyer peut être signalé."""
124          def signaler():
125              return self.omar.post("/api/reports", {
126                  "diagnostic_id": self.scan["id"], "latitude": 33.5, "longitude": -7.6})
127          self.assertEqual(signaler().json()["erreur"], "plante_non_malade")
128          reponse = self.demander(REPONSE | {"maladie_connue": "Tomato___Late_blight"}).json()
129          self.assertEqual(reponse["maladie"]["id"], self.mildiou.id)
130          self.assertNotIn("maladie_connue", reponse)
131          self.assertEqual(signaler().status_code, 201)
132          self.assertEqual(signaler().json()["maladie"]["id"], self.mildiou.id)
```

Notre modèle hésite, Gemini reconnaît le mildiou : le foyer devient signalable.

```python
134      def test_maladie_peu_sure_non_signalable(self):
135          reponse = self.demander(
136              REPONSE | {"maladie_connue": "Tomato___Late_blight", "certitude": "faible"})
137          self.assertIsNone(reponse.json()["maladie"])
```

Avec une certitude faible, il ne l'est pas.

```python
139      def test_requete_envoyee(self):
140          """Seules la photo et la consigne partent, et la clé n'est pas dans l'adresse."""
141          contenu = {"candidates": [{"content": {"parts": [{"text": json.dumps(REPONSE)}]}}]}
142          with patch("core.expert.urllib.request.urlopen") as ouvrir:
143              ouvrir.return_value.__enter__.return_value.read.return_value = json.dumps(contenu)
144              reponse, _ = expert.diagnostiquer(b"jpeg", "fr")
145          self.assertEqual(reponse["etat"], "maladie")
146          requete = ouvrir.call_args.args[0]
147          self.assertNotIn("cle-de-test", requete.full_url)
148          self.assertNotIn(b"omar", requete.data)
149          consigne = json.loads(requete.data)["systemInstruction"]["parts"][0]["text"]
150          self.assertIn("en français", consigne)
```

Vérifie ce qui part réellement : pas de clé dans l'adresse, pas de nom d'utilisateur.

```python
152      def test_efface_avec_le_compte(self):
153          self.demander()
154          self.assertEqual(self.omar.delete(
155              "/api/me", {"mot_de_passe": "Olivier-2027!"}, format="json").status_code, 204)
156          charge = Outbox.objects.get(type="compte_supprime").charge_utile
157          with Composant():
158              effacer_compte(charge)
159          self.assertEqual(self.admin_mongo.diagnostics_complets.count_documents({}), 0)
```

Supprimer le compte efface aussi ces documents.

<a id="f-backend-core-tests-test-foyers-py"></a>

## `backend/core/tests/test_foyers.py`

**Rôle.** Foyers, alertes et worker. Le fichier à lire pour comprendre le parcours d'une alerte.

```python
 1  from datetime import timedelta
 2  from unittest.mock import patch
 3
 4  from django.conf import settings
 5  from django.db import connection
 6  from django.utils import timezone
 7  from redis.exceptions import ConnectionError as PanneRedis
 8
 9  from core import worker
10  from core.models import Diagnostic, Outbox
11
12  from .base import A_5_KM, CASABLANCA, MOT_DE_PASSE, RABAT, Composant, TestApi, photo, prediction
```

Imports.

```python
15  class TestFoyers(TestApi):
16      def setUp(self):
17          super().setUp()
18          self.auteur = self.compte("auteur", zone=CASABLANCA)
19          self.voisin = self.compte("voisin", zone=A_5_KM)
20          self.lointain = self.compte("lointain", zone=RABAT)
21          self.technicien = self.compte("tech", role="technicien")
22          self.travailler(worker.traiter_outbox)
```

Quatre personnages : l'auteur, un voisin, quelqu'un de lointain et un technicien.

```python
24      def travailler(self, *fonctions):
25          """Exécute des fonctions du worker avec les comptes du worker."""
26          with Composant():
27              for fonction in fonctions:
28                  fonction()
```

Exécute des fonctions du worker avec ses propres comptes.

```python
30      def diagnostiquer(self, client=None, code="Tomato___Late_blight"):
31          with patch("core.vues.diagnostics.ia.predire", return_value=prediction(code)):
32              return (client or self.auteur).post("/api/scans", {"image": photo()}).json()["id"]
33
34      def signaler(self, client=None, zone=CASABLANCA, diagnostic=None):
35          client = client or self.auteur
36          reponse = client.post("/api/reports", {
37              "diagnostic_id": diagnostic or self.diagnostiquer(client),
38              "latitude": zone[0], "longitude": zone[1], "commentaire": "Taches brunes",
39          })
40          self.assertIn(reponse.status_code, (200, 201), reponse.content)
41          return reponse.json()["id"]
42
43      def carte(self, client=None, zone=CASABLANCA, **filtres):
44          return (client or self.voisin).get(
45              "/api/reports", {"latitude": zone[0], "longitude": zone[1]} | filtres
46          )
47
48      def alertes(self, client):
49          return client.get("/api/alerts").json()
```

Raccourcis : diagnostiquer, signaler, lire la carte, lire les alertes.

```python
51      def test_alerte_au_voisin_seulement(self):
52          self.signaler()
53          self.travailler(worker.rattraper)
54          alerte, = self.alertes(self.voisin)
55          self.assertEqual(alerte["foyer"]["statut"], "en_attente")
56          self.assertAlmostEqual(alerte["foyer"]["distance_m"], 4450, delta=100)
57          self.assertNotIn("auteur", str(alerte))
58          self.assertEqual(self.alertes(self.auteur), [])
59          self.assertEqual(self.alertes(self.lointain), [])
```

Le voisin est alerté, l'auteur et la personne lointaine non. Le nom de l'auteur n'apparaît pas.

```python
61      def test_message_puis_rattrapage_sans_doublon(self):
62          identifiant = self.signaler()
63          message = f'{{"uuid": "{identifiant}"}}'
64          self.travailler(lambda: worker.traiter_message(message), worker.rattraper)
65          # Cas d'un arrêt juste avant la mise à jour de alertes_creees.
66          self.admin_mongo.signalements.update_many({}, {"$set": {"alertes_creees": False}})
67          self.travailler(worker.rattraper)
68          self.assertEqual(self.admin_mongo.alertes.count_documents({}), 1)
```

Le message et le rattrapage traitent le même foyer : une seule alerte. C'est la preuve de l'idempotence.

```python
70      def test_message_illisible_ignore(self):
71          self.travailler(lambda: worker.traiter_message("pas du json"),
72                          lambda: worker.traiter_message("[1]"))
```

Un message abîmé n'arrête pas le worker.

```python
74      def test_signalement_accepte_sans_redis(self):
75          diagnostic = self.diagnostiquer()
76          with patch("core.foyers.cache", side_effect=PanneRedis):
77              self.signaler(diagnostic=diagnostic)
78          self.travailler(worker.rattraper)
79          self.assertEqual(len(self.alertes(self.voisin)), 1)
```

Redis en panne au moment du signalement : l'alerte arrive quand même grâce au rattrapage.

```python
81      def test_un_seul_signalement_par_diagnostic(self):
82          diagnostic = self.diagnostiquer()
83          self.assertEqual(self.signaler(diagnostic=diagnostic), self.signaler(diagnostic=diagnostic))
84          self.assertEqual(self.admin_mongo.signalements.count_documents({}), 1)
```

Un diagnostic donne un seul signalement.

```python
86      def test_signalements_refuses(self):
87          def essayer(client, diagnostic):
88              return client.post("/api/reports", {
89                  "diagnostic_id": diagnostic, "latitude": 33, "longitude": -7}).status_code
90          self.assertEqual(essayer(self.auteur, self.diagnostiquer(code="Potato___healthy")), 400)
91          self.assertEqual(essayer(self.voisin, self.diagnostiquer()), 404)
```

Plante saine refusée ; diagnostic d'un autre refusé.

```python
 93      def test_carte_redis_puis_mongodb(self):
 94          self.signaler()
 95          self.travailler(worker.rattraper)
 96          avec = self.carte().json()
 97          with patch("core.vues.signalements.cache", side_effect=PanneRedis):
 98              sans = self.carte().json()
 99          self.assertEqual((avec["source"], sans["source"]), ("redis", "mongodb"))
100          self.assertEqual([f["id"] for f in avec["foyers"]], [f["id"] for f in sans["foyers"]])
101          self.assertEqual(self.carte(zone=RABAT).json()["foyers"], [])
102          self.assertEqual(self.carte(maladie_id=self.mildiou.id + 1).json()["foyers"], [])
103          self.assertEqual(len(self.carte(statut="en_attente").json()["foyers"]), 1)
104          self.assertEqual(self.voisin.get("/api/reports").status_code, 400)
```

Redis et MongoDB donnent la même carte. Les filtres fonctionnent.

```python
106      def test_rejet_par_le_technicien(self):
107          identifiant = self.signaler()
108          self.travailler(worker.rattraper)
109          url = f"/api/reports/{identifiant}"
110          self.assertEqual(self.voisin.patch(url, {"statut": "rejete"}).status_code, 403)
111          self.assertEqual(self.technicien.patch(url, {"statut": "rejete"}).status_code, 200)
112          # Même si le message est perdu, le rattrapage retire le foyer.
113          self.travailler(worker.rattraper)
114          self.assertEqual(self.admin_redis.zcard("geo:foyers"), 0)
115          self.assertEqual(self.admin_redis.zcard("foyers:dates"), 0)
116          self.assertEqual(self.carte().json()["foyers"], [])
117          self.assertEqual(self.alertes(self.voisin)[0]["foyer"]["statut"], "rejete")
118          self.assertEqual(self.carte(statut="rejete").status_code, 403)
119          rejetes = self.carte(self.technicien, statut="rejete").json()["foyers"]
120          self.assertEqual(len(rejetes), 1)
```

Un agriculteur ne peut pas rejeter. Le technicien peut. Le foyer rejeté quitte la carte.

```python
122      def test_confirmation(self):
123          identifiant = self.signaler()
124          self.technicien.patch(f"/api/reports/{identifiant}", {"statut": "confirme"})
125          self.travailler(worker.rattraper)
126          self.assertEqual(self.alertes(self.voisin)[0]["foyer"]["statut"], "confirme")
```

Un foyer confirmé apparaît confirmé dans l'alerte du voisin.

```python
128      def test_alerte_lue_par_son_proprietaire(self):
129          self.signaler()
130          self.travailler(worker.rattraper)
131          url = f"/api/alerts/{self.alertes(self.voisin)[0]['id']}"
132          self.assertEqual(self.lointain.patch(url, {"lue": True}).status_code, 404)
133          self.assertEqual(self.voisin.patch(url, {"lue": True}).status_code, 200)
134          self.assertTrue(self.alertes(self.voisin)[0]["lue"])
135          self.assertEqual(self.voisin.patch("/api/alerts/abc", {"lue": True}).status_code, 404)
```

On ne marque comme lue que sa propre alerte.

```python
137      def test_retrait_du_consentement(self):
138          self.voisin.patch("/api/me", {"consentement_localisation": False}, format="json")
139          self.travailler(worker.traiter_outbox)
140          self.signaler()
141          self.travailler(worker.rattraper)
142          self.assertEqual(self.alertes(self.voisin), [])
```

Sans consentement, plus d'alerte.

```python
144      def test_nettoyage_et_reconstruction(self):
145          self.signaler()
146          ancien = self.signaler(diagnostic=self.diagnostiquer())
147          self.travailler(worker.rattraper)
148          date = timezone.now() - timedelta(days=settings.DUREE_FOYER_JOURS + 1)
149          self.admin_mongo.signalements.update_one({"uuid": ancien}, {"$set": {"date": date}})
150          self.admin_redis.flushdb()  # Redis a tout perdu
151          self.travailler(worker.nettoyer)
152          self.assertEqual(self.admin_redis.zcard("geo:foyers"), 1)
153          self.assertEqual(self.admin_redis.zcard("foyers:dates"), 1)
154          self.assertEqual(self.admin_redis.zcard("geo:utilisateurs"), 3)
```

Redis vidé entièrement : tout est reconstruit, sans le foyer trop ancien.

```python
156      def test_suppression_de_compte(self):
157          self.signaler()
158          self.signaler(self.voisin, A_5_KM)
159          self.travailler(worker.traiter_outbox, worker.rattraper)
160          image = settings.MEDIA_ROOT / Diagnostic.objects.get(
161              utilisateur=self.auteur.utilisateur).chemin_image
162          self.assertTrue(image.exists())
163          self.assertEqual(self.admin_mongo.journaux_inference.count_documents({}), 2)
164          self.auteur.delete("/api/me", {"mot_de_passe": MOT_DE_PASSE}, format="json")
165          self.travailler(worker.traiter_outbox)
166          self.assertFalse(image.exists())
167          self.assertEqual(self.admin_mongo.journaux_inference.count_documents({}), 1)
168          self.assertEqual(self.admin_mongo.alertes.count_documents({}), 1)  # celle du voisin
169          self.assertEqual(self.admin_mongo.signalements.count_documents({"utilisateur_id": None}), 1)
170          self.assertEqual(self.admin_redis.zcard("geo:utilisateurs"), 2)
171          self.assertFalse(Outbox.objects.exclude(charge_utile={}).exists())
```

Supprimer un compte efface photo, journaux et alertes, mais garde le foyer sans auteur.

```python
173      def test_outbox_conservee_pendant_une_panne(self):
174          self.diagnostiquer()
175          with patch("core.worker.mongo", side_effect=PanneRedis), self.assertRaises(PanneRedis):
176              worker.traiter_outbox()
177          travail = Outbox.objects.get(statut="en_attente")
178          self.assertEqual(travail.tentatives, 0)
179          self.travailler(worker.traiter_outbox)
180          self.assertEqual(self.admin_mongo.journaux_inference.count_documents({}), 1)
```

Pendant une panne, le travail reste en attente et n'est pas compté comme un échec.

```python
182      def test_outbox_abandonne_un_travail_impossible(self):
183          Outbox.objects.create(type="journal_inference", charge_utile={})
184          with self.assertLogs("core.worker", "ERROR"):
185              self.travailler(worker.traiter_outbox)
186          self.assertEqual(Outbox.objects.get(statut="echec").tentatives, 10)
```

Un travail impossible est abandonné après 10 essais.

```python
188      def test_statistiques(self):
189          self.signaler()
190          admin = self.compte("chef", role="administrateur")
191          self.assertEqual(self.voisin.get("/api/stats").status_code, 403)
192          # Les données du test ne sont pas encore validées (COMMIT) : une autre connexion ne
193          # les verrait pas. On réutilise donc la même, avec les droits de agri_readonly.
194          def sql(requete, parametres=()):
195              with connection.cursor() as curseur:
196                  curseur.execute("SET LOCAL ROLE agri_readonly")
197                  curseur.execute(requete, parametres)
198                  colonnes = [c.name for c in curseur.description]
199                  lignes = [dict(zip(colonnes, x, strict=True)) for x in curseur.fetchall()]
200                  curseur.execute("RESET ROLE")
201              return lignes
```

Statistiques refusées à un agriculteur. La fonction `sql` prend les droits du compte de lecture dans la même transaction.

```python
203          with patch("core.requetes.sql", side_effect=sql):
204              stats = admin.get("/api/stats").json()
205          self.assertEqual(stats["foyers_par_statut"], {"en_attente": 1})
206          self.assertEqual(stats["maladies_par_mois"][0]["maladie"], "Mildiou de la tomate")
207          self.assertEqual(stats["foyers_par_semaine"][0]["total"], 1)
```

Les chiffres renvoyés sont exacts.

<a id="f-backend-core-tests-test-securite-py"></a>

## `backend/core/tests/test_securite.py`

**Rôle.** Vérifie les **interdictions** de chaque compte. Très utile pour la soutenance NoSQL.

```python
1  """Vérifie que chaque compte se voit refuser les actions dont il n'a pas besoin."""
2  import redis
3  from django.conf import settings
4  from django.db import ProgrammingError, connection, transaction
5  from pymongo.errors import OperationFailure
6  from redis.exceptions import NoPermissionError
7
8  from .base import TestApi, mongo_avec, redis_avec
```

Imports.

```python
11  class TestPostgres(TestApi):
12      def executer(self, compte, requete):
13          with transaction.atomic(), connection.cursor() as curseur:
14              curseur.execute(f"SET LOCAL ROLE {compte}")
15              curseur.execute(requete)
```

Exécute une requête en prenant le rôle d'un compte.

```python
17      def test_refus(self):
18          interdits = [
19              ("agri_app", "CREATE TABLE pirate (id int)"),
20              ("agri_app", "DROP TABLE diagnostic"),
21              ("agri_app", "UPDATE maladie SET nom = 'x'"),
22              ("agri_app", "DELETE FROM outbox"),
23              ("agri_worker", "SELECT email FROM utilisateur"),
24              ("agri_worker", "SELECT mot_de_passe_hash FROM utilisateur"),
25              ("agri_worker", "SELECT * FROM diagnostic"),
26              ("agri_worker", "INSERT INTO outbox (type) VALUES ('x')"),
27              ("agri_readonly", "INSERT INTO culture (nom) VALUES ('x')"),
28              ("agri_readonly", "SELECT email FROM utilisateur"),
29              ("agri_readonly", "SELECT latitude FROM diagnostic"),
30          ]
31          for compte, requete in interdits:
32              with self.subTest(compte=compte, requete=requete):
33                  with self.assertRaisesMessage(ProgrammingError, ""):
34                      self.executer(compte, requete)
```

Onze actions interdites dans PostgreSQL. Par exemple, le worker ne peut pas lire les emails. `subTest` continue même si un cas échoue.

```python
36      def test_acces_utiles(self):
37          self.executer("agri_app", "SELECT * FROM utilisateur")
38          self.executer("agri_worker", "SELECT latitude FROM utilisateur WHERE id = 1")
39          self.executer("agri_readonly", "SELECT COUNT(*) FROM diagnostic")
```

Et les accès utiles, eux, fonctionnent.

```python
42  class TestMongo(TestApi):
43      def test_refus(self):
44          app = mongo_avec("agri_app", "MONGO_APP_PASSWORD")
45          worker = mongo_avec("agri_worker", "MONGO_WORKER_PASSWORD")
46          lecture = mongo_avec("agri_readonly", "MONGO_READONLY_PASSWORD")
47          interdits = {
48              "app supprime un signalement": lambda: app.signalements.delete_many({}),
49              "app crée une alerte": lambda: app.alertes.insert_one({}),
50              "app lit les journaux": lambda: app.journaux_inference.find_one(),
51              "app supprime une collection": lambda: app.drop_collection("signalements"),
52              "worker lit les fiches": lambda: worker.fiches_maladies.find_one(),
53              "worker crée un signalement": lambda: worker.signalements.insert_one({}),
54              "lecture écrit": lambda: lecture.signalements.insert_one({}),
55              "lecture lit les comptes": lambda: lecture.client.admin.command("usersInfo"),
56          }
57          for nom, action in interdits.items():
58              with self.subTest(nom):
59                  with self.assertRaises(OperationFailure) as contexte:
60                      action()
61                  self.assertEqual(contexte.exception.code, 13)  # 13 : non autorisé
```

Huit actions interdites dans MongoDB. Le code 13 signifie « non autorisé ».

```python
63      def test_document_invalide_refuse(self):
64          with self.assertRaises(OperationFailure) as contexte:
65              self.admin_mongo.signalements.insert_one({"uuid": "x", "statut": "inconnu"})
66          self.assertEqual(contexte.exception.code, 121)  # 121 : validation
```

Un document qui ne respecte pas le schéma est refusé (code 121).

```python
69  class TestRedis(TestApi):
70      def test_refus(self):
71          app = redis_avec("agri_app", "REDIS_APP_PASSWORD")
72          worker = redis_avec("agri_worker", "REDIS_WORKER_PASSWORD")
73          interdits = {
74              "app modifie la carte": lambda: app.geoadd("geo:foyers", (-7, 33, "x")),
75              "app lit les zones": lambda: app.geosearch(
76                  "geo:utilisateurs", longitude=-7, latitude=33, radius=1, unit="km"),
77              "app liste les clés": lambda: app.keys("*"),
78              "app vide la base": lambda: app.flushall(),
79              "worker lit un jeton": lambda: worker.get("jwt:revoque:x"),
80              "worker publie": lambda: worker.publish("canal:foyers", "x"),
81              "worker change la configuration": lambda: worker.config_set("maxmemory", 1),
82          }
83          for nom, action in interdits.items():
84              with self.subTest(nom), self.assertRaises(NoPermissionError):
85                  action()
```

Sept actions interdites dans Redis.

```python
87      def test_compte_par_defaut_desactive(self):
88          with self.assertRaises(redis.AuthenticationError):
89              redis.Redis(host=settings.REDIS_HOST).ping()
```

Le compte par défaut, sans mot de passe, est bien fermé.

<a id="f-backend-core-tests-test-meteo-py"></a>

## `backend/core/tests/test_meteo.py`

**Rôle.** Risque de mildiou. La météo est inventée : le test donne toujours le même résultat.

```python
1  import json
2  from datetime import timedelta
3  from unittest.mock import patch
4
5  from django.utils import timezone
6
7  from core.meteo import niveau_mildiou, resumer_jours
8
9  from .base import TestApi
```

Imports.

```python
12  def heures(*jours):
13      """Fabrique une réponse d'Open-Meteo. Un jour : (température, heures très humides)."""
14      reponse = {"time": [], "temperature_2m": [], "relative_humidity_2m": [], "precipitation": []}
15      hier = timezone.localdate() - timedelta(days=1)
16      for rang, (temperature, humides) in enumerate(jours):
17          for heure in range(24):
18              date = hier + timedelta(days=rang)
19              reponse["time"].append(f"{date.isoformat()}T{heure:02}:00")
20              reponse["temperature_2m"].append(temperature + heure % 3)
21              reponse["relative_humidity_2m"].append(95 if heure < humides else 60)
22              reponse["precipitation"].append(0.5 if heure < 2 else 0)
23      return reponse
```

Fabrique une réponse comme celle d'Open-Meteo : pour chaque jour, une température et un nombre d'heures humides.

```python
26  class TestMeteo(TestApi):
27      def setUp(self):
28          super().setUp()
29          self.amina = self.compte("amina")
```

Prépare un compte.

```python
31      def demander(self, reponse, latitude=33.5731, longitude=-7.5898):
32          options = {"side_effect": reponse} if isinstance(reponse, Exception) else {
33              "return_value": reponse}
34          with patch("core.meteo._telecharger", **options) as self.appel:
35              return self.amina.get(
36                  "/api/weather", {"latitude": latitude, "longitude": longitude})
```

Raccourci : demande la météo avec une fausse réponse ou une fausse panne.

```python
38      def test_niveaux_de_risque(self):
39          def niveau(*jours):
40              return niveau_mildiou(resumer_jours(heures(*jours)))
41          self.assertEqual(niveau((12, 8), (12, 6), (20, 0)), "eleve")
42          self.assertEqual(niveau((12, 8), (20, 0), (12, 8)), "moyen")  # deux jours séparés
43          self.assertEqual(niveau((12, 5), (12, 5)), "faible")  # pas assez d'heures humides
44          self.assertEqual(niveau((8, 12), (8, 12)), "faible")  # trop froid
```

Les quatre cas : deux jours de suite, deux jours séparés, pas assez humide, trop froid.

```python
46      def test_reponse_et_cache(self):
47          premiere = self.demander(heures((12, 8), (13, 9), (20, 0), (21, 0)))
48          self.assertEqual(premiere.status_code, 200, premiere.content)
49          meteo = premiere.json()
50          self.assertEqual((meteo["mildiou"], len(meteo["jours"])), ("eleve", 3))  # sans hier
51          self.assertEqual(meteo["jours"][0], {
52              "date": timezone.localdate().isoformat(), "min": 13, "max": 15, "pluie_mm": 1.0,
53              "heures_humides": 9, "favorable": True})
54          # Une position voisine utilise la réponse déjà reçue.
55          self.assertEqual(self.demander(heures(), latitude=33.61).json(), meteo)
56          self.appel.assert_not_called()
```

Vérifie la réponse complète, puis qu'un voisin utilise la réponse gardée dans Redis.

```python
58      def test_position_arrondie(self):
59          """Le service extérieur reçoit une zone de 10 km, jamais la position du champ."""
60          with patch("core.meteo.urllib.request.urlopen") as ouvrir:
61              ouvrir.return_value.__enter__.return_value.read.return_value = json.dumps(
62                  {"hourly": heures((12, 0), (12, 0))})
63              self.amina.get("/api/weather", {"latitude": 33.5731, "longitude": -7.5898})
64          adresse = ouvrir.call_args.args[0]
65          self.assertIn("latitude=33.6&longitude=-7.6&", adresse)
66          self.assertNotIn("33.57", adresse)
```

Vérifie l'adresse réellement appelée : la position précise n'y est pas.

```python
68      def test_pannes(self):
69          for panne in (TimeoutError(), {"time": []}):
70              reponse = self.demander(panne)
71              self.assertEqual(
72                  (reponse.status_code, reponse.json()["erreur"]), (503, "meteo_indisponible"))
73          self.assertEqual(self.amina.get("/api/weather").status_code, 400)
```

Service en panne ou réponse vide : erreur 503. Position absente : erreur 400.
