"""Démonstration des bases répliquées. Lancée par DEMO-NOSQL.bat.

    demo_nosql comptes          prépare trois comptes de démonstration
    demo_nosql etat             montre le rôle de chaque nœud
    demo_nosql droits           essaie des opérations interdites avec les comptes de l'API
    demo_nosql trajet           suit le dernier foyer signalé dans les trois bases
    demo_nosql ecrire mongo     écrit sans arrêt à travers l'API et mesure une coupure
    demo_nosql ecrire redis     même chose avec une opération qui a besoin de Redis
    demo_nosql primaire mongo   donne le nom du nœud principal (aussi : redis, postgres)
"""
import json
import secrets
import socket
import time
import urllib.error
import urllib.request
import uuid

import psycopg
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import ProgrammingError, connections, transaction
from django.utils import timezone
from pymongo.errors import OperationFailure
from redis.exceptions import NoPermissionError
from rest_framework_simplejwt.tokens import RefreshToken

from core.bases import GEO_FOYERS, cache, mongo, mongo_lecture
from core.fiches import cle_cache
from core.models import Diagnostic, Maladie, ModeleIA, Outbox, Utilisateur

API = "http://localhost:8000/api"
NOEUDS_REDIS = ["redis1", "redis2", "redis3"]
CHAMP = (33.26, -7.58)  # près de Berrechid
COMPTES = [
    ("agriculteur@demo.ma", "Agriculteur démo", Utilisateur.Role.AGRICULTEUR, CHAMP),
    ("voisin@demo.ma", "Voisin démo", Utilisateur.Role.AGRICULTEUR, (33.29, -7.58)),
    ("technicien@demo.ma", "Technicien démo", Utilisateur.Role.TECHNICIEN, None),
]
SEUIL_COUPURE = 1.5  # en dessous, l'utilisateur ne remarque rien


# ── Rôle de chaque nœud ──────────────────────────────────────────────────────
def noeuds_mongo():
    """{nœud: rôle}, d'après la réponse « hello » de MongoDB."""
    reponse = mongo().client.admin.command("hello")
    return {
        hote.split(":")[0]: "PRIMAIRE" if hote == reponse.get("primary") else "secondaire"
        for hote in reponse.get("hosts", [])
    }


def noeuds_redis():
    # Sentinel donne une adresse IP ; Docker donne l'adresse de chaque nom.
    noms = {}
    for nom in NOEUDS_REDIS:
        try:
            noms[socket.gethostbyname(nom)] = nom
        except OSError:
            continue  # conteneur arrêté
    bassin = cache().connection_pool
    adresse, _ = bassin.sentinel_manager.discover_master(bassin.service_name)
    maitre = noms.get(adresse, adresse)
    return {nom: "MAÎTRE" if nom == maitre else "réplica" for nom in noms.values()}


def noeuds_postgres():
    base = settings.DATABASES["default"]
    roles = {}
    for hote in base["HOST"].split(","):
        try:
            with psycopg.connect(
                host=hote, dbname=base["NAME"], user=base["USER"],
                password=base["PASSWORD"], connect_timeout=3,
            ) as connexion:
                copie = connexion.execute("SELECT pg_is_in_recovery()").fetchone()[0]
            roles[hote] = "réplica (lecture seule)" if copie else "PRIMAIRE"
        except psycopg.OperationalError:
            roles[hote] = "arrêté"
    return roles


NOEUDS = {"postgres": noeuds_postgres, "mongo": noeuds_mongo, "redis": noeuds_redis}


def principal(base):
    return next((n for n, r in NOEUDS[base]().items() if r in ("PRIMAIRE", "MAÎTRE")), "")


# ── Appels à l'API, comme le téléphone ───────────────────────────────────────
def appeler(methode, route, corps, jeton=""):
    demande = urllib.request.Request(API + route, json.dumps(corps).encode(), method=methode)
    demande.add_header("Content-Type", "application/json")
    if jeton:
        demande.add_header("Authorization", f"Bearer {jeton}")
    try:
        with urllib.request.urlopen(demande, timeout=30) as reponse:
            return reponse.status
    except urllib.error.HTTPError as erreur:
        return erreur.code
    except OSError:
        return 0


def compte_demo(email):
    compte = Utilisateur.objects.filter(email=email).first()
    if compte is None:
        raise CommandError("Préparez d'abord les comptes de démonstration.")
    return compte


