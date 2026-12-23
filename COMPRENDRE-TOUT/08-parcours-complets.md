# 8. Les parcours complets

Ouvrez VS Code et suivez chaque étape dans le vrai fichier. Si vous savez raconter ces cinq parcours sans regarder, vous maîtrisez le projet.

## Parcours 1. Une photo, avec réseau

```mermaid
sequenceDiagram
    participant S as Scan.js
    participant H as store/historique.js
    participant L as SQLite
    participant A as API
    participant I as ia.py
    participant P as PostgreSQL
    S->>S: réduit à 1024 px
    S->>H: dispatch(diagnostiquer)
    H->>L: enregistre « en_attente »
    H->>A: POST /api/scans
    A->>A: vérifie image et jeton
    A->>I: predire(image)
    I-->>A: classe et confiance
    A->>P: transaction : diagnostic + outbox
    A-->>H: résultat + fiche
    H->>L: remplace
    H-->>S: ouvre Resultat.js
```

| # | Fichier | Ce qui se passe |
| --- | --- | --- |
| 1 | `ecrans/Scan.js`, `analyser` | La photo est réduite |
| 2 | `store/historique.js`, `diagnostiquer` | Identifiant créé, photo copiée, ligne `en_attente` |
| 3 | `api/routes.js`, `envoyerDiagnostic` | Formulaire préparé |
| 4 | `api/client.js` | Jeton ajouté |
| 5 | `config/urls.py` | Vers la classe `Diagnostics` |
| 6 | `vues/diagnostics.py`, `post` | Image vérifiée. Identifiant déjà reçu ? On renvoie l'ancien résultat |
| 7 | `ia.py`, `predire` | 224 × 224, normalisation, modèle, softmax, seuil |
| 8 | `vues/diagnostics.py` | Photo réenregistrée sans GPS, puis transaction |
| 9 | `fiches.py`, `lire_fiche` | Redis, sinon MongoDB |
| 10 | `ecrans/Resultat.js` | Affichage |
| 11 | `worker.py`, `journaliser_inference` | Plus tard, écrit la trace dans MongoDB |

**À retenir :** à l'étape 8, le diagnostic et le travail du worker sont écrits ensemble, ou pas du tout.

## Parcours 2. Une photo, sans réseau

1. `diagnostiquer` enregistre la photo, puis `envoyer` échoue avec le code `reseau`.
2. `estTemporaire` répond oui : l'erreur est passagère.
3. `diagnosticLocal.js` prépare un carré de 224 pixels et appelle le module Kotlin.
4. `DiagnosticLocalModule.kt` renvoie 19 scores.
5. `calculModele.js` les interprète avec les mêmes règles que le serveur.
6. L'écran affiche « Avis provisoire du téléphone ». Le bouton *Signaler* n'apparaît pas.
7. Le réseau revient. L'accueil lance `synchroniser`.
8. La photo est envoyée avec **le même identifiant**. La réponse du serveur remplace l'avis.

**Et si la réponse se perd en route ?** Le serveur a enregistré, mais le téléphone ne le sait pas. Il renvoie. Le serveur reconnaît l'identifiant et donne le résultat existant : **pas de doublon**.

## Parcours 3. Du foyer à l'alerte du voisin

```mermaid
sequenceDiagram
    participant T as Téléphone A
    participant A as API
    participant P as PostgreSQL
    participant M as MongoDB
    participant R as Redis
    participant W as Worker
    participant V as Téléphone B
    T->>A: POST /api/reports
    A->>P: ce diagnostic est-il à lui, et malade ?
    A->>M: insère le signalement, alertes_creees = false
    A->>R: PUBLISH canal:foyers
    A-->>T: 201
    R-->>W: message
    W->>M: relit le signalement
    W->>R: GEOADD, puis GEOSEARCH 10 km
    W->>M: une alerte par voisin
    W->>M: alertes_creees = true
    V->>A: GET /api/alerts
```

