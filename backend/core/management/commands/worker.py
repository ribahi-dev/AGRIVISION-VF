from django.core.management.base import BaseCommand

from core.worker import boucle


class Command(BaseCommand):
    help = "Lance le processus de fond (alertes, outbox, nettoyage)."

    def handle(self, **options):
        try:
            boucle()
        except KeyboardInterrupt:
            pass
