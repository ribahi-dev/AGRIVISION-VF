# 6. Docker, Git et GitHub

## Partie A. Docker

### Le problème

« Chez moi ça marche. » Quatre étudiants, quatre PC, quatre versions de PostgreSQL. Docker règle cela : chacun lance **exactement les mêmes logiciels**, sans les installer.

### Le vocabulaire

| Mot | Sens | Image |
| --- | --- | --- |
| Image | Un logiciel et tout ce qu'il lui faut, figés | La recette |
| Conteneur | Une image en marche | Le plat |
| Volume | Un disque qui survit au conteneur | Le réfrigérateur |
| Réseau | Les conteneurs se parlent par leur nom | Le téléphone intérieur |
| `Dockerfile` | Comment construire **notre** image | |
| `docker-compose.yml` | Quels conteneurs démarrer, et comment | Le menu complet |

Un conteneur n'est pas une machine virtuelle : il partage le noyau du système. Il démarre donc en quelques secondes.

### Nos deux profils

| Profil | Usage | Conteneurs actifs |
| --- | --- | --- |
| `simple` | Développer, présenter l'application | 5 |
| `replication` | Montrer les pannes | 13 |

Ne les lancez jamais ensemble : ils utilisent le même port 8000. Leurs données sont séparées.

### Commandes utiles, depuis `infra/`

| But | Commande |
| --- | --- |
| Démarrer | `docker compose --profile simple up -d --build` |
| Voir l'état | `docker compose ps` |
| Lire les messages | `docker compose logs -f api` |
| Arrêter, en gardant les données | `docker compose --profile simple stop` |
| Entrer dans un conteneur | `docker compose exec api bash` |
| **Tout effacer, données comprises** | `docker compose --profile simple down -v` |

### Le fichier `.env`

Il contient les mots de passe. `generer_env.py` le crée avec des valeurs aléatoires. Il est dans `.gitignore`, donc **jamais** envoyé sur GitHub.

## Partie B. Git

Git enregistre l'histoire du projet.

| Mot | Sens |
| --- | --- |
| Commit | Une photo du projet, avec un message |
| Branche | Une ligne de travail séparée |
| Fusion (*merge*) | Réunir deux branches |
| Conflit | Deux personnes ont changé la même ligne |
| `push` / `pull` | Envoyer / recevoir |

### Le travail habituel

```bash
git switch develop
git pull
git switch -c feature/mon-changement   # nouvelle branche
# … modifier …
git status                             # voir ce qui a changé
git add mobile/src/theme.js
git commit -m "Couleur du bouton plus claire"
git push -u origin feature/mon-changement
```

Ouvrez ensuite une **pull request** sur GitHub : une demande de fusion que les autres relisent.

### Annuler sans danger

| Situation | Commande |
| --- | --- |
| Modification pas encore enregistrée | `git restore le-fichier` (elle est perdue) |
| Commit déjà envoyé | `git revert <numéro>` : crée un commit inverse |

Évitez `git push --force` : il peut effacer le travail des autres.

### Nos pull requests

À fusionner **dans cet ordre**, car chacune part de la précédente :

1. [PR 1](https://github.com/ribahi-dev/PROJET-DEV-MOBILE-V1/pull/1) : serveur et bases
2. [PR 2](https://github.com/ribahi-dev/PROJET-DEV-MOBILE-V1/pull/2) : application
3. [PR 5](https://github.com/ribahi-dev/PROJET-DEV-MOBILE-V1/pull/5) : design, IA, hors ligne
4. [PR 6](https://github.com/ribahi-dev/PROJET-DEV-MOBILE-V1/pull/6) : olivier, Gemini et ce dossier

## Partie C. L'intégration continue

À chaque pull request, GitHub prête des ordinateurs neufs et exécute nos fichiers de `.github/workflows/` :

| Fichier | Ce qu'il fait |
| --- | --- |
| `ci.yml` | Démarre les vraies bases et lance les 69 tests du serveur ; contrôle et teste l'application ; lance tout le projet avec `lancer.ps1` |
| `android.yml` | Fabrique l'APK, l'installe sur un Android émulé et joue trois parcours |

Coche verte : tout passe. Croix rouge : cliquez dessus pour lire l'erreur. **On ne fusionne pas avec une croix rouge.**

### Récupérer l'APK

*Actions > Android > dernière exécution verte > Artifacts > apk*. Il faut être connecté à GitHub.

Pour le publier proprement : *Releases > Draft a new release*, créez l'étiquette `v1.0.0` sur la branche finale, puis *Publish*. GitHub refabrique l'APK et l'ajoute à la page.

## Vérifiez-vous

1. Quelle différence entre une image et un conteneur ?
2. Que devient la base si on supprime le conteneur mais pas le volume ?
3. Pourquoi `.env` n'est-il pas sur GitHub ?

<details><summary>Réponses</summary>

1. L'image est le modèle figé ; le conteneur est son exécution.
2. Rien n'est perdu : les données sont dans le volume.
3. Il contient les secrets, et le dépôt est public.

</details>

Suite : [Les parcours complets](08-parcours-complets.md).
