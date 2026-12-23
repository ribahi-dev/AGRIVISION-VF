#!/bin/sh
# Sentinel surveille le maître. Si 2 Sentinels sur 3 le jugent en panne, ils élisent un réplica.
set -e
# Sentinel réécrit son fichier : on ne le crée qu'au premier démarrage pour garder sa mémoire.
if [ ! -f /data/sentinel.conf ]; then
cat > /data/sentinel.conf <<CONF
port 26379
dir /data
user default off
user pair on >$REDIS_SENTINEL_PASSWORD &* +@all
user agri_client on >$REDIS_SENTINEL_CLIENT_PASSWORD +@connection +sentinel|masters +sentinel|slaves +sentinel|replicas +sentinel|get-master-addr-by-name
sentinel sentinel-user pair
sentinel sentinel-pass $REDIS_SENTINEL_PASSWORD
sentinel monitor agrivision $REDIS_MASTER_IP 6379 2
sentinel auth-user agrivision agri_sentinel
sentinel auth-pass agrivision $REDIS_SENTINEL_PASSWORD
sentinel down-after-milliseconds agrivision 5000
sentinel failover-timeout agrivision 20000
CONF
fi
exec redis-sentinel /data/sentinel.conf
