# 2. JavaScript et React Native

Ce cours contient ce qu'il faut pour lire `mobile/src/`. Tous les exemples viennent du projet ou lui ressemblent.

## Partie A. JavaScript

### Variables

```js
const rayon = 10;        // ne sera pas remplacée
let total = 0;           // pourra changer
total = total + 1;
```

On utilise `const` par défaut.

### Types courants

```js
'Tomate'                 // texte
0.93                     // nombre
true, false              // booléen
null                     // « rien », voulu
undefined                // « pas défini »
[1, 2, 3]                // tableau
{ id: 4, nom: 'Mildiou' } // objet : des noms et des valeurs
```

### Texte avec des variables

```js
`Bonjour ${nom}`         // guillemets obliques
```

### Fonctions

```js
function doubler(x) { return x * 2; }
const doubler = (x) => x * 2;   // la même, en « fonction fléchée »
```

Une fonction peut être rangée dans une variable et **donnée** à une autre. C'est la base des boutons : `onPress={envoyer}` donne la fonction, sans l'appeler. `onPress={envoyer()}` serait une erreur : elle serait appelée tout de suite.

### Prendre des morceaux

```js
const { latitude, longitude } = utilisateur;   // déstructuration
const [premier, second] = liste;
const copie = { ...utilisateur, nom: 'Ali' };  // copie, puis remplace nom
```

### Quatre signes à connaître

| Signe | Sens | Exemple |
| --- | --- | --- |
| `?.` | S'arrête si c'est vide, au lieu de planter | `d.maladie?.nom` |
| `??` | Valeur de secours si vide | `nom ?? 'Inconnu'` |
| `&&` | « Si oui, alors » | `erreur && <Message />` |
| `? :` | « Si… sinon… » | `actif ? 'oui' : 'non'` |

### Les tableaux

```js
liste.map((d) => d.nom)              // transforme chaque élément
liste.filter((d) => !d.lue)          // garde certains éléments
liste.find((d) => d.id === 'x')      // le premier qui convient
liste.reduce((s, d) => s + d.n, 0)   // résume en une valeur
```

### Attendre une réponse

Un serveur met du temps à répondre. Une **promesse** représente une valeur qui arrivera plus tard.

```js
async function charger() {
  try {
    const fiche = await lireFiche(4);  // attend, sans figer l'écran
    afficher(fiche);
  } catch (e) {
    montrerErreur(e);                  // si l'appel échoue
  }
}
```

`await` ne s'emploie que dans une fonction `async`.

### Importer et exporter

```js
import { Bouton } from './base';   // un élément nommé
import Carte from './Carte';       // l'élément principal
export default function Accueil() {}
```

## Partie B. React

### Un composant

Un composant est une **fonction qui renvoie ce qui s'affiche**.

```jsx
function Salut({ nom }) {
  return <Text>Bonjour {nom}</Text>;
}

<Salut nom="Amina" />
```

- Le mélange de balises et de JavaScript s'appelle **JSX**.
- `{ nom }` est une **prop** : un réglage donné par le parent. Le composant ne la modifie pas.
- Les accolades `{…}` dans le JSX contiennent du JavaScript.

### L'état : `useState`

```jsx
const [compte, setCompte] = useState(0);
<Bouton titre={`${compte}`} onPress={() => setCompte(compte + 1)} />
```

`compte` est la valeur, `setCompte` la change **et redessine l'écran**. Écrire `compte = 1` ne redessinerait rien. C'est l'idée centrale de React : *l'écran est le résultat de l'état*. On ne dit pas « change ce texte », on change l'état.

### Agir après l'affichage : `useEffect`

```jsx
useEffect(() => { charger(); }, [id]);
```

Exécute la fonction après l'affichage, puis à chaque changement de `id`. Avec `[]`, une seule fois.

### Les autres hooks du projet

| Hook | Rôle | Exemple |
| --- | --- | --- |
| `useRef` | Garde une valeur sans redessiner | La caméra, dans `Scan.js` |
| `useCallback` | Garde la même fonction | `actualiser`, dans `Accueil.js` |
| `useMemo` | Garde le résultat d'un calcul | Le filtre, dans `Historique.js` |
| `useSelector` | Lit Redux | Partout |
| `useDispatch` | Lance une action Redux | Partout |

Un hook s'appelle toujours en haut du composant, jamais dans un `if` ou une boucle. Un hook peut être écrit par nous : `useT`, `useNoms`, `useDonnees`.

### Les listes

```jsx
{liste.map((d) => <LigneDiagnostic key={d.id} diagnostic={d} />)}
```

La `key` permet à React de savoir quelle ligne a changé.

## Partie C. React Native

