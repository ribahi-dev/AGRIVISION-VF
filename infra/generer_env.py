"""Crée infra/.env à partir de .env.example, avec des mots de passe aléatoires.

Usage : python infra/generer_env.py [adresse_ip_du_pc]
"""
import secrets
import sys
from pathlib import Path

DOSSIER = Path(__file__).resolve().parent


def main():
    cible = DOSSIER / ".env"
    if cible.exists():
        # Changer les mots de passe rendrait inaccessibles les bases déjà créées.
        sys.exit("infra/.env existe déjà : rien n'a été modifié.")
    lignes = []
    for ligne in (DOSSIER / ".env.example").read_text(encoding="utf-8").splitlines():
        if ligne.endswith("=changez_moi"):
            # Hexadécimal : aucun caractère spécial à échapper dans les configurations.
            ligne = ligne.replace("changez_moi", secrets.token_hex(24))
        if ligne.startswith("DJANGO_ALLOWED_HOSTS=") and len(sys.argv) > 1:
            ligne += "," + sys.argv[1]
        lignes.append(ligne)
    cible.write_text("\n".join(lignes) + "\n", encoding="utf-8")
    print("infra/.env créé.")


if __name__ == "__main__":
    main()
