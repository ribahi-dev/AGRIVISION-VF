#!/bin/bash
# Démarrage du réplica : au premier lancement, copie complète du primaire.
set -e
if [ ! -s "$PGDATA/PG_VERSION" ]; then
  mkdir -p "$PGDATA" && chown postgres:postgres "$PGDATA" && chmod 700 "$PGDATA"
  # -R écrit la configuration « standby » : la base suit alors le primaire en continu.
  PGPASSWORD="$PG_REPL_PASSWORD" gosu postgres pg_basebackup \
    -h "$PG_SOURCE" -U agri_repl -D "$PGDATA" -R -X stream
fi
exec docker-entrypoint.sh postgres "$@"
