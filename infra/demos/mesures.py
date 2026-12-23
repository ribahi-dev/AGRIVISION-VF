"""Mesure les requêtes du cahier des charges avec et sans index, et le gain du cache.

À lancer sur le profil « simple », après generer_donnees (données fictives) :
    python infra/demos/mesures.py
Les index supprimés pendant la mesure sont recréés à la fin.
"""
import json
import subprocess
from pathlib import Path

INFRA = Path(__file__).resolve().parent.parent


def compose(*commande, entree=None):
    sortie = subprocess.run(
        ["docker", "compose", *commande], cwd=INFRA, input=entree,
        capture_output=True, text=True, encoding="utf-8",
    )
    if sortie.returncode:
        raise SystemExit(sortie.stderr)
    return sortie.stdout


def postgres():
    requetes = {
        "Historique d'un utilisateur": (
            "SELECT * FROM diagnostic WHERE utilisateur_id = (SELECT MIN(utilisateur_id) FROM"
            " diagnostic) ORDER BY date DESC LIMIT 50"
        ),
        "Jointure : maladies par mois": (
            "SELECT date_trunc('month', d.date), c.nom, m.nom, COUNT(*) FROM diagnostic d"
            " JOIN maladie m ON m.id = d.maladie_id JOIN culture c ON c.id = m.culture_id"
            " GROUP BY 1, 2, 3"
        ),
        "Fenêtre : confiance par version": (
            "SELECT modele_id, mois, moyenne - LAG(moyenne) OVER (PARTITION BY modele_id ORDER BY"
            " mois) FROM (SELECT modele_id, date_trunc('month', date) AS mois, AVG(confiance) AS"
            " moyenne FROM diagnostic GROUP BY 1, 2) t"
        ),
    }

    def temps(requete, preparation=""):
        # EXPLAIN ANALYZE exécute la requête et donne sa durée. ROLLBACK annule tout,
        # y compris la suppression des index. Dix essais : on garde la médiane.
        script = "BEGIN;" + preparation + f"EXPLAIN (ANALYZE, FORMAT JSON) {requete};" * 10
        texte = compose("exec", "-T", "postgres", "psql", "-U", "postgres", "-d", "agrivision",
                        "-qtA", "-v", "ON_ERROR_STOP=1", entree=script + "ROLLBACK;")
        decodeur, durees, position = json.JSONDecoder(), [], 0
        while (position := texte.find("[", position)) >= 0:
            plan, position = decodeur.raw_decode(texte, position)
            durees.append(plan[0]["Execution Time"])
        return sorted(durees)[len(durees) // 2]

    # Django crée aussi un index par clé étrangère : on les retire pour la comparaison.
    noms = compose("exec", "-T", "postgres", "psql", "-U", "postgres", "-d", "agrivision", "-tAc",
                   "SELECT indexname FROM pg_indexes WHERE tablename = 'diagnostic'"
                   " AND indexname NOT LIKE '%pkey'").split()
    sans_index = "".join(f'DROP INDEX "{nom}";' for nom in noms)
    return [(nom, temps(r), temps(r, sans_index)) for nom, r in requetes.items()]


SCRIPT_MONGO = """
const c = db.getSiblingDB("agrivision").signalements;
const centre = [-7.58, 33.26], rayon = 10;
const proches = { position: { $geoWithin: { $centerSphere: [centre, rayon / 6378.1] } } };
const semaine = { maladie_id: 1, date: { $gte: new Date(Date.now() - 28 * 864e5) } };
function mesurer(etapes, options) {
  const t = [];
  for (let i = 0; i < 20; i++) {
    const debut = performance.now();
    c.aggregate(etapes, options).toArray();
    t.push(performance.now() - debut);
  }
  return t.sort((a, b) => a - b)[10];
}
const parMaladie = { $group: { _id: "$maladie_id", total: { $sum: 1 } } };
const parSemaine = { $group: { _id: { $dateTrunc: { date: "$date", unit: "week" } }, total: { $sum: 1 } } };
const sans = { hint: { $natural: 1 } };  // force la lecture de toute la collection
print(JSON.stringify([
  ["Foyers par maladie à moins de 10 km", mesurer([{ $match: proches }, parMaladie]), mesurer([{ $match: proches }, parMaladie], sans)],
  ["Foyers d'une maladie par semaine", mesurer([{ $match: semaine }, parSemaine]), mesurer([{ $match: semaine }, parSemaine], sans)],
]));
"""

SCRIPT_CACHE = """
import statistics, time
from core.bases import cache
from core.fiches import cle_cache, lire_fiche
from core.models import Maladie
id = Maladie.objects.first().id
def duree():
    debut = time.perf_counter(); source = lire_fiche(id, "fr")[1]
    return source, (time.perf_counter() - debut) * 1000
mongodb, redis = [], []
lire_fiche(id, "fr")
for _ in range(200):
    cache().delete(cle_cache(id, "fr"))
    for source, temps in (duree(), duree()):
        (redis if source == "redis" else mongodb).append(temps)
print(statistics.median(mongodb), statistics.median(redis))
"""


def main():
    print("| Moteur | Requête | Avec index | Sans index |\n| --- | --- | --- | --- |")
    for nom, avec, sans in postgres():
        print(f"| PostgreSQL | {nom} | {avec:.2f} ms | {sans:.2f} ms |")
    sortie = compose("exec", "-T", "mongo", "sh", "-c",
                     'mongosh --quiet -u admin -p "$MONGO_INITDB_ROOT_PASSWORD" --eval "$0"',
                     SCRIPT_MONGO)
    for nom, avec, sans in json.loads(sortie.strip().splitlines()[-1]):
        print(f"| MongoDB | {nom} | {avec:.2f} ms | {sans:.2f} ms |")
    sortie = compose("exec", "-T", "api", "python", "manage.py", "shell", "-c", SCRIPT_CACHE)
    mongodb, redis = map(float, sortie.strip().splitlines()[-1].split())
    print(f"\nFiche maladie : {mongodb:.2f} ms sans cache (MongoDB, puis mise en cache),"
          f" {redis:.2f} ms depuis Redis.")


if __name__ == "__main__":
    main()
