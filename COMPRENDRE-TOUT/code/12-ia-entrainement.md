# Code 12 : l'entraînement de notre IA

Lisez d'abord [le cours sur l'intelligence artificielle](../05-intelligence-artificielle.md). Ces programmes tournent **une fois**, sur un PC ou Google Colab. Ils produisent `modele.onnx`, que le serveur et le téléphone utilisent ensuite.

## Fichiers de cette partie

- [ml/requirements.txt](#f-ml-requirements-txt)
- [ml/modele/modele.json](#f-ml-modele-modele-json)
- [ml/photos_olivier.py](#f-ml-photos-olivier-py)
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
2    "version": "mobilenetv3-20261222d",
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
25    "seuil": 0.85,
26    "precision_test": 0.9905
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

<a id="f-ml-entrainer-py"></a>

## `ml/entrainer.py`

**Rôle.** Tout l'entraînement, du tri des photos au fichier final.

```python
 1  """Entraîne le modèle de diagnostic et l'exporte en ONNX.
 2
 3      python ml/entrainer.py --donnees CHEMIN/PlantVillage-Dataset/raw/color --olivier CHEMIN/olivier
 4
 5  Étapes : liste des images, séparation 70/15/15 par feuille, apprentissage par transfert
 6  (MobileNetV3), choix du seuil sur la validation, mesure sur le test, export.
 7  Résultats dans ml/modele/ : modele.onnx, modele.json et rapport.md.
 8  """
 9  import argparse
10  import json
11  import random
12  import re
13  import time
14  from collections import Counter, defaultdict
15  from datetime import date
16  from pathlib import Path
17
18  import numpy as np
19  import timm
20  import torch
21  from PIL import Image, ImageFilter
22  from torch import nn
23  from torch.utils.data import DataLoader, Dataset
24  from torchvision import transforms as T
25
26  import photos_olivier
```

Mode d'emploi et imports.

```python
28  CULTURES = ("Tomato", "Potato", "Pepper")
29  # Photos d'autres plantes : le modèle apprend à répondre « je ne connais pas ».
30  AUTRE = "Autre"
31  ESPECES_DE_TEST = ("Apple", "Grape", "Strawberry")  # jamais montrées pendant l'apprentissage
32  AUTRES_PAR_CLASSE = 150
33  PART_SUR_PAPIER = 0.3  # photos PlantVillage dont on change le fond pendant l'apprentissage
```

Cultures, classe « Autre » et espèces gardées pour le test.

```python
34  TAILLE = 224
35  MOYENNE, ECART_TYPE = (0.485, 0.456, 0.406), (0.229, 0.224, 0.225)
36  # Poids appris sur ImageNet, publiés par les auteurs de timm.
37  POIDS = ("https://github.com/huggingface/pytorch-image-models/releases/download/"
38           "v0.1-weights/mobilenetv3_large_100_ra-f55367f5.pth")
```

Taille des images, valeurs de normalisation et modèle de départ.

```python
39  SEUIL_MINIMUM = 0.85
40  PRECISION_VOULUE = 0.99
```

Seuil minimum 0,85 et précision voulue 99 %.

```python
43  # ── Données ──────────────────────────────────────────────────────────────────
44  def identifiant_feuille(fichier, feuilles):
45      """Plusieurs photos montrent la même feuille : elles doivent rester ensemble.
46
47      Sinon, le modèle serait testé sur des feuilles déjà vues (fuite de données) et la
48      précision mesurée serait trop belle. leaf-map.json donne la feuille de chaque photo.
49      """
50      nom = fichier.stem.split("___")[-1].lower().replace(" copy", "").strip()
51      classe = fichier.parent.name
52      for entree in feuilles.get(nom, []):
53          if entree.startswith(classe):
54              return entree
55      return f"{classe}:::{fichier.stem}"
```

Retrouve la feuille d'une photo, pour garder ensemble ses différentes photos.

```python
58  def repartir(groupes, numero, graine, parties):
59      """Répartit les groupes d'une classe : 70 % apprentissage, 15 % validation, 15 % test."""
60      cles = sorted(groupes)
61      random.Random(graine + numero).shuffle(cles)
62      total, compte = sum(map(len, groupes.values())), 0
63      for cle in cles:
64          part = compte / total
65          nom = "train" if part < 0.70 else "val" if part < 0.85 else "test"
66          parties[nom] += [(f, numero) for f in groupes[cle]]
67          compte += len(groupes[cle])
```

Mélange les feuilles et répartit 70 / 15 / 15. La graine donne toujours le même mélange : le résultat est reproductible.

```python
70  def separer(dossier, olivier, graine=2027):
71      carte = dossier.parent.parent / "leaf-map.json"
72      feuilles = json.loads(carte.read_text()) if carte.exists() else {}
73      classes = sorted(d.name for d in dossier.iterdir() if d.name.startswith(CULTURES))
74      parties = {"train": [], "val": [], "test": []}
75      for numero, classe in enumerate(classes):
76          groupes = defaultdict(list)
77          for fichier in sorted((dossier / classe).iterdir()):
78              if fichier.suffix.lower() in (".jpg", ".jpeg", ".png"):
79                  groupes[identifiant_feuille(fichier, feuilles)].append(fichier)
80          repartir(groupes, numero, graine, parties)
```

Trie les classes PlantVillage.

```python
81      par_classe, sur_bois = photos_olivier.lister(olivier)
82      for classe, groupes in par_classe.items():
83          repartir(groupes, len(classes), graine, parties)
84          classes.append(classe)
85      ajouter_autres(dossier, parties, len(classes), graine)
86      parties["bois"] = [(f, classes.index(classe)) for f, classe in sur_bois]
87      return [*classes, AUTRE], parties
```

Ajoute l'olivier, les autres plantes et les photos sur bois.

```python
 90  def ajouter_autres(dossier, parties, numero, graine):
 91      """Ajoute d'autres plantes. Le test se fait sur des espèces absentes de l'apprentissage :
 92      c'est la seule façon de savoir si le modèle refuse vraiment ce qu'il ne connaît pas."""
 93      parties["autres"] = []
 94      for sous_dossier in sorted(dossier.iterdir()):
 95          if sous_dossier.name.startswith(CULTURES):
 96              continue
 97          fichiers = sorted(sous_dossier.iterdir())
 98          random.Random(graine).shuffle(fichiers)
 99          images = [(f, numero) for f in fichiers[:AUTRES_PAR_CLASSE]]
100          if sous_dossier.name.startswith(ESPECES_DE_TEST):
101              parties["autres"] += images
102          else:
103              coupure = int(0.85 * len(images))
104              parties["train"] += images[:coupure]
105              parties["val"] += images[coupure:]
```

Ajoute « Autre ». Pomme, vigne et fraise servent uniquement à la mesure.

```python
108  def feuille_detouree(fichier):
109      """PlantVillage fournit chaque feuille sur fond noir, dans raw/segmented."""
110      return (fichier.parents[2] / "segmented" / fichier.parent.name
111              / f"{fichier.stem}_final_masked.jpg")
```

Trouve la version détourée d'une feuille.

```python
114  def poser_sur_papier(fichier, hasard, etirer=False):
115      """Pose une feuille PlantVillage sur un papier clair, comme les photos d'olivier.
116
117      Sinon, le modèle apprendrait « fond blanc = olivier » au lieu de regarder la feuille.
118      etirer : rend la feuille étroite, pour qu'une forme allongée ne suffise pas non plus.
119      """
120      feuille = Image.open(feuille_detouree(fichier)).convert("RGB")
121      masque = Image.fromarray((np.asarray(feuille).max(2) > 25).astype(np.uint8) * 255)
122      masque = masque.filter(ImageFilter.MedianFilter(5))
```

Ouvre la feuille et fabrique un masque : blanc sur la feuille, noir autour.

```python
123      largeur = hasard.uniform(0.3, 1) if etirer else 1
124      taille = hasard.uniform(0.5, 1) * 256
125      dimensions = (max(8, int(taille * largeur)), int(taille))
126      angle = hasard.uniform(0, 360)
127      feuille, masque = (im.resize(dimensions).rotate(angle, expand=True) for im in (feuille, masque))
```

Taille, forme et angle au hasard.

```python
128      # Papier : une teinte claire, un dégradé de lumière et un peu de grain.
129      x, y = np.meshgrid(np.linspace(-1, 1, 256), np.linspace(-1, 1, 256))
130      lumiere = hasard.uniform(165, 235) + hasard.uniform(-25, 25) * x + hasard.uniform(-25, 25) * y
131      grain = np.random.default_rng(hasard.randrange(2**32)).normal(0, 2, (256, 256))
132      teinte = [hasard.uniform(-10, 10) for _ in range(3)]
133      papier = np.stack([lumiere + grain + t for t in teinte], axis=2)
134      papier = Image.fromarray(papier.clip(0, 255).astype(np.uint8))
```

Fabrique un papier clair avec lumière et grain.

```python
135      coin = ((256 - feuille.width) // 2, (256 - feuille.height) // 2)
136      ombre = masque.filter(ImageFilter.GaussianBlur(6)).point(lambda v: v * 0.35)
137      papier.paste((60, 60, 70), (coin[0] + 5, coin[1] + 6), ombre)
138      papier.paste(feuille, coin, masque)
139      return papier
```

Colle une ombre, puis la feuille.

```python
142  class Feuilles(Dataset):
143      """papier : part des photos PlantVillage posées sur un papier clair."""
144
145      def __init__(self, images, transformation, papier=0.0, autre=None):
146          self.images, self.transformation = images, transformation
147          self.papier, self.autre = papier, autre
148
149      def __len__(self):
150          return len(self.images)
```

`Dataset` : la liste des photos vue par PyTorch.

```python
152      def __getitem__(self, i):
153          fichier, classe = self.images[i]
154          # Au test (papier = 1), la même photo donne toujours la même image.
155          hasard = random.Random(i) if self.papier == 1 else random
156          if self.papier and hasard.random() < self.papier and feuille_detouree(fichier).exists():
157              image = poser_sur_papier(fichier, hasard, etirer=classe == self.autre)
158          else:
159              image = Image.open(fichier).convert("RGB")
160          return self.transformation(image), classe
```

Donne la photo numéro i, parfois posée sur du papier.

```python
163  NORMALISER = [T.ToTensor(), T.Normalize(MOYENNE, ECART_TYPE)]
164  # Augmentation : chaque passage montre une version différente de la photo, pour mieux
165  # résister aux photos réelles (cadrage, lumière, flou).
166  APPRENTISSAGE = T.Compose([
167      T.RandomResizedCrop(TAILLE, scale=(0.5, 1)), T.RandomHorizontalFlip(), T.RandomVerticalFlip(),
168      T.ColorJitter(0.3, 0.3, 0.3, 0.03), T.RandomApply([T.GaussianBlur(5)], 0.2), *NORMALISER,
169  ])
```

Augmentation : recadrage, retournement, couleurs et flou au hasard.

```python
170  # Même préparation que dans l'API (backend/core/ia.py) : carré central, puis 224 × 224.
171  EVALUATION = T.Compose([
172      T.Lambda(lambda im: T.functional.center_crop(im, min(im.size))),
173      T.Resize((TAILLE, TAILLE)), *NORMALISER,
174  ])
```

Pour mesurer, aucune modification au hasard : même préparation que l'API.

```python
177  # ── Apprentissage ────────────────────────────────────────────────────────────
178  def creer_modele(nombre_classes):
179      modele = timm.create_model("mobilenetv3_large_100", pretrained=False)
180      modele.load_state_dict(torch.hub.load_state_dict_from_url(POIDS, map_location="cpu"))
181      # Apprentissage par transfert : on garde tout sauf la dernière couche.
182      modele.reset_classifier(nombre_classes)
183      return modele
```

Charge un modèle qui sait déjà reconnaître des formes et remplace sa dernière couche.

```python
186  def entrainer(modele, images, nombre_classes, epoques, appareil, workers):
187      effectifs = Counter(classe for _, classe in images)
188      # Une classe rare (152 pommes de terre saines) pèse plus lourd dans l'erreur.
189      poids = torch.tensor([(len(images) / (nombre_classes * effectifs[c])) ** 0.5
190                            for c in range(nombre_classes)], device=appareil)
191      erreur = nn.CrossEntropyLoss(weight=poids, label_smoothing=0.05)
```

Donne plus de poids aux classes rares. `label_smoothing` évite un modèle trop sûr de lui.

```python
192      donnees = Feuilles(images, APPRENTISSAGE, PART_SUR_PAPIER, autre=nombre_classes - 1)
193      lots = DataLoader(donnees, batch_size=48, shuffle=True, num_workers=workers, drop_last=True)
194      optimiseur = torch.optim.AdamW(modele.parameters(), lr=1e-3, weight_decay=0.02)
195      rythme = torch.optim.lr_scheduler.OneCycleLR(optimiseur, 1e-3, total_steps=epoques * len(lots))
```

Lots de 48 photos, méthode de correction AdamW et vitesse d'apprentissage variable.

```python
196      for epoque in range(epoques):
197          modele.train()
198          debut, somme = time.time(), 0.0
199          for n, (x, y) in enumerate(lots, 1):
200              perte = erreur(modele(x.to(appareil)), y.to(appareil))
```

Pour chaque lot, le modèle répond et on calcule son erreur.

```python
201              optimiseur.zero_grad()
202              perte.backward()
203              optimiseur.step()
204              rythme.step()
205              somme += perte.item()
```

**L'apprentissage tient dans ces lignes** : `backward` calcule d'où vient l'erreur, `step` corrige un peu les poids.

```python
206              if n % 50 == 0:
207                  print(f"époque {epoque + 1}, lot {n}/{len(lots)}, erreur {somme / n:.3f},"
208                        f" {time.time() - debut:.0f} s", flush=True)
```

Affiche la progression.

```python
211  @torch.no_grad()
212  def probabilites(modele, images, appareil, workers, papier=0, autre=None):
213      modele.eval()
214      lots = DataLoader(Feuilles(images, EVALUATION, papier, autre), batch_size=64, num_workers=workers)
215      sorties = [modele(x.to(appareil)).softmax(1).cpu() for x, _ in lots]
216      return torch.cat(sorties).numpy(), np.array([classe for _, classe in images])
```

Fait répondre le modèle sans apprendre. Softmax donne des probabilités.

```python
219  # ── Évaluation ───────────────────────────────────────────────────────────────
220  def choisir_seuil(p, y):
221      """Plus petit seuil (0,85 au moins) dont les réponses acceptées sont justes à 99 % sur la validation."""
222      confiance, juste = p.max(1), p.argmax(1) == y
223      for seuil in np.arange(SEUIL_MINIMUM, 0.96, 0.01):
224          if juste[confiance >= seuil].mean() >= PRECISION_VOULUE:
225              break
226      return round(float(seuil), 2)
```

Cherche le plus petit seuil dont les réponses sont justes à 99 %.

```python
229  def rapport(classes, effectifs, epoques, p, y, fonds, seuil, duree_ms):
230      n, prediction = len(classes), p.argmax(1)
231      matrice = np.zeros((n, n), dtype=int)
232      np.add.at(matrice, (y, prediction), 1)
```

Matrice de confusion : une ligne par vraie classe, une colonne par réponse.

```python
233      saines = np.array([c.endswith("healthy") for c in classes])
234      accepte = p.max(1) >= seuil
235      malades = ~saines[y]
236      manquees = malades & saines[prediction]
237      precision = float((prediction == y).mean())
238      olivier = np.array([c.startswith("Olive") for c in classes])
```

Compte les malades annoncés sains, l'erreur la plus grave.

```python
240      def refusees(q):
241          return 100 * ((q.argmax(1) == n - 1) | (q.max(1) < seuil)).mean()
242
243      def justes(q, vraies):
244          q_accepte = q.max(1) >= seuil
245          return (f"{100 * (q.argmax(1) == vraies)[q_accepte].mean():.1f} % "
246                  f"({100 * q_accepte.mean():.0f} % acceptées)")
```

Pourcentage refusé, et pourcentage juste parmi les réponses acceptées.

```python
248      lignes = [
249          "# Évaluation du modèle", "",
250          f"Entraîné le {date.today():%d/%m/%Y} sur PlantVillage et sur les photos d'olivier d'Uğuz : "
251          + ", ".join(f"{v} images ({k})" for k, v in effectifs.items())
252          + f". {epoques} époques.", "",
253          "| Mesure sur le jeu de test | Valeur |", "| --- | --- |",
254          f"| Précision globale (objectif ≥ 90 %) | {100 * precision:.2f} % |",
255          f"| Seuil de confiance | {seuil:.2f} |",
256          f"| Réponses acceptées au-dessus du seuil | {100 * accepte.mean():.1f} % |",
257          f"| Précision des réponses acceptées | {100 * (prediction == y)[accepte].mean():.2f} % |",
258          f"| Plantes malades classées saines | {int(manquees.sum())} sur {int(malades.sum())} |",
259          f"| ... dont au-dessus du seuil | {int((manquees & accepte).sum())} |",
260          f"| Précision sur les trois classes d'olivier | {100 * (prediction == y)[olivier[y]].mean():.2f} % |",
261          (f"| Autres plantes refusées (espèces jamais vues : {', '.join(ESPECES_DE_TEST)}) "
262           f"| {refusees(fonds['autres']):.1f} % |"),
263          f"| Les mêmes, posées sur un papier clair | {refusees(fonds['autres_papier']):.1f} % |",
264          f"| Tomate, pomme de terre, poivron sur papier clair | {justes(*fonds['test_papier'])} |",
265          f"| Olivier sur table en bois, fond jamais appris | {justes(*fonds['bois'])} |",
266          f"| Temps d'inférence ONNX sur processeur (médiane) | {duree_ms:.0f} ms |", "",
267          "Toutes les images sont prises sur fond uni, une feuille à la fois. **La précision sur de",
268          "vraies photos de champ sera plus faible** : elle reste à mesurer avec les photos du groupe.",
269          "", "## Résultats par classe", "",
270          "| Classe | Précision | Rappel | F1 | Images |", "| --- | --- | --- | --- | --- |",
271      ]
```

Écrit le rapport.

```python
272      for i, classe in enumerate(classes[:-1]):
273          vrais = matrice[i, i]
274          exactitude = vrais / max(1, matrice[:, i].sum())
275          rappel = vrais / max(1, matrice[i].sum())
276          f1 = 2 * exactitude * rappel / max(1e-9, exactitude + rappel)
277          lignes.append(f"| {classe} | {exactitude:.3f} | {rappel:.3f} | {f1:.3f} | {matrice[i].sum()} |")
```

Précision, rappel et F1 de chaque classe.

```python
278      lignes += ["", "## Matrice de confusion", "",
279                 "Une ligne par classe réelle, une colonne par classe prédite (même ordre).", "",
280                 "| Classe réelle | " + " | ".join(str(i + 1) for i in range(n)) + " |",
281                 "| --- |" + " --- |" * n]
282      lignes += [f"| {i + 1}. {c} | " + " | ".join(map(str, matrice[i])) + " |"
283                 for i, c in enumerate(classes[:-1])]
284      return precision, "\n".join(lignes) + "\n"
```

Écrit la matrice.

```python
287  # ── Export ───────────────────────────────────────────────────────────────────
288  def exporter(modele, chemin):
289      modele.eval().cpu()
290      torch.onnx.export(
291          modele, (torch.zeros(1, 3, TAILLE, TAILLE),), chemin, input_names=["image"],
292          output_names=["scores"], dynamo=True, external_data=False,
293      )
```

Exporte en ONNX.

```python
296  def verifier_onnx(modele, chemin, images):
297      """Vérifie que la version ONNX répond comme la version PyTorch. Renvoie la durée médiane."""
298      import onnxruntime
299      session = onnxruntime.InferenceSession(chemin, providers=["CPUExecutionProvider"])
300      durees = []
301      for fichier, _ in random.Random(0).sample(images, 50):
302          x = EVALUATION(Image.open(fichier).convert("RGB"))[None]
303          debut = time.perf_counter()
304          sortie = session.run(None, {"image": x.numpy()})[0]
305          durees.append((time.perf_counter() - debut) * 1000)
306          with torch.no_grad():
307              np.testing.assert_allclose(sortie, modele(x).numpy(), atol=1e-2)
308      return float(np.median(durees))
```

Vérifie sur 50 photos que l'ONNX répond comme l'original, et mesure le temps.

```python
311  def main():
312      options = argparse.ArgumentParser(description=re.split("\n", __doc__)[0])
313      options.add_argument("--donnees", type=Path, required=True)
314      options.add_argument("--olivier", type=Path, required=True)
315      options.add_argument("--sortie", type=Path, default=Path(__file__).parent / "modele")
316      options.add_argument("--epoques", type=int, default=5)
317      options.add_argument("--workers", type=int, default=2)
318      o = options.parse_args()
319      torch.manual_seed(2027)
320      appareil = "cuda" if torch.cuda.is_available() else "cpu"
```

Lit les options de la commande. Utilise la carte graphique si elle existe.

```python
322      classes, parties = separer(o.donnees, o.olivier)
323      effectifs = {nom: len(images) for nom, images in parties.items()}
324      print(f"{len(classes)} classes, {effectifs}, calcul sur {appareil}", flush=True)
325
326      modele = creer_modele(len(classes)).to(appareil)
327      entrainer(modele, parties["train"], len(classes), o.epoques, appareil, o.workers)
328      seuil = choisir_seuil(*probabilites(modele, parties["val"], appareil, o.workers))
329      p, y = probabilites(modele, parties["test"], appareil, o.workers)
```

Trie, entraîne, choisit le seuil sur la **validation** et mesure sur le **test**.

```python
330      # Le modèle regarde-t-il la feuille ou le fond ? On remesure avec un autre fond.
331      autre = len(classes) - 1
332      plantvillage = [(f, c) for f, c in parties["test"] if not classes[c].startswith("Olive")]
333      fonds = {
334          "autres": probabilites(modele, parties["autres"], appareil, o.workers)[0],
335          "autres_papier": probabilites(modele, parties["autres"], appareil, o.workers, 1, autre)[0],
336          "test_papier": probabilites(modele, plantvillage, appareil, o.workers, 1),
337          "bois": probabilites(modele, parties["bois"], appareil, o.workers),
338      }
```

Mesure aussi avec d'autres fonds.

```python
340      o.sortie.mkdir(parents=True, exist_ok=True)
341      exporter(modele, o.sortie / "modele.onnx")
342      duree = verifier_onnx(modele, o.sortie / "modele.onnx", parties["test"])
343      precision, texte = rapport(classes, effectifs, o.epoques, p, y, fonds, seuil, duree)
344      (o.sortie / "rapport.md").write_text(texte, encoding="utf-8")
345      infos = {
346          "version": f"mobilenetv3-{date.today():%Y%m%d}", "classes": classes, "taille": TAILLE,
347          "seuil": seuil, "precision_test": round(precision, 4),
348      }
349      (o.sortie / "modele.json").write_text(
350          json.dumps(infos, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
351      print(texte)
```

Enregistre modèle, rapport et notice.

```python
354  if __name__ == "__main__":
355      main()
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
39      "!apt-get install -qq libarchive-tools\n",
40      "!for f in olivier/*.rar; do bsdtar -xf \"$f\" -C olivier; done\n",
41      "!pip install -q timm onnx onnxscript onnxruntime"
42     ]
43    },
```

Télécharge le code et les photos. `!` exécute une commande Linux.

```text
44    {
45     "cell_type": "code",
46     "metadata": {},
47     "execution_count": null,
48     "outputs": [],
49     "source": [
50      "import torch\n",
51      "print('GPU disponible :', torch.cuda.is_available())"
52     ]
53    },
```

Vérifie la carte graphique.

```text
54    {
55     "cell_type": "code",
56     "metadata": {},
57     "execution_count": null,
58     "outputs": [],
59     "source": [
60      "# Quelques photos, pour voir ce que le modèle va apprendre\n",
61      "import random\n",
62      "from pathlib import Path\n",
63      "import matplotlib.pyplot as plt\n",
64      "from PIL import Image\n",
65      "\n",
66      "classes = [d for d in sorted(Path('photos/raw/color').iterdir())\n",
67      "           if d.name.startswith(('Tomato', 'Potato', 'Pepper'))]\n",
68      "figure, cases = plt.subplots(3, 5, figsize=(15, 9))\n",
69      "for case, classe in zip(cases.flat, classes):\n",
70      "    case.imshow(Image.open(random.choice(list(classe.iterdir()))))\n",
71      "    case.set_title(classe.name[:32], fontsize=8)\n",
72      "    case.axis('off')"
73     ]
74    },
```

Affiche quinze photos.

```text
75    {
76     "cell_type": "code",
77     "metadata": {},
78     "execution_count": null,
79     "outputs": [],
80     "source": [
81      "!python projet/ml/entrainer.py --donnees photos/raw/color --olivier olivier --epoques 5"
82     ]
83    },
```

Lance `entrainer.py`.

```text
84    {
85     "cell_type": "code",
86     "metadata": {},
87     "execution_count": null,
88     "outputs": [],
89     "source": [
90      "from IPython.display import Markdown\n",
91      "Markdown(Path('projet/ml/modele/rapport.md').read_text())"
92     ]
93    },
```

Affiche le rapport.

```text
 94    {
 95     "cell_type": "code",
 96     "metadata": {},
 97     "execution_count": null,
 98     "outputs": [],
 99     "source": [
100      "# Télécharger le résultat, puis copier les trois fichiers dans ml/modele/ du projet\n",
101      "import shutil\n",
102      "from google.colab import files\n",
103      "shutil.make_archive('modele', 'zip', 'projet/ml/modele')\n",
104      "files.download('modele.zip')"
105     ]
106    }
107   ]
108  }
```

Télécharge le résultat.
