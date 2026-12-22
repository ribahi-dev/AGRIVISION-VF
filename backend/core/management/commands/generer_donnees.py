import random
import uuid
from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from core.bases import mongo
from core.models import Culture, Diagnostic, Maladie, ModeleIA, Utilisateur

# Zones agricoles autour desquelles les données fictives sont réparties (latitude, longitude).
ZONES = [(33.26, -7.58), (30.42, -9.35), (34.26, -6.58), (33.89, -5.55), (32.33, -6.35)]


class Command(BaseCommand):
    help = "Ajoute des données FICTIVES pour mesurer les performances."

    def add_arguments(self, parser):
        parser.add_argument("--diagnostics", type=int, default=10_000)
        parser.add_argument("--signalements", type=int, default=5_000)

    def handle(self, diagnostics, signalements, **options):
        hasard = random.Random(2027)  # graine fixe : mesures reproductibles
        maintenant = timezone.now()
        maladies = list(Maladie.objects.values_list("id", flat=True))
        cultures = list(Culture.objects.values_list("id", flat=True))
        modeles = [
            ModeleIA.objects.get_or_create(version=f"fictif-{n}")[0].id for n in (1, 2)
        ]
        # « ! » : mot de passe inutilisable, personne ne peut se connecter à ces comptes.
        Utilisateur.objects.bulk_create(
            [Utilisateur(nom=f"Fictif {i}", email=f"fictif{i}@exemple.invalid", password="!")
             for i in range(200)],
            ignore_conflicts=True,
        )
        auteurs = list(Utilisateur.objects.filter(
            email__endswith="@exemple.invalid").values_list("id", flat=True))

        def position():
            latitude, longitude = hasard.choice(ZONES)
            return latitude + hasard.gauss(0, 0.2), longitude + hasard.gauss(0, 0.2)

        lignes = []
        for _ in range(diagnostics):
            resultat = hasard.choices(["malade", "saine", "incertain"], [6, 3, 1])[0]
            latitude, longitude = position()
            lignes.append(Diagnostic(
                utilisateur_id=hasard.choice(auteurs), resultat=resultat,
                maladie_id=hasard.choice(maladies) if resultat == "malade" else None,
                culture_id=hasard.choice(cultures) if resultat == "saine" else None,
                modele_id=hasard.choice(modeles), chemin_image="fictif",
                confiance=hasard.uniform(0.3, 0.6 if resultat == "incertain" else 0.99),
                latitude=latitude, longitude=longitude,
                date=maintenant - timedelta(days=hasard.uniform(0, 365)),
            ))
        Diagnostic.objects.bulk_create(lignes, batch_size=1000)

        documents = []
        for _ in range(signalements):
            latitude, longitude = position()
            documents.append({
                "uuid": str(uuid.uuid4()), "utilisateur_id": hasard.choice(auteurs),
                "maladie_id": hasard.choice(maladies),
                "position": {"type": "Point", "coordinates": [longitude, latitude]},
                "commentaire": "Donnée fictive",
                "statut": hasard.choices(["en_attente", "confirme", "rejete"], [5, 4, 1])[0],
                "alertes_creees": True,  # aucune alerte n'est envoyée pour ces foyers
                "date": maintenant - timedelta(days=hasard.uniform(0, 120)),
            })
        mongo().signalements.insert_many(documents)
        self.stdout.write(f"{diagnostics} diagnostics et {signalements} signalements ajoutés.")
