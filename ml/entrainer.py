"""Entraîne le modèle de diagnostic et l'exporte en ONNX.

    python ml/entrainer.py --donnees CHEMIN/PlantVillage-Dataset/raw/color

Étapes : liste des images, séparation 70/15/15 par feuille, apprentissage par transfert
(MobileNetV3), choix du seuil sur la validation, mesure sur le test, export.
Résultats dans ml/modele/ : modele.onnx, modele.json et rapport.md.
"""
import argparse
import json
import random
import re
import time
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

import numpy as np
import timm
import torch
from PIL import Image
from torch import nn
from torch.utils.data import DataLoader, Dataset
from torchvision import transforms as T

CULTURES = ("Tomato", "Potato", "Pepper")
# Photos d'autres plantes : le modèle apprend à répondre « je ne connais pas ».
AUTRE = "Autre"
ESPECES_DE_TEST = ("Apple", "Grape", "Strawberry")  # jamais montrées pendant l'apprentissage
AUTRES_PAR_CLASSE = 150
TAILLE = 224
MOYENNE, ECART_TYPE = (0.485, 0.456, 0.406), (0.229, 0.224, 0.225)
# Poids appris sur ImageNet, publiés par les auteurs de timm.
POIDS = ("https://github.com/huggingface/pytorch-image-models/releases/download/"
         "v0.1-weights/mobilenetv3_large_100_ra-f55367f5.pth")
SEUIL_MINIMUM = 0.8
PRECISION_VOULUE = 0.99


# ── Données ──────────────────────────────────────────────────────────────────
def identifiant_feuille(fichier, feuilles):
    """Plusieurs photos montrent la même feuille : elles doivent rester ensemble.

    Sinon, le modèle serait testé sur des feuilles déjà vues (fuite de données) et la
    précision mesurée serait trop belle. leaf-map.json donne la feuille de chaque photo.
    """
    nom = fichier.stem.split("___")[-1].lower().replace(" copy", "").strip()
    classe = fichier.parent.name
    for entree in feuilles.get(nom, []):
        if entree.startswith(classe):
            return entree
    return f"{classe}:::{fichier.stem}"


def separer(dossier, graine=2027):
    """Répartit les feuilles de chaque classe : 70 % apprentissage, 15 % validation, 15 % test."""
    carte = dossier.parent.parent / "leaf-map.json"
    feuilles = json.loads(carte.read_text()) if carte.exists() else {}
    classes = sorted(d.name for d in dossier.iterdir() if d.name.startswith(CULTURES))
    parties = {"train": [], "val": [], "test": []}
    for numero, classe in enumerate(classes):
        groupes = defaultdict(list)
        for fichier in sorted((dossier / classe).iterdir()):
            if fichier.suffix.lower() in (".jpg", ".jpeg", ".png"):
                groupes[identifiant_feuille(fichier, feuilles)].append(fichier)
        cles = sorted(groupes)
        random.Random(graine + numero).shuffle(cles)
        total = sum(map(len, groupes.values()))
        compte = 0
        for cle in cles:
            part = compte / total
            nom = "train" if part < 0.70 else "val" if part < 0.85 else "test"
            parties[nom] += [(f, numero) for f in groupes[cle]]
            compte += len(groupes[cle])
    ajouter_autres(dossier, parties, len(classes), graine)
    return [*classes, AUTRE], parties


def ajouter_autres(dossier, parties, numero, graine):
    """Ajoute d'autres plantes. Le test se fait sur des espèces absentes de l'apprentissage :
    c'est la seule façon de savoir si le modèle refuse vraiment ce qu'il ne connaît pas."""
    parties["autres"] = []
    for sous_dossier in sorted(dossier.iterdir()):
        if sous_dossier.name.startswith(CULTURES):
            continue
        fichiers = sorted(sous_dossier.iterdir())
        random.Random(graine).shuffle(fichiers)
        images = [(f, numero) for f in fichiers[:AUTRES_PAR_CLASSE]]
        if sous_dossier.name.startswith(ESPECES_DE_TEST):
            parties["autres"] += images
        else:
            coupure = int(0.85 * len(images))
            parties["train"] += images[:coupure]
            parties["val"] += images[coupure:]


class Feuilles(Dataset):
    def __init__(self, images, transformation):
        self.images, self.transformation = images, transformation

    def __len__(self):
        return len(self.images)

    def __getitem__(self, i):
        fichier, classe = self.images[i]
        return self.transformation(Image.open(fichier).convert("RGB")), classe