def ecriture_mongo():
    """Un technicien change l'état d'un foyer : une écriture validée par la majorité."""
    auteur = compte_demo("agriculteur@demo.ma")
    technicien = RefreshToken.for_user(compte_demo("technicien@demo.ma"))
    modele, _ = ModeleIA.objects.get_or_create(version="demonstration")
    diagnostic = Diagnostic.objects.create(
        utilisateur=auteur, resultat=Diagnostic.Resultat.MALADE,
        maladie=Maladie.objects.get(code_classe="Tomato___Late_blight"),
        modele=modele, chemin_image="demonstration", confiance=1, date=timezone.now(),
    )
    foyer = str(uuid.uuid4())
    mongo().signalements.insert_one({
        "uuid": foyer, "utilisateur_id": auteur.id, "maladie_id": diagnostic.maladie_id,
        "position": {"type": "Point", "coordinates": [CHAMP[1], CHAMP[0]]},
        "commentaire": "Essai de panne", "statut": "rejete", "alertes_creees": True,
        "date": timezone.now(),
    })
    diagnostic.delete()

    def ecrire(numero):
        # Le foyer finit « rejeté » : l'essai ne laisse rien sur la carte.
        statut = "rejete" if numero % 2 else "confirme"
        return appeler("PATCH", f"/reports/{foyer}", {"statut": statut},
                       str(technicien.access_token))

    return ecrire


def ecriture_redis():
    """Le renouvellement d'un jeton interroge toujours Redis : jeton révoqué ou non ?"""
    jeton = str(RefreshToken.for_user(compte_demo("agriculteur@demo.ma")))
    return lambda numero: appeler("POST", "/auth/refresh", {"refresh": jeton})


ECRITURES = {"mongo": ecriture_mongo, "redis": ecriture_redis}


