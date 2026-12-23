#!/bin/sh
# Démarre un nœud Redis avec un compte par composant (ACL).
# REDIS_MASTER_IP : adresse du maître, pour un réplica seulement.
set -e
cat > /tmp/users.acl <<ACL
user default off
user admin on >$REDIS_ADMIN_PASSWORD ~* &* +@all
user agri_app on >$REDIS_APP_PASSWORD ~fiche:* ~meteo:* ~jwt:revoque:* ~login:* %R~geo:foyers &canal:foyers +@connection +get +set +del +exists +incrby +expire +ttl +geosearch +publish +multi +exec
user agri_worker on >$REDIS_WORKER_PASSWORD ~geo:* ~foyers:dates &canal:foyers +@connection +geoadd +geosearch +zadd +zrem +zrange +zrangebyscore +del +rename +multi +exec +subscribe +unsubscribe
user agri_repl on >$REDIS_REPL_PASSWORD +psync +replconf +ping
user agri_sentinel on >$REDIS_SENTINEL_PASSWORD &* +multi +exec +slaveof +ping +subscribe +publish +info +role +config|rewrite +client|setname +client|kill +script|kill
ACL
cat > /tmp/redis.conf <<CONF
aclfile /tmp/users.acl
appendonly yes
dir /data
masteruser agri_repl
masterauth $REDIS_REPL_PASSWORD
CONF
[ -n "$REDIS_MASTER_IP" ] && echo "replicaof $REDIS_MASTER_IP 6379" >> /tmp/redis.conf
exec redis-server /tmp/redis.conf
