# Mettre AgriVision en ligne

Ce guide installe le serveur sur Internet, en HTTPS. Le téléphone peut alors l'utiliser partout, sans
être sur le même Wi-Fi que le PC.

## Il faut

- un serveur Linux avec Docker, 2 Go de mémoire ou plus, et une adresse IP publique ;
- un nom de domaine dont l'enregistrement DNS `A` pointe vers cette adresse ;
- les ports 80 et 443 ouverts.

Un domaine et un petit serveur sont souvent payants. Pour la soutenance, le PC et l'APK sur le même
Wi-Fi suffisent.

## Installer

```bash
git clone https://github.com/ribahi-dev/PROJET-DEV-MOBILE-V1.git
cd PROJET-DEV-MOBILE-V1
python3 infra/generer_env.py
echo "DOMAINE=api.votre-domaine.ma" >> infra/.env
# Facultatif : coller la clé Gemini après GEMINI_CLE= dans infra/.env
cd infra
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile simple up -d --build
```

Test : `https://api.votre-domaine.ma/api/health` répond `{"etat":"ok"}`.

Créez ensuite l'administrateur :

```bash
docker compose exec api python manage.py creer_compte vous@exemple.ma "Votre nom" administrateur
```

## Relier le téléphone

Sur l'écran de connexion, touchez *Serveur*, tapez `api.votre-domaine.ma`, puis *Enregistrer*. Un
message confirme que le serveur répond.

Pour que l'APK connaisse déjà cette adresse : dans GitHub, *Settings > Secrets and variables > Actions
> Variables*, créez `API_URL` avec `https://api.votre-domaine.ma/api`, puis publiez une version.

## Ce que cette configuration change

| Élément | Développement | En ligne |
| --- | --- | --- |
| Entrée | API sur le port 8000, en HTTP | Caddy, en HTTPS, certificat automatique |
| API | Visible du Wi-Fi | Visible du serveur seulement |
| Bases | Visibles du PC seulement | Visibles du serveur seulement |
| Envois | 5 Mo par photo | 6 Mo au plus par demande, refusés avant l'API |

## Sauvegarder et restaurer

```bash
bash infra/sauvegarder.sh                                  # crée sauvegardes/<date>/
bash infra/restaurer.sh sauvegardes/2027-01-15_10h00       # remplace les données actuelles
```

Pour une sauvegarde chaque nuit, ajoutez avec `crontab -e` :

```text
0 3 * * * cd /chemin/PROJET-DEV-MOBILE-V1 && bash infra/sauvegarder.sh
```

Copiez régulièrement ce dossier sur une autre machine : une sauvegarde gardée sur le même serveur
disparaît avec lui. Redis n'est pas sauvegardé, car le worker le reconstruit à partir des deux
autres bases.

## Mettre à jour

```bash
bash infra/sauvegarder.sh && git pull
cd infra
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile simple up -d --build
```

## Publier une nouvelle version de l'APK

Dans GitHub : *Releases > Draft a new release*, créez une étiquette comme `v1.0.1`, puis *Publish
release*. En ligne de commande : `git tag v1.0.1 && git push origin v1.0.1`.

GitHub fabrique l'APK, joue les parcours sur un émulateur, puis ajoute le fichier à
cette version, environ 25 minutes plus tard.
Augmentez aussi `version` et `versionCode` dans `mobile/app.json`.

L'APK est signé avec la clé de démonstration d'Android. Elle suffit pour l'installer à la main. Le
Play Store demande une vraie clé privée, que le groupe doit créer et garder.

## Ce qui a été vérifié

HTTPS, redirection de HTTP, refus des gros envois, sauvegarde et restauration ont été essayés sur une
machine de test avec un certificat local. Aucun essai n'a encore été fait avec un vrai domaine.
