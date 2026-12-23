# Documentation technique

Pour apprendre à lire le code, voir plutôt [Comprendre le serveur](comprendre-le-serveur.md) et
[Comprendre l'application](comprendre-l-application.md).

## 1. Choix techniques

| Partie | Choix | Raison |
| --- | --- | --- |
| Mobile | React Native, Expo SDK 58, JavaScript | Demandé par le module ; un seul code et pas d'Android Studio |
| État partagé | Redux Toolkit | Session, historique et alertes sont lus par plusieurs écrans |
| Stockage local | SQLite, SecureStore | Historique lisible hors ligne ; jetons chiffrés par le téléphone |
| Carte | Leaflet et OpenStreetMap dans une WebView | Ni clé Google ni carte bancaire |
| API | Django REST Framework | Même langage que le modèle d'IA |
| Comptes, diagnostics | PostgreSQL | Contraintes, clés étrangères et transactions |
| Fiches, signalements, alertes | MongoDB | Documents à listes, index géographique `2dsphere` |
| Cache, carte, jetons révoqués | Redis | Durée de vie automatique, recherche géographique en mémoire, Pub/Sub |
| Modèle | MobileNetV3, ONNX Runtime | Petit modèle, rapide sans carte graphique |

## 2. PostgreSQL

```mermaid
erDiagram
    utilisateur ||--o{ diagnostic : fait
    culture ||--o{ maladie : "est touchée par"
    maladie |o--o{ diagnostic : "si malade"
    culture |o--o{ diagnostic : "si saine"
    modele_ia ||--o{ diagnostic : produit
    outbox {
        string type
        json charge_utile
        string statut
    }
```

- Un diagnostic *malade* a une maladie ; *sain*, une culture ; *incertain*, aucune des deux. La
  contrainte `diagnostic_resultat_coherent` l'impose.
- Index : `diagnostic_historique` (utilisateur, date), `diagnostic_par_maladie` (maladie, date) et
  `outbox_en_attente`, partiel : seulement les travaux à faire.

## 3. MongoDB

| Collection | Contenu | Index |
| --- | --- | --- |
| `fiches_maladies` | Un document par maladie et par langue | (maladie, langue) unique |
| `signalements` | Position, statut, `alertes_creees` | uuid unique, `2dsphere`, (maladie, date), auteur, partiel « à traiter » |
| `alertes` | Un document par voisin prévenu | (utilisateur, signalement) unique |
| `journaux_inference` | Une trace par analyse | TTL : effacée après 90 jours |

Chaque collection a un schéma `$jsonSchema` : MongoDB refuse un document incomplet.

## 4. Redis

| Clé | Type | Durée |
| --- | --- | --- |
| `fiche:{id}:{langue}` | Texte JSON | 1 heure |
| `jwt:revoque:{jti}` | Texte | Temps restant du jeton |
| `login:{email}` | Compteur | 15 minutes |
| `geo:utilisateurs`, `geo:foyers` | GEO | Copies, reconstruites chaque jour |
| `foyers:dates` | Sorted set | Copie : sert à retirer les foyers de plus de 30 jours |
| `canal:foyers` | Pub/Sub | Non conservé |

## 5. API

Toutes les adresses commencent par `/api`. Sauf mention « public », il faut l'en-tête
`Authorization: Bearer <access>`.

| Méthode et adresse | Accès | Rôle |
| --- | --- | --- |
| `GET /health` | Public | État de l'API |
| `POST /auth/register`, `/auth/login`, `/auth/refresh` | Public | Compte et jetons |
| `POST /auth/logout` | Connecté | Révoque les deux jetons |
| `GET, PATCH, DELETE /me` | Connecté | Profil, zone d'alerte, suppression |
| `GET, POST /scans` | Connecté | Ses diagnostics ; nouvelle analyse (image de 5 Mo au plus) |
| `GET /scans/{id}`, `/scans/{id}/image` | Propriétaire | Détail et photo |
| `GET /diseases`, `/diseases/{id}` | Connecté | Fiches |
| `PATCH /diseases/{id}` | Administrateur | Modifier une fiche |
| `GET, POST /reports` | Connecté | Foyers proches ; nouveau signalement |
| `PATCH /reports/{id}` | Technicien | Confirmer ou rejeter |
| `GET /alerts`, `PATCH /alerts/{id}` | Propriétaire | Alertes ; marquer comme lue |
| `GET /users`, `PATCH /users/{id}` | Administrateur | Comptes et rôles |
| `GET /stats` | Administrateur | Statistiques |

## 6. Sécurité

| Risque | Protection |
| --- | --- |
| Mot de passe volé dans la base | Haché par Django, jamais enregistré en clair |
| Essais répétés | 5 échecs, puis blocage de 15 minutes |
| Jeton volé | `access` de 15 minutes ; déconnexion par liste de révocation |
| Un composant compromis | Un compte par composant et par base, avec les seuls droits utiles |
| Photo piégée | Contenu vérifié, taille limitée, image réenregistrée sans GPS |
| Vie privée | Zone d'alerte avec consentement, auteur d'un foyer jamais envoyé, compte supprimable |
| Secrets publiés | `infra/.env` est ignoré par Git et créé avec des valeurs aléatoires |

**Limite.** En développement, le téléphone parle au PC en HTTP, donc sans chiffrement. N'utilisez
que des comptes fictifs, sur un Wi-Fi de confiance.

### Passer en HTTPS

Un tunnel donne une adresse HTTPS provisoire à l'API, sans configurer de certificat. Cette méthode
est utile aussi quand le Wi-Fi de l'école bloque les échanges entre appareils. Elle rend l'API
accessible depuis Internet tant que la commande tourne. Nous ne l'avons pas encore essayée.

1. Installer `cloudflared`, puis lancer `cloudflared tunnel --url http://localhost:8000`.
2. Copier le nom affiché, du type `xxx.trycloudflare.com`, dans `DJANGO_ALLOWED_HOSTS` (`infra/.env`).
3. Dans `infra/` : `docker compose --profile simple up -d`.
4. Dans `mobile/.env` : `EXPO_PUBLIC_API_URL=https://xxx.trycloudflare.com/api`, puis relancer Expo.

## 7. Déploiement

| Profil | Conteneurs actifs | Usage |
| --- | --- | --- |
| `simple` | 5 : trois bases, API, worker | Développer et tester |
| `replication` | 13 : onze pour les bases, API, worker | Montrer les pannes (environ 770 Mo de mémoire mesurés) |

Les deux profils ont des volumes séparés : un compte créé dans l'un n'existe pas dans l'autre. Il ne
faut pas les lancer ensemble, car ils utilisent le même port 8000.

```bash
cd infra
docker compose --profile simple stop
docker compose --profile replication up -d --build
python demos/pannes.py etat        # puis : mongo, redis, postgres
```

| Base | Réplication | En cas de panne |
| --- | --- | --- |
| MongoDB | Replica set de 3 nœuds | Élection automatique |
| Redis | 1 maître, 2 réplicas, 3 Sentinels | Bascule automatique |
| PostgreSQL | 1 primaire, 1 réplica en streaming | Promotion **manuelle** du réplica |

La promotion est manuelle, car avec deux nœuds rien ne permet de distinguer une panne d'une coupure
du réseau : une bascule automatique pourrait créer deux primaires.

Autres commandes, depuis `infra/` :

| Besoin | Commande |
| --- | --- |
| Lire les messages du worker | `docker compose logs -f worker` |
| Reconstruire Redis | `docker compose exec worker python manage.py reconstruire_redis` |
| Ajouter des données fictives | `docker compose exec api python manage.py generer_donnees` |
| Mesurer les requêtes | `python demos/mesures.py` |

## 8. Limites connues

- Pas de notification quand l'application est fermée, ni de diagnostic sans réseau (F14).
- Les fiches fr et ar doivent être relues par un agronome avant tout usage réel.
- Le modèle est entraîné sur des photos de laboratoire : voir [ml/README.md](../ml/README.md).
- Tous les conteneurs tournent sur un seul PC : la réplication protège d'un nœud arrêté, pas d'une
  panne du PC.
