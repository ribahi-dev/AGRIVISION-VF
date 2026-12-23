"""Prépare les photos d'olivier (Uğuz et Uysal) pour l'entraînement.

La collection a trois pièges qui donneraient une précision trop belle :
- 84 photos sont en double ;
- chaque feuille est photographiée plusieurs fois de suite, sous plusieurs angles ;
- les photos sur une table en bois montrent presque toujours une feuille saine. Le modèle
  apprendrait « bois = saine » : ces photos servent donc seulement au test.
"""
import hashlib
import re
from collections import defaultdict
from datetime import datetime

import numpy as np
from PIL import Image

SAINE, OEIL_DE_PAON, ACARIEN = (
    "Olive___healthy", "Olive___Peacock_spot", "Olive___Aculus_olearius")
# Les archives train3 et train4 contiennent la suite des photos d'œil de paon.
DOSSIERS = {
    "Healthy": SAINE, "test/Healthy": SAINE,
    "aculus_olearius": ACARIEN, "test/aculus_olearius": ACARIEN,
    "test/olive_peacock_spot": OEIL_DE_PAON, "train3": OEIL_DE_PAON, "train4": OEIL_DE_PAON,
}
PAUSE = 60  # secondes sans photo : on suppose que la feuille a changé


def est_sur_bois(fichier):
    """Le bord de la photo est nettement plus rouge que bleu."""
    pixels = np.asarray(Image.open(fichier).convert("RGB").resize((40, 30)), dtype=float)
    bord = np.concatenate([pixels[:3].reshape(-1, 3), pixels[-3:].reshape(-1, 3),
                           pixels[:, :3].reshape(-1, 3), pixels[:, -3:].reshape(-1, 3)])
    rouge, _, bleu = np.median(bord, axis=0)
    return rouge - bleu > 25


def grouper(fichiers):
    """Réunit les photos prises à la suite : elles montrent souvent la même feuille."""
    groupes, datees = defaultdict(list), []
    for fichier in fichiers:
        date = re.match(r"IMG_(\d{8}_\d{6})", fichier.name)
        if date:
            datees.append((datetime.strptime(date[1], "%Y%m%d_%H%M%S"), fichier))
        else:  # nom numéroté, comme B-70.JPG : dix numéros voisins restent ensemble
            prefixe, numero = re.match(r"(\D*)(\d+)", fichier.name).groups()
            groupes[f"{prefixe.lower()}{int(numero) // 10}"].append(fichier)
    precedente, cle = None, ""
    for date, fichier in sorted(datees):
        if precedente is None or (date - precedente).total_seconds() > PAUSE:
            cle = f"date {date}"
        groupes[cle].append(fichier)
        precedente = date
    return groupes


def lister(dossier):
    """Renvoie {classe: {groupe: [photos]}} et la liste [(photo, classe)] des photos sur bois."""
    par_classe, sur_bois, deja_vues = defaultdict(list), [], set()
    for sous_dossier, classe in DOSSIERS.items():
        for fichier in sorted((dossier / sous_dossier).iterdir()):
            if fichier.suffix.lower() not in (".jpg", ".jpeg"):
                continue
            empreinte = hashlib.md5(fichier.read_bytes()).hexdigest()
            if empreinte in deja_vues:
                continue
            deja_vues.add(empreinte)
            if est_sur_bois(fichier):
                sur_bois.append((fichier, classe))
            else:
                par_classe[classe].append(fichier)
    return {classe: grouper(par_classe[classe]) for classe in sorted(par_classe)}, sur_bois
