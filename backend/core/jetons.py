"""Jetons JWT : vérification et révocation.

Un JWT reste valide jusqu'à sa date de fin. Pour pouvoir se déconnecter avant, on note
son identifiant (jti) dans Redis pendant le temps qu'il lui reste à vivre.
"""
import logging
import time

from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import InvalidToken

from .bases import cache
from .erreurs import PANNE_REDIS

journal = logging.getLogger("core")


def revoquer(jeton):
    reste = int(jeton["exp"] - time.time())
    if reste > 0:
        cache().set(f"jwt:revoque:{jeton['jti']}", 1, ex=reste)


def est_revoque(jeton):
    return bool(cache().exists(f"jwt:revoque:{jeton['jti']}"))


class AuthentificationJWT(JWTAuthentication):
    def get_validated_token(self, raw_token):
        jeton = super().get_validated_token(raw_token)
        try:
            revoque = est_revoque(jeton)
        except PANNE_REDIS:
            # Choix assumé : si Redis est en panne, l'application continue. Le risque est
            # limité, car un jeton d'accès ne vit que 15 minutes.
            journal.warning("Redis en panne : révocation non vérifiée.")
            revoque = False
        if revoque:
            raise InvalidToken("Session terminée.")
        return jeton
