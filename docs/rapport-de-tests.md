# Rapport de tests

État au 23 décembre 2026. Les mesures viennent d'une seule machine Linux (4 cœurs) : elles changent
d'une machine à l'autre, mais les écarts restent parlants.

## 1. Tests automatiques

Ils sont lancés par GitHub Actions à chaque pull request (`.github/workflows/ci.yml`).

| Partie | Tests | Résultat | Couverture |
| --- | --- | --- | --- |
| Serveur (`backend/core/tests/`) | 54 | Réussis | 87 % (objectif : 60 %) |
| Application (`mobile/src/tests/`) | 41 | Réussis | 81 % des lignes |

Les tests du serveur utilisent de vraies bases, avec les vrais comptes limités.

| Fichier | Ce qui est vérifié |
| --- | --- |
| `test_compte.py` | Inscription, connexion, blocage, révocation, consentement, suppression |
| `test_diagnostics.py` | Trois résultats, modèle installé ou absent, renvoi sans doublon, GPS effacé, fichiers refusés, cache |
| `test_expert.py` | Diagnostic complet : accord, vie privée, modèle de secours, quota, effacement (Gemini est imité) |
| `test_foyers.py` | Alerte au voisin seulement, rattrapage, rejet, outbox, reconstruction de Redis |
| `test_securite.py` | Droits de chaque compte dans PostgreSQL, MongoDB et Redis |
| `client.test.js` | Renouvellement du jeton, erreurs réseau |
| `store.test.js` | Session, historique, mode hors ligne, avis provisoire, signalement différé |
| `services.test.js` | Règles du diagnostic sur le téléphone, adresse du serveur, contraste des couleurs |
| `position.test.js` | GPS lent ou absent |
| `parcours.test.js` | L'application entière : agriculteur, technicien, administrateur, arabe |
| `ecrans.test.js` | Écran de résultat, formulaires, textes arabes complets |

## 2. Pannes du profil `replication`

Commande : `python infra/demos/pannes.py mongo` (ou `redis`, `postgres`). L'API est appelée en
continu pendant la panne.

| Nœud arrêté | Retour à la normale | Appels en erreur | Ce qui se passe |
| --- | --- | --- | --- |
| Primaire MongoDB | 8,6 s | 0 (l'API attend l'élection) | Un secondaire est élu |
| Maître Redis | 6,5 s | 4 | Les Sentinels choisissent un nouveau maître |
| Primaire PostgreSQL | 0,6 s après la promotion | Erreurs 503 jusqu'à la promotion | Le réplica est promu à la main |

Dans les trois cas, l'ancien nœud principal est revenu ensuite comme réplica.

Second essai, le 23/12/2026, avec le modèle définitif : MongoDB 10,3 s et 0 erreur ; Redis 6,6 s et
5 erreurs. PostgreSQL n'a pas été refait. La durée varie donc d'un essai à l'autre.

La démonstration envoie `infra/demos/feuille-malade.jpg`, une photo de mildiou de la tomate tirée de
PlantVillage : il faut un diagnostic « malade » pour pouvoir signaler un foyer.

## 3. Index et cache

Commande : `python infra/demos/mesures.py`, avec 10 000 diagnostics et 5 000 signalements fictifs.

| Requête | Avec index | Sans index |
| --- | --- | --- |
| PostgreSQL : historique d'un utilisateur | 0,05 ms | 1,93 ms |
| PostgreSQL : maladies par mois (jointure) | 4,28 ms | 4,71 ms |
| PostgreSQL : confiance par version (fenêtre) | 3,44 ms | 3,49 ms |
| MongoDB : foyers à moins de 10 km | 2,25 ms | 5,45 ms |
| MongoDB : foyers par semaine | 1,81 ms | 3,04 ms |

| Lecture d'une fiche | Durée |
| --- | --- |
| MongoDB | 0,58 ms |
| Redis | 0,09 ms |

**À retenir.** L'index aide beaucoup quand la requête lit peu de lignes, comme l'historique. La
jointure et la fenêtre lisent toute la table : l'index ne change presque rien, et c'est normal.

## 4. Modèle d'IA

Mesuré sur 3 805 photos dont aucune feuille n'a servi à l'apprentissage, avec un seuil de confiance de 0,85.

