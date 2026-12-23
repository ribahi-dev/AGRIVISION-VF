# Comprendre le code du serveur

À lire avec le code ouvert dans VS Code. Chaque partie finit par des questions : si vous savez
répondre sans regarder, vous avez compris.

## 1. Où se trouve quoi (`backend/`)

| Fichier | Rôle |
| --- | --- |
| `config/settings.py` | Réglages : adresses, comptes, règles métier (10 km, 30 jours, 5 tentatives) |
| `config/urls.py` | Liste des adresses de l'API et de la classe qui répond |
| `core/models.py` | Les 6 tables PostgreSQL |
| `core/migrations/0002_droits.py` | Les droits de chaque compte PostgreSQL |
| `core/bases.py` | Connexion à MongoDB et à Redis |
| `core/vues/` | Une classe par adresse : elle vérifie, lit ou écrit, puis répond |
| `core/jetons.py` | Vérification et révocation des jetons |
| `core/fiches.py` | Lecture d'une fiche : Redis, sinon MongoDB |
| `core/ia.py` | Diagnostic d'une photo avec le modèle de `ml/modele/` (simulé s'il est absent) |
| `core/expert.py` | Diagnostic complet de toute plante, demandé à Gemini |
| `core/worker.py` | Le processus de fond |
| `core/tests/` | Les tests automatiques |

## 2. Une demande, du début à la fin

Exemple : `POST /api/auth/login`.

1. `urls.py` envoie la demande à la classe `Connexion`.
2. `ConnexionSerializer` vérifie que l'email et le mot de passe sont présents.
3. `compter_tentative` ajoute 1 à la clé Redis `login:{email}`. Au-delà de 5, réponse 429.
4. `authenticate` compare le mot de passe avec sa version hachée dans PostgreSQL.
5. `nouvelle_session` crée deux jetons : `access` (15 minutes) et `refresh` (7 jours).

**Questions.** Pourquoi le message est-il le même pour un email inconnu et un mauvais mot de
passe ? Pourquoi deux jetons au lieu d'un seul ?

## 3. Se déconnecter avec un JWT

Un JWT n'est pas enregistré : le serveur vérifie seulement sa signature et sa date. Pour le
bloquer avant sa fin, on écrit son identifiant dans Redis (`jwt:revoque:{jti}`) avec une durée de
vie égale au temps restant. La clé disparaît seule, quand le jeton n'est plus valable de toute façon.

**Si Redis est en panne :** le jeton `access` est accepté (il vit peu de temps), mais le
renouvellement est refusé avec une erreur 503.

**Question.** Pourquoi ne pas garder la liste des jetons révoqués pour toujours ?

## 4. Le diagnostic

`core/vues/diagnostics.py`, méthode `post` :

1. L'image est ouverte pour vérifier que c'est vraiment une image, puis réduite.
2. `ia.predire` renvoie une classe, ou `None` si la confiance est trop basse.
3. La photo est réenregistrée : sa position GPS cachée disparaît.
4. Dans une **transaction**, on écrit le diagnostic et une ligne `outbox`.

Le téléphone choisit lui-même l'identifiant (UUID). S'il renvoie la même photo après une coupure,
l'API reconnaît l'identifiant et ne crée pas de doublon.

**Question.** Que se passerait-il sans transaction si le serveur s'arrêtait entre les deux écritures ?

**Et les plantes inconnues ?** `DiagnosticComplet` envoie la photo à Gemini. `expert.py` contient :

- `CONSIGNE` : ce qu'on demande, dont « n'invente rien » et « aucune dose de pesticide » ;
- `SCHEMA` : la forme exacte de la réponse, en JSON ;
- `_verifier` : le contrôle de cette réponse, car une IA peut ne pas respecter le format ;
- `diagnostiquer` : l'essai de plusieurs modèles, si le premier est saturé.

**Questions.** Pourquoi la clé reste-t-elle sur le serveur et pas dans l'application ? Pourquoi garder la
réponse dans MongoDB plutôt que dans PostgreSQL ?

## 5. Pourquoi une table `outbox` ?

Une transaction PostgreSQL ne couvre pas MongoDB ni Redis. Si on écrivait directement dans les
trois bases, une panne au milieu laisserait des données incohérentes. On note donc le travail à
faire dans PostgreSQL, en même temps que la donnée. Le worker le fait ensuite et recommence si
une base est en panne.

Cela impose des opérations **idempotentes** : les faire deux fois donne le même résultat.
Exemples dans `worker.py` : `upsert` avec `$setOnInsert`, `GEOADD`, `ZREM`.

## 6. De la photo malade à l'alerte du voisin

1. L'API enregistre le signalement dans MongoDB avec `alertes_creees: false`.
2. Elle publie son identifiant sur `canal:foyers`.
3. Le worker reçoit le message et relit le signalement dans MongoDB.
4. Il ajoute le foyer à `geo:foyers`.
5. `GEOSEARCH` sur `geo:utilisateurs` donne les agriculteurs à moins de 10 km.
6. Il crée une alerte pour chacun, sauf l'auteur.
7. Il passe `alertes_creees` à `true`.

Le Pub/Sub de Redis ne garde pas les messages : si le worker est arrêté, le message est perdu.
C'est pourquoi `rattraper()` cherche chaque minute les signalements où `alertes_creees` vaut
`false`. L'index unique (utilisateur, signalement) empêche une double alerte.

**Question.** Pourquoi l'étape 7 est-elle la dernière ?

## 7. Quelle base fait foi ?

| Donnée | Référence | Copie |
| --- | --- | --- |
| Comptes, zones d'alerte, maladies | PostgreSQL | `geo:utilisateurs` |
| Signalements | MongoDB | `geo:foyers`, `foyers:dates` |
| Fiches | MongoDB | `fiche:{id}:{langue}` |

Si Redis perd tout, `reconstruire_redis()` recrée les copies.

## 8. Qui a le droit de faire quoi ?

| Compte | PostgreSQL | MongoDB | Redis |
| --- | --- | --- | --- |
| API | Lire et écrire, sans créer de table | Fiches, signalements, alertes, diagnostics complets | Cache, jetons, tentatives ; `geo:foyers` en lecture |
| Worker | Zones d'alerte et outbox, pas les emails | Signalements, alertes, journaux | `geo:*`, `foyers:dates` |
| Lecture seule | Colonnes non personnelles | Lecture | – |

Les fichiers à montrer : `infra/postgres/01-roles.sh`, `core/migrations/0002_droits.py`,
`infra/mongo/init.js` et `infra/redis/noeud.sh`. Les preuves : `core/tests/test_securite.py`.

**Question.** Si le mot de passe du worker est volé, que peut lire le voleur ?

## 9. S'entraîner

- Changer la durée du cache dans `settings.py` et observer `TTL fiche:1:fr`.
- Arrêter Redis (`docker compose stop redis`), ouvrir une fiche et lire le champ `source`.
- Arrêter le worker, signaler un foyer, le relancer et lire ses messages avec
  `docker compose logs worker`.