class Command(BaseCommand):
    help = "Démonstration des trois bases répliquées."

    def add_arguments(self, parser):
        parser.add_argument(
            "action", choices=["comptes", "etat", "droits", "trajet", "ecrire", "primaire"]
        )
        parser.add_argument("base", nargs="?", choices=list(NOEUDS), default="mongo")
        parser.add_argument("--duree", type=int, default=60, help="durée maximale, en secondes")

    def handle(self, action, base, duree, **options):
        if action == "ecrire":
            self.ecrire(base, duree)
        elif action == "primaire":
            self.stdout.write(principal(base))
        else:
            getattr(self, action)()

    def ligne(self, texte=""):
        self.stdout.write(f"  {texte}")

    # ── Comptes ──────────────────────────────────────────────────────────────
    def comptes(self):
        """Un nouveau mot de passe à chaque fois : aucun n'est écrit dans le code."""
        mot_de_passe = secrets.token_hex(4)
        for email, nom, role, zone in COMPTES:
            with transaction.atomic():
                compte, _ = Utilisateur.objects.get_or_create(email=email, defaults={"nom": nom})
                compte.role = role
                compte.set_password(mot_de_passe)
                if zone:
                    compte.latitude, compte.longitude = zone
                    compte.consentement_localisation = True
                compte.save()
                if zone:
                    Outbox.objects.create(
                        type=Outbox.Type.ZONE_ALERTE, charge_utile={"utilisateur_id": compte.id}
                    )
            self.ligne(f"{role:<12} {email}")
        self.ligne(f"Mot de passe des trois comptes : {mot_de_passe}")

    # ── État des nœuds ───────────────────────────────────────────────────────
    def etat(self):
        for titre, base in (("PostgreSQL", "postgres"), ("MongoDB", "mongo"), ("Redis", "redis")):
            self.ligne(titre)
            for noeud, role in sorted(NOEUDS[base]().items()):
                self.ligne(f"   {noeud:<11} {role}")

    # ── Droits ───────────────────────────────────────────────────────────────
    def droits(self):
        """Chaque essai doit être refusé par la base elle-même, pas par notre code."""
        def sql(connexion, requete):
            with transaction.atomic(using=connexion), connections[connexion].cursor() as c:
                c.execute(requete)

        essais = [
            ("PostgreSQL", "agri_app", "CREATE TABLE pirate (id int)",
             lambda: sql("default", "CREATE TABLE pirate (id int)")),
            ("PostgreSQL", "agri_readonly", "SELECT email FROM utilisateur",
             lambda: sql("lecture", "SELECT email FROM utilisateur LIMIT 1")),
            ("MongoDB", "agri_app", "signalements.deleteMany({})",
             lambda: mongo().signalements.delete_many({"uuid": "absent"})),
            ("MongoDB", "agri_app", "journaux_inference.find()",
             lambda: mongo().journaux_inference.find_one()),
            ("MongoDB", "agri_readonly", "fiches_maladies.insertOne(…)",
             lambda: mongo_lecture().fiches_maladies.insert_one({"nom": "essai"})),
            ("Redis", "agri_app", "FLUSHALL", lambda: cache().flushall()),
            ("Redis", "agri_app", "GEOSEARCH geo:utilisateurs …",
             lambda: cache().geosearch("geo:utilisateurs", longitude=0, latitude=0,
                                       radius=1, unit="km")),
        ]
        acceptes = []
        for base, compte, commande, essai in essais:
            try:
                essai()
                acceptes.append(commande)
                verdict = "ACCEPTÉ !"
            except (ProgrammingError, OperationFailure, NoPermissionError):
                verdict = "refusé"
            self.ligne(f"{base:<11} {compte:<14} {commande:<32} {verdict}")
        if acceptes:
            raise CommandError("Droit en trop : " + ", ".join(acceptes))

    # ── Trajet d'un foyer ────────────────────────────────────────────────────
    def trajet(self):
        foyer = mongo().signalements.find_one(
            {"commentaire": {"$nin": ["Essai de panne", "Donnée fictive"]}}, sort=[("date", -1)]
        )
        if foyer is None:
            self.ligne("Aucun foyer signalé : signalez-en un depuis l'application.")
            return
        diagnostic = (
            Diagnostic.objects.select_related("maladie__culture")
            .filter(utilisateur_id=foyer["utilisateur_id"], maladie_id=foyer["maladie_id"])
            .order_by("-date").first()
        )
        self.ligne("1. PostgreSQL : le diagnostic, vérifié avant tout signalement")
        if diagnostic:
            self.ligne(f"   {diagnostic.id}")
            self.ligne(f"   {diagnostic.maladie.nom} ({diagnostic.maladie.culture.nom}), "
                       f"confiance {diagnostic.confiance:.2f}")
        attente = Outbox.objects.filter(statut=Outbox.Statut.EN_ATTENTE).count()
        self.ligne(f"   Boîte d'envoi : {attente} travail(aux) en attente")
        self.ligne("2. MongoDB : le foyer et ses alertes")
        longitude, latitude = foyer["position"]["coordinates"]
        self.ligne(f"   {foyer['uuid']} : {foyer['statut']}")
        self.ligne(f"   Point [{longitude:.4f}, {latitude:.4f}] (longitude d'abord)")
        self.ligne(f"   alertes_creees : {foyer['alertes_creees']}")
        for alerte in mongo().alertes.find({"signalement_uuid": foyer["uuid"]}):
            self.ligne(f"   alerte pour le compte {alerte['utilisateur_id']} "
                       f"à {alerte['distance'] / 1000:.1f} km, lue : {alerte['lue']}")
        self.ligne("3. Redis : les données rapides")
        proches = cache().geosearch(GEO_FOYERS, longitude=longitude, latitude=latitude,
                                    radius=settings.RAYON_ALERTE_KM, unit="km")
        self.ligne(f"   GEOSEARCH à {settings.RAYON_ALERTE_KM} km : {len(proches)} foyer(s), "
                   f"celui-ci {'présent' if foyer['uuid'] in proches else 'absent'}")
        cle = cle_cache(foyer["maladie_id"], "fr")
        reste = cache().ttl(cle)
        self.ligne(f"   {cle} : " + (f"en cache, encore {reste} s" if reste > 0 else
                                     "pas en cache (ouvrez la fiche dans l'application)"))

    # ── Écritures pendant une panne ──────────────────────────────────────────
    def ecrire(self, base, duree):
        if base not in ECRITURES:
            raise CommandError("Seulement pour mongo et redis.")
        ecrire = ECRITURES[base]()
        self.ligne(f"Principal : {principal(base)}. L'API est appelée deux fois par seconde.")
        debut = dernier = time.monotonic()
        reussies = erreurs = 0
        coupure = erreurs_coupure = 0
        fin = debut + duree
        numero = 0
        while time.monotonic() < fin or numero % 2:
            code = ecrire(numero)
            maintenant = time.monotonic()
            if code == 200:
                attente = maintenant - dernier
                if reussies and attente > SEUIL_COUPURE:
                    self.ligne(f"{timezone.localtime():%H:%M:%S}  de nouveau accepté après "
                               f"{attente:.1f} s, {erreurs} erreur(s)")
                    if attente > coupure:
                        coupure, erreurs_coupure = attente, erreurs
                    # On montre quelques secondes de fonctionnement normal, puis on s'arrête.
                    fin = min(fin, maintenant + 4)
                elif numero % 2 == 0:
                    self.ligne(f"{timezone.localtime():%H:%M:%S}  accepté")
                erreurs = 0
                reussies += 1
                numero += 1
                dernier = maintenant
            else:
                if erreurs == 0:
                    self.ligne(f"{timezone.localtime():%H:%M:%S}  refusé (réponse {code})")
                erreurs += 1
                if maintenant - dernier > 90:
                    raise CommandError("Pas de reprise en 90 s.")
            time.sleep(0.5)
        self.ligne()
        self.ligne(f"{reussies} opérations acceptées.")
        if coupure:
            self.ligne(f"Coupure vue par l'utilisateur : {coupure:.1f} s, "
                       f"{erreurs_coupure} appel(s) en erreur.")
        else:
            self.ligne("Aucune coupure.")
        self.ligne(f"Principal maintenant : {principal(base)}")
