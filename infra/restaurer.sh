#!/usr/bin/env bash
# Remet une sauvegarde. REMPLACE les données actuelles.
# Usage : bash infra/restaurer.sh sauvegardes/2027-01-15_10h00
set -euo pipefail
source=$(realpath "$1")
for f in postgres.dump mongo.archive.gz photos.tar.gz; do
  [ -s "$source/$f" ] || { echo "Fichier absent ou vide : $source/$f"; exit 1; }
done
read -r -p "Remplacer toutes les données actuelles ? Tapez oui : " reponse
[ "$reponse" = "oui" ] || exit 1
cd "$(dirname "$0")"
dans() { docker compose --profile simple exec -T "$@"; }

docker compose --profile simple stop worker # personne n'écrit pendant la restauration
dans postgres pg_restore -U postgres -d agrivision --clean --if-exists --single-transaction < "$source/postgres.dump"
dans mongo sh -c 'printf "password: %s\n" "$MONGO_INITDB_ROOT_PASSWORD" > /tmp/m.yml
  mongorestore --quiet --config /tmp/m.yml -u admin --authenticationDatabase admin --drop --archive --gzip
  rm /tmp/m.yml' < "$source/mongo.archive.gz"
dans api tar -C /app -xz < "$source/photos.tar.gz"
# Les positions des foyers dans Redis sont recalculées à partir de MongoDB.
docker compose --profile simple restart api worker
echo "Restauration terminée."
