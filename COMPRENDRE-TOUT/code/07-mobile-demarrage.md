# Code 7 : le démarrage de l'application mobile

Avant cette page, lisez [le cours JavaScript et React Native](../02-javascript-et-react-native.md). Ces fichiers préparent l'application : réglages, couleurs, polices, traductions et navigation.

## Fichiers de cette partie

- [mobile/package.json](#f-mobile-package-json)
- [mobile/app.json](#f-mobile-app-json)
- [mobile/index.js](#f-mobile-index-js)
- [mobile/metro.config.js](#f-mobile-metro-config-js)
- [mobile/eslint.config.js](#f-mobile-eslint-config-js)
- [mobile/.env.example](#f-mobile-env-example)
- [mobile/src/App.js](#f-mobile-src-app-js)
- [mobile/src/config.js](#f-mobile-src-config-js)
- [mobile/src/theme.js](#f-mobile-src-theme-js)
- [mobile/src/polices.js](#f-mobile-src-polices-js)
- [mobile/src/i18n/index.js](#f-mobile-src-i18n-index-js)
- [mobile/src/i18n/fr.js](#f-mobile-src-i18n-fr-js)
- [mobile/src/i18n/ar.js](#f-mobile-src-i18n-ar-js)
- [mobile/src/navigation/index.js](#f-mobile-src-navigation-index-js)

<a id="f-mobile-package-json"></a>

## `mobile/package.json`

**Rôle.** La carte d'identité de l'application : bibliothèques et commandes. `~58.0.0` accepte les corrections ; `^3.0.0` accepte aussi les nouveautés sans rupture.

```json
1  {
2    "name": "agrivision-mobile",
3    "version": "1.0.0",
4    "main": "index.js",
5    "dependencies": {
```

Nom, version et premier fichier exécuté.

```json
6      "@expo-google-fonts/ibm-plex-sans-arabic": "^0.4.2",
7      "@expo-google-fonts/inter": "^0.4.3",
8      "@expo/metro-runtime": "~58.0.19",
9      "@expo/vector-icons": "^15.1.1",
```

Polices arabe et latine, rafraîchissement du code pendant le développement, icônes.

```json
10      "@react-navigation/bottom-tabs": "^7.24.0",
11      "@react-navigation/native": "^7.5.5",
12      "@react-navigation/native-stack": "^7.22.0",
```

Navigation : barre d'onglets, base commune et pile d'écrans.

```json
13      "@reduxjs/toolkit": "^2.16.0",
```

Redux Toolkit : la mémoire partagée de l'application.

```json
14      "axios": "^1.22.0",
```

Axios : les appels à l'API.

```json
15      "expo": "~58.1.4",
16      "expo-asset": "~58.0.21",
17      "expo-blur": "~58.0.7",
18      "expo-build-properties": "~58.0.12",
```

Expo, fichiers livrés avec l'app, flou de l'effet verre, réglages de fabrication.

```json
19      "expo-camera": "~58.0.15",
20      "expo-constants": "^58.0.16",
21      "expo-file-system": "~58.0.18",
22      "expo-font": "~58.0.12",
23      "expo-haptics": "~58.0.8",
24      "expo-image-manipulator": "~58.0.16",
25      "expo-image-picker": "~58.0.10",
26      "expo-linear-gradient": "~58.0.4",
```

Caméra, configuration, fichiers, polices, vibration, préparation d'image, galerie et dégradés.

```json
27      "expo-location": "~58.0.24",
28      "expo-secure-store": "~58.0.4",
29      "expo-speech": "~58.0.4",
30      "expo-sqlite": "~58.0.19",
31      "expo-status-bar": "~58.0.6",
```

GPS, coffre chiffré, base SQLite, barre d'état du téléphone.

```json
32      "react": "19.3.0",
33      "react-dom": "^19.3.0",
34      "react-native": "0.88.2",
```

React et React Native.

```json
35      "react-native-reanimated": "^4.7.1",
36      "react-native-safe-area-context": "~5.11.1",
37      "react-native-screens": "~4.31.0",
38      "react-native-svg": "^15.16.0",
39      "react-native-web": "^0.21.4",
40      "react-native-webview": "^14.0.1",
41      "react-native-worklets": "^0.13.3",
42      "react-redux": "^9.3.2"
```

Animations, zones sûres autour de l'encoche, écrans natifs, dessins SVG, version navigateur, page web intégrée (la carte), moteur des animations et lien entre React et Redux.

```json
43    },
44    "scripts": {
45      "start": "expo start",
46      "android": "expo start --android",
47      "ios": "expo start --ios",
48      "web": "expo start --web",
49      "test": "jest",
50      "lint": "eslint ."
51    },
52    "private": true,
```

Les commandes : `npm start`, `npm test`, `npm run lint`… `private` empêche une publication accidentelle.

```json
53    "devDependencies": {
54      "@testing-library/react-native": "^14.1.1",
55      "eslint": "^9.39.5",
56      "eslint-config-expo": "~58.0.4",
57      "jest": "^30.5.2",
58      "jest-expo": "~58.0.17",
59      "react-test-renderer": "^19.3.0"
60    },
```

Outils utilisés seulement pour développer : tests et contrôle du code.

```json
61    "jest": {
62      "preset": "jest-expo",
63      "testMatch": [
64        "**/tests/*.test.js"
65      ],
66      "setupFiles": [
67        "./src/tests/preparation.js"
68      ],
```

Où sont les tests et quoi préparer avant.

```json
69      "collectCoverageFrom": [
70        "src/store/*.js",
71        "src/api/client.js",
72        "src/services/calculModele.js",
73        "src/services/serveur.js",
74        "src/ecrans/*.js",
75        "src/composants/*.js",
76        "src/i18n/index.js",
77        "!**/*.web.js"
78      ],
```

Fichiers mesurés par la couverture. Le `!` exclut les versions navigateur.

```json
79      "transformIgnorePatterns": [
80        "/node_modules/(?!(.pnpm|react-native|@react-native|@react-native-community|expo|@expo|@expo-google-fonts|react-navigation|@react-navigation|standard-navigation|react-redux|@reduxjs|immer|redux|redux-thunk|reselect))",
81        "/node_modules/react-native-reanimated/plugin/"
82      ]
83    }
84  }
```

Bibliothèques à traduire avant que Jest puisse les lire.

<a id="f-mobile-app-json"></a>

## `mobile/app.json`

**Rôle.** Décrit l'application au téléphone : nom, icône, autorisations.

```json
1  {
2    "expo": {
3      "name": "AgriVision Maroc",
4      "slug": "agrivision-maroc",
5      "scheme": "agrivision",
6      "version": "1.0.0",
7      "orientation": "portrait",
8      "icon": "./assets/icon.png",
9      "userInterfaceStyle": "dark",
```

Nom affiché, adresse technique, version, portrait seulement, icône, thème sombre.

```json
10      "android": {
11        "package": "ma.agrivision.app",
12        "adaptiveIcon": {
13          "backgroundColor": "#0B0A18",
14          "foregroundImage": "./assets/android-icon-foreground.png"
15        },
```

Identifiant Android unique au monde et icône adaptative.

```json
16        "blockedPermissions": [
17          "android.permission.RECORD_AUDIO"
18        ],
19        "versionCode": 1
20      },
```

Interdit le micro, dont nous n'avons pas besoin. `versionCode` doit augmenter à chaque nouvelle version publiée.

```json
21      "ios": {
22        "supportsTablet": true,
23        "bundleIdentifier": "ma.agrivision.app"
24      },
25      "web": {
26        "favicon": "./assets/favicon.png"
27      },
```

Équivalents iPhone et navigateur.

```json
28      "extra": {
29        "supportsRTL": true
30      },
```

Autorise l'écriture de droite à gauche pour l'arabe.

```json
31      "plugins": [
32        "expo-font",
33        "expo-asset",
```

Modules à ajouter au moment de la fabrication.

```json
34        [
35          "expo-build-properties",
36          {
37            "android": {
38              "usesCleartextTraffic": true,
39              "minSdkVersion": 29,
40              "useLegacyPackaging": true
41            }
42          }
43        ],
```

Android 10 minimum. Le HTTP est autorisé pour parler au PC de la salle ; c'est `serveur.js` qui l'interdit sur Internet.

```json
44        "expo-sqlite",
45        "expo-secure-store",
```

Base locale et coffre.

```json
46        [
47          "expo-camera",
48          {
49            "cameraPermission": "AgriVision utilise la caméra pour photographier vos plantes.",
50            "recordAudioAndroid": false
51          }
52        ],
53        [
54          "expo-image-picker",
55          {
56            "photosPermission": "AgriVision lit la photo de plante que vous choisissez."
57          }
58        ],
```

Phrases affichées quand Android demande la caméra ou les photos.

```json
59        [
60          "expo-location",
61          {
62            "locationWhenInUsePermission": "AgriVision utilise votre position pour placer un foyer ou votre zone d'alerte."
63          }
64        ]
65      ],
66      "backgroundColor": "#07070F"
67    }
68  }
```

Phrase pour la position, puis couleur du fond pendant l'ouverture.

<a id="f-mobile-index-js"></a>

## `mobile/index.js`

**Rôle.** Le tout premier fichier exécuté.

```javascript
1  import { registerRootComponent } from 'expo';
2
3  import App from './src/App';
```

Importe l'outil d'Expo et notre composant principal.

```javascript
5  registerRootComponent(App);
```

Dit au téléphone : « affiche ce composant ».

<a id="f-mobile-metro-config-js"></a>

## `mobile/metro.config.js`

**Rôle.** Règle Metro, l'outil qui rassemble tout le code en un seul paquet.

```javascript
1  // Metro prépare le code et les fichiers de l'application.
2  const { getDefaultConfig } = require('expo/metro-config');
3  const path = require('path');
4
5  const config = getDefaultConfig(__dirname);
```

Part des réglages normaux d'Expo.

```javascript
6  // Le modèle d'IA vit dans ml/modele : le téléphone et le serveur utilisent le même fichier.
7  config.watchFolders = [...(config.watchFolders ?? []), path.resolve(__dirname, '../ml/modele')];
```

Surveille aussi le dossier du modèle d'IA, situé hors de `mobile/`.

```javascript
8  // Ce dossier n'a pas de node_modules : on indique celui de l'application.
9  config.resolver.nodeModulesPaths = [path.resolve(__dirname, 'node_modules')];
```

Indique où trouver les bibliothèques.

```javascript
10  config.resolver.assetExts.push('onnx');
```

Traite `.onnx` comme un fichier à livrer, comme une image.

```javascript
12  module.exports = config;
```

Rend ces réglages disponibles.

<a id="f-mobile-eslint-config-js"></a>

## `mobile/eslint.config.js`

**Rôle.** ESLint relit le code et signale les erreurs courantes.

```javascript
1  const expo = require('eslint-config-expo/flat');
2
3  module.exports = [
4    ...expo,
5    { ignores: ['dist/*', 'node_modules/*'] },
```

Reprend les règles d'Expo et ignore les dossiers générés.

```javascript
 6    {
 7      // Charger des données au montage d'un écran, puis les ranger dans l'état, est voulu ici.
 8      rules: {
 9        'react-hooks/set-state-in-effect': 'off',
10        // N'existe plus sur Android, mais encore dans le navigateur : l'erreur serait invisible.
11        'no-restricted-properties': ['error', { object: 'StyleSheet', property: 'absoluteFillObject' }],
12      },
13    },
```

Adapte deux règles. La seconde interdit une fonction disparue sur Android.

```javascript
14    {
15      // Les tests utilisent aussi les fonctions ajoutées par la fausse base locale.
16      files: ['src/tests/*.js'],
17      rules: { 'import/namespace': 'off' },
18    },
19  ];
```

Assouplit une règle, uniquement dans les tests.

<a id="f-mobile-env-example"></a>

## `mobile/.env.example`

**Rôle.** Modèle de fichier de réglages local.

```text
1  # À copier en .env seulement si l’adresse trouvée automatiquement ne convient pas.
2  # EXPO_PUBLIC_API_URL=http://192.168.1.20:8000/api
```

Adresse de l'API, à donner seulement si la détection automatique échoue.

<a id="f-mobile-src-app-js"></a>

## `mobile/src/App.js`

**Rôle.** La racine de l'application : elle attend que tout soit prêt.

```javascript
 1  import { useFonts } from 'expo-font';
 2  import { StatusBar } from 'expo-status-bar';
 3  import { useEffect } from 'react';
 4  import { SafeAreaProvider } from 'react-native-safe-area-context';
 5  import { Provider, useDispatch, useSelector } from 'react-redux';
 6
 7  import { Attente } from './composants/base';
 8  import { appliquerSens } from './composants/ChoixLangue';
 9  import Navigation from './navigation';
10  import { creerStore } from './store';
11  import { chargerHistorique } from './store/historique';
12  import { chargerPreferences } from './store/preferences';
13  import { restaurerSession } from './store/session';
14  import { FICHIERS_POLICES } from './polices';
```

Imports.

```javascript
16  const store = creerStore();
```

Crée la mémoire Redux, une seule fois.

```javascript
18  function Demarrage() {
19    const dispatch = useDispatch();
20    const [policesPretes, erreurPolices] = useFonts(FICHIERS_POLICES);
21    const pret = useSelector((e) => e.session.prete && e.preferences.pretes);
22    const utilisateurId = useSelector((e) => e.session.utilisateur?.id);
23    const langue = useSelector((e) => e.preferences.langue);
```

Charge les polices et lit dans Redux si l'application est prête, qui est connecté et quelle langue est choisie. `?.` évite une erreur si personne n'est connecté.

```javascript
25    useEffect(() => {
26      dispatch(chargerPreferences());
27      dispatch(restaurerSession());
28    }, [dispatch]);
```

Au premier affichage : lit les réglages et retrouve la session.

```javascript
29    useEffect(() => { if (pret) appliquerSens(langue); }, [pret, langue]);
```

Dès que c'est prêt, applique le sens de lecture.

```javascript
30    // L'historique local s'affiche tout de suite, avant toute réponse du serveur.
31    useEffect(() => {
32      if (utilisateurId) dispatch(chargerHistorique());
33    }, [dispatch, utilisateurId]);
```

Quand quelqu'un est connecté, affiche son historique local.

```javascript
35    // Si une police manque, la police du téléphone prend le relais.
36    return pret && (policesPretes || erreurPolices) ? <Navigation /> : <Attente />;
37  }
```

Navigation si tout est prêt, sinon écran d'attente.

```javascript
39  export default function App() {
40    return (
41      <Provider store={store}>
42        <SafeAreaProvider>
43          <Demarrage />
44          <StatusBar style="light" />
45        </SafeAreaProvider>
46      </Provider>
47    );
48  }
```

Les enveloppes : `Provider` donne Redux à tous les écrans, `SafeAreaProvider` connaît l'encoche.

<a id="f-mobile-src-config-js"></a>

## `mobile/src/config.js`

**Rôle.** Trouve l'adresse du serveur.

```javascript
1  import Constants from 'expo-constants';
2
3  // Adresse de l'API :
4  // 1. EXPO_PUBLIC_API_URL si elle est définie dans le fichier .env ;
5  // 2. sinon, le PC qui a lancé « npx expo start », sur le port 8000.
```

Import et règle de choix.

```javascript
 6  function trouverAdresse() {
 7    if (process.env.EXPO_PUBLIC_API_URL) return process.env.EXPO_PUBLIC_API_URL;
 8    const pc = Constants.expoConfig?.hostUri?.split(':')[0];
 9    return `http://${pc || 'localhost'}:8000/api`;
10  }
```

D'abord le fichier `.env`, sinon l'adresse du PC qui a lancé Expo. `split(':')[0]` garde ce qui précède les deux-points.

```javascript
12  export const API_URL = trouverAdresse();
13  export const RAYON_ALERTE_KM = 10;
14  export const CASABLANCA = { latitude: 33.5731, longitude: -7.5898 };
```

Adresse, rayon de 10 km et centre par défaut de la carte.

<a id="f-mobile-src-theme-js"></a>

## `mobile/src/theme.js`

**Rôle.** Toute l'identité visuelle à un seul endroit. Modifiez une couleur ici, elle change partout.

```javascript
1  // Identité visuelle : une seule source pour les couleurs, les tailles et les polices.
2  export const couleurs = {
3    fond: '#07070F',
4    fondHaut: '#0F0D22',
5    texte: '#F6F6FF',
6    texteDoux: '#A9AFCB', // 8,6:1 sur le fond : lisible même au soleil
7    violet: '#8B5CF6',
8    violetClair: '#B7A1FF',
9    cyan: '#22D3EE',
```

Couleurs du fond, du texte et couleurs principales. `#RRVVBB` donne le rouge, le vert et le bleu en base 16.

```javascript
10    // Verre : un lilas presque transparent, posé sur le fond lumineux.
11    verre: 'rgba(168,158,255,0.065)',
12    verreFort: 'rgba(178,168,255,0.12)',
13    verreOpaque: 'rgba(17,16,36,0.88)', // barres et panneaux posés sur une carte ou une caméra
14    bordure: 'rgba(200,192,255,0.15)',
15    reflet: 'rgba(255,255,255,0.30)',
```

Verre : couleurs presque transparentes. Le quatrième nombre de `rgba` est l'opacité, de 0 à 1.

```javascript
16    saine: '#34D399',
17    malade: '#FB7185',
18    doute: '#FBBF24',
19    neutre: '#A9AFCB',
20  };
```

Couleurs des résultats.

```javascript
22  /** Même couleur, plus ou moins transparente. */
23  export function voile(hexa, opacite) {
24    const n = parseInt(hexa.slice(1), 16);
25    return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${opacite})`;
26  }
```

Rend une couleur transparente. `>> 16` isole le rouge, `>> 8 & 255` le vert, `& 255` le bleu.

```javascript
28  export const degrades = {
29    principal: ['#7C3AED', '#4F46E5', '#0E7490'], // assez foncé pour un texte blanc
30    lumiere: ['#B7A1FF', '#22D3EE'],
31  };
```

Dégradés.

```javascript
33  export const espace = { xs: 4, s: 8, m: 16, l: 24, xl: 36 };
34  export const rayon = { s: 14, m: 22, l: 30, rond: 999 };
35  export const taille = { petit: 14, normal: 16, sousTitre: 18, titre: 30, geant: 40 };
36  export const HAUTEUR_BARRE = 74; // barre d'onglets flottante
37  export const HAUTEUR_ENTETE = 60;
```

Espaces, arrondis, tailles de texte et hauteurs des barres.

```javascript
39  // Une police par alphabet : Inter n'a pas de lettres arabes.
40  const POLICES = {
41    fr: { 400: 'Inter-400', 500: 'Inter-500', 600: 'Inter-600', 700: 'Inter-700' },
42    ar: { 400: 'PlexArabe-400', 500: 'PlexArabe-500', 600: 'PlexArabe-600', 700: 'PlexArabe-700' },
43  };
44  export const police = (langue, poids = 400) => POLICES[langue][poids];
```

Une police par alphabet et par épaisseur.

```javascript
46  const modele = (couleur, icone) => ({ couleur, fond: voile(couleur, 0.14), icone });
```

Crée un style à partir d'une couleur et d'une icône.

```javascript
48  // Un résultat ou un statut se lit toujours par un mot et une icône, pas seulement une couleur.
49  export const styleResultat = {
50    malade: modele(couleurs.malade, 'alert-circle'),
51    saine: modele(couleurs.saine, 'checkmark-circle'),
52    incertain: modele(couleurs.doute, 'help-circle'),
53    en_attente: modele(couleurs.neutre, 'time'),
54  };
```

Style des quatre résultats d'un diagnostic.

```javascript
56  export const styleRisque = {
57    faible: modele(couleurs.saine, 'shield-checkmark'),
58    moyen: modele(couleurs.doute, 'eye'),
59    eleve: modele(couleurs.malade, 'warning'),
60  };
```

Style des trois niveaux de risque, partagé par la météo et la carte.

```javascript
62  export const styleStatut = {
63    en_attente: modele(couleurs.doute, 'help-circle'),
64    confirme: modele(couleurs.malade, 'alert-circle'),
65    rejete: modele(couleurs.neutre, 'close-circle'),
66  };
```

Style des trois statuts d'un foyer.

<a id="f-mobile-src-polices-js"></a>

## `mobile/src/polices.js`

**Rôle.** Liste les fichiers de polices livrés dans l'application.

```javascript
 1  // Polices livrées dans l'application : elles s'affichent aussi sans réseau.
 2  import Ionicons from '@expo/vector-icons/Ionicons';
 3  import { IBMPlexSansArabic_400Regular } from '@expo-google-fonts/ibm-plex-sans-arabic/400Regular';
 4  import { IBMPlexSansArabic_500Medium } from '@expo-google-fonts/ibm-plex-sans-arabic/500Medium';
 5  import { IBMPlexSansArabic_600SemiBold } from '@expo-google-fonts/ibm-plex-sans-arabic/600SemiBold';
 6  import { IBMPlexSansArabic_700Bold } from '@expo-google-fonts/ibm-plex-sans-arabic/700Bold';
 7  import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
 8  import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
 9  import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
10  import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
```

Importe chaque épaisseur.

```javascript
12  export const FICHIERS_POLICES = {
13    ...Ionicons.font, // les icônes sont aussi une police : sans elle, elles apparaissent en retard
14    'Inter-400': Inter_400Regular,
15    'Inter-500': Inter_500Medium,
16    'Inter-600': Inter_600SemiBold,
17    'Inter-700': Inter_700Bold,
18    'PlexArabe-400': IBMPlexSansArabic_400Regular,
19    'PlexArabe-500': IBMPlexSansArabic_500Medium,
20    'PlexArabe-600': IBMPlexSansArabic_600SemiBold,
21    'PlexArabe-700': IBMPlexSansArabic_700Bold,
22  };
```

Donne un nom court à chacune. `...Ionicons.font` recopie dans la liste celles des icônes.

<a id="f-mobile-src-i18n-index-js"></a>

## `mobile/src/i18n/index.js`

**Rôle.** Traductions et formats. « i18n » veut dire *internationalization* : 18 lettres entre le i et le n.

```javascript
1  // Traductions : useT() donne la fonction t('cle', { variable }).
2  import { useCallback } from 'react';
3  import { useSelector } from 'react-redux';
4
5  import ar from './ar';
6  import fr from './fr';
7
8  const textes = { fr, ar };
```

Imports et réunion des deux langues.

```javascript
10  export function traduire(langue, cle, variables = {}) {
11    const texte = textes[langue][cle] ?? fr[cle] ?? cle;
12    return texte.replace(/\{(\w+)\}/g, (_, nom) => variables[nom] ?? '');
13  }
```

Cherche le texte, sinon le français, sinon affiche la clé. Remplace ensuite `{nom}` par sa valeur.

```javascript
15  export function useLangue() {
16    return useSelector((etat) => etat.preferences.langue);
17  }
```

Lit la langue dans Redux.

```javascript
19  export function useT() {
20    const langue = useLangue();
21    return useCallback((cle, variables) => traduire(langue, cle, variables), [langue]);
22  }
```

`useT` donne la fonction `t`. `useCallback` garde la même fonction tant que la langue ne change pas.

```javascript
24  /** Texte d'une erreur venue de l'API ou du téléphone. */
25  export const cleErreur = (erreur) =>
26    (`erreur_${erreur?.code}` in fr ? `erreur_${erreur.code}` : 'erreur_inconnue');
```

Transforme un code d'erreur en clé de traduction.

```javascript
28  // Chiffres occidentaux (0-9) dans les deux langues, comme c'est l'usage au Maroc.
29  const LOCALES = { fr: 'fr-FR', ar: 'ar-MA-u-nu-latn' };
```

Formats français et arabe du Maroc, avec les chiffres 0 à 9.

```javascript
31  export function formaterDate(iso, langue) {
32    return new Date(iso).toLocaleDateString(LOCALES[langue], {
33      day: 'numeric', month: 'long', year: 'numeric',
34    });
35  }
```

« 2026-12-23 » devient « 23 décembre 2026 ».

```javascript
37  export function formaterDistance(metres, langue) {
38    const unites = langue === 'ar' ? ['م', 'كلم'] : ['m', 'km'];
39    if (metres < 1000) return `${Math.round(metres / 10) * 10} ${unites[0]}`;
40    const km = (metres / 1000).toFixed(1);
41    return `${langue === 'fr' ? km.replace('.', ',') : km} ${unites[1]}`;
42  }
```

En dessous de 1 km : mètres arrondis à la dizaine. Au-dessus : kilomètres avec un chiffre après la virgule.

<a id="f-mobile-src-i18n-fr-js"></a>

## `mobile/src/i18n/fr.js`

**Rôle.** Tous les textes français. Chaque ligne associe une clé à un texte : `annuler: 'Annuler'`. Un écran écrit `t('annuler')`, jamais le texte lui-même.

```javascript
1  export default {
2    // Commun
3    reessayer: 'Réessayer', annuler: 'Annuler', enregistrer: 'Enregistrer', continuer: 'Continuer',
4    ouvrirReglages: 'Ouvrir les réglages', supprimer: 'Supprimer', fermer: 'Fermer', retour: 'Retour',
5    menuCompte: 'Compte',
```

Mots communs.

```javascript
6    // Onglets et titres
7    accueil: 'Accueil', scan: 'Scanner', historique: 'Historique', carte: 'Carte', profil: 'Profil',
8    resultat: 'Résultat', fiche: 'Fiche maladie', signalement: 'Signaler un foyer',
9    alertes: 'Alertes', statistiques: 'Statistiques', comptes: 'Comptes', zone: 'Zone d’alerte',
```

Titres des onglets et des écrans.

```javascript
10    // Présentation
11    slogan: 'Photographiez une feuille, obtenez un premier avis.',
12    intro1: 'Prenez en photo une plante : tomate, olivier, rosier, menthe…',
13    intro2: 'Lisez le résultat et les conseils pour agir.',
14    intro3: 'Recevez une alerte quand un foyer apparaît à moins de 10 km.',
15    avertissement: 'Le résultat est une aide. Il ne remplace pas l’avis d’un technicien agricole.',
16    commencer: 'Commencer', introTitre1: 'Scannez', introTitre2: 'Comprenez', introTitre3: 'Anticipez',
```

Présentation et avertissement.

```javascript
17    // Connexion
18    connexion: 'Connexion', inscription: 'Créer un compte', nom: 'Nom', email: 'Email',
19    motDePasse: 'Mot de passe', motDePasseAide: '8 caractères ou plus', seConnecter: 'Se connecter',
20    creerCompte: 'Créer mon compte', pasDeCompte: 'Pas encore de compte ?',
21    connexionAide: 'Heureux de vous revoir.', inscriptionAide: 'Gratuit, en moins d’une minute.',
22    afficherMotDePasse: 'Afficher le mot de passe', masquerMotDePasse: 'Masquer le mot de passe',
23    serveur: 'Serveur', serveurAide: 'Adresse du PC sur le Wi-Fi, ou nom de domaine.',
24    serveurInvalide: 'Adresse refusée. Sur Internet, elle doit utiliser HTTPS.',
25    serveurMuet: 'Aucun serveur AgriVision ne répond à cette adresse.', serveurOk: 'Serveur connecté.',
26    dejaCompte: 'Déjà un compte ?', sessionExpiree: 'Votre session a expiré. Reconnectez-vous.',
27    champObligatoire: 'Ce champ est obligatoire.', emailInvalide: 'Cet email n’est pas valide.',
28    motDePasseCourt: 'Le mot de passe doit avoir 8 caractères ou plus.',
```

Connexion, inscription et choix du serveur.

```javascript
29    // Accueil
30    bonjour: 'Bonjour {nom}', scannerPlante: 'Scanner une plante',
31    scannerAide: 'Un premier avis en quelques secondes', explorerCarte: 'Explorer la carte',
32    zoneActive: 'Zone active', rayonZone: 'Rayon de 10 km', nouvelles: 'nouvelle(s)',
33    derniersDiagnostics: 'Derniers diagnostics', alertesRecentes: 'Alertes récentes',
34    toutVoir: 'Tout voir', aucunDiagnostic: 'Aucun diagnostic pour l’instant.',
35    aucunDiagnosticAide: 'Photographiez une feuille pour commencer.',
36    aucuneAlerte: 'Aucune alerte.',
37    activerZone: 'Choisissez votre zone pour recevoir les alertes des foyers proches.',
38    choisirZone: 'Choisir ma zone', nonLue: 'Nouvelle',
```

Accueil. `{nom}` sera remplacé.

```javascript
39    // Météo
40    meteoTitre: 'Mildiou : risque météo', meteoActiver: 'Accepter et activer',
41    meteoAccord: 'L’app peut vous prévenir quand le temps favorise le mildiou. Votre zone, arrondie à 10 km environ, est envoyée au service météo Open-Meteo.',
42    meteo_faible: 'Le temps prévu ne favorise pas le mildiou.',
43    meteo_moyen: 'Une journée humide est prévue. Aérez les cultures et évitez de mouiller le feuillage.',
44    meteo_eleve: 'Deux jours humides et doux de suite : temps idéal pour le mildiou. Contrôlez tomates et pommes de terre chaque jour.',
45    meteoPluie: 'pluie {mm} mm', meteoHumide: '{heures} h humides',
46    meteoNote: 'Estimation d’après les critères de Hutton. Données : Open-Meteo.',
47    meteoErreur: 'La météo n’est pas disponible pour le moment.',
48    aujourdhui: 'Aujourd’hui', demain: 'Demain', apresDemain: 'Après-dem.',
```

Risque de mildiou et météo sur l'accueil.

```javascript
49    // Scan
50    cameraNecessaire: 'La caméra sert à photographier la plante.',
51    autoriserCamera: 'Autoriser la caméra', galerie: 'Choisir dans la galerie',
52    prendrePhoto: 'Prendre la photo', cadrer: 'Cadrez une seule feuille, de près et bien éclairée.',
53    analyser: 'Analyser', reprendre: 'Reprendre', analyseEnCours: 'Analyse de la photo…',
54    allumerFlash: 'Allumer la lampe', eteindreFlash: 'Éteindre la lampe', apercu: 'Votre photo',
55    apercuAide: 'La feuille doit être nette et bien visible.',
```

Scan.

```javascript
56    // Résultat
57    malade: 'Plante malade', saine: 'Aucune maladie détectée', incertain: 'Résultat incertain',
58    en_attente_envoi: 'En attente d’envoi', refuse: 'Photo refusée',
59    avisProvisoire: 'Avis provisoire du téléphone. Le serveur le vérifiera au retour du réseau.',
60    confianceCourt: 'confiance',
61    confiance: 'Confiance : {valeur} %',
62    simulation: 'Résultat simulé : le modèle d’IA n’est pas encore installé. Ne pas en tenir compte.',
63    incertainAide: 'Reprenez la photo : une seule feuille, nette, de près, en plein jour.',
64    possiblesTitre: 'Maladies à comparer', possiblesAide: 'Ces maladies se ressemblent. Ouvrez les fiches et comparez les symptômes avec votre plante.',
65    attenteAide: 'La photo est enregistrée. Elle sera analysée au retour de la connexion.',
66    refuseAide: 'Le serveur n’a pas pu lire cette photo. Prenez-en une autre.',
67    saineAide: 'Surveillez vos plants et refaites une photo si des taches apparaissent.',
68    envoyerMaintenant: 'Envoyer maintenant', voirFiche: 'Voir la fiche et les conseils',
69    ecouter: 'Écouter les conseils', arreterLecture: 'Arrêter la lecture',
70    signalerFoyer: 'Signaler ce foyer', autrePhoto: 'Prendre une autre photo',
71    introuvable: 'Cet élément n’est plus disponible.',
72    culture_Tomate: 'Tomate', 'culture_Pomme de terre': 'Pomme de terre', culture_Poivron: 'Poivron',
73    culture_Olivier: 'Olivier',
```

Résultat et noms des cultures.

```javascript
74    // Diagnostic complet
75    complet: 'Diagnostic complet', completAide: 'Une IA en ligne reconnaît toutes les plantes et explique le problème, les causes et quoi faire.',
76    completVerifier: 'Votre plante n’est pas celle indiquée, ou vous voulez plus de détails ? Une IA en ligne examine la photo.',
77    completAccord: 'La photo est envoyée à Google (Gemini), qui peut l’utiliser pour améliorer ses services. Votre nom et votre position ne sont pas envoyés.',
78    completDemander: 'Accepter et lancer', completLancer: 'Lancer le diagnostic complet',
79    completEnCours: 'Une IA examine votre plante…', completNote: 'Avis donné par une IA en ligne. Elle peut se tromper.',
80    pasUnePlante: 'Aucune plante reconnue sur cette photo.', pasUnePlanteAide: 'Photographiez la plante de près, en plein jour.',
81    certitude: 'Certitude', gravite: 'Gravité', niveau_faible: 'faible', niveau_moyenne: 'moyenne', niveau_elevee: 'élevée',
82    prevention: 'Prévention', autres_possibilites: 'Autres possibilités',
```

Diagnostic complet par Gemini, avec la demande d'accord.

```javascript
83    // Suivi après le diagnostic
84    planTitre: 'Votre plan d’action', planAide: 'Cochez une étape pour commencer le suivi de cette plante.',
85    controlePrevu: 'Contrôle prévu le {date}', controleMaintenant: 'C’est le moment de vérifier cette plante.',
86    controler: 'Reprendre une photo', pasMieux: 'Pas mieux : revoir dans 7 jours', marquerGuerie: 'La plante va mieux', partager: 'Partager les conseils',
87    planGuerie: 'Bravo, cette plante va mieux ! Continuez à la surveiller.',
88    plantesASuivre: 'Plantes à suivre', etapesFaites: '{faites} étape(s) sur {total}',
```

Plan d'action et contrôle de la plante.

```javascript
89    // Fiche
90    symptomes: 'Symptômes', causes: 'Causes', traitements: 'Que faire',
91    modifier: 'Modifier', uneParLigne: 'Une phrase par ligne', horsLigne: 'Version enregistrée sur le téléphone',
```

Fiches.

```javascript
92    // Historique
93    rechercher: 'Rechercher une maladie ou une culture', tous: 'Tous', filtreMalade: 'Malades',
94    filtreSaine: 'Saines', filtreIncertain: 'Incertains', aucunResultat: 'Aucun résultat.',
95    historiqueLocal: 'Hors ligne : voici l’historique enregistré.',
```

Historique.

```javascript
 96    // Carte et foyers
 97    statut_en_attente: 'Non confirmé', statut_confirme: 'Confirmé', statut_rejete: 'Rejeté',
 98    toutesMaladies: 'Toutes les maladies', aucunFoyer: 'Aucun foyer actif dans un rayon de {rayon} km.',
 99    nombreFoyers: '{nombre} foyer(s) dans un rayon de {rayon} km', maPosition: 'Ma position',
100    autourDeVous: 'Foyers autour de vous',
101    chercherIci: 'Chercher ici', aDistance: 'À {distance}', votreSignalement: 'Votre signalement',
102    confirmer: 'Confirmer le foyer', rejeter: 'Rejeter', carteHorsLigne: 'La carte a besoin d’Internet.',
```

Carte et foyers.

```javascript
103    risque_faible: 'Risque faible', risque_moyen: 'Vigilance', risque_eleve: 'Risque élevé',
104    conseil_faible: 'Rien d’inquiétant n’est signalé ici. Un foyer peut exister sans être signalé : surveillez vos plants.',
105    conseil_moyen: 'Des foyers sont signalés dans cette zone. Contrôlez vos plants cette semaine.',
106    conseil_eleve: 'Un foyer est confirmé à moins de 10 km. Contrôlez vos plants aujourd’hui.',
107    foyersConfirmes: 'confirmé(s)', foyersAVerifier: 'à vérifier', plusProche: 'le plus proche',
108    maladieDominante: 'Maladie la plus signalée : {maladie} ({total})',
109    controlerPlants: 'Contrôler mes plants', reduire: 'Réduire', voirDetails: 'Voir les détails', aSurveiller: 'À surveiller chez vous', gestesUtiles: 'Les bons gestes',
```

Situation de la zone sur la carte.

```javascript
110    // Signalement
111    positionFoyer: 'Position du foyer', positionFoyerAide: 'Touchez la carte pour corriger la position.',
112    commentaire: 'Commentaire (facultatif)', envoyerSignalement: 'Envoyer le signalement',
113    signalementAnonyme: 'Les voisins voient la position et le commentaire, jamais votre nom.',
114    signalementEnvoye: 'Signalement envoyé. Les agriculteurs proches seront prévenus.',
115    signalementAttente: 'Pas de connexion : le signalement partira automatiquement.',
116    positionManquante: 'Indiquez la position du foyer.',
```

Signalement.

```javascript
117    // Alertes
118    alerteTitre: '{maladie} à {distance}', alerteRejetee: 'Ce signalement a été rejeté par un technicien.',
119    alerteNonConfirmee: 'Ce foyer n’a pas encore été vérifié par un technicien.',
120    alerteConfirmee: 'Un technicien a confirmé ce foyer.',
```

Alertes.

```javascript
121    // Profil
122    role_agriculteur: 'Agriculteur', role_technicien: 'Technicien agricole',
123    role_administrateur: 'Administrateur', langue: 'Langue', deconnexion: 'Se déconnecter',
124    zoneDefinie: 'Vous êtes alerté dans un rayon de 10 km.', zoneAbsente: 'Aucune zone choisie.',
125    consentement: 'J’accepte que ma zone soit utilisée pour m’envoyer des alertes.',
126    consentementAide: 'Si vous refusez, votre position est effacée et vous ne recevez pas d’alerte.',
127    zoneAide: 'Touchez la carte au centre de vos parcelles.', zoneManquante: 'Touchez la carte pour choisir votre zone.',
128    supprimerCompte: 'Supprimer mon compte',
129    supprimerAide: 'Vos diagnostics, photos et alertes seront effacés. Vos signalements resteront, sans votre nom. Entrez votre mot de passe pour confirmer.',
```

Profil, consentement et suppression du compte.

```javascript
130    // Administration
131    utilisateurs: 'Utilisateurs', diagnostics: 'Diagnostics', foyers: 'Foyers',
132    maladiesFrequentes: 'Maladies les plus détectées', foyersSemaine: 'Foyers par semaine',
133    confianceModele: 'Confiance moyenne par version du modèle', aucuneDonnee: 'Aucune donnée.',
134    semaineDu: 'Semaine du {date}', rechercherCompte: 'Rechercher un email',
```

Administration et statistiques.

```javascript
135    // Erreurs, par code
136    erreur_reseau: 'Pas de connexion au serveur. Vérifiez Internet.',
137    erreur_indisponible: 'Le service est momentanément indisponible. Réessayez dans un instant.',
138    erreur_identifiants_invalides: 'Email ou mot de passe incorrect.',
139    erreur_trop_de_tentatives: 'Trop de tentatives. Réessayez dans 15 minutes.',
140    erreur_validation: 'Vérifiez les informations saisies.',
141    erreur_mot_de_passe_incorrect: 'Mot de passe incorrect.',
142    erreur_position_refusee: 'La position est refusée. Vous pouvez l’autoriser dans les réglages.',
143    erreur_position_introuvable: 'Position introuvable. Activez la localisation ou touchez la carte.',
144    erreur_voix_absente: 'Ce téléphone n’a pas de voix dans cette langue. Ajoutez-la dans ses réglages.',
145    erreur_plante_non_malade: 'Seule une plante malade peut être signalée.',
146    erreur_complet_quota: 'Limite de diagnostics complets atteinte. Réessayez plus tard.',
147    erreur_complet_echec: 'L’IA en ligne n’a pas répondu. Réessayez dans un instant.',
148    erreur_complet_inactif: 'Le diagnostic complet n’est pas activé sur ce serveur.',
149    erreur_photo: 'Cette photo n’a pas pu être préparée. Essayez-en une autre.',
150    erreur_inconnue: 'Une erreur est survenue. Réessayez.',
151  };
```

Une phrase claire par code d'erreur du serveur.

<a id="f-mobile-src-i18n-ar-js"></a>

## `mobile/src/i18n/ar.js`

**Rôle.** Les mêmes clés, traduites en arabe. L'ordre des clés n'a pas d'importance. Si une clé manque, le français s'affiche.

```javascript
  1  export default {
  2    culture_Tomate: 'الطماطم', 'culture_Pomme de terre': 'البطاطس', culture_Poivron: 'الفلفل',
  3    culture_Olivier: 'الزيتون',
  4    reessayer: 'إعادة المحاولة', annuler: 'إلغاء', enregistrer: 'حفظ', continuer: 'متابعة',
  5    ouvrirReglages: 'فتح الإعدادات', supprimer: 'حذف', fermer: 'إغلاق', retour: 'رجوع',
  6    menuCompte: 'الحساب',
  7    accueil: 'الرئيسية', scan: 'فحص', historique: 'السجل', carte: 'الخريطة', profil: 'حسابي',
  8    resultat: 'النتيجة', fiche: 'بطاقة المرض', signalement: 'التبليغ عن بؤرة',
  9    alertes: 'التنبيهات', statistiques: 'الإحصائيات', comptes: 'الحسابات', zone: 'منطقة التنبيه',
 10    slogan: 'صوّر ورقة واحصل على رأي أولي.',
 11    intro1: 'التقط صورة لأي نبتة: طماطم، زيتون، ورد، نعناع…',
 12    intro2: 'اقرأ النتيجة والنصائح للتصرف.',
 13    intro3: 'توصّل بتنبيه عند ظهور بؤرة على بعد أقل من 10 كلم.',
 14    avertissement: 'النتيجة للمساعدة فقط ولا تعوض رأي التقني الفلاحي.',
 15    commencer: 'ابدأ', introTitre1: 'افحص', introTitre2: 'افهم', introTitre3: 'استبق',
 16    connexion: 'تسجيل الدخول', inscription: 'إنشاء حساب', nom: 'الاسم', email: 'البريد الإلكتروني',
 17    motDePasse: 'كلمة المرور', motDePasseAide: '8 أحرف أو أكثر', seConnecter: 'دخول',
 18    creerCompte: 'إنشاء حسابي', pasDeCompte: 'ليس لديك حساب؟',
 19    connexionAide: 'سعداء بعودتك.', inscriptionAide: 'مجاني وفي أقل من دقيقة.',
 20    afficherMotDePasse: 'إظهار كلمة المرور', masquerMotDePasse: 'إخفاء كلمة المرور',
 21    serveur: 'الخادم', serveurAide: 'عنوان الحاسوب على شبكة الواي فاي أو اسم النطاق.',
 22    serveurInvalide: 'العنوان مرفوض. على الإنترنت يجب استعمال HTTPS.',
 23    serveurMuet: 'لا يوجد خادم AgriVision في هذا العنوان.', serveurOk: 'تم الاتصال بالخادم.',
 24    dejaCompte: 'لديك حساب؟', sessionExpiree: 'انتهت الجلسة. سجّل الدخول من جديد.',
 25    champObligatoire: 'هذه الخانة إجبارية.', emailInvalide: 'البريد الإلكتروني غير صحيح.',
 26    motDePasseCourt: 'يجب أن تتكون كلمة المرور من 8 أحرف أو أكثر.',
 27    bonjour: 'مرحبا {nom}', scannerPlante: 'فحص نبتة',
 28    scannerAide: 'رأي أولي في ثوانٍ', explorerCarte: 'استكشاف الخريطة',
 29    zoneActive: 'المنطقة مفعلة', rayonZone: 'دائرة 10 كلم', nouvelles: 'جديدة',
 30    derniersDiagnostics: 'آخر الفحوصات', alertesRecentes: 'آخر التنبيهات',
 31    toutVoir: 'عرض الكل', aucunDiagnostic: 'لا يوجد أي فحص حاليا.',
 32    aucunDiagnosticAide: 'صوّر ورقة للبدء.', aucuneAlerte: 'لا توجد تنبيهات.',
 33    activerZone: 'اختر منطقتك لتتوصل بتنبيهات البؤر القريبة.',
 34    choisirZone: 'اختيار منطقتي', nonLue: 'جديد',
 35    meteoTitre: 'اللفحة: خطر الطقس', meteoActiver: 'أوافق وفعّل',
 36    meteoAccord: 'يمكن للتطبيق تنبيهك عندما يساعد الطقس على انتشار اللفحة. تُرسل منطقتك بدقة تقريبية (حوالي 10 كلم) إلى خدمة الطقس Open-Meteo.',
 37    meteo_faible: 'الطقس المتوقع لا يساعد على انتشار اللفحة.',
 38    meteo_moyen: 'يُتوقع يوم رطب. قم بتهوية الزراعات وتجنب تبليل الأوراق.',
 39    meteo_eleve: 'يومان متتاليان رطبان ومعتدلان: طقس مثالي للفحة. افحص الطماطم والبطاطس كل يوم.',
 40    meteoPluie: 'مطر {mm} مم', meteoHumide: '{heures} س رطبة',
 41    meteoNote: 'تقدير حسب معايير هاتون. البيانات: Open-Meteo.',
 42    meteoErreur: 'الطقس غير متاح حاليا.',
 43    aujourdhui: 'اليوم', demain: 'غدا', apresDemain: 'بعد غد',
 44    cameraNecessaire: 'الكاميرا ضرورية لتصوير النبتة.',
 45    autoriserCamera: 'السماح بالكاميرا', galerie: 'اختيار من المعرض',
 46    prendrePhoto: 'التقاط الصورة', cadrer: 'صوّر ورقة واحدة عن قرب وفي ضوء جيد.',
 47    analyser: 'تحليل', reprendre: 'إعادة', analyseEnCours: 'جارٍ تحليل الصورة…',
 48    allumerFlash: 'تشغيل المصباح', eteindreFlash: 'إطفاء المصباح', apercu: 'صورتك',
 49    apercuAide: 'يجب أن تكون الورقة واضحة وظاهرة جيدا.',
 50    malade: 'النبتة مريضة', saine: 'لم يتم اكتشاف أي مرض', incertain: 'نتيجة غير مؤكدة',
 51    en_attente_envoi: 'في انتظار الإرسال', refuse: 'الصورة مرفوضة',
 52    avisProvisoire: 'رأي مؤقت من الهاتف. سيتحقق منه الخادم عند عودة الاتصال.',
 53    confianceCourt: 'الثقة',
 54    confiance: 'درجة الثقة: {valeur} %',
 55    simulation: 'نتيجة تجريبية: نموذج الذكاء الاصطناعي غير مثبت بعد. لا تعتمد عليها.',
 56    incertainAide: 'أعد التصوير: ورقة واحدة، صورة واضحة، عن قرب، في ضوء النهار.',
 57    possiblesTitre: 'أمراض للمقارنة', possiblesAide: 'هذه الأمراض متشابهة. افتح البطاقات وقارن الأعراض مع نبتتك.',
 58    attenteAide: 'تم حفظ الصورة وسيتم تحليلها عند عودة الاتصال.',
 59    refuseAide: 'لم يتمكن الخادم من قراءة الصورة. التقط صورة أخرى.',
 60    saineAide: 'راقب نباتاتك وأعد التصوير إذا ظهرت بقع.',
 61    envoyerMaintenant: 'إرسال الآن', voirFiche: 'عرض البطاقة والنصائح',
 62    ecouter: 'الاستماع إلى النصائح', arreterLecture: 'إيقاف القراءة',
 63    signalerFoyer: 'التبليغ عن هذه البؤرة', autrePhoto: 'التقاط صورة أخرى',
 64    introuvable: 'هذا العنصر لم يعد متاحا.',
 65    planTitre: 'خطة العمل', planAide: 'ضع علامة على خطوة لبدء متابعة هذه النبتة.',
 66    controlePrevu: 'المراقبة يوم {date}', controleMaintenant: 'حان وقت فحص هذه النبتة.',
 67    controler: 'التقاط صورة جديدة', pasMieux: 'لم تتحسن: فحص بعد 7 أيام', marquerGuerie: 'النبتة تتحسن', partager: 'مشاركة النصائح',
 68    planGuerie: 'أحسنت، هذه النبتة تتحسن! واصل مراقبتها.',
 69    plantesASuivre: 'نباتات للمتابعة', etapesFaites: '{faites} من {total} خطوات',
 70    symptomes: 'الأعراض', causes: 'الأسباب', traitements: 'ما العمل',
 71    modifier: 'تعديل', uneParLigne: 'جملة في كل سطر', horsLigne: 'نسخة محفوظة في الهاتف',
 72    rechercher: 'ابحث عن مرض أو زراعة', tous: 'الكل', filtreMalade: 'مريضة',
 73    filtreSaine: 'سليمة', filtreIncertain: 'غير مؤكدة', aucunResultat: 'لا توجد نتائج.',
 74    historiqueLocal: 'بدون اتصال: هذا هو السجل المحفوظ.',
 75    statut_en_attente: 'غير مؤكدة', statut_confirme: 'مؤكدة', statut_rejete: 'مرفوضة',
 76    toutesMaladies: 'كل الأمراض', aucunFoyer: 'لا توجد بؤر نشطة في دائرة {rayon} كلم.',
 77    nombreFoyers: '{nombre} بؤرة في دائرة {rayon} كلم', maPosition: 'موقعي',
 78    autourDeVous: 'البؤر من حولك',
 79    chercherIci: 'البحث هنا', aDistance: 'على بعد {distance}', votreSignalement: 'تبليغك',
 80    confirmer: 'تأكيد البؤرة', rejeter: 'رفض', carteHorsLigne: 'الخريطة تحتاج إلى الإنترنت.',
 81    risque_faible: 'خطر ضعيف', risque_moyen: 'يقظة', risque_eleve: 'خطر مرتفع',
 82    conseil_faible: 'لا يوجد ما يقلق هنا. قد توجد بؤرة لم يُبلَّغ عنها: راقب نباتاتك.',
 83    conseil_moyen: 'تم التبليغ عن بؤر في هذه المنطقة. افحص نباتاتك هذا الأسبوع.',
 84    conseil_eleve: 'توجد بؤرة مؤكدة على بعد أقل من 10 كلم. افحص نباتاتك اليوم.',
 85    foyersConfirmes: 'مؤكدة', foyersAVerifier: 'للتحقق', plusProche: 'الأقرب',
 86    maladieDominante: 'المرض الأكثر تبليغا: {maladie} ({total})',
 87    controlerPlants: 'فحص نباتاتي', reduire: 'تصغير', voirDetails: 'عرض التفاصيل', aSurveiller: 'ما يجب مراقبته عندك', gestesUtiles: 'التصرفات الصحيحة',
 88    positionFoyer: 'موقع البؤرة', positionFoyerAide: 'المس الخريطة لتصحيح الموقع.',
 89    commentaire: 'تعليق (اختياري)', envoyerSignalement: 'إرسال التبليغ',
 90    signalementAnonyme: 'يرى الجيران الموقع والتعليق فقط، ولا يرون اسمك أبدا.',
 91    signalementEnvoye: 'تم إرسال التبليغ. سيتم تنبيه الفلاحين القريبين.',
 92    signalementAttente: 'لا يوجد اتصال: سيُرسل التبليغ تلقائيا لاحقا.',
 93    positionManquante: 'حدد موقع البؤرة.',
 94    alerteTitre: '{maladie} على بعد {distance}', alerteRejetee: 'رفض تقني هذا التبليغ.',
 95    alerteNonConfirmee: 'لم يتحقق أي تقني من هذه البؤرة بعد.',
 96    alerteConfirmee: 'أكد تقني هذه البؤرة.',
 97    role_agriculteur: 'فلاح', role_technicien: 'تقني فلاحي', role_administrateur: 'مدير',
 98    langue: 'اللغة', deconnexion: 'تسجيل الخروج',
 99    zoneDefinie: 'تتوصل بالتنبيهات في دائرة 10 كلم.', zoneAbsente: 'لم يتم اختيار أي منطقة.',
100    consentement: 'أوافق على استعمال منطقتي لإرسال التنبيهات إلي.',
101    consentementAide: 'إذا رفضت، يُمسح موقعك ولن تتوصل بأي تنبيه.',
102    zoneAide: 'المس الخريطة في وسط أراضيك.', zoneManquante: 'المس الخريطة لاختيار منطقتك.',
103    supprimerCompte: 'حذف حسابي',
104    supprimerAide: 'ستُمسح فحوصاتك وصورك وتنبيهاتك. ستبقى تبليغاتك بدون اسمك. أدخل كلمة المرور للتأكيد.',
105    utilisateurs: 'المستخدمون', diagnostics: 'الفحوصات', foyers: 'البؤر',
106    maladiesFrequentes: 'الأمراض الأكثر اكتشافا', foyersSemaine: 'البؤر حسب الأسبوع',
107    confianceModele: 'متوسط الثقة حسب نسخة النموذج', aucuneDonnee: 'لا توجد بيانات.',
108    semaineDu: 'أسبوع {date}', rechercherCompte: 'ابحث عن بريد إلكتروني',
109    erreur_reseau: 'لا يوجد اتصال بالخادم. تحقق من الإنترنت.',
110    erreur_indisponible: 'الخدمة غير متاحة مؤقتا. أعد المحاولة بعد قليل.',
111    erreur_identifiants_invalides: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
112    erreur_trop_de_tentatives: 'محاولات كثيرة. أعد المحاولة بعد 15 دقيقة.',
113    erreur_validation: 'تحقق من المعلومات المدخلة.',
114    erreur_mot_de_passe_incorrect: 'كلمة المرور غير صحيحة.',
115    erreur_position_refusee: 'تم رفض الوصول إلى الموقع. يمكنك السماح به من الإعدادات.',
116    erreur_position_introuvable: 'تعذر تحديد الموقع. فعّل تحديد الموقع أو المس الخريطة.',
117    erreur_voix_absente: 'لا يتوفر هذا الهاتف على صوت بهذه اللغة. أضفه من إعداداته.',
118    erreur_plante_non_malade: 'يمكن التبليغ عن نبتة مريضة فقط.',
119    complet: 'التشخيص الكامل', completAide: 'ذكاء اصطناعي على الإنترنت يتعرف على كل النباتات ويشرح المشكلة وأسبابها وما يجب فعله.',
120    completVerifier: 'هل نبتتك ليست هي المذكورة، أو تريد تفاصيل أكثر؟ يفحص ذكاء اصطناعي على الإنترنت الصورة.',
121    completAccord: 'تُرسل الصورة إلى Google (Gemini) التي قد تستعملها لتحسين خدماتها. لا يُرسل اسمك ولا موقعك.',
122    completDemander: 'أوافق وابدأ', completLancer: 'بدء التشخيص الكامل',
123    completEnCours: 'الذكاء الاصطناعي يفحص نبتتك…', completNote: 'رأي من ذكاء اصطناعي على الإنترنت، وقد يخطئ.',
124    pasUnePlante: 'لم يتم التعرف على أي نبتة في هذه الصورة.', pasUnePlanteAide: 'صوّر النبتة عن قرب وفي ضوء النهار.',
125    certitude: 'درجة التأكد', gravite: 'الخطورة', niveau_faible: 'ضعيفة', niveau_moyenne: 'متوسطة', niveau_elevee: 'عالية',
126    prevention: 'الوقاية', autres_possibilites: 'احتمالات أخرى',
127    erreur_complet_quota: 'بلغت الحد الأقصى للتشخيص الكامل. حاول لاحقا.',
128    erreur_complet_echec: 'لم يُجب الذكاء الاصطناعي. حاول بعد لحظات.',
129    erreur_complet_inactif: 'التشخيص الكامل غير مفعل على هذا الخادم.',
130    erreur_photo: 'تعذر تجهيز هذه الصورة. جرّب صورة أخرى.',
131    erreur_inconnue: 'حدث خطأ. أعد المحاولة.',
132  };
```

Une clé et son texte arabe. Les mots entre accolades restent en lettres latines, car le code les remplace.

<a id="f-mobile-src-navigation-index-js"></a>

## `mobile/src/navigation/index.js`

**Rôle.** Décide quels écrans existent et comment passer de l'un à l'autre.

```javascript
 1  // Navigation : présentation, puis connexion, puis application (section 8 du cahier).
 2  import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
 3  import { DarkTheme, NavigationContainer } from '@react-navigation/native';
 4  import { createNativeStackNavigator } from '@react-navigation/native-stack';
 5  import { useSelector } from 'react-redux';
 6
 7  import BarreOnglets from '../composants/BarreOnglets';
 8  import EnTete from '../composants/EnTete';
 9  import Accueil from '../ecrans/Accueil';
10  import Alertes from '../ecrans/Alertes';
11  import CarteFoyers from '../ecrans/CarteFoyers';
12  import { Connexion, Inscription } from '../ecrans/Compte';
13  import Comptes from '../ecrans/Comptes';
14  import Fiche from '../ecrans/Fiche';
15  import Historique from '../ecrans/Historique';
16  import Presentation from '../ecrans/Presentation';
17  import Profil from '../ecrans/Profil';
18  import Resultat from '../ecrans/Resultat';
19  import Scan from '../ecrans/Scan';
20  import Signalement from '../ecrans/Signalement';
21  import Statistiques from '../ecrans/Statistiques';
22  import Zone from '../ecrans/Zone';
23  import { useT } from '../i18n';
24  import { nombreNonLues } from '../store/foyers';
25  import { couleurs } from '../theme';
```

Imports : navigation, barres et tous les écrans.

```javascript
27  const Pile = createNativeStackNavigator();
28  const Onglet = createBottomTabNavigator();
```

Une pile (les écrans s'empilent, « retour » enlève celui du dessus) et des onglets.

```javascript
30  const theme = {
31    ...DarkTheme,
32    colors: {
33      ...DarkTheme.colors, primary: couleurs.violet, background: couleurs.fond,
34      card: couleurs.fondHaut, text: couleurs.texte, border: couleurs.bordure,
35    },
36  };
```

Donne nos couleurs à la bibliothèque.

```javascript
38  const ONGLETS = [
39    ['Accueil', Accueil, 'home', 'accueil'],
40    ['Historique', Historique, 'time', 'historique'],
41    ['Scan', Scan, 'scan', 'scan'],
42    ['Carte', CarteFoyers, 'map', 'carte'],
43    ['Profil', Profil, 'person', 'profil'],
44  ];
```

Les cinq onglets : nom, écran, icône, clé du titre.

```javascript
46  function Onglets() {
47    const t = useT();
48    const nonLues = useSelector(nombreNonLues);
```

Fonction de traduction et nombre d'alertes non lues.

```javascript
49    return (
50      <Onglet.Navigator tabBar={(props) => <BarreOnglets {...props} />}
51        screenOptions={{ headerShown: false, animation: 'fade' }}>
```

Utilise notre barre flottante à la place de la barre normale.

```javascript
52        {ONGLETS.map(([nom, composant, icone, cle]) => (
53          <Onglet.Screen key={nom} name={nom} component={composant} options={{
54            title: t(cle),
55            icone,
56            badge: nom === 'Accueil' ? nonLues : 0,
57          }} />
58        ))}
59      </Onglet.Navigator>
60    );
61  }
```

Crée un onglet par ligne du tableau. La pastille n'apparaît que sur Accueil.

```javascript
63  export default function Navigation() {
64    const t = useT();
65    const connecte = useSelector((e) => Boolean(e.session.utilisateur));
66    const presentationVue = useSelector((e) => e.preferences.presentationVue);
```

Lit dans Redux si quelqu'un est connecté et si la présentation a été vue.

```javascript
67    return (
68      <NavigationContainer theme={theme}>
69        {/* Les écrans qui ne correspondent pas à l'état n'existent pas : impossible d'y accéder. */}
70        <Pile.Navigator screenOptions={{
71          header: (props) => <EnTete {...props} />, headerTransparent: true,
72          animation: 'slide_from_right',
73        }}>
```

En-tête transparent et glissement depuis la droite.

```javascript
74          {!presentationVue ? (
75            <Pile.Screen name="Presentation" component={Presentation} options={{ headerShown: false, title: 'AgriVision' }} />
```

Première ouverture : seulement la présentation.

```javascript
76          ) : !connecte ? (
77            <>
78              <Pile.Screen name="Connexion" component={Connexion} options={{ headerShown: false, title: t('connexion'), animation: 'fade' }} />
79              <Pile.Screen name="Inscription" component={Inscription} options={{ title: t('inscription') }} />
80            </>
```

Pas connecté : connexion ou inscription.

```javascript
81          ) : (
82            <>
83              <Pile.Screen name="Onglets" component={Onglets} options={{ headerShown: false, title: t('accueil'), animation: 'fade' }} />
84              <Pile.Screen name="Resultat" component={Resultat} options={{ title: t('resultat'), animation: 'fade_from_bottom' }} />
85              <Pile.Screen name="Fiche" component={Fiche} options={{ title: t('fiche') }} />
86              <Pile.Screen name="Signalement" component={Signalement} options={{ title: t('signalement') }} />
87              <Pile.Screen name="Alertes" component={Alertes} options={{ title: t('alertes') }} />
88              <Pile.Screen name="Zone" component={Zone} options={{ title: t('zone') }} />
89              <Pile.Screen name="Statistiques" component={Statistiques} options={{ title: t('statistiques') }} />
90              <Pile.Screen name="Comptes" component={Comptes} options={{ title: t('comptes') }} />
91            </>
```

Connecté : tous les autres écrans.

```javascript
92          )}
93        </Pile.Navigator>
94      </NavigationContainer>
95    );
96  }
```

Fermeture. Changer l'état Redux suffit donc à changer d'écran : il n'y a pas de « redirection » à écrire.
