from django.core.management.base import BaseCommand, CommandError
from PIL import Image

from core import ia
from core.bases import GEO_FOYERS, cache, mongo
from core.models import Utilisateur


def verifier_mongo():
    fiches = list(mongo().fiches_maladies.find({}, {"_id": 1}))
    return f"{len(fiches)} fiches de maladies"


def verifier_redis():
    cache().exists(GEO_FOYERS)  # lève une erreur si Redis ou le mot de passe ne va pas
    return "répond"


def verifier_ia():
    prediction = ia.predire(Image.new("RGB", (300, 300), "white"), [])
    return f"modèle {prediction.version}"


class Command(BaseCommand):
    help = "Vérifie que les trois bases et le modèle d'IA répondent."

    def handle(self, **options):
        verifications = {
            "PostgreSQL": lambda: f"{Utilisateur.objects.count()} compte(s)",
            "MongoDB": verifier_mongo,
            "Redis": verifier_redis,
            "Notre IA": verifier_ia,
        }
        pannes = []
        for nom, verification in verifications.items():
            try:
                self.stdout.write(f"  [OK] {nom} : {verification()}")
            except Exception as erreur:  # on veut le bilan complet, quelle que soit la panne
                self.stdout.write(f"  [ECHEC] {nom} : {type(erreur).__name__}")
                pannes.append(nom)
        if pannes:
            raise CommandError("En panne : " + ", ".join(pannes))
