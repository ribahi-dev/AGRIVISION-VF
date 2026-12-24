# Rapport de tests

État au 24 décembre 2026. Les mesures viennent d'une seule machine Linux (4 cœurs) : elles changent
d'une machine à l'autre, mais les écarts restent parlants.

## 1. Tests automatiques

Ils sont lancés par GitHub Actions à chaque pull request (`.github/workflows/ci.yml`).

| Partie | Tests | Résultat | Couverture |
| --- | --- | --- | --- |
| Serveur (`backend/core/tests/`) | 69 | Réussis | 82 % (objectif : 60 %) |
| Application (`mobile/src/tests/`) | 57 | Réussis | 83 % des lignes |

Les tests du serveur utilisent de vraies bases, avec les vrais comptes limités.

| Fichier | Ce qui est vérifié |
| --- | --- |
| `test_compte.py` | Inscription, connexion, blocage, révocation, consentement, suppression |
| `test_diagnostics.py` | Trois résultats, modèle installé ou absent, renvoi sans doublon, GPS effacé, fichiers refusés, cache |
| `test_expert.py` | Diagnostic complet : accord, vie privée, modèle de secours, quota, effacement (Gemini est imité) |
| `test_meteo.py` | Risque de mildiou, panne du service, cache, position arrondie (la météo est imitée) |
| `test_foyers.py` | Alerte au voisin seulement, rattrapage, rejet, outbox, reconstruction de Redis |
| `test_securite.py` | Droits de chaque compte dans PostgreSQL, MongoDB et Redis |
| `test_lanceur.py`, `test_demo_nosql.py` | Vérification du projet, code QR, comptes et trajet de la démonstration NoSQL |
| `client.test.js` | Renouvellement du jeton, erreurs réseau |
| `store.test.js` | Session, historique, mode hors ligne, avis provisoire, signalement différé |
| `services.test.js` | Règles du diagnostic sur le téléphone, adresse du serveur, contraste des couleurs |
| `position.test.js` | GPS lent ou absent |
| `parcours.test.js` | L'application entière : agriculteur, technicien, administrateur, arabe |
| `suivi.test.js` | Plan d'action, date de contrôle, partage, situation de la zone sur la carte |
| `meteo.test.js` | Accord avant l'envoi, risque affiché, service en panne |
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

Troisième série, le 24/12/2026, avec le menu de `DEMO-NOSQL.bat` : MongoDB 10,4 s et 10,5 s, 0 erreur ;
Redis 6,5 s et 4 erreurs. PostgreSQL, avec `pannes.py` : 0,8 s après la promotion. GitHub rejoue les
pannes de MongoDB et de Redis à chaque pull request (`demo-nosql` dans `ci.yml`).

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

Le groupe a essayé l'application avec des photos trouvées sur Google : elle répondait presque toujours
« résultat incertain ». Le premier modèle n'avait appris que des photos de laboratoire. Nous l'avons donc
réentraîné en ajoutant 1 298 vraies photos de la collection PlantDoc (jardins, champs, plusieurs feuilles).

| Mesure sur 200 photos d'Internet jamais vues (tomate, pomme de terre, poivron) | Ancien modèle | Nouveau modèle |
| --- | --- | --- |
| Bonne réponse en première position | 25,5 % | 54 % |
| L'application répond sans hésiter | 18 % des photos | 48 % des photos |
| ... et cette réponse est juste | 43 % | 71 % |
| La bonne maladie ou l'état sain est annoncé, ou la maladie est dans la liste « à comparer » | 8 % (la liste n'existait pas) | 69 % |

Sur 285 photos d'Internet d'autres plantes, 7 reçoivent à tort le nom d'une de nos maladies (2,5 %).
Aucune des 176 plantes malades n'est annoncée saine.

**Ce que cela veut dire.** Sur une vraie photo, notre modèle se trompe encore souvent : quand il répond,
près de 3 réponses sur 10 sont fausses. C'est pourquoi l'application montre les autres maladies possibles,
propose la vérification par Gemini et rappelle de consulter un technicien.

Mesures sur 3 805 photos de laboratoire dont aucune feuille n'a servi à l'apprentissage :

| Mesure | Ancien (seuil 0,85) | Nouveau (seuil 0,75) |
| --- | --- | --- |
| Précision globale (objectif : 90 %) | 99,05 % | 98,71 % |
| Précision sur les 420 photos d'olivier | 98,33 % | 97,38 % |
| Réponses « incertain » | 7,5 % | 3,5 % |
| Bonnes réponses quand l'application répond | 99,94 % | 99,59 % |
| Plantes malades annoncées saines | 0 sur 3 213 | 4 sur 3 213 |
| Autres plantes refusées (pomme, vigne, fraise, jamais vues) | 87,9 % | 84,1 % |
| Calcul d'une réponse sur processeur | 8 ms | 3 à 8 ms |

Le nouveau modèle est donc un peu moins bon en laboratoire et bien meilleur sur de vraies photos. C'est
l'usage réel qui compte. Le seuil est choisi sur la partie **validation**, jamais sur le test : 99 % de
bonnes réponses en laboratoire et 75 % sur les photos d'Internet. Nous avions d'abord exigé 85 % sur
Internet. Aucun seuil n'y arrivait sans rendre l'application muette : elle ne répondait
plus que sur 16 % des photos d'Internet. Nous avons donc baissé cette exigence.

PlantDoc contient peu de photos par maladie, et certaines peuvent être mal étiquetées. Il faut encore
essayer l'application avec 50 à 100 photos prises par le groupe.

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

**Durée.** Les modèles étaient essayés l'un après l'autre : un modèle saturé faisait attendre. Depuis le
23/12/2026, ils sont interrogés en même temps. Sur nos essais de ce jour, la réponse arrive en 6 secondes
environ, alors que les deux modèles les plus précis étaient saturés. Cela dépend de Google.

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
