# Code 1 : Docker et les bases de données (dossier `infra/`)

Ce dossier ne contient presque pas de « programme ». Il décrit **les machines virtuelles légères** (les conteneurs) qui font tourner le serveur, et la configuration de chaque base. Lisez d'abord les cours [06](../06-docker-git-github.md) et [04](../04-bases-de-donnees.md).

## Fichiers de cette partie

- [infra/docker-compose.yml](#f-infra-docker-compose-yml)
- [infra/.env.example](#f-infra-env-example)
- [infra/generer_env.py](#f-infra-generer-env-py)
- [infra/docker-compose.prod.yml](#f-infra-docker-compose-prod-yml)
- [infra/Caddyfile](#f-infra-caddyfile)
- [infra/postgres/01-roles.sh](#f-infra-postgres-01-roles-sh)
- [infra/postgres/replica.sh](#f-infra-postgres-replica-sh)
- [infra/mongo/noeud.sh](#f-infra-mongo-noeud-sh)
- [infra/mongo/init.js](#f-infra-mongo-init-js)
- [infra/redis/noeud.sh](#f-infra-redis-noeud-sh)
- [infra/redis/sentinel.sh](#f-infra-redis-sentinel-sh)
- [infra/sauvegarder.sh](#f-infra-sauvegarder-sh)
- [infra/restaurer.sh](#f-infra-restaurer-sh)
- [infra/demos/mesures.py](#f-infra-demos-mesures-py)
- [infra/demos/pannes.py](#f-infra-demos-pannes-py)

<a id="f-infra-docker-compose-yml"></a>

## `infra/docker-compose.yml`

**Rôle.** C'est la recette de tout le serveur. `docker compose` lit ce fichier et démarre les conteneurs dans le bon ordre.

**À savoir avant de lire.** Le format est du YAML : l'indentation (les espaces à gauche) indique ce qui appartient à quoi. Trois écritures reviennent partout :
- `&nom` donne un nom à un bloc (une « ancre ») ;
- `*nom` réutilise ce bloc ;
- `<<: *nom` copie tout son contenu ici. C'est l'équivalent d'un copier-coller automatique.

`${VARIABLE}` est remplacé par la valeur écrite dans `infra/.env`.

```yaml
1  # Deux profils, à ne pas lancer en même temps :
2  #   simple      : 3 bases + API + worker, pour développer
3  #   replication : 11 conteneurs de bases + API + worker, pour la démonstration
4  #
5  #   docker compose --profile simple up -d --build
6  #   docker compose --profile replication up -d --build
```

Commentaires. Il existe deux « profils ». `simple` : une seule copie de chaque base, pour travailler. `replication` : plusieurs copies, pour montrer les pannes. Les deux utilisent le port 8000, donc on n'en lance qu'un à la fois.

```yaml
7  name: agrivision
```

Nom du projet Docker. Tous les conteneurs s'appelleront `agrivision-…`.

```yaml
 9  x-api: &api
10    build: ../backend
11    image: agrivision-api
12    restart: unless-stopped
13    volumes: ["media:/app/media", "../ml/modele:/app/modele:ro"]
```

Modèle commun à l'API, au worker et aux tests. `x-` au début veut dire « bloc à réutiliser, pas un service ». `build` : fabriquer l'image avec `backend/Dockerfile`. `restart: unless-stopped` : redémarrer après un plantage, sauf si on l'a arrêté soi-même. `volumes` : `media` garde les photos en dehors du conteneur ; le dossier du modèle d'IA est monté en lecture seule (`:ro`).

```yaml
15  x-env-django: &env-django
16    DJANGO_SECRET_KEY: ${DJANGO_SECRET_KEY}
17    DJANGO_ALLOWED_HOSTS: ${DJANGO_ALLOWED_HOSTS}
18    DJANGO_DEBUG: ${DJANGO_DEBUG:-0}
```

Réglages Django partagés. La clé secrète signe les jetons. `${DJANGO_DEBUG:-0}` signifie « la valeur de `.env`, sinon 0 ». En mode debug, Django montre ses erreurs internes : dangereux en ligne, donc éteint par défaut.

```yaml
20  x-env-app: &env-app
21    <<: *env-django
22    PG_USER: agri_app
23    PG_PASSWORD: ${PG_APP_PASSWORD}
24    PG_LECTURE_PASSWORD: ${PG_READONLY_PASSWORD}
25    MONGO_USER: agri_app
26    MONGO_PASSWORD: ${MONGO_APP_PASSWORD}
27    MONGO_LECTURE_PASSWORD: ${MONGO_READONLY_PASSWORD}
28    REDIS_USER: agri_app
29    REDIS_PASSWORD: ${REDIS_APP_PASSWORD}
```

Variables de l'**API**. Elle reprend les réglages Django, puis reçoit ses propres comptes : `agri_app` dans chaque base. Les mots de passe `LECTURE` servent aux statistiques, faites avec un compte qui ne peut que lire.

```yaml
30    # Diagnostic complet de toutes les plantes : facultatif, désactivé sans clé.
31    GEMINI_CLE: ${GEMINI_CLE:-}
32    GEMINI_MODELES: ${GEMINI_MODELES:-}
```

Clé de Gemini, facultative. `:-` sans rien après veut dire « vide si absente ». Sans clé, le diagnostic complet est simplement désactivé.

```yaml
34  x-env-worker: &env-worker
35    <<: *env-django
36    PG_USER: agri_worker
37    PG_PASSWORD: ${PG_WORKER_PASSWORD}
38    MONGO_USER: agri_worker
39    MONGO_PASSWORD: ${MONGO_WORKER_PASSWORD}
40    REDIS_USER: agri_worker
41    REDIS_PASSWORD: ${REDIS_WORKER_PASSWORD}
```

Variables du **worker**. Il a ses propres comptes `agri_worker`. Remarquez ce qui manque : ni compte de lecture, ni clé Gemini. Il n'en a pas besoin, donc il ne les reçoit pas.

```yaml
43  # Migrations et données de base : seul moment où agri_owner est utilisé.
44  x-env-init: &env-init
45    <<: *env-app
46    PG_USER: agri_owner
47    PG_PASSWORD: ${PG_OWNER_PASSWORD}
```

Variables de l'**initialisation**. Mêmes valeurs que l'API, sauf le compte PostgreSQL : `agri_owner`, le seul qui peut créer des tables. Il n'est utilisé que quelques secondes.

```yaml
49  x-simple: &simple
50    PG_HOST: postgres
51    MONGO_HOSTS: mongo:27017
52    REDIS_HOST: redis
```

Adresses des bases en profil simple. Dans Docker, le nom du service sert d'adresse : `postgres` suffit, pas besoin d'IP.

```yaml
54  x-replique: &replique
55    # libpq essaie les deux nœuds et garde celui qui accepte les écritures.
56    PG_HOST: pg-primary,pg-replica
57    MONGO_HOSTS: mongo1:27017,mongo2:27017,mongo3:27017
58    MONGO_REPLICA_SET: rs0
59    REDIS_SENTINELS: sentinel1:26379,sentinel2:26379,sentinel3:26379
60    REDIS_SENTINEL_PASSWORD: ${REDIS_SENTINEL_CLIENT_PASSWORD}
```

Adresses en profil répliqué. PostgreSQL reçoit deux noms : le programme essaie les deux et garde celui qui accepte l'écriture. MongoDB reçoit ses trois nœuds et le nom du groupe, `rs0`. Pour Redis, on donne l'adresse des Sentinels : ce sont eux qui savent qui est le maître.

```yaml
62  x-postgres: &postgres
63    image: postgres:17
64    restart: unless-stopped
65    environment: &env-postgres
66      POSTGRES_DB: agrivision
67      POSTGRES_PASSWORD: ${PG_ADMIN_PASSWORD}
68      PG_OWNER_PASSWORD: ${PG_OWNER_PASSWORD}
69      PG_APP_PASSWORD: ${PG_APP_PASSWORD}
70      PG_WORKER_PASSWORD: ${PG_WORKER_PASSWORD}
71      PG_READONLY_PASSWORD: ${PG_READONLY_PASSWORD}
72      PG_REPL_PASSWORD: ${PG_REPL_PASSWORD}
```

Modèle PostgreSQL 17. Les mots de passe sont transmis au script qui crée les comptes.

```yaml
73    command: ["postgres", "-c", "wal_level=replica", "-c", "wal_keep_size=512MB"]
```

Commande de démarrage. `wal_level=replica` : le journal contient assez d'informations pour alimenter une copie. `wal_keep_size=512MB` : garder 512 Mo de journal, pour qu'une copie arrêtée un moment puisse rattraper son retard.

```yaml
74    healthcheck: &sante-postgres
75      test: ["CMD", "pg_isready", "-h", "127.0.0.1", "-U", "postgres", "-d", "agrivision"]
76      interval: 3s
77      retries: 30
```

Contrôle de santé. Toutes les 3 secondes, `pg_isready` demande à la base si elle accepte les connexions. Après 30 échecs, le conteneur est déclaré en mauvaise santé. Les autres services attendent ce feu vert.

```yaml
79  x-mongo-noeud: &mongo-noeud
80    image: mongo:8.0
81    restart: unless-stopped
82    profiles: [replication]
83    entrypoint: ["bash", "/noeud.sh"]
84    environment: { MONGO_REPLICA_KEY: "${MONGO_REPLICA_KEY}" }
```

Modèle d'un nœud MongoDB répliqué. `entrypoint` remplace le démarrage normal par notre script `noeud.sh`. La clé commune permet aux trois nœuds de se reconnaître.

```yaml
85    healthcheck: &sante-mongo
86      test: ["CMD", "mongosh", "--quiet", "--eval", "db.adminCommand('ping').ok"]
87      interval: 5s
88      timeout: 10s
89      retries: 30
```

Contrôle de santé MongoDB : on envoie un `ping` avec `mongosh`, l'outil en ligne de commande.

```yaml
91  x-mongo-init: &mongo-init
92    image: mongo:8.0
93    restart: "no"
94    volumes: ["./mongo/init.js:/init.js:ro"]
95    environment: &env-mongo-init
96      MONGO_APP_PASSWORD: ${MONGO_APP_PASSWORD}
97      MONGO_WORKER_PASSWORD: ${MONGO_WORKER_PASSWORD}
98      MONGO_READONLY_PASSWORD: ${MONGO_READONLY_PASSWORD}
```

Petit conteneur qui exécute `init.js` une fois puis s'arrête (`restart: "no"`). Il crée les comptes, les règles et les index.

```yaml
100  x-redis: &redis
101    image: redis:7.4
102    restart: unless-stopped
103    entrypoint: ["sh", "/noeud.sh"]
104    environment: &env-redis
105      REDIS_ADMIN_PASSWORD: ${REDIS_ADMIN_PASSWORD}
106      REDIS_APP_PASSWORD: ${REDIS_APP_PASSWORD}
107      REDIS_WORKER_PASSWORD: ${REDIS_WORKER_PASSWORD}
108      REDIS_REPL_PASSWORD: ${REDIS_REPL_PASSWORD}
109      REDIS_SENTINEL_PASSWORD: ${REDIS_SENTINEL_PASSWORD}
```

Modèle Redis 7.4. Il démarre par `noeud.sh`, qui écrit les comptes et leurs droits.

```yaml
111  x-redis-replica: &redis-replica
112    <<: *redis
113    profiles: [replication]
114    environment: { <<: *env-redis, REDIS_MASTER_IP: 172.28.0.11 }
115    depends_on: [redis1]
```

Modèle d'une copie Redis. Il reprend le modèle Redis et ajoute l'adresse du maître. `depends_on` : `redis1` doit être démarré avant.

```yaml
117  x-sentinel: &sentinel
118    image: redis:7.4
119    restart: unless-stopped
120    profiles: [replication]
121    entrypoint: ["sh", "/sentinel.sh"]
122    environment:
123      REDIS_MASTER_IP: 172.28.0.11
124      REDIS_SENTINEL_PASSWORD: ${REDIS_SENTINEL_PASSWORD}
125      REDIS_SENTINEL_CLIENT_PASSWORD: ${REDIS_SENTINEL_CLIENT_PASSWORD}
126    depends_on: [redis1, redis2, redis3]
```

Modèle d'un Sentinel, le surveillant de Redis. C'est la même image, mais lancée avec un autre script.

```yaml
128  services:
```

Début des services réels.

```yaml
129    # ───────────── Profil simple ─────────────
130    postgres:
131      <<: *postgres
132      profiles: [simple]
133      ports: ["127.0.0.1::5432"]
134      volumes: ["pg:/var/lib/postgresql/data", "./postgres/01-roles.sh:/docker-entrypoint-initdb.d/01-roles.sh:ro"]
```

PostgreSQL en profil simple. `127.0.0.1::5432` : le port n'est ouvert que sur votre PC, pas sur le Wi-Fi. Rien entre les deux `:` : Docker choisit un port libre, donc pas de conflit avec un PostgreSQL déjà installé. `docker compose port postgres 5432` affiche le port choisi. `volumes` : les données survivent à l'arrêt du conteneur. Le script des comptes est placé dans un dossier que l'image PostgreSQL exécute à la création de la base.

```yaml
136    mongo:
137      image: mongo:8.0
138      restart: unless-stopped
139      profiles: [simple]
140      environment:
141        MONGO_INITDB_ROOT_USERNAME: admin
142        MONGO_INITDB_ROOT_PASSWORD: ${MONGO_ADMIN_PASSWORD}
143      command: ["mongod", "--wiredTigerCacheSizeGB", "0.25"]
144      ports: ["127.0.0.1::27017"]
145      volumes: ["mongo:/data/db"]
146      healthcheck: *sante-mongo
```

MongoDB simple. L'administrateur est créé au premier démarrage. `--wiredTigerCacheSizeGB 0.25` limite la mémoire utilisée à 250 Mo.

```yaml
148    mongo-init:
149      <<: *mongo-init
150      profiles: [simple]
151      command: ["mongosh", "--quiet", "mongodb://admin:${MONGO_ADMIN_PASSWORD}@mongo:27017/admin", "/init.js"]
152      depends_on: { mongo: { condition: service_healthy } }
```

Initialisation de MongoDB. Elle attend que MongoDB soit en bonne santé, se connecte en administrateur et lance `init.js`.

```yaml
154    redis:
155      <<: *redis
156      profiles: [simple]
157      ports: ["127.0.0.1::6379"]
158      volumes: ["redis:/data", "./redis/noeud.sh:/noeud.sh:ro"]
```

Redis simple, visible seulement sur le PC.

```yaml
160    init:
161      <<: *api
162      restart: "no"
163      profiles: [simple]
164      command: ["sh", "-c", "python manage.py migrate && python manage.py initialiser_donnees"]
165      environment: { <<: [*env-init, *simple] }
166      depends_on:
167        postgres: { condition: service_healthy }
168        mongo-init: { condition: service_completed_successfully }
```

Service `init`. Il crée les tables (`migrate`), puis ajoute les cultures, les maladies et les fiches (`initialiser_donnees`). `sh -c "A && B"` : B n'est lancé que si A a réussi. Il attend PostgreSQL et la fin de l'initialisation MongoDB.

```yaml
170    api:
171      <<: *api
172      profiles: [simple]
173      environment: { <<: [*env-app, *simple] }
174      ports: ["${PORT_API:-8000}:8000"]
175      depends_on: { init: { condition: service_completed_successfully } }
```

L'**API**. `${PORT_API:-8000}` signifie : le port choisi par le script, sinon 8000. Le port 8000 est ouvert à tout le réseau local, car le téléphone doit l'atteindre. Elle attend qu'`init` se soit terminé sans erreur.

```yaml
177    worker:
178      <<: *api
179      profiles: [simple]
180      command: ["python", "manage.py", "worker"]
181      environment: { <<: [*env-worker, *simple] }
182      depends_on: { init: { condition: service_completed_successfully } }
```

Le **worker**. Même image que l'API, mais une autre commande.

```yaml
184    # Tests automatiques : seul service qui connaît les comptes administrateurs.
185    tests:
186      <<: *api
187      restart: "no"
188      profiles: [tests]
189      user: root
190      command: ["sh", "lancer_tests.sh"]
191      environment:
192        <<: [*env-app, *simple]
193        PG_ADMIN_PASSWORD: ${PG_ADMIN_PASSWORD}
194        MONGO_ADMIN_PASSWORD: ${MONGO_ADMIN_PASSWORD}
195        MONGO_APP_PASSWORD: ${MONGO_APP_PASSWORD}
196        MONGO_WORKER_PASSWORD: ${MONGO_WORKER_PASSWORD}
197        MONGO_READONLY_PASSWORD: ${MONGO_READONLY_PASSWORD}
198        REDIS_ADMIN_PASSWORD: ${REDIS_ADMIN_PASSWORD}
199        REDIS_APP_PASSWORD: ${REDIS_APP_PASSWORD}
200        REDIS_WORKER_PASSWORD: ${REDIS_WORKER_PASSWORD}
```

Les **tests**. Profil séparé : ils ne démarrent jamais par accident. Ils connaissent les mots de passe administrateurs pour créer et effacer une base de test.

```yaml
202    # ───────────── Profil replication ─────────────
203    pg-primary:
204      <<: *postgres
205      profiles: [replication]
206      volumes: ["pg1:/var/lib/postgresql/data", "./postgres/01-roles.sh:/docker-entrypoint-initdb.d/01-roles.sh:ro"]
```

Premier nœud PostgreSQL du profil répliqué : le primaire.

```yaml
208    pg-replica:
209      <<: *postgres
210      profiles: [replication]
211      entrypoint: ["bash", "/replica.sh"]
212      command: ["-c", "wal_level=replica", "-c", "wal_keep_size=512MB"]
213      environment: { <<: *env-postgres, PG_SOURCE: pg-primary }
214      volumes: ["pg2:/var/lib/postgresql/data", "./postgres/replica.sh:/replica.sh:ro"]
215      depends_on: { pg-primary: { condition: service_healthy } }
```

Deuxième nœud : le réplica. `replica.sh` copie d'abord le primaire désigné par `PG_SOURCE`, puis suit ses changements.

```yaml
217    mongo1:
218      <<: *mongo-noeud
219      environment:
220        MONGO_REPLICA_KEY: ${MONGO_REPLICA_KEY}
221        MONGO_INITDB_ROOT_USERNAME: admin
222        MONGO_INITDB_ROOT_PASSWORD: ${MONGO_ADMIN_PASSWORD}
223      volumes: ["mongo1:/data/db", "./mongo/noeud.sh:/noeud.sh:ro"]
```

`mongo1`. Lui seul reçoit le compte administrateur : les autres nœuds le copieront.

```yaml
224    mongo2:
225      <<: *mongo-noeud
226      volumes: ["mongo2:/data/db", "./mongo/noeud.sh:/noeud.sh:ro"]
227    mongo3:
228      <<: *mongo-noeud
229      volumes: ["mongo3:/data/db", "./mongo/noeud.sh:/noeud.sh:ro"]
```

`mongo2` et `mongo3` : même modèle, mais chacun son volume de données.

```yaml
231    mongo-init-rs:
232      <<: *mongo-init
233      profiles: [replication]
234      environment: { <<: *env-mongo-init, MONGO_REPLICATION: "1" }
235      command: ["mongosh", "--quiet", "mongodb://admin:${MONGO_ADMIN_PASSWORD}@mongo1:27017/admin", "/init.js"]
236      depends_on:
237        mongo1: { condition: service_healthy }
238        mongo2: { condition: service_healthy }
239        mongo3: { condition: service_healthy }
```

Initialisation du groupe MongoDB. `MONGO_REPLICATION: "1"` dit au script de former le groupe. Il attend les trois nœuds.

```yaml
241    redis1:
242      <<: *redis
243      profiles: [replication]
244      volumes: ["redis1:/data", "./redis/noeud.sh:/noeud.sh:ro"]
245      networks: { default: { ipv4_address: 172.28.0.11 } }
246    redis2:
247      <<: *redis-replica
248      volumes: ["redis2:/data", "./redis/noeud.sh:/noeud.sh:ro"]
249      networks: { default: { ipv4_address: 172.28.0.12 } }
250    redis3:
251      <<: *redis-replica
252      volumes: ["redis3:/data", "./redis/noeud.sh:/noeud.sh:ro"]
253      networks: { default: { ipv4_address: 172.28.0.13 } }
```

Trois nœuds Redis avec des adresses IP fixes. Pourquoi fixes ? Après une panne, Sentinel annonce le nouveau maître par son adresse. Une adresse qui change casserait ce mécanisme.

```yaml
255    sentinel1:
256      <<: *sentinel
257      volumes: ["sentinel1:/data", "./redis/sentinel.sh:/sentinel.sh:ro"]
258      networks: { default: { ipv4_address: 172.28.0.21 } }
259    sentinel2:
260      <<: *sentinel
261      volumes: ["sentinel2:/data", "./redis/sentinel.sh:/sentinel.sh:ro"]
262      networks: { default: { ipv4_address: 172.28.0.22 } }
263    sentinel3:
264      <<: *sentinel
265      volumes: ["sentinel3:/data", "./redis/sentinel.sh:/sentinel.sh:ro"]
266      networks: { default: { ipv4_address: 172.28.0.23 } }
```

Trois Sentinels. Trois, car il faut une majorité : 2 votes sur 3.

```yaml
268    init-rs:
269      <<: *api
270      restart: "no"
271      profiles: [replication]
272      command: ["sh", "-c", "python manage.py migrate && python manage.py initialiser_donnees"]
273      environment: { <<: [*env-init, *replique] }
274      depends_on:
275        pg-primary: { condition: service_healthy }
276        mongo-init-rs: { condition: service_completed_successfully }
277
278    api-rs:
279      <<: *api
280      profiles: [replication]
281      environment: { <<: [*env-app, *replique] }
282      ports: ["${PORT_API:-8000}:8000"]
283      depends_on: { init-rs: { condition: service_completed_successfully } }
284
285    worker-rs:
286      <<: *api
287      profiles: [replication]
288      command: ["python", "manage.py", "worker"]
289      environment: { <<: [*env-worker, *replique] }
290      depends_on: { init-rs: { condition: service_completed_successfully } }
```

Initialisation, API et worker, versions répliquées. La seule différence avec le profil simple est `*replique` à la place de `*simple`. Le code Python est le même.

```yaml
292  networks:
293    default:
294      ipam: { config: [{ subnet: 172.28.0.0/24, ip_range: 172.28.0.128/25 }] }
```

Réseau privé des conteneurs. Les adresses automatiques sont prises à partir de .128, pour ne pas entrer en conflit avec nos adresses fixes (.11 à .23).

```yaml
296  volumes:
297    pg:
298    mongo:
299    redis:
300    pg1:
301    pg2:
302    mongo1:
303    mongo2:
304    mongo3:
305    redis1:
306    redis2:
307    redis3:
308    sentinel1:
309    sentinel2:
310    sentinel3:
311    media:
```

Liste des volumes, c'est-à-dire des espaces disque gérés par Docker. `docker compose down` les garde. `docker compose down -v` les efface : attention.

<a id="f-infra-env-example"></a>

## `infra/.env.example`

**Rôle.** Modèle du fichier de secrets. Il est public. Le vrai fichier, `.env`, reste sur votre PC.

```text
1  # Modèle. Générez le vrai fichier .env avec : python infra/generer_env.py
2  # Le fichier .env contient les secrets : il n'est jamais versionné.
3  DJANGO_SECRET_KEY=changez_moi
```

Mode d'emploi, puis la clé secrète de Django. `changez_moi` sera remplacé par une valeur aléatoire.

```text
4  # Adresses autorisées à appeler l'API (ajoutez l'IP Wi-Fi du PC pour le téléphone)
5  DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1,api
6  DJANGO_DEBUG=0
```

Adresses par lesquelles on a le droit d'appeler l'API. Django refuse les autres. Pour un téléphone, il faut ajouter l'adresse Wi-Fi du PC.

```text
8  # Diagnostic complet de n'importe quelle plante. Clé gratuite : https://aistudio.google.com/apikey
9  GEMINI_CLE=
```

Clé Gemini. **C'est ici, dans votre `.env`, que vous collez votre clé**, jamais dans un fichier versionné.

```text
11  PG_ADMIN_PASSWORD=changez_moi
12  PG_OWNER_PASSWORD=changez_moi
13  PG_APP_PASSWORD=changez_moi
14  PG_WORKER_PASSWORD=changez_moi
15  PG_READONLY_PASSWORD=changez_moi
16  PG_REPL_PASSWORD=changez_moi
```

Un mot de passe par compte PostgreSQL : administrateur, propriétaire des tables, API, worker, lecture seule, réplication.

```text
18  MONGO_ADMIN_PASSWORD=changez_moi
19  MONGO_APP_PASSWORD=changez_moi
20  MONGO_WORKER_PASSWORD=changez_moi
21  MONGO_READONLY_PASSWORD=changez_moi
22  MONGO_REPLICA_KEY=changez_moi
```

Même idée pour MongoDB, plus la clé commune du groupe.

```text
24  REDIS_ADMIN_PASSWORD=changez_moi
25  REDIS_APP_PASSWORD=changez_moi
26  REDIS_WORKER_PASSWORD=changez_moi
27  REDIS_REPL_PASSWORD=changez_moi
28  REDIS_SENTINEL_PASSWORD=changez_moi
29  REDIS_SENTINEL_CLIENT_PASSWORD=changez_moi
```

Même idée pour Redis et ses Sentinels.

<a id="f-infra-generer-env-py"></a>

## `infra/generer_env.py`

**Rôle.** Fabrique `.env` avec de vrais mots de passe aléatoires. On le lance une fois.

```python
1  """Crée infra/.env à partir de .env.example, avec des mots de passe aléatoires.
2
3  Usage : python infra/generer_env.py [adresse_ip_du_pc]
4  """
```

La *docstring* : le texte d'aide du fichier.

```python
5  import secrets
6  import sys
7  from pathlib import Path
```

`secrets` crée du hasard de qualité cryptographique (contrairement à `random`). `sys` donne accès aux arguments. `Path` manipule les chemins.

```python
9  DOSSIER = Path(__file__).resolve().parent
```

`__file__` est le chemin de ce script. `.parent` donne son dossier. Le script marche donc quel que soit l'endroit d'où on le lance.

```python
12  def main():
13      cible = DOSSIER / ".env"
14      if cible.exists():
15          # Changer les mots de passe rendrait inaccessibles les bases déjà créées.
16          sys.exit("infra/.env existe déjà : rien n'a été modifié.")
```

Si `.env` existe, on s'arrête. Les bases ont déjà été créées avec les anciens mots de passe : les changer nous fermerait la porte.

```python
17      lignes = []
18      for ligne in (DOSSIER / ".env.example").read_text(encoding="utf-8").splitlines():
19          if ligne.endswith("=changez_moi"):
20              # Hexadécimal : aucun caractère spécial à échapper dans les configurations.
21              ligne = ligne.replace("changez_moi", secrets.token_hex(24))
```

Lecture du modèle ligne par ligne. Chaque `changez_moi` devient 24 octets aléatoires, écrits en 48 caractères hexadécimaux.

```python
22          if ligne.startswith("DJANGO_ALLOWED_HOSTS=") and len(sys.argv) > 1:
23              ligne += "," + sys.argv[1]
```

`sys.argv` contient les mots de la commande. Si une adresse IP a été donnée, on l'ajoute aux adresses autorisées.

```python
24          lignes.append(ligne)
```

La ligne, modifiée ou non, rejoint le résultat.

```python
25      cible.write_text("\n".join(lignes) + "\n", encoding="utf-8")
26      print("infra/.env créé.")
```

Écriture du fichier et confirmation.

```python
29  if __name__ == "__main__":
30      main()
```

Formule Python classique : `main()` ne s'exécute que si on lance ce fichier directement, pas si un autre fichier l'importe.

<a id="f-infra-docker-compose-prod-yml"></a>

## `infra/docker-compose.prod.yml`

**Rôle.** Complément pour mettre le serveur sur Internet. Il s'ajoute au fichier principal.

```yaml
1  # Mise en ligne : s'ajoute à docker-compose.yml. Voir docs/mise-en-ligne.md.
2  #   docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile simple up -d --build
```

La commande à utiliser : deux options `-f`, le second fichier complète le premier.

```yaml
3  x-hotes: &hotes
4    environment:
5      DJANGO_ALLOWED_HOSTS: ${DJANGO_ALLOWED_HOSTS},${DOMAINE:?Ajoutez DOMAINE=votre-domaine dans infra/.env}
6      DJANGO_DEBUG: "0"
```

Ajoute le nom de domaine aux adresses autorisées. `:?message` arrête tout avec ce message si `DOMAINE` manque. Le mode debug est forcé à 0.

```yaml
 8  services:
 9    caddy:
10      image: caddy:2
11      restart: unless-stopped
12      profiles: [simple, replication]
13      environment: { DOMAINE: "${DOMAINE}" }
14      ports: ["80:80", "443:443"]
15      volumes: ["./Caddyfile:/etc/caddy/Caddyfile:ro", "caddy:/data"]
```

Caddy est la porte d'entrée publique. Il écoute les ports 80 (HTTP) et 443 (HTTPS). Son volume garde les certificats.

```yaml
17    # L'API n'écoute plus que sur le serveur lui-même : Internet passe par Caddy.
18    api:
19      <<: *hotes
20      ports: !override ["127.0.0.1:8000:8000"]
```

`!override` remplace la liste des ports au lieu de l'allonger. L'API n'est plus joignable que depuis la machine elle-même.

```yaml
21    api-rs:
22      <<: *hotes
23      ports: !override ["127.0.0.1:8000:8000"]
24      networks: { default: { aliases: [api] } }
```

Même chose pour la version répliquée. L'alias `api` permet à Caddy de la trouver sous le même nom.

```yaml
26  volumes:
27    caddy:
```

Volume de Caddy.

<a id="f-infra-caddyfile"></a>

## `infra/Caddyfile`

**Rôle.** Configuration du serveur HTTPS.

```text
1  # Caddy reçoit les téléphones en HTTPS et transmet à l'API, qui n'est pas visible d'Internet.
2  # Il demande et renouvelle seul le certificat Let's Encrypt du domaine.
3  {$DOMAINE} {
```

`{$DOMAINE}` est lu dans l'environnement. Caddy obtient seul un certificat gratuit pour ce domaine.

```text
4  	encode gzip
```

Compresse les réponses pour économiser les données mobiles.

```text
5  	header {
6  		Strict-Transport-Security "max-age=31536000"
7  		X-Content-Type-Options nosniff
8  		-Server
9  	}
```

En-têtes de sécurité. Le premier impose HTTPS pendant un an. Le deuxième empêche le navigateur de deviner le type d'un fichier. `-Server` cache le nom du logiciel.

```text
10  	# Une photo fait 5 Mo au plus : on refuse le reste avant l'API.
11  	request_body {
12  		max_size 6MB
13  	}
```

Refuse toute demande de plus de 6 Mo avant même qu'elle atteigne l'API.

```text
14  	reverse_proxy api:8000
15  }
```

Transmet tout le reste à l'API.

<a id="f-infra-postgres-01-roles-sh"></a>

## `infra/postgres/01-roles.sh`

**Rôle.** Crée les comptes PostgreSQL. L'image PostgreSQL l'exécute une seule fois, à la naissance de la base.

```bash
1  #!/bin/bash
2  # Exécuté une seule fois, à la création de la base, par le compte administrateur.
3  # Crée un compte par composant. Les droits sur les tables sont donnés par la
4  # migration Django core/0002_droits, une fois les tables créées.
```

`#!/bin/bash` indique quel programme lit ce fichier. Suit l'explication.

```bash
5  set -e
```

`set -e` : s'arrêter à la première erreur.

```bash
6  psql -v ON_ERROR_STOP=1 -U postgres -d "$POSTGRES_DB" \
7    -v owner="$PG_OWNER_PASSWORD" -v app="$PG_APP_PASSWORD" -v worker="$PG_WORKER_PASSWORD" \
8    -v lecture="$PG_READONLY_PASSWORD" -v repl="$PG_REPL_PASSWORD" <<'SQL'
```

Lance `psql`, l'outil SQL. `-v nom=valeur` passe les mots de passe comme variables. `<<'SQL'` : tout ce qui suit, jusqu'au mot `SQL`, est envoyé à `psql`.

```bash
 9  CREATE ROLE agri_owner    LOGIN PASSWORD :'owner';
10  CREATE ROLE agri_app      LOGIN PASSWORD :'app';
11  CREATE ROLE agri_worker   LOGIN PASSWORD :'worker';
12  CREATE ROLE agri_readonly LOGIN PASSWORD :'lecture';
13  CREATE ROLE agri_repl     LOGIN REPLICATION PASSWORD :'repl';
```

Cinq comptes. `LOGIN` permet de se connecter. `REPLICATION` permet seulement de copier la base. `:'owner'` insère la variable entre guillemets de façon sûre.

```bash
14  -- Seul agri_owner peut créer des tables (DDL).
15  ALTER DATABASE agrivision OWNER TO agri_owner;
16  ALTER SCHEMA public OWNER TO agri_owner;
17  REVOKE CREATE ON SCHEMA public FROM PUBLIC;
```

La base et son schéma appartiennent à `agri_owner`. On retire au reste du monde (`PUBLIC`) le droit de créer des tables.

```bash
18  REVOKE CONNECT ON DATABASE agrivision FROM PUBLIC;
19  GRANT CONNECT ON DATABASE agrivision TO agri_app, agri_worker, agri_readonly;
```

Personne ne peut se connecter par défaut, puis on ouvre à trois comptes nommés.

```bash
20  -- Protection supplémentaire : ce compte ouvre des transactions en lecture seule.
21  ALTER ROLE agri_readonly SET default_transaction_read_only = on;
22  SQL
```

Le compte de lecture ouvre des transactions en lecture seule. C'est une deuxième barrière en plus des droits. `SQL` termine le bloc.

```bash
23  # Autorise le réplica à se connecter pour copier la base.
24  echo "host replication agri_repl samenet scram-sha-256" >> "$PGDATA/pg_hba.conf"
```

Ajoute une règle d'accès : le compte `agri_repl` peut se connecter depuis le même réseau, avec un mot de passe vérifié par SCRAM.

<a id="f-infra-postgres-replica-sh"></a>

## `infra/postgres/replica.sh`

**Rôle.** Démarrage du réplica PostgreSQL.

```bash
1  #!/bin/bash
2  # Démarrage du réplica : au premier lancement, copie complète du primaire.
3  set -e
```

En-tête et arrêt à la première erreur.

```bash
4  if [ ! -s "$PGDATA/PG_VERSION" ]; then
```

`-s` teste si le fichier existe et n'est pas vide. `!` inverse. Donc : « si la base n'existe pas encore ici ».

```bash
5    mkdir -p "$PGDATA" && chown postgres:postgres "$PGDATA" && chmod 700 "$PGDATA"
```

Crée le dossier, le donne à l'utilisateur `postgres`, et en interdit l'accès aux autres (700). PostgreSQL refuse de démarrer sinon.

```bash
6    # -R écrit la configuration « standby » : la base suit alors le primaire en continu.
7    PGPASSWORD="$PG_REPL_PASSWORD" gosu postgres pg_basebackup \
8      -h "$PG_SOURCE" -U agri_repl -D "$PGDATA" -R -X stream
9  fi
```

`pg_basebackup` copie tout le primaire. `-R` écrit la configuration de suivi. `-X stream` récupère aussi les changements faits pendant la copie. `gosu postgres` exécute la commande sous ce compte et non en administrateur.

```bash
10  exec docker-entrypoint.sh postgres "$@"
```

Démarre PostgreSQL. `"$@"` transmet les options reçues. `exec` remplace le script par la base, qui reçoit ainsi directement l'ordre d'arrêt de Docker.

<a id="f-infra-mongo-noeud-sh"></a>

## `infra/mongo/noeud.sh`

**Rôle.** Démarrage d'un nœud MongoDB du groupe.

```bash
1  #!/bin/bash
2  # Nœud d'un replica set. Les nœuds s'authentifient entre eux avec une clé commune.
3  # La clé est écrite ici, car MongoDB refuse un fichier lisible par tous (cas de Windows).
4  set -e
```

Explication : MongoDB exige que sa clé ne soit pas lisible par tous. Sous Windows, on ne peut pas le garantir pour un fichier partagé, donc on l'écrit dans le conteneur.

```bash
5  echo "$MONGO_REPLICA_KEY" > /tmp/cle && chmod 400 /tmp/cle && chown mongodb:mongodb /tmp/cle
```

Écrit la clé, la rend lisible par son propriétaire seul (400), et la donne à l'utilisateur `mongodb`.

```bash
6  exec docker-entrypoint.sh mongod --replSet rs0 --keyFile /tmp/cle --bind_ip_all --wiredTigerCacheSizeGB 0.25
```

Démarre MongoDB dans le groupe `rs0`, avec la clé, accessible depuis les autres conteneurs.

<a id="f-infra-mongo-init-js"></a>

## `infra/mongo/init.js`

**Rôle.** Prépare MongoDB : le groupe, les comptes, les règles de validation et les index. C'est le fichier à connaître pour le module NoSQL. Il peut être relancé sans rien casser.

```javascript
1  // Exécuté par le compte administrateur : replica set (si demandé), rôles, comptes,
2  // validation et index. Le script peut être relancé sans danger.
3  const env = process.env;
```

`process.env` contient les variables passées par Docker.

```javascript
5  if (env.MONGO_REPLICATION === "1") {
6    try {
7      rs.status();
8    } catch (e) {
```

En mode répliqué seulement. `rs.status()` échoue si le groupe n'existe pas encore : on utilise cette erreur pour savoir quoi faire.

```javascript
 9      rs.initiate({
10        _id: "rs0",
11        members: [
12          { _id: 0, host: "mongo1:27017", priority: 2 }, // primaire préféré
13          { _id: 1, host: "mongo2:27017" },
14          { _id: 2, host: "mongo3:27017" },
15        ],
16      });
17    }
```

Crée le groupe `rs0` avec trois membres. `priority: 2` : `mongo1` redevient primaire quand il est disponible.

```javascript
18    while (!db.hello().isWritablePrimary) sleep(500);
19  }
```

Attend que ce nœud soit élu primaire. Seul le primaire accepte les écritures.

```javascript
21  // Droits limités aux collections utiles à chaque composant.
22  const droits = {
23    agri_app: {
24      fiches_maladies: ["find", "insert", "update"],
25      signalements: ["find", "insert", "update"],
26      alertes: ["find", "update"],
27      diagnostics_complets: ["find", "insert", "update"],
28    },
```

Droits de l'API. Elle peut lire, ajouter et modifier, mais **jamais effacer**. Elle ne peut pas créer d'alerte : c'est le travail du worker.

```javascript
29    agri_worker: {
30      signalements: ["find", "update"],
31      alertes: ["find", "insert", "update", "remove"],
32      journaux_inference: ["find", "insert", "update", "remove"],
33      // Seulement pour effacer les documents d'un compte supprimé.
34      diagnostics_complets: ["find", "remove"],
35    },
```

Droits du worker : il crée et efface les alertes et les journaux. Il ne peut pas lire les fiches, car il n'en a pas besoin.

```javascript
36    agri_readonly: {
37      fiches_maladies: ["find"],
38      signalements: ["find"],
39      alertes: ["find"],
40    },
41  };
```

Droits du compte de lecture : `find` uniquement.

```javascript
42  const motsDePasse = {
43    agri_app: env.MONGO_APP_PASSWORD,
44    agri_worker: env.MONGO_WORKER_PASSWORD,
45    agri_readonly: env.MONGO_READONLY_PASSWORD,
46  };
```

Mots de passe de chaque compte.

```javascript
48  const position = {
49    bsonType: "object",
50    required: ["type", "coordinates"],
51    properties: {
52      type: { enum: ["Point"] },
53      coordinates: { bsonType: "array", minItems: 2, maxItems: 2 }, // longitude, latitude
54    },
55  };
```

Forme d'une position au format GeoJSON : un point et exactement deux nombres. **Longitude d'abord, latitude ensuite**, l'inverse de l'habitude.

```javascript
56  const schemas = {
57    fiches_maladies: {
58      required: ["maladie_id", "langue", "nom", "symptomes", "causes", "traitements"],
59      properties: {
60        maladie_id: { bsonType: "int" },
61        langue: { enum: ["fr", "ar"] },
62        nom: { bsonType: "string" },
63        symptomes: { bsonType: "array" },
64        causes: { bsonType: "array" },
65        traitements: { bsonType: "array" },
66      },
67    },
```

Validation des fiches. `required` liste les champs obligatoires. `enum` n'accepte que les valeurs citées. MongoDB n'impose pas de forme par défaut, mais on peut l'exiger.

```javascript
68    signalements: {
69      required: ["uuid", "maladie_id", "position", "statut", "alertes_creees", "date"],
70      properties: {
71        uuid: { bsonType: "string" },
72        utilisateur_id: { bsonType: ["int", "null"] }, // null : compte supprimé
73        maladie_id: { bsonType: "int" },
74        position,
75        commentaire: { bsonType: "string", maxLength: 500 },
76        statut: { enum: ["en_attente", "confirme", "rejete"] },
77        alertes_creees: { bsonType: "bool" },
78        date: { bsonType: "date" },
79      },
80    },
```

Validation des signalements. `utilisateur_id` peut être `null` quand le compte a été supprimé : le foyer reste utile, sans auteur. `alertes_creees` est l'indicateur relu par le worker.

```javascript
81    alertes: {
82      required: ["utilisateur_id", "signalement_uuid", "distance", "lue", "date"],
83      properties: {
84        utilisateur_id: { bsonType: "int" },
85        signalement_uuid: { bsonType: "string" },
86        distance: { bsonType: ["double", "int"] }, // en mètres
87        lue: { bsonType: "bool" },
88        date: { bsonType: "date" },
89      },
90    },
```

Validation des alertes. La distance peut être un nombre à virgule ou entier.

```javascript
91    journaux_inference: { required: ["diagnostic_id", "version", "date"] },
92    // Schéma léger : le détail suit la réponse de l'IA et peut évoluer sans migration.
93    diagnostics_complets: {
94      required: ["diagnostic_id", "utilisateur_id", "langue", "est_une_plante", "date"],
95      properties: { langue: { enum: ["fr", "ar"] }, utilisateur_id: { bsonType: "int" } },
96    },
97  };
```

Journaux et diagnostics complets : peu de règles, car la réponse de l'IA peut évoluer. C'est un avantage des documents.

```javascript
98  const index = {
99    fiches_maladies: [[{ maladie_id: 1, langue: 1 }, { unique: true }]],
```

Index : un raccourci pour trouver vite. Le premier est unique : une seule fiche par maladie et par langue.

```javascript
100    signalements: [
101      [{ uuid: 1 }, { unique: true }],
102      [{ position: "2dsphere" }, {}],
103      [{ maladie_id: 1, date: 1 }, {}],
104      [{ utilisateur_id: 1 }, {}],
105      // Index partiel : ne contient que les signalements encore à traiter par le worker.
106      [{ date: 1 }, { name: "a_traiter", partialFilterExpression: { alertes_creees: false } }],
107    ],
```

Index des signalements. `2dsphere` permet la recherche par distance sur la Terre. L'index **partiel** ne contient que les signalements à traiter : il reste minuscule même avec un million de foyers.

```javascript
108    alertes: [[{ utilisateur_id: 1, signalement_uuid: 1 }, { unique: true }]],
```

Index unique sur le couple voisin et foyer. C'est lui qui garantit qu'une alerte n'est jamais créée deux fois.

```javascript
109    diagnostics_complets: [
110      [{ diagnostic_id: 1, langue: 1 }, { unique: true }],
111      [{ utilisateur_id: 1, date: -1 }, {}],
112    ],
```

Un diagnostic complet par diagnostic et par langue ; et l'historique d'un utilisateur du plus récent au plus ancien (`-1`).

```javascript
113    journaux_inference: [
114      [{ diagnostic_id: 1 }, { unique: true }],
115      [{ date: 1 }, { expireAfterSeconds: 90 * 24 * 3600 }], // effacement après 90 jours
116    ],
117  };
```

Index TTL (*time to live*) : MongoDB efface seul les journaux de plus de 90 jours.

```javascript
119  // La base de test reçoit les mêmes droits : les tests vérifient les vrais comptes.
120  for (const nom of ["agrivision", "agrivision_test"]) {
121    const base = db.getSiblingDB(nom);
122    const existantes = base.getCollectionNames();
```

On prépare la base réelle et la base de test de la même façon.

```javascript
123    for (const [collection, schema] of Object.entries(schemas)) {
124      const validator = { $jsonSchema: { bsonType: "object", ...schema } };
125      if (existantes.includes(collection)) base.runCommand({ collMod: collection, validator });
126      else base.createCollection(collection, { validator });
127      for (const [cles, options] of index[collection]) base[collection].createIndex(cles, options);
128    }
```

Pour chaque collection : si elle existe, on met à jour sa règle (`collMod`) ; sinon on la crée. `...schema` recopie le contenu du schéma. Puis on crée ses index.

```javascript
129    for (const [compte, collections] of Object.entries(droits)) {
130      const role = "role_" + compte;
131      const privileges = Object.entries(collections).map(([collection, actions]) => ({
132        resource: { db: nom, collection },
133        actions,
134      }));
```

Transforme notre liste de droits dans le format attendu par MongoDB : une ressource (la collection) et des actions.

```javascript
135      if (base.getRole(role)) base.updateRole(role, { privileges, roles: [] });
136      else base.createRole({ role, privileges, roles: [] });
137    }
138  }
```

Crée le rôle ou le met à jour.

```javascript
139  const admin = db.getSiblingDB("agrivision");
140  for (const compte of Object.keys(droits)) {
141    const roles = ["agrivision", "agrivision_test"].map((b) => ({ role: "role_" + compte, db: b }));
142    if (admin.getUser(compte)) admin.updateUser(compte, { pwd: motsDePasse[compte], roles });
143    else admin.createUser({ user: compte, pwd: motsDePasse[compte], roles });
144  }
```

Crée chaque compte avec son rôle dans les deux bases, ou met à jour son mot de passe.

```javascript
145  print("MongoDB est prêt.");
```

Message final.

<a id="f-infra-redis-noeud-sh"></a>

## `infra/redis/noeud.sh`

**Rôle.** Démarrage d'un nœud Redis avec des comptes limités.

```bash
1  #!/bin/sh
2  # Démarre un nœud Redis avec un compte par composant (ACL).
3  # REDIS_MASTER_IP : adresse du maître, pour un réplica seulement.
4  set -e
```

Explication et arrêt à la première erreur.

```bash
5  cat > /tmp/users.acl <<ACL
```

Écrit dans un fichier tout ce qui suit, jusqu'au mot `ACL` (*Access Control List*, la liste des droits).

```bash
6  user default off
7  user admin on >$REDIS_ADMIN_PASSWORD ~* &* +@all
```

Le compte par défaut, sans mot de passe, est éteint. `admin` a tous les droits : `~*` toutes les clés, `&*` tous les canaux, `+@all` toutes les commandes.

```bash
8  user agri_app on >$REDIS_APP_PASSWORD ~fiche:* ~meteo:* ~jwt:revoque:* ~login:* %R~geo:foyers &canal:foyers +@connection +get +set +del +exists +incrby +expire +ttl +geosearch +publish +multi +exec
```

Compte de l'API. `~fiche:*` : uniquement les clés qui commencent par `fiche:`. `~meteo:*` : la météo gardée une heure. `%R~geo:foyers` : cette clé en lecture seulement. Puis la liste des commandes permises.

```bash
9  user agri_worker on >$REDIS_WORKER_PASSWORD ~geo:* ~foyers:dates &canal:foyers +@connection +geoadd +geosearch +zadd +zrem +zrange +zrangebyscore +del +rename +multi +exec +subscribe +unsubscribe
```

Compte du worker : il écrit les positions (`geoadd`), les dates (`zadd`) et écoute le canal (`subscribe`). Il ne peut pas publier.

```bash
10  user agri_repl on >$REDIS_REPL_PASSWORD +psync +replconf +ping
11  user agri_sentinel on >$REDIS_SENTINEL_PASSWORD &* +multi +exec +slaveof +ping +subscribe +publish +info +role +config|rewrite +client|setname +client|kill +script|kill
```

Comptes de réplication et de Sentinel : seulement les commandes de leur métier.

```bash
12  ACL
```

Fin de la liste.

```bash
13  cat > /tmp/redis.conf <<CONF
14  aclfile /tmp/users.acl
15  appendonly yes
16  dir /data
17  masteruser agri_repl
18  masterauth $REDIS_REPL_PASSWORD
19  CONF
```

Configuration. `appendonly yes` : chaque écriture est aussi notée sur le disque, pour survivre à un redémarrage. `masteruser` et `masterauth` : comment une copie se connecte à son maître.

```bash
20  [ -n "$REDIS_MASTER_IP" ] && echo "replicaof $REDIS_MASTER_IP 6379" >> /tmp/redis.conf
```

Si une adresse de maître est donnée, ce nœud devient sa copie.

```bash
21  exec redis-server /tmp/redis.conf
```

Démarre Redis.

<a id="f-infra-redis-sentinel-sh"></a>

## `infra/redis/sentinel.sh`

**Rôle.** Démarrage d'un Sentinel, le surveillant.

```bash
1  #!/bin/sh
2  # Sentinel surveille le maître. Si 2 Sentinels sur 3 le jugent en panne, ils élisent un réplica.
3  set -e
```

Explication : deux avis sur trois suffisent pour déclarer le maître en panne.

```bash
4  # Sentinel réécrit son fichier : on ne le crée qu'au premier démarrage pour garder sa mémoire.
5  if [ ! -f /data/sentinel.conf ]; then
```

Sentinel note dans son fichier ce qu'il apprend. On ne crée donc ce fichier qu'une fois, pour ne pas effacer sa mémoire.

```bash
6  cat > /data/sentinel.conf <<CONF
7  port 26379
8  dir /data
```

Début du fichier : port 26379, dossier des données.

```bash
 9  user default off
10  user pair on >$REDIS_SENTINEL_PASSWORD &* +@all
11  user agri_client on >$REDIS_SENTINEL_CLIENT_PASSWORD +@connection +sentinel|masters +sentinel|slaves +sentinel|replicas +sentinel|get-master-addr-by-name
```

Comptes du Sentinel. `pair` sert entre Sentinels. `agri_client`, celui de notre API, peut seulement demander qui est le maître.

```bash
12  sentinel sentinel-user pair
13  sentinel sentinel-pass $REDIS_SENTINEL_PASSWORD
```

Identifiants pour parler aux autres Sentinels.

```bash
14  sentinel monitor agrivision $REDIS_MASTER_IP 6379 2
```

La ligne la plus importante : surveiller le groupe `agrivision`, avec un quorum de **2**.

```bash
15  sentinel auth-user agrivision agri_sentinel
16  sentinel auth-pass agrivision $REDIS_SENTINEL_PASSWORD
```

Compte utilisé pour interroger les nœuds Redis.

```bash
17  sentinel down-after-milliseconds agrivision 5000
18  sentinel failover-timeout agrivision 20000
```

Un maître muet depuis 5 secondes est jugé en panne. Une bascule dispose de 20 secondes.

```bash
19  CONF
20  fi
```

Fin du fichier et du `if`.

```bash
21  exec redis-sentinel /data/sentinel.conf
```

Démarre le Sentinel. Avec ces 5 secondes d'attente et l'élection, nous avons mesuré une reprise en 6,5 s.

<a id="f-infra-sauvegarder-sh"></a>

## `infra/sauvegarder.sh`

**Rôle.** Copie de sécurité de toutes les données.

```bash
1  #!/usr/bin/env bash
2  # Copie PostgreSQL, MongoDB et les photos dans un dossier daté. Redis se reconstruit seul.
3  # Usage : bash infra/sauvegarder.sh [dossier]   (profil simple démarré)
```

Explication et usage.

```bash
4  set -euo pipefail
```

Mode strict : arrêt à la première erreur (`-e`), refus des variables inconnues (`-u`), et une erreur au milieu d'une chaîne de commandes compte aussi (`pipefail`).

```bash
5  cible=$(realpath -m "${1:-sauvegardes}")/$(date +%Y-%m-%d_%Hh%M)
```

Dossier de destination. `${1:-sauvegardes}` : le premier argument, sinon « sauvegardes ». `date` ajoute le jour et l'heure.

```bash
6  cd "$(dirname "$0")"
7  umask 077 # les sauvegardes contiennent des données personnelles
8  mkdir -p "$cible"
```

Va dans le dossier du script. `umask 077` : les fichiers créés ne seront lisibles que par vous. Crée le dossier.

```bash
9  dans() { docker compose --profile simple exec -T "$@"; }
```

Petite fonction `dans` : exécuter une commande dans un conteneur.

```bash
11  dans postgres pg_dump -U postgres -Fc agrivision > "$cible/postgres.dump"
```

`pg_dump` exporte PostgreSQL. `>` écrit le résultat dans un fichier du PC.

```bash
12  # Le mot de passe est lu dans le conteneur : il n'apparaît pas dans la liste des programmes du serveur.
13  dans mongo sh -c 'printf "password: %s\n" "$MONGO_INITDB_ROOT_PASSWORD" > /tmp/m.yml
14    mongodump --quiet --config /tmp/m.yml -u admin --authenticationDatabase admin -d agrivision --archive --gzip
15    rm /tmp/m.yml' > "$cible/mongo.archive.gz"
```

`mongodump` exporte MongoDB, compressé. Le mot de passe passe par un fichier temporaire, effacé ensuite : sur la ligne de commande, il serait visible des autres programmes.

```bash
16  dans api tar -C /app -cz media > "$cible/photos.tar.gz"
```

Archive compressée des photos.

```bash
17  ls -lh "$cible"
```

Affiche la taille des fichiers, pour vérifier d'un coup d'œil qu'ils ne sont pas vides.

<a id="f-infra-restaurer-sh"></a>

## `infra/restaurer.sh`

**Rôle.** Remet une sauvegarde en place.

```bash
1  #!/usr/bin/env bash
2  # Remet une sauvegarde. REMPLACE les données actuelles.
3  # Usage : bash infra/restaurer.sh sauvegardes/2027-01-15_10h00
4  set -euo pipefail
5  source=$(realpath "$1")
```

Usage, mode strict, et dossier à restaurer.

```bash
6  for f in postgres.dump mongo.archive.gz photos.tar.gz; do
7    [ -s "$source/$f" ] || { echo "Fichier absent ou vide : $source/$f"; exit 1; }
8  done
```

Vérifie que les trois fichiers existent et ne sont pas vides, **avant** de toucher aux données.

```bash
 9  read -r -p "Remplacer toutes les données actuelles ? Tapez oui : " reponse
10  [ "$reponse" = "oui" ] || exit 1
```

Demande une confirmation écrite. `||` : si la réponse n'est pas « oui », on sort.

```bash
11  cd "$(dirname "$0")"
12  dans() { docker compose --profile simple exec -T "$@"; }
```

Se place dans le bon dossier et définit le même raccourci `dans`.

```bash
14  docker compose --profile simple stop worker # personne n'écrit pendant la restauration
```

Arrête le worker pour que personne n'écrive pendant l'opération.

```bash
15  dans postgres pg_restore -U postgres -d agrivision --clean --if-exists --single-transaction < "$source/postgres.dump"
```

Restaure PostgreSQL. `--clean` remplace les tables. `--single-transaction` : tout ou rien.

```bash
16  dans mongo sh -c 'printf "password: %s\n" "$MONGO_INITDB_ROOT_PASSWORD" > /tmp/m.yml
17    mongorestore --quiet --config /tmp/m.yml -u admin --authenticationDatabase admin --drop --archive --gzip
18    rm /tmp/m.yml' < "$source/mongo.archive.gz"
```

Restaure MongoDB. `--drop` efface chaque collection avant de la remplir.

```bash
19  dans api tar -C /app -xz < "$source/photos.tar.gz"
```

Remet les photos.

```bash
20  # Les positions des foyers dans Redis sont recalculées à partir de MongoDB.
21  docker compose --profile simple restart api worker
22  echo "Restauration terminée."
```

Redémarre l'API et le worker. Redis n'est pas sauvegardé : le worker recalcule les positions à partir de MongoDB.

<a id="f-infra-demos-mesures-py"></a>

## `infra/demos/mesures.py`

**Rôle.** Mesure la vitesse des requêtes avec et sans index, et le gain du cache. Les chiffres du rapport viennent d'ici.

```python
1  """Mesure les requêtes du cahier des charges avec et sans index, et le gain du cache.
2
3  À lancer sur le profil « simple », après generer_donnees (données fictives) :
4      python infra/demos/mesures.py
5  Les index supprimés pendant la mesure sont recréés à la fin.
6  """
7  import json
8  import subprocess
9  from pathlib import Path
```

Mode d'emploi et outils : `json` pour lire des résultats, `subprocess` pour lancer Docker.

```python
11  INFRA = Path(__file__).resolve().parent.parent
```

Dossier `infra`, un niveau au-dessus de `demos`.

```python
14  def compose(*commande, entree=None):
15      sortie = subprocess.run(
16          ["docker", "compose", *commande], cwd=INFRA, input=entree,
17          capture_output=True, text=True, encoding="utf-8",
18      )
19      if sortie.returncode:
20          raise SystemExit(sortie.stderr)
21      return sortie.stdout
```

`compose(...)` lance une commande Docker et renvoie son texte. `*commande` accepte autant de mots qu'on veut. En cas d'erreur, le programme s'arrête et l'affiche.

```python
24  def postgres():
25      requetes = {
26          "Historique d'un utilisateur": (
27              "SELECT * FROM diagnostic WHERE utilisateur_id = (SELECT MIN(utilisateur_id) FROM"
28              " diagnostic) ORDER BY date DESC LIMIT 50"
29          ),
```

Première requête mesurée : les 50 derniers diagnostics d'un utilisateur.

```python
30          "Jointure : maladies par mois": (
31              "SELECT date_trunc('month', d.date), c.nom, m.nom, COUNT(*) FROM diagnostic d"
32              " JOIN maladie m ON m.id = d.maladie_id JOIN culture c ON c.id = m.culture_id"
33              " GROUP BY 1, 2, 3"
34          ),
```

Deuxième : une **jointure** de trois tables, pour compter les maladies par mois.

```python
35          "Fenêtre : confiance par version": (
36              "SELECT modele_id, mois, moyenne - LAG(moyenne) OVER (PARTITION BY modele_id ORDER BY"
37              " mois) FROM (SELECT modele_id, date_trunc('month', date) AS mois, AVG(confiance) AS"
38              " moyenne FROM diagnostic GROUP BY 1, 2) t"
39          ),
40      }
```

Troisième : une **fonction de fenêtre**. `LAG` donne la valeur du mois précédent pour la même version du modèle.

```python
42      def temps(requete, preparation=""):
43          # EXPLAIN ANALYZE exécute la requête et donne sa durée. ROLLBACK annule tout,
44          # y compris la suppression des index. Dix essais : on garde la médiane.
45          script = "BEGIN;" + preparation + f"EXPLAIN (ANALYZE, FORMAT JSON) {requete};" * 10
46          texte = compose("exec", "-T", "postgres", "psql", "-U", "postgres", "-d", "agrivision",
47                          "-qtA", "-v", "ON_ERROR_STOP=1", entree=script + "ROLLBACK;")
```

`EXPLAIN ANALYZE` exécute la requête et donne sa durée. On la répète 10 fois. Tout est dans une transaction annulée à la fin par `ROLLBACK` : la suppression des index n'est donc jamais définitive.

```python
48          decodeur, durees, position = json.JSONDecoder(), [], 0
49          while (position := texte.find("[", position)) >= 0:
50              plan, position = decodeur.raw_decode(texte, position)
51              durees.append(plan[0]["Execution Time"])
52          return sorted(durees)[len(durees) // 2]
```

Lit les 10 résultats JSON dans la réponse. On garde la **médiane** (la valeur du milieu), moins sensible qu'une moyenne à un essai anormalement lent.

```python
54      # Django crée aussi un index par clé étrangère : on les retire pour la comparaison.
55      noms = compose("exec", "-T", "postgres", "psql", "-U", "postgres", "-d", "agrivision", "-tAc",
56                     "SELECT indexname FROM pg_indexes WHERE tablename = 'diagnostic'"
57                     " AND indexname NOT LIKE '%pkey'").split()
58      sans_index = "".join(f'DROP INDEX "{nom}";' for nom in noms)
59      return [(nom, temps(r), temps(r, sans_index)) for nom, r in requetes.items()]
```

Cherche tous les index de la table sauf la clé primaire, prépare leur suppression, puis mesure chaque requête dans les deux cas.

```python
62  SCRIPT_MONGO = """
63  const c = db.getSiblingDB("agrivision").signalements;
64  const centre = [-7.58, 33.26], rayon = 10;
65  const proches = { position: { $geoWithin: { $centerSphere: [centre, rayon / 6378.1] } } };
66  const semaine = { maladie_id: 1, date: { $gte: new Date(Date.now() - 28 * 864e5) } };
```

Script envoyé à MongoDB. `centre` et `rayon` : 10 km, convertis en angle en divisant par le rayon de la Terre. `semaine` : les 28 derniers jours (864e5 est le nombre de millisecondes d'une journée).

```python
67  function mesurer(etapes, options) {
68    const t = [];
69    for (let i = 0; i < 20; i++) {
70      const debut = performance.now();
71      c.aggregate(etapes, options).toArray();
72      t.push(performance.now() - debut);
73    }
74    return t.sort((a, b) => a - b)[10];
75  }
```

Mesure 20 fois une requête et garde la médiane.

```python
76  const parMaladie = { $group: { _id: "$maladie_id", total: { $sum: 1 } } };
77  const parSemaine = { $group: { _id: { $dateTrunc: { date: "$date", unit: "week" } }, total: { $sum: 1 } } };
78  const sans = { hint: { $natural: 1 } };  // force la lecture de toute la collection
79  print(JSON.stringify([
80    ["Foyers par maladie à moins de 10 km", mesurer([{ $match: proches }, parMaladie]), mesurer([{ $match: proches }, parMaladie], sans)],
81    ["Foyers d'une maladie par semaine", mesurer([{ $match: semaine }, parSemaine]), mesurer([{ $match: semaine }, parSemaine], sans)],
82  ]));
83  """
```

Deux regroupements, par maladie et par semaine. `hint: { $natural: 1 }` oblige MongoDB à lire toute la collection : c'est le cas « sans index ».

```python
 85  SCRIPT_CACHE = """
 86  import statistics, time
 87  from core.bases import cache
 88  from core.fiches import cle_cache, lire_fiche
 89  from core.models import Maladie
 90  id = Maladie.objects.first().id
 91  def duree():
 92      debut = time.perf_counter(); source = lire_fiche(id, "fr")[1]
 93      return source, (time.perf_counter() - debut) * 1000
 94  mongodb, redis = [], []
 95  lire_fiche(id, "fr")
 96  for _ in range(200):
 97      cache().delete(cle_cache(id, "fr"))
 98      for source, temps in (duree(), duree()):
 99          (redis if source == "redis" else mongodb).append(temps)
100  print(statistics.median(mongodb), statistics.median(redis))
101  """
```

Script pour le cache. On efface la fiche de Redis, puis on la lit deux fois : la première vient de MongoDB, la seconde de Redis. On recommence 200 fois.

```python
104  def main():
105      print("| Moteur | Requête | Avec index | Sans index |\n| --- | --- | --- | --- |")
106      for nom, avec, sans in postgres():
107          print(f"| PostgreSQL | {nom} | {avec:.2f} ms | {sans:.2f} ms |")
```

Affiche un tableau au format Markdown. `:.2f` : deux chiffres après la virgule.

```python
108      sortie = compose("exec", "-T", "mongo", "sh", "-c",
109                       'mongosh --quiet -u admin -p "$MONGO_INITDB_ROOT_PASSWORD" --eval "$0"',
110                       SCRIPT_MONGO)
111      for nom, avec, sans in json.loads(sortie.strip().splitlines()[-1]):
112          print(f"| MongoDB | {nom} | {avec:.2f} ms | {sans:.2f} ms |")
```

Lance le script MongoDB et affiche ses résultats.

```python
113      sortie = compose("exec", "-T", "api", "python", "manage.py", "shell", "-c", SCRIPT_CACHE)
114      mongodb, redis = map(float, sortie.strip().splitlines()[-1].split())
115      print(f"\nFiche maladie : {mongodb:.2f} ms sans cache (MongoDB, puis mise en cache),"
116            f" {redis:.2f} ms depuis Redis.")
```

Lance le script du cache dans l'API et affiche les deux durées.

```python
119  if __name__ == "__main__":
120      main()
```

Lancement direct.

<a id="f-infra-demos-pannes-py"></a>

## `infra/demos/pannes.py`

**Rôle.** Provoque de vraies pannes et chronomètre la reprise. C'est la démonstration du module NoSQL.

```python
 1  """Démonstration des pannes sur le profil « replication ».
 2
 3      python infra/demos/pannes.py etat        montre le rôle de chaque nœud
 4      python infra/demos/pannes.py mongo       arrête le primaire MongoDB
 5      python infra/demos/pannes.py redis       arrête le maître Redis
 6      python infra/demos/pannes.py postgres    arrête le primaire PostgreSQL et promeut le réplica
 7
 8  Chaque panne est mesurée à travers l'API, comme la verrait l'application.
 9  """
10  import json
11  import subprocess
12  import sys
13  import time
14  import urllib.error
15  import urllib.request
16  import uuid
17  from pathlib import Path
18
```

Mode d'emploi et outils de la bibliothèque standard : rien à installer.

```python
19  INFRA = Path(__file__).resolve().parent.parent
20  PHOTO = Path(__file__).with_name("feuille-malade.jpg")
21  API = "http://localhost:8000/api"
22  NOEUDS_MONGO = ["mongo1", "mongo2", "mongo3"]
23  NOEUDS_REDIS = {"172.28.0.11": "redis1", "172.28.0.12": "redis2", "172.28.0.13": "redis3"}
24  NOEUDS_POSTGRES = ["pg-primary", "pg-replica"]
25  DELAI_MAX = 90
```

Constantes : dossier, photo de test, adresse de l'API, noms des nœuds, délai maximal de 90 secondes.

```python
28  # ── Commandes Docker ─────────────────────────────────────────────────────────
29  def compose(*commande, verifier=True):
30      sortie = subprocess.run(
31          ["docker", "compose", "--profile", "replication", *commande],
32          cwd=INFRA, capture_output=True, text=True, encoding="utf-8",
33      )
34      if verifier and sortie.returncode:
35          sys.exit(sortie.stderr)
36      return sortie.stdout.strip()
```

Même idée que dans `mesures.py`. `verifier=False` permet d'ignorer une erreur attendue, par exemple un nœud arrêté.

```python
39  def actifs():
40      return compose("ps", "--services", "--status", "running").splitlines()
```

Liste des conteneurs en marche.

```python
43  def primaire_mongo():
44      for noeud in NOEUDS_MONGO:
45          if noeud in actifs():
46              reponse = compose("exec", "-T", noeud, "mongosh", "--quiet", "--eval",
47                                "print(db.hello().primary || '')", verifier=False)
48              if reponse:
49                  return reponse.splitlines()[-1].split(":")[0]
50      return None
```

Demande à chaque nœud MongoDB actif qui est le primaire. `db.hello().primary` renvoie « mongo1:27017 » ; on garde la partie avant les deux-points.

```python
53  def maitre_redis():
54      adresse = compose(
55          "exec", "-T", "sentinel1", "sh", "-c",
56          "redis-cli -p 26379 --no-auth-warning --user agri_client"
57          ' --pass "$REDIS_SENTINEL_CLIENT_PASSWORD" sentinel get-master-addr-by-name agrivision',
58      ).splitlines()[0]
59      return NOEUDS_REDIS[adresse]
```

Demande à un Sentinel l'adresse du maître Redis, puis traduit l'adresse en nom.

```python
62  def psql(noeud, requete):
63      return compose("exec", "-T", noeud, "psql", "-U", "postgres", "-d", "agrivision", "-tAc",
64                     requete, verifier=False)
```

Exécute une requête SQL sur un nœud.

```python
67  def primaire_postgres():
68      for noeud in NOEUDS_POSTGRES:
69          if noeud in actifs() and psql(noeud, "SELECT pg_is_in_recovery()") == "f":
70              return noeud
71      return None
```

`pg_is_in_recovery()` répond `f` (faux) sur le primaire et `t` sur une copie.

```python
74  # ── Appels à l'API ───────────────────────────────────────────────────────────
75  def appeler(methode, route, corps=None, jeton=None, type_contenu="application/json"):
76      donnees = json.dumps(corps).encode() if isinstance(corps, dict) else corps
77      demande = urllib.request.Request(API + route, donnees, method=methode)
78      demande.add_header("Content-Type", type_contenu)
79      if jeton:
80          demande.add_header("Authorization", f"Bearer {jeton}")
```

`appeler` envoie une demande à l'API comme le ferait le téléphone : méthode, adresse, contenu, jeton.

```python
81      try:
82          with urllib.request.urlopen(demande, timeout=40) as reponse:
83              return reponse.status, json.loads(reponse.read() or "null")
84      except urllib.error.HTTPError as e:
85          return e.code, None
86      except OSError:
87          return 0, None
```

Renvoie le code HTTP et la réponse. Une erreur HTTP donne son code. Une absence totale de réponse donne 0.

```python
90  def inscrire():
91      return appeler("POST", "/auth/register", {
92          "nom": "Démonstration", "email": f"demo-{uuid.uuid4().hex[:10]}@exemple.invalid",
93          "mot_de_passe": uuid.uuid4().hex,
94      })
```

Crée un compte de démonstration avec un email et un mot de passe aléatoires.

```python
 97  def diagnostic_malade(jeton):
 98      """Envoie une vraie photo de mildiou (PlantVillage) : le modèle refuse les fausses images."""
 99      limite = uuid.uuid4().hex
100      corps = (f'--{limite}\r\nContent-Disposition: form-data; name="image"; filename="a.jpg"'
101               "\r\nContent-Type: image/jpeg\r\n\r\n").encode()
102      corps += PHOTO.read_bytes() + f"\r\n--{limite}--\r\n".encode()
103      code, diagnostic = appeler("POST", "/scans", corps, jeton,
104                                 f"multipart/form-data; boundary={limite}")
105      if code != 201 or diagnostic["resultat"] != "malade":
106          sys.exit("La photo de test n'a pas donné un diagnostic « malade ».")
107      return diagnostic["id"]
```

Envoie une vraie photo de mildiou, au format `multipart/form-data`, celui des envois de fichiers. `limite` est un séparateur aléatoire entre les parties. Il faut un diagnostic « malade » pour pouvoir signaler un foyer.

```python
110  def attendre_succes(action, debut):
111      """Répète une action jusqu'à sa réussite et affiche la durée depuis la panne."""
112      echecs = 0
113      while time.monotonic() - debut < DELAI_MAX:
114          code, _ = action()
115          if code in (200, 201):
116              duree = time.monotonic() - debut
117              print(f"→ L'API répond de nouveau après {duree:.1f} s ({echecs} échec(s) avant).")
118              return duree
119          echecs += 1
120          time.sleep(0.5)
121      sys.exit(f"Échec : pas de reprise en {DELAI_MAX} s.")
```

Répète une action toutes les demi-secondes jusqu'à ce qu'elle réussisse, et affiche la durée. `time.monotonic()` est un chronomètre qui ne recule jamais, même si l'heure du PC change.

```python
124  # ── Scénarios ────────────────────────────────────────────────────────────────
125  def etat():
126      print("Conteneurs actifs :", ", ".join(actifs()))
127      print("Primaire MongoDB   :", primaire_mongo())
128      print("Maître Redis       :", maitre_redis())
129      primaire = primaire_postgres()
130      print("Primaire PostgreSQL :", primaire)
131      if primaire:
132          suivi = psql(primaire, "SELECT client_addr, state, sync_state FROM pg_stat_replication")
133          print("Réplicas suivis    :", suivi or "aucun")
```

`etat` : affiche le rôle de chaque nœud.

```python
136  def panne_mongo():
137      session = inscrire()[1]
138      diagnostic = diagnostic_malade(session["access"])
139      ancien = primaire_mongo()
140      print(f"Primaire actuel : {ancien}. Arrêt brutal…")
141      compose("kill", ancien)
142      # Écriture dans MongoDB : un signalement.
143      attendre_succes(lambda: appeler("POST", "/reports", {
144          "diagnostic_id": diagnostic, "latitude": 33.26, "longitude": -7.58,
145      }, session["access"]), time.monotonic())
146      print("Nouveau primaire :", primaire_mongo())
147      compose("start", ancien)
148      print(f"{ancien} est redémarré : il rattrape son retard et rejoint le groupe.")
```

Panne MongoDB : `kill` arrête brutalement le primaire. On essaie ensuite d'enregistrer un signalement jusqu'au succès. `lambda:` crée une petite fonction sans nom, à appeler plus tard. Le nœud est enfin relancé.

```python
151  def panne_redis():
152      session = inscrire()[1]
153      ancien = maitre_redis()
154      print(f"Maître actuel : {ancien}. Arrêt brutal…")
155      compose("kill", ancien)
156      # Le renouvellement du jeton exige Redis : il échoue pendant la bascule.
157      attendre_succes(lambda: appeler("POST", "/auth/refresh", {"refresh": session["refresh"]}),
158                      time.monotonic())
159      print("Nouveau maître :", maitre_redis())
160      compose("start", ancien)
161      print(f"{ancien} est redémarré : Sentinel en fait un réplica.")
```

Panne Redis, même méthode. L'action testée est le renouvellement du jeton, qui a besoin de Redis.

```python
164  def panne_postgres():
165      ancien = primaire_postgres()
166      nouveau = next(n for n in NOEUDS_POSTGRES if n != ancien)
167      if psql(ancien, "SELECT COUNT(*) FROM pg_stat_replication WHERE state = 'streaming'") != "1":
168          sys.exit("Le réplica ne suit pas le primaire : démonstration annulée.")
```

Panne PostgreSQL. D'abord une sécurité : si la copie ne suit pas, on annule, sinon on perdrait des données.

```python
169      print(f"Primaire actuel : {ancien}. Arrêt…")
170      compose("stop", ancien)
171      debut = time.monotonic()
172      print("Inscription pendant la panne : réponse", inscrire()[0], "(503 attendu)")
173      print(f"Promotion manuelle de {nouveau}…")
174      psql(nouveau, "SELECT pg_promote()")
175      attendre_succes(inscrire, debut)
```

Arrêt du primaire. L'API doit répondre 503 (« service indisponible »). Puis promotion manuelle : `pg_promote()` transforme la copie en primaire.

```python
176      # L'ancien primaire ne doit jamais redémarrer tel quel : il y aurait deux primaires.
177      # On efface ses données et on le recrée comme réplica du nouveau.
178      print(f"{ancien} est recréé comme réplica de {nouveau}…")
179      compose("run", "--rm", "--no-deps", "-T", "--entrypoint", "bash", ancien, "-c",
180              'rm -rf "$PGDATA"/* && PGPASSWORD="$PG_REPL_PASSWORD" gosu postgres pg_basebackup'
181              f' -h {nouveau} -U agri_repl -D "$PGDATA" -R -X stream')
182      compose("start", ancien)
```

L'ancien primaire est vidé puis recréé comme copie du nouveau. S'il redémarrait tel quel, deux primaires accepteraient des écritures différentes.

```python
183      for _ in range(30):
184          if "streaming" in psql(nouveau, "SELECT state FROM pg_stat_replication"):
185              break
186          time.sleep(1)
187      etat()
```

Attend que la copie soit à jour, puis affiche l'état.

```python
190  if __name__ == "__main__":
191      actions = {"etat": etat, "mongo": panne_mongo, "redis": panne_redis, "postgres": panne_postgres}
192      if len(sys.argv) != 2 or sys.argv[1] not in actions:
193          sys.exit(__doc__)
194      actions[sys.argv[1]]()
```

Choisit la fonction selon le mot écrit après la commande. Un mot inconnu affiche l'aide (`__doc__`).
