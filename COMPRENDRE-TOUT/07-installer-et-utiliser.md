# 7. Installer et utiliser le projet

## Le plus simple : LANCER.bat

Sous Windows, un seul fichier fait tout le travail :

1. Sur GitHub, touchez *Code* > *Download ZIP*. Clic droit sur le fichier > *Propriétés* > cochez *Débloquer* en bas, si la case existe > *OK*. Puis clic droit > *Extraire tout*.
2. Double-cliquez sur `LANCER.bat`. Si Windows affiche un écran bleu, touchez *Informations complémentaires* > *Exécuter quand même*.
3. Scannez le code QR avec n'importe quel téléphone. L'application s'ouvre dans le navigateur.

| Étape du script | Ce qui se passe |
| --- | --- |
| 1. Docker | Il installe Docker Desktop s'il manque et le démarre |
| 2. Réglages | Il crée les mots de passe et propose de coller une clé Gemini |
| 3. Démarrage | Docker construit l'application, le serveur et les bases |
| 4. Vérifications | Il teste la page, l'API, les trois bases, le modèle d'IA et les alertes |
| 5. Code QR | Il ouvre une adresse HTTPS temporaire et affiche son code QR |

**« Le Contrôle intelligent des applications a bloqué un fichier » ?** Windows 11 bloque les `.bat` venus d'Internet. Supprimez le dossier extrait, débloquez le ZIP comme à l'étape 1, puis extrayez-le de nouveau. Débloquez seulement un ZIP pris sur le GitHub du projet, et laissez la protection de Windows active. Autre solution : `git clone`, qui ne pose pas ce problème.

**Pourquoi HTTPS ?** Les navigateurs refusent le GPS sur une page HTTP. Un tunnel Cloudflare donne une adresse HTTPS sans ouvrir de port sur le PC.

**Attention :** toute personne qui a le lien peut ouvrir l'application. Le lien change à chaque lancement et s'arrête avec le projet (touche *Entrée*, ou `ARRETER.bat`). Le PC doit rester allumé.

**Limite :** dans un navigateur, il n'y a pas d'avis sans réseau. Pour montrer cette fonction, utilisez l'APK.

La suite de cette page explique l'installation à la main, utile pour développer.

## A. Ce qu'il faut installer

