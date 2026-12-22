"""Entraîne le modèle de diagnostic et l'exporte en ONNX.

    python ml/entrainer.py --donnees CHEMIN/PlantVillage-Dataset/raw/color --olivier CHEMIN/olivier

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
from PIL import Image, ImageFilter
from torch import nn
from torch.utils.data import DataLoader, Dataset
from torchvision import transforms as T

import photos_olivier

CULTURES = ("Tomato", "Potato", "Pepper")
# Photos d'autres plantes : le modèle apprend à répondre « je ne connais pas ».
AUTRE = "Autre"
ESPECES_DE_TEST = ("Apple", "Grape", "Strawberry")  # jamais montrées pendant l'apprentissage
AUTRES_PAR_CLASSE = 400
MAXIMUM_PAR_CLASSE = 1500  # au-delà, une classe n'apprend plus rien et ralentit tout
PART_SUR_PAPIER = 0.3  # photos PlantVillage dont on change le fond pendant l'apprentissage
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


def repartir(groupes, numero, graine, parties):
    """Répartit les groupes d'une classe : 70 % apprentissage, 15 % validation, 15 % test."""
    cles = sorted(groupes)
    random.Random(graine + numero).shuffle(cles)
    total, compte = sum(map(len, groupes.values())), 0
    for cle in cles:
        part = compte / total
        nom = "train" if part < 0.70 else "val" if part < 0.85 else "test"
        parties[nom] += [(f, numero) for f in groupes[cle]]
        compte += len(groupes[cle])


def separer(dossier, olivier, graine=2027):
    carte = dossier.parent.parent / "leaf-map.json"
    feuilles = json.loads(carte.read_text()) if carte.exists() else {}
    classes = sorted(d.name for d in dossier.iterdir() if d.name.startswith(CULTURES))
    parties = {"train": [], "val": [], "test": []}
    for numero, classe in enumerate(classes):
        groupes = defaultdict(list)
        for fichier in sorted((dossier / classe).iterdir()):
            if fichier.suffix.lower() in (".jpg", ".jpeg", ".png"):
                groupes[identifiant_feuille(fichier, feuilles)].append(fichier)
        repartir(groupes, numero, graine, parties)
    par_classe, sur_bois = photos_olivier.lister(olivier)
    for classe, groupes in par_classe.items():
        repartir(groupes, len(classes), graine, parties)
        classes.append(classe)
    vues, limite = Counter(), []
    for photo, numero in random.Random(graine).sample(parties["train"], len(parties["train"])):
        vues[numero] += 1
        if vues[numero] <= MAXIMUM_PAR_CLASSE:
            limite.append((photo, numero))
    parties["train"] = limite
    ajouter_autres(dossier, parties, len(classes), graine)
    parties["bois"] = [(f, classes.index(classe)) for f, classe in sur_bois]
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
            parties["autres"] += images[:150]
        else:
            coupure = int(0.85 * len(images))
            parties["train"] += images[:coupure]
            parties["val"] += images[coupure:]


def feuille_detouree(fichier):
    """PlantVillage fournit chaque feuille sur fond noir, dans raw/segmented."""
    return (fichier.parents[2] / "segmented" / fichier.parent.name
            / f"{fichier.stem}_final_masked.jpg")


