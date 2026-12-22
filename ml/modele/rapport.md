# Évaluation du modèle

Entraîné le 22/12/2026 sur PlantVillage : 17630 images (train), 3722 images (val), 3385 images (test), 1500 images (autres). 3 époques.

| Mesure sur le jeu de test | Valeur |
| --- | --- |
| Précision globale (objectif ≥ 90 %) | 99.20 % |
| Seuil de confiance | 0.80 |
| Réponses acceptées au-dessus du seuil | 95.4 % |
| Précision des réponses acceptées | 99.88 % |
| Plantes malades classées saines | 3 sur 2908 |
| ... dont au-dessus du seuil | 0 |
| Autres plantes refusées (espèces jamais vues : Apple, Grape, Strawberry) | 95.8 % |
| Temps d'inférence ONNX sur processeur (médiane) | 8 ms |

Les images de PlantVillage sont prises en laboratoire, sur fond uni. **La précision sur de
vraies photos de champ sera plus faible** : elle reste à mesurer avec les photos du groupe.

## Résultats par classe

| Classe | Précision | Rappel | F1 | Images |
| --- | --- | --- | --- | --- |
| Pepper,_bell___Bacterial_spot | 0.993 | 0.980 | 0.986 | 147 |
| Pepper,_bell___healthy | 0.986 | 0.982 | 0.984 | 220 |
| Potato___Early_blight | 1.000 | 1.000 | 1.000 | 148 |
| Potato___Late_blight | 0.967 | 1.000 | 0.983 | 148 |
| Potato___healthy | 1.000 | 0.950 | 0.974 | 20 |
| Tomato___Bacterial_spot | 0.997 | 0.997 | 0.997 | 316 |
| Tomato___Early_blight | 0.973 | 0.986 | 0.980 | 148 |
| Tomato___Late_blight | 1.000 | 0.972 | 0.986 | 286 |
| Tomato___Leaf_Mold | 1.000 | 0.993 | 0.996 | 140 |
| Tomato___Septoria_leaf_spot | 0.992 | 0.996 | 0.994 | 262 |
| Tomato___Spider_mites Two-spotted_spider_mite | 0.976 | 1.000 | 0.988 | 248 |
| Tomato___Target_Spot | 0.995 | 0.981 | 0.988 | 210 |
| Tomato___Tomato_Yellow_Leaf_Curl_Virus | 1.000 | 0.998 | 0.999 | 800 |
| Tomato___Tomato_mosaic_virus | 1.000 | 1.000 | 1.000 | 55 |
| Tomato___healthy | 1.000 | 1.000 | 1.000 | 237 |

## Matrice de confusion

Une ligne par classe réelle, une colonne par classe prédite (même ordre).

| Classe réelle | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1. Pepper,_bell___Bacterial_spot | 144 | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2. Pepper,_bell___healthy | 1 | 216 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 3 |
| 3. Potato___Early_blight | 0 | 0 | 148 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4. Potato___Late_blight | 0 | 0 | 0 | 148 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 5. Potato___healthy | 0 | 0 | 0 | 1 | 19 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 6. Tomato___Bacterial_spot | 0 | 0 | 0 | 0 | 0 | 315 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 |
| 7. Tomato___Early_blight | 0 | 0 | 0 | 0 | 0 | 0 | 146 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 | 0 |
| 8. Tomato___Late_blight | 0 | 0 | 0 | 4 | 0 | 0 | 4 | 278 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 9. Tomato___Leaf_Mold | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 139 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 10. Tomato___Septoria_leaf_spot | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 261 | 0 | 0 | 0 | 0 | 0 | 1 |
| 11. Tomato___Spider_mites Two-spotted_spider_mite | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 248 | 0 | 0 | 0 | 0 | 0 |
| 12. Tomato___Target_Spot | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 206 | 0 | 0 | 0 | 0 |
| 13. Tomato___Tomato_Yellow_Leaf_Curl_Virus | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 0 | 798 | 0 | 0 | 0 |
| 14. Tomato___Tomato_mosaic_virus | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 55 | 0 | 0 |
| 15. Tomato___healthy | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 237 | 0 |
