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
| Modèle | MobileNetV3, ONNX Runtime | Petit modèle : le même fichier tourne sur le serveur et sur le téléphone |
| Animations, verre | Reanimated, expo-blur, expo-linear-gradient | Animations calculées hors du code JavaScript, donc fluides |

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
| `diagnostics_complets` | Réponse de l'IA en ligne, par diagnostic et par langue | (diagnostic, langue) unique, (utilisateur, date) |
| `journaux_inference` | Une trace par analyse | TTL : effacée après 90 jours |

Chaque collection a un schéma `$jsonSchema` : MongoDB refuse un document incomplet.

## 4. Redis

| Clé | Type | Durée |
| --- | --- | --- |
| `fiche:{id}:{langue}` | Texte JSON | 1 heure |
| `jwt:revoque:{jti}` | Texte | Temps restant du jeton |
| `login:{email}` | Compteur | 15 minutes |
| `meteo:{latitude}:{longitude}` | Texte JSON | 1 heure |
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
| `GET, POST /scans` | Connecté | Ses diagnostics ; nouvelle analyse (image de 5 Mo au plus). `possibles` : jusqu'à trois autres maladies à comparer |
| `GET /scans/{id}`, `/scans/{id}/image` | Propriétaire | Détail et photo |
| `POST /scans/{id}/complet` | Propriétaire | Diagnostic complet par l'IA en ligne ; corps `{"accord": true}` |
| `GET /diseases`, `/diseases/{id}` | Connecté | Fiches |
| `PATCH /diseases/{id}` | Administrateur | Modifier une fiche |
| `GET, POST /reports` | Connecté | Foyers proches ; nouveau signalement |
| `PATCH /reports/{id}` | Technicien | Confirmer ou rejeter |
| `GET /alerts`, `PATCH /alerts/{id}` | Propriétaire | Alertes ; marquer comme lue |
| `GET /weather` | Connecté | Météo de la zone sur 3 jours et risque de mildiou |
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
| Photo envoyée à un tiers | Seulement après accord, vérifié par l'API ; image seule, sans nom ni position |
| Position envoyée au service météo | Arrondie à 10 km par le serveur, sans nom ni identifiant |
| Clé Gemini volée | Gardée sur le serveur, jamais dans l'APK ; 20 demandes par jour et par utilisateur |
| Secrets publiés | `infra/.env` est ignoré par Git et créé avec des valeurs aléatoires |
| Téléphone relié à un faux serveur | HTTP accepté seulement vers une adresse locale ; HTTPS obligatoire sur Internet |

**Limite.** En développement, le téléphone parle au PC en HTTP, donc sans chiffrement. N'utilisez
que des comptes fictifs, sur un Wi-Fi de confiance.

Pour un serveur sur Internet, Caddy ajoute le HTTPS : voir [Mise en ligne](mise-en-ligne.md).

## 7. Déploiement

| Profil | Conteneurs actifs | Usage |
| --- | --- | --- |
| `simple` | 5 : trois bases, API, worker | Développer et tester |
| `replication` | 13 : onze pour les bases, API, worker | Montrer les pannes (environ 770 Mo de mémoire mesurés) |