| Mesure | Résultat |
| --- | --- |
| Précision globale (objectif : 90 %) | 99,05 % |
| Précision sur les 420 photos d'olivier | 98,33 % |
| Réponses « incertain » | 7,5 % |
| Bonnes réponses quand l'application répond | 99,94 % |
| Plantes malades classées saines | 5 sur 3 213 (et l'application répond alors « incertain ») |
| Feuilles d'autres plantes refusées (pomme, vigne, fraise, jamais vues) | 87,9 % |
| Images sans plante refusées (160 : bruit, couleurs unies) | 100 % |
| Calcul d'une réponse sur processeur | 8 ms |

L'API et le programme d'entraînement donnent la même réponse sur 300 photos comparées.

Un premier modèle, sans classe « Autre » et avec un seuil de 0,60, était un peu plus précis (99,38 %),
mais il répondait à 44 % des feuilles d'autres plantes. Nous avons préféré un modèle plus prudent.

Ajouter l'olivier a un prix : le modèle précédent, sans olivier, refusait 95,8 % des autres plantes. Nous
avons donc relevé le seuil de 0,80 à 0,85 (84,5 % de refus à 0,80). Un réentraînement avec plus d'autres
plantes n'a pas fait mieux (98,61 % de précision, 87,5 % de refus) et n'a pas été gardé. Pour les erreurs
qui restent, l'application propose toujours de faire vérifier la plante par Gemini.

**Attention :** ces photos sont prises en laboratoire, comme celles de l'apprentissage. Au champ, la
précision sera plus faible, et nous ne l'avons pas encore mesurée.

### Diagnostic complet par Gemini

Petit essai du 22/12/2026 avec la vraie IA : 11 photos de feuilles et 1 photo sans plante, avec le modèle
de secours `gemini-3.5-flash-lite`, car les plus précis étaient saturés.

| Mesure | Résultat |
| --- | --- |
| Plante bien nommée | 8 sur 11 |
| Problème juste, ou plante saine reconnue | 8 sur 11 |
| Photo sans plante refusée | 1 sur 1 |

Les erreurs : un pêcher sain jugé malade, une maladie de la vigne confondue avec une autre, et des acariens
de l'olivier non vus, avec une certitude « élevée ». C'est trop peu de photos pour donner une précision
générale, mais cela montre pourquoi l'application affiche la certitude et les autres possibilités.

Détail par maladie : [ml/modele/rapport.md](../ml/modele/rapport.md).

## 5. Application sur émulateur Android

GitHub installe l'APK sur Android 14 et joue ces parcours avec le vrai serveur (`mobile/e2e/`).

| Parcours | Ce qui est vérifié |
| --- | --- |
| Avec réseau | Adresse du serveur, inscription, analyse d'une photo de mildiou, fiche, signalement, carte |
| Mode avion | Avis provisoire du téléphone : même maladie que le serveur |
| Retour du réseau | La photo part seule, le résultat du serveur remplace l'avis, passage en arabe |

Ces essais ont révélé cinq défauts, invisibles dans le navigateur et corrigés : arrêt de l'application
sur les champs de saisie, boutons sans couleur, icône décalée, résultat vide quand les animations sont
coupées, attente sans fin du GPS.

## 6. Essais à la main

| Essai | État |
| --- | --- |
| Parcours agriculteur, technicien, administrateur et arabe, dans Chrome | Fait |
| Worker arrêté pendant un signalement, puis relancé : alertes créées | Fait |
| Serveur en HTTPS, sauvegarde puis restauration, avec un certificat local | Fait |
| Installation sur un vrai téléphone Android : caméra et GPS | **À faire** |
| Photos réelles de feuilles (50 à 100) | **À faire** |

### Fiche d'essai sur téléphone

| Étape | Attendu | Résultat |
| --- | --- | --- |
| Refuser puis autoriser la caméra | Un message explique, puis la caméra s'ouvre | |
| Photographier une feuille | Un résultat s'affiche | |
| Même chose en mode avion | « En attente d'envoi », puis résultat au retour du réseau | |
| Signaler le foyer avec un 1er compte | Message d'envoi | |
| Ouvrir un 2e compte dont la zone est proche | Une alerte est présente | |
| Passer en arabe | Textes et sens de lecture changent | |
| Fermer et rouvrir l'application | L'utilisateur est toujours connecté | |
