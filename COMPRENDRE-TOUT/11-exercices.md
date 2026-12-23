# 11. Exercices

On apprend en modifiant. Travaillez sur une branche d'essai :

```bash
git switch -c essai/mon-prenom
```

Pour tout annuler ensuite : `git restore .` (vos modifications non enregistrées seront perdues).

## Niveau 1. Observer

1. **Changer une couleur.** Dans `mobile/src/theme.js`, remplacez `violet: '#8B5CF6'` par `'#16A34A'`. Quels écrans changent ? Pourquoi un seul endroit suffit-il ?
2. **Changer un texte.** Dans `i18n/fr.js`, modifiez `slogan`.
3. **Voir le cache.** Ouvrez une fiche, puis dans Redis tapez `TTL fiche:1:fr` deux fois. Que fait le nombre ?
4. **Voir la source.** Arrêtez Redis avec `docker compose stop redis`, ouvrez une fiche, puis lisez `docker compose logs --tail 20 api`. Relancez avec `docker compose start redis`.

## Niveau 2. Modifier

5. **Le rayon d'alerte.** Passez de 10 à 20 km. Il y a **deux** endroits : un pour le serveur, un pour l'affichage. Et un texte. Trouvez-les.

<details><summary>Solution</summary>

`RAYON_ALERTE_KM` dans `backend/config/settings.py` et dans `mobile/src/config.js`. Les textes contenant « 10 km » sont dans `i18n/fr.js` et `i18n/ar.js` : cherchez « 10 ». Reconstruisez le serveur. Question bonus : comment éviter cette double valeur ? L'API pourrait la donner à l'application.

</details>

6. **Casser puis réparer un test.** Dans `fr.js`, ajoutez `essai: 'Essai'`, puis lancez `npm test`. Lisez l'erreur. Réparez.

<details><summary>Solution</summary>

Le test « traduit tous les textes en arabe » échoue, car la clé manque dans `ar.js`. Ajoutez-la, ou retirez la vôtre.

</details>

7. **Le seuil.** Dans `ml/modele/modele.json`, mettez `"seuil": 0.99`, puis `docker compose --profile simple restart api worker`. Analysez plusieurs photos. Que devient le nombre d'« incertain » ? Remettez 0,75.

## Niveau 3. Ajouter

8. **Un compteur.** Sur l'accueil, affichez le nombre de plantes **malades** de l'historique.

<details><summary>Solution</summary>

Dans `Accueil.js`, avant le `return` :

```js
const malades = liste.filter((d) => d.resultat === 'malade').length;
```

Puis, sous la grille : `<Texte type="petit">{`${malades} / ${liste.length}`}</Texte>`. Dans une vraie version, ajoutez une phrase traduite dans `fr.js` et `ar.js`.

</details>

9. **Une nouvelle route.** Ajoutez `GET /api/scans/compte`, qui renvoie `{"total": 12}` pour la personne connectée.

<details><summary>Solution</summary>

Dans `backend/core/vues/diagnostics.py` :

```python
class CompteDiagnostics(APIView):
    def get(self, request):
        return Response({"total": mes_diagnostics(request).count()})
```

Dans `backend/config/urls.py`, après la ligne `api/scans` :

```python
path("api/scans/compte", diagnostics.CompteDiagnostics.as_view()),
```

Pourquoi n'y a-t-il pas de confusion avec `api/scans/<uuid:id>` ? Parce que « compte » n'est pas un UUID.

</details>

10. **Son test.** Écrivez un test : une personne sans diagnostic obtient 0. Prenez modèle sur `test_diagnostics.py`.

11. **Une requête MongoDB.** Dans `mongosh`, comptez les foyers par statut.

<details><summary>Solution</summary>

```js
db.signalements.aggregate([{ $group: { _id: "$statut", total: { $sum: 1 } } }])
```

</details>

12. **Une requête SQL.** Affichez les trois utilisateurs qui ont le plus de diagnostics, avec leur nombre.

<details><summary>Solution</summary>

```sql
SELECT u.nom, COUNT(*) AS total
FROM diagnostic d JOIN utilisateur u ON u.id = d.utilisateur_id
GROUP BY u.id, u.nom
ORDER BY total DESC
LIMIT 3;
```

</details>

## Niveau 4. Réfléchir

13. Que se passe-t-il si deux téléphones envoient le même UUID au même instant ? Cherchez `IntegrityError`.
14. Pourquoi `traiter_outbox` utilise-t-il `select_for_update(skip_locked=True)` ?
15. Un voleur obtient le mot de passe Redis du worker. Que peut-il lire ? Et modifier ?
16. Comment ajouteriez-vous les agrumes au modèle ? Listez les fichiers à changer.

<details><summary>Pistes</summary>

13. PostgreSQL refuse le second, car l'identifiant est la clé primaire. L'API attrape l'erreur et renvoie le diagnostic déjà créé.
14. Avec deux workers, chacun prend un travail différent, sans attendre l'autre.
15. Il peut lire et modifier les positions des zones et des foyers (`geo:*`, `foyers:dates`), pas les jetons ni les fiches. Les identifiants des personnes y sont des numéros, sans nom ni email. Les copies peuvent être reconstruites.
16. Trouver des photos avec une licence claire, adapter `entrainer.py`, réentraîner, relire `rapport.md`, ajouter culture, maladies et fiches en deux langues dans `core/donnees/fiches.py`, ajouter `culture_Agrume` dans les deux langues, refaire l'APK, et corriger les textes et la documentation.

</details>

## L'épreuve finale

Demandez à un camarade de choisir un fichier au hasard dans `code/`. Vous avez deux minutes pour dire : à quoi il sert, qui l'utilise, et ce qui se passerait s'il disparaissait.