| Outil | Pour quoi |
| --- | --- |
| [Git](https://git-scm.com/downloads) | Récupérer le code |
| [Docker Desktop](https://www.docker.com/products/docker-desktop/) | Serveur et bases |
| [Python 3](https://www.python.org/downloads/) | Créer les mots de passe, démonstrations |
| [Node.js LTS](https://nodejs.org/) | Application, pour le développement |
| [VS Code](https://code.visualstudio.com/) | Lire et modifier |

Lancez Docker Desktop et attendez qu'il indique qu'il est démarré.

## B. Démarrer le serveur

1. Trouvez l'adresse de votre PC sur le Wi-Fi : `ipconfig` sous Windows, ligne *Adresse IPv4* de la carte **Wi-Fi** (pas VMware, VirtualBox ni WSL). Exemple : `192.168.1.20`.
2. Dans un terminal :

```bash
git clone https://github.com/ribahi-dev/AGRIVISION-VF.git
cd AGRIVISION-VF
python infra/generer_env.py 192.168.1.20
cd infra
docker compose --profile simple up -d --build
```

La première fois, le téléchargement peut être long. Ensuite, le démarrage prend moins d'une minute.

3. Ouvrez <http://localhost:8000/api/health>. La réponse `{"etat":"ok"}` signifie que tout fonctionne.

## C. Activer Gemini (toutes les plantes)

1. Créez une clé sur [Google AI Studio](https://aistudio.google.com/apikey).
2. Ouvrez `infra/.env` et collez-la après `GEMINI_CLE=`, sans espace ni guillemets.
3. Relancez `docker compose --profile simple up -d --build`.

> **La clé est un secret.** Ne l'envoyez dans aucune discussion, ne la mettez ni dans le code, ni dans une capture d'écran. Si elle a été montrée quelque part, supprimez-la dans Google AI Studio et créez-en une autre.

Sans clé, tout le reste fonctionne : le bouton du diagnostic complet n'apparaît simplement pas.

## D. Créer les comptes

L'inscription dans l'application crée toujours un **agriculteur**. Pour les autres rôles, depuis `infra/` :

```bash
docker compose exec api python manage.py creer_compte chef@exemple.ma "Chef" administrateur
docker compose exec api python manage.py creer_compte tech@exemple.ma "Technicien" technicien
```

La commande demande un mot de passe.

Pour remplir les statistiques avec des données **fictives** :

```bash
docker compose exec api python manage.py generer_donnees
```

## E. Installer l'application

### Avec l'APK, recommandé pour la soutenance

1. Téléchargez l'APK (voir [ici](06-docker-git-github.md#récupérer-lapk)) et ouvrez-le sur un téléphone Android 10 ou plus.
2. Autorisez l'installation. L'avertissement est normal : l'application ne vient pas du Play Store.
3. Le téléphone et le PC doivent être sur le **même Wi-Fi**.
4. Sur l'écran de connexion, touchez *Serveur*, tapez `192.168.1.20`, puis *Enregistrer*. Attendez « Serveur connecté ».

### Avec Expo Go, pour développer

```bash
cd mobile
npm install
npx expo start
```

Scannez le QR code. Chaque modification apparaît immédiatement. Le diagnostic sans réseau n'existe pas dans Expo Go.

## F. Utiliser l'application

| Je veux | Je fais |
| --- | --- |
| Analyser une plante | *Scanner* > photo ou galerie > *Analyser* |
| Diagnostiquer un rosier, une menthe… | Même chose, puis *Accepter et lancer* |
| Prévenir les voisins | Résultat malade > *Signaler ce foyer* > *Envoyer* |
| Recevoir des alertes | *Profil* > *Zone d'alerte* > accepter > toucher la carte |
| Lire une fiche sans réseau | Elle est copiée après une première ouverture de l'accueil avec réseau |
| Confirmer un foyer (technicien) | *Carte* > toucher le foyer > *Confirmer* |
| Voir les statistiques (administrateur) | *Profil* > *Statistiques* |
| Passer en arabe | *Profil* > *العربية* |

**Bonne photo :** une seule feuille, de près, nette, en plein jour, sur un fond simple.

**Pas de plante sous la main ?** Le dossier [`photos-de-test`](../photos-de-test/README.md) contient 54 photos, avec la réponse de notre IA pour chacune.

## G. La démonstration de la soutenance

Préparez tout **avant** d'entrer :

1. serveur démarré, `/api/health` testé **depuis le téléphone** ;
2. deux comptes d'agriculteurs, le second avec une zone proche, et un technicien ;
3. quelques photos de feuilles dans la galerie ;
4. un partage de connexion prêt, au cas où le Wi-Fi de l'école bloque les appareils entre eux ;
5. une **vidéo de secours** de la démonstration.

Scénario de trois minutes :

| Temps | Action | Phrase |
| --- | --- | --- |
| 0:00 | Scanner une feuille de tomate | « Notre modèle répond sur le serveur. » |
| 0:40 | Ouvrir la fiche | « Lue dans Redis, sinon dans MongoDB. » |
| 1:00 | Signaler le foyer | « PostgreSQL vérifie, MongoDB enregistre, Redis prévient le worker. » |
| 1:30 | Ouvrir le second compte | « Seuls les voisins à moins de 10 km sont alertés. » |
| 2:00 | Mode avion, nouvelle photo | « Le même modèle tourne dans le téléphone. » |
| 2:40 | Réseau rétabli | « La photo part seule, sans doublon. » |

## Démonstration des pannes

**Le plus simple :** double-cliquez sur `DEMO-NOSQL.bat`. Il lance les bases répliquées, l'application et un menu. Le choix 4 arrête MongoDB, le choix 5 arrête Redis. Le [guide NoSQL](../soutenance/nosql/GUIDE.md) explique tout le déroulé. Les comptes créés avec `LANCER.bat` n'y existent pas : le programme en prépare trois.

**À la main**, depuis `infra/`. Il faut environ 1 Go de mémoire libre.

```bash
docker compose --profile simple stop
docker compose --profile replication up -d --build
python demos/pannes.py etat       # qui est le principal ?
python demos/pannes.py mongo      # arrête le primaire et chronomètre
python demos/pannes.py redis
python demos/pannes.py postgres
```

Pour revenir :

```bash
docker compose --profile replication stop
docker compose --profile simple up -d
```

Entraînez-vous avant : les durées changent un peu à chaque essai et d'un PC à l'autre.

## H. En cas de problème

| Problème | Solution |
| --- | --- |
| `Cannot connect to the Docker daemon` | Lancez Docker Desktop |
| `failed to connect to the docker API` (Windows) | Docker Desktop n'est pas démarré : ouvrez-le et attendez *Engine running* |
| `port is already allocated` | Un autre programme, ou l'autre profil, utilise le port 8000 |
| `python` introuvable | Essayez `py` sous Windows, `python3` sous Linux |
| `infra/.env existe déjà` | Normal : le script ne remplace jamais vos mots de passe |
| La page `/api/health` marche sur le PC, pas sur le téléphone | Même Wi-Fi ? Autorisez le port 8000 dans le pare-feu Windows |
| Erreur 400 depuis le téléphone | L'adresse du PC a changé : ajoutez-la à `DJANGO_ALLOWED_HOSTS` dans `infra/.env`, puis relancez |
| « Résultat simulé » | `ml/modele/modele.onnx` manque sur le serveur |
| Carte grise | La carte demande Internet |
| Gemini ne répond pas | Quota atteint ou service saturé : réessayez plus tard |
| Un conteneur redémarre sans cesse | `docker compose logs nom-du-conteneur` |
| Mot de passe de base refusé | `.env` a été recréé après la première création des bases. Remettez l'ancien fichier, ou effacez tout avec `down -v` |

## I. Lancer les tests

```bash
cd infra
docker compose --profile simple --profile tests run --rm tests     # serveur
cd ../mobile
npm test                                                           # application
```

## J. Mettre en ligne

Il faut un serveur Linux et un nom de domaine. Les étapes sont dans [docs/mise-en-ligne.md](../docs/mise-en-ligne.md). Ce n'est pas nécessaire pour la soutenance.
