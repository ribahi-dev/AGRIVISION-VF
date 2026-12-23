# Modèle d'IA

`entrainer.py` apprend à reconnaître 14 maladies et 4 plantes saines (tomate, pomme de terre, poivron, olivier), et à dire « autre plante », puis crée le fichier que
l'API utilise.

| Fichier de `modele/` | Contenu |
| --- | --- |
| `modele.onnx` | Le modèle |
| `modele.json` | Classes, seuil de confiance, version, précision |
| `rapport.md` | Résultats détaillés sur le jeu de test |

Si `modele.onnx` est absent, l'API donne un résultat simulé et l'application le signale.

## Refaire l'entraînement

**Sur Google Colab (gratuit, plus rapide).** Ouvrir `entrainement_colab.ipynb` dans Colab, choisir
*Exécution > Modifier le type d'exécution > GPU*, puis tout exécuter.

**Sur un PC.** Prévoir un peu plus d'une heure avec un processeur 4 cœurs.

```bash
pip install -r ml/requirements.txt
git clone --depth 1 https://github.com/spMohanty/PlantVillage-Dataset ../PlantVillage-Dataset
git clone --depth 1 https://github.com/sinanuguz/CNN_olive_dataset ../olivier
sudo apt install libarchive-tools   # bsdtar ouvre les archives .rar ; sous Windows : 7-Zip
for f in ../olivier/*.rar; do bsdtar -xf "$f" -C ../olivier; done
git clone --depth 1 https://github.com/pratikkayal/PlantDoc-Dataset ../PlantDoc-Dataset
python ml/photos_web.py ../PlantDoc-Dataset ../web
python ml/entrainer.py --donnees ../PlantVillage-Dataset/raw/color --olivier ../olivier --web ../web
```

Relancer ensuite l'API et le worker : `docker compose --profile simple restart api worker`.

## Comprendre le programme

1. **Séparer les photos.** 70 % pour apprendre, 15 % pour régler, 15 % pour mesurer. PlantVillage
   contient plusieurs photos de la même feuille. Elles restent dans la même partie, sinon le modèle
   serait noté sur des feuilles déjà vues.
2. **Augmenter.** À chaque passage, la photo est recadrée, retournée et éclairée autrement. Le modèle
   apprend la maladie plutôt que le cadrage.
3. **Apprentissage par transfert.** MobileNetV3 sait déjà reconnaître des formes grâce à ImageNet. On
   remplace sa dernière couche par nos 19 classes, puis on affine le tout.
4. **Équilibrer.** Il y a 5 357 photos d'une maladie de la tomate, mais 152 de pommes de terre
   saines. Une erreur sur une classe rare compte donc davantage.
5. **Choisir le seuil.** Sous ce seuil, l'application répond « résultat incertain ». C'est le plus
   petit seuil qui donne, sur la partie validation, 99 % de bonnes réponses en laboratoire et 75 % sur
   les photos d'Internet. L'application montre alors les maladies les plus probables à comparer.
6. **Refuser les autres plantes.** La 19e classe, « Autre », apprend avec des feuilles d'autres espèces.
   La pomme, la vigne et la fraise en sont exclues : elles servent à mesurer le refus sur des plantes
   que le modèle n'a jamais vues.
7. **Regarder la feuille, pas le fond.** Les photos d'olivier sont sur papier blanc, celles de
   PlantVillage sur fond gris. Le modèle pourrait apprendre « fond blanc = olivier ». Pendant
   l'apprentissage, 30 % des feuilles de PlantVillage sont donc découpées puis posées sur un papier
   clair. Le rapport mesure ensuite la précision sur des fonds différents.
8. **Exporter en ONNX**, puis vérifier que les réponses sont les mêmes.

9. **Apprendre de vraies photos.** PlantDoc contient des photos de jardins et de champs. Elles sont peu
   nombreuses, donc tirées plus souvent : 45 % des photos à chaque passage. `photos_web.py` les range et
   met ensemble les photos presque identiques.

Pour refaire seulement les mesures, sans réapprendre : ajouter `--poids ml/modele/modele.pt`.

`photos_olivier.py` corrige aussi trois pièges de la collection d'olivier : 84 photos en double, plusieurs
photos de la même feuille, et une table en bois présente presque seulement sous les feuilles saines.

**Questions.** Pourquoi ne pas choisir le seuil sur la partie test ? Pourquoi l'API doit-elle préparer
les photos exactement comme pendant l'entraînement ?

## Limite importante

Sur 200 photos trouvées sur Internet, la bonne réponse arrive en première position dans 54 % des cas, et
parmi les trois premières dans 86 % des cas. En laboratoire, c'est 98,71 %. Avant la soutenance, prenez 50
à 100 photos réelles et comparez. Le modèle refuse 84,1 % des feuilles d'espèces jamais vues, en
laboratoire : quelques-unes reçoivent encore une réponse fausse.

## Source des données

PlantVillage, Hughes et Salathé (2015), « An open access repository of images on plant health to
enable the development of mobile disease diagnostics », arXiv:1511.08060. Copie utilisée :
<https://github.com/spMohanty/PlantVillage-Dataset>.

PlantDoc : Singh et al. (2020), « PlantDoc: A Dataset for Visual Plant Disease Detection », CoDS-COMAD.
Licence CC BY 4.0 : <https://github.com/pratikkayal/PlantDoc-Dataset>.

Olivier : Uğuz et Uysal, « Classification of olive leaf diseases using deep convolutional neural
networks », Neural Computing and Applications. 3 400 photos prises à Denizli, en Turquie :
<https://github.com/sinanuguz/CNN_olive_dataset>. **Aucune licence n'est indiquée.** Les photos ne sont
donc pas copiées dans ce dépôt. Demandez l'accord des auteurs avant un usage autre que ce projet d'études.
