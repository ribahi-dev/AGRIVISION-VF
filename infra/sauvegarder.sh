#!/usr/bin/env bash
# Copie PostgreSQL, MongoDB et les photos dans un dossier daté. Redis se reconstruit seul.
# Usage : bash infra/sauvegarder.sh [dossier]   (profil simple démarré)
set -euo pipefail
cible=$(realpath -m "${1:-sauvegardes}")/$(date +%Y-%m-%d_%Hh%M)
cd "$(dirname "$0")"
umask 077 # les sauvegardes contiennent des données personnelles
mkdir -p "$cible"
dans() { docker compose --profile simple exec -T "$@"; }

dans postgres pg_dump -U postgres -Fc agrivision > "$cible/postgres.dump"
# Le mot de passe est lu dans le conteneur : il n'apparaît pas dans la liste des programmes du serveur.
dans mongo sh -c 'printf "password: %s\n" "$MONGO_INITDB_ROOT_PASSWORD" > /tmp/m.yml
  mongodump --quiet --config /tmp/m.yml -u admin --authenticationDatabase admin -d agrivision --archive --gzip
  rm /tmp/m.yml' > "$cible/mongo.archive.gz"
dans api tar -C /app -cz media > "$cible/photos.tar.gz"
ls -lh "$cible"