def poser_sur_papier(fichier, hasard, etirer=False):
    """Pose une feuille PlantVillage sur un papier clair, comme les photos d'olivier.

    Sinon, le modèle apprendrait « fond blanc = olivier » au lieu de regarder la feuille.
    etirer : rend la feuille étroite, pour qu'une forme allongée ne suffise pas non plus.
    """
    feuille = Image.open(feuille_detouree(fichier)).convert("RGB")
    masque = Image.fromarray((np.asarray(feuille).max(2) > 25).astype(np.uint8) * 255)
    masque = masque.filter(ImageFilter.MedianFilter(5))
    largeur = hasard.uniform(0.3, 1) if etirer and hasard.random() < 0.5 else 1
    taille = hasard.uniform(0.5, 1) * 256
    dimensions = (max(8, int(taille * largeur)), int(taille))
    angle = hasard.uniform(0, 360)
    feuille, masque = (im.resize(dimensions).rotate(angle, expand=True) for im in (feuille, masque))
    # Papier : une teinte claire, un dégradé de lumière et un peu de grain.
    x, y = np.meshgrid(np.linspace(-1, 1, 256), np.linspace(-1, 1, 256))
    lumiere = hasard.uniform(165, 235) + hasard.uniform(-25, 25) * x + hasard.uniform(-25, 25) * y
    grain = np.random.default_rng(hasard.randrange(2**32)).normal(0, 2, (256, 256))
    teinte = [hasard.uniform(-10, 10) for _ in range(3)]
    papier = np.stack([lumiere + grain + t for t in teinte], axis=2)
    papier = Image.fromarray(papier.clip(0, 255).astype(np.uint8))
    coin = ((256 - feuille.width) // 2, (256 - feuille.height) // 2)
    ombre = masque.filter(ImageFilter.GaussianBlur(6)).point(lambda v: v * 0.35)
    papier.paste((60, 60, 70), (coin[0] + 5, coin[1] + 6), ombre)
    papier.paste(feuille, coin, masque)
    return papier


class Feuilles(Dataset):
    """papier : part des photos PlantVillage posées sur un papier clair."""

    def __init__(self, images, transformation, papier=0.0, autre=None):
        self.images, self.transformation = images, transformation
        self.papier, self.autre = papier, autre

    def __len__(self):
        return len(self.images)

    def __getitem__(self, i):
        fichier, classe = self.images[i]
        # Au test (papier = 1), la même photo donne toujours la même image.
        hasard = random.Random(i) if self.papier == 1 else random
        if self.papier and hasard.random() < self.papier and feuille_detouree(fichier).exists():
            image = poser_sur_papier(fichier, hasard, etirer=classe == self.autre)
        else:
            image = Image.open(fichier).convert("RGB")
        return self.transformation(image), classe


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
    donnees = Feuilles(images, APPRENTISSAGE, PART_SUR_PAPIER, autre=nombre_classes - 1)
    lots = DataLoader(donnees, batch_size=48, shuffle=True, num_workers=workers, drop_last=True)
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
def probabilites(modele, images, appareil, workers, papier=0, autre=None):
    modele.eval()
    lots = DataLoader(Feuilles(images, EVALUATION, papier, autre), batch_size=64, num_workers=workers)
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


def rapport(classes, effectifs, epoques, p, y, fonds, seuil, duree_ms):
    n, prediction = len(classes), p.argmax(1)
    matrice = np.zeros((n, n), dtype=int)
    np.add.at(matrice, (y, prediction), 1)
    saines = np.array([c.endswith("healthy") for c in classes])
    accepte = p.max(1) >= seuil
    malades = ~saines[y]
    manquees = malades & saines[prediction]
    precision = float((prediction == y).mean())
    olivier = np.array([c.startswith("Olive") for c in classes])

    def refusees(q):
        return 100 * ((q.argmax(1) == n - 1) | (q.max(1) < seuil)).mean()

    def justes(q, vraies):
        q_accepte = q.max(1) >= seuil
        return (f"{100 * (q.argmax(1) == vraies)[q_accepte].mean():.1f} % "
                f"({100 * q_accepte.mean():.0f} % acceptées)")

    lignes = [
        "# Évaluation du modèle", "",
        f"Entraîné le {date.today():%d/%m/%Y} sur PlantVillage et sur les photos d'olivier d'Uğuz : "
        + ", ".join(f"{v} images ({k})" for k, v in effectifs.items())
        + f". {epoques} époques.", "",
        "| Mesure sur le jeu de test | Valeur |", "| --- | --- |",
        f"| Précision globale (objectif ≥ 90 %) | {100 * precision:.2f} % |",
        f"| Seuil de confiance | {seuil:.2f} |",
        f"| Réponses acceptées au-dessus du seuil | {100 * accepte.mean():.1f} % |",
        f"| Précision des réponses acceptées | {100 * (prediction == y)[accepte].mean():.2f} % |",
        f"| Plantes malades classées saines | {int(manquees.sum())} sur {int(malades.sum())} |",
        f"| ... dont au-dessus du seuil | {int((manquees & accepte).sum())} |",
        f"| Précision sur les trois classes d'olivier | {100 * (prediction == y)[olivier[y]].mean():.2f} % |",
        (f"| Autres plantes refusées (espèces jamais vues : {', '.join(ESPECES_DE_TEST)}) "
         f"| {refusees(fonds['autres']):.1f} % |"),
        f"| Les mêmes, posées sur un papier clair | {refusees(fonds['autres_papier']):.1f} % |",
        f"| Tomate, pomme de terre, poivron sur papier clair | {justes(*fonds['test_papier'])} |",
        f"| Olivier sur table en bois, fond jamais appris | {justes(*fonds['bois'])} |",
        f"| Temps d'inférence ONNX sur processeur (médiane) | {duree_ms:.0f} ms |", "",
        "Toutes les images sont prises sur fond uni, une feuille à la fois. **La précision sur de",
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
    options.add_argument("--olivier", type=Path, required=True)
    options.add_argument("--sortie", type=Path, default=Path(__file__).parent / "modele")
    options.add_argument("--epoques", type=int, default=5)
    options.add_argument("--workers", type=int, default=2)
    o = options.parse_args()
    torch.manual_seed(2027)
    appareil = "cuda" if torch.cuda.is_available() else "cpu"

    classes, parties = separer(o.donnees, o.olivier)
    effectifs = {nom: len(images) for nom, images in parties.items()}
    print(f"{len(classes)} classes, {effectifs}, calcul sur {appareil}", flush=True)

    modele = creer_modele(len(classes)).to(appareil)
    entrainer(modele, parties["train"], len(classes), o.epoques, appareil, o.workers)
    seuil = choisir_seuil(*probabilites(modele, parties["val"], appareil, o.workers))
    p, y = probabilites(modele, parties["test"], appareil, o.workers)
    # Le modèle regarde-t-il la feuille ou le fond ? On remesure avec un autre fond.
    autre = len(classes) - 1
    plantvillage = [(f, c) for f, c in parties["test"] if not classes[c].startswith("Olive")]
    fonds = {
        "autres": probabilites(modele, parties["autres"], appareil, o.workers)[0],
        "autres_papier": probabilites(modele, parties["autres"], appareil, o.workers, 1, autre)[0],
        "test_papier": probabilites(modele, plantvillage, appareil, o.workers, 1),
        "bois": probabilites(modele, parties["bois"], appareil, o.workers),
    }

    o.sortie.mkdir(parents=True, exist_ok=True)
    torch.save(modele.state_dict(), o.sortie / "modele.pt")  # pour reprendre l'apprentissage
    exporter(modele, o.sortie / "modele.onnx")
    duree = verifier_onnx(modele, o.sortie / "modele.onnx", parties["test"])
    precision, texte = rapport(classes, effectifs, o.epoques, p, y, fonds, seuil, duree)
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