Le plus simple, sous Windows : `DEMO-NOSQL.bat` lance le profil `replication`, l'application et un menu
(rôles des nœuds, droits refusés, trajet d'un foyer, pannes, consoles).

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

## 8. Diagnostic sans réseau (F14)

1. À l'accueil, une fois par jour, l'application copie la liste des maladies et leurs fiches.
2. Si l'envoi d'une photo échoue faute de réseau, le téléphone prépare l'image comme le serveur
   (224 × 224 pixels, mêmes moyennes) et exécute `ml/modele/modele.onnx`, inclus dans l'APK.
3. L'écran affiche un « avis provisoire ». La photo reste en attente.
4. À la synchronisation, la réponse du serveur remplace l'avis.

Un avis provisoire ne permet pas de signaler un foyer : seul un diagnostic confirmé par le serveur le
peut. Le calcul est fait par un petit module Android en
Kotlin (`mobile/modules/diagnostic-local`) : il existe dans l'APK, pas dans Expo Go ni sur iPhone.

## 9. Diagnostic complet de toutes les plantes (F16)

Deux IA se complètent :

| | Notre modèle (`core/ia.py`) | Gemini (`core/expert.py`) |
| --- | --- | --- |
| Plantes | Tomate, pomme de terre, poivron, olivier | Toutes |
| Réseau | Pas nécessaire sur Android | Nécessaire |
| Durée | Moins d'une seconde | Environ 6 secondes, 50 au plus |
| Réponse | Une classe et une confiance | Plante, problème, causes, conseils, prévention |
| Signaler un foyer | Oui | Oui, si la maladie a une de nos 14 fiches et que la certitude n'est pas faible |

1. Notre modèle répond toujours en premier.
2. S'il est incertain, l'application demande le diagnostic complet. L'utilisateur donne son accord une
   seule fois. Pour une plante connue, un bouton permet de le demander aussi.
3. L'API envoie la photo à Gemini avec un **format JSON imposé**, puis vérifie chaque champ.
4. La réponse est gardée dans MongoDB : la même photo n'est pas renvoyée.

**Pourquoi trois modèles en même temps ?** Avec l'offre gratuite, un modèle est parfois saturé ou lent.
`GEMINI_MODELES` donne donc une liste, du plus précis au plus rapide, et l'API les interroge tous
ensemble. Les plus précis ont 6 secondes pour répondre (`EXPERT_PATIENCE`) ; ensuite, la meilleure
réponse déjà arrivée est gardée. Avant ce changement, on attendait chaque modèle l'un après l'autre.
Le prix à payer : une analyse compte une demande dans le quota de chaque modèle.

L'offre gratuite a des limites et permet à Google
d'utiliser les photos pour améliorer ses produits ; l'offre payante ne le permet pas.

## 10. Risque de mildiou selon la météo (F17)

`core/meteo.py` prévient avant que la maladie n'arrive.

1. Le serveur demande à [Open-Meteo](https://open-meteo.com/) la température, l'humidité et la pluie
   heure par heure, pour une position arrondie à 0,1 degré. Le service est gratuit et sans clé pour un
   usage non commercial.
2. Il applique les
   [critères de Hutton](https://potatoes.ahdb.org.uk/development-and-implementation-of-a-new-national-warning-system-for-potato-late-blight-in-great-britain-hutton-criteria) :
   un jour est favorable au mildiou s'il fait toujours au moins 10 °C et si l'humidité atteint 90 %
   pendant 6 heures.
3. Deux jours favorables de suite donnent un risque élevé, un seul jour un risque moyen.
4. La réponse reste une heure dans Redis : des voisins partagent la même, et le service est peu sollicité.

Si Open-Meteo ne répond pas, l'API renvoie `503 meteo_indisponible` et le reste de l'application marche.
Ces critères ont été établis au Royaume-Uni pour la pomme de terre. Ils n'ont pas été vérifiés au Maroc.

## 11. Fabrication de l'APK

Le workflow `.github/workflows/android.yml` crée le projet Android, construit l'APK et joue les
parcours de `mobile/e2e/` sur un émulateur relié au vrai serveur : avec réseau, en mode avion, puis au
retour du réseau. Une étiquette `v…` publie l'APK. Voir [Mise en ligne](mise-en-ligne.md).

## 12. Limites connues

- Pas de notification quand l'application est fermée.
- Les fiches fr et ar doivent être relues par un agronome avant tout usage réel.
- L'IA en ligne peut se tromper, même quand elle se dit sûre : voir le [rapport de tests](rapport-de-tests.md).
- Le modèle est entraîné sur des photos de laboratoire : voir [ml/README.md](../ml/README.md).
- Tous les conteneurs tournent sur un seul PC : la réplication protège d'un nœud arrêté, pas d'une
  panne du PC.
