# Évaluation du modèle

Entraîné le 22/12/2026 sur PlantVillage et sur les photos d'olivier d'Uğuz : 19814 images (train), 4221 images (val), 3805 images (test), 1500 images (autres), 203 images (bois). 3 époques.

| Mesure sur le jeu de test | Valeur |
| --- | --- |
| Précision globale (objectif ≥ 90 %) | 99.05 % |
| Seuil de confiance | 0.80 |
| Réponses acceptées au-dessus du seuil | 95.0 % |
| Précision des réponses acceptées | 99.89 % |
| Plantes malades classées saines | 5 sur 3213 |
| ... dont au-dessus du seuil | 1 |
| Précision sur les trois classes d'olivier | 98.33 % |
| Autres plantes refusées (espèces jamais vues : Apple, Grape, Strawberry) | 84.5 % |
| Les mêmes, posées sur un papier clair | 88.3 % |
| Tomate, pomme de terre, poivron sur papier clair | 98.8 % (85 % acceptées) |
| Olivier sur table en bois, fond jamais appris | 98.4 % (92 % acceptées) |
| Temps d'inférence ONNX sur processeur (médiane) | 8 ms |

Toutes les images sont prises sur fond uni, une feuille à la fois. **La précision sur de
vraies photos de champ sera plus faible** : elle reste à mesurer avec les photos du groupe.

## Résultats par classe

| Classe | Précision | Rappel | F1 | Images |
| --- | --- | --- | --- | --- |
| Pepper,_bell___Bacterial_spot | 0.973 | 0.993 | 0.983 | 147 |
| Pepper,_bell___healthy | 0.995 | 0.986 | 0.991 | 220 |
| Potato___Early_blight | 1.000 | 0.993 | 0.997 | 148 |
| Potato___Late_blight | 1.000 | 0.986 | 0.993 | 148 |
| Potato___healthy | 1.000 | 1.000 | 1.000 | 20 |
| Tomato___Bacterial_spot | 0.984 | 0.991 | 0.987 | 316 |
| Tomato___Early_blight | 0.935 | 0.980 | 0.957 | 148 |
| Tomato___Late_blight | 1.000 | 0.983 | 0.991 | 286 |
| Tomato___Leaf_Mold | 1.000 | 0.993 | 0.996 | 140 |
| Tomato___Septoria_leaf_spot | 0.992 | 0.985 | 0.989 | 262 |
| Tomato___Spider_mites Two-spotted_spider_mite | 0.996 | 0.996 | 0.996 | 248 |
| Tomato___Target_Spot | 0.972 | 0.990 | 0.981 | 210 |
| Tomato___Tomato_Yellow_Leaf_Curl_Virus | 1.000 | 0.996 | 0.998 | 800 |
| Tomato___Tomato_mosaic_virus | 1.000 | 1.000 | 1.000 | 55 |
| Tomato___healthy | 1.000 | 1.000 | 1.000 | 237 |
| Olive___Aculus_olearius | 1.000 | 0.953 | 0.976 | 127 |
| Olive___Peacock_spot | 0.983 | 0.994 | 0.989 | 178 |
| Olive___healthy | 0.966 | 1.000 | 0.983 | 115 |

## Matrice de confusion

Une ligne par classe réelle, une colonne par classe prédite (même ordre).

| Classe réelle | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1. Pepper,_bell___Bacterial_spot | 146 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2. Pepper,_bell___healthy | 3 | 217 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3. Potato___Early_blight | 1 | 0 | 147 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4. Potato___Late_blight | 0 | 0 | 0 | 146 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 5. Potato___healthy | 0 | 0 | 0 | 0 | 20 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 6. Tomato___Bacterial_spot | 0 | 0 | 0 | 0 | 0 | 313 | 0 | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 7. Tomato___Early_blight | 0 | 0 | 0 | 0 | 0 | 1 | 145 | 0 | 0 | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 8. Tomato___Late_blight | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 281 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 9. Tomato___Leaf_Mold | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 139 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 10. Tomato___Septoria_leaf_spot | 0 | 0 | 0 | 0 | 0 | 2 | 1 | 0 | 0 | 258 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 11. Tomato___Spider_mites Two-spotted_spider_mite | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 247 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 12. Tomato___Target_Spot | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 208 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 13. Tomato___Tomato_Yellow_Leaf_Curl_Virus | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 1 | 0 | 797 | 0 | 0 | 0 | 0 | 0 | 0 |
| 14. Tomato___Tomato_mosaic_virus | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 55 | 0 | 0 | 0 | 0 | 0 |
| 15. Tomato___healthy | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 237 | 0 | 0 | 0 | 0 |
| 16. Olive___Aculus_olearius | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 121 | 3 | 3 | 0 |
| 17. Olive___Peacock_spot | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 177 | 1 | 0 |
| 18. Olive___healthy | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 115 | 0 |
