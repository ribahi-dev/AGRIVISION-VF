"""Toutes les erreurs de l'API ont la même forme : {"erreur": code, "message": texte}."""
import logging

from django.db import OperationalError
from pymongo.errors import ConnectionFailure
from redis.exceptions import ConnectionError as RedisConnectionError
from redis.exceptions import TimeoutError as RedisTimeoutError
from rest_framework import status
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.response import Response

journal = logging.getLogger("core")

# Toutes les pannes de Redis qui doivent déclencher un plan B.
PANNE_REDIS = (RedisConnectionError, RedisTimeoutError)
# ConnectionFailure couvre aussi l'absence de primaire et les délais dépassés.
PANNE_BASE = (OperationalError, ConnectionFailure, *PANNE_REDIS)


class ErreurApi(APIException):
    def __init__(self, code_http, code, message):
        self.status_code = code_http
        super().__init__(message, code)


def gestionnaire(exc, contexte):
    # Import ici : rest_framework.views charge lui-même ce module au démarrage.
    from rest_framework.views import exception_handler

    if isinstance(exc, PANNE_BASE):
        journal.error("Base indisponible : %s", exc)
        return Response(
            {"erreur": "indisponible", "message": "Service momentanément indisponible."},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
            headers={"Retry-After": "5"},
        )
    reponse = exception_handler(exc, contexte)
    if reponse is None:
        return None  # erreur imprévue : Django la journalise et répond 500
    if isinstance(exc, ValidationError):
        reponse.data = {
            "erreur": "validation",
            "message": "Certaines informations sont incorrectes.",
            "champs": reponse.data,
        }
    else:
        code = exc.get_codes() if isinstance(exc, APIException) else "introuvable"
        reponse.data = {
            "erreur": code if isinstance(code, str) else "jeton_invalide",
            "message": str(reponse.data.get("detail", "")),
        }
    return reponse
