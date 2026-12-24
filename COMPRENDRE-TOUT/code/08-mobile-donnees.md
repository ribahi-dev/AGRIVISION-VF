# Code 8 : les données de l'application mobile

Le parcours est toujours le même : **un écran** lance une action, **le store** Redux appelle **l'API** ou **la base locale**, puis l'écran se redessine avec le nouvel état.

## Fichiers de cette partie

- [mobile/src/api/client.js](#f-mobile-src-api-client-js)
- [mobile/src/api/routes.js](#f-mobile-src-api-routes-js)
- [mobile/src/store/index.js](#f-mobile-src-store-index-js)
- [mobile/src/store/session.js](#f-mobile-src-store-session-js)
- [mobile/src/store/preferences.js](#f-mobile-src-store-preferences-js)
- [mobile/src/store/historique.js](#f-mobile-src-store-historique-js)
- [mobile/src/store/foyers.js](#f-mobile-src-store-foyers-js)
- [mobile/src/stockage/baseLocale.js](#f-mobile-src-stockage-baselocale-js)
- [mobile/src/stockage/baseLocale.web.js](#f-mobile-src-stockage-baselocale-web-js)
- [mobile/src/stockage/coffre.js](#f-mobile-src-stockage-coffre-js)
- [mobile/src/stockage/coffre.web.js](#f-mobile-src-stockage-coffre-web-js)
- [mobile/src/services/calculModele.js](#f-mobile-src-services-calculmodele-js)
- [mobile/src/services/diagnosticLocal.js](#f-mobile-src-services-diagnosticlocal-js)
- [mobile/src/services/diagnosticLocal.web.js](#f-mobile-src-services-diagnosticlocal-web-js)
- [mobile/src/services/photo.js](#f-mobile-src-services-photo-js)
- [mobile/src/services/photo.web.js](#f-mobile-src-services-photo-web-js)
- [mobile/src/services/position.js](#f-mobile-src-services-position-js)
- [mobile/src/services/serveur.js](#f-mobile-src-services-serveur-js)
- [mobile/src/services/useDonnees.js](#f-mobile-src-services-usedonnees-js)
- [mobile/src/services/useNoms.js](#f-mobile-src-services-usenoms-js)
- [mobile/src/services/uuid.js](#f-mobile-src-services-uuid-js)
- [mobile/src/services/vibration.js](#f-mobile-src-services-vibration-js)
- [mobile/src/services/parole.js](#f-mobile-src-services-parole-js)
- [mobile/src/store/suivis.js](#f-mobile-src-store-suivis-js)
- [mobile/src/services/risque.js](#f-mobile-src-services-risque-js)
- [mobile/src/services/useFiche.js](#f-mobile-src-services-usefiche-js)

<a id="f-mobile-src-api-client-js"></a>

## `mobile/src/api/client.js`

**Rôle.** Le seul passage vers le serveur. Il ajoute le jeton et traite les erreurs.

```javascript
1  // Toutes les demandes à l'API passent par ici : adresse, jeton et erreurs.
2  import { create, isAxiosError } from 'axios';
3
4  import { API_URL } from '../config';
5
6  export const http = create({ baseURL: API_URL, timeout: 20000 });
```

Crée un client Axios : adresse de départ et 20 secondes maximum.

```javascript
 8  let jetons = null; // { access, refresh }
 9  let surChangement = () => {};
10  let surExpiration = () => {};
11  let renouvellement = null;
```

Mémoire du fichier : jetons, deux fonctions à prévenir, renouvellement en cours. `() => {}` est une fonction qui ne fait rien.

```javascript
13  /** Change de serveur, par exemple pour passer du PC de la salle à l'adresse en ligne. */
14  export const definirServeur = (adresse) => { http.defaults.baseURL = adresse; };
```

Change l'adresse du serveur.

```javascript
16  export const definirJetons = (nouveaux) => { jetons = nouveaux; };
17  export const lireJetons = () => jetons;
```

Écrit et lit les jetons.

```javascript
19  /** Le store s'inscrit ici pour enregistrer un nouveau jeton ou fermer la session. */
20  export function ecouterSession({ changement, expiration }) {
21    surChangement = changement;
22    surExpiration = expiration;
23  }
```

Le store donne ici ses fonctions. Ce fichier n'importe donc pas le store, ce qui évite un import en boucle.

```javascript
25  http.interceptors.request.use((demande) => {
26    if (jetons?.access && !demande.sansJeton) {
27      demande.headers.Authorization = `Bearer ${jetons.access}`;
28    }
29    return demande;
30  });
```

**Avant chaque demande**, ajoute `Authorization: Bearer <jeton>`.

```javascript
32  function renouveler() {
33    // Si plusieurs demandes échouent en même temps, un seul renouvellement est lancé.
34    renouvellement ??= http
35      .post('/auth/refresh', { refresh: jetons.refresh }, { sansJeton: true })
```

Demande un nouveau jeton. `??=` n'affecte que si la variable est vide : un seul renouvellement à la fois.

```javascript
36      .then(({ data }) => {
37        jetons = { ...jetons, access: data.access };
38        surChangement(jetons);
39      })
40      .finally(() => { renouvellement = null; });
41    return renouvellement;
42  }
```

Garde le nouveau jeton, prévient le store, puis libère la variable.

```javascript
44  http.interceptors.response.use(undefined, async (erreur) => {
45    const demande = erreur.config;
46    const expire = erreur.response?.status === 401 && jetons && !demande.sansJeton;
47    if (!expire || demande.dejaRejouee) throw erreur;
```

**Après chaque erreur** : si ce n'est pas un jeton expiré (401), ou si la demande a déjà été rejouée, on laisse l'erreur continuer.

```javascript
48    try {
49      await renouveler();
50    } catch (e) {
51      // Fermer la session seulement si le serveur la refuse, pas si le réseau est coupé.
52      if (e.response?.status === 401) surExpiration();
53      throw e;
54    }
```

Essaie de renouveler. La session ne se ferme que si le serveur refuse vraiment.

```javascript
55    return http({ ...demande, dejaRejouee: true });
56  });
```

Rejoue la demande une seule fois.

```javascript
58  /** Transforme n'importe quelle erreur en { code, champs } ; l'écran traduit le code. */
59  export function lireErreur(e) {
60    if (e?.response) {
61      const { status, data } = e.response;
62      if (data?.erreur) return { code: data.erreur, champs: data.champs ?? null };
63      return { code: status >= 500 ? 'indisponible' : 'inconnue', champs: null };
64    }
65    if (isAxiosError(e)) return { code: 'reseau', champs: null };
66    return { code: e?.code ?? 'inconnue', champs: null };
67  }
```

Toute erreur devient `{ code, champs }`. Pas de réponse du tout : `reseau`.

```javascript
69  /** Vrai si la demande pourra réussir plus tard sans être modifiée. */
70  export const estTemporaire = (erreur) => ['reseau', 'indisponible'].includes(erreur.code);
```

Erreurs pour lesquelles réessayer plus tard a un sens.

<a id="f-mobile-src-api-routes-js"></a>

## `mobile/src/api/routes.js`

**Rôle.** Une petite fonction par adresse de l'API. Les écrans ne contiennent ainsi aucune URL.

```javascript
1  // Une fonction par route de l'API.
2  import { joindre } from '../services/photo';
3  import { http } from './client';
4
5  const contenu = (reponse) => reponse.data;
6  const public_ = { sansJeton: true };
```

Imports, extraction du contenu et option « sans jeton ».

```javascript
 8  /** Vrai si une API AgriVision répond à cette adresse. */
 9  export const testerServeur = (adresse) =>
10    http.get('/health', { ...public_, baseURL: adresse, timeout: 6000 }).then(({ data }) => data.etat === 'ok');
```

Teste si un serveur AgriVision répond, en 6 secondes maximum.

```javascript
12  export const inscrire = (formulaire) => http.post('/auth/register', formulaire, public_).then(contenu);
13  export const connecter = (formulaire) => http.post('/auth/login', formulaire, public_).then(contenu);
14  export const deconnecter = (refresh) => http.post('/auth/logout', { refresh });
```

Inscription, connexion et déconnexion.

```javascript
16  export const modifierProfil = (champs) => http.patch('/me', champs).then(contenu);
17  export const supprimerCompte = (motDePasse) =>
18    http.delete('/me', { data: { mot_de_passe: motDePasse } });
```

Profil et suppression du compte.

```javascript
20  export async function envoyerDiagnostic({ id, date, image, latitude, longitude }, langue) {
21    const formulaire = new FormData();
22    formulaire.append('id', id);
23    formulaire.append('date', date);
24    if (latitude != null) {
25      formulaire.append('latitude', String(latitude));
26      formulaire.append('longitude', String(longitude));
27    }
```

Prépare le formulaire de la photo. La position n'est ajoutée que si elle existe.

```javascript
28    await joindre(formulaire, image);
29    return http.post('/scans', formulaire, {
30      params: { langue },
31      headers: { 'Content-Type': 'multipart/form-data' },
32      timeout: 60000,
33    }).then(contenu);
34  }
```

Ajoute la photo et l'envoie. `multipart/form-data` est le format des envois de fichiers.

```javascript
36  /** Diagnostic complet de n'importe quelle plante. accord : l'utilisateur accepte l'envoi de la photo. */
37  export const demanderComplet = (id, langue) =>
38    http.post(`/scans/${id}/complet`, { accord: true }, { params: { langue }, timeout: 60000 }).then(contenu);
```

Demande le diagnostic complet, avec l'accord.

```javascript
40  export const listerDiagnostics = (page, langue) =>
41    http.get('/scans', { params: { page, langue } }).then(contenu);
42
43  export const listerMaladies = (langue) => http.get('/diseases', { params: { langue } }).then(contenu);
44  export const lireFiche = (id, langue) =>
45    http.get(`/diseases/${id}`, { params: { langue } }).then(contenu);
46  export const modifierFiche = (id, langue, champs) =>
47    http.patch(`/diseases/${id}`, champs, { params: { langue } }).then(contenu);
```

Historique, liste des maladies, lecture et modification d'une fiche.

```javascript
49  export const signaler = (signalement) => http.post('/reports', signalement).then(contenu);
50  export const listerFoyers = (filtres) => http.get('/reports', { params: filtres }).then(contenu);
51  export const deciderFoyer = (id, statut) => http.patch(`/reports/${id}`, { statut }).then(contenu);
```

Signaler, lister et décider d'un foyer.

```javascript
53  export const listerAlertes = () => http.get('/alerts').then(contenu);
54  export const marquerAlerte = (id) => http.patch(`/alerts/${id}`, { lue: true }).then(contenu);
```

Alertes.

```javascript
56  /** Prévisions de la zone et risque de mildiou, calculés par le serveur. */
57  export const lireMeteo = (position) => http.get('/weather', { params: position }).then(contenu);
```

Météo de la zone, calculée par le serveur.

```javascript
59  export const lireStatistiques = () => http.get('/stats').then(contenu);
60  export const listerComptes = (q) => http.get('/users', { params: { q } }).then(contenu);
61  export const changerRole = (id, role) => http.patch(`/users/${id}`, { role }).then(contenu);
```

Statistiques et comptes.

<a id="f-mobile-src-store-index-js"></a>

## `mobile/src/store/index.js`

**Rôle.** Construit la mémoire Redux.

```javascript
1  import { configureStore } from '@reduxjs/toolkit';
2
3  import { ecouterSession } from '../api/client';
4  import { ecrireSession, effacerSession } from '../stockage/coffre';
5  import foyers from './foyers';
6  import historique from './historique';
7  import preferences from './preferences';
8  import session, { sessionExpiree } from './session';
9  import suivis from './suivis';
```

Imports.

```javascript
11  export const creerStore = () => {
12    const store = configureStore({ reducer: { session, historique, foyers, preferences, suivis } });
```

Réunit cinq tranches : session, historique, foyers, préférences, suivis.

```javascript
13    ecouterSession({
14      changement: (jetons) =>
15        ecrireSession({ jetons, utilisateur: store.getState().session.utilisateur }),
```

Quand le jeton change, l'enregistre dans le coffre.

```javascript
16      expiration: () => {
17        effacerSession();
18        store.dispatch(sessionExpiree());
19      },
```

Quand la session expire, l'efface et prévient l'application.

```javascript
20    });
21    return store;
22  };
```

Renvoie le store.

<a id="f-mobile-src-store-session-js"></a>

## `mobile/src/store/session.js`

**Rôle.** Qui est connecté.

```javascript
1  // État de la connexion : qui est connecté, et avec quels jetons (F1, F2, F12).
2  import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
3
4  import { definirJetons, lireErreur, lireJetons } from '../api/client';
5  import * as api from '../api/routes';
6  import { effacerUtilisateur, lireDiagnostics } from '../stockage/baseLocale';
7  import { ecrireSession, effacerSession, lireSession } from '../stockage/coffre';
8  import { supprimerPhotos } from '../services/photo';
```

Imports.

```javascript
10  /** Crée une action qui appelle l'API et range l'erreur sous une forme simple. */
11  export const action = (nom, fonction) =>
12    createAsyncThunk(nom, async (argument, outils) => {
13      try {
14        return await fonction(argument, outils);
15      } catch (e) {
16        return outils.rejectWithValue(lireErreur(e));
17      }
18    });
```

Fabrique une action asynchrone. Redux produit alors trois événements : `pending`, `fulfilled` (réussi) et `rejected` (échoué), avec une erreur déjà simplifiée.

```javascript
20  async function ouvrir({ access, refresh, utilisateur }) {
21    definirJetons({ access, refresh });
22    await ecrireSession({ jetons: { access, refresh }, utilisateur });
23    return utilisateur;
24  }
```

Garde les jetons en mémoire et dans le coffre.

```javascript
26  /** Au démarrage : retrouve la session enregistrée, même sans connexion. */
27  export const restaurerSession = action('session/restaurer', async () => {
28    const session = await lireSession();
29    if (!session) return null;
30    definirJetons(session.jetons);
31    return session.utilisateur;
32  });
```

Au démarrage, retrouve la session sans appeler le serveur.

```javascript
34  export const connecter = action('session/connecter', async (f) => ouvrir(await api.connecter(f)));
35  export const inscrire = action('session/inscrire', async (f) => ouvrir(await api.inscrire(f)));
```

Connexion et inscription font la même chose après la réponse.

```javascript
37  export const deconnecter = action('session/deconnecter', async () => {
38    try {
39      await api.deconnecter(lireJetons()?.refresh);
40    } catch {
41      // Sans réseau, on ferme quand même la session sur le téléphone.
42    }
43    definirJetons(null);
44    await effacerSession();
45  });
```

La déconnexion locale réussit même sans réseau.

```javascript
47  export const modifierProfil = action('session/modifier', async (champs) => {
48    const utilisateur = await api.modifierProfil(champs);
49    await ecrireSession({ jetons: lireJetons(), utilisateur });
50    return utilisateur;
51  });
```

Modifie le profil, puis met à jour la copie du coffre.

```javascript
53  export const supprimerCompte = action('session/supprimer', async (motDePasse, { getState }) => {
54    const { id } = getState().session.utilisateur;
55    await api.supprimerCompte(motDePasse);
56    const photos = (await lireDiagnostics(id)).map((d) => d.image).filter(Boolean);
57    supprimerPhotos(photos);
58    await effacerUtilisateur(id);
59    definirJetons(null);
60    await effacerSession();
61  });
```

Le serveur supprime d'abord ; ensuite on efface photos, base locale et jetons du téléphone.

```javascript
63  const session = createSlice({
64    name: 'session',
65    initialState: { prete: false, utilisateur: null, expiree: false },
66    reducers: {
67      sessionExpiree: (etat) => { etat.utilisateur = null; etat.expiree = true; },
68    },
```

État de départ et action simple « session expirée ».

```javascript
69    extraReducers: (b) => {
70      b.addCase(restaurerSession.rejected, (etat) => { etat.prete = true; });
71      b.addCase(restaurerSession.fulfilled, (etat, { payload }) => {
72        etat.prete = true;
73        etat.utilisateur = payload;
74      });
```

Retrouver la session marque l'application comme prête, même en cas d'échec.

```javascript
75      for (const a of [connecter, inscrire]) {
76        b.addCase(a.fulfilled, (etat, { payload }) => {
77          etat.utilisateur = payload;
78          etat.expiree = false;
79        });
80      }
```

Après connexion ou inscription, range l'utilisateur.

```javascript
81      b.addCase(modifierProfil.fulfilled, (etat, { payload }) => { etat.utilisateur = payload; });
82      for (const a of [deconnecter, supprimerCompte]) {
83        b.addCase(a.fulfilled, (etat) => { etat.utilisateur = null; });
84      }
85    },
86  });
```

Met à jour le profil ou oublie l'utilisateur.

```javascript
88  export const { sessionExpiree } = session.actions;
89  export default session.reducer;
```

Exports.

<a id="f-mobile-src-store-preferences-js"></a>

## `mobile/src/store/preferences.js`

**Rôle.** Les réglages gardés sur le téléphone.

```javascript
1  // Réglages gardés sur le téléphone : langue et présentation déjà vue (F15).
2  import { createSlice } from '@reduxjs/toolkit';
3
4  import { definirServeur } from '../api/client';
5  import { API_URL } from '../config';
6  import { ecrireReglage, lireReglage } from '../stockage/baseLocale';
7  import { action } from './session';
```

Imports.

```javascript
 9  export const chargerPreferences = action('preferences/charger', async () => {
10    const serveur = (await lireReglage('serveur')) ?? API_URL;
11    definirServeur(serveur);
```

Lit le serveur enregistré, sinon celui par défaut.

```javascript
12    return {
13      serveur,
14      langue: (await lireReglage('langue')) ?? 'fr',
15      // Accord pour envoyer les photos à l'IA en ligne (diagnostic complet).
16      accordComplet: (await lireReglage('accordComplet')) ?? false,
17      // Accord pour demander la météo de la zone à Open-Meteo.
18      accordMeteo: (await lireReglage('accordMeteo')) ?? false,
19      presentationVue: (await lireReglage('presentationVue')) ?? false,
20    };
21  });
```

Lit la langue, les accords pour Gemini et pour la météo, et si la présentation a été vue.

```javascript
23  export const changerPreference = action('preferences/changer', async ({ cle, valeur }) => {
24    await ecrireReglage(cle, valeur);
25    if (cle === 'serveur') definirServeur(valeur);
26    return { [cle]: valeur };
27  });
```

Enregistre un réglage. `[cle]` utilise la valeur de la variable comme nom.

```javascript
29  const preferences = createSlice({
30    name: 'preferences',
31    initialState: {
32      pretes: false, langue: 'fr', presentationVue: false, accordComplet: false, accordMeteo: false,
33      serveur: API_URL,
34    },
35    reducers: {},
```

État de départ.

```javascript
36    extraReducers: (b) => {
37      b.addCase(chargerPreferences.fulfilled, (etat, { payload }) => {
38        Object.assign(etat, payload, { pretes: true });
39      });
```

Range les réglages lus.

```javascript
40      b.addCase(chargerPreferences.rejected, (etat) => { etat.pretes = true; });
```

Si la lecture échoue, l'application s'ouvre quand même.

```javascript
41      b.addCase(changerPreference.fulfilled, (etat, { payload }) => Object.assign(etat, payload));
42    },
43  });
44
45  export default preferences.reducer;
```

Range un réglage modifié et exporte.

<a id="f-mobile-src-store-historique-js"></a>

## `mobile/src/store/historique.js`

**Rôle.** **Le fichier le plus important du mobile** : diagnostics, hors ligne et synchronisation.

```javascript
 1  // Diagnostics : envoi, attente hors ligne et synchronisation (F3, F4, F6, F7).
 2  import { createSlice } from '@reduxjs/toolkit';
 3
 4  import infos from '../../../ml/modele/modele.json';
 5  import { estTemporaire, lireErreur } from '../api/client';
 6  import * as api from '../api/routes';
 7  import { diagnostiquerSurTelephone } from '../services/diagnosticLocal';
 8  import { conserver } from '../services/photo';
 9  import { positionConnue } from '../services/position';
10  import { nouvelIdentifiant } from '../services/uuid';
11  import * as local from '../stockage/baseLocale';
12  import { action, deconnecter, sessionExpiree, supprimerCompte } from './session';
```

Imports.

```javascript
14  const idUtilisateur = (getState) => getState().session.utilisateur.id;
```

Identifiant de la personne connectée.

```javascript
16  export const chargerHistorique = action('historique/charger', (_, { getState }) =>
17    local.lireDiagnostics(idUtilisateur(getState)));
```

Lit l'historique dans SQLite.

```javascript
19  async function envoyer(attente, utilisateurId, langue) {
20    const { fiche, ...reponse } = await api.envoyerDiagnostic(attente, langue);
21    const diagnostic = { ...reponse, image: attente.image };
22    await local.ecrireDiagnostic(utilisateurId, diagnostic);
23    if (fiche) await local.ecrireReglage(cleFiche(reponse.maladie.id, langue), fiche);
24    return diagnostic;
25  }
```

Envoie une photo. Sépare la fiche du reste, puis enregistre les deux.

```javascript
27  /** Enregistre la photo sur le téléphone, puis essaie de l'envoyer. */
28  export const diagnostiquer = action('historique/diagnostiquer', async (uri, { getState }) => {
29    const { utilisateur } = getState().session;
30    const id = nouvelIdentifiant();
31    const position = utilisateur.consentement_localisation ? await positionConnue() : null;
```

Début du diagnostic : identifiant créé par le téléphone et position si la personne a accepté.

```javascript
32    const attente = {
33      id, resultat: 'en_attente', date: new Date().toISOString(),
34      image: await conserver(uri, id), ...position,
35    };
36    await local.ecrireDiagnostic(utilisateur.id, attente);
```

**Enregistre avant d'envoyer** : la photo n'est jamais perdue.

```javascript
37    try {
38      return await envoyer(attente, utilisateur.id, getState().preferences.langue);
```

Essaie l'envoi. S'il réussit, c'est fini.

```javascript
39    } catch (e) {
40      const erreur = lireErreur(e);
41      if (estTemporaire(erreur)) {
42        // Sans réseau : le téléphone donne un avis provisoire (F14). La photo reste en attente
43        // et le serveur la vérifiera à la prochaine synchronisation.
44        const catalogue = await local.lireReglage(cleCatalogue(getState().preferences.langue));
45        const avis = await diagnostiquerSurTelephone(attente.image, catalogue?.maladies ?? []);
46        if (!avis) return attente;
```

Sans réseau, demande un avis au modèle du téléphone.

```javascript
47        const provisoire = { ...attente, avis };
48        await local.ecrireDiagnostic(utilisateur.id, provisoire);
49        return provisoire;
50      }
```

Enregistre cet avis provisoire. Le résultat reste `en_attente`.

```javascript
51      const refuse = { ...attente, resultat: 'refuse', erreur: erreur.code };
52      await local.ecrireDiagnostic(utilisateur.id, refuse);
53      return refuse;
54    }
55  });
```

Erreur définitive (photo illisible) : marquée comme refusée.

```javascript
57  const UN_JOUR = 24 * 3600 * 1000;
58
59  /** Une fois par jour, copie les maladies et leurs fiches : tout reste lisible sans réseau.
60   *  On recommence aussi quand l'application reçoit un nouveau modèle, qui connaît d'autres maladies. */
61  export const preparerHorsLigne = action('historique/horsLigne', async (_, { getState }) => {
62    const { langue } = getState().preferences;
63    const ancien = await local.lireReglage(cleCatalogue(langue));
64    const recent = ancien?.modele === infos.version && Date.now() - ancien.date < UN_JOUR;
65    if (recent) return ancien.maladies;
```

Vérifie si la copie des fiches date de moins d'un jour et correspond au modèle actuel.

```javascript
66    try {
67      const maladies = await api.listerMaladies(langue);
68      for (const { id } of maladies) {
69        await local.ecrireReglage(cleFiche(id, langue), await api.lireFiche(id, langue));
70      }
71      // En dernier : si le réseau coupe avant, on recommencera la prochaine fois.
72      await local.ecrireReglage(cleCatalogue(langue), { date: Date.now(), modele: infos.version, maladies });
73      return maladies;
```

Télécharge toutes les fiches, puis enregistre la date en dernier.

```javascript
74    } catch (e) {
75      if (ancien) return ancien.maladies; // sans réseau, l'ancienne copie convient
76      throw e;
77    }
78  });
```

Sans réseau, garde l'ancienne copie.

```javascript
80  /**
81   * Diagnostic complet : lu sur le téléphone s'il existe déjà, sinon demandé au serveur.
82   * dejaVu : ne rien demander au serveur, car l'utilisateur n'a pas encore donné son accord.
83   */
84  export const diagnostiquerComplet = action('historique/complet', async ({ id, dejaVu }, { getState }) => {
85    const { langue } = getState().preferences;
86    const enregistre = await local.lireReglage(cleComplet(id, langue));
87    if (enregistre || dejaVu) return enregistre;
```

Diagnostic complet : d'abord la copie du téléphone.

```javascript
88    const complet = await api.demanderComplet(id, langue);
89    await local.ecrireReglage(cleComplet(id, langue), complet);
90    const diagnostic = getState().historique.liste.find((d) => d.id === id);
91    if (diagnostic && complet.est_une_plante) {
92      await local.ecrireDiagnostic(idUtilisateur(getState), {
93        ...diagnostic, complet: { plante: complet.plante, probleme: complet.probleme },
94      });
95    }
96    return complet;
97  });
```

Sinon demande au serveur, enregistre et ajoute le nom de la plante à l'historique.

```javascript
 99  export const signaler = action('historique/signaler', async (signalement, { getState }) => {
100    const utilisateurId = idUtilisateur(getState);
101    try {
102      await api.signaler(signalement);
103    } catch (e) {
104      if (!estTemporaire(lireErreur(e))) throw e;
105      await local.garderSignalement(utilisateurId, signalement);
106      return { enAttente: true };
107    }
108    return { enAttente: false };
109  });
```

Signale un foyer. Sans réseau, le signalement attend dans SQLite.

```javascript
111  /** Envoie ce qui attend, puis récupère les diagnostics faits sur un autre téléphone. */
112  export const synchroniser = action('historique/synchroniser', async (_, { getState }) => {
113    const utilisateurId = idUtilisateur(getState);
114    const { langue } = getState().preferences;
115    const locaux = await local.lireDiagnostics(utilisateurId);
116    for (const d of locaux.filter((x) => x.resultat === 'en_attente')) {
117      try {
118        await envoyer(d, utilisateurId, langue);
```

Synchronisation : envoie chaque photo en attente.

```javascript
119      } catch (e) {
120        const erreur = lireErreur(e);
121        if (estTemporaire(erreur)) throw e; // toujours pas de réseau : on arrête
122        const refuse = { ...d, resultat: 'refuse', erreur: erreur.code };
123        await local.ecrireDiagnostic(utilisateurId, refuse);
124      }
125    }
```

Pas de réseau : on s'arrête. Refus définitif : on le note et on continue.

```javascript
126    for (const s of await local.lireSignalementsEnAttente(utilisateurId)) {
127      try {
128        await api.signaler(s);
129      } catch (e) {
130        if (estTemporaire(lireErreur(e))) throw e;
131      }
132      await local.oublierSignalement(s.diagnostic_id); // envoyé, ou refusé définitivement
133    }
```

Envoie les signalements en attente, puis les retire.

```javascript
134    const images = Object.fromEntries(locaux.map((d) => [d.id, d.image]));
135    for (let page = 1, suite = true; suite; page += 1) {
136      const { results, next } = await api.listerDiagnostics(page, langue);
137      for (const d of results) {
138        await local.ecrireDiagnostic(utilisateurId, { ...d, image: images[d.id] });
139      }
```

Récupère l'historique du serveur page par page, en gardant l'image locale.

```javascript
140      // On s'arrête dès qu'une page ne contient plus rien de nouveau.
141      suite = Boolean(next) && results.some((d) => !(d.id in images));
142    }
143    return local.lireDiagnostics(utilisateurId);
144  });
```

S'arrête à la première page sans nouveauté.

```javascript
146  export const cleFiche = (id, langue) => `fiche:${id}:${langue}`;
147  export const cleComplet = (id, langue) => `complet:${id}:${langue}`;
148  export const cleCatalogue = (langue) => `catalogue:${langue}`;
```

Noms des clés de la table des réglages.

```javascript
150  // noms : { identifiant: nom de la maladie dans la langue affichée }
151  const vide = { liste: [], noms: {}, chargement: false, erreur: null, derniereSynchro: null };
152
153  const historique = createSlice({
154    name: 'historique',
155    initialState: vide,
156    reducers: {},
157    extraReducers: (b) => {
```

État de départ et création de la tranche.

```javascript
158      b.addCase(chargerHistorique.fulfilled, (etat, { payload }) => { etat.liste = payload; });
159      b.addCase(diagnostiquer.fulfilled, (etat, { payload }) => {
160        etat.liste = [payload, ...etat.liste.filter((d) => d.id !== payload.id)];
161      });
```

Range l'historique ; le nouveau diagnostic passe en tête.

```javascript
162      b.addCase(diagnostiquerComplet.fulfilled, (etat, { payload, meta }) => {
163        const diagnostic = etat.liste.find((d) => d.id === meta.arg.id);
164        if (diagnostic && payload?.est_une_plante) {
165          diagnostic.complet = { plante: payload.plante, probleme: payload.probleme };
166        }
167      });
```

Ajoute le résultat complet au diagnostic affiché.

```javascript
168      b.addCase(preparerHorsLigne.fulfilled, (etat, { payload }) => {
169        etat.noms = Object.fromEntries(payload.map((m) => [m.id, m.nom]));
170      });
```

Noms des maladies par identifiant.

```javascript
171      b.addCase(synchroniser.pending, (etat) => { etat.chargement = true; });
172      b.addCase(synchroniser.fulfilled, (etat, { payload }) => {
173        Object.assign(etat, { liste: payload, chargement: false, erreur: null,
174          derniereSynchro: Date.now() });
175      });
176      b.addCase(synchroniser.rejected, (etat, { payload }) => {
177        Object.assign(etat, { chargement: false, erreur: payload });
178      });
```

Synchronisation en cours, réussie ou échouée.

```javascript
179      for (const a of [deconnecter.fulfilled, supprimerCompte.fulfilled, sessionExpiree]) {
180        b.addCase(a, () => vide);
181      }
182    },
183  });
184
185  export default historique.reducer;
```

Vide tout au changement d'utilisateur : la personne suivante ne voit rien de la précédente.

<a id="f-mobile-src-store-foyers-js"></a>

## `mobile/src/store/foyers.js`

**Rôle.** La carte et les alertes.

```javascript
1  // Carte des foyers et alertes (F8 à F11).
2  import { createSlice } from '@reduxjs/toolkit';
3
4  import * as api from '../api/routes';
5  import { action, deconnecter, sessionExpiree, supprimerCompte } from './session';
```

Imports.

```javascript
 7  export const chargerFoyers = action('foyers/charger', api.listerFoyers);
 8  export const chargerAlertes = action('foyers/alertes', api.listerAlertes);
 9  export const lireAlerte = action('foyers/lireAlerte', api.marquerAlerte);
10  export const deciderFoyer = action('foyers/decider', ({ id, statut }) =>
11    api.deciderFoyer(id, statut));
```

Quatre actions directement liées à l'API.

```javascript
13  const vide = {
14    foyers: [], chargement: false, erreur: null,
15    alertes: [], chargementAlertes: false, erreurAlertes: null,
16  };
```

État de départ.

```javascript
18  const foyers = createSlice({
19    name: 'foyers',
20    initialState: vide,
21    reducers: {},
22    extraReducers: (b) => {
```

Création de la tranche.

```javascript
23      b.addCase(chargerFoyers.pending, (etat) => { etat.chargement = true; });
24      b.addCase(chargerFoyers.fulfilled, (etat, { payload }) => {
25        Object.assign(etat, { foyers: payload.foyers, chargement: false, erreur: null });
26      });
27      b.addCase(chargerFoyers.rejected, (etat, { payload }) => {
28        Object.assign(etat, { chargement: false, erreur: payload });
29      });
```

Chargement des foyers : en cours, réussi, échoué.

```javascript
30      b.addCase(chargerAlertes.pending, (etat) => { etat.chargementAlertes = true; });
31      b.addCase(chargerAlertes.fulfilled, (etat, { payload }) => {
32        Object.assign(etat, { alertes: payload, chargementAlertes: false, erreurAlertes: null });
33      });
34      b.addCase(chargerAlertes.rejected, (etat, { payload }) => {
35        Object.assign(etat, { chargementAlertes: false, erreurAlertes: payload });
36      });
```

Même chose pour les alertes.

```javascript
37      b.addCase(lireAlerte.fulfilled, (etat, { payload }) => {
38        const alerte = etat.alertes.find((a) => a.id === payload.id);
39        if (alerte) alerte.lue = payload.lue;
40      });
```

Marque une alerte comme lue.

```javascript
41      b.addCase(deciderFoyer.fulfilled, (etat, { payload }) => {
42        etat.foyers = payload.statut === 'rejete'
43          ? etat.foyers.filter((f) => f.id !== payload.id)
44          : etat.foyers.map((f) => (f.id === payload.id ? { ...f, statut: payload.statut } : f));
45      });
```

Un foyer rejeté disparaît, un foyer confirmé change de statut. `filter` garde certains éléments, `map` transforme chacun.

```javascript
46      for (const a of [deconnecter.fulfilled, supprimerCompte.fulfilled, sessionExpiree]) {
47        b.addCase(a, () => vide);
48      }
49    },
50  });
```

Vide tout à la déconnexion.

```javascript
52  export const nombreNonLues = (etat) => etat.foyers.alertes.filter((a) => !a.lue).length;
53  export default foyers.reducer;
```

Compte les alertes non lues. Ce nombre est la pastille de l'onglet Accueil.

<a id="f-mobile-src-stockage-baselocale-js"></a>

## `mobile/src/stockage/baseLocale.js`

**Rôle.** La base SQLite du téléphone. SQLite est une vraie base SQL dans un seul fichier.

```javascript
1  // Base SQLite du téléphone : historique lisible sans connexion et envois en attente (F6).
2  import * as SQLite from 'expo-sqlite';
3
4  let ouverture;
5
6  function base() {
7    // La base est ouverte une seule fois, au premier besoin.
8    ouverture ??= SQLite.openDatabaseAsync('agrivision.db').then(async (db) => {
```

Ouvre la base une seule fois.

```javascript
 9      await db.execAsync(`
10        PRAGMA journal_mode = WAL;
```

Le journal WAL permet de lire pendant une écriture.

```javascript
11        CREATE TABLE IF NOT EXISTS diagnostic (
12          id TEXT PRIMARY KEY,
13          utilisateur_id INTEGER NOT NULL,
14          date TEXT NOT NULL,
15          contenu TEXT NOT NULL
16        );
17        CREATE INDEX IF NOT EXISTS diagnostic_historique ON diagnostic (utilisateur_id, date);
```

Table des diagnostics et index pour trier vite. Le contenu est en JSON.

```javascript
18        CREATE TABLE IF NOT EXISTS signalement_attente (
19          diagnostic_id TEXT PRIMARY KEY,
20          utilisateur_id INTEGER NOT NULL,
21          contenu TEXT NOT NULL
22        );
23        CREATE TABLE IF NOT EXISTS reglage (cle TEXT PRIMARY KEY, valeur TEXT NOT NULL);
24      `);
25      return db;
26    });
27    return ouverture;
28  }
```

Signalements en attente et réglages.

```javascript
30  const lireContenu = (ligne) => JSON.parse(ligne.contenu);
```

Transforme le texte JSON en objet.

```javascript
32  export async function lireDiagnostics(utilisateurId) {
33    const db = await base();
34    const lignes = await db.getAllAsync(
35      'SELECT contenu FROM diagnostic WHERE utilisateur_id = ? ORDER BY date DESC',
36      utilisateurId,
37    );
38    return lignes.map(lireContenu);
39  }
```

Lit l'historique, du plus récent au plus ancien.

```javascript
41  export async function ecrireDiagnostic(utilisateurId, d) {
42    const db = await base();
43    // Les « ? » séparent la requête des données : aucune injection SQL possible.
44    await db.runAsync(
45      'INSERT OR REPLACE INTO diagnostic (id, utilisateur_id, date, contenu) VALUES (?, ?, ?, ?)',
46      d.id, utilisateurId, d.date, JSON.stringify(d),
47    );
48  }
```

Ajoute ou remplace un diagnostic. Les `?` empêchent l'injection SQL.

```javascript
50  export async function lireSignalementsEnAttente(utilisateurId) {
51    const db = await base();
52    const lignes = await db.getAllAsync(
53      'SELECT contenu FROM signalement_attente WHERE utilisateur_id = ?', utilisateurId,
54    );
55    return lignes.map(lireContenu);
56  }
```

Lit les signalements en attente.

```javascript
58  export async function garderSignalement(utilisateurId, s) {
59    const db = await base();
60    await db.runAsync(
61      'INSERT OR REPLACE INTO signalement_attente VALUES (?, ?, ?)',
62      s.diagnostic_id, utilisateurId, JSON.stringify(s),
63    );
64  }
```

En garde un.

```javascript
66  export async function oublierSignalement(diagnosticId) {
67    const db = await base();
68    await db.runAsync('DELETE FROM signalement_attente WHERE diagnostic_id = ?', diagnosticId);
69  }
```

En retire un.

```javascript
71  export async function lireReglage(cle) {
72    const db = await base();
73    const ligne = await db.getFirstAsync('SELECT valeur FROM reglage WHERE cle = ?', cle);
74    return ligne ? JSON.parse(ligne.valeur) : null;
75  }
```

Lit un réglage.

```javascript
77  export async function ecrireReglage(cle, valeur) {
78    const db = await base();
79    await db.runAsync('INSERT OR REPLACE INTO reglage VALUES (?, ?)', cle, JSON.stringify(valeur));
80  }
```

Écrit un réglage.

```javascript
82  export async function effacerUtilisateur(utilisateurId) {
83    const db = await base();
84    await db.runAsync(
85      `DELETE FROM reglage WHERE cle IN (
86        SELECT 'complet:' || id || ':' || langue FROM diagnostic, (SELECT 'fr' AS langue UNION SELECT 'ar')
87        WHERE utilisateur_id = ?)`, utilisateurId,
88    );
```

Suppression du compte : efface d'abord les diagnostics complets, dont la clé est reconstruite avec `||` (coller des textes en SQL).

```javascript
89    await db.runAsync('DELETE FROM reglage WHERE cle = ?', `suivis:${utilisateurId}`);
```

Efface aussi le suivi des plantes de cette personne.

```javascript
90    await db.runAsync('DELETE FROM diagnostic WHERE utilisateur_id = ?', utilisateurId);
91    await db.runAsync('DELETE FROM signalement_attente WHERE utilisateur_id = ?', utilisateurId);
92  }
```

Puis l'historique et les signalements.

<a id="f-mobile-src-stockage-baselocale-web-js"></a>

## `mobile/src/stockage/baseLocale.web.js`

**Rôle.** Même travail dans un navigateur, pour la version ouverte par code QR. Metro choisit automatiquement un fichier `.web.js`. IndexedDB est la base de données des navigateurs.

```javascript
1  // Version pour navigateur : mêmes fonctions que baseLocale.js, avec IndexedDB à la place de SQLite.
2  // localStorage ne convient pas : il est limité à 5 Mo, soit une vingtaine de photos.
3  const TABLES = ['diagnostic', 'signalement', 'reglage'];
4  let ouverture = null;
```

Les trois « tables », et la base ouverte, gardée pour la suite.

```javascript
 6  /** IndexedDB répond par des événements : on les transforme en promesse. */
 7  const attendre = (demande) => new Promise((resoudre, rejeter) => {
 8    demande.onsuccess = () => resoudre(demande.result);
 9    demande.onerror = () => rejeter(demande.error);
10  });
```

IndexedDB prévient avec `onsuccess` et `onerror`. On en fait une promesse, pour pouvoir écrire `await`.

```javascript
12  function ouvrir() {
13    if (!ouverture) {
14      const demande = indexedDB.open('agrivision', 1);
15      demande.onupgradeneeded = () => {
16        for (const table of TABLES) demande.result.createObjectStore(table);
17      };
18      ouverture = attendre(demande);
19    }
20    return ouverture;
21  }
```

Ouvre la base une seule fois. `onupgradeneeded` s'exécute à la première ouverture : il crée les tables.

```javascript
23  async function table(nom, mode = 'readonly') {
24    return (await ouvrir()).transaction(nom, mode).objectStore(nom);
25  }
```

Donne accès à une table, en lecture seule par défaut.

```javascript
27  const lire = async (nom, cle) => attendre((await table(nom)).get(cle));
28  const ecrire = async (nom, cle, valeur) =>
29    void await attendre((await table(nom, 'readwrite')).put(valeur, cle));
30  const effacer = async (nom, cle) =>
31    void await attendre((await table(nom, 'readwrite')).delete(cle));
```

Lire, écrire et effacer une ligne à partir de sa clé.

```javascript
33  async function lireTable(nom, utilisateurId) {
34    const lignes = await attendre((await table(nom)).getAll());
35    return lignes.filter((l) => l.utilisateurId === utilisateurId).map((l) => l.contenu);
36  }
```

Lit les lignes d'une seule personne.

```javascript
38  export const lireDiagnostics = async (utilisateurId) =>
39    (await lireTable('diagnostic', utilisateurId)).sort((a, b) => b.date.localeCompare(a.date));
40  export const ecrireDiagnostic = (utilisateurId, d) =>
41    ecrire('diagnostic', d.id, { utilisateurId, contenu: d });
```

Diagnostics, du plus récent au plus ancien.

```javascript
43  export const lireSignalementsEnAttente = (utilisateurId) => lireTable('signalement', utilisateurId);
44  export const garderSignalement = (utilisateurId, s) =>
45    ecrire('signalement', s.diagnostic_id, { utilisateurId, contenu: s });
46  export const oublierSignalement = (diagnosticId) => effacer('signalement', diagnosticId);
```

Signalements en attente d'envoi.

```javascript
48  export const lireReglage = async (cle) => (await lire('reglage', cle)) ?? null;
49  export const ecrireReglage = (cle, valeur) => ecrire('reglage', cle, valeur);
```

Réglages.

```javascript
51  export async function effacerUtilisateur(utilisateurId) {
52    const diagnostics = await lireDiagnostics(utilisateurId);
53    const signalements = await lireSignalementsEnAttente(utilisateurId);
54    await effacer('reglage', `suivis:${utilisateurId}`);
55    for (const { id } of diagnostics) {
56      await effacer('reglage', `complet:${id}:fr`);
57      await effacer('reglage', `complet:${id}:ar`);
58      await effacer('diagnostic', id);
59    }
60    for (const s of signalements) await effacer('signalement', s.diagnostic_id);
61  }
```

Efface les données d'une personne quand elle supprime son compte.

<a id="f-mobile-src-stockage-coffre-js"></a>

## `mobile/src/stockage/coffre.js`

**Rôle.** Range les jetons dans le coffre chiffré d'Android.

```javascript
1  // Jetons de connexion : rangés dans le coffre chiffré du téléphone.
2  import * as SecureStore from 'expo-secure-store';
3
4  const CLE = 'session';
```

Import et nom de la case.

```javascript
6  export async function lireSession() {
7    const texte = await SecureStore.getItemAsync(CLE);
8    return texte ? JSON.parse(texte) : null;
9  }
```

Lit la session, ou `null`.

```javascript
11  export const ecrireSession = (session) => SecureStore.setItemAsync(CLE, JSON.stringify(session));
12
13  export const effacerSession = () => SecureStore.deleteItemAsync(CLE);
```

Écrit et efface.

<a id="f-mobile-src-stockage-coffre-web-js"></a>

## `mobile/src/stockage/coffre.web.js`

**Rôle.** Version navigateur. Elle est sans chiffrement : l’application installée protège mieux la session.

```javascript
1  // Aperçu dans le navigateur, pendant le développement seulement.
2  const CLE = 'session';
3
4  export const lireSession = async () => JSON.parse(localStorage.getItem(CLE));
5  export const ecrireSession = async (session) => localStorage.setItem(CLE, JSON.stringify(session));
6  export const effacerSession = async () => localStorage.removeItem(CLE);
```

Lire, écrire, effacer.

<a id="f-mobile-src-services-calculmodele-js"></a>

## `mobile/src/services/calculModele.js`

**Rôle.** Transforme les 19 scores du modèle en résultat. Mêmes règles que `backend/core/ia.py`.

```javascript
1  // Règles autour du modèle, identiques à celles de backend/core/ia.py.
2  // Moyenne et écart-type des couleurs rouge, vert et bleu pendant l'entraînement.
3  export const MOYENNE = [0.485, 0.456, 0.406];
4  export const ECART_TYPE = [0.229, 0.224, 0.225];
5  const AUTRE = 'Autre'; // photo que le modèle ne sait pas analyser
6  const NOMBRE_POSSIBLES = 3;
7  const PROBABILITE_MIN = 0.05;
```

Valeurs utilisées pendant l'entraînement, nom de la classe de rejet et limites de la liste des maladies possibles.

```javascript
 9  /** Transforme les scores bruts en résultat. maladies : liste enregistrée sur le téléphone. */
10  export function interpreter(scores, { classes, seuil }, maladies) {
11    const maximum = Math.max(...scores);
```

Cherche le plus grand score.

```javascript
12    const exponentielles = Array.from(scores, (s) => Math.exp(s - maximum)); // softmax
13    const somme = exponentielles.reduce((a, b) => a + b, 0);
14    const meilleur = exponentielles.indexOf(Math.max(...exponentielles));
15    const confiance = exponentielles[meilleur] / somme;
```

**Softmax** : transforme les scores en probabilités qui font 1. Soustraire le maximum évite des nombres trop grands.

```javascript
16    const code = classes[meilleur];
17    // Autres maladies à comparer. Pour une autre plante, nos maladies n'ont pas de sens.
18    const annoncee = confiance >= seuil ? code : null;
19    const possibles = code === AUTRE ? [] : classes
20      .map((c, i) => ({ code: c, probabilite: exponentielles[i] / somme }))
21      .filter((c) => c.code !== annoncee && c.probabilite >= PROBABILITE_MIN)
22      .sort((a, b) => b.probabilite - a.probabilite)
23      .map((c) => maladies.find((m) => m.code_classe === c.code))
24      .filter(Boolean).slice(0, NOMBRE_POSSIBLES)
25      .map(({ id, nom }) => ({ id, nom }));
```

Les autres maladies à comparer : probables, triées, trois au plus. Rien pour une autre plante.

```javascript
26    const incertain = { resultat: 'incertain', confiance, maladie: null, culture: null, possibles };
27    if (code === AUTRE || confiance < seuil) return incertain;
```

Sous le seuil, ou classe « Autre » : résultat incertain.

```javascript
28    if (code.endsWith('___healthy')) {
29      const espece = code.split('___')[0];
30      const culture = maladies.find((m) => m.code_classe.startsWith(espece))?.culture ?? null;
31      return { ...incertain, resultat: 'saine', culture, possibles: [] };
32    }
```

Classe saine : retrouve le nom de la culture.

```javascript
33    const maladie = maladies.find((m) => m.code_classe === code);
34    if (!maladie) return null; // liste jamais téléchargée : impossible de nommer la maladie
```

Cherche la maladie dans la liste enregistrée.

```javascript
35    return {
36      resultat: 'malade', confiance, culture: maladie.culture, possibles,
37      maladie: { id: maladie.id, nom: maladie.nom },
38    };
39  }
```

Renvoie la maladie et la confiance.

<a id="f-mobile-src-services-diagnosticlocal-js"></a>

## `mobile/src/services/diagnosticLocal.js`

**Rôle.** Diagnostic sans Internet.

```javascript
1  // Diagnostic sans réseau (F14) : le même modèle que le serveur, exécuté par le téléphone.
2  // Le calcul est fait par notre module Android (modules/diagnostic-local). Il existe dans l'APK,
3  // mais pas dans Expo Go : la photo attend alors simplement le serveur.
4  import { requireOptionalNativeModule } from 'expo';
5  import { Asset } from 'expo-asset';
6
7  import infos from '../../../ml/modele/modele.json';
8  import { ECART_TYPE, interpreter, MOYENNE } from './calculModele';
9  import { reduireEnCarre } from './photo';
```

Imports.

```javascript
11  const DiagnosticLocal = requireOptionalNativeModule('DiagnosticLocal');
```

Cherche notre module Android. Il vaut `null` dans Expo Go.

```javascript
13  /** Renvoie { resultat, confiance, maladie, culture }, ou null si le téléphone ne peut pas. */
14  export async function diagnostiquerSurTelephone(uri, maladies) {
15    if (!DiagnosticLocal) return null;
```

Sans module, on renonce proprement.

```javascript
16    try {
17      const modele = Asset.fromModule(require('../../../ml/modele/modele.onnx'));
18      await modele.downloadAsync(); // copie depuis l'APK vers un fichier lisible, sans réseau
19      const image = await reduireEnCarre(uri, infos.taille);
```

Trouve le modèle dans l'application et prépare un carré de 224 pixels.

```javascript
20      const scores = await DiagnosticLocal.analyser(modele.localUri, image, MOYENNE, ECART_TYPE);
21      return interpreter(scores, infos, maladies);
```

Fait le calcul en Kotlin, puis interprète le résultat.

```javascript
22    } catch (e) {
23      console.log('Diagnostic local indisponible :', e?.message);
24      return null;
25    }
26  }
```

En cas de problème, la photo attendra simplement le serveur.

<a id="f-mobile-src-services-diagnosticlocal-web-js"></a>

## `mobile/src/services/diagnosticLocal.web.js`

**Rôle.** Version navigateur : pas de diagnostic local.

```javascript
1  // L'aperçu dans le navigateur n'a pas ONNX Runtime : la photo attend le serveur.
2  export const diagnostiquerSurTelephone = async () => null;
```

Répond toujours `null`.

<a id="f-mobile-src-services-photo-js"></a>

## `mobile/src/services/photo.js`

**Rôle.** Prépare et conserve les photos.

```javascript
1  // Préparation et conservation des photos.
2  import { Directory, File, Paths } from 'expo-file-system';
3  import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
4
5  const LARGEUR_MAX = 1024;
```

Imports et largeur maximale.

```javascript
 7  /** Réduit la photo avant l'envoi : moins de données mobiles et une réponse plus rapide. */
 8  export async function compresser(uri, largeur) {
 9    const operation = ImageManipulator.manipulate(uri);
10    if (!largeur || largeur > LARGEUR_MAX) operation.resize({ width: LARGEUR_MAX });
11    const image = await operation.renderAsync();
12    const resultat = await image.saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
13    return resultat.uri;
14  }
```

Réduit à 1 024 pixels et enregistre en JPEG qualité 80 %.

```javascript
16  /** Copie la photo dans les documents : le cache peut être vidé par Android à tout moment. */
17  export async function conserver(uri, id) {
18    const dossier = new Directory(Paths.document, 'photos');
19    if (!dossier.exists) dossier.create();
20    const copie = new File(dossier, `${id}.jpg`);
21    if (!copie.exists) await new File(uri).copy(copie);
22    return copie.uri;
23  }
```

Copie la photo dans le dossier permanent, avec l'identifiant comme nom.

```javascript
25  export function supprimerPhotos(uris) {
26    for (const uri of uris) {
27      const fichier = new File(uri);
28      if (fichier.exists) fichier.delete();
29    }
30  }
```

Supprime des photos.

```javascript
32  /** Ajoute la photo à un formulaire : React Native lit lui-même le fichier à partir de son uri. */
33  export async function joindre(formulaire, uri) {
34    formulaire.append('image', { uri, name: 'photo.jpg', type: 'image/jpeg' });
35  }
```

Ajoute la photo au formulaire d'envoi.

```javascript
37  /** Carré central de la photo, réduit pour le modèle. Renvoie l'adresse d'un PNG, sans perte. */
38  export async function reduireEnCarre(uri, taille) {
39    const { width, height } = await ImageManipulator.manipulate(uri).renderAsync();
40    const cote = Math.min(width, height);
41    const operation = ImageManipulator.manipulate(uri).crop({
42      originX: Math.floor((width - cote) / 2), originY: Math.floor((height - cote) / 2),
43      width: cote, height: cote,
44    });
```

Coupe le carré central.

```javascript
45    // Réduire en deux fois : en une seule, le téléphone sauterait des pixels et créerait du bruit.
46    if (cote > 2 * taille) operation.resize({ width: 2 * taille, height: 2 * taille });
47    operation.resize({ width: taille, height: taille });
48    const image = await operation.renderAsync();
49    return (await image.saveAsync({ format: SaveFormat.PNG })).uri;
50  }
```

Réduit en deux étapes et enregistre en PNG, sans perte.

<a id="f-mobile-src-services-photo-web-js"></a>

## `mobile/src/services/photo.web.js`

**Rôle.** Version navigateur.

```javascript
 1  // Aperçu dans le navigateur : la photo est gardée sous forme de texte (data:).
 2  import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
 3
 4  export async function compresser(uri, largeur) {
 5    const operation = ImageManipulator.manipulate(uri);
 6    if (!largeur || largeur > 1024) operation.resize({ width: 1024 });
 7    const image = await operation.renderAsync();
 8    const options = { compress: 0.8, format: SaveFormat.JPEG, base64: true };
 9    const { base64 } = await image.saveAsync(options);
10    return base64.startsWith('data:') ? base64 : `data:image/jpeg;base64,${base64}`;
11  }
```

Réduit la photo et la garde sous forme de texte base64.

```javascript
13  export const conserver = async (uri) => uri;
14  export const supprimerPhotos = () => {};
15  export async function joindre(formulaire, uri) {
16    formulaire.append('image', await (await fetch(uri)).blob(), 'photo.jpg');
17  }
```

Rien à copier ni à supprimer ; à l'envoi, le texte redevient un fichier.

<a id="f-mobile-src-services-position-js"></a>

## `mobile/src/services/position.js`

**Rôle.** Le GPS.

```javascript
1  import * as Location from 'expo-location';
2
3  const ATTENTE_GPS = 12000; // dans un bâtiment, le GPS peut ne jamais répondre
```

Import et attente maximale de 12 secondes.

```javascript
5  /** Demande la position. Lève une erreur avec un code que l'écran sait expliquer. */
6  export async function maPosition() {
7    const { granted } = await Location.requestForegroundPermissionsAsync();
8    if (!granted) throw { code: 'position_refusee' };
```

Demande l'autorisation. Un refus lève une erreur avec un code.

```javascript
 9    let minuteur;
10    const limite = new Promise((resoudre) => { minuteur = setTimeout(resoudre, ATTENTE_GPS); });
11    const mesure = Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
12      .catch(() => null);
```

Prépare une limite de temps et une mesure.

```javascript
13    const trouvee = await Promise.race([mesure, limite]);
14    clearTimeout(minuteur);
```

`Promise.race` garde la première des deux qui répond.

```javascript
15    if (!trouvee) {
16      // Trop long : une position récente vaut mieux que rien, et la carte permet de la corriger.
17      const derniere = await positionConnue();
18      if (!derniere) throw { code: 'position_introuvable' };
19      return derniere;
20    }
```

Trop long : utilise la dernière position connue.

```javascript
21    return { latitude: trouvee.coords.latitude, longitude: trouvee.coords.longitude };
22  }
```

Renvoie latitude et longitude.

```javascript
24  /** Position déjà connue, sans rien demander à l'utilisateur. Renvoie null si elle manque. */
25  export async function positionConnue() {
26    try {
27      const { granted } = await Location.getForegroundPermissionsAsync();
28      const position = granted ? await Location.getLastKnownPositionAsync() : null;
29      return position && {
30        latitude: position.coords.latitude, longitude: position.coords.longitude,
31      };
```

Lit la dernière position **sans rien demander**.

```javascript
32    } catch {
33      return null;
34    }
35  }
```

En cas d'erreur, pas de position.

<a id="f-mobile-src-services-serveur-js"></a>

## `mobile/src/services/serveur.js`

**Rôle.** Vérifie l'adresse de serveur tapée par la personne.

```javascript
1  // Adresse du serveur saisie par l'utilisateur.
2  const PRIVEE = /^(localhost|(127|10)(\.\d{1,3}){3}|192\.168(\.\d{1,3}){2}|172\.(1[6-9]|2\d|3[01])(\.\d{1,3}){2})$/;
```

Expression régulière des adresses de réseau local (192.168…, 10…, 172.16 à 31…).

```javascript
4  /**
5   * Transforme « 192.168.1.20 » en « http://192.168.1.20:8000/api ». Renvoie null si l'adresse
6   * est refusée. HTTP est accepté seulement sur un réseau local : sur Internet, il faut HTTPS.
7   */
8  export function normaliserServeur(saisie) {
9    const [, protocole, reste] = saisie.trim().toLowerCase().match(/^(?:(https?):\/\/)?(.*)$/);
```

Sépare le protocole du reste.

```javascript
10    const [, hote, port] = reste.replace(/\/+$/, '').replace(/\/api$/, '')
11      .match(/^([a-z0-9.-]+)(?::(\d{2,5}))?$/) ?? [];
```

Enlève `/` et `/api` à la fin, puis sépare nom et port.

```javascript
12    if (!hote || (!hote.includes('.') && hote !== 'localhost')) return null;
13    const locale = PRIVEE.test(hote);
14    if (protocole === 'http' && !locale) return null;
```

Refuse une adresse mal écrite, et le HTTP sur Internet.

```javascript
15    if (locale && protocole !== 'https') return `http://${hote}:${port ?? 8000}/api`;
16    return `https://${hote}${port ? `:${port}` : ''}/api`;
17  }
```

Construit l'adresse complète : port 8000 en local, HTTPS ailleurs.

<a id="f-mobile-src-services-usedonnees-js"></a>

## `mobile/src/services/useDonnees.js`

**Rôle.** Un *hook* réutilisable : charger des données pour un seul écran.

```javascript
1  import { useCallback, useEffect, useState } from 'react';
2
3  import { lireErreur } from '../api/client';
4
5  /** Charge des données utilisées par un seul écran, donc inutiles dans Redux. */
6  export function useDonnees(charger) {
7    const [etat, setEtat] = useState({ donnees: null, erreur: null, charge: true });
```

État : données, erreur, en cours.

```javascript
 8    const actualiser = useCallback(async () => {
 9      setEtat((e) => ({ ...e, charge: true }));
10      try {
11        setEtat({ donnees: await charger(), erreur: null, charge: false });
12      } catch (e) {
13        setEtat({ donnees: null, erreur: lireErreur(e), charge: false });
14      }
15    }, [charger]);
```

Charge et range le résultat ou l'erreur.

```javascript
16    useEffect(() => { actualiser(); }, [actualiser]);
17    return { ...etat, actualiser };
18  }
```

Lance au premier affichage, et permet de recommencer.

<a id="f-mobile-src-services-usenoms-js"></a>

## `mobile/src/services/useNoms.js`

**Rôle.** Noms des maladies et cultures dans la bonne langue.

```javascript
 1  // Noms des maladies et des cultures dans la langue affichée.
 2  import { useCallback } from 'react';
 3  import { useSelector } from 'react-redux';
 4
 5  import { useT } from '../i18n';
 6  import fr from '../i18n/fr';
 7
 8  /**
 9   * Un diagnostic garde le nom français reçu du serveur. nomMaladie() le remplace par celui du
10   * catalogue de la langue choisie ; si le catalogue manque, le nom français reste affiché.
11   */
12  export function useNoms() {
13    const t = useT();
14    const noms = useSelector((e) => e.historique.noms);
```

Imports, explication et lecture du catalogue.

```javascript
15    const nomMaladie = useCallback((maladie) => maladie && (noms[maladie.id] ?? maladie.nom), [noms]);
```

Nom traduit, sinon le nom reçu.

```javascript
16    const nomCulture = useCallback(
17      (culture) => (`culture_${culture}` in fr ? t(`culture_${culture}`) : culture), [t]);
18    return { nomMaladie, nomCulture };
19  }
```

Même principe pour la culture.

<a id="f-mobile-src-services-uuid-js"></a>

## `mobile/src/services/uuid.js`

**Rôle.** Crée un identifiant unique.

```javascript
1  import { uuid } from 'expo';
2
3  /** Identifiant unique créé par le téléphone : il évite les doublons en cas de renvoi. */
4  export const nouvelIdentifiant = () => uuid.v4();
```

Un UUID est si grand que deux téléphones ne tomberont pratiquement jamais sur le même.

<a id="f-mobile-src-services-vibration-js"></a>

## `mobile/src/services/vibration.js`

**Rôle.** Petites vibrations au toucher.

```javascript
1  // Retours au toucher. Un téléphone sans vibreur ne doit jamais bloquer une action.
2  import * as Haptics from 'expo-haptics';
3  import { Platform } from 'react-native';
4
5  const jouer = (action) => { if (Platform.OS !== 'web') action().catch(() => {}); };
```

Ne fait rien sur le Web et ignore les erreurs.

```javascript
 7  export const vibrer = {
 8    touche: () => jouer(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
 9    choix: () => jouer(Haptics.selectionAsync),
10    succes: () => jouer(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
11    attention: () => jouer(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
12  };
```

Quatre vibrations : toucher, choix, succès, attention.

<a id="f-mobile-src-services-parole-js"></a>

## `mobile/src/services/parole.js`

**Rôle.** Lire les conseils à voix haute. Utile dans un champ, ou pour une personne qui lit difficilement. C'est la voix du téléphone : rien n'est envoyé.

```javascript
1  // Lecture des conseils à voix haute, par la voix du téléphone (aucune donnée ne sort).
2  import * as Speech from 'expo-speech';
3
4  const VOIX = { fr: 'fr-FR', ar: 'ar-SA' };
```

Import et code de la voix pour chaque langue.

```javascript
 6  /** Vrai si le téléphone a une voix dans cette langue. */
 7  async function voixDisponible(langue) {
 8    const voix = await Speech.getAvailableVoicesAsync();
 9    // Certains téléphones n'annoncent leurs voix qu'après la première lecture : on essaie alors.
10    return voix.length === 0 || voix.some((v) => v.language.toLowerCase().startsWith(langue));
11  }
```

Vérifie que le téléphone possède une voix dans cette langue. Beaucoup de téléphones n'ont pas l'arabe installé.

```javascript
13  /** Lit des phrases l'une après l'autre. onFin est appelée à la fin ou après une erreur. */
14  export async function lire(phrases, langue, onFin) {
15    await Speech.stop();
16    if (!(await voixDisponible(langue))) throw { code: 'voix_absente' };
17    phrases.forEach((phrase, rang) => Speech.speak(phrase, {
18      language: VOIX[langue], rate: 0.95, onError: onFin,
19      onDone: rang === phrases.length - 1 ? onFin : undefined,
20    }));
21  }
```

Arrête la lecture en cours, puis donne les phrases l'une après l'autre. Le téléphone les met lui-même en file d'attente. `onFin` est appelée après la dernière.

```javascript
23  export const arreter = () => Speech.stop();
```

Arrête la voix.

<a id="f-mobile-src-store-suivis-js"></a>

## `mobile/src/store/suivis.js`

**Rôle.** Le suivi des plantes après un diagnostic : étapes cochées, date de contrôle, guérison. Tout reste sur le téléphone, donc cela marche sans réseau.

```javascript
1  // Plantes suivies après un diagnostic : étapes faites, date de contrôle, guérison.
2  // Tout reste sur le téléphone, donc le suivi marche sans réseau.
3  import { createSlice } from '@reduxjs/toolkit';
4
5  import { ecrireReglage, lireReglage } from '../stockage/baseLocale';
6  import { action, deconnecter, sessionExpiree, supprimerCompte } from './session';
```

Imports.

```javascript
 8  const DELAI_CONTROLE = 7 * 24 * 3600 * 1000;
 9  /** Date du prochain contrôle : dans une semaine. */
10  export const prochainControle = (maintenant) => new Date(maintenant + DELAI_CONTROLE).toISOString();
11  export const cleSuivis = (utilisateurId) => `suivis:${utilisateurId}`;
```

Le contrôle a lieu 7 jours plus tard. Chaque utilisateur a sa propre clé.

```javascript
13  export const chargerSuivis = action('suivis/charger', async (_, { getState }) =>
14    (await lireReglage(cleSuivis(getState().session.utilisateur.id))) ?? {});
```

Lit les suivis enregistrés. Aucun : un objet vide.

```javascript
16  /** Modifie le suivi d'un diagnostic ; le crée à la première étape cochée. */
17  export const changerSuivi = action('suivis/changer', async ({ id, champs }, { getState, dispatch }) => {
18    // Sans la liste enregistrée, l'écriture effacerait les autres suivis.
19    if (!getState().suivis.prets) await dispatch(chargerSuivis()).unwrap();
20    dispatch(noter({ id, champs, maintenant: Date.now() }));
21    const etat = getState();
22    await ecrireReglage(cleSuivis(etat.session.utilisateur.id), etat.suivis.plantes);
23  });
```

Modifie un suivi. On lit d'abord la liste : sinon, l'écriture effacerait les autres plantes. Puis on enregistre.

```javascript
25  const vide = { prets: false, plantes: {} };
26
27  const suivis = createSlice({
28    name: 'suivis',
29    initialState: vide,
```

État de départ.

```javascript
30    reducers: {
31      noter: (etat, { payload: { id, champs, maintenant } }) => {
32        const ancien = etat.plantes[id] ?? {
33          faites: [], total: 0, guerie: false, controle: prochainControle(maintenant),
34        };
35        etat.plantes[id] = { ...ancien, ...champs };
36      },
37    },
```

Crée le suivi s'il n'existe pas, puis applique les changements.

```javascript
38    extraReducers: (b) => {
39      b.addCase(chargerSuivis.fulfilled, (etat, { payload }) => {
40        Object.assign(etat, { prets: true, plantes: payload });
41      });
42      for (const a of [deconnecter.fulfilled, supprimerCompte.fulfilled, sessionExpiree]) {
43        b.addCase(a, () => vide);
44      }
45    },
46  });
```

Range la liste lue. Une déconnexion vide tout.

```javascript
48  const { noter } = suivis.actions;
49  export default suivis.reducer;
```

Exports.

<a id="f-mobile-src-services-risque-js"></a>

## `mobile/src/services/risque.js`

**Rôle.** Transforme une liste de foyers en réponse simple : y a-t-il un danger ici ?

```javascript
1  // Lecture des foyers d'une zone : ce qu'un agriculteur doit savoir en un coup d'œil.
2  import { RAYON_ALERTE_KM } from '../config';
3
4  /**
5   * eleve : un foyer confirmé tout près. moyen : un foyer non confirmé tout près, ou un foyer confirmé
6   * plus loin. faible : le reste. Aucun foyer signalé ne veut pas dire aucun risque.
7   */
```

Règle expliquée. Une liste vide ne prouve pas que tout va bien : peut-être que personne n'a signalé.

```javascript
 8  export function evaluerRisque(foyers) {
 9    const pres = foyers.filter((f) => f.distance_m <= RAYON_ALERTE_KM * 1000);
10    const confirmes = foyers.filter((f) => f.statut === 'confirme');
11    const niveau = pres.some((f) => f.statut === 'confirme') ? 'eleve'
12      : pres.length || confirmes.length ? 'moyen' : 'faible';
```

Risque élevé : un foyer **confirmé** à moins de 10 km. Moyen : un foyer non confirmé tout près, ou un confirmé plus loin.

```javascript
13    const proche = foyers.reduce((a, f) => (!a || f.distance_m < a.distance_m ? f : a), null);
```

Le foyer le plus proche. `reduce` parcourt la liste en gardant le meilleur.

```javascript
14    const totaux = new Map();
15    for (const { maladie } of foyers) {
16      const ancien = totaux.get(maladie.id);
17      totaux.set(maladie.id, { maladie, total: (ancien?.total ?? 0) + 1 });
18    }
19    const dominante = [...totaux.values()].sort((a, b) => b.total - a.total)[0] ?? null;
```

Compte les foyers par maladie, puis garde la plus fréquente.

```javascript
20    return {
21      niveau, proche, dominante, confirmes: confirmes.length,
22      nonConfirmes: foyers.length - confirmes.length,
23    };
24  }
```

Renvoie le résumé.

<a id="f-mobile-src-services-usefiche-js"></a>

## `mobile/src/services/useFiche.js`

**Rôle.** Donne la fiche d'une maladie à n'importe quel écran.

```javascript
1  // Fiche d'une maladie : la copie du téléphone d'abord, le serveur seulement si elle manque.
2  import { useEffect, useState } from 'react';
3
4  import { lireFiche } from '../api/routes';
5  import { useLangue } from '../i18n';
6  import { ecrireReglage, lireReglage } from '../stockage/baseLocale';
7  import { cleFiche } from '../store/historique';
```

Imports.

```javascript
 9  export function useFiche(id) {
10    const langue = useLangue();
11    const [etat, setEtat] = useState({ cle: null, fiche: null });
12    const cle = id == null ? null : cleFiche(id, langue);
```

Une clé par maladie et par langue. Sans maladie, rien à lire.

```javascript
13    useEffect(() => {
14      if (!cle) return undefined;
15      let actuel = true;
16      (async () => {
17        let fiche = await lireReglage(cle);
18        if (!fiche) {
19          fiche = await lireFiche(id, langue);
20          await ecrireReglage(cle, fiche);
21        }
```

Cherche d'abord la copie du téléphone, puis le serveur.

```javascript
22        if (actuel) setEtat({ cle, fiche });
23      })().catch(() => {}); // sans fiche, l'écran reste utile
24      return () => { actuel = false; };
25    }, [cle, id, langue]);
```

Si l'écran a changé de maladie entre-temps, la réponse est ignorée. Sans fiche, l'écran reste utile.

```javascript
26    return etat.cle === cle ? etat.fiche : null; // jamais la fiche d'une autre maladie
27  }
```

Ne renvoie jamais la fiche d'une autre maladie.
