"""Commandes utilisées par LANCER.bat : vérifications et page du code QR."""
from io import StringIO
from unittest import mock

from django.core.management import CommandError, call_command
from django.test import SimpleTestCase

from .base import TestApi


class CodeQR(SimpleTestCase):
    def page(self, adresse):
        sortie = StringIO()
        call_command("code_qr", adresse, stdout=sortie)
        return sortie.getvalue()

    def test_page(self):
        page = self.page("https://exemple.trycloudflare.com")
        self.assertIn("<svg", page)
        self.assertIn('href="https://exemple.trycloudflare.com"', page)
        self.assertIn("Tous les réseaux", page)
        self.assertIn("même Wi-Fi", self.page("http://192.168.1.20:8080"))

    def test_adresse_refusee(self):
        with self.assertRaises(CommandError):
            self.page("javascript:alert(1)")


class Verifier(TestApi):
    def test_tout_repond(self):
        sortie = StringIO()
        call_command("verifier", stdout=sortie)
        self.assertEqual(sortie.getvalue().count("[OK]"), 4)

    def test_panne_signalee(self):
        sortie = StringIO()
        with mock.patch("core.management.commands.verifier.mongo", side_effect=OSError):
            with self.assertRaisesMessage(CommandError, "MongoDB"):
                call_command("verifier", stdout=sortie)
        self.assertIn("[ECHEC] MongoDB", sortie.getvalue())
