# 4. Les bases de données : SQL, NoSQL, et pourquoi trois

C'est la partie centrale du module *NoSQL & Big Data*.

## Partie A. PostgreSQL, la base relationnelle

### L'idée

Les données sont rangées dans des **tables**, comme des feuilles Excel, reliées entre elles.

| id | nom | culture_id |
| --- | --- | --- |
| 6 | Mildiou de la tomate | 1 |

`culture_id = 1` renvoie à la ligne 1 de la table `culture`. C'est une **clé étrangère** : PostgreSQL refuse un numéro qui n'existe pas.

### SQL en cinq requêtes

```sql
SELECT nom FROM maladie WHERE culture_id = 1;                 -- lire
INSERT INTO culture (nom, code_classe_saine) VALUES (…);      -- ajouter
UPDATE utilisateur SET role = 'technicien' WHERE id = 7;      -- modifier
DELETE FROM diagnostic WHERE id = '…';                        -- supprimer
SELECT resultat, COUNT(*) FROM diagnostic GROUP BY resultat;  -- compter par groupe
```

Une **jointure** réunit deux tables :

```sql
SELECT m.nom, c.nom FROM maladie m JOIN culture c ON c.id = m.culture_id;
```

Une **fonction fenêtre** calcule en regardant les lignes voisines. Dans `requetes.py`, `LAG` compare la confiance du modèle à celle du mois précédent.

### La transaction et ACID

Une transaction regroupe plusieurs écritures : **tout ou rien**.

| Lettre | Sens |
| --- | --- |
| Atomicité | Tout est fait, ou rien |
| Cohérence | Les règles sont toujours respectées |
| Isolation | Deux transactions ne se gênent pas |
| Durabilité | Ce qui est validé survit à une panne |

### Nos tables

`utilisateur`, `culture`, `maladie`, `modele_ia`, `diagnostic` et `outbox`.

**Pourquoi PostgreSQL ici ?** Un compte et ses diagnostics ont une forme fixe, des liens forts et ne doivent jamais être incohérents. La contrainte `diagnostic_resultat_coherent` interdit par exemple un diagnostic « malade » sans maladie.

## Partie B. NoSQL, l'idée générale

**NoSQL** signifie *Not only SQL*. Ces bases abandonnent certaines règles du relationnel pour gagner en souplesse, en vitesse ou en facilité de répartition.

| Famille | Exemple | Range |
| --- | --- | --- |
| Clé-valeur | **Redis** | Une valeur derrière une clé |
| Document | **MongoDB** | Des documents JSON |
| Colonnes | Cassandra | De très grandes tables réparties |
| Graphe | Neo4j | Des relations |

### Le théorème CAP

Quand le réseau entre deux serveurs est coupé (P), il faut choisir :

- **C**, la cohérence : refuser de répondre plutôt que donner une donnée fausse ;
- **A**, la disponibilité : répondre, même avec une donnée ancienne.

Sans coupure, on peut avoir les deux. C'est pourquoi la phrase « on choisit deux lettres sur trois » est trop simple.

| Base | Choix pendant une coupure | Dans notre projet |
| --- | --- | --- |
| MongoDB | Plutôt cohérence | Sans majorité, plus de primaire : les écritures attendent |
| Redis avec Sentinel | Plutôt disponibilité | Une écriture toute récente peut être perdue |
| PostgreSQL | Cohérence | Sans primaire, l'API répond 503 jusqu'à la promotion |

### Cohérence à terme

Quand un foyer est créé, il est immédiatement dans MongoDB, et un instant plus tard dans Redis. Entre les deux, les bases ne sont pas d'accord, mais elles **finiront** par l'être. C'est acceptable pour une carte, pas pour un mot de passe.

## Partie C. MongoDB

### Vocabulaire

| SQL | MongoDB |
| --- | --- |
| Table | Collection |
| Ligne | Document |
| Colonne | Champ |
| Jointure | Document imbriqué, ou `$lookup` |

### Un document réel du projet

```json
{
  "maladie_id": 1,
  "langue": "fr",
  "nom": "Tache bactérienne du poivron",
  "symptomes": ["Petites taches brunes à noires…", "Jaunissement puis chute des feuilles"],
  "causes": ["Bactéries du genre Xanthomonas"],
  "traitements": ["Retirer et détruire les plants très atteints"]
}
```

En SQL, il faudrait une table par liste, et plusieurs jointures pour afficher une page. Ici, **une page = un document**.

### Les opérations

