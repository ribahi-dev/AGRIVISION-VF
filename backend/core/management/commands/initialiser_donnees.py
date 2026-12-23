from django.core.management.base import BaseCommand

from core.bases import mongo
from core.donnees.fiches import CULTURES, MALADIES
from core.models import Culture, Maladie


class Command(BaseCommand):
    help = "Crée les cultures, les maladies et les fiches manquantes. Peut être relancée."

    def handle(self, **options):
        cultures = {}
        for cle, (nom, code_sain) in CULTURES.items():
            cultures[cle], _ = Culture.objects.get_or_create(
                nom=nom, defaults={"code_classe_saine": code_sain}
            )
        for m in MALADIES:
            maladie, _ = Maladie.objects.get_or_create(
                code_classe=m["code"],
                defaults={"nom": m["fiches"]["fr"]["nom"], "culture": cultures[m["culture"]]},
            )
            for langue, fiche in m["fiches"].items():
                # $setOnInsert : une fiche déjà corrigée par l'administrateur n'est pas écrasée.
                mongo().fiches_maladies.update_one(
                    {"maladie_id": maladie.id, "langue": langue},
                    {"$setOnInsert": fiche}, upsert=True,
                )
        self.stdout.write(f"{len(cultures)} cultures et {len(MALADIES)} maladies prêtes.")
