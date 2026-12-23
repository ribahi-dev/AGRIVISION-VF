import getpass

from django.core.management.base import BaseCommand, CommandError

from core.models import Utilisateur


class Command(BaseCommand):
    help = "Crée un compte technicien ou administrateur (impossible depuis l'application)."

    def add_arguments(self, parser):
        parser.add_argument("email")
        parser.add_argument("nom")
        parser.add_argument("role", choices=Utilisateur.Role.values)

    def handle(self, email, nom, role, **options):
        if Utilisateur.objects.filter(email=email.lower()).exists():
            raise CommandError("Un compte existe déjà avec cet email.")
        mot_de_passe = getpass.getpass("Mot de passe (8 caractères ou plus) : ")
        if len(mot_de_passe) < 8:
            raise CommandError("Mot de passe trop court.")
        Utilisateur.objects.create_user(email, mot_de_passe, nom=nom, role=role)
        self.stdout.write(f"Compte {role} créé.")
