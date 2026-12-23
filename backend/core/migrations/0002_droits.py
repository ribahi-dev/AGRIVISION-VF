"""Droits de chaque compte PostgreSQL, colonne par colonne quand c'est utile.

Principe du moindre privilège : un compte reçoit seulement ce dont son composant a besoin.
"""
from django.db import migrations

DROITS = {
    # L'API lit et écrit les données, mais ne peut ni créer ni supprimer de table.
    "agri_app": [
        "SELECT, INSERT, UPDATE, DELETE ON utilisateur, diagnostic",
        "SELECT ON culture, maladie",
        "SELECT, INSERT ON modele_ia, outbox",
    ],
    # Le worker ne voit ni les emails, ni les mots de passe hachés, ni les diagnostics.
    "agri_worker": [
        "SELECT (id, role, latitude, longitude, consentement_localisation) ON utilisateur",
        "SELECT, UPDATE ON outbox",
    ],
    # Les statistiques n'ont besoin d'aucune donnée personnelle.
    "agri_readonly": [
        "SELECT ON culture, maladie, modele_ia",
        "SELECT (id, role, date_inscription) ON utilisateur",
        "SELECT (id, resultat, maladie_id, culture_id, modele_id, confiance, date) ON diagnostic",
    ],
}


def accorder(apps, schema_editor):
    with schema_editor.connection.cursor() as curseur:
        for compte, droits in DROITS.items():
            for droit in droits:
                curseur.execute(f"GRANT {droit} TO {compte}")
            curseur.execute(f"GRANT USAGE ON SCHEMA public TO {compte}")


def retirer(apps, schema_editor):
    with schema_editor.connection.cursor() as curseur:
        for compte in DROITS:
            curseur.execute(f"REVOKE ALL ON ALL TABLES IN SCHEMA public FROM {compte}")


class Migration(migrations.Migration):
    dependencies = [("core", "0001_initial")]
    operations = [migrations.RunPython(accorder, retirer)]
