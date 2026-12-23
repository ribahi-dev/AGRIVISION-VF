# 5. L'intelligence artificielle

## Partie A. L'idée

Un programme classique suit des règles écrites par quelqu'un. Écrire les règles pour reconnaître un mildiou est presque impossible : trop de formes, de lumières et de couleurs.

Avec l'**apprentissage automatique**, on montre des milliers d'exemples avec la bonne réponse, et le programme ajuste lui-même ses réglages.

### Un réseau de neurones

- Une image est un tableau de nombres : 224 × 224 pixels × 3 couleurs = 150 528 nombres.
- Le réseau applique une suite de **couches**. Chacune fait des multiplications et des additions avec des nombres appris, les **poids**.
- Les premières couches voient des bords et des couleurs. Les suivantes, des textures. Les dernières, « tache ronde avec un halo jaune ».
- À la fin, on obtient un **score par classe**.

Un réseau qui fait glisser de petits filtres sur l'image s'appelle un **réseau convolutif** (CNN).

### Apprendre

1. On montre 48 photos.
2. Le réseau répond, souvent mal au début.
3. On calcule l'**erreur**.
4. La **rétropropagation** calcule quel poids a causé quelle part de l'erreur.
5. On corrige chaque poids un tout petit peu.
6. On recommence des milliers de fois.

Un passage complet sur toutes les photos s'appelle une **époque**. Notre modèle final en a fait 3.

## Partie B. Notre modèle

| Élément | Valeur |
| --- | --- |
| Architecture | MobileNetV3 Large |
| Classes | 19 : 14 maladies, 4 plantes saines, « Autre » |
| Plantes | Tomate, pomme de terre, poivron, olivier |
| Photos d'apprentissage | 19 814 |
| Photos de test | 3 805 |
| Fichier | `ml/modele/modele.onnx` |

**Pourquoi MobileNet ?** Il a été conçu pour les téléphones : petit et rapide, 8 ms par photo sur notre PC. Un modèle plus gros serait peut-être un peu plus précis, mais trop lourd pour l'APK.

### L'apprentissage par transfert

Nous n'avons pas commencé de zéro. Le modèle connaissait déjà les formes, grâce à **ImageNet**, plus d'un million de photos d'objets. Nous avons remplacé sa dernière couche par nos 19 classes, puis ajusté l'ensemble.

*Image :* quelqu'un qui sait déjà lire apprend une nouvelle langue plus vite que quelqu'un qui ne connaît pas les lettres.

### Les trois paquets de photos

| Paquet | Part | Sert à |
| --- | --- | --- |
| Apprentissage | 70 % | Ajuster les poids |
| Validation | 15 % | Choisir le seuil |
| Test | 15 % | Donner la note finale, une seule fois |

Régler le seuil sur le test reviendrait à **voir le sujet avant l'examen**.

### Le piège de la fuite de données

PlantVillage contient plusieurs photos de la **même feuille**. Si une photo est dans l'apprentissage et sa sœur dans le test, le modèle reconnaît la feuille, pas la maladie. Nous gardons donc toutes les photos d'une feuille dans le même paquet.

### Le piège du fond

Les photos d'olivier sont sur papier blanc, les autres sur fond gris. Le modèle aurait pu apprendre « fond blanc = olivier ». Pendant l'apprentissage, 30 % des feuilles de PlantVillage sont donc découpées et posées sur un faux papier clair.

### L'augmentation

À chaque passage, la photo est recadrée, retournée, éclairée autrement. Le modèle voit plus de variété sans nouvelle photo.

## Partie C. De la photo à la réponse

```mermaid
flowchart TB
    P[Photo] --> C[Carré central<br/>224 × 224]
    C --> N[Normaliser]
    N --> M[Modèle]
    M --> S[19 scores]
    S --> X[Softmax<br/>probabilités]
    X --> Q{≥ 0,85 et<br/>pas « Autre » ?}
    Q -->|oui| R[Malade ou saine]
    Q -->|non| I[Incertain]
```

**Normaliser** : mettre les couleurs à la même échelle que pendant l'apprentissage. Si le serveur ou le téléphone faisait autrement, les réponses seraient fausses **sans aucun message d'erreur**. C'est pourquoi les mêmes valeurs se trouvent dans `entrainer.py`, `ia.py` et `calculModele.js`.

**Softmax** transforme des scores quelconques en probabilités dont la somme fait 1 :

| Classe | Score | Probabilité |
| --- | --- | --- |
| Mildiou | 5 | 0,94 |
| Alternariose | 2 | 0,05 |
| Saine | 1 | 0,02 |

(Le total affiché peut dépasser 1 à cause des arrondis.)

### Le seuil de 0,85

