# AgriVision Maroc

Application mobile qui donne un premier avis sur la maladie d'une plante à partir d'une photo,
et qui prévient les agriculteurs voisins quand un foyer apparaît. Après le résultat, elle propose un plan
d'action, rappelle le contrôle de la plante et annonce les jours favorables au mildiou.

**Installer l'application :** télécharger `AgriVision-Maroc.apk` dans
[Releases](https://github.com/ribahi-dev/AGRIVISION-VF/releases), puis suivre le
[guide d'utilisation](docs/guide-utilisateur.md).

Projet EMSI 4IIR 2026-2027, commun aux modules **Développement mobile** et **NoSQL & Big Data**.

> Le résultat est une aide, pas un diagnostic officiel. En cas de doute, consulter un technicien agricole.

![Accueil, résultat, avis sans réseau, carte, historique et accueil en arabe](docs/images/apercu.jpg)

## Architecture

```text
Téléphone (React Native) ──HTTP──> API Django ──> PostgreSQL : comptes, diagnostics
                                       │     ├──> MongoDB    : fiches, signalements, alertes
                                       │     └──> Redis      : cache, carte, jetons révoqués
                                       ├── modèle ONNX (aussi dans le téléphone, pour le mode sans réseau)
                                       ├── Gemini (facultatif) : diagnostic complet de toute plante
                                       └── Open-Meteo : prévisions, pour le risque de mildiou
                       Worker Django ──> les trois bases : alertes, nettoyage
```

| Dossier | Contenu |
| --- | --- |
| `mobile/` | Application React Native (Expo, JavaScript) |
| `backend/` | API et worker (Django REST Framework) |
| `infra/` | Docker Compose, comptes des bases, réplication, démonstrations |
| `ml/` | Entraînement du modèle et export ONNX |
| `photos-de-test/` | 54 photos pour essayer l'application, avec la réponse attendue |
| `docs/` | Documentation |

## Essayer sans rien configurer (Windows)

1. Sur GitHub, touchez **Code > Download ZIP**. Faites un clic droit sur le fichier > **Propriétés**, cochez
   **Débloquer** en bas si la case existe, puis **OK**. Ensuite, clic droit > **Extraire tout**. Sans cela, le
   *Contrôle intelligent des applications* de Windows 11 peut bloquer les fichiers `.bat`.
2. Dans le dossier extrait, double-cliquez sur **`LANCER.bat`**. Si Windows affiche un écran bleu, touchez
   *Informations complémentaires* > *Exécuter quand même*.
3. Scannez le code QR qui s'ouvre, avec un iPhone ou un téléphone Android. L'application s'ouvre dans le
   navigateur, sans installation.

Le script installe Docker Desktop s'il manque (il demande votre accord, et parfois un redémarrage du PC),
crée les mots de passe, démarre les bases, le serveur et l'application, puis vérifie que tout répond.
La première fois dure 10 à 20 minutes. Il faut 15 Go libres et Internet. `ARRETER.bat` arrête tout, sans
effacer les données.

> Le lien du code QR passe par un tunnel HTTPS gratuit de Cloudflare. Toute personne qui a ce lien peut
> ouvrir l'application tant que le projet tourne. Il est prévu pour des essais, pas pour une mise en ligne.
> Pour rester sur votre Wi-Fi : `LANCER.bat -WifiSeulement`.

## Démarrer pour développer

Il faut Git, Docker Desktop, Python 3 et Node.js LTS.

### 1. Le serveur et les bases

```bash
git clone https://github.com/ribahi-dev/AGRIVISION-VF.git
cd AGRIVISION-VF
python infra/generer_env.py 192.168.1.20   # remplacer par l'adresse IP Wi-Fi du PC
cd infra
docker compose --profile simple up -d --build
```

Test : <http://localhost:8000/api/health> répond `{"etat":"ok"}`.

L'adresse IP s'obtient avec `ipconfig` sous Windows, ou `ip addr` sous Linux.

**Reconnaître toutes les plantes (facultatif).** Créez une clé gratuite sur
[Google AI Studio](https://aistudio.google.com/apikey), collez-la dans `infra/.env` après `GEMINI_CLE=`,
puis relancez la dernière commande. La clé est secrète : ne la mettez ni dans Git, ni dans l'application.

### 2. Créer un administrateur ou un technicien

L'inscription dans l'application crée toujours un agriculteur.

```bash
docker compose exec api python manage.py creer_compte chef@exemple.ma "Chef" administrateur
```

### 3. L'application mobile

Voir [mobile/README.md](mobile/README.md).

## Tester le serveur

Les tests utilisent les vraies bases du profil `simple`, dans des bases séparées.

```bash
cd infra
docker compose --profile simple up -d
docker compose --profile simple --profile tests run --rm tests
```

## Documentation

**Pour apprendre le projet depuis zéro : [COMPRENDRE-TOUT](COMPRENDRE-TOUT/00-LIRE-EN-PREMIER.md)**, avec
le cours, le code expliqué ligne par ligne et les questions du jury.

**Pour la soutenance : [ouvrir le dossier soutenance](soutenance/LIRE-MOI.md)**, avec [NoSQL & Big Data](soutenance/nosql/GUIDE.md) et
[Développement mobile](soutenance/mobile/GUIDE.md). Chaque dossier contient le guide, le rapport
et la présentation. `DEMO-NOSQL.bat` lance la démonstration des bases répliquées.

- [Comprendre le code du serveur](docs/comprendre-le-serveur.md)
- [Comprendre le code de l'application](docs/comprendre-l-application.md)
- [Comprendre et refaire le modèle d'IA](ml/README.md)
- [Guide d'utilisation](docs/guide-utilisateur.md)
- [Documentation technique](docs/documentation-technique.md) : bases, API, sécurité, réplication
- [Mise en ligne](docs/mise-en-ligne.md) : serveur en HTTPS, sauvegardes, publication de l'APK
- [Rapport de tests](docs/rapport-de-tests.md) : tests, pannes, performances
