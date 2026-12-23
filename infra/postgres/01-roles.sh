#!/bin/bash
# Exécuté une seule fois, à la création de la base, par le compte administrateur.
# Crée un compte par composant. Les droits sur les tables sont donnés par la
# migration Django core/0002_droits, une fois les tables créées.
set -e
psql -v ON_ERROR_STOP=1 -U postgres -d "$POSTGRES_DB" \
  -v owner="$PG_OWNER_PASSWORD" -v app="$PG_APP_PASSWORD" -v worker="$PG_WORKER_PASSWORD" \
  -v lecture="$PG_READONLY_PASSWORD" -v repl="$PG_REPL_PASSWORD" <<'SQL'
CREATE ROLE agri_owner    LOGIN PASSWORD :'owner';
CREATE ROLE agri_app      LOGIN PASSWORD :'app';
CREATE ROLE agri_worker   LOGIN PASSWORD :'worker';
CREATE ROLE agri_readonly LOGIN PASSWORD :'lecture';
CREATE ROLE agri_repl     LOGIN REPLICATION PASSWORD :'repl';
-- Seul agri_owner peut créer des tables (DDL).
ALTER DATABASE agrivision OWNER TO agri_owner;
ALTER SCHEMA public OWNER TO agri_owner;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
REVOKE CONNECT ON DATABASE agrivision FROM PUBLIC;
GRANT CONNECT ON DATABASE agrivision TO agri_app, agri_worker, agri_readonly;
-- Protection supplémentaire : ce compte ouvre des transactions en lecture seule.
ALTER ROLE agri_readonly SET default_transaction_read_only = on;
SQL
# Autorise le réplica à se connecter pour copier la base.
echo "host replication agri_repl samenet scram-sha-256" >> "$PGDATA/pg_hba.conf"
