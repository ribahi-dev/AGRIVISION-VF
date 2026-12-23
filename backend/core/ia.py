"""Diagnostic d'une photo.

Le modèle entraîné (modele.onnx et modele.json) est lu dans MODELE_DIR. Tant qu'il est
absent, le résultat est SIMULÉ : l'application peut avancer, et chaque réponse le signale.
"""
import hashlib
import json
from dataclasses import dataclass, field
from functools import lru_cache

import numpy as np
from django.conf import settings
from PIL import Image

VERSION_SIMULATION = "simulation"
AUTRE = "Autre"  # classe des photos que le modèle ne sait pas analyser
NOMBRE_POSSIBLES, PROBABILITE_MIN = 3, 0.05


@dataclass
class Prediction:
    code_classe: str | None  # None : résultat incertain
    confiance: float
    scores: dict
    version: str
    precision_test: float | None = None
    possibles: list = field(default_factory=list)  # autres maladies à comparer


@lru_cache
def _charger():
    """Charge le modèle une seule fois par processus."""
    fichier = settings.MODELE_DIR / "modele.onnx"
    if not fichier.exists():
        return None
    import onnxruntime

    infos = json.loads((settings.MODELE_DIR / "modele.json").read_text(encoding="utf-8"))
    return onnxruntime.InferenceSession(fichier, providers=["CPUExecutionProvider"]), infos


def preparer(image, taille):
    """Même préparation que pendant l'entraînement : sinon, les scores n'ont pas de sens."""
    largeur, hauteur = image.size
    cote = min(largeur, hauteur)
    gauche, haut = (largeur - cote) // 2, (hauteur - cote) // 2
    image = image.crop((gauche, haut, gauche + cote, haut + cote))
    image = image.resize((taille, taille), Image.Resampling.BILINEAR)
    pixels = np.asarray(image, dtype=np.float32) / 255
    moyenne = np.array([0.485, 0.456, 0.406], dtype=np.float32)
    ecart_type = np.array([0.229, 0.224, 0.225], dtype=np.float32)
    pixels = (pixels - moyenne) / ecart_type
    return pixels.transpose(2, 0, 1)[None]  # format attendu : (1, couleurs, hauteur, largeur)


def _simuler(image, classes):
    """Tire un résultat à partir des pixels : la même photo donne toujours la même réponse."""
    empreinte = hashlib.sha256(image.tobytes()).digest()
    classe = classes[empreinte[0] % len(classes)]
    confiance = 0.45 if empreinte[1] % 5 == 0 else 0.75 + empreinte[2] / 1100
    return Prediction(
        classe if confiance >= 0.6 else None, confiance, {classe: confiance}, VERSION_SIMULATION
    )


def autres_possibles(scores, annoncee):
    """Maladies les plus probables après celle annoncée : au plus trois.

    Sur une photo de jardin, la bonne maladie est souvent la deuxième ou la troisième.
    """
    if max(scores, key=scores.get) == AUTRE:
        return []  # sans doute une autre plante : nos maladies n'ont pas de sens
    maladies = [c for c in scores if c not in (AUTRE, annoncee) and not c.endswith("___healthy")
                and scores[c] >= PROBABILITE_MIN]
    return sorted(maladies, key=scores.get, reverse=True)[:NOMBRE_POSSIBLES]


def predire(image, classes_connues):
    modele = _charger()
    if modele is None:
        return _simuler(image, sorted(classes_connues))
    session, infos = modele
    entree = {session.get_inputs()[0].name: preparer(image, infos["taille"])}
    sorties = session.run(None, entree)[0][0]
    # Softmax : transforme les sorties en probabilités dont la somme vaut 1.
    exponentielles = np.exp(sorties - sorties.max())
    probabilites = exponentielles / exponentielles.sum()
    meilleur = int(probabilites.argmax())
    confiance = float(probabilites[meilleur])
    code = infos["classes"][meilleur]
    scores = {c: round(float(p), 4) for c, p in zip(infos["classes"], probabilites, strict=True)}
    annoncee = code if confiance >= infos["seuil"] and code != AUTRE else None
    saine = annoncee is not None and annoncee.endswith("___healthy")
    return Prediction(
        annoncee, confiance, scores, infos["version"], infos.get("precision_test"),
        [] if saine else autres_possibles(scores, annoncee),
    )
