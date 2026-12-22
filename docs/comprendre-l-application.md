# Comprendre le code de l'application

À lire avec le dossier `mobile/src/` ouvert dans VS Code.

## 1. Où se trouve quoi

| Dossier | Rôle |
| --- | --- |
| `App.js` | Démarrage : réglages, session, puis navigation |
| `navigation/` | Quels écrans existent et comment on passe de l'un à l'autre |
| `ecrans/` | Un fichier par écran |
| `composants/` | Morceaux réutilisés : bouton, champ, message, carte |
| `store/` | Redux : les données partagées par plusieurs écrans |
| `api/` | Appels au serveur, jetons et erreurs |
| `stockage/` | SQLite (historique) et coffre sécurisé (jetons) |
| `services/` | Photo, position, identifiants |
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
5. Sans réseau, la ligne reste en attente. `synchroniser()` la renverra au retour sur l'accueil.
6. `Resultat.js` lit le diagnostic dans Redux et affiche le bon message.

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

## 8. S'entraîner

- Changer une couleur dans `theme.js`.
- Ajouter un texte dans `i18n/fr.js` sans l'ajouter en arabe, puis lancer `npm test`.
- Passer en mode avion, prendre une photo, rétablir le réseau et revenir sur l'accueil.