Trois questions que le jury adore :

| Panne | Que se passe-t-il ? |
| --- | --- |
| Redis arrêté pendant le signalement | Le signalement est enregistré quand même. Le message n'est pas envoyé. Le rattrapage le trouvera grâce à `alertes_creees = false` |
| Worker arrêté | Le message est perdu, car Pub/Sub ne garde rien. Même solution au redémarrage |
| Worker arrêté **au milieu** | `alertes_creees` est encore faux : il recommence. L'index unique empêche les alertes en double |

**Pourquoi `alertes_creees = true` est-il écrit en dernier ?** S'il l'était en premier et que le worker s'arrêtait, les voisins ne seraient jamais prévenus.

## Parcours 4. Un jeton expiré

1. Après 15 minutes, `GET /api/alerts` reçoit **401**.
2. L'intercepteur de `client.js` demande un nouveau jeton avec `refresh`.
3. Le serveur vérifie dans Redis que `refresh` n'est pas annulé.
4. Le téléphone garde le nouvel `access` et **rejoue** la demande.
5. L'écran s'affiche. La personne n'a rien vu.

Si le serveur refuse le `refresh`, la session se ferme. Si le réseau est coupé, elle reste ouverte.

## Parcours 5. Une plante inconnue, avec Gemini

1. Photo d'un rosier. Notre modèle choisit « Autre » ou manque de confiance : *incertain*.
2. `DiagnosticComplet.js` montre le texte d'accord. **Rien n'est encore envoyé à Google.**
3. *Accepter et lancer* : l'accord est enregistré sur le téléphone.
4. `POST /api/scans/{id}/complet` avec `{"accord": true}`.
5. L'API vérifie : photo de cette personne, accord, moins de 20 demandes en 24 heures.
6. `expert.py` envoie la photo, la consigne et le format attendu à plusieurs modèles en même temps.
7. Le plus précis est saturé ? On prend la réponse d'un autre.
8. La réponse est contrôlée, enregistrée dans MongoDB, puis affichée.
9. La même photo dans la même langue ne sera pas renvoyée.

## Parcours 6. Après le diagnostic

1. Le résultat dit « mildiou ». `useFiche` lit la fiche, d'abord sur le téléphone.
2. `PlanAction.js` transforme les conseils de la fiche en étapes à cocher.
3. Première étape cochée : `changerSuivi` crée le suivi, avec un contrôle 7 jours plus tard.
4. Le suivi est écrit dans SQLite. **Il n'est pas envoyé au serveur** : il marche donc sans réseau.
5. La plante apparaît sur l'accueil, dans « Plantes à suivre ».
6. Sept jours après, l'accueil propose de reprendre une photo. La plante va mieux, ou on la revoit dans 7 jours.

## Parcours 7. Prévenir le mildiou avec la météo

1. L'agriculteur a choisi sa zone et accepte l'envoi de sa position arrondie.
2. `GET /api/weather` : l'API arrondit la position à 10 km environ et cherche dans Redis.
3. Rien dans Redis ? Elle demande les prévisions à Open-Meteo, puis les garde une heure.
4. `resumer_jours` range les heures par jour. Un jour est favorable si la température reste à 10 °C ou plus et si l'air est très humide pendant 6 heures.
5. Deux jours favorables de suite : risque **élevé**. Ce sont les **critères de Hutton**, étudiés au Royaume-Uni. **Ils n'ont pas été vérifiés au Maroc**, dites-le au jury.
6. Le service est en panne : l'application l'écrit. Elle n'annonce jamais « risque faible » sans données.

## Exercice

Racontez un huitième parcours : *un administrateur corrige une fiche en arabe*. Départ : `Fiche.js`, fonction `enregistrer`. Arrivée : l'agriculteur lit la nouvelle version. Cherchez surtout **quand la clé Redis est effacée**, dans `vues/maladies.py`.
