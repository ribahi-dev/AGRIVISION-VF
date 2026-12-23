"""Tables PostgreSQL (section 10.2 du cahier des charges)."""
import uuid

from django.contrib.auth.base_user import AbstractBaseUser, BaseUserManager
from django.db import models
from django.db.models import Q


class GestionnaireUtilisateur(BaseUserManager):
    def create_user(self, email, password, **champs):
        # L'email est normalisé en minuscules : « A@x.ma » et « a@x.ma » sont le même compte.
        utilisateur = self.model(email=email.strip().lower(), **champs)
        utilisateur.set_password(password)  # hache le mot de passe
        utilisateur.save(using=self._db)
        return utilisateur

    def get_by_natural_key(self, email):
        return self.get(email=email.strip().lower())


class Utilisateur(AbstractBaseUser):
    class Role(models.TextChoices):
        AGRICULTEUR = "agriculteur"
        TECHNICIEN = "technicien"
        ADMINISTRATEUR = "administrateur"

    nom = models.CharField(max_length=100)
    email = models.EmailField(unique=True)
    password = models.CharField(max_length=128, db_column="mot_de_passe_hash")
    role = models.CharField(max_length=20, choices=Role, default=Role.AGRICULTEUR)
    # Centre de la zone d'alerte, choisi par l'utilisateur.
    latitude = models.FloatField(null=True, blank=True)
    longitude = models.FloatField(null=True, blank=True)
    consentement_localisation = models.BooleanField(default=False)
    date_inscription = models.DateTimeField(auto_now_add=True)
    last_login = None  # champ de Django dont nous n'avons pas besoin

    objects = GestionnaireUtilisateur()
    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["nom"]

    class Meta:
        db_table = "utilisateur"
        constraints = [
            models.CheckConstraint(
                name="utilisateur_role_valide",
                condition=Q(role__in=["agriculteur", "technicien", "administrateur"]),
            ),
            models.CheckConstraint(
                name="utilisateur_zone_valide",
                condition=Q(latitude=None, longitude=None)
                | Q(latitude__range=(-85, 85), longitude__range=(-180, 180)),
            ),
        ]


class Culture(models.Model):
    nom = models.CharField(max_length=50, unique=True)
    code_classe_saine = models.CharField(max_length=80, unique=True)

    class Meta:
        db_table = "culture"


class Maladie(models.Model):
    culture = models.ForeignKey(Culture, on_delete=models.PROTECT, related_name="maladies")
    nom = models.CharField(max_length=100)
    code_classe = models.CharField(max_length=80, unique=True)

    class Meta:
        db_table = "maladie"


class ModeleIA(models.Model):
    version = models.CharField(max_length=50, unique=True)
    precision_test = models.FloatField(null=True)
    date = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "modele_ia"


class Diagnostic(models.Model):
    class Resultat(models.TextChoices):
        MALADE = "malade"
        SAINE = "saine"
        INCERTAIN = "incertain"

    # L'identifiant est créé par le téléphone : un renvoi après coupure ne crée pas de doublon.
    id = models.UUIDField(primary_key=True, default=uuid.uuid4)
    utilisateur = models.ForeignKey(
        Utilisateur, on_delete=models.CASCADE, related_name="diagnostics"
    )
    resultat = models.CharField(max_length=10, choices=Resultat)
    maladie = models.ForeignKey(Maladie, on_delete=models.PROTECT, null=True)
    culture = models.ForeignKey(Culture, on_delete=models.PROTECT, null=True)
    modele = models.ForeignKey(ModeleIA, on_delete=models.PROTECT)
    chemin_image = models.CharField(max_length=200)
    confiance = models.FloatField()
    # Autres maladies à comparer (numéro et nom), de la plus probable à la moins probable.
    possibles = models.JSONField(default=list)
    latitude = models.FloatField(null=True)
    longitude = models.FloatField(null=True)
    date = models.DateTimeField()

    class Meta:
        db_table = "diagnostic"
        ordering = ["-date"]
        indexes = [
            models.Index(fields=["utilisateur", "-date"], name="diagnostic_historique"),
            models.Index(fields=["maladie", "date"], name="diagnostic_par_maladie"),
        ]
        constraints = [
            # Le résultat et les clés étrangères ne peuvent pas se contredire.
            models.CheckConstraint(
                name="diagnostic_resultat_coherent",
                condition=Q(resultat="malade", maladie__isnull=False, culture__isnull=True)
                | Q(resultat="saine", maladie__isnull=True, culture__isnull=False)
                | Q(resultat="incertain", maladie__isnull=True, culture__isnull=True),
            ),
            models.CheckConstraint(
                name="diagnostic_confiance_valide", condition=Q(confiance__range=(0, 1))
            ),
        ]


class Outbox(models.Model):
    """Boîte d'envoi : travaux à faire dans MongoDB ou Redis après une écriture PostgreSQL.

    La ligne est écrite dans la même transaction que la donnée. Si une base est en panne,
    le travail n'est pas perdu : le worker le reprend plus tard.
    """

    class Type(models.TextChoices):
        JOURNAL_INFERENCE = "journal_inference"
        ZONE_ALERTE = "zone_alerte"
        COMPTE_SUPPRIME = "compte_supprime"

    class Statut(models.TextChoices):
        EN_ATTENTE = "en_attente"
        TRAITE = "traite"
        ECHEC = "echec"

    type = models.CharField(max_length=30, choices=Type)
    charge_utile = models.JSONField(default=dict)
    statut = models.CharField(max_length=15, choices=Statut, default=Statut.EN_ATTENTE)
    tentatives = models.PositiveIntegerField(default=0)
    date = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "outbox"
        indexes = [
            models.Index(
                fields=["id"], name="outbox_en_attente", condition=Q(statut="en_attente")
            )
        ]
