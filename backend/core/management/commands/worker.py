import signal

from django.core.management.base import BaseCommand

from core.worker import boucle


def arreter(numero, cadre):
    raise KeyboardInterrupt


class Command(BaseCommand):
    help = "Lance le processus de fond (alertes, outbox, nettoyage)."

    def handle(self, **options):
        # « docker compose stop » envoie SIGTERM : on s'arrête comme avec Ctrl+C.
        signal.signal(signal.SIGTERM, arreter)
        try:
            boucle()
        except KeyboardInterrupt:
            self.stdout.write("Worker arrêté.")