```js
db.signalements.find({ statut: "confirme" })
db.signalements.insertOne({ … })
db.signalements.updateOne({ uuid: "…" }, { $set: { statut: "confirme" } })
```

- `$set` change un champ sans toucher aux autres.
- `upsert: true` : modifie, ou crée si le document n'existe pas.
- `$setOnInsert` : n'écrit que lors de la création.

### L'agrégation

Une chaîne d'étapes, chacune transformant le résultat de la précédente :

```js
db.signalements.aggregate([
  { $match: { statut: { $ne: "rejete" } } },              // garder
  { $group: { _id: "$maladie_id", total: { $sum: 1 } } }, // compter par maladie
  { $sort: { total: -1 } }                                // trier
])
```

### Trois outils importants dans le projet

| Outil | Où | Pourquoi |
| --- | --- | --- |
| Index `2dsphere` | `signalements.position` | Trouver les foyers proches sur une sphère, la Terre |
| Index TTL | `journaux_inference` | Effacer automatiquement après 90 jours |
| `$jsonSchema` | Toutes les collections | Refuser un document incomplet |

> **Attention :** dans MongoDB, une position s'écrit `[longitude, latitude]`, dans cet ordre. L'inverse place Casablanca dans l'océan.

### « NoSQL veut dire sans schéma ? »

Non. MongoDB **permet** de ne pas en avoir. Nous en avons ajouté un, car des données incomplètes feraient planter l'application.

## Partie D. Redis

Redis garde tout **en mémoire vive**. C'est très rapide, mais plus petit et plus fragile qu'un disque. Règle du projet : *perdre Redis ne doit jamais faire perdre une donnée importante*.

| Structure | Commande | Utilisation |
| --- | --- | --- |
| Texte | `GET`, `SET … EX 3600` | Cache des fiches, une heure |
| Compteur | `INCRBY`, `EXPIRE` | Mots de passe faux, 15 minutes |
| GEO | `GEOADD`, `GEOSEARCH` | Agriculteurs et foyers proches |
| Sorted set | `ZADD`, `ZRANGEBYSCORE` | Foyers rangés par date |
| Pub/Sub | `PUBLISH`, `SUBSCRIBE` | Prévenir le worker |

### Le cache

```mermaid
flowchart LR
    D[Demande de fiche] --> Q{Dans Redis ?}
    Q -->|oui, 0,09 ms| R[Réponse]
    Q -->|non, 0,58 ms| M[(MongoDB)] --> C[Copie dans Redis] --> R
```

Ce motif s'appelle ***cache-aside***. Le TTL évite de garder une vieille fiche. Quand un administrateur modifie une fiche, l'API efface aussi la clé.

### Le Pub/Sub

C'est une **radio** : si personne n'écoute, le message est perdu. D'où le rattrapage du worker toutes les 60 secondes.

## Partie E. Pourquoi trois bases ?

| Besoin | Base | Pourquoi pas une autre |
| --- | --- | --- |
| Comptes, diagnostics | PostgreSQL | Liens et règles fortes |
| Fiches, foyers, alertes, réponses de Gemini | MongoDB | Listes de taille variable, recherche géographique |
| Cache, voisins proches, jetons annulés | Redis | Durée de vie automatique et vitesse |

**Et une seule base ?** Ce serait possible : PostgreSQL sait faire du JSON et, avec PostGIS, de la géographie. Pour une petite application réelle, ce serait même plus simple. Nous en utilisons trois parce que le module demande de comparer les modèles, et parce que chaque usage illustre bien une famille. Dites-le franchement : c'est une réponse solide.

### Le prix : la cohérence entre bases

Une transaction PostgreSQL ne couvre pas MongoDB. Que se passe-t-il si le serveur s'arrête entre les deux écritures ? Notre réponse est l'**outbox** :

1. Dans **une seule** transaction PostgreSQL, on écrit la donnée *et* le travail à faire.
2. Le worker lit les travaux et les exécute dans l'autre base.
3. En cas d'échec, il recommence.

Comme un travail peut être fait deux fois, chaque opération est **idempotente** : la répéter ne change rien. Appuyer deux fois sur le bouton d'un ascenseur est idempotent ; ajouter 10 dirhams à un compte ne l'est pas.

## Partie F. La réplication

Une **réplique** est une copie tenue à jour en permanence.

