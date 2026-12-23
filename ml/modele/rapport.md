# Évaluation du modèle

Entraîné le 23/12/2026 sur PlantVillage, les photos d'olivier d'Uğuz et PlantDoc : 19814 images (train), 4221 images (val), 3805 images (test), 1500 images (autres), 203 images (bois), 388 images (test, Internet), 498 images (autres, Internet), 1298 images (train, Internet), 295 images (val, Internet). 8 époques.

## Photos trouvées sur Internet (PlantDoc)

C'est la mesure la plus proche d'un usage réel : jardins, champs, plusieurs feuilles.

| Mesure sur des photos jamais vues | Valeur |
| --- | --- |
| Photos de tomate, pomme de terre et poivron | 200 |
| Bonne maladie en première position | 54 % |
| Bonne réponse parmi les trois plus probables | 86 % |
| L'application donne une réponse | 48 % |
| ... et cette réponse est juste | 71 % |
| Plantes malades annoncées saines | 0 sur 176 |
| Autres plantes refusées | 99 % |
| Espèces jamais vues refusées (Apple, Grape, Strawberry) | 95 % |

## Photos de laboratoire

| Mesure sur le jeu de test | Valeur |
| --- | --- |
| Précision globale (objectif ≥ 90 %) | 98.71 % |
| Seuil de confiance | 0.75 |
| Réponses acceptées au-dessus du seuil | 96.5 % |
| Précision des réponses acceptées | 99.59 % |
| Plantes malades classées saines | 7 sur 3213 |
| ... dont au-dessus du seuil | 4 |
| Précision sur les trois classes d'olivier | 97.38 % |
| Autres plantes refusées (espèces jamais vues : Apple, Grape, Strawberry) | 84.1 % |
| Les mêmes, posées sur un papier clair | 86.5 % |
| Tomate, pomme de terre, poivron sur papier clair | 98.5 % (88 % acceptées) |
| Olivier sur table en bois, fond jamais appris | 98.9 % (93 % acceptées) |
| Temps d'inférence ONNX sur processeur (médiane) | 3 ms |

Ces images sont prises sur fond uni, une feuille à la fois : le résultat y est bien meilleur que
dans un jardin. Une mesure avec les photos du groupe reste à faire.

## Résultats par classe (laboratoire)

| Classe | Précision | Rappel | F1 | Images |
| --- | --- | --- | --- | --- |
| Pepper,_bell___Bacterial_spot | 0.986 | 0.980 | 0.983 | 147 |
| Pepper,_bell___healthy | 0.986 | 0.991 | 0.989 | 220 |
| Potato___Early_blight | 1.000 | 1.000 | 1.000 | 148 |
| Potato___Late_blight | 0.993 | 1.000 | 0.997 | 148 |
| Potato___healthy | 1.000 | 1.000 | 1.000 | 20 |
| Tomato___Bacterial_spot | 0.987 | 0.975 | 0.981 | 316 |
| Tomato___Early_blight | 0.959 | 0.959 | 0.959 | 148 |
| Tomato___Late_blight | 1.000 | 0.972 | 0.986 | 286 |
| Tomato___Leaf_Mold | 1.000 | 0.993 | 0.996 | 140 |
| Tomato___Septoria_leaf_spot | 0.970 | 0.992 | 0.981 | 262 |
| Tomato___Spider_mites Two-spotted_spider_mite | 1.000 | 0.992 | 0.996 | 248 |
| Tomato___Target_Spot | 0.937 | 0.986 | 0.961 | 210 |
| Tomato___Tomato_Yellow_Leaf_Curl_Virus | 1.000 | 0.996 | 0.998 | 800 |
| Tomato___Tomato_mosaic_virus | 1.000 | 1.000 | 1.000 | 55 |
| Tomato___healthy | 1.000 | 1.000 | 1.000 | 237 |
| Olive___Aculus_olearius | 0.992 | 0.929 | 0.959 | 127 |
| Olive___Peacock_spot | 0.967 | 0.994 | 0.981 | 178 |
| Olive___healthy | 0.966 | 0.991 | 0.979 | 115 |

## Matrice de confusion

Une ligne par classe réelle, une colonne par classe prédite (même ordre).

| Classe réelle | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1. Pepper,_bell___Bacterial_spot | 144 | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2. Pepper,_bell___healthy | 2 | 218 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3. Potato___Early_blight | 0 | 0 | 148 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4. Potato___Late_blight | 0 | 0 | 0 | 148 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 5. Potato___healthy | 0 | 0 | 0 | 0 | 20 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 6. Tomato___Bacterial_spot | 0 | 0 | 0 | 0 | 0 | 308 | 0 | 0 | 0 | 0 | 0 | 8 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 7. Tomato___Early_blight | 0 | 0 | 0 | 0 | 0 | 0 | 142 | 0 | 0 | 4 | 0 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 8. Tomato___Late_blight | 0 | 0 | 0 | 1 | 0 | 1 | 5 | 278 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 9. Tomato___Leaf_Mold | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 139 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 10. Tomato___Septoria_leaf_spot | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 260 | 0 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 11. Tomato___Spider_mites Two-spotted_spider_mite | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 246 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 12. Tomato___Target_Spot | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 2 | 0 | 207 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 13. Tomato___Tomato_Yellow_Leaf_Curl_Virus | 0 | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 797 | 0 | 0 | 0 | 0 | 0 | 0 |
| 14. Tomato___Tomato_mosaic_virus | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 55 | 0 | 0 | 0 | 0 | 0 |
| 15. Tomato___healthy | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 237 | 0 | 0 | 0 | 0 |
| 16. Olive___Aculus_olearius | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 118 | 6 | 3 | 0 |
| 17. Olive___Peacock_spot | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 177 | 1 | 0 |
| 18. Olive___healthy | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 114 | 0 |
