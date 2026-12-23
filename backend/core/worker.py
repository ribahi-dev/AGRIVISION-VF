"""Processus de fond : outbox, alertes, rattrapage et nettoyage (sections 9 et 10.5).

Toutes les opérations sont idempotentes : les exécuter deux fois donne le même résultat
qu'une seule. C'est ce qui permet de les rejouer sans risque après une panne.
"""
import json
import logging
import time
from datetime import datetime

from django.conf import settings
from django.db import close_old_connections, transaction
from django.utils import timezone
from pymongo import UpdateOne
from redis.exceptions import NoPermissionError, ResponseError

from .bases import CANAL_FOYERS, DATES_FOYERS, GEO_FOYERS, GEO_UTILISATEURS, cache, mongo
from .erreurs import PANNE_BASE
from .foyers import limite_activite
from .models import Outbox, Utilisateur

journal = logging.getLogger("core.worker")

INTERVALLE_OUTBOX = 2
INTERVALLE_RATTRAPAGE = 60
INTERVALLE_NETTOYAGE = 24 * 3600
TENTATIVES_MAX = 10


# ── Alertes ──────────────────────────────────────────────────────────────────
def indexer_foyer(s):
    longitude, latitude = s["position"]["coordinates"]
    lot = cache().pipeline(transaction=True)
    lot.geoadd(GEO_FOYERS, (longitude, latitude, s["uuid"]))
    lot.zadd(DATES_FOYERS, {s["uuid"]: s["date"].timestamp()})
    lot.execute()


def retirer_foyers(uuids):
    if uuids:
        lot = cache().pipeline(transaction=True)
        lot.zrem(GEO_FOYERS, *uuids)  # une clé GEO est un sorted set
        lot.zrem(DATES_FOYERS, *uuids)
        lot.execute()


def creer_alertes(s):
    longitude, latitude = s["position"]["coordinates"]
    proches = cache().geosearch(
        GEO_UTILISATEURS, longitude=longitude, latitude=latitude,
        radius=settings.RAYON_ALERTE_KM, unit="km", withdist=True,
    )
    maintenant = timezone.now()
    ecritures = [
        # upsert + $setOnInsert : si l'alerte existe déjà, elle n'est pas modifiée.
        UpdateOne(
            {"utilisateur_id": int(membre), "signalement_uuid": s["uuid"]},
            {"$setOnInsert": {"distance": km * 1000.0, "lue": False, "date": maintenant}},
            upsert=True,
        )
        for membre, km in proches
        if int(membre) != s.get("utilisateur_id")
    ]
    if ecritures:
        mongo().alertes.bulk_write(ecritures, ordered=False)
    return len(ecritures)


def traiter_signalement(s):
    """Indexe le foyer, crée les alertes, puis marque le signalement comme traité."""
    if s["statut"] == "rejete" or s["date"] < limite_activite():
        retirer_foyers([s["uuid"]])
        return
    indexer_foyer(s)
    if not s["alertes_creees"]:
        nombre = creer_alertes(s)
        # En dernier : si le worker s'arrête avant, le rattrapage recommencera.
        mongo().signalements.update_one({"uuid": s["uuid"]}, {"$set": {"alertes_creees": True}})
        journal.info("Foyer %s : %d alerte(s).", s["uuid"], nombre)


def traiter_message(message):
    try:
        uuid = str(json.loads(message)["uuid"])
    except (ValueError, KeyError, TypeError):
        journal.warning("Message ignoré : %r", message)
        return
    # Le message dit seulement « regarde ce foyer » : l'état réel est lu dans MongoDB.
    if s := mongo().signalements.find_one({"uuid": uuid}):
        traiter_signalement(s)


def rattraper():
    """Reprend ce qui a été manqué pendant un arrêt du worker ou de Redis."""
    signalements = mongo().signalements
    actif = {"$gte": limite_activite()}
    for s in signalements.find(
        {"alertes_creees": False, "statut": {"$ne": "rejete"}, "date": actif}
    ):
        traiter_signalement(s)
    rejetes = signalements.find({"statut": "rejete", "date": actif}, {"uuid": 1})
    retirer_foyers([s["uuid"] for s in rejetes])


# ── Reconstruction de Redis ──────────────────────────────────────────────────
def _remplacer(cle, ajouter):
    """Remplit une clé provisoire puis la renomme : la carte n'est jamais vide."""
    provisoire = f"geo:provisoire:{cle}"
    cache().delete(provisoire)
    lot = cache().pipeline(transaction=False)
    if ajouter(lot, provisoire):
        lot.execute()
        cache().rename(provisoire, cle)
    else:
        cache().delete(cle)


def reconstruire_redis():
    foyers = list(mongo().signalements.find(
        {"statut": {"$ne": "rejete"}, "date": {"$gte": limite_activite()}},
        {"uuid": 1, "position": 1, "date": 1},
    ))

    def positions(lot, cle):
        for f in foyers:
            lot.geoadd(cle, (*f["position"]["coordinates"], f["uuid"]))
        return len(foyers)

    def dates(lot, cle):
        for f in foyers:
            lot.zadd(cle, {f["uuid"]: f["date"].timestamp()})
        return len(foyers)

    def utilisateurs(lot, cle):
        zones = list(zones_alerte().values_list("longitude", "latitude", "id"))
        for zone in zones:
            lot.geoadd(cle, zone)
        return len(zones)

    _remplacer(GEO_FOYERS, positions)
    _remplacer(DATES_FOYERS, dates)
    _remplacer(GEO_UTILISATEURS, utilisateurs)
    journal.info("Redis reconstruit : %d foyer(s) actif(s).", len(foyers))


