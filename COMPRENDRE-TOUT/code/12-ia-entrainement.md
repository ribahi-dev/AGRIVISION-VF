# Code 12 : l'entraînement de notre IA

Lisez d'abord [le cours sur l'intelligence artificielle](../05-intelligence-artificielle.md). Ces programmes tournent **une fois**, sur un PC ou Google Colab. Ils produisent `modele.onnx`, que le serveur et le téléphone utilisent ensuite.

## Fichiers de cette partie

- [ml/requirements.txt](#f-ml-requirements-txt)
- [ml/modele/modele.json](#f-ml-modele-modele-json)
- [ml/photos_olivier.py](#f-ml-photos-olivier-py)
- [ml/photos_web.py](#f-ml-photos-web-py)
- [ml/entrainer.py](#f-ml-entrainer-py)
- [ml/entrainement_colab.ipynb](#f-ml-entrainement-colab-ipynb)

<a id="f-ml-requirements-txt"></a>

## `ml/requirements.txt`

**Rôle.** Bibliothèques Python de l'entraînement.

```text
1  numpy
2  onnx
3  onnxruntime
4  onnxscript
5  Pillow
6  timm
7  torch
8  torchvision
```

Calcul sur tableaux (numpy), format ONNX (onnx, onnxruntime, onnxscript), images (Pillow), modèles déjà entraînés (timm) et réseaux de neurones (torch, torchvision).

<a id="f-ml-modele-modele-json"></a>

## `ml/modele/modele.json`

**Rôle.** La notice du modèle. Le serveur et le téléphone la lisent tous les deux.

```json
1  {
2    "version": "mobilenetv3-20261223",
```

Version, enregistrée avec chaque diagnostic.

```json
 3    "classes": [
 4      "Pepper,_bell___Bacterial_spot",
 5      "Pepper,_bell___healthy",
 6      "Potato___Early_blight",
 7      "Potato___Late_blight",
 8      "Potato___healthy",
 9      "Tomato___Bacterial_spot",
10      "Tomato___Early_blight",
11      "Tomato___Late_blight",
12      "Tomato___Leaf_Mold",
13      "Tomato___Septoria_leaf_spot",
14      "Tomato___Spider_mites Two-spotted_spider_mite",
15      "Tomato___Target_Spot",
16      "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
17      "Tomato___Tomato_mosaic_virus",
18      "Tomato___healthy",
19      "Olive___Aculus_olearius",
20      "Olive___Peacock_spot",
21      "Olive___healthy",
22      "Autre"
23    ],
```

Les 19 classes. **L'ordre compte** : le premier score correspond à la première classe.

```json
24    "taille": 224,
25    "seuil": 0.75,
26    "precision_test": 0.9871
27  }
```

Taille d'image, seuil de confiance et précision mesurée.

<a id="f-ml-photos-olivier-py"></a>

## `ml/photos_olivier.py`

**Rôle.** Nettoie la collection de photos d'olivier.

```python
 1  """Prépare les photos d'olivier (Uğuz et Uysal) pour l'entraînement.
 2
 3  La collection a trois pièges qui donneraient une précision trop belle :
 4  - 84 photos sont en double ;
 5  - chaque feuille est photographiée plusieurs fois de suite, sous plusieurs angles ;
 6  - les photos sur une table en bois montrent presque toujours une feuille saine. Le modèle
 7    apprendrait « bois = saine » : ces photos servent donc seulement au test.
 8  """
 9  import hashlib
10  import re
11  from collections import defaultdict
12  from datetime import datetime
13
14  import numpy as np
15  from PIL import Image
```

Les trois pièges et les imports.

```python
17  SAINE, OEIL_DE_PAON, ACARIEN = (
18      "Olive___healthy", "Olive___Peacock_spot", "Olive___Aculus_olearius")
19  # Les archives train3 et train4 contiennent la suite des photos d'œil de paon.
20  DOSSIERS = {
21      "Healthy": SAINE, "test/Healthy": SAINE,
22      "aculus_olearius": ACARIEN, "test/aculus_olearius": ACARIEN,
23      "test/olive_peacock_spot": OEIL_DE_PAON, "train3": OEIL_DE_PAON, "train4": OEIL_DE_PAON,
24  }
25  PAUSE = 60  # secondes sans photo : on suppose que la feuille a changé
```

Noms des classes et dossier correspondant. Les noms d'origine sont trompeurs, d'où ce tableau.

```python
28  def est_sur_bois(fichier):
29      """Le bord de la photo est nettement plus rouge que bleu."""
30      pixels = np.asarray(Image.open(fichier).convert("RGB").resize((40, 30)), dtype=float)
31      bord = np.concatenate([pixels[:3].reshape(-1, 3), pixels[-3:].reshape(-1, 3),
32                             pixels[:, :3].reshape(-1, 3), pixels[:, -3:].reshape(-1, 3)])
33      rouge, _, bleu = np.median(bord, axis=0)
34      return rouge - bleu > 25
```

Détecte la table en bois : le bord de la photo est nettement plus rouge que bleu. La médiane ignore les pixels étranges.

```python
37  def grouper(fichiers):
38      """Réunit les photos prises à la suite : elles montrent souvent la même feuille."""
39      groupes, datees = defaultdict(list), []
40      for fichier in fichiers:
41          date = re.match(r"IMG_(\d{8}_\d{6})", fichier.name)
42          if date:
43              datees.append((datetime.strptime(date[1], "%Y%m%d_%H%M%S"), fichier))
```

Lit la date dans le nom du fichier.

```python
44          else:  # nom numéroté, comme B-70.JPG : dix numéros voisins restent ensemble
45              prefixe, numero = re.match(r"(\D*)(\d+)", fichier.name).groups()
46              groupes[f"{prefixe.lower()}{int(numero) // 10}"].append(fichier)
```

Sinon, réunit dix numéros voisins.

```python
47      precedente, cle = None, ""
48      for date, fichier in sorted(datees):
49          if precedente is None or (date - precedente).total_seconds() > PAUSE:
50              cle = f"date {date}"
51          groupes[cle].append(fichier)
52          precedente = date
53      return groupes
```

Plus de 60 secondes sans photo : nouvelle feuille, donc nouveau groupe.

```python
56  def lister(dossier):
57      """Renvoie {classe: {groupe: [photos]}} et la liste [(photo, classe)] des photos sur bois."""
58      par_classe, sur_bois, deja_vues = defaultdict(list), [], set()
59      for sous_dossier, classe in DOSSIERS.items():
60          for fichier in sorted((dossier / sous_dossier).iterdir()):
61              if fichier.suffix.lower() not in (".jpg", ".jpeg"):
62                  continue
```

Parcourt les photos.

```python
63              empreinte = hashlib.md5(fichier.read_bytes()).hexdigest()
64              if empreinte in deja_vues:
65                  continue
66              deja_vues.add(empreinte)
```

Calcule une empreinte du fichier : deux copies ont la même empreinte et la deuxième est ignorée.

```python
67              if est_sur_bois(fichier):
68                  sur_bois.append((fichier, classe))
69              else:
70                  par_classe[classe].append(fichier)
71      return {classe: grouper(par_classe[classe]) for classe in sorted(par_classe)}, sur_bois
```

Sépare les photos sur bois, puis groupe les autres.

<a id="f-ml-photos-web-py"></a>

## `ml/photos_web.py`

**Rôle.** Prépare PlantDoc, une collection de vraies photos prises dans des jardins et des champs. Notre premier modèle avait appris seulement en laboratoire : il hésitait devant ces photos.

```python
 1  """Prépare PlantDoc : de vraies photos trouvées sur Internet, prises dans des jardins et des champs.
 2
 3      python ml/photos_web.py CHEMIN/PlantDoc-Dataset CHEMIN/web
 4
 5  Le programme réduit les photos et crée CHEMIN/web/{train,val,test,autres}/CLASSE/*.jpg.
 6  La collection a deux pièges :
 7  - la même photo existe parfois en plusieurs copies : elles restent dans la même partie ;
 8  - certaines copies portent deux maladies différentes : on les retire, car on ne sait pas
 9    laquelle est la bonne.
10  """
11  import random
12  import sys
13  from collections import defaultdict
14  from multiprocessing import Pool
15  from pathlib import Path
16
17  import numpy as np
18  from PIL import Image, ImageOps
```

Explication et imports.

```python
20  AUTRE = "Autre"
21  CLASSES = {
22      "Bell_pepper leaf": "Pepper,_bell___healthy",
23      "Bell_pepper leaf spot": "Pepper,_bell___Bacterial_spot",
24      "Potato leaf early blight": "Potato___Early_blight",
25      "Potato leaf late blight": "Potato___Late_blight",
26      "Tomato Early blight leaf": "Tomato___Early_blight",
27      "Tomato Septoria leaf spot": "Tomato___Septoria_leaf_spot",
28      "Tomato leaf": "Tomato___healthy",
29      "Tomato leaf bacterial spot": "Tomato___Bacterial_spot",
30      "Tomato leaf late blight": "Tomato___Late_blight",
31      "Tomato leaf mosaic virus": "Tomato___Tomato_mosaic_virus",
32      "Tomato leaf yellow virus": "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
33      "Tomato mold leaf": "Tomato___Leaf_Mold",
34      "Tomato two spotted spider mites leaf": "Tomato___Spider_mites Two-spotted_spider_mite",
35  }
```

Traduit les noms de dossiers de PlantDoc vers nos noms de classes. Un dossier absent de la liste devient « Autre ».

```python
36  # Jamais montrées pendant l'apprentissage, comme dans entrainer.py.
37  ESPECES_DE_TEST = ("apple", "grape", "strawberry")
38  COTE = 400  # petit côté des photos réduites
39  ECART = 20  # différences, sur 256, sous lesquelles deux photos sont des copies
```

Espèces gardées pour le test, taille des photos réduites, et tolérance pour dire que deux photos sont des copies.

```python
42  def reduire(fichier):
43      """Renvoie la photo réduite et son empreinte : 256 bits qui résument ses contrastes."""
44      image = Image.open(fichier)
45      image.draft("RGB", (2 * COTE, 2 * COTE))  # lecture rapide des grands JPEG
46      image = ImageOps.exif_transpose(image).convert("RGB")
47      rapport = COTE / min(image.size)
48      if rapport < 1:
49          taille = [round(cote * rapport) for cote in image.size]
50          image = image.resize(taille, Image.Resampling.LANCZOS)
```

Ouvre et réduit une photo. `draft` lit plus vite les grandes images.

```python
51      gris = np.asarray(image.convert("L").resize((17, 16), Image.Resampling.BOX), dtype=int)
52      return image, (gris[:, 1:] > gris[:, :-1]).ravel()
```

**Empreinte** : la photo devient une grille de 17 × 16 gris, et chaque bit dit si une case est plus claire que sa voisine. Une copie recompressée garde presque la même empreinte.

```python
55  def grouper(empreintes):
56      """Réunit les photos presque identiques. Renvoie le numéro de groupe de chaque photo."""
57      e = np.array(empreintes, dtype=np.float32)
58      differences = e @ (1 - e.T)
59      differences += differences.T
60      groupe = np.arange(len(e))
61      for a, b in np.argwhere(np.triu(differences <= ECART, 1)):
62          groupe[groupe == groupe[b]] = groupe[a]
63      return groupe
```

Compare toutes les empreintes deux par deux avec un produit de matrices, puis réunit les copies dans un même groupe.

```python
66  def main(source, sortie):
67      fichiers = sorted(f for partie in ("train", "test") for f in (source / partie).rglob("*")
68                        if f.suffix.lower() in (".jpg", ".jpeg", ".png"))
69      with Pool() as processus:
70          photos = processus.map(reduire, fichiers, chunksize=20)
71      copies = defaultdict(list)
72      for i, groupe in enumerate(grouper([empreinte for _, empreinte in photos])):
73          copies[groupe].append(i)
```

Lit toutes les photos avec plusieurs processus, puis range les copies ensemble.

```python
74      par_dossier, contradictoires = defaultdict(list), 0
75      for indices in copies.values():
76          dossiers = {fichiers[i].parent.name for i in indices}
77          if len(dossiers) > 1:
78              contradictoires += 1
79          else:
80              par_dossier[dossiers.pop()].append(indices[0])
```

Garde une seule photo par groupe. Si les copies portent des maladies différentes, on ne sait pas laquelle est vraie : le groupe est retiré.

```python
81      for dossier, indices in sorted(par_dossier.items()):
82          random.Random(dossier).shuffle(indices)
83          for rang, i in enumerate(indices):
84              part = rang / len(indices)
85              partie = "train" if part < 0.65 else "val" if part < 0.80 else "test"
86              if dossier.lower().startswith(ESPECES_DE_TEST):
87                  partie = "autres"
88              cible = sortie / partie / CLASSES.get(dossier, AUTRE)
89              cible.mkdir(parents=True, exist_ok=True)
90              photos[i][0].save(cible / f"{i}.jpg", quality=92)
```

Mélange et répartit : 65 % pour apprendre, 15 % pour régler, 20 % pour mesurer. Pomme, vigne et fraise servent seulement à la mesure.

```python
91      print(f"{len(fichiers)} photos, {len(copies)} différentes, {contradictoires} contradictoires")
```

Affiche le bilan.

```python
94  if __name__ == "__main__":
95      main(Path(sys.argv[1]), Path(sys.argv[2]))
```

Lance le programme.

<a id="f-ml-entrainer-py"></a>

## `ml/entrainer.py`

**Rôle.** Tout l'entraînement, du tri des photos au fichier final.

```python
 1  """Entraîne le modèle de diagnostic et l'exporte en ONNX.
 2
 3      python ml/entrainer.py --donnees CHEMIN/PlantVillage-Dataset/raw/color \\
 4          --olivier CHEMIN/olivier --web CHEMIN/web
 5
 6  CHEMIN/web est créé par photos_web.py : de vraies photos trouvées sur Internet.
 7  Étapes : liste des images, séparation 70/15/15 par feuille, apprentissage par transfert
 8  (MobileNetV3), choix du seuil sur la validation, mesure sur le test, export.
 9  Résultats dans ml/modele/ : modele.onnx, modele.json et rapport.md.
10  """
11  import argparse
12  import json
13  import random
14  import re
15  import time
16  from collections import Counter, defaultdict
17  from datetime import date
18  from pathlib import Path
19
20  import numpy as np
21  import timm
22  import torch
23  from PIL import Image, ImageFilter
24  from torch import nn
25  from torch.optim.swa_utils import AveragedModel, get_ema_multi_avg_fn
26  from torch.utils.data import DataLoader, Dataset, WeightedRandomSampler
27  from torchvision import transforms as T
28
29  import photos_olivier
```

Mode d'emploi et imports.

```python
31  CULTURES = ("Tomato", "Potato", "Pepper")
32  # Photos d'autres plantes : le modèle apprend à répondre « je ne connais pas ».
33  AUTRE = "Autre"
34  ESPECES_DE_TEST = ("Apple", "Grape", "Strawberry")  # jamais montrées pendant l'apprentissage
35  AUTRES_PAR_CLASSE = 150
36  PART_WEB = 0.45  # photos d'Internet dans chaque lot : peu nombreuses, elles reviennent plus souvent
37  PART_SUR_PAPIER = 0.3  # photos PlantVillage dont on change le fond pendant l'apprentissage
```

Cultures, classe « Autre », espèces gardées pour le test, et deux dosages : 45 % de photos d'Internet, 30 % de feuilles posées sur du papier.

```python
38  TAILLE = 224
39  MOYENNE, ECART_TYPE = (0.485, 0.456, 0.406), (0.229, 0.224, 0.225)
40  # Poids appris sur ImageNet, publiés par les auteurs de timm.
41  POIDS = ("https://github.com/huggingface/pytorch-image-models/releases/download/"
42           "v0.1-weights/mobilenetv3_large_100_ra-f55367f5.pth")
```

Taille des images, valeurs de normalisation et modèle de départ.

```python
43  SEUIL_MINIMUM = 0.5
44  PRECISION_VOULUE = 0.99  # sur les photos de laboratoire
45  # Sur les photos d'Internet, bien plus difficiles. Exiger plus rendrait l'application muette :
46  # elle montre donc aussi les autres maladies possibles.
47  PRECISION_WEB = 0.75
```

Seuil minimum et précisions voulues : 99 % en laboratoire, 75 % sur les photos d'Internet. Exiger davantage ferait répondre « incertain » presque à chaque fois.

```python
50  # ── Données ──────────────────────────────────────────────────────────────────
51  def identifiant_feuille(fichier, feuilles):
52      """Plusieurs photos montrent la même feuille : elles doivent rester ensemble.
53
54      Sinon, le modèle serait testé sur des feuilles déjà vues (fuite de données) et la
55      précision mesurée serait trop belle. leaf-map.json donne la feuille de chaque photo.
56      """
57      nom = fichier.stem.split("___")[-1].lower().replace(" copy", "").strip()
58      classe = fichier.parent.name
59      for entree in feuilles.get(nom, []):
60          if entree.startswith(classe):
61              return entree
62      return f"{classe}:::{fichier.stem}"
```

Retrouve la feuille d'une photo, pour garder ensemble ses différentes photos.

```python
65  def repartir(groupes, numero, graine, parties):
66      """Répartit les groupes d'une classe : 70 % apprentissage, 15 % validation, 15 % test."""
67      cles = sorted(groupes)
68      random.Random(graine + numero).shuffle(cles)
69      total, compte = sum(map(len, groupes.values())), 0
70      for cle in cles:
71          part = compte / total
72          nom = "train" if part < 0.70 else "val" if part < 0.85 else "test"
73          parties[nom] += [(f, numero) for f in groupes[cle]]
74          compte += len(groupes[cle])
```

Mélange les feuilles et répartit 70 / 15 / 15. La graine donne toujours le même mélange : le résultat est reproductible.

```python
77  def separer(dossier, olivier, graine=2027):
78      carte = dossier.parent.parent / "leaf-map.json"
79      feuilles = json.loads(carte.read_text()) if carte.exists() else {}
80      classes = sorted(d.name for d in dossier.iterdir() if d.name.startswith(CULTURES))
81      parties = {"train": [], "val": [], "test": []}
82      for numero, classe in enumerate(classes):
83          groupes = defaultdict(list)
84          for fichier in sorted((dossier / classe).iterdir()):
85              if fichier.suffix.lower() in (".jpg", ".jpeg", ".png"):
86                  groupes[identifiant_feuille(fichier, feuilles)].append(fichier)
87          repartir(groupes, numero, graine, parties)
```

Trie les classes PlantVillage.

```python
88      par_classe, sur_bois = photos_olivier.lister(olivier)
89      for classe, groupes in par_classe.items():
90          repartir(groupes, len(classes), graine, parties)
91          classes.append(classe)
92      ajouter_autres(dossier, parties, len(classes), graine)
93      parties["bois"] = [(f, classes.index(classe)) for f, classe in sur_bois]
94      return [*classes, AUTRE], parties
```

Ajoute l'olivier, les autres plantes et les photos sur bois.

```python
 97  def ajouter_autres(dossier, parties, numero, graine):
 98      """Ajoute d'autres plantes. Le test se fait sur des espèces absentes de l'apprentissage :
 99      c'est la seule façon de savoir si le modèle refuse vraiment ce qu'il ne connaît pas."""
100      parties["autres"] = []
101      for sous_dossier in sorted(dossier.iterdir()):
102          if sous_dossier.name.startswith(CULTURES):
103              continue
104          fichiers = sorted(sous_dossier.iterdir())
105          random.Random(graine).shuffle(fichiers)
106          images = [(f, numero) for f in fichiers[:AUTRES_PAR_CLASSE]]
107          if sous_dossier.name.startswith(ESPECES_DE_TEST):
108              parties["autres"] += images
109          else:
110              coupure = int(0.85 * len(images))
111              parties["train"] += images[:coupure]
112              parties["val"] += images[coupure:]
```

Ajoute « Autre ». Pomme, vigne et fraise servent uniquement à la mesure.

```python
115  def lister_web(dossier, classes):
116      """Photos d'Internet, déjà séparées par photos_web.py : {partie: [(photo, numéro)]}."""
117      return {partie.name: [(f, classes.index(classe.name)) for classe in sorted(partie.iterdir())
118                            for f in sorted(classe.iterdir())]
119              for partie in dossier.iterdir()}
```

Lit les photos d'Internet, déjà rangées par `photos_web.py`.

```python
122  def feuille_detouree(fichier):
123      """PlantVillage fournit chaque feuille sur fond noir, dans raw/segmented."""
124      return (fichier.parents[2] / "segmented" / fichier.parent.name
125              / f"{fichier.stem}_final_masked.jpg")
```

Trouve la version détourée d'une feuille.

```python
128  def poser_sur_papier(fichier, hasard, etirer=False):
129      """Pose une feuille PlantVillage sur un papier clair, comme les photos d'olivier.
130
131      Sinon, le modèle apprendrait « fond blanc = olivier » au lieu de regarder la feuille.
132      etirer : rend la feuille étroite, pour qu'une forme allongée ne suffise pas non plus.
133      """
134      feuille = Image.open(feuille_detouree(fichier)).convert("RGB")
135      masque = Image.fromarray((np.asarray(feuille).max(2) > 25).astype(np.uint8) * 255)
136      masque = masque.filter(ImageFilter.MedianFilter(5))
```

Ouvre la feuille et fabrique un masque : blanc sur la feuille, noir autour.

```python
137      largeur = hasard.uniform(0.3, 1) if etirer else 1
138      taille = hasard.uniform(0.5, 1) * 256
139      dimensions = (max(8, int(taille * largeur)), int(taille))
140      angle = hasard.uniform(0, 360)
141      feuille, masque = (im.resize(dimensions).rotate(angle, expand=True) for im in (feuille, masque))
```

Taille, forme et angle au hasard.

```python
142      # Papier : une teinte claire, un dégradé de lumière et un peu de grain.
143      x, y = np.meshgrid(np.linspace(-1, 1, 256), np.linspace(-1, 1, 256))
144      lumiere = hasard.uniform(165, 235) + hasard.uniform(-25, 25) * x + hasard.uniform(-25, 25) * y
145      grain = np.random.default_rng(hasard.randrange(2**32)).normal(0, 2, (256, 256))
146      teinte = [hasard.uniform(-10, 10) for _ in range(3)]
147      papier = np.stack([lumiere + grain + t for t in teinte], axis=2)
148      papier = Image.fromarray(papier.clip(0, 255).astype(np.uint8))
```

Fabrique un papier clair avec lumière et grain.

```python
149      coin = ((256 - feuille.width) // 2, (256 - feuille.height) // 2)
150      ombre = masque.filter(ImageFilter.GaussianBlur(6)).point(lambda v: v * 0.35)
151      papier.paste((60, 60, 70), (coin[0] + 5, coin[1] + 6), ombre)
152      papier.paste(feuille, coin, masque)
153      return papier
```

Colle une ombre, puis la feuille.

```python
156  class Feuilles(Dataset):
157      """papier : part des photos PlantVillage posées sur un papier clair."""
158
159      def __init__(self, images, transformation, papier=0.0, autre=None):
160          self.images, self.transformation = images, transformation
161          self.papier, self.autre = papier, autre
162
163      def __len__(self):
164          return len(self.images)
```

`Dataset` : la liste des photos vue par PyTorch.

```python
166      def __getitem__(self, i):
167          fichier, classe = self.images[i]
168          # Au test (papier = 1), la même photo donne toujours la même image.
169          hasard = random.Random(i) if self.papier == 1 else random
170          if self.papier and hasard.random() < self.papier and feuille_detouree(fichier).exists():
171              image = poser_sur_papier(fichier, hasard, etirer=classe == self.autre)
172          else:
173              image = Image.open(fichier).convert("RGB")
174          return self.transformation(image), classe
```

Donne la photo numéro i, parfois posée sur du papier.

```python
177  NORMALISER = [T.ToTensor(), T.Normalize(MOYENNE, ECART_TYPE)]
178  # Augmentation : chaque passage montre une version différente de la photo, pour mieux
179  # résister aux photos réelles (cadrage, lumière, flou).
180  APPRENTISSAGE = T.Compose([
181      T.RandomResizedCrop(TAILLE, scale=(0.5, 1)), T.RandomHorizontalFlip(), T.RandomVerticalFlip(),
182      T.ColorJitter(0.3, 0.3, 0.3, 0.03), T.RandomApply([T.GaussianBlur(5)], 0.2), *NORMALISER,
183  ])
```

Augmentation : recadrage, retournement, couleurs et flou au hasard.

```python
184  # Même préparation que dans l'API (backend/core/ia.py) : carré central, puis 224 × 224.
185  EVALUATION = T.Compose([
186      T.Lambda(lambda im: T.functional.center_crop(im, min(im.size))),
187      T.Resize((TAILLE, TAILLE)), *NORMALISER,
188  ])
```

Pour mesurer, aucune modification au hasard : même préparation que l'API.

```python
191  # ── Apprentissage ────────────────────────────────────────────────────────────
192  def creer_modele(nombre_classes):
193      modele = timm.create_model("mobilenetv3_large_100", pretrained=False)
194      modele.load_state_dict(torch.hub.load_state_dict_from_url(POIDS, map_location="cpu"))
195      # Apprentissage par transfert : on garde tout sauf la dernière couche.
196      modele.reset_classifier(nombre_classes)
197      return modele
```

Charge un modèle qui sait déjà reconnaître des formes et remplace sa dernière couche.

```python
200  def tirage(labo, web, nombre):
201      """Choisit les photos de chaque époque : PART_WEB vient d'Internet. Une classe rare
202      (152 pommes de terre saines) est montrée plus souvent."""
203      poids = []
204      for images, part in ((labo, 1 - PART_WEB), (web, PART_WEB)):
205          effectifs = Counter(classe for _, classe in images)
206          bruts = np.array([effectifs[classe] ** -0.5 for _, classe in images])
207          poids.append(part * bruts / bruts.sum())
208      return WeightedRandomSampler(np.concatenate(poids), nombre)
```

Choisit les photos à montrer. Il y a dix fois moins de photos d'Internet que de laboratoire : sans ce tirage, le modèle les verrait à peine. La puissance `-0.5` montre plus souvent les classes rares, sans exagérer.

```python
211  def entrainer(modele, labo, web, autre, o, appareil):
212      """Renvoie la moyenne des derniers états du modèle : elle est plus stable que le dernier."""
213      erreur = nn.CrossEntropyLoss(label_smoothing=0.05)
214      donnees = Feuilles(labo + web, APPRENTISSAGE, PART_SUR_PAPIER, autre)
215      lots = DataLoader(donnees, batch_size=48, sampler=tirage(labo, web, o.photos),
216                        num_workers=o.workers, drop_last=True)
217      optimiseur = torch.optim.AdamW(modele.parameters(), lr=1e-3, weight_decay=0.02)
218      rythme = torch.optim.lr_scheduler.OneCycleLR(
219          optimiseur, 1e-3, total_steps=o.epoques * len(lots))
```

Prépare l'erreur à réduire (`label_smoothing` évite un modèle trop sûr de lui), les lots de 48 photos, la méthode de correction AdamW et une vitesse d'apprentissage variable.

```python
220      moyenne = AveragedModel(modele, multi_avg_fn=get_ema_multi_avg_fn(0.998), use_buffers=True)
```

Garde une **moyenne** des états successifs du modèle : elle est plus stable que le dernier.

```python
221      for epoque in range(o.epoques):
222          modele.train()
223          debut, somme = time.time(), 0.0
224          for n, (x, y) in enumerate(lots, 1):
225              perte = erreur(modele(x.to(appareil)), y.to(appareil))
```

Pour chaque lot, le modèle répond et on calcule son erreur.

```python
226              optimiseur.zero_grad()
227              perte.backward()
228              optimiseur.step()
229              rythme.step()
230              moyenne.update_parameters(modele)
231              somme += perte.item()
```

**L'apprentissage tient dans ces lignes** : `backward` calcule d'où vient l'erreur, `step` corrige un peu les poids, puis la moyenne est mise à jour.

```python
232              if n % 50 == 0:
233                  print(f"époque {epoque + 1}, lot {n}/{len(lots)}, erreur {somme / n:.3f},"
234                        f" {time.time() - debut:.0f} s", flush=True)
235      return moyenne.module
```

Affiche la progression, puis renvoie la moyenne.

```python
238  @torch.no_grad()
239  def probabilites(modele, images, appareil, workers, papier=0, autre=None):
240      modele.eval()
241      lots = DataLoader(Feuilles(images, EVALUATION, papier, autre), batch_size=64, num_workers=workers)
242      sorties = [modele(x.to(appareil)).softmax(1).cpu() for x, _ in lots]
243      return torch.cat(sorties).numpy(), np.array([classe for _, classe in images])
```

Fait répondre le modèle sans apprendre. Softmax donne des probabilités.

```python
246  # ── Évaluation ───────────────────────────────────────────────────────────────
247  def donne_reponse(p, seuil):
248      """L'application répond si le modèle est assez sûr et ne dit pas « Autre » (dernière classe)."""
249      return (p.max(1) >= seuil) & (p.argmax(1) != p.shape[1] - 1)
```

Règle de l'application : répondre seulement si le modèle est assez sûr et ne dit pas « Autre ».

```python
252  def choisir_seuil(labo, web):
253      """Plus petit seuil qui atteint les deux précisions voulues sur la validation."""
254      for seuil in np.arange(SEUIL_MINIMUM, 0.96, 0.01):
255          justes = [(p.argmax(1) == y)[donne_reponse(p, seuil)].mean() for p, y in (labo, web)]
256          if justes[0] >= PRECISION_VOULUE and justes[1] >= PRECISION_WEB:
257              break
258      return round(float(seuil), 2)
```

Cherche le plus petit seuil qui atteint les deux précisions voulues.

```python
261  def rapport(classes, effectifs, epoques, p, y, fonds, seuil, duree_ms):
262      n, prediction = len(classes), p.argmax(1)
263      matrice = np.zeros((n, n), dtype=int)
264      np.add.at(matrice, (y, prediction), 1)
```

Matrice de confusion : une ligne par vraie classe, une colonne par réponse.

```python
265      saines = np.array([c.endswith("healthy") for c in classes])
266      accepte = p.max(1) >= seuil
267      malades = ~saines[y]
268      manquees = malades & saines[prediction]
269      precision = float((prediction == y).mean())
270      olivier = np.array([c.startswith("Olive") for c in classes])
```

Compte les malades annoncés sains, l'erreur la plus grave.

```python
272      def refusees(q):
273          return 100 * ((q.argmax(1) == n - 1) | (q.max(1) < seuil)).mean()
274
275      web, y_web = fonds["web"]
276      connues = y_web != n - 1  # photos d'Internet de tomate, pomme de terre et poivron
277      repond, juste_web = donne_reponse(web, seuil), web.argmax(1) == y_web
278      trois = web[:, :-1].argsort(1)[:, -3:]  # sans « Autre »
279      parmi_trois = (trois == y_web[:, None]).any(1)[connues].mean()
280      malades_web = connues & ~saines[y_web]
281
282      def justes(q, vraies):
283          q_accepte = q.max(1) >= seuil
284          return (f"{100 * (q.argmax(1) == vraies)[q_accepte].mean():.1f} % "
285                  f"({100 * q_accepte.mean():.0f} % acceptées)")
```

Prépare les mesures : pourcentage refusé, réponses justes, photos d'Internet.

```python
287      lignes = [
288          "# Évaluation du modèle", "",
289          f"Entraîné le {date.today():%d/%m/%Y} sur PlantVillage, les photos d'olivier d'Uğuz et PlantDoc : "
290          + ", ".join(f"{v} images ({k})" for k, v in effectifs.items())
291          + f". {epoques} époques.", "",
292          "## Photos trouvées sur Internet (PlantDoc)", "",
293          "C'est la mesure la plus proche d'un usage réel : jardins, champs, plusieurs feuilles.", "",
294          "| Mesure sur des photos jamais vues | Valeur |", "| --- | --- |",
295          f"| Photos de tomate, pomme de terre et poivron | {connues.sum()} |",
296          f"| Bonne maladie en première position | {100 * juste_web[connues].mean():.0f} % |",
297          f"| Bonne réponse parmi les trois plus probables | {100 * parmi_trois:.0f} % |",
298          f"| L'application donne une réponse | {100 * repond[connues].mean():.0f} % |",
299          f"| ... et cette réponse est juste | {100 * juste_web[connues & repond].mean():.0f} % |",
300          (f"| Plantes malades annoncées saines | {int((malades_web & repond & saines[web.argmax(1)]).sum())}"
301           f" sur {int(malades_web.sum())} |"),
302          f"| Autres plantes refusées | {100 * (~repond[~connues]).mean():.0f} % |",
303          (f"| Espèces jamais vues refusées ({', '.join(ESPECES_DE_TEST)}) "
304           f"| {100 * (~donne_reponse(fonds['autres_web'], seuil)).mean():.0f} % |"),
305          "", "## Photos de laboratoire", "",
306          "| Mesure sur le jeu de test | Valeur |", "| --- | --- |",
307          f"| Précision globale (objectif ≥ 90 %) | {100 * precision:.2f} % |",
308          f"| Seuil de confiance | {seuil:.2f} |",
309          f"| Réponses acceptées au-dessus du seuil | {100 * accepte.mean():.1f} % |",
310          f"| Précision des réponses acceptées | {100 * (prediction == y)[accepte].mean():.2f} % |",
311          f"| Plantes malades classées saines | {int(manquees.sum())} sur {int(malades.sum())} |",
312          f"| ... dont au-dessus du seuil | {int((manquees & accepte).sum())} |",
313          f"| Précision sur les trois classes d'olivier | {100 * (prediction == y)[olivier[y]].mean():.2f} % |",
314          (f"| Autres plantes refusées (espèces jamais vues : {', '.join(ESPECES_DE_TEST)}) "
315           f"| {refusees(fonds['autres']):.1f} % |"),
316          f"| Les mêmes, posées sur un papier clair | {refusees(fonds['autres_papier']):.1f} % |",
317          f"| Tomate, pomme de terre, poivron sur papier clair | {justes(*fonds['test_papier'])} |",
318          f"| Olivier sur table en bois, fond jamais appris | {justes(*fonds['bois'])} |",
319          f"| Temps d'inférence ONNX sur processeur (médiane) | {duree_ms:.0f} ms |", "",
320          "Ces images sont prises sur fond uni, une feuille à la fois : le résultat y est bien meilleur que",
321          "dans un jardin. Une mesure avec les photos du groupe reste à faire.",
322          "", "## Résultats par classe (laboratoire)", "",
323          "| Classe | Précision | Rappel | F1 | Images |", "| --- | --- | --- | --- | --- |",
324      ]
```

Écrit le rapport. Les photos d'Internet passent en premier : c'est la mesure la plus honnête.

```python
325      for i, classe in enumerate(classes[:-1]):
326          vrais = matrice[i, i]
327          exactitude = vrais / max(1, matrice[:, i].sum())
328          rappel = vrais / max(1, matrice[i].sum())
329          f1 = 2 * exactitude * rappel / max(1e-9, exactitude + rappel)
330          lignes.append(f"| {classe} | {exactitude:.3f} | {rappel:.3f} | {f1:.3f} | {matrice[i].sum()} |")
```

Précision, rappel et F1 de chaque classe.

```python
331      lignes += ["", "## Matrice de confusion", "",
332                 "Une ligne par classe réelle, une colonne par classe prédite (même ordre).", "",
333                 "| Classe réelle | " + " | ".join(str(i + 1) for i in range(n)) + " |",
334                 "| --- |" + " --- |" * n]
335      lignes += [f"| {i + 1}. {c} | " + " | ".join(map(str, matrice[i])) + " |"
336                 for i, c in enumerate(classes[:-1])]
337      return precision, "\n".join(lignes) + "\n"
```

Écrit la matrice.

```python
340  # ── Export ───────────────────────────────────────────────────────────────────
341  def exporter(modele, chemin):
342      modele.eval().cpu()
343      torch.onnx.export(
344          modele, (torch.zeros(1, 3, TAILLE, TAILLE),), chemin, input_names=["image"],
345          output_names=["scores"], dynamo=True, external_data=False,
346      )
```

Exporte en ONNX.

```python
349  def verifier_onnx(modele, chemin, images):
350      """Vérifie que la version ONNX répond comme la version PyTorch. Renvoie la durée médiane."""
351      import onnxruntime
352      session = onnxruntime.InferenceSession(chemin, providers=["CPUExecutionProvider"])
353      durees = []
354      for fichier, _ in random.Random(0).sample(images, 50):
355          x = EVALUATION(Image.open(fichier).convert("RGB"))[None]
356          debut = time.perf_counter()
357          sortie = session.run(None, {"image": x.numpy()})[0]
358          durees.append((time.perf_counter() - debut) * 1000)
359          with torch.no_grad():
360              np.testing.assert_allclose(sortie, modele(x).numpy(), atol=1e-2)
361      return float(np.median(durees))
```

Vérifie sur 50 photos que l'ONNX répond comme l'original, et mesure le temps.

```python
364  def main():
365      options = argparse.ArgumentParser(description=re.split("\n", __doc__)[0])
366      options.add_argument("--donnees", type=Path, required=True)
367      options.add_argument("--olivier", type=Path, required=True)
368      options.add_argument("--web", type=Path, required=True)
369      options.add_argument("--sortie", type=Path, default=Path(__file__).parent / "modele")
370      options.add_argument("--epoques", type=int, default=8)
371      options.add_argument("--photos", type=int, default=14000, help="photos par époque")
372      options.add_argument("--poids", type=Path,
373                           help="refaire les mesures d'un modele.pt, sans réapprendre")
374      options.add_argument("--workers", type=int, default=2)
375      o = options.parse_args()
376      torch.manual_seed(2027)
377      appareil = "cuda" if torch.cuda.is_available() else "cpu"
378
```

Lit les options de la commande. `--poids` refait les mesures sans tout réapprendre.

```python
379      classes, parties = separer(o.donnees, o.olivier)
380      web = lister_web(o.web, classes)
381      effectifs = {nom: len(images) for nom, images in parties.items()}
382      effectifs |= {f"{nom}, Internet": len(images) for nom, images in web.items()}
383      print(f"{len(classes)} classes, {effectifs}, calcul sur {appareil}", flush=True)
384
385      modele = creer_modele(len(classes)).to(appareil)
386      autre = len(classes) - 1
387      if o.poids:
388          modele.load_state_dict(torch.load(o.poids, map_location=appareil, weights_only=True))
389      else:
390          modele = entrainer(modele, parties["train"], web["train"], autre, o, appareil)
391      o.sortie.mkdir(parents=True, exist_ok=True)
392      torch.save(modele.state_dict(), o.sortie / "modele.pt")
393      seuil = choisir_seuil(probabilites(modele, parties["val"], appareil, o.workers),
394                            probabilites(modele, web["val"], appareil, o.workers))
395      p, y = probabilites(modele, parties["test"], appareil, o.workers)
```

Trie, entraîne, enregistre, choisit le seuil sur la **validation** et mesure sur le **test**.

```python
396      # Le modèle regarde-t-il la feuille ou le fond ? On remesure avec un autre fond.
397      plantvillage = [(f, c) for f, c in parties["test"] if not classes[c].startswith("Olive")]
398      fonds = {
399          "autres": probabilites(modele, parties["autres"], appareil, o.workers)[0],
400          "autres_papier": probabilites(modele, parties["autres"], appareil, o.workers, 1, autre)[0],
401          "test_papier": probabilites(modele, plantvillage, appareil, o.workers, 1),
402          "web": probabilites(modele, web["test"], appareil, o.workers),
403          "autres_web": probabilites(modele, web["autres"], appareil, o.workers)[0],
404          "bois": probabilites(modele, parties["bois"], appareil, o.workers),
405      }
```

Mesure aussi avec d'autres fonds, puis sur les photos d'Internet jamais vues.

```python
407      exporter(modele, o.sortie / "modele.onnx")
408      duree = verifier_onnx(modele, o.sortie / "modele.onnx", parties["test"])
409      precision, texte = rapport(classes, effectifs, o.epoques, p, y, fonds, seuil, duree)
410      (o.sortie / "rapport.md").write_text(texte, encoding="utf-8")
411      infos = {
412          "version": f"mobilenetv3-{date.today():%Y%m%d}", "classes": classes, "taille": TAILLE,
413          "seuil": seuil, "precision_test": round(precision, 4),
414      }
415      (o.sortie / "modele.json").write_text(
416          json.dumps(infos, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
417      print(texte)
```

Enregistre modèle, rapport et notice.

```python
420  if __name__ == "__main__":
421      main()
```

Lance le programme.

<a id="f-ml-entrainement-colab-ipynb"></a>

## `ml/entrainement_colab.ipynb`

**Rôle.** Le même entraînement dans Google Colab, avec une carte graphique gratuite. Un notebook est un fichier JSON : le code se trouve dans les listes `source`.

```text
 1  {
 2   "nbformat": 4,
 3   "nbformat_minor": 4,
 4   "metadata": {
 5    "accelerator": "GPU",
 6    "colab": {
 7     "provenance": []
 8    },
 9    "kernelspec": {
10     "name": "python3",
11     "display_name": "Python 3"
12    },
13    "language_info": {
14     "name": "python"
15    }
16   },
17   "cells": [
18    {
19     "cell_type": "markdown",
20     "metadata": {},
21     "source": [
22      "# AgriVision Maroc : entraîner le modèle\n",
23      "\n",
24      "Avant de commencer : **Exécution > Modifier le type d'exécution > GPU**.\n",
25      "\n",
26      "Le programme est `ml/entrainer.py`. Son fonctionnement est expliqué dans `ml/README.md`."
27     ]
28    },
```

Réglages et texte d'introduction.

```text
29    {
30     "cell_type": "code",
31     "metadata": {},
32     "execution_count": null,
33     "outputs": [],
34     "source": [
35      "# Le code du projet et les photos (plusieurs minutes)\n",
36      "!git clone --depth 1 https://github.com/ribahi-dev/PROJET-DEV-MOBILE-V1.git projet\n",
37      "!git clone --depth 1 https://github.com/spMohanty/PlantVillage-Dataset.git photos\n",
38      "!git clone --depth 1 https://github.com/sinanuguz/CNN_olive_dataset.git olivier\n",
39      "!git clone --depth 1 https://github.com/pratikkayal/PlantDoc-Dataset.git plantdoc\n",
40      "!apt-get install -qq libarchive-tools\n",
41      "!for f in olivier/*.rar; do bsdtar -xf \"$f\" -C olivier; done\n",
42      "!pip install -q timm onnx onnxscript onnxruntime\n",
43      "!python projet/ml/photos_web.py plantdoc web"
44     ]
45    },
```

Télécharge le code et les photos. `!` exécute une commande Linux.

```text
46    {
47     "cell_type": "code",
48     "metadata": {},
49     "execution_count": null,
50     "outputs": [],
51     "source": [
52      "import torch\n",
53      "print('GPU disponible :', torch.cuda.is_available())"
54     ]
55    },
```

Vérifie la carte graphique.

```text
56    {
57     "cell_type": "code",
58     "metadata": {},
59     "execution_count": null,
60     "outputs": [],
61     "source": [
62      "# Quelques photos, pour voir ce que le modèle va apprendre\n",
63      "import random\n",
64      "from pathlib import Path\n",
65      "import matplotlib.pyplot as plt\n",
66      "from PIL import Image\n",
67      "\n",
68      "classes = [d for d in sorted(Path('photos/raw/color').iterdir())\n",
69      "           if d.name.startswith(('Tomato', 'Potato', 'Pepper'))]\n",
70      "figure, cases = plt.subplots(3, 5, figsize=(15, 9))\n",
71      "for case, classe in zip(cases.flat, classes):\n",
72      "    case.imshow(Image.open(random.choice(list(classe.iterdir()))))\n",
73      "    case.set_title(classe.name[:32], fontsize=8)\n",
74      "    case.axis('off')"
75     ]
76    },
```

Affiche quinze photos.

```text
77    {
78     "cell_type": "code",
79     "metadata": {},
80     "execution_count": null,
81     "outputs": [],
82     "source": [
83      "!python projet/ml/entrainer.py --donnees photos/raw/color --olivier olivier --web web"
84     ]
85    },
```

Lance `entrainer.py`.

```text
86    {
87     "cell_type": "code",
88     "metadata": {},
89     "execution_count": null,
90     "outputs": [],
91     "source": [
92      "from IPython.display import Markdown\n",
93      "Markdown(Path('projet/ml/modele/rapport.md').read_text())"
94     ]
95    },
```

Affiche le rapport.

```text
 96    {
 97     "cell_type": "code",
 98     "metadata": {},
 99     "execution_count": null,
100     "outputs": [],
101     "source": [
102      "# Télécharger le résultat, puis copier les trois fichiers dans ml/modele/ du projet\n",
103      "import shutil\n",
104      "from google.colab import files\n",
105      "shutil.make_archive('modele', 'zip', 'projet/ml/modele')\n",
106      "files.download('modele.zip')"
107     ]
108    }
109   ]
110  }
```

Télécharge le résultat.