React Native utilise les mêmes idées, mais affiche de **vrais éléments Android ou iOS**, pas une page web.

| Web | React Native |
| --- | --- |
| `<div>` | `<View>` |
| `<p>`, `<span>` | `<Text>` : tout texte doit être dedans |
| `<img>` | `<Image>` |
| `<input>` | `<TextInput>` |
| `<button>` | `<Pressable>` |
| Longue liste | `<FlatList>` : ne dessine que le visible |

### Les styles

```js
const styles = StyleSheet.create({
  ligne: { flexDirection: 'row', gap: 12, padding: 16 },
});
<View style={[styles.ligne, actif && styles.active]} />
```

Pas de fichier CSS. Les tailles sont en unités indépendantes de l'écran. Avec **Flexbox**, on place les éléments en colonne (par défaut) ou en ligne (`row`). `flex: 1` prend la place libre.

### Expo

Expo est une boîte à outils au-dessus de React Native : caméra, GPS, SQLite, coffre. Il permet de lancer l'application sans ouvrir Android Studio.

- **Expo Go** : application qui charge notre code pendant le développement. Elle ne contient pas notre module Kotlin.
- **APK** : l'application finale, avec tout dedans.

### La navigation

Deux types, dans `navigation/index.js` :

- **Onglets** : Accueil, Historique, Scanner, Carte, Profil ;
- **Pile** : un écran s'ouvre par-dessus, et « retour » le retire.

```js
navigation.navigate('Resultat', { id: 'abc' });  // ouvre avec une donnée
route.params.id                                  // la lit de l'autre côté
```

## Partie D. Redux

### Pourquoi

L'accueil, l'historique et le résultat affichent les mêmes diagnostics. Sans Redux, il faudrait se les passer d'écran en écran. Redux les range dans un **magasin** (*store*) unique.

```mermaid
flowchart LR
    E[Écran] -->|dispatch| A[Action]
    A --> R[Reducer]
    R --> S[(Store)]
    S -->|useSelector| E
```

1. L'écran lance une **action** : `dispatch(connecter(...))`.
2. Le **reducer** calcule le nouvel état.
3. Les écrans qui lisent cette donnée se redessinent seuls.

Une action qui appelle le serveur s'appelle un **thunk**. Elle produit `pending`, puis `fulfilled` ou `rejected`.

Dans un reducer, on écrit `etat.liste = payload`. Redux Toolkit transforme cette écriture en une copie, grâce à la bibliothèque Immer.

### Les trois mémoires

| Mémoire | Pour quoi | Survit au redémarrage |
| --- | --- | --- |
| `useState` | Un seul écran : texte tapé | Non |
| Redux | Plusieurs écrans : session, historique | Non |
| SQLite, SecureStore | Ce qu'il ne faut pas perdre | Oui |

## Partie E. Le hors ligne

C'est le point fort de la partie mobile :

1. La photo est **enregistrée d'abord**, envoyée ensuite.
2. Sans réseau, elle garde l'état `en_attente` et le téléphone donne un avis provisoire.
3. Au retour sur l'accueil, `synchroniser()` envoie ce qui attend.
4. L'identifiant est créé par le téléphone. Un double envoi ne crée donc pas de doublon.

Détail : [parcours 2](08-parcours-complets.md#parcours-2-une-photo-sans-réseau).

## Partie F. Le module Kotlin

JavaScript est trop lent, et n'a pas directement accès à la bibliothèque de calcul ONNX Runtime. Nous avons donc écrit un petit **module natif** de 57 lignes en Kotlin. JavaScript lui donne une photo ; il renvoie 19 scores. Voir [l'explication ligne par ligne](code/11-mobile-tests-et-kotlin.md).

## Vérifiez-vous

1. Quelle différence entre une prop et un état ?
2. Pourquoi `onPress={envoyer}` et pas `onPress={envoyer()}` ?
3. Pourquoi l'historique est-il dans Redux **et** dans SQLite ?
4. Que se passe-t-il à l'écran quand on appelle `setErreur(...)` ?
5. Pourquoi `FlatList` plutôt que `map` pour l'historique ?

<details><summary>Réponses</summary>

1. La prop vient du parent et ne se modifie pas. L'état appartient au composant, et le changer le redessine.
2. Sans parenthèses, on donne la fonction. Avec, on l'appellerait pendant l'affichage.
3. Redux sert à afficher vite et partout ; SQLite survit à la fermeture.
4. React rappelle le composant et affiche le nouveau résultat.
5. `FlatList` ne dessine que les lignes visibles, donc une longue liste reste fluide.

</details>

Suite : [Python, Django et l'API](03-python-django-api.md).
