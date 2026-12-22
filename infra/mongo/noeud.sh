#!/bin/bash
# Nœud d'un replica set. Les nœuds s'authentifient entre eux avec une clé commune.
# La clé est écrite ici, car MongoDB refuse un fichier lisible par tous (cas de Windows).
set -e
echo "$MONGO_REPLICA_KEY" > /tmp/cle && chmod 400 /tmp/cle && chown mongodb:mongodb /tmp/cle
exec docker-entrypoint.sh mongod --replSet rs0 --keyFile /tmp/cle --bind_ip_all --wiredTigerCacheSizeGB 0.25
