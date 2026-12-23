# Comprendre le code de l'application

À lire avec le dossier `mobile/src/` ouvert dans VS Code.

## 1. Où se trouve quoi

| Dossier | Rôle |
| --- | --- |
| `App.js` | Démarrage : réglages, session, puis navigation |
| `navigation/` | Quels écrans existent et comment on passe de l'un à l'autre |
| `ecrans/` | Un fichier par écran |
| `composants/` | Morceaux réutilisés : `Verre` (cartes en verre), `Fond` (lumières), bouton, champ, carte |
| `theme.js` | Toutes les couleurs, tailles et dégradés |
| `store/` | Redux : les données partagées par plusieurs écrans |
| `api/` | Appels au serveur, jetons et erreurs |
| `stockage/` | SQLite (historique) et coffre sécurisé (jetons) |
| `services/` | Photo, position, vibration, diagnostic sur le téléphone |
| `i18n/` | Textes en français et en arabe |

Un fichier `X.web.js` remplace `X.js` dans le navigateur, pour l'aperçu seulement.

## 2. Trois sortes de mémoire

| Mémoire | Exemple | Durée |
| --- | --- | --- |
| `useState` | Le texte tapé dans un champ | Tant que l'écran est ouvert |
| Redux | L'utilisateur, l'historique, les alertes | Tant que l'application est ouverte |
| SQLite et SecureStore | L'historique, les jetons | Même après un redémarrage |

**Question.** Pourquoi le mot de passe n'est-il enregistré nulle part ?

## 3. De la photo au résultat

1. `Scan.js` prend la photo. `compresser` la réduit à 1024 pixels de large.
2. L'écran lance `dispatch(diagnostiquer(uri))`.
3. Dans `store/historique.js`, la photo est d'abord **enregistrée sur le téléphone**, avec l'état
   `en_attente`.
4. Elle est ensuite envoyée. La réponse remplace la ligne `en_attente`.
5. Sans réseau, la ligne reste en attente et le téléphone calcule un avis provisoire (partie 8).
   `synchroniser()` renverra la photo au retour sur l'accueil.
6. `Resultat.js` lit le diagnostic dans Redux et affiche le bon message.

7. Si notre modèle ne connaît pas la plante, `DiagnosticComplet.js` demande l'accord, puis le diagnostic
   de l'IA en ligne. La réponse est gardée dans SQLite : elle reste lisible sans réseau.

**Question.** Pourquoi enregistrer avant d'envoyer, et pas après ?

## 4. Une action Redux

`dispatch(connecter(...))` passe par trois états : `pending` (en cours), puis `fulfilled` (réussi)
ou `rejected` (échoué). Le *reducer* décide ce qui change dans chaque cas. Les écrans qui lisent
cette donnée avec `useSelector` se redessinent seuls.

## 5. Le jeton expiré

Le jeton `access` dure 15 minutes. Quand le serveur répond 401, `api/client.js` demande un nouveau
jeton, puis rejoue la demande : l'utilisateur ne voit rien. Si plusieurs demandes échouent en
même temps, une seule demande de renouvellement part.

La session est fermée seulement si le serveur refuse le renouvellement. Une coupure de réseau ne
déconnecte personne.

## 6. La navigation

`navigation/index.js` choisit les écrans selon l'état : présentation, puis connexion, puis
application. Après une connexion réussie, aucun écran n'appelle « aller à l'accueil » : Redux
change, et les écrans disponibles changent avec lui.

## 7. La carte

La carte est une petite page web (Leaflet et OpenStreetMap) dans une `WebView`. Elle ne demande pas
de clé Google. L'application lui envoie les foyers avec `injectJavaScript`, et la page répond avec
`postMessage` quand on touche un foyer.

## 8. Le diagnostic sans réseau

1. `services/diagnosticLocal.js` réduit la photo à un carré de 224 pixels et appelle notre module
   Android.
2. `modules/diagnostic-local/…/DiagnosticLocalModule.kt` est la seule partie en Kotlin. JavaScript ne
   sait pas exécuter le modèle rapidement ; ce petit module appelle la bibliothèque officielle ONNX
   Runtime. Il range les pixels par couleur, les normalise et renvoie un score par classe.
3. `interpreter`, dans `calculModele.js`, change les scores en probabilités (*softmax*), garde la plus
   grande, puis la compare au seuil. Cette fonction ne dépend pas du téléphone : elle est testée.

**Question.** Que se passe-t-il si le téléphone normalise les pixels autrement que l'entraînement ?

## 9. Le design et les animations

- `Verre` superpose un fond translucide, un reflet en haut et une bordure fine. `VerreFlou` ajoute un
  vrai flou : on le garde pour la barre et les panneaux posés sur la carte, car le flou coûte cher.
- `Tactile` réduit légèrement un bouton quand on le touche et fait vibrer le téléphone.
- Une valeur partagée (`useSharedValue`) appartient à l'animation, pas à React. La changer avec
  `.set()` ne redessine pas l'écran : c'est ce qui garde l'animation fluide.
- Si le téléphone demande de réduire les animations, Reanimated les coupe.

**Question.** Pourquoi ne pas animer la barre d'onglets avec `useState` ?

## 10. S'entraîner

- Changer une couleur dans `theme.js`.
- Ajouter un texte dans `i18n/fr.js` sans l'ajouter en arabe, puis lancer `npm test`.
- Passer en mode avion, prendre une photo, rétablir le réseau et revenir sur l'accueil.