NORMALISER = [T.ToTensor(), T.Normalize(MOYENNE, ECART_TYPE)]
# Augmentation : chaque passage montre une version différente de la photo, pour mieux
# résister aux photos réelles (cadrage, lumière, flou).
APPRENTISSAGE = T.Compose([
    T.RandomResizedCrop(TAILLE, scale=(0.5, 1)), T.RandomHorizontalFlip(), T.RandomVerticalFlip(),
    T.ColorJitter(0.3, 0.3, 0.3, 0.03), T.RandomApply([T.GaussianBlur(5)], 0.2), *NORMALISER,
])
# Même préparation que dans l'API (backend/core/ia.py) : carré central, puis 224 × 224.
EVALUATION = T.Compose([
    T.Lambda(lambda im: T.functional.center_crop(im, min(im.size))),
    T.Resize((TAILLE, TAILLE)), *NORMALISER,
])


# ── Apprentissage ────────────────────────────────────────────────────────────
def creer_modele(nombre_classes):
    modele = timm.create_model("mobilenetv3_large_100", pretrained=False)
    modele.load_state_dict(torch.hub.load_state_dict_from_url(POIDS, map_location="cpu"))
    # Apprentissage par transfert : on garde tout sauf la dernière couche.
    modele.reset_classifier(nombre_classes)
    return modele


def entrainer(modele, images, nombre_classes, epoques, appareil, workers):
    effectifs = Counter(classe for _, classe in images)
    # Une classe rare (152 pommes de terre saines) pèse plus lourd dans l'erreur.
    poids = torch.tensor([(len(images) / (nombre_classes * effectifs[c])) ** 0.5
                          for c in range(nombre_classes)], device=appareil)
    erreur = nn.CrossEntropyLoss(weight=poids, label_smoothing=0.05)
    lots = DataLoader(Feuilles(images, APPRENTISSAGE), batch_size=48, shuffle=True,
                      num_workers=workers, drop_last=True)
    optimiseur = torch.optim.AdamW(modele.parameters(), lr=1e-3, weight_decay=0.02)
    rythme = torch.optim.lr_scheduler.OneCycleLR(optimiseur, 1e-3, total_steps=epoques * len(lots))
    for epoque in range(epoques):
        modele.train()
        debut, somme = time.time(), 0.0
        for n, (x, y) in enumerate(lots, 1):
            perte = erreur(modele(x.to(appareil)), y.to(appareil))
            optimiseur.zero_grad()
            perte.backward()
            optimiseur.step()
            rythme.step()
            somme += perte.item()
            if n % 50 == 0:
                print(f"époque {epoque + 1}, lot {n}/{len(lots)}, erreur {somme / n:.3f},"
                      f" {time.time() - debut:.0f} s", flush=True)


@torch.no_grad()
def probabilites(modele, images, appareil, workers):
    modele.eval()
    lots = DataLoader(Feuilles(images, EVALUATION), batch_size=64, num_workers=workers)
    sorties = [modele(x.to(appareil)).softmax(1).cpu() for x, _ in lots]
    return torch.cat(sorties).numpy(), np.array([classe for _, classe in images])


# ── Évaluation ───────────────────────────────────────────────────────────────
def choisir_seuil(p, y):
    """Plus petit seuil (0,80 au moins) dont les réponses acceptées sont justes à 99 % sur la validation."""
    confiance, juste = p.max(1), p.argmax(1) == y
    for seuil in np.arange(SEUIL_MINIMUM, 0.96, 0.01):
        if juste[confiance >= seuil].mean() >= PRECISION_VOULUE:
            break
    return round(float(seuil), 2)


