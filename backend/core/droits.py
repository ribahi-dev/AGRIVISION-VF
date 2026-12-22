"""Droits de l'application selon le rôle (RBAC)."""
from rest_framework.permissions import BasePermission

from .models import Utilisateur

Role = Utilisateur.Role


class EstTechnicien(BasePermission):
    def has_permission(self, request, view):
        return request.user.role in (Role.TECHNICIEN, Role.ADMINISTRATEUR)


class EstAdministrateur(BasePermission):
    def has_permission(self, request, view):
        return request.user.role == Role.ADMINISTRATEUR