| Base | Montage | Si le principal tombe | Mesuré |
| --- | --- | --- | --- |
| MongoDB | 3 nœuds | Les deux autres votent et élisent un nouveau primaire | 8,6 s puis 10,3 s, aucune erreur |
| Redis | 1 maître, 2 copies, 3 Sentinels | Les Sentinels choisissent un nouveau maître | 6,5 s puis 6,6 s, 4 puis 5 erreurs |
| PostgreSQL | 1 primaire, 1 copie | Promotion **à la main** | 0,6 s après la promotion |

**Pourquoi trois nœuds MongoDB ?** Il faut une majorité pour élire. Avec deux nœuds, un seul survivant n'est pas une majorité.

**Pourquoi la promotion PostgreSQL est-elle manuelle ?** Avec deux nœuds, la copie ne peut pas savoir si le primaire est mort ou si seul le réseau est coupé. Une bascule automatique pourrait créer **deux primaires** acceptant des écritures différentes (*split-brain*).

**Réplication ou sauvegarde ?** La réplication protège d'une machine en panne. Elle recopie aussi les erreurs : un `DELETE` malheureux est répliqué immédiatement. Il faut donc **aussi** des sauvegardes (`sauvegarder.sh`).

**Réplication ou partitionnement ?** La réplication copie les mêmes données. Le partitionnement (*sharding*) les découpe entre plusieurs machines. Nous n'en faisons pas : notre volume ne le demande pas.

## Partie G. Les index

Un index est comme celui d'un livre : au lieu de lire toutes les pages, on va directement à la bonne.

| Requête | Avec | Sans |
| --- | --- | --- |
| Historique d'une personne | 0,05 ms | 1,93 ms |
| Foyers à moins de 10 km | 2,25 ms | 5,45 ms |
| Maladies par mois | 4,28 ms | 4,71 ms |

La dernière ligne change peu, car la requête lit **toute** la table. Un index aide quand on cherche peu de lignes. Il a un coût : de la place, et des écritures un peu plus lentes.

## Partie H. Et le « Big Data » ?

Notre volume de test, 10 000 diagnostics, **n'est pas** du Big Data. Ce que le projet montre, ce sont les techniques qui servent quand le volume augmente : cache, index, agrégation, traitement en arrière-plan, réplication.

Pour des millions de photos, il faudrait un stockage de fichiers dédié (comme S3), une vraie file de messages (Kafka ou Redis Streams), plusieurs workers et un partitionnement de MongoDB par région.

## Regardez vous-même

Depuis le dossier `infra`, projet démarré :

```bash
docker compose exec postgres psql -U postgres -d agrivision
```

```sql
\dt
SELECT resultat, COUNT(*) FROM diagnostic GROUP BY resultat;
EXPLAIN ANALYZE SELECT * FROM diagnostic WHERE utilisateur_id = 1 ORDER BY date DESC;
\q
```

```bash
docker compose exec mongo bash
mongosh agrivision -u $MONGO_INITDB_ROOT_USERNAME -p $MONGO_INITDB_ROOT_PASSWORD --authenticationDatabase admin
```

```js
show collections
db.fiches_maladies.findOne({ langue: "fr" })
db.signalements.getIndexes()
exit
```

```bash
docker compose exec redis sh
redis-cli --user admin -a $REDIS_ADMIN_PASSWORD
```

```text
KEYS *
TTL fiche:1:fr
GEOSEARCH geo:foyers FROMLONLAT -7.59 33.57 BYRADIUS 50 km WITHDIST
exit
```

`KEYS *` est pratique ici, mais interdit en production : il bloque Redis pendant qu'il lit toutes les clés.

## Vérifiez-vous

1. Pourquoi les fiches sont-elles dans MongoDB et pas dans PostgreSQL ?
2. Que perd-on si Redis s'arrête ?
3. À quoi sert l'outbox ?
4. Que veut dire idempotent ? Donnez un exemple du projet.
5. Pourquoi pas une bascule automatique pour PostgreSQL ?

<details><summary>Réponses</summary>

1. Une fiche contient des listes de taille variable et se lit d'un bloc.
2. Aucune donnée importante. Les fiches et la carte sont lues dans MongoDB, plus lentement. Le renouvellement du jeton est refusé (503) jusqu'au retour.
3. À ne jamais perdre un travail à faire dans une autre base.
4. Le refaire ne change rien. L'alerte est créée avec `upsert` et `$setOnInsert` : deux passages donnent une seule alerte.
5. Avec deux nœuds, on risque d'avoir deux primaires.

</details>

Suite : [L'intelligence artificielle](05-intelligence-artificielle.md).