def nettoyer():
    """Chaque jour : retire les foyers trop anciens, puis réaligne Redis sur les références."""
    anciens = cache().zrangebyscore(DATES_FOYERS, "-inf", limite_activite().timestamp())
    retirer_foyers(anciens)
    reconstruire_redis()


# ── Outbox ───────────────────────────────────────────────────────────────────
def zones_alerte():
    return Utilisateur.objects.filter(
        role=Utilisateur.Role.AGRICULTEUR, consentement_localisation=True, latitude__isnull=False
    )


def journaliser_inference(charge):
    document = charge | {"date": datetime.fromisoformat(charge["date"])}
    mongo().journaux_inference.update_one(
        {"diagnostic_id": charge["diagnostic_id"]}, {"$setOnInsert": document}, upsert=True
    )


def mettre_a_jour_zone(charge):
    # On relit PostgreSQL : même si deux changements se suivent, le dernier état gagne.
    identifiant = charge["utilisateur_id"]
    zone = zones_alerte().filter(id=identifiant).values_list("longitude", "latitude").first()
    if zone:
        cache().geoadd(GEO_UTILISATEURS, (*zone, identifiant))
    else:
        cache().zrem(GEO_UTILISATEURS, identifiant)


def effacer_compte(charge):
    identifiant = charge["utilisateur_id"]
    cache().zrem(GEO_UTILISATEURS, identifiant)
    mongo().alertes.delete_many({"utilisateur_id": identifiant})
    mongo().journaux_inference.delete_many({"diagnostic_id": {"$in": charge["diagnostics"]}})
    mongo().diagnostics_complets.delete_many({"utilisateur_id": identifiant})
    # Les signalements restent utiles aux voisins : on efface seulement leur auteur.
    mongo().signalements.update_many(
        {"utilisateur_id": identifiant}, {"$set": {"utilisateur_id": None, "commentaire": ""}}
    )
    for chemin in charge["images"]:
        (settings.MEDIA_ROOT / chemin).unlink(missing_ok=True)


TRAITEMENTS = {
    Outbox.Type.JOURNAL_INFERENCE: journaliser_inference,
    Outbox.Type.ZONE_ALERTE: mettre_a_jour_zone,
    Outbox.Type.COMPTE_SUPPRIME: effacer_compte,
}


def traiter_outbox():
    """Exécute les travaux en attente, un par un, dans l'ordre d'arrivée."""
    total = 0
    while True:
        with transaction.atomic():
            # La ligne est verrouillée ; skip_locked laisse passer un second worker éventuel.
            travail = (
                Outbox.objects.select_for_update(skip_locked=True)
                .filter(statut=Outbox.Statut.EN_ATTENTE).order_by("id").first()
            )
            if travail is None:
                return total
            try:
                TRAITEMENTS[travail.type](travail.charge_utile)
            except (NoPermissionError, *PANNE_BASE):
                raise  # panne ou réglage à corriger : le travail reste en attente
            except Exception:
                journal.exception("Échec du travail %s", travail.id)
                travail.tentatives += 1
                if travail.tentatives >= TENTATIVES_MAX:
                    travail.statut = Outbox.Statut.ECHEC
            else:
                travail.statut = Outbox.Statut.TRAITE
                travail.charge_utile = {}  # ne garde pas de données personnelles
            travail.save(update_fields=["statut", "tentatives", "charge_utile"])
        total += 1


# ── Boucle principale ────────────────────────────────────────────────────────
def boucle():
    dernier = {"outbox": 0.0, "rattrapage": 0.0, "nettoyage": -float(INTERVALLE_NETTOYAGE)}
    abonnement = None

    def echeance(nom, intervalle):
        if time.monotonic() - dernier[nom] < intervalle:
            return False
        dernier[nom] = time.monotonic()
        return True

    journal.info("Worker démarré.")
    while True:
        try:
            close_old_connections()
            if abonnement is None:
                abonnement = cache().pubsub(ignore_subscribe_messages=True)
                abonnement.subscribe(CANAL_FOYERS)
                # Après chaque reconnexion, Redis peut avoir perdu des données récentes.
                dernier["nettoyage"] = dernier["rattrapage"] = -float(INTERVALLE_NETTOYAGE)
            if echeance("nettoyage", INTERVALLE_NETTOYAGE):
                nettoyer()
            if echeance("rattrapage", INTERVALLE_RATTRAPAGE):
                rattraper()
            if echeance("outbox", INTERVALLE_OUTBOX):
                traiter_outbox()
            if message := abonnement.get_message(timeout=1):
                traiter_message(message["data"])
        except (*PANNE_BASE, ResponseError) as e:
            # ResponseError : par exemple, écriture sur un ancien maître devenu réplica.
            journal.warning("Base indisponible, nouvel essai dans 2 s : %s", e)
            if abonnement is not None:
                abonnement.close()
                abonnement = None
            time.sleep(2)
