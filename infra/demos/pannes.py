"""Démonstration des pannes sur le profil « replication ».

    python infra/demos/pannes.py etat        montre le rôle de chaque nœud
    python infra/demos/pannes.py mongo       arrête le primaire MongoDB
    python infra/demos/pannes.py redis       arrête le maître Redis
    python infra/demos/pannes.py postgres    arrête le primaire PostgreSQL et promeut le réplica

Chaque panne est mesurée à travers l'API, comme la verrait l'application.
"""
import json
import random
import struct
import subprocess
import sys
import time
import urllib.error
import urllib.request
import uuid
import zlib
from pathlib import Path

INFRA = Path(__file__).resolve().parent.parent
API = "http://localhost:8000/api"
NOEUDS_MONGO = ["mongo1", "mongo2", "mongo3"]
NOEUDS_REDIS = {"172.28.0.11": "redis1", "172.28.0.12": "redis2", "172.28.0.13": "redis3"}
NOEUDS_POSTGRES = ["pg-primary", "pg-replica"]
DELAI_MAX = 90


# ── Commandes Docker ─────────────────────────────────────────────────────────
def compose(*commande, verifier=True):
    sortie = subprocess.run(
        ["docker", "compose", "--profile", "replication", *commande],
        cwd=INFRA, capture_output=True, text=True, encoding="utf-8",
    )
    if verifier and sortie.returncode:
        sys.exit(sortie.stderr)
    return sortie.stdout.strip()


def actifs():
    return compose("ps", "--services", "--status", "running").splitlines()


def primaire_mongo():
    for noeud in NOEUDS_MONGO:
        if noeud in actifs():
            reponse = compose("exec", "-T", noeud, "mongosh", "--quiet", "--eval",
                              "print(db.hello().primary || '')", verifier=False)
            if reponse:
                return reponse.splitlines()[-1].split(":")[0]
    return None


def maitre_redis():
    adresse = compose(
        "exec", "-T", "sentinel1", "sh", "-c",
        "redis-cli -p 26379 --no-auth-warning --user agri_client"
        ' --pass "$REDIS_SENTINEL_CLIENT_PASSWORD" sentinel get-master-addr-by-name agrivision',
    ).splitlines()[0]
    return NOEUDS_REDIS[adresse]


def psql(noeud, requete):
    return compose("exec", "-T", noeud, "psql", "-U", "postgres", "-d", "agrivision", "-tAc",
                   requete, verifier=False)


def primaire_postgres():
    for noeud in NOEUDS_POSTGRES:
        if noeud in actifs() and psql(noeud, "SELECT pg_is_in_recovery()") == "f":
            return noeud
    return None


# ── Appels à l'API ───────────────────────────────────────────────────────────
def appeler(methode, route, corps=None, jeton=None, type_contenu="application/json"):
    donnees = json.dumps(corps).encode() if isinstance(corps, dict) else corps
    demande = urllib.request.Request(API + route, donnees, method=methode)
    demande.add_header("Content-Type", type_contenu)
    if jeton:
        demande.add_header("Authorization", f"Bearer {jeton}")
    try:
        with urllib.request.urlopen(demande, timeout=40) as reponse:
            return reponse.status, json.loads(reponse.read() or "null")
    except urllib.error.HTTPError as e:
        return e.code, None
    except OSError:
        return 0, None


def inscrire():
    return appeler("POST", "/auth/register", {
        "nom": "Démonstration", "email": f"demo-{uuid.uuid4().hex[:10]}@exemple.invalid",
        "mot_de_passe": uuid.uuid4().hex,
    })


def image_aleatoire():
    """Petite image PNG unie, écrite à la main pour ne dépendre d'aucune bibliothèque."""
    def bloc(nom, contenu):
        crc = struct.pack(">I", zlib.crc32(nom + contenu))
        return struct.pack(">I", len(contenu)) + nom + contenu + crc
    couleur = bytes(random.randrange(256) for _ in range(3))
    lignes = (b"\0" + couleur * 32) * 32
    entete = struct.pack(">IIBBBBB", 32, 32, 8, 2, 0, 0, 0)
    return (b"\x89PNG\r\n\x1a\n" + bloc(b"IHDR", entete)
            + bloc(b"IDAT", zlib.compress(lignes)) + bloc(b"IEND", b""))


