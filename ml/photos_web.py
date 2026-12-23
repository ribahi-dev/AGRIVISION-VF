"""Prépare PlantDoc : de vraies photos trouvées sur Internet, prises dans des jardins et des champs.

    python ml/photos_web.py CHEMIN/PlantDoc-Dataset CHEMIN/web

Le programme réduit les photos et crée CHEMIN/web/{train,val,test,autres}/CLASSE/*.jpg.
La collection a deux pièges :
- la même photo existe parfois en plusieurs copies : elles restent dans la même partie ;
- certaines copies portent deux maladies différentes : on les retire, car on ne sait pas
  laquelle est la bonne.
"""
import random
import sys
from collections import defaultdict
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

AUTRE = "Autre"
CLASSES = {
    "Bell_pepper leaf": "Pepper,_bell___healthy",
    "Bell_pepper leaf spot": "Pepper,_bell___Bacterial_spot",
    "Potato leaf early blight": "Potato___Early_blight",
    "Potato leaf late blight": "Potato___Late_blight",
    "Tomato Early blight leaf": "Tomato___Early_blight",
    "Tomato Septoria leaf spot": "Tomato___Septoria_leaf_spot",
    "Tomato leaf": "Tomato___healthy",
    "Tomato leaf bacterial spot": "Tomato___Bacterial_spot",
    "Tomato leaf late blight": "Tomato___Late_blight",
    "Tomato leaf mosaic virus": "Tomato___Tomato_mosaic_virus",
    "Tomato leaf yellow virus": "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    "Tomato mold leaf": "Tomato___Leaf_Mold",
    "Tomato two spotted spider mites leaf": "Tomato___Spider_mites Two-spotted_spider_mite",
}
# Jamais montrées pendant l'apprentissage, comme dans entrainer.py.
ESPECES_DE_TEST = ("apple", "grape", "strawberry")
COTE = 400  # petit côté des photos réduites
ECART = 20  # différences, sur 256, sous lesquelles deux photos sont des copies


def reduire(fichier):
    """Renvoie la photo réduite et son empreinte : 256 bits qui résument ses contrastes."""
    image = Image.open(fichier)
    image.draft("RGB", (2 * COTE, 2 * COTE))  # lecture rapide des grands JPEG
    image = ImageOps.exif_transpose(image).convert("RGB")
    rapport = COTE / min(image.size)
    if rapport < 1:
        taille = [round(cote * rapport) for cote in image.size]
        image = image.resize(taille, Image.Resampling.LANCZOS)
    gris = np.asarray(image.convert("L").resize((17, 16), Image.Resampling.BOX), dtype=int)
    return image, (gris[:, 1:] > gris[:, :-1]).ravel()


def grouper(empreintes):
    """Réunit les photos presque identiques. Renvoie le numéro de groupe de chaque photo."""
    e = np.array(empreintes, dtype=np.float32)
    differences = e @ (1 - e.T)
    differences += differences.T
    groupe = np.arange(len(e))
    for a, b in np.argwhere(np.triu(differences <= ECART, 1)):
        groupe[groupe == groupe[b]] = groupe[a]
    return groupe


def main(source, sortie):
    fichiers = sorted(f for partie in ("train", "test") for f in (source / partie).rglob("*")
                      if f.suffix.lower() in (".jpg", ".jpeg", ".png"))
    with Pool() as processus:
        photos = processus.map(reduire, fichiers, chunksize=20)
    copies = defaultdict(list)
    for i, groupe in enumerate(grouper([empreinte for _, empreinte in photos])):
        copies[groupe].append(i)
    par_dossier, contradictoires = defaultdict(list), 0
    for indices in copies.values():
        dossiers = {fichiers[i].parent.name for i in indices}
        if len(dossiers) > 1:
            contradictoires += 1
        else:
            par_dossier[dossiers.pop()].append(indices[0])
    for dossier, indices in sorted(par_dossier.items()):
        random.Random(dossier).shuffle(indices)
        for rang, i in enumerate(indices):
            part = rang / len(indices)
            partie = "train" if part < 0.65 else "val" if part < 0.80 else "test"
            if dossier.lower().startswith(ESPECES_DE_TEST):
                partie = "autres"
            cible = sortie / partie / CLASSES.get(dossier, AUTRE)
            cible.mkdir(parents=True, exist_ok=True)
            photos[i][0].save(cible / f"{i}.jpg", quality=92)
    print(f"{len(fichiers)} photos, {len(copies)} différentes, {contradictoires} contradictoires")


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
