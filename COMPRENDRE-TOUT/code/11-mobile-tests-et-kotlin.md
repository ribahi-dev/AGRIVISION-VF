# Code 11 : le module Kotlin, les tests et les essais sur émulateur

Trois niveaux de vérification : les **tests de code** (Jest, en quelques secondes), les **parcours complets** simulés (Jest aussi) et les **essais sur un vrai Android émulé** (Maestro).

**Lire un test Jest :** `describe` regroupe, `it` décrit un comportement, `expect(x).toBe(y)` vérifie. `jest.mock` remplace un module par un faux.

## Fichiers de cette partie

- [mobile/modules/diagnostic-local/android/src/main/java/ma/agrivision/diagnostic/DiagnosticLocalModule.kt](#f-mobile-modules-diagnostic-local-android-src-main-java-ma-agrivision-diagnostic-diagnosticlocalmodule-kt)
- [mobile/modules/diagnostic-local/expo-module.config.json](#f-mobile-modules-diagnostic-local-expo-module-config-json)
- [mobile/modules/diagnostic-local/android/build.gradle](#f-mobile-modules-diagnostic-local-android-build-gradle)
- [mobile/modules/diagnostic-local/android/proguard-rules.pro](#f-mobile-modules-diagnostic-local-android-proguard-rules-pro)
- [mobile/modules/diagnostic-local/android/src/main/AndroidManifest.xml](#f-mobile-modules-diagnostic-local-android-src-main-androidmanifest-xml)
- [mobile/src/tests/preparation.js](#f-mobile-src-tests-preparation-js)
- [mobile/src/tests/reanimated.js](#f-mobile-src-tests-reanimated-js)
- [mobile/src/tests/outils.js](#f-mobile-src-tests-outils-js)
- [mobile/src/tests/client.test.js](#f-mobile-src-tests-client-test-js)
- [mobile/src/tests/store.test.js](#f-mobile-src-tests-store-test-js)
- [mobile/src/tests/services.test.js](#f-mobile-src-tests-services-test-js)
- [mobile/src/tests/position.test.js](#f-mobile-src-tests-position-test-js)
- [mobile/src/tests/ecrans.test.js](#f-mobile-src-tests-ecrans-test-js)
- [mobile/src/tests/parcours.test.js](#f-mobile-src-tests-parcours-test-js)
- [mobile/e2e/essai.sh](#f-mobile-e2e-essai-sh)
- [mobile/e2e/1-connecte.yaml](#f-mobile-e2e-1-connecte-yaml)
- [mobile/e2e/2-sans-reseau.yaml](#f-mobile-e2e-2-sans-reseau-yaml)
- [mobile/e2e/3-retour-reseau.yaml](#f-mobile-e2e-3-retour-reseau-yaml)
- [mobile/e2e/choisir-photo.yaml](#f-mobile-e2e-choisir-photo-yaml)
- [mobile/src/tests/ecouter.test.js](#f-mobile-src-tests-ecouter-test-js)
- [mobile/src/tests/meteo.test.js](#f-mobile-src-tests-meteo-test-js)
- [mobile/src/tests/suivi.test.js](#f-mobile-src-tests-suivi-test-js)

<a id="f-mobile-modules-diagnostic-local-android-src-main-java-ma-agrivision-diagnostic-diagnosticlocalmodule-kt"></a>

## `mobile/modules/diagnostic-local/android/src/main/java/ma/agrivision/diagnostic/DiagnosticLocalModule.kt`

**Rôle.** Exécute le modèle d'IA dans le téléphone. C'est le seul code Kotlin du projet : React Native ne sait pas faire ce calcul seul.

```kotlin
 1  // Exécute le modèle d'IA sur le téléphone, sans réseau (F14).
 2  // L'application appelle « analyser » depuis src/services/diagnosticLocal.js.
 3  package ma.agrivision.diagnostic
 4
 5  import ai.onnxruntime.OnnxTensor
 6  import ai.onnxruntime.OrtEnvironment
 7  import ai.onnxruntime.OrtSession
 8  import android.graphics.BitmapFactory
 9  import android.net.Uri
10  import expo.modules.kotlin.modules.Module
11  import expo.modules.kotlin.modules.ModuleDefinition
12  import java.nio.FloatBuffer
```

Emplacement du fichier et imports : ONNX Runtime, images Android, modules Expo.

```kotlin
14  class DiagnosticLocalModule : Module() {
15    private val moteur by lazy { OrtEnvironment.getEnvironment() }
16    private var session: OrtSession? = null // ouvrir le modèle est lent : on le garde ouvert
```

Le moteur est créé au premier besoin (`lazy`). La session, donc le modèle ouvert, est conservée. `?` autorise la valeur `null`.

```kotlin
18    override fun definition() = ModuleDefinition {
19      Name("DiagnosticLocal")
```

Nom vu depuis JavaScript.

```kotlin
21      /** Donne un score par classe pour une image carrée. Tourne hors du fil de l'interface. */
22      AsyncFunction("analyser") { modele: String, image: String, moyenne: List<Double>, ecartType: List<Double> ->
```

Fonction asynchrone : elle ne fige pas l'écran.

```kotlin
23        val ouverte = session ?: moteur.createSession(chemin(modele)).also { session = it }
```

`?:` ouvre le modèle s'il ne l'est pas encore, et `also` le garde.

```kotlin
24        val bitmap = BitmapFactory.decodeFile(chemin(image)) ?: error("Image illisible")
25        val (largeur, hauteur) = bitmap.width to bitmap.height
26        val pixels = IntArray(largeur * hauteur)
27        bitmap.getPixels(pixels, 0, largeur, 0, 0, largeur, hauteur)
28        bitmap.recycle()
```

Ouvre l'image, copie ses pixels, puis libère sa mémoire.

```kotlin
30        // Le modèle attend tous les rouges, puis tous les verts, puis tous les bleus.
31        val entree = FloatBuffer.allocate(3 * pixels.size)
32        for (couleur in 0..2) {
33          val decalage = 16 - 8 * couleur // un pixel est rangé ainsi : alpha, rouge, vert, bleu
34          for (pixel in pixels) {
```

Range les couleurs l'une après l'autre. Un pixel est un seul nombre ; le décalage en extrait une couleur.

```kotlin
35            val valeur = (pixel shr decalage and 0xFF) / 255.0
36            entree.put(((valeur - moyenne[couleur]) / ecartType[couleur]).toFloat())
37          }
38        }
39        entree.rewind()
```

Ramène la couleur entre 0 et 1, retire la moyenne et divise par l'écart-type. Mêmes calculs que pendant l'entraînement.

```kotlin
41        val forme = longArrayOf(1, 3, hauteur.toLong(), largeur.toLong())
42        OnnxTensor.createTensor(moteur, entree, forme).use { tenseur ->
43          ouverte.run(mapOf(ouverte.inputNames.first() to tenseur)).use { sorties ->
```

Forme de l'entrée : 1 image, 3 couleurs, hauteur, largeur. `use` ferme automatiquement.

```kotlin
44            @Suppress("UNCHECKED_CAST")
45            (sorties[0].value as Array<FloatArray>)[0].map { it.toDouble() }
46          }
47        }
48      }
```

Récupère les scores et les transforme en nombres lisibles par JavaScript.

```kotlin
50      OnDestroy {
51        session?.close()
52        session = null
53      }
54    }
```

Ferme le modèle à la fin.

```kotlin
56    private fun chemin(uri: String) = requireNotNull(Uri.parse(uri).path)
57  }
```

Transforme une adresse `file://…` en chemin.

<a id="f-mobile-modules-diagnostic-local-expo-module-config-json"></a>

## `mobile/modules/diagnostic-local/expo-module.config.json`

**Rôle.** Dit à Expo que ce module existe, pour Android.

```json
1  {
2    "platforms": ["android"],
3    "android": { "modules": ["ma.agrivision.diagnostic.DiagnosticLocalModule"] }
4  }
```

Plateforme et nom complet de la classe.

<a id="f-mobile-modules-diagnostic-local-android-build-gradle"></a>

## `mobile/modules/diagnostic-local/android/build.gradle`

**Rôle.** Comment Gradle compile ce module.

```groovy
1  plugins {
2    id 'com.android.library'
3    id 'expo-module-gradle-plugin'
4  }
```

Bibliothèque Android et outil d'Expo.

```groovy
6  group = 'ma.agrivision'
7  version = '1.0.0'
```

Nom et version.

```groovy
 9  android {
10    namespace "ma.agrivision.diagnostic"
11    defaultConfig {
12      versionCode 1
13      versionName "1.0.0"
14      consumerProguardFiles "proguard-rules.pro"
15    }
16  }
```

Espace de noms et règles de réduction du code.

```groovy
18  dependencies {
19    implementation 'com.microsoft.onnxruntime:onnxruntime-android:1.22.0'
20  }
```

Ajoute ONNX Runtime 1.22.0.

<a id="f-mobile-modules-diagnostic-local-android-proguard-rules-pro"></a>

## `mobile/modules/diagnostic-local/android/proguard-rules.pro`

**Rôle.** Protège des noms de classes.

```text
1  # ONNX Runtime est appelé depuis du code C++ : ses classes doivent garder leur nom.
2  -keep class ai.onnxruntime.** { *; }
```

La réduction renomme les classes ; celles-ci sont appelées depuis C++ par leur nom.

<a id="f-mobile-modules-diagnostic-local-android-src-main-androidmanifest-xml"></a>

## `mobile/modules/diagnostic-local/android/src/main/AndroidManifest.xml`

**Rôle.** Fichier obligatoire, vide ici.

```xml
1  <manifest />
```

Aucune autorisation supplémentaire.

<a id="f-mobile-src-tests-preparation-js"></a>

## `mobile/src/tests/preparation.js`

**Rôle.** Remplace les fonctions du téléphone avant les tests.

```javascript
1  /* global jest */
2  // Remplace les fonctions du téléphone : les tests tournent sur l'ordinateur.
3  jest.mock('react-native-reanimated', () => require('./reanimated'));
```

Animations remplacées par une version simple.

```javascript
4  jest.mock('../services/photo', () => ({
5    compresser: jest.fn(async (uri) => uri),
6    conserver: jest.fn(async (uri, id) => `file:///photos/${id}.jpg`),
7    supprimerPhotos: jest.fn(),
8    joindre: jest.fn(async (formulaire) => formulaire.append('image', 'photo')),
9  }));
```

Fausses photos.

```javascript
10  jest.mock('../services/diagnosticLocal', () => ({
11    diagnostiquerSurTelephone: jest.fn(async () => null),
12  }));
13  jest.mock('../services/position', () => ({
14    maPosition: jest.fn(async () => ({ latitude: 33.5, longitude: -7.6 })),
15    positionConnue: jest.fn(async () => null),
16  }));
17  jest.mock('expo-speech', () => ({
18    getAvailableVoicesAsync: jest.fn(async () => [{ language: 'fr-FR' }]),
19    speak: jest.fn(),
20    stop: jest.fn(async () => {}),
21  }));
```

Pas de diagnostic local ; position fixe.

```javascript
22  jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
23  jest.mock('../services/uuid', () => {
24    let n = 0;
25    return { nouvelIdentifiant: () => `id-${(n += 1)}` };
26  });
```

Zones sûres et identifiants prévisibles : id-1, id-2…

```javascript
27  jest.mock('../stockage/coffre', () => {
28    let session = null;
29    return {
30      lireSession: jest.fn(async () => session),
31      ecrireSession: jest.fn(async (s) => { session = s; }),
32      effacerSession: jest.fn(async () => { session = null; }),
33    };
34  });
```

Coffre en mémoire.

```javascript
35  // Même contrat que la base SQLite, en mémoire.
36  jest.mock('../stockage/baseLocale', () => {
37    const diagnostics = new Map();
38    const signalements = new Map();
39    const reglages = new Map();
40    const de = (table, u) => [...table.values()].filter((l) => l.u === u).map((l) => l.contenu);
```

Fausse base : trois tables en mémoire (`Map` associe une clé à une valeur).

```javascript
41    return {
42      lireDiagnostics: async (u) => de(diagnostics, u).sort((a, b) => b.date.localeCompare(a.date)),
43      ecrireDiagnostic: async (u, d) => { diagnostics.set(d.id, { u, contenu: d }); },
44      lireSignalementsEnAttente: async (u) => de(signalements, u),
45      garderSignalement: async (u, s) => { signalements.set(s.diagnostic_id, { u, contenu: s }); },
46      oublierSignalement: async (id) => { signalements.delete(id); },
47      lireReglage: async (cle) => reglages.get(cle) ?? null,
48      ecrireReglage: async (cle, valeur) => { reglages.set(cle, valeur); },
```

Mêmes fonctions que la vraie base.

```javascript
49      effacerUtilisateur: async (u) => {
50        for (const t of [diagnostics, signalements]) {
51          for (const [cle, l] of t) if (l.u === u) t.delete(cle);
52        }
53      },
54      toutEffacer: () => { diagnostics.clear(); signalements.clear(); reglages.clear(); },
55    };
56  });
```

Effacer une personne, ou tout.

<a id="f-mobile-src-tests-reanimated-js"></a>

## `mobile/src/tests/reanimated.js`

**Rôle.** Fausses animations : elles arrivent tout de suite à la fin.

```javascript
1  /* Remplace react-native-reanimated dans les tests : sa partie native n'existe que sur un téléphone.
2   * Chaque animation arrive tout de suite à sa valeur finale, donc les tests voient l'écran terminé. */
3  const React = require('react');
4  const { View } = require('react-native');
5
6  const courbe = (...args) => (typeof args[0] === 'number' ? args[0] : courbe);
```

Imports et fausse courbe.

```javascript
 8  function anime(Composant) {
 9    return function Anime({ animatedProps, ...props }) {
10      return React.createElement(Composant, { ...props, ...animatedProps });
11    };
12  }
```

Transforme les propriétés animées en propriétés normales.

```javascript
14  module.exports = {
15    __esModule: true,
16    default: { View: anime(View), createAnimatedComponent: anime },
17    Easing: new Proxy({}, { get: () => courbe }),
18    interpolateColor: (valeur, entrees, couleurs) => couleurs[valeur >= entrees.at(-1) ? couleurs.length - 1 : 0],
19    useAnimatedProps: (calcul) => calcul(),
20    useAnimatedStyle: (calcul) => calcul(),
21    useReducedMotion: () => true,
```

Remplace composants, courbes et styles.

```javascript
22    useSharedValue: (depart) => {
23      const [valeur] = React.useState(() => ({
24        value: depart,
25        get() { return this.value; },
26        set(v) { this.value = v; },
27      }));
28      return valeur;
29    },
```

Fausse valeur partagée.

```javascript
30    withDelay: (_, valeur) => valeur,
31    withRepeat: (valeur) => valeur,
32    withSpring: (valeur) => valeur,
33    withTiming: (valeur) => valeur,
34  };
```

Chaque animation renvoie sa valeur finale.

<a id="f-mobile-src-tests-outils-js"></a>

## `mobile/src/tests/outils.js`

**Rôle.** Faux serveur et données d'exemple.

```javascript
1  import { http } from '../api/client';
2
3  /**
4   * Remplace le réseau. routes : { 'POST /scans': (demande) => [statut, donnees] }.
5   * Renvoie la liste des demandes reçues. Une route absente simule une coupure de réseau.
6   */
7  export function simulerApi(routes) {
```

Import et explication.

```javascript
 8    const demandes = [];
 9    http.defaults.adapter = async (config) => {
10      const cle = `${config.method.toUpperCase()} ${config.url}`;
11      demandes.push({ cle, jeton: config.headers.Authorization, donnees: config.data });
```

Note chaque demande reçue.

```javascript
12      const erreur = (texte, response) =>
13        Object.assign(new Error(texte), { isAxiosError: true, config, response });
14      if (!routes[cle]) throw erreur('Network Error');
```

Une route absente imite une coupure de réseau.

```javascript
15      const [status, data] = routes[cle](config);
16      const response = { status, data, config, headers: {} };
17      if (status >= 400) throw erreur(`HTTP ${status}`, response);
18      return response;
19    };
20    return demandes;
21  }
```

Sinon renvoie la réponse prévue, ou une erreur.

```javascript
23  export const utilisateur = {
24    id: 1, nom: 'Amina', email: 'amina@test.ma', role: 'agriculteur',
25    latitude: null, longitude: null, consentement_localisation: false,
26  };
27  export const session = { access: 'a1', refresh: 'r1', utilisateur };
28
29  export const malade = {
30    id: 'x', resultat: 'malade', maladie: { id: 4, nom: 'Mildiou de la tomate' }, culture: 'Tomate',
31    confiance: 0.93, date: '2027-01-15T10:00:00Z', simulation: false,
32  };
```

Utilisateur, session et diagnostic d'exemple.

<a id="f-mobile-src-tests-client-test-js"></a>

## `mobile/src/tests/client.test.js`

**Rôle.** Teste les jetons et les erreurs.

```javascript
 1  /* global describe, it, expect */
 2  import { definirJetons, ecouterSession, http, lireErreur, lireJetons } from '../api/client';
 3  import { simulerApi } from './outils';
 4
 5  describe('client API', () => {
 6    it('renouvelle le jeton une seule fois pour plusieurs demandes', async () => {
 7      definirJetons({ access: 'vieux', refresh: 'r' });
 8      const demandes = simulerApi({
 9        'GET /alerts': (c) => (c.headers.Authorization === 'Bearer neuf' ? [200, []] : [401, {}]),
10        'POST /auth/refresh': () => [200, { access: 'neuf' }],
11      });
12      const reponses = await Promise.all([http.get('/alerts'), http.get('/alerts')]);
13      expect(reponses.map((r) => r.status)).toEqual([200, 200]);
14      expect(demandes.filter((d) => d.cle === 'POST /auth/refresh')).toHaveLength(1);
15      expect(lireJetons().access).toBe('neuf');
16    });
```

Deux demandes avec un vieux jeton : un seul renouvellement.

```javascript
18    it('ferme la session si le serveur la refuse, pas si le réseau est coupé', async () => {
19      let expirations = 0;
20      ecouterSession({ changement: () => {}, expiration: () => { expirations += 1; } });
21      definirJetons({ access: 'vieux', refresh: 'r' });
22      simulerApi({ 'GET /alerts': () => [401, {}] }); // le renouvellement échoue : réseau coupé
23      await expect(http.get('/alerts')).rejects.toBeDefined();
24      expect(expirations).toBe(0);
25      simulerApi({
26        'GET /alerts': () => [401, {}],
27        'POST /auth/refresh': () => [401, { erreur: 'jeton_invalide' }],
28      });
29      await expect(http.get('/alerts')).rejects.toBeDefined();
30      expect(expirations).toBe(1);
31    });
```

Réseau coupé : la session reste ouverte. Refus du serveur : elle se ferme.

```javascript
33    it('donne un code simple pour chaque erreur', () => {
34      expect(lireErreur({ response: { status: 429, data: { erreur: 'trop_de_tentatives' } } }).code)
35        .toBe('trop_de_tentatives');
36      expect(lireErreur({ response: { status: 502, data: '<html>' } }).code).toBe('indisponible');
37      expect(lireErreur({ isAxiosError: true }).code).toBe('reseau');
38      expect(lireErreur(new Error('x')).code).toBe('inconnue');
39    });
40  });
```

Chaque erreur donne le bon code.

<a id="f-mobile-src-tests-store-test-js"></a>

## `mobile/src/tests/store.test.js`

**Rôle.** Teste la logique, surtout le hors ligne.

```javascript
 1  /* global describe, it, expect, beforeEach */
 2  import { diagnostiquerSurTelephone } from '../services/diagnosticLocal';
 3  import * as local from '../stockage/baseLocale';
 4  import { creerStore } from '../store';
 5  import { chargerAlertes, deciderFoyer, chargerFoyers, lireAlerte, nombreNonLues } from '../store/foyers';
 6  import { chargerHistorique, diagnostiquer, preparerHorsLigne, signaler, synchroniser } from '../store/historique';
 7  import { connecter, deconnecter, restaurerSession, supprimerCompte } from '../store/session';
 8  import { malade, session, simulerApi, utilisateur } from './outils';
 9
10  const scan = { ...malade, fiche: { nom: 'Mildiou' } };
11  let store;
```

Imports et variables.

```javascript
13  async function seConnecter() {
14    simulerApi({ 'POST /auth/login': () => [200, session] });
15    await store.dispatch(connecter({ email: 'a', mot_de_passe: 'b' }));
16  }
17
18  beforeEach(async () => {
19    local.toutEffacer();
20    store = creerStore();
21    await seConnecter();
22  });
```

Avant chaque test : base vide et personne connectée.

```javascript
24  describe('session', () => {
25    it('garde la session après un redémarrage', async () => {
26      const autre = creerStore();
27      await autre.dispatch(restaurerSession());
28      expect(autre.getState().session.utilisateur).toEqual(utilisateur);
29    });
```

La session survit à un redémarrage.

```javascript
31    it('signale un mauvais mot de passe', async () => {
32      simulerApi({ 'POST /auth/login': () => [401, { erreur: 'identifiants_invalides' }] });
33      const r = await store.dispatch(connecter({ email: 'a', mot_de_passe: 'x' }));
34      expect(r.payload.code).toBe('identifiants_invalides');
35    });
```

Mauvais mot de passe.

```javascript
37    it('ferme la session même sans réseau', async () => {
38      simulerApi({});
39      await store.dispatch(deconnecter());
40      expect(store.getState().session.utilisateur).toBeNull();
41      const autre = creerStore();
42      await autre.dispatch(restaurerSession());
43      expect(autre.getState().session.utilisateur).toBeNull();
44    });
```

Déconnexion sans réseau.

```javascript
46    it('efface les données du téléphone avec le compte', async () => {
47      await local.ecrireDiagnostic(1, malade);
48      await local.ecrireDiagnostic(2, { ...malade, id: 'autre' });
49      simulerApi({ 'DELETE /me': () => [204, null] });
50      await store.dispatch(supprimerCompte('b'));
51      expect(await local.lireDiagnostics(1)).toHaveLength(0);
52      expect(await local.lireDiagnostics(2)).toHaveLength(1);
53    });
54  });
```

Supprimer un compte efface ses données, pas celles d'une autre personne.

```javascript
56  describe('historique', () => {
57    it('enregistre un diagnostic reçu et sa fiche', async () => {
58      simulerApi({ 'POST /scans': () => [201, scan] });
59      const { payload } = await store.dispatch(diagnostiquer('file:///a.jpg'));
60      expect(payload.resultat).toBe('malade');
61      expect(payload.fiche).toBeUndefined();
62      expect(await local.lireReglage('fiche:4:fr')).toEqual({ nom: 'Mildiou' });
63    });
```

Diagnostic et fiche enregistrés.

```javascript
65    it('met la photo en attente sans réseau, puis l’envoie avec le même identifiant', async () => {
66      simulerApi({});
67      const { payload } = await store.dispatch(diagnostiquer('file:///a.jpg'));
68      expect(payload.resultat).toBe('en_attente');
69      const envoye = { ...scan, id: payload.id };
70      const demandes = simulerApi({
71        'POST /scans': () => [201, envoye],
72        'GET /scans': () => [200, { results: [envoye], next: null }],
73      });
74      await store.dispatch(synchroniser());
75      expect(demandes.filter((d) => d.cle === 'POST /scans')).toHaveLength(1);
76      const { liste } = store.getState().historique;
77      expect(liste).toHaveLength(1);
78      expect(liste[0]).toMatchObject({ resultat: 'malade', image: payload.image });
79    });
```

Photo en attente, puis envoyée une seule fois avec le même identifiant.

```javascript
81    it('donne un avis provisoire sans réseau, remplacé ensuite par celui du serveur', async () => {
82      const avis = { resultat: 'malade', confiance: 0.9, maladie: { id: 4 }, culture: 'Tomate' };
83      diagnostiquerSurTelephone.mockResolvedValueOnce(avis);
84      simulerApi({});
85      const { payload } = await store.dispatch(diagnostiquer('file:///a.jpg'));
86      expect(payload).toMatchObject({ resultat: 'en_attente', avis });
87      const envoye = { ...scan, id: payload.id, resultat: 'incertain' };
88      simulerApi({
89        'POST /scans': () => [201, envoye],
90        'GET /scans': () => [200, { results: [envoye], next: null }],
91      });
92      await store.dispatch(synchroniser());
93      const [final] = store.getState().historique.liste;
94      expect(final.resultat).toBe('incertain');
95      expect(final.avis).toBeUndefined();
96    });
```

L'avis du téléphone est remplacé par celui du serveur.

```javascript
 98    it('copie les maladies et les fiches une seule fois par jour', async () => {
 99      const demandes = simulerApi({
100        'GET /diseases': () => [200, [{ id: 4, nom: 'Mildiou' }]],
101        'GET /diseases/4': () => [200, { nom: 'Mildiou' }],
102      });
103      await store.dispatch(preparerHorsLigne());
104      await store.dispatch(preparerHorsLigne());
105      expect(demandes).toHaveLength(2);
106      expect(await local.lireReglage('fiche:4:fr')).toEqual({ nom: 'Mildiou' });
107      expect((await local.lireReglage('catalogue:fr')).maladies).toHaveLength(1);
108    });
```

Fiches copiées une seule fois par jour.

```javascript
110    it('recopie les fiches quand un nouveau modèle connaît d’autres maladies', async () => {
111      await local.ecrireReglage('catalogue:fr', { date: Date.now(), modele: 'ancien', maladies: [] });
112      simulerApi({
113        'GET /diseases': () => [200, [{ id: 9, nom: 'Œil de paon' }]],
114        'GET /diseases/9': () => [200, { nom: 'Œil de paon' }],
115      });
116      await store.dispatch(preparerHorsLigne());
117      expect((await local.lireReglage('catalogue:fr')).maladies).toHaveLength(1);
118    });
```

Nouveau modèle : fiches recopiées.

```javascript
120    it('n’essaie pas sans fin une photo refusée', async () => {
121      simulerApi({ 'POST /scans': () => [400, { erreur: 'validation' }] });
122      const { payload } = await store.dispatch(diagnostiquer('file:///a.jpg'));
123      expect(payload.resultat).toBe('refuse');
124      const demandes = simulerApi({ 'GET /scans': () => [200, { results: [], next: null }] });
125      await store.dispatch(synchroniser());
126      expect(demandes.map((d) => d.cle)).toEqual(['GET /scans']);
127    });
```

Une photo refusée n'est plus renvoyée.

```javascript
129    it('récupère toutes les pages sur un nouveau téléphone', async () => {
130      simulerApi({
131        'GET /scans': ({ params: { page } }) => [200, {
132          results: [{ ...malade, id: `p${page}` }], next: page < 3 ? 'suite' : null,
133        }],
134      });
135      await store.dispatch(synchroniser());
136      expect(store.getState().historique.liste).toHaveLength(3);
137    });
```

Nouveau téléphone : trois pages récupérées.

```javascript
139    it('reste lisible hors ligne', async () => {
140      await local.ecrireDiagnostic(1, malade);
141      simulerApi({});
142      await store.dispatch(chargerHistorique());
143      await store.dispatch(synchroniser());
144      expect(store.getState().historique).toMatchObject({ liste: [malade], erreur: { code: 'reseau' } });
145    });
```

Historique lisible sans réseau.

```javascript
147    it('garde un signalement hors ligne et l’envoie plus tard', async () => {
148      simulerApi({});
149      const signalement = { diagnostic_id: 'x', latitude: 33, longitude: -7, commentaire: '' };
150      const r = await store.dispatch(signaler(signalement));
151      expect(r.payload.enAttente).toBe(true);
152      const demandes = simulerApi({
153        'POST /reports': () => [201, {}],
154        'GET /scans': () => [200, { results: [], next: null }],
155      });
156      await store.dispatch(synchroniser());
157      await store.dispatch(synchroniser());
158      expect(demandes.filter((d) => d.cle === 'POST /reports')).toHaveLength(1);
159    });
160  });
```

Signalement gardé, puis envoyé une seule fois.

```javascript
162  describe('foyers', () => {
163    const foyers = [{ id: 'f1', statut: 'en_attente' }, { id: 'f2', statut: 'en_attente' }];
164
165    it('applique la décision du technicien à la carte', async () => {
166      simulerApi({
167        'GET /reports': () => [200, { foyers }],
168        'PATCH /reports/f1': () => [200, { id: 'f1', statut: 'confirme' }],
169        'PATCH /reports/f2': () => [200, { id: 'f2', statut: 'rejete' }],
170      });
171      await store.dispatch(chargerFoyers({}));
172      await store.dispatch(deciderFoyer({ id: 'f1', statut: 'confirme' }));
173      await store.dispatch(deciderFoyer({ id: 'f2', statut: 'rejete' }));
174      expect(store.getState().foyers.foyers).toEqual([{ id: 'f1', statut: 'confirme' }]);
175    });
```

Décision du technicien appliquée à la carte.

```javascript
177    it('compte les alertes non lues', async () => {
178      simulerApi({
179        'GET /alerts': () => [200, [{ id: '1', lue: false }, { id: '2', lue: true }]],
180        'PATCH /alerts/1': () => [200, { id: '1', lue: true }],
181      });
182      await store.dispatch(chargerAlertes());
183      expect(nombreNonLues(store.getState())).toBe(1);
184      await store.dispatch(lireAlerte('1'));
185      expect(nombreNonLues(store.getState())).toBe(0);
186    });
187  });
```

Compte des alertes non lues.

<a id="f-mobile-src-tests-services-test-js"></a>

## `mobile/src/tests/services.test.js`

**Rôle.** Teste les calculs.

```javascript
 1  /* global describe, it, expect */
 2  import infos from '../../../ml/modele/modele.json';
 3  import { interpreter } from '../services/calculModele';
 4  import { normaliserServeur } from '../services/serveur';
 5  import { couleurs } from '../theme';
 6
 7  const maladies = [
 8    { id: 6, nom: 'Mildiou de la tomate', culture: 'Tomate', code_classe: 'Tomato___Late_blight' },
 9    { id: 2, nom: 'Mildiou', culture: 'Pomme de terre', code_classe: 'Potato___Late_blight' },
10  ];
11  /** Scores où une classe domine nettement, ou pas. */
12  const scores = (classe, force = 12) => infos.classes.map((c) => (c === classe ? force : 0));
```

Imports, maladies et faux scores.

```javascript
14  describe('diagnostic sur le téléphone', () => {
15    it('donne les trois résultats possibles', () => {
16      expect(interpreter(scores('Tomato___Late_blight'), infos, maladies)).toMatchObject({
17        resultat: 'malade', maladie: { id: 6 }, culture: 'Tomate',
18      });
19      expect(interpreter(scores('Potato___healthy'), infos, maladies)).toMatchObject({
20        resultat: 'saine', maladie: null, culture: 'Pomme de terre',
21      });
22      expect(interpreter(scores('Potato___healthy', 1), infos, maladies).resultat).toBe('incertain');
23    });
24
25    it('propose les autres maladies probables, sauf pour une autre plante', () => {
26      const hesitant = infos.classes.map((c) => ({ Tomato___Late_blight: 9, Potato___Late_blight: 8.5 }[c] ?? 0));
27      const avis = interpreter(hesitant, infos, maladies);
28      expect(avis.resultat).toBe('incertain');
29      expect(avis.possibles.map((m) => m.id)).toEqual([6, 2]);
30      expect(interpreter(scores('Autre'), infos, maladies).possibles).toEqual([]);
31      expect(interpreter(scores('Tomato___Late_blight'), infos, maladies).possibles).toEqual([]);
32    });
```

Malade, saine et incertain.

```javascript
34    it('refuse les autres plantes et les maladies sans nom', () => {
35      const avecAutre = { classes: ['Autre', 'Tomato___healthy'], seuil: 0.8 };
36      expect(interpreter([9, 0], avecAutre, maladies).resultat).toBe('incertain');
37      expect(interpreter(scores('Tomato___Leaf_Mold'), infos, [])).toBeNull();
38    });
39  });
```

Refuse « Autre » et une maladie sans nom.

```javascript
41  describe('adresse du serveur', () => {
42    it('complète une adresse locale', () => {
43      expect(normaliserServeur(' 192.168.1.20 ')).toBe('http://192.168.1.20:8000/api');
44      expect(normaliserServeur('http://10.0.2.2:8000/api/')).toBe('http://10.0.2.2:8000/api');
45    });
```

Complète une adresse locale.

```javascript
46    it('impose HTTPS sur Internet', () => {
47      expect(normaliserServeur('agrivision.example')).toBe('https://agrivision.example/api');
48      expect(normaliserServeur('http://agrivision.example')).toBeNull();
49      // Un nom public qui commence comme une adresse locale reste public.
50      expect(normaliserServeur('http://10.exemple.com')).toBeNull();
51      expect(normaliserServeur('n’importe quoi')).toBeNull();
52    });
53  });
```

HTTPS obligatoire sur Internet.

```javascript
55  it('les textes restent lisibles sur le fond sombre', () => {
56    const lumiere = (hexa) => [1, 3, 5].map((i) => parseInt(hexa.slice(i, i + 2), 16) / 255)
57      .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
58      .reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
59    const fond = lumiere(couleurs.fondHaut);
60    for (const nom of ['texte', 'texteDoux', 'violetClair', 'cyan', 'saine', 'malade', 'doute']) {
61      // 4,5 : contraste minimal recommandé (WCAG AA) pour un texte normal.
62      expect((lumiere(couleurs[nom]) + 0.05) / (fond + 0.05)).toBeGreaterThan(4.5);
63    }
64  });
```

Calcule le contraste des couleurs : 4,5 au minimum pour rester lisible.

<a id="f-mobile-src-tests-position-test-js"></a>

## `mobile/src/tests/position.test.js`

**Rôle.** Teste le GPS.

```javascript
 1  /* global describe, it, expect, jest, afterEach */
 2  import * as Location from 'expo-location';
 3
 4  const { maPosition } = jest.requireActual('../services/position');
 5
 6  jest.mock('expo-location', () => ({
 7    Accuracy: { Balanced: 3 },
 8    requestForegroundPermissionsAsync: jest.fn(async () => ({ granted: true })),
 9    getForegroundPermissionsAsync: jest.fn(async () => ({ granted: true })),
10    getCurrentPositionAsync: jest.fn(),
11    getLastKnownPositionAsync: jest.fn(async () => null),
12  }));
13  const coords = { latitude: 33.5, longitude: -7.6 };
```

Faux GPS.

```javascript
15  describe('position', () => {
16    afterEach(() => jest.useRealTimers());
17
18    it('donne la position mesurée', async () => {
19      Location.getCurrentPositionAsync.mockResolvedValueOnce({ coords });
20      await expect(maPosition()).resolves.toEqual(coords);
21    });
```

Position mesurée.

```javascript
23    it('n’attend pas sans fin un GPS qui ne répond pas', async () => {
24      jest.useFakeTimers();
25      Location.getCurrentPositionAsync.mockReturnValue(new Promise(() => {}));
26      const sansRien = expect(maPosition()).rejects.toEqual({ code: 'position_introuvable' });
27      await jest.advanceTimersByTimeAsync(12000);
28      await sansRien;
29      Location.getLastKnownPositionAsync.mockResolvedValueOnce({ coords });
30      const ancienne = expect(maPosition()).resolves.toEqual(coords);
31      await jest.advanceTimersByTimeAsync(12000);
32      await ancienne;
33    });
34  });
```

GPS muet : avance le temps de 12 secondes sans attendre réellement, puis vérifie l'erreur ou l'ancienne position.

<a id="f-mobile-src-tests-ecrans-test-js"></a>

## `mobile/src/tests/ecrans.test.js`

**Rôle.** Teste ce que l'on voit à l'écran.

```javascript
 1  /* global describe, it, expect, jest, beforeEach */
 2  import { fireEvent, render, screen } from '@testing-library/react-native';
 3  import { Provider } from 'react-redux';
 4
 5  import { Inscription, verifier } from '../ecrans/Compte';
 6  import { filtrer } from '../ecrans/Historique';
 7  import Resultat from '../ecrans/Resultat';
 8  import { classer, moyennes } from '../ecrans/Statistiques';
 9  import { formaterDistance, traduire } from '../i18n';
10  import ar from '../i18n/ar';
11  import fr from '../i18n/fr';
12  import * as local from '../stockage/baseLocale';
13  import { creerStore } from '../store';
14  import { chargerHistorique } from '../store/historique';
15  import { connecter } from '../store/session';
16  import { malade, session, simulerApi } from './outils';
17
18  const navigation = { navigate: jest.fn() };
19  const afficher = (store, ecran) => render(<Provider store={store}>{ecran}</Provider>);
```

Imports et raccourci d'affichage.

```javascript
21  async function afficherResultat(diagnostic) {
22    const store = creerStore();
23    simulerApi({ 'POST /auth/login': () => [200, session] });
24    await store.dispatch(connecter({ email: 'a', mot_de_passe: 'b' }));
25    await local.ecrireDiagnostic(1, diagnostic);
26    await store.dispatch(chargerHistorique());
27    await afficher(store, <Resultat navigation={navigation} route={{ params: { id: 'x' } }} />);
28  }
29
30  beforeEach(() => { local.toutEffacer(); navigation.navigate.mockClear(); });
```

Affiche un résultat ; remise à zéro avant chaque test.

```javascript
32  describe('écran Résultat', () => {
33    it('annonce clairement un avis donné sans réseau', async () => {
34      await afficherResultat({ ...malade, resultat: 'en_attente', maladie: null, avis: malade });
35      expect(screen.getByText(fr.avisProvisoire)).toBeTruthy();
36      expect(screen.getByText('Mildiou de la tomate')).toBeTruthy();
37    });
```

Avis provisoire annoncé.

```javascript
39    it('plante malade : fiche et signalement proposés', async () => {
40      await afficherResultat(malade);
41      expect(screen.getByText('Mildiou de la tomate')).toBeTruthy();
42      expect(screen.getByLabelText('Confiance : 93 %')).toBeTruthy();
43      await fireEvent.press(screen.getByText(fr.signalerFoyer));
44      expect(navigation.navigate).toHaveBeenCalledWith('Signalement', { id: 'x' });
45    });
```

Plante malade : fiche et signalement.

```javascript
47    it('plante saine : pas de signalement', async () => {
48      await afficherResultat({ ...malade, resultat: 'saine', maladie: null });
49      expect(screen.getByText(fr.saine)).toBeTruthy();
50      expect(screen.queryByText(fr.signalerFoyer)).toBeNull();
51    });
52
53    it('résultat incertain : conseils pour reprendre la photo', async () => {
54      await afficherResultat({ ...malade, resultat: 'incertain', maladie: null, culture: null });
55      expect(screen.getByText(fr.incertainAide)).toBeTruthy();
56      expect(screen.queryByText(fr.signalerFoyer)).toBeNull();
57    });
```

Saine ou incertaine : pas de signalement.

```javascript
59    const complet = {
60      est_une_plante: true, plante: 'Rosier', nom_scientifique: 'Rosa', etat: 'maladie',
61      probleme: 'Taches noires', certitude: 'moyenne', gravite: 'faible', resume: 'Un champignon.',
62      symptomes: ['Points noirs'], causes: [], traitements: ['Couper'], prevention: [], autres_possibilites: [],
63    };
64    const inconnue = {
65      ...malade, resultat: 'incertain', maladie: null, culture: null, complet_disponible: true,
66    };
```

Exemples pour le diagnostic complet.

```javascript
68    it('diagnostic complet : rien ne part avant l’accord', async () => {
69      await afficherResultat(inconnue);
70      const demandes = simulerApi({ 'POST /scans/x/complet': () => [201, complet] });
71      expect(await screen.findByText(fr.completAccord)).toBeTruthy();
72      expect(demandes).toHaveLength(0);
73      await fireEvent.press(screen.getByText(fr.completDemander));
74      expect(await screen.findByText('Taches noires')).toBeTruthy();
75      expect(demandes).toHaveLength(1);
76      expect(JSON.parse(demandes[0].donnees)).toEqual({ accord: true });
77      expect(screen.getByText('Points noirs')).toBeTruthy();
78      expect(screen.queryByText(fr.causes)).toBeNull(); // liste vide : pas de carte
79    });
```

**Rien n'est envoyé avant l'accord.** Le test compte les demandes : zéro, puis une.

```javascript
81    it('diagnostic complet : une panne est expliquée et on peut réessayer', async () => {
82      await afficherResultat({ ...malade, complet_disponible: true });
83      simulerApi({ 'POST /scans/x/complet': () => [502, { erreur: 'complet_echec' }] });
84      await fireEvent.press(await screen.findByText(fr.completDemander));
85      expect(await screen.findByText(fr.erreur_complet_echec)).toBeTruthy();
86      expect(screen.getByText(fr.completLancer)).toBeTruthy();
87    });
```

Une panne est expliquée.

```javascript
89    it('un résultat incertain propose des maladies à comparer', async () => {
90      await afficherResultat({
91        ...malade, resultat: 'incertain', maladie: null, culture: null,
92        possibles: [{ id: 7, nom: 'Alternariose' }],
93      });
94      await fireEvent.press(await screen.findByLabelText('Alternariose'));
95      expect(navigation.navigate).toHaveBeenCalledWith('Fiche', { id: 7 });
96    });
```

Un résultat incertain propose des maladies ; toucher un nom ouvre sa fiche.

```javascript
 98    it('annonce clairement un résultat simulé', async () => {
 99      await afficherResultat({ ...malade, simulation: true });
100      expect(screen.getByText(fr.simulation)).toBeTruthy();
101    });
102  });
```

Résultat simulé annoncé.

```javascript
104  describe('inscription', () => {
105    it('vérifie la saisie avant l’envoi', async () => {
106      const demandes = simulerApi({});
107      await afficher(creerStore(), <Inscription navigation={navigation} />);
108      await fireEvent.press(screen.getByText(fr.creerCompte));
109      expect(screen.getByText(fr.emailInvalide)).toBeTruthy();
110      expect(demandes).toHaveLength(0);
111    });
112
113    it('accepte une saisie correcte', () => {
114      expect(verifier({ nom: 'A', email: ' a@b.ma ', mot_de_passe: '12345678' }, true)).toEqual({});
115      expect(verifier({ nom: ' ', email: 'a@b', mot_de_passe: '123' }, true)).toEqual({
116        nom: 'champObligatoire', email: 'emailInvalide', mot_de_passe: 'motDePasseCourt',
117      });
118    });
119  });
```

Inscription : contrôle avant envoi.

```javascript
121  describe('fonctions de calcul', () => {
122    it('filtre l’historique sans tenir compte des accents', () => {
123      const liste = [malade, { id: 'y', resultat: 'saine', culture: 'Poivron' }];
124      expect(filtrer(liste, null, 'MILDIÔU')).toEqual([malade]);
125      expect(filtrer(liste, 'saine', '')).toHaveLength(1);
126    });
```

Recherche sans accents.

```javascript
128    it('résume les statistiques', () => {
129      expect(classer([
130        { maladie: 'A', total: 2 }, { maladie: 'B', total: 3 }, { maladie: 'A', total: 4 },
131      ])).toEqual([{ nom: 'A', valeur: 6 }, { nom: 'B', valeur: 3 }]);
132      expect(moyennes([
133        { version: 'v', total: 3, confiance: 0.9 }, { version: 'v', total: 1, confiance: 0.5 },
134      ])[0].texte).toBe('80 %');
135    });
```

Calculs des statistiques.

```javascript
137    it('traduit tous les textes en arabe', () => {
138      expect(Object.keys(ar).sort()).toEqual(Object.keys(fr).sort());
139      const variables = (texte) => (texte.match(/\{\w+\}/g) ?? []).sort();
140      for (const cle of Object.keys(fr)) expect(variables(ar[cle])).toEqual(variables(fr[cle]));
141      expect(traduire('fr', 'bonjour', { nom: 'Ali' })).toBe('Bonjour Ali');
142    });
```

**Chaque texte français existe en arabe**, avec les mêmes variables.

```javascript
144    it('écrit les distances simplement', () => {
145      expect(formaterDistance(314, 'fr')).toBe('310 m');
146      expect(formaterDistance(4450, 'fr')).toMatch(/^4,[45] km$/);
147    });
148  });
```

Distances.

<a id="f-mobile-src-tests-parcours-test-js"></a>

## `mobile/src/tests/parcours.test.js`

**Rôle.** Ouvre l'application entière et touche les boutons.

```javascript
 1  /* global describe, it, expect, jest, beforeEach */
 2  // L'application entière, comme on l'utilise : on touche les boutons et on lit l'écran.
 3  import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
 4
 5  import App from '../App';
 6  import ar from '../i18n/ar';
 7  import fr from '../i18n/fr';
 8  import { malade, session, simulerApi, utilisateur } from './outils';
 9
10  jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: () => [true, null] }));
11  jest.mock('react-native-webview', () => ({ WebView: 'WebView' }));
12  jest.mock('expo-camera', () => ({
13    CameraView: 'CameraView',
14    useCameraPermissions: () => [{ granted: false, canAskAgain: true }, jest.fn()],
15  }));
16  jest.mock('expo', () => ({ ...jest.requireActual('expo'), reloadAppAsync: jest.fn() }));
17  jest.mock('expo-image-picker', () => ({
18    launchImageLibraryAsync: jest.fn(async () => ({ canceled: false, assets: [{ uri: 'file:///f.jpg' }] })),
19  }));
```

Imports et faux modules du téléphone.

```javascript
21  const zone = { latitude: 33.5, longitude: -7.6, consentement_localisation: true };
22  const foyer = {
23    id: 'f1', maladie: { id: 4, nom: 'Mildiou de la tomate' }, latitude: 33.5, longitude: -7.6,
24    commentaire: 'Taches brunes', statut: 'en_attente', date: '2027-01-15T10:00:00Z',
25    distance_m: 3800, est_le_mien: false,
26  };
27  const fiche = { nom: 'Mildiou de la tomate', culture: 'Tomate', symptomes: ['Taches sombres'],
28    causes: ['Temps humide'], traitements: ['Retirer les plants atteints'] };
29  const statistiques = {
30    utilisateurs: [{ role: 'agriculteur', total: 3 }, { role: 'administrateur', total: 1 }],
31    diagnostics: [{ resultat: 'malade', total: 6 }, { resultat: 'saine', total: 4 }],
32    maladies_par_mois: [{ mois: '2027-01-01', maladie: 'Mildiou de la tomate', total: 6 }],
33    confiance_par_version: [{ mois: '2027-01-01', version: 'v1', total: 10, confiance: 0.9 }],
34    foyers_par_statut: { en_attente: 2, confirme: 1 },
35    foyers_par_semaine: [{ semaine: '2027-01-11', total: 3 }],
36  };
```

Données d'exemple.

```javascript
38  /** Un serveur complet, pour un compte donné. */
39  function serveur(compte) {
40    let moi = { ...utilisateur, ...compte };
41    return simulerApi({
42      'POST /auth/login': () => [200, { ...session, utilisateur: moi }],
43      'POST /auth/logout': () => [204, null],
44      'PATCH /me': ({ data }) => { moi = { ...moi, ...JSON.parse(data) }; return [200, moi]; },
45      'POST /scans': () => [201, { ...malade, fiche }],
46      'GET /scans': () => [200, { results: [malade], next: null }],
47      'GET /diseases': ({ params }) => [200, [{ id: 4, culture: 'Tomate',
48        nom: params?.langue === 'ar' ? 'اللفحة المتأخرة' : 'Mildiou de la tomate' }]],
49      'GET /diseases/4': () => [200, fiche],
50      'PATCH /diseases/4': ({ data }) => [200, { ...fiche, ...JSON.parse(data) }],
51      'GET /reports': () => [200, { source: 'redis', foyers: [foyer] }],
52      'POST /reports': () => [201, { id: 'f2' }],
53      'PATCH /reports/f1': ({ data }) => [200, { id: 'f1', ...JSON.parse(data) }],
54      'GET /alerts': () => [200, [{ id: 'a1', lue: false, date: foyer.date, foyer }]],
55      'PATCH /alerts/a1': () => [200, { id: 'a1', lue: true }],
56      'GET /stats': () => [200, statistiques],
57      'GET /users': () => [200, [{ id: 7, nom: 'Karim', email: 'karim@test.ma', role: 'agriculteur' }]],
58      'PATCH /users/7': () => [200, {}],
59    });
60  }
```

Faux serveur complet.

```javascript
62  const attendre = (texte) => screen.findByText(texte);
63  const toucher = async (texte) => fireEvent.press(await screen.findByText(texte));
64  const onglet = async (nom) => fireEvent.press(await screen.findByRole('tab', { name: new RegExp(`^${nom}`) }));
65  const message = (contenu) => fireEvent(screen.getByTestId('carte'), 'message',
66    { nativeEvent: { data: JSON.stringify(contenu) } });
```

Raccourcis : attendre un texte, toucher, changer d'onglet, imiter un message de la carte.

```javascript
68  async function ouvrirEtConnecter(textes = fr) {
69    await render(<App />);
70    // La présentation ne s'affiche qu'au premier lancement.
71    await waitFor(() => expect(screen.queryByText(textes.continuer) ?? screen.queryByText(textes.seConnecter)).toBeTruthy());
72    if (screen.queryByText(textes.continuer)) {
73      await toucher(textes.continuer);
74      await toucher(textes.continuer);
75      await toucher(textes.commencer);
76    }
77    await fireEvent.changeText(await screen.findByLabelText(textes.email), 'amina@test.ma');
78    await fireEvent.changeText(screen.getByLabelText(textes.motDePasse), 'Secret123!');
79    await toucher(textes.seConnecter);
80  }
```

Passe la présentation et se connecte.

```javascript
81  async function seDeconnecter(textes = fr) {
82    await onglet(textes.profil);
83    await toucher(textes.deconnexion);
84    await attendre(textes.seConnecter);
85  }
86
87  describe('parcours complets', () => {
88    beforeEach(() => jest.clearAllMocks());
```

Se déconnecte ; préparation.

```javascript
 90    it('agriculteur : photo, résultat, fiche, signalement, alerte', async () => {
 91      const demandes = serveur(zone);
 92      await ouvrirEtConnecter();
 93      await attendre('Bonjour Amina');
 94
 95      await onglet(fr.scan);
 96      await toucher(fr.galerie);
 97      await toucher(fr.analyser);
 98      await attendre(fr.malade);
 99      await toucher(fr.voirFiche);
100      await attendre('Retirer les plants atteints');
101      await fireEvent.press(screen.getAllByLabelText(fr.retour).at(-1));
102
103      await toucher(fr.signalerFoyer);
104      await toucher(fr.envoyerSignalement);
105      await attendre(fr.signalementEnvoye);
106      expect(demandes.some((d) => d.cle === 'POST /reports')).toBe(true);
107      await toucher(fr.carte);
108      await attendre('1 foyer(s) dans un rayon de 50 km');
109    });
```

Agriculteur : photo, résultat, fiche, signalement, carte.

```javascript
111    it('technicien : confirme un foyer depuis la carte', async () => {
112      const demandes = serveur({ role: 'technicien' });
113      await render(<App />);
114      await seDeconnecter();
115      await screen.unmount();
116      await ouvrirEtConnecter();
117      await onglet(fr.carte);
118      await attendre('1 foyer(s) dans un rayon de 50 km');
119      await message({ type: 'foyer', id: 'f1' });
120      await attendre('Taches brunes');
121      await toucher(fr.confirmer);
122      await attendre(fr.statut_confirme);
123      expect(demandes.find((d) => d.cle === 'PATCH /reports/f1').donnees).toContain('confirme');
124      await seDeconnecter();
125    });
```

Technicien : confirme un foyer.

```javascript
127    it('administrateur : statistiques, comptes, puis arabe', async () => {
128      const demandes = serveur({ role: 'administrateur' });
129      await ouvrirEtConnecter();
130      await onglet(fr.profil);
131      await toucher(fr.statistiques);
132      await attendre('60 %');
133      await fireEvent.press(screen.getAllByLabelText(fr.retour).at(-1));
134      await toucher(fr.comptes);
135      await attendre('karim@test.ma');
136      await toucher(fr.role_technicien);
137      await waitFor(() => expect(demandes.some((d) => d.cle === 'PATCH /users/7')).toBe(true));
138      await fireEvent.press(screen.getAllByLabelText(fr.retour).at(-1));
139      await toucher('العربية');
140      await attendre(ar.deconnexion);
141      // Les noms des maladies suivent la langue, même pour un diagnostic déjà enregistré.
142      await onglet(ar.accueil);
143      await attendre('اللفحة المتأخرة');
144    });
145  });
```

Administrateur : statistiques, rôle, puis passage en arabe.

<a id="f-mobile-e2e-essai-sh"></a>

## `mobile/e2e/essai.sh`

**Rôle.** Installe l'APK et joue les trois parcours Maestro.

```bash
1  #!/usr/bin/env bash
2  # Installe l'APK sur le téléphone branché (ou l'émulateur) et joue les trois parcours.
3  # Usage : bash essai.sh application.apk feuille.jpg
4  set -euo pipefail
5  apk=$(realpath "$1") photo=$(realpath "$2")
6  cd "$(dirname "$0")"
7  mkdir -p captures
8  debut=$(mktemp)
```

Arrête au premier problème et prépare le dossier.

```bash
 9  fin() {
10    adb logcat -d -s ReactNativeJS:V AndroidRuntime:E > captures/journal.txt || true
11    # Maestro range ses images dans son propre dossier.
12    find "$HOME/.maestro/tests" -name '*.png' -newer "$debut" -exec cp {} captures/ \; || true
13  }
14  trap fin EXIT
```

À la fin, même après un échec, récupère journal et captures.

```bash
16  # Un avertissement du système (« … ne répond pas ») cacherait l'application.
17  adb shell settings put global hide_error_dialogs 1
18  adb install -r "$apk"
19  adb push "$photo" /sdcard/Pictures/feuille.jpg
20  adb shell am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Pictures/feuille.jpg
21  adb emu geo fix -7.5898 33.5731 || true
```

Prépare le téléphone : application, photo et position. `adb` est la télécommande d'Android.

```bash
23  maestro test -e EMAIL="essai$(date +%s)@exemple.ma" 1-connecte.yaml
24  adb shell cmd connectivity airplane-mode enable
25  maestro test 2-sans-reseau.yaml
26  adb shell cmd connectivity airplane-mode disable
27  sleep 10
```

Premier parcours, puis mode avion, puis retour du réseau.

```bash
28  # Dernier parcours avec les animations, comme sur la plupart des téléphones.
29  for a in window_animation_scale transition_animation_scale animator_duration_scale; do
30    adb shell settings put global $a 1
31  done
32  maestro test 3-retour-reseau.yaml
```

Remet les animations et joue le dernier parcours.

<a id="f-mobile-e2e-1-connecte-yaml"></a>

## `mobile/e2e/1-connecte.yaml`

**Rôle.** Le parcours complet avec le vrai serveur.

```yaml
1  # Parcours d'un agriculteur, avec le vrai serveur.
2  appId: ma.agrivision.app
3  ---
4  - launchApp: { clearState: true, permissions: { all: allow } }
5  - extendedWaitUntil: { visible: "Scannez", timeout: 60000 }
6  - takeScreenshot: 01-presentation
7  - tapOn: "Continuer"
8  - tapOn: "Continuer"
9  - tapOn: "Commencer"
```

Ouvre l'application et passe la présentation.

```yaml
10  # L'émulateur voit le PC à l'adresse 10.0.2.2.
11  - scrollUntilVisible: { element: "Serveur" }
12  - tapOn: "Serveur"
13  - scrollUntilVisible: { element: "Enregistrer" }
14  - tapOn: { id: "serveur" }
15  - eraseText: 60
16  - inputText: "10.0.2.2:8000"
17  - hideKeyboard
18  - scrollUntilVisible: { element: "Enregistrer" }
19  - tapOn: "Enregistrer"
20  - extendedWaitUntil: { visible: "Serveur connecté.", timeout: 20000 }
21  - takeScreenshot: 02-serveur
```

Donne l'adresse du serveur. 10.0.2.2 désigne le PC vu depuis l'émulateur.

```yaml
22  - scrollUntilVisible: { element: "Créer un compte", direction: UP }
23  - tapOn: "Créer un compte"
24  - extendedWaitUntil: { visible: "Créer mon compte", timeout: 10000 }
25  - tapOn: { id: "nom" }
26  - inputText: "Amina"
27  - tapOn: { id: "email" }
28  - inputText: ${EMAIL}
29  - hideKeyboard
30  - tapOn: { id: "mot_de_passe" }
31  - inputText: "Feuille-Verte-2027"
32  - hideKeyboard
33  - takeScreenshot: 03-inscription
34  - scrollUntilVisible: { element: "Créer mon compte" }
35  - tapOn: "Créer mon compte"
36  - extendedWaitUntil: { visible: "Bonjour Amina", timeout: 30000 }
37  - takeScreenshot: 04-accueil
```

Crée un compte.

```yaml
38  - tapOn: "Scanner"
39  - extendedWaitUntil: { visible: "Choisir dans la galerie", timeout: 15000 }
40  - takeScreenshot: 05-scan
41  - runFlow: choisir-photo.yaml
42  - extendedWaitUntil: { visible: "Plante malade", timeout: 60000 }
43  - waitForAnimationToEnd
44  - takeScreenshot: 06-resultat
45  - assertNotVisible: "Avis provisoire.*"
```

Analyse une photo et vérifie que le résultat vient du serveur.

```yaml
46  - scrollUntilVisible: { element: "Voir la fiche et les conseils" }
47  - tapOn: "Voir la fiche et les conseils"
48  - extendedWaitUntil: { visible: "Symptômes", timeout: 15000 }
49  - takeScreenshot: 07-fiche
50  - tapOn: "Retour"
```

Lit la fiche.

```yaml
51  - scrollUntilVisible: { element: "Signaler ce foyer" }
52  - tapOn: "Signaler ce foyer"
53  - extendedWaitUntil: { visible: "Position du foyer", timeout: 15000 }
54  - repeat: { times: 4, while: { visible: "Indiquez la position du foyer." }, commands: [{ tapOn: { point: "40%,45%" } }, { waitForAnimationToEnd: { timeout: 3000 } }] } # pas de GPS : on touche la carte, à nouveau si elle chargeait encore
55  - extendedWaitUntil: { notVisible: "Indiquez la position du foyer.", timeout: 10000 }
56  - takeScreenshot: 08-signalement
57  - scrollUntilVisible: { element: "Envoyer le signalement" }
58  - tapOn: "Envoyer le signalement"
59  - extendedWaitUntil: { visible: "Signalement envoyé.*", timeout: 20000 }
```

Signale le foyer. La ligne 54 touche la carte jusqu'à quatre fois : tant qu'elle charge, un appui trop rapide est perdu.

```yaml
60  - tapOn: "Carte"
61  - extendedWaitUntil: { visible: ".*foyer\\(s\\) dans un rayon.*", timeout: 20000 }
62  - waitForAnimationToEnd
63  - takeScreenshot: 09-carte
64  - tapOn: "Historique"
65  - extendedWaitUntil: { visible: "Mildiou de la tomate.*", timeout: 15000 }
66  - takeScreenshot: 10-historique
67  - tapOn: "Profil"
68  - extendedWaitUntil: { visible: "Se déconnecter", timeout: 15000 }
69  - takeScreenshot: 11-profil
```

Carte, historique et profil.

<a id="f-mobile-e2e-2-sans-reseau-yaml"></a>

## `mobile/e2e/2-sans-reseau.yaml`

**Rôle.** Diagnostic en mode avion.

```yaml
1  # Même téléphone, en mode avion : il doit donner seul un avis provisoire (F14).
2  appId: ma.agrivision.app
3  ---
4  - launchApp: { stopApp: true }
5  - extendedWaitUntil: { visible: "Bonjour Amina", timeout: 60000 }
6  - tapOn: "Scanner"
7  - extendedWaitUntil: { visible: "Choisir dans la galerie", timeout: 15000 }
8  - runFlow: choisir-photo.yaml
```

Ouvre l'application et choisit une photo.

```yaml
 9  - extendedWaitUntil: { visible: "Avis provisoire.*", timeout: 90000 }
10  - assertVisible: "Mildiou de la tomate"
11  - waitForAnimationToEnd
12  - takeScreenshot: 12-sans-reseau
```

Vérifie l'avis provisoire et la maladie.

```yaml
13  - scrollUntilVisible: { element: "Voir la fiche et les conseils" }
14  - tapOn: "Voir la fiche et les conseils"
15  - extendedWaitUntil: { visible: "Symptômes", timeout: 15000 }
16  - takeScreenshot: 13-fiche-sans-reseau
```

La fiche se lit aussi sans réseau.

<a id="f-mobile-e2e-3-retour-reseau-yaml"></a>

## `mobile/e2e/3-retour-reseau.yaml`

**Rôle.** Le réseau revient.

```yaml
1  # Le réseau revient : la photo part et le serveur donne le résultat définitif.
2  appId: ma.agrivision.app
3  ---
4  - launchApp: { stopApp: true }
5  - extendedWaitUntil: { visible: "Bonjour Amina", timeout: 60000 }
6  - tapOn: "Historique"
7  - extendedWaitUntil: { visible: "Mildiou de la tomate.*", timeout: 15000 }
8  - extendedWaitUntil: { notVisible: "En attente d’envoi", timeout: 40000 }
9  - takeScreenshot: 14-synchronise
```

L'attente disparaît de l'historique.

```yaml
10  - tapOn: { text: "Mildiou de la tomate.*", index: 0 }
11  - extendedWaitUntil: { visible: "Résultat", timeout: 20000 }
12  - extendedWaitUntil: { visible: "Plante malade", timeout: 20000 }
13  - assertNotVisible: "Avis provisoire.*"
14  - takeScreenshot: 15-resultat-anime
15  - scrollUntilVisible: { element: "Voir la fiche et les conseils" } # sous le plan d'action
16  - tapOn: "Retour"
```

Le résultat n'est plus provisoire, et la fiche reste accessible sous le plan d'action.

```yaml
17  - tapOn: "Profil"
18  - scrollUntilVisible: { element: "العربية" }
19  - tapOn: "العربية"
20  - extendedWaitUntil: { visible: "آخر الفحوصات", timeout: 60000 }
21  - waitForAnimationToEnd
22  - takeScreenshot: 16-arabe
```

Passe en arabe : l'application redémarre.

<a id="f-mobile-e2e-choisir-photo-yaml"></a>

## `mobile/e2e/choisir-photo.yaml`

**Rôle.** Étapes communes à deux parcours.

```yaml
1  appId: ma.agrivision.app
2  ---
3  - tapOn: "Choisir dans la galerie"
4  - extendedWaitUntil: { visible: "Photo taken on.*", timeout: 30000 }
5  - repeat: { times: 4, while: { notVisible: "Analyser" }, commands: [{ tapOn: { text: "Photo taken on.*", index: 0, optional: true } }, { waitForAnimationToEnd: { timeout: 3000 } }] } # la galerie ignore un appui trop rapide
6  - extendedWaitUntil: { visible: "Analyser", timeout: 20000 }
7  - tapOn: "Analyser"
```

Ouvre la galerie, prend la première photo et lance l'analyse. La ligne 5 recommence l'appui tant que l'écran suivant n'est pas là, quatre fois au plus.

<a id="f-mobile-src-tests-ecouter-test-js"></a>

## `mobile/src/tests/ecouter.test.js`

**Rôle.** Bouton « Écouter ». La voix est remplacée par une fausse (voir `preparation.js`).

```javascript
 1  /* global describe, it, expect, jest, beforeEach */
 2  import { act, fireEvent, render, screen } from '@testing-library/react-native';
 3  import * as Speech from 'expo-speech';
 4  import { Provider } from 'react-redux';
 5
 6  import Ecouter from '../composants/Ecouter';
 7  import ar from '../i18n/ar';
 8  import fr from '../i18n/fr';
 9  import { creerStore } from '../store';
10  import { changerPreference } from '../store/preferences';
```

Imports.

```javascript
12  async function afficher(langue) {
13    const store = creerStore();
14    if (langue) await store.dispatch(changerPreference({ cle: 'langue', valeur: langue }));
15    return render(<Provider store={store}><Ecouter phrases={['Mildiou', 'Couper']} /></Provider>);
16  }
17
18  beforeEach(() => jest.clearAllMocks());
```

Affiche le bouton dans la langue voulue. Avant chaque test, les compteurs repartent de zéro.

```javascript
20  describe('écouter les conseils', () => {
21    it('lit toutes les phrases, puis le bouton revient', async () => {
22      await afficher();
23      await fireEvent.press(screen.getByText(fr.ecouter));
24      expect(Speech.speak.mock.calls.map(([texte]) => texte)).toEqual(['Mildiou', 'Couper']);
25      expect(Speech.speak.mock.calls[0][1].language).toBe('fr-FR');
26      expect(screen.getByText(fr.arreterLecture)).toBeTruthy();
27      await act(async () => Speech.speak.mock.calls[1][1].onDone());
28      expect(screen.getByText(fr.ecouter)).toBeTruthy();
29    });
```

Toutes les phrases sont lues en français, puis le bouton revient à son état de départ.

```javascript
31    it('s’arrête quand on touche encore le bouton, ou quand on quitte l’écran', async () => {
32      const { unmount } = await afficher();
33      await fireEvent.press(screen.getByText(fr.ecouter));
34      await fireEvent.press(screen.getByText(fr.arreterLecture));
35      expect(Speech.stop).toHaveBeenCalledTimes(2); // avant la lecture, puis à l'arrêt
36      await unmount();
37      expect(Speech.stop).toHaveBeenCalledTimes(3);
38    });
```

Un second appui arrête la voix ; quitter l'écran aussi.

```javascript
40    it('explique quoi faire si la voix arabe manque', async () => {
41      await afficher('ar');
42      await fireEvent.press(screen.getByText(ar.ecouter));
43      expect(await screen.findByText(ar.erreur_voix_absente)).toBeTruthy();
44      expect(Speech.speak).not.toHaveBeenCalled();
45    });
46  });
```

Pas de voix arabe : rien n'est lu, et l'utilisateur sait quoi faire.

<a id="f-mobile-src-tests-meteo-test-js"></a>

## `mobile/src/tests/meteo.test.js`

**Rôle.** Carte météo de l'accueil.

```javascript
 1  /* global describe, it, expect */
 2  import { fireEvent, render, screen } from '@testing-library/react-native';
 3  import { Provider } from 'react-redux';
 4
 5  import MeteoPlantes from '../composants/MeteoPlantes';
 6  import fr from '../i18n/fr';
 7  import { creerStore } from '../store';
 8  import { simulerApi } from './outils';
 9
10  const jour = { date: '2027-01-15', min: 12, max: 18, pluie_mm: 3.6, heures_humides: 9, favorable: true };
```

Imports et une journée d'exemple.

```javascript
12  describe('carte météo', () => {
13    const afficher = () => render(
14      <Provider store={creerStore()}><MeteoPlantes latitude={33.5} longitude={-7.6} /></Provider>);
```

Raccourci d'affichage.

```javascript
16    it('ne demande rien avant l’accord, puis annonce le risque', async () => {
17      const demandes = simulerApi({
18        'GET /weather': () => [200, { mildiou: 'eleve', jours: [jour, jour, jour] }],
19      });
20      await afficher();
21      expect(demandes).toHaveLength(0);
22      await fireEvent.press(screen.getByText(fr.meteoActiver));
23      expect(await screen.findByText(fr.meteo_eleve)).toBeTruthy();
24      expect(screen.getAllByText('12° / 18°')).toHaveLength(3);
25      expect(demandes).toHaveLength(1);
26    });
```

Rien n'est demandé avant l'accord. Ensuite, le risque et les trois jours s'affichent.

```javascript
28    it('une panne n’annonce pas un risque faible', async () => {
29      simulerApi({ 'GET /weather': () => [503, { erreur: 'meteo_indisponible' }] });
30      await afficher();
31      await fireEvent.press(screen.getByText(fr.meteoActiver));
32      expect(await screen.findByText(fr.meteoErreur)).toBeTruthy();
33      expect(screen.queryByText(fr.risque_faible)).toBeNull();
34    });
35  });
```

Service en panne : on ne dit jamais « risque faible ».

<a id="f-mobile-src-tests-suivi-test-js"></a>

## `mobile/src/tests/suivi.test.js`

**Rôle.** Ce qui se passe après le diagnostic, et la lecture de la carte.

```javascript
 1  /* global describe, it, expect, jest, beforeEach */
 2  // Ce qui se passe après le diagnostic, et la lecture de la carte.
 3  import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
 4  import { Share } from 'react-native';
 5  import { Provider } from 'react-redux';
 6
 7  import CarteFoyers from '../ecrans/CarteFoyers';
 8  import Resultat from '../ecrans/Resultat';
 9  import { traduire } from '../i18n';
10  import fr from '../i18n/fr';
11  import { evaluerRisque } from '../services/risque';
12  import * as local from '../stockage/baseLocale';
13  import { creerStore } from '../store';
14  import { chargerHistorique } from '../store/historique';
15  import { connecter } from '../store/session';
16  import { changerSuivi, chargerSuivis, cleSuivis } from '../store/suivis';
17  import { malade, session, simulerApi } from './outils';
```

Imports.

```javascript
19  jest.mock('react-native-webview', () => ({ WebView: 'WebView' }));
20  jest.mock('@react-navigation/native', () => ({
21    ...jest.requireActual('@react-navigation/native'), useIsFocused: () => true,
22  }));
23
24  const navigation = { navigate: jest.fn() };
25  const fiche = {
26    nom: 'Mildiou de la tomate', culture: 'Tomate', symptomes: ['Taches sombres', 'Feutrage blanc'],
27    causes: ['Humidité'], traitements: ['Retirer les feuilles', 'Aérer les plants'],
28  };
29  const foyer = (id, distance_m, statut, maladie = { id: 4, nom: 'Mildiou de la tomate' }) => ({
30    id, distance_m, statut, maladie, latitude: 33.5, longitude: -7.6, commentaire: '',
31    date: '2027-01-15T10:00:00Z', est_le_mien: false,
32  });
```

Remplace la carte, puis prépare une fiche et des foyers inventés.

```javascript
34  async function ouvrir(routes) {
35    const store = creerStore();
36    simulerApi({ 'POST /auth/login': () => [200, session], 'GET /diseases/4': () => [200, fiche],
37      'GET /diseases': () => [200, []], ...routes });
38    await store.dispatch(connecter({ email: 'a', mot_de_passe: 'b' }));
39    return store;
40  }
41  async function afficherResultat(diagnostic = malade, routes) {
42    const store = await ouvrir(routes);
43    await local.ecrireDiagnostic(1, diagnostic);
44    await store.dispatch(chargerHistorique());
45    await render(<Provider store={store}><Resultat navigation={navigation} route={{ params: { id: 'x' } }} /></Provider>);
46    return store;
47  }
48
49  beforeEach(() => { local.toutEffacer(); navigation.navigate.mockClear(); });
```

Raccourcis : ouvrir une session, afficher un résultat.

```javascript
51  describe('plan d’action', () => {
52    it('une étape cochée démarre le suivi et reste enregistrée', async () => {
53      const store = await afficherResultat();
54      await fireEvent.press(await screen.findByLabelText('Retirer les feuilles'));
55      expect(await screen.findByText('1/2')).toBeTruthy();
56      expect(screen.getByLabelText('Retirer les feuilles').props.accessibilityState.checked).toBe(true);
57      await waitFor(async () => expect((await local.lireReglage(cleSuivis(1))).x.faites).toHaveLength(1));
58      const { controle } = store.getState().suivis.plantes.x;
59      expect(Math.round((Date.parse(controle) - Date.now()) / 86400000)).toBe(7);
60      await fireEvent.press(screen.getByText(fr.marquerGuerie));
61      expect(await screen.findByText(fr.planGuerie)).toBeTruthy();
62    });
```

Cocher une étape crée le suivi, l'enregistre et prévoit un contrôle dans 7 jours.

```javascript
64    it('à la date de contrôle, propose une nouvelle photo', async () => {
65      await local.ecrireReglage(cleSuivis(1), {
66        x: { faites: [], total: 2, guerie: false, controle: '2020-01-01T00:00:00Z' },
67      });
68      const store = await afficherResultat();
69      await store.dispatch(chargerSuivis());
70      await fireEvent.press(await screen.findByText(fr.controler));
71      expect(navigation.navigate).toHaveBeenCalledWith('Onglets', { screen: 'Scan' });
72      // La plante ne va pas mieux : le contrôle est repoussé d'une semaine.
73      await fireEvent.press(screen.getByText(fr.pasMieux));
74      await waitFor(() => expect(screen.queryByText(fr.controleMaintenant)).toBeNull());
75      expect(Date.parse(store.getState().suivis.plantes.x.controle)).toBeGreaterThan(Date.now());
76    });
```

Le jour du contrôle, l'application propose une photo. « Pas mieux » repousse la date.

```javascript
78    it('un nouveau suivi n’efface pas les anciens', async () => {
79      const ancien = { faites: ['a'], total: 1, guerie: false, controle: '2027-01-01T00:00:00Z' };
80      await local.ecrireReglage(cleSuivis(1), { ancien });
81      const store = await ouvrir();
82      await store.dispatch(changerSuivi({ id: 'x', champs: { faites: ['b'], total: 3 } }));
83      expect(Object.keys(await local.lireReglage(cleSuivis(1)))).toEqual(['ancien', 'x']);
84    });
```

Un nouveau suivi garde les anciens.

```javascript
86    it('partage les conseils', async () => {
87      const partage = jest.spyOn(Share, 'share').mockResolvedValue({});
88      await afficherResultat();
89      await fireEvent.press(await screen.findByText(fr.partager));
90      expect(partage.mock.calls[0][0].message).toContain('• Retirer les feuilles');
91    });
```

Le message partagé contient les conseils.

```javascript
 93    const complet = {
 94      est_une_plante: true, plante: 'Rosier', nom_scientifique: '', etat: 'maladie', probleme: 'Rouille',
 95      certitude: 'elevee', gravite: 'faible', resume: 'Un champignon.', symptomes: [], causes: ['Pluie'],
 96      traitements: ['Couper'], prevention: [], autres_possibilites: [], maladie: null,
 97    };
 98    const incertain = { ...malade, resultat: 'incertain', maladie: null, complet_disponible: true };
 99
100    it('le diagnostic complet a aussi son plan, et ses détails s’ouvrent', async () => {
101      await local.ecrireReglage('complet:x:fr', complet);
102      await afficherResultat(incertain);
103      expect(await screen.findByLabelText('Couper')).toBeTruthy();
104      expect(screen.queryByText('Pluie')).toBeNull();
105      expect(screen.queryByText(fr.signalerFoyer)).toBeNull(); // la rouille n'a pas de fiche
106      await fireEvent.press(screen.getByText(fr.causes));
107      expect(await screen.findByText('Pluie')).toBeTruthy();
108    });
```

Le diagnostic complet a aussi son plan. Une maladie sans fiche ne se signale pas.

```javascript
110    it('un foyer reconnu seulement par l’IA en ligne peut être signalé', async () => {
111      await local.ecrireReglage('complet:x:fr', { ...complet, maladie: malade.maladie });
112      await afficherResultat(incertain);
113      await fireEvent.press(await screen.findByText(fr.signalerFoyer));
114      expect(navigation.navigate).toHaveBeenCalledWith('Signalement', { id: 'x' });
115    });
116  });
```

Une maladie de nos fiches reconnue par Gemini peut être signalée.

```javascript
118  describe('risque de la zone', () => {
119    it('dépend de la distance et de la confirmation', () => {
120      expect(evaluerRisque([]).niveau).toBe('faible');
121      expect(evaluerRisque([foyer('a', 40000, 'en_attente')]).niveau).toBe('faible');
122      expect(evaluerRisque([foyer('a', 40000, 'confirme')]).niveau).toBe('moyen');
123      expect(evaluerRisque([foyer('a', 5000, 'en_attente')]).niveau).toBe('moyen');
124      expect(evaluerRisque([foyer('a', 5000, 'confirme')]).niveau).toBe('eleve');
125    });
```

Les cinq cas du niveau de risque.

```javascript
127    const mosaique = { id: 9, nom: 'Mosaïque' };
128    const foyers = [foyer('a', 12000, 'en_attente'), foyer('b', 3800, 'confirme', mosaique),
129      foyer('c', 20000, 'en_attente')];
130
131    it('la carte résume la zone et mène au foyer le plus proche', async () => {
132      const store = await ouvrir({
133        'GET /reports': () => [200, { foyers }],
134        'GET /diseases/9': () => [200, { ...fiche, nom: 'Mosaïque' }],
135      });
136      await render(<Provider store={store}><CarteFoyers navigation={navigation} route={{}} /></Provider>);
137      expect(await screen.findByText(fr.risque_eleve)).toBeTruthy();
138      expect(screen.getByText(traduire('fr', 'maladieDominante', { maladie: 'Mildiou de la tomate', total: 2 }))).toBeTruthy();
139      await fireEvent.press(screen.getByLabelText(`${fr.plusProche} : 3,8 km`));
140      expect(await screen.findByText('• Taches sombres')).toBeTruthy();
141      await fireEvent.press(screen.getByText(fr.voirFiche));
142      expect(navigation.navigate).toHaveBeenCalledWith('Fiche', { id: 9 });
143    });
```

La carte résume la zone, et la case « plus proche » ouvre le bon foyer.

```javascript
145    it('sans réseau, n’annonce jamais un risque faible', async () => {
146      const store = await ouvrir();
147      await render(<Provider store={store}><CarteFoyers navigation={navigation} route={{}} /></Provider>);
148      expect(await screen.findByText(fr.erreur_reseau)).toBeTruthy();
149      expect(screen.queryByText(fr.risque_faible)).toBeNull();
150    });
151  });
```

Sans réseau, aucun risque n'est annoncé.
