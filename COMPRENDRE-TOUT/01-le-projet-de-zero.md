# 1. Le projet de zéro

## Le problème

Un agriculteur voit des taches sur ses tomates. Il veut savoir ce que c'est, quoi faire, et si ses voisins ont le même problème. Attendre un technicien prend parfois des jours, et une maladie comme le mildiou se propage vite.

## Notre réponse

AgriVision Maroc est une application Android qui fait trois choses :

1. **Reconnaître.** On photographie une feuille. L'application donne la maladie probable et des conseils.
2. **Prévenir.** Si la plante est malade, on signale un *foyer* sur la carte. Les agriculteurs à moins de 10 km reçoivent une alerte.
3. **Suivre.** Un technicien confirme ou rejette les foyers. Un administrateur gère les comptes et lit les statistiques.

L'application parle français et arabe, et fonctionne aussi sans réseau.

> **À dire clairement au jury :** le résultat est une aide, pas un diagnostic officiel.

## Les trois personnages

| Rôle | Ce qu'il fait |
| --- | --- |
| Agriculteur | Photographie, lit les conseils, signale, reçoit des alertes |
| Technicien | Confirme ou rejette les foyers |
| Administrateur | Gère les rôles, modifie les fiches, lit les statistiques |

## Comment ça marche : l'image du restaurant

- **L'application** est la salle : le client voit le menu et commande.
- **L'API** est le serveur du restaurant : il prend la commande, vérifie qu'elle est possible et rapporte le plat. Le client n'entre jamais dans la cuisine.
- **Les bases de données** sont les réserves. Il y en a trois, car on ne range pas tout au même endroit.
- **Le worker** est la personne qui travaille en arrière-boutique : elle prépare et range sans faire attendre le client.
- **L'IA** est le spécialiste à qui l'on montre la feuille.

## L'architecture

```mermaid
flowchart TB
    T[Téléphone<br/>React Native] -->|HTTP + jeton| A[API Django]
    A --> P[(PostgreSQL<br/>comptes, diagnostics)]
    A --> M[(MongoDB<br/>fiches, foyers, alertes)]
    A --> R[(Redis<br/>cache, carte, jetons)]
    A --> O[Notre IA<br/>modele.onnx]
    A -.->|si accord| G[Gemini]
    R -.->|message| W[Worker]
    W --> P
    W --> M
    W --> R
    T -.->|sans réseau| O2[Même IA<br/>dans le téléphone]
```

Entraînez-vous à **redessiner ce schéma de mémoire**. C'est la question la plus probable.

## Pourquoi un serveur ? Pourquoi pas tout dans le téléphone ?

- Prévenir un voisin demande un endroit commun à tous les téléphones.
- Un téléphone perdu ne doit pas faire perdre l'historique.
- Les règles de sécurité doivent être vérifiées dans un lieu que l'utilisateur ne peut pas modifier.

## Les dossiers

| Dossier | Contenu | Langage |
| --- | --- | --- |
| `mobile/` | L'application | JavaScript, un peu de Kotlin |
| `backend/` | L'API et le worker | Python |
| `infra/` | Docker, création et réplication des bases | YAML, Shell |
| `ml/` | L'entraînement de l'IA et le modèle | Python |
| `docs/` | Documentation courte | Markdown |
| `.github/` | Vérifications automatiques | YAML |

## Les fonctionnalités et leur code

| N° | Fonction | Écran | Serveur |
| --- | --- | --- | --- |
| F1, F2 | Compte et connexion | `Compte.js` | `vues/compte.py` |
| F3, F4 | Photo et diagnostic | `Scan.js`, `Resultat.js` | `vues/diagnostics.py`, `ia.py` |
| F5 | Fiches et conseils | `Fiche.js` | `vues/maladies.py`, `fiches.py` |
| F6, F7 | Hors ligne et historique | `Historique.js`, `store/historique.js` | `vues/diagnostics.py` |
| F8, F9 | Foyers et carte | `Signalement.js`, `CarteFoyers.js` | `vues/signalements.py` |
| F10 | Alertes | `Alertes.js` | `worker.py`, `vues/alertes.py` |
| F11 | Validation | `CarteFoyers.js` | `vues/signalements.py` |
| F12 | Profil et zone | `Profil.js`, `Zone.js` | `vues/compte.py` |
| F13 | Administration | `Statistiques.js`, `Comptes.js` | `vues/statistiques.py`, `requetes.py` |
| F14 | Diagnostic sans réseau | `diagnosticLocal.js` | – (module Kotlin) |
| F15 | Français et arabe | `i18n/` | `champs.py` |
| F16 | Toute plante, par Gemini | `DiagnosticComplet.js` | `expert.py` |

## Ce qui n'est pas fait

Le dire vous-même vaut mieux que de laisser le jury le découvrir :

- jamais essayé sur un vrai téléphone, seulement sur un émulateur Android ;
- aucune mesure sur des photos prises dans un champ ;
- fiches à faire relire par un agronome ;
- pas de notification quand l'application est fermée ;
- pas de version iPhone du diagnostic hors ligne.

Suite : [Installer et utiliser](07-installer-et-utiliser.md).
