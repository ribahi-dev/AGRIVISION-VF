"""Les requêtes PostgreSQL et MongoDB à démontrer (section 12 du cahier des charges)."""
from django.db import connections

from .bases import mongo_lecture

# Jointure de trois tables : maladies les plus détectées, par mois.
MALADIES_PAR_MOIS = """
SELECT to_char(date_trunc('month', d.date), 'YYYY-MM') AS mois,
       c.nom AS culture, m.nom AS maladie, COUNT(*) AS total
FROM diagnostic d
JOIN maladie m ON m.id = d.maladie_id
JOIN culture c ON c.id = m.culture_id
WHERE d.date >= now() - interval '12 months'
GROUP BY 1, 2, 3
ORDER BY 1 DESC, 4 DESC
"""

# Fonction fenêtre : LAG lit la ligne du mois précédent pour la même version du modèle.
CONFIANCE_PAR_VERSION = """
WITH par_mois AS (
  SELECT mo.version, date_trunc('month', d.date) AS mois,
         AVG(d.confiance) AS confiance, COUNT(*) AS total
  FROM diagnostic d JOIN modele_ia mo ON mo.id = d.modele_id
  GROUP BY 1, 2
)
SELECT version, to_char(mois, 'YYYY-MM') AS mois, total,
       ROUND(confiance::numeric, 3)::float AS confiance,
       ROUND((confiance - LAG(confiance) OVER (
         PARTITION BY version ORDER BY mois
       ))::numeric, 3)::float AS evolution
FROM par_mois
ORDER BY version, mois
"""


def sql(requete, parametres=()):
    """Exécute une requête avec le compte en lecture seule."""
    with connections["lecture"].cursor() as curseur:
        curseur.execute(requete, parametres)
        colonnes = [c.name for c in curseur.description]
        return [dict(zip(colonnes, ligne, strict=True)) for ligne in curseur.fetchall()]


def foyers_par_maladie(longitude, latitude, rayon_km):
    """$geoNear puis $group : nombre de foyers par maladie autour d'un point."""
    return list(mongo_lecture().signalements.aggregate([
        {"$geoNear": {"near": {"type": "Point", "coordinates": [longitude, latitude]},
                      "distanceField": "distance", "maxDistance": rayon_km * 1000,
                      "query": {"statut": {"$ne": "rejete"}}}},
        {"$group": {"_id": "$maladie_id", "total": {"$sum": 1},
                    "plus_proche_m": {"$min": "$distance"}}},
        {"$sort": {"total": -1}},
    ]))


def foyers_par_semaine(depuis):
    """Agrégation par semaine : évolution du nombre de foyers."""
    return list(mongo_lecture().signalements.aggregate([
        {"$match": {"date": {"$gte": depuis}, "statut": {"$ne": "rejete"}}},
        {"$group": {"_id": {"$dateTrunc": {"date": "$date", "unit": "week",
                                           "startOfWeek": "monday"}},
                    "total": {"$sum": 1}}},
        {"$sort": {"_id": 1}},
        {"$project": {"_id": 0, "total": 1,
                      "semaine": {"$dateToString": {"date": "$_id", "format": "%Y-%m-%d"}}}},
    ]))
