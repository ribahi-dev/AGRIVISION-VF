# Modèle d'IA

`entrainer.py` apprend à reconnaître 12 maladies et 3 plantes saines, et à dire « autre plante », puis crée le fichier que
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

**Sur un PC.** Prévoir environ 10 minutes par époque avec un processeur 4 cœurs.

```bash
pip install -r ml/requirements.txt
git clone --depth 1 https://github.com/spMohanty/PlantVillage-Dataset ../PlantVillage-Dataset
python ml/entrainer.py --donnees ../PlantVillage-Dataset/raw/color --epoques 3
```

Relancer ensuite l'API et le worker : `docker compose --profile simple restart api worker`.

## Comprendre le programme

1. **Séparer les photos.** 70 % pour apprendre, 15 % pour régler, 15 % pour mesurer. PlantVillage
   contient plusieurs photos de la même feuille. Elles restent dans la même partie, sinon le modèle
   serait noté sur des feuilles déjà vues.
2. **Augmenter.** À chaque passage, la photo est recadrée, retournée et éclairée autrement. Le modèle
   apprend la maladie plutôt que le cadrage.
3. **Apprentissage par transfert.** MobileNetV3 sait déjà reconnaître des formes grâce à ImageNet. On
   remplace sa dernière couche par nos 16 classes, puis on affine le tout.
4. **Équilibrer.** Il y a 5 357 photos d'une maladie de la tomate, mais 152 de pommes de terre
   saines. Une erreur sur une classe rare compte donc davantage.
5. **Choisir le seuil.** Sous ce seuil, l'application répond « résultat incertain ». C'est le plus
   petit seuil, à partir de 0,80, qui donne 99 % de bonnes réponses sur la partie validation.
6. **Refuser les autres plantes.** La 16e classe, « Autre », apprend avec des feuilles d'autres espèces.
   La pomme, la vigne et la fraise en sont exclues : elles servent à mesurer le refus sur des plantes
   que le modèle n'a jamais vues.
7. **Exporter en ONNX**, puis vérifier que les réponses sont les mêmes.

**Questions.** Pourquoi ne pas choisir le seuil sur la partie test ? Pourquoi l'API doit-elle préparer
les photos exactement comme pendant l'entraînement ?

## Limite importante

PlantVillage contient des feuilles photographiées en laboratoire, sur fond uni. Les résultats au champ
seront moins bons. Avant la soutenance, prenez 50 à 100 photos réelles et comparez.
Le modèle refuse 95,8 % des feuilles d'espèces jamais vues, donc quelques-unes reçoivent encore une
réponse fausse.

## Source des données

PlantVillage, Hughes et Salathé (2015), « An open access repository of images on plant health to
enable the development of mobile disease diagnostics », arXiv:1511.08060. Copie utilisée :
<https://github.com/spMohanty/PlantVillage-Dataset>.