def diagnostic_malade(jeton):
    limite = uuid.uuid4().hex
    for _ in range(300):
        corps = (f'--{limite}\r\nContent-Disposition: form-data; name="image"; filename="a.png"'
                 "\r\nContent-Type: image/png\r\n\r\n").encode()
        corps += image_aleatoire() + f"\r\n--{limite}--\r\n".encode()
        code, diagnostic = appeler("POST", "/scans", corps, jeton,
                                   f"multipart/form-data; boundary={limite}")
        if code == 201 and diagnostic["resultat"] == "malade":
            return diagnostic["id"]
    sys.exit("Aucun diagnostic « malade » obtenu avec des images de test.")


def attendre_succes(action, debut):
    """Répète une action jusqu'à sa réussite et affiche la durée depuis la panne."""
    echecs = 0
    while time.monotonic() - debut < DELAI_MAX:
        code, _ = action()
        if code in (200, 201):
            duree = time.monotonic() - debut
            print(f"→ L'API répond de nouveau après {duree:.1f} s ({echecs} échec(s) avant).")
            return duree
        echecs += 1
        time.sleep(0.5)
    sys.exit(f"Échec : pas de reprise en {DELAI_MAX} s.")


# ── Scénarios ────────────────────────────────────────────────────────────────
def etat():
    print("Conteneurs actifs :", ", ".join(actifs()))
    print("Primaire MongoDB   :", primaire_mongo())
    print("Maître Redis       :", maitre_redis())
    primaire = primaire_postgres()
    print("Primaire PostgreSQL :", primaire)
    if primaire:
        suivi = psql(primaire, "SELECT client_addr, state, sync_state FROM pg_stat_replication")
        print("Réplicas suivis    :", suivi or "aucun")


def panne_mongo():
    session = inscrire()[1]
    diagnostic = diagnostic_malade(session["access"])
    ancien = primaire_mongo()
    print(f"Primaire actuel : {ancien}. Arrêt brutal…")
    compose("kill", ancien)
    # Écriture dans MongoDB : un signalement.
    attendre_succes(lambda: appeler("POST", "/reports", {
        "diagnostic_id": diagnostic, "latitude": 33.26, "longitude": -7.58,
    }, session["access"]), time.monotonic())
    print("Nouveau primaire :", primaire_mongo())
    compose("start", ancien)
    print(f"{ancien} est redémarré : il rattrape son retard et rejoint le groupe.")


def panne_redis():
    session = inscrire()[1]
    ancien = maitre_redis()
    print(f"Maître actuel : {ancien}. Arrêt brutal…")
    compose("kill", ancien)
    # Le renouvellement du jeton exige Redis : il échoue pendant la bascule.
    attendre_succes(lambda: appeler("POST", "/auth/refresh", {"refresh": session["refresh"]}),
                    time.monotonic())
    print("Nouveau maître :", maitre_redis())
    compose("start", ancien)
    print(f"{ancien} est redémarré : Sentinel en fait un réplica.")


def panne_postgres():
    ancien = primaire_postgres()
    nouveau = next(n for n in NOEUDS_POSTGRES if n != ancien)
    if psql(ancien, "SELECT COUNT(*) FROM pg_stat_replication WHERE state = 'streaming'") != "1":
        sys.exit("Le réplica ne suit pas le primaire : démonstration annulée.")
    print(f"Primaire actuel : {ancien}. Arrêt…")
    compose("stop", ancien)
    debut = time.monotonic()
    print("Inscription pendant la panne : réponse", inscrire()[0], "(503 attendu)")
    print(f"Promotion manuelle de {nouveau}…")
    psql(nouveau, "SELECT pg_promote()")
    attendre_succes(inscrire, debut)
    # L'ancien primaire ne doit jamais redémarrer tel quel : il y aurait deux primaires.
    # On efface ses données et on le recrée comme réplica du nouveau.
    print(f"{ancien} est recréé comme réplica de {nouveau}…")
    compose("run", "--rm", "--no-deps", "-T", "--entrypoint", "bash", ancien, "-c",
            'rm -rf "$PGDATA"/* && PGPASSWORD="$PG_REPL_PASSWORD" gosu postgres pg_basebackup'
            f' -h {nouveau} -U agri_repl -D "$PGDATA" -R -X stream')
    compose("start", ancien)
    for _ in range(30):
        if "streaming" in psql(nouveau, "SELECT state FROM pg_stat_replication"):
            break
        time.sleep(1)
    etat()


if __name__ == "__main__":
    actions = {"etat": etat, "mongo": panne_mongo, "redis": panne_redis, "postgres": panne_postgres}
    if len(sys.argv) != 2 or sys.argv[1] not in actions:
        sys.exit(__doc__)
    actions[sys.argv[1]]()