En dessous, l'application répond « incertain ». Elle refuse de répondre à 7,5 % des photos de test, mais quand elle répond, elle a raison dans 99,94 % des cas. **Pour une aide agricole, dire « je ne sais pas » vaut mieux que donner un mauvais conseil.**

### ONNX

**ONNX** est un format de fichier commun aux modèles d'IA. Le nôtre est entraîné avec PyTorch, puis exporté. Le **même fichier** tourne sur le serveur en Python et sur le téléphone en Kotlin.

## Partie D. Mesurer

| Mesure | Question | Notre résultat |
| --- | --- | --- |
| Précision globale | Combien de réponses justes ? | 99,05 % |
| Olivier seul | Et sur la nouvelle plante ? | 98,33 % |
| Précision d'une classe | Quand il dit « mildiou », a-t-il raison ? | Voir `rapport.md` |
| Rappel d'une classe | Sur tous les mildious, combien trouvés ? | Voir `rapport.md` |
| F1 | Équilibre entre les deux | Voir `rapport.md` |
| Malades annoncées saines | L'erreur la plus grave | 5 sur 3 213, toutes sous le seuil |
| Plantes inconnues refusées | Sait-il dire « je ne connais pas » ? | 87,9 % |
| Images sans plante refusées | | 160 sur 160 |

La **matrice de confusion** montre quelle maladie est confondue avec quelle autre.

### Pourquoi la précision seule ne suffit pas

Si 95 % des plantes étaient saines, un modèle qui répond toujours « saine » aurait 95 % de précision et serait inutile. D'où le rappel.

### La limite à dire sans hésiter

**Ces 99,05 % sont mesurés sur des photos de laboratoire**, une feuille sur fond uni. Dans un champ, avec des ombres et plusieurs feuilles, le résultat sera plus faible. Nous ne l'avons **pas mesuré**. Il faudrait 50 à 100 vraies photos.

## Partie E. Gemini, la seconde IA

Notre modèle connaît quatre plantes. Pour un rosier ou un figuier, il répond « incertain ». L'application propose alors Gemini, l'IA de Google.

| | Notre modèle | Gemini |
| --- | --- | --- |
| Type | Classification : choisit parmi 19 | Modèle génératif : écrit une réponse |
| Plantes | 4 | Toutes |
| Sans réseau | Oui, dans l'APK | Non |
| Durée | 8 ms de calcul | 5 à 50 secondes |
| Contrôle | Précision mesurée sur 3 805 photos | Petit essai : 8 bons résultats sur 11 |
| Vie privée | Reste chez nous | Photo envoyée à Google |

### Comment on l'encadre (`expert.py`)

1. **L'accord** de la personne est demandé dans l'application et **vérifié par le serveur**.
2. **La consigne** (*prompt*) dit quoi faire et ne pas faire, comme ne pas donner de dose de pesticide.
3. **Le format JSON est imposé**, puis chaque champ est contrôlé. Une IA générative peut inventer : on parle d'**hallucination**.
4. **La clé** reste sur le serveur. Dans un APK, n'importe qui pourrait l'extraire.
5. **La réponse est gardée** dans MongoDB : la même photo n'est pas renvoyée.
6. **Plusieurs modèles** sont essayés dans l'ordre si le premier est saturé.

### « Pourquoi ne pas utiliser seulement Gemini ? »

Il demande Internet, il est lent, il a un quota, il coûte de l'argent à grande échelle, il envoie la photo ailleurs et ses erreurs sont difficiles à mesurer. Notre modèle est rapide, local et mesuré. Les deux se complètent.

## Partie F. Refaire l'entraînement

Avec Google Colab, gratuit : ouvrez `ml/entrainement_colab.ipynb`, choisissez *Exécution > Modifier le type d'exécution > GPU*, puis exécutez tout. Les étapes sont dans [ml/README.md](../ml/README.md), et chaque ligne est expliquée dans [code/12](code/12-ia-entrainement.md).

## Vérifiez-vous

1. Pourquoi trois paquets de photos ?
2. Qu'est-ce que l'apprentissage par transfert ?
3. Que fait softmax ?
4. Que signifie 99,05 %, et que **ne** signifie-t-il **pas** ?
5. Pourquoi une classe « Autre » ?

<details><summary>Réponses</summary>

1. Apprendre, régler et noter doivent se faire sur des photos différentes.
2. Partir d'un modèle qui connaît déjà les formes et l'adapter.
3. Il transforme les scores en probabilités qui font 1.
4. 99,05 % de bonnes réponses sur 3 805 photos de laboratoire jamais vues. Ce n'est pas la précision dans un champ.
5. Sans elle, le modèle choisirait forcément une de nos quatre plantes, même devant un pommier.

</details>

Suite : [Docker, Git et GitHub](06-docker-git-github.md).
