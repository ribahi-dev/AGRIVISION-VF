from django.core.management.base import BaseCommand

from core.worker import reconstruire_redis


class Command(BaseCommand):
    help = "Reconstruit geo:foyers et geo:utilisateurs. À lancer avec le compte du worker."

    def handle(self, **options):
        reconstruire_redis()