def rapport(classes, effectifs, epoques, p, y, p_autres, seuil, duree_ms):
    n, prediction = len(classes), p.argmax(1)
    matrice = np.zeros((n, n), dtype=int)
    np.add.at(matrice, (y, prediction), 1)
    saines = np.array([c.endswith("healthy") for c in classes])
    accepte = p.max(1) >= seuil
    malades = ~saines[y]
    manquees = malades & saines[prediction]
    precision = float((prediction == y).mean())
    refusees = (p_autres.argmax(1) == n - 1) | (p_autres.max(1) < seuil)
    lignes = [
        "# Évaluation du modèle", "",
        f"Entraîné le {date.today():%d/%m/%Y} sur PlantVillage : "
        + ", ".join(f"{v} images ({k})" for k, v in effectifs.items())
        + f". {epoques} époques.", "",
        "| Mesure sur le jeu de test | Valeur |", "| --- | --- |",
        f"| Précision globale (objectif ≥ 90 %) | {100 * precision:.2f} % |",
        f"| Seuil de confiance | {seuil:.2f} |",
        f"| Réponses acceptées au-dessus du seuil | {100 * accepte.mean():.1f} % |",
        f"| Précision des réponses acceptées | {100 * (prediction == y)[accepte].mean():.2f} % |",
        f"| Plantes malades classées saines | {int(manquees.sum())} sur {int(malades.sum())} |",
        f"| ... dont au-dessus du seuil | {int((manquees & accepte).sum())} |",
        (f"| Autres plantes refusées (espèces jamais vues : {', '.join(ESPECES_DE_TEST)}) "
         f"| {100 * refusees.mean():.1f} % |"),
        f"| Temps d'inférence ONNX sur processeur (médiane) | {duree_ms:.0f} ms |", "",
        "Les images de PlantVillage sont prises en laboratoire, sur fond uni. **La précision sur de",
        "vraies photos de champ sera plus faible** : elle reste à mesurer avec les photos du groupe.",
        "", "## Résultats par classe", "",
        "| Classe | Précision | Rappel | F1 | Images |", "| --- | --- | --- | --- | --- |",
    ]
    for i, classe in enumerate(classes[:-1]):
        vrais = matrice[i, i]
        exactitude = vrais / max(1, matrice[:, i].sum())
        rappel = vrais / max(1, matrice[i].sum())
        f1 = 2 * exactitude * rappel / max(1e-9, exactitude + rappel)
        lignes.append(f"| {classe} | {exactitude:.3f} | {rappel:.3f} | {f1:.3f} | {matrice[i].sum()} |")
    lignes += ["", "## Matrice de confusion", "",
               "Une ligne par classe réelle, une colonne par classe prédite (même ordre).", "",
               "| Classe réelle | " + " | ".join(str(i + 1) for i in range(n)) + " |",
               "| --- |" + " --- |" * n]
    lignes += [f"| {i + 1}. {c} | " + " | ".join(map(str, matrice[i])) + " |"
               for i, c in enumerate(classes[:-1])]
    return precision, "\n".join(lignes) + "\n"


# ── Export ───────────────────────────────────────────────────────────────────
def exporter(modele, chemin):
    modele.eval().cpu()
    torch.onnx.export(
        modele, (torch.zeros(1, 3, TAILLE, TAILLE),), chemin, input_names=["image"],
        output_names=["scores"], dynamo=True, external_data=False,
    )


def verifier_onnx(modele, chemin, images):
    """Vérifie que la version ONNX répond comme la version PyTorch. Renvoie la durée médiane."""
    import onnxruntime
    session = onnxruntime.InferenceSession(chemin, providers=["CPUExecutionProvider"])
    durees = []
    for fichier, _ in random.Random(0).sample(images, 50):
        x = EVALUATION(Image.open(fichier).convert("RGB"))[None]
        debut = time.perf_counter()
        sortie = session.run(None, {"image": x.numpy()})[0]
        durees.append((time.perf_counter() - debut) * 1000)
        with torch.no_grad():
            np.testing.assert_allclose(sortie, modele(x).numpy(), atol=1e-2)
    return float(np.median(durees))


def main():
    options = argparse.ArgumentParser(description=re.split("\n", __doc__)[0])
    options.add_argument("--donnees", type=Path, required=True)
    options.add_argument("--sortie", type=Path, default=Path(__file__).parent / "modele")
    options.add_argument("--epoques", type=int, default=5)
    options.add_argument("--workers", type=int, default=2)
    o = options.parse_args()
    torch.manual_seed(2027)
    appareil = "cuda" if torch.cuda.is_available() else "cpu"

    classes, parties = separer(o.donnees)
    effectifs = {nom: len(images) for nom, images in parties.items()}
    print(f"{len(classes)} classes, {effectifs}, calcul sur {appareil}", flush=True)

    modele = creer_modele(len(classes)).to(appareil)
    entrainer(modele, parties["train"], len(classes), o.epoques, appareil, o.workers)
    seuil = choisir_seuil(*probabilites(modele, parties["val"], appareil, o.workers))
    p, y = probabilites(modele, parties["test"], appareil, o.workers)
    p_autres, _ = probabilites(modele, parties["autres"], appareil, o.workers)

    o.sortie.mkdir(parents=True, exist_ok=True)
    exporter(modele, o.sortie / "modele.onnx")
    duree = verifier_onnx(modele, o.sortie / "modele.onnx", parties["test"])
    precision, texte = rapport(classes, effectifs, o.epoques, p, y, p_autres, seuil, duree)
    (o.sortie / "rapport.md").write_text(texte, encoding="utf-8")
    infos = {
        "version": f"mobilenetv3-{date.today():%Y%m%d}", "classes": classes, "taille": TAILLE,
        "seuil": seuil, "precision_test": round(precision, 4),
    }
    (o.sortie / "modele.json").write_text(
        json.dumps(infos, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(texte)


if __name__ == "__main__":
    main()
