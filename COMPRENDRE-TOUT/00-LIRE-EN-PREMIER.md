# Comprendre tout AgriVision Maroc

Ce dossier explique le projet **depuis zéro** : les notions, les outils, chaque partie, puis chaque fichier de code. Vous n'avez besoin d'aucune connaissance au départ, seulement de l'ordre ci-dessous.

## Par où commencer

| Étape | Fichier | Ce que vous saurez faire après | Durée conseillée |
| --- | --- | --- | --- |
| 1 | [Le projet de zéro](01-le-projet-de-zero.md) | Expliquer le projet et dessiner son architecture | 45 min |
| 2 | [Installer et utiliser](07-installer-et-utiliser.md) | Lancer le projet et l'utiliser avec les trois rôles | 1 h 30 |
| 3 | [JavaScript et React Native](02-javascript-et-react-native.md) | Lire un écran de l'application | 3 h |
| 4 | [Python, Django et l'API](03-python-django-api.md) | Lire une route du serveur | 2 h |
| 5 | [Les bases de données](04-bases-de-donnees.md) | Justifier PostgreSQL, MongoDB et Redis | 3 h |
| 6 | [L'intelligence artificielle](05-intelligence-artificielle.md) | Expliquer notre modèle et ses limites | 2 h |
| 7 | [Docker, Git et GitHub](06-docker-git-github.md) | Expliquer comment tout démarre et se vérifie | 1 h |
| 8 | [Les parcours complets](08-parcours-complets.md) | Suivre une photo ou une alerte à travers tout le code | 2 h |
| 9 | Le dossier [`code/`](code/) | Expliquer n'importe quelle ligne | Au besoin |
| 10 | [Les exercices](11-exercices.md) | Modifier le projet vous-même | 4 h |
| 11 | [Les questions du jury](09-questions-du-jury.md) | Répondre sans notes | 2 h |

Le [glossaire](10-glossaire.md) définit chaque mot technique. Gardez-le ouvert.

Les durées sont une estimation pour avancer tranquillement. Si vous n'avez que **trois heures**, lisez les étapes 1, 8 et 11.

## Le code, fichier par fichier

Chaque page montre le **vrai code avec ses numéros de ligne**, puis l'explique. Les lignes très liées entre elles, comme des styles ou des imports, sont expliquées ensemble.

| Page | Ce qu'elle explique |
| --- | --- |
| [01](code/01-docker-et-bases.md) | Docker, création des bases, réplication, démonstrations |
| [02](code/02-serveur-socle.md) | Serveur : réglages, tables, connexions, droits |
| [03](code/03-serveur-routes.md) | Serveur : chaque route de l'API |
| [04](code/04-serveur-worker-et-ia.md) | Worker, notre IA et Gemini |
| [05](code/05-serveur-donnees.md) | Données de départ, migrations, commandes |
| [06](code/06-serveur-tests.md) | Tests du serveur |
| [07](code/07-mobile-demarrage.md) | Application : démarrage, couleurs, langues, navigation |
| [08](code/08-mobile-donnees.md) | Application : API, Redux, SQLite, services |
| [09](code/09-mobile-composants.md) | Application : composants |
| [10](code/10-mobile-ecrans.md) | Application : les 15 écrans |
| [11](code/11-mobile-tests-et-kotlin.md) | Module Kotlin, tests, essais sur émulateur |
| [12](code/12-ia-entrainement.md) | Entraînement de l'IA |
| [13](code/13-github.md) | GitHub Actions |
| [14](code/14-lanceur.md) | `LANCER.bat`, `DEMO-NOSQL.bat`, version pour navigateur et code QR |

**Non expliqués, volontairement :** les fichiers `__init__.py`, qui sont vides et indiquent seulement à Python qu'un dossier est un module ; `package-lock.json`, écrit par npm ; les images ; et `modele.onnx`, qui contient des millions de nombres appris.

## Comment vraiment apprendre

1. Ouvrez la page d'explication **et** le vrai fichier dans VS Code, côte à côte.
2. Lisez un bloc, cachez l'explication, puis redites-le à voix haute.
3. Changez une valeur, relancez, regardez ce qui change. Annulez avec `git restore le-fichier`.
4. Chaque membre explique sa partie à un autre, qui n'a pas le droit d'aider.

## En PDF

Pour lire sans GitHub ou imprimer : [COURS-COMPLET.pdf](COURS-COMPLET.pdf) (tous les chapitres) et [CODE-EXPLIQUE.pdf](CODE-EXPLIQUE.pdf) (tout le code, plus de 300 pages : à consulter, pas à imprimer).

## Les deux soutenances

Le projet est présenté deux fois, à deux enseignants. Chaque module a son dossier, avec le guide, le rapport (Word et PDF) et la présentation (PDF).

| Module | Commencer par | Durée |
| --- | --- | --- |
| NoSQL & Big Data | [soutenance/nosql/GUIDE.md](../soutenance/nosql/GUIDE.md) | 10 minutes strictes, vidéo à rendre une semaine avant |
| Développement mobile | [soutenance/mobile/GUIDE.md](../soutenance/mobile/GUIDE.md) | 10 à 15 minutes |

Les passages entre crochets, comme `[Membre 3]`, sont à compléter par le groupe.

> **Version décrite.** Ce dossier décrit le projet au 24 décembre 2026. Si vous modifiez un fichier, les numéros de ligne changeront.
