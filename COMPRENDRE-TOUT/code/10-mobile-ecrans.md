# Code 10 : les écrans de l'application

Chaque écran suit le même plan, dans le même ordre :

1. **importer** ce qu'il utilise ;
2. **lire l'état** : `useSelector` (Redux, partagé) et `useState` (propre à l'écran) ;
3. **définir les actions** : que faire quand on touche un bouton ;
4. **renvoyer le JSX** : ce qu'on voit ;
5. **les styles**.

`condition && <X />` affiche X seulement si la condition est vraie. `condition ? <A /> : <B />` affiche A ou B. `liste.map(…)` crée un composant par élément, avec une `key` unique.

## Fichiers de cette partie

- [mobile/src/ecrans/Presentation.js](#f-mobile-src-ecrans-presentation-js)
- [mobile/src/ecrans/Compte.js](#f-mobile-src-ecrans-compte-js)
- [mobile/src/ecrans/Accueil.js](#f-mobile-src-ecrans-accueil-js)
- [mobile/src/ecrans/Scan.js](#f-mobile-src-ecrans-scan-js)
- [mobile/src/ecrans/Resultat.js](#f-mobile-src-ecrans-resultat-js)
- [mobile/src/ecrans/Fiche.js](#f-mobile-src-ecrans-fiche-js)
- [mobile/src/ecrans/Historique.js](#f-mobile-src-ecrans-historique-js)
- [mobile/src/ecrans/Signalement.js](#f-mobile-src-ecrans-signalement-js)
- [mobile/src/ecrans/CarteFoyers.js](#f-mobile-src-ecrans-cartefoyers-js)
- [mobile/src/ecrans/Alertes.js](#f-mobile-src-ecrans-alertes-js)
- [mobile/src/ecrans/Zone.js](#f-mobile-src-ecrans-zone-js)
- [mobile/src/ecrans/Profil.js](#f-mobile-src-ecrans-profil-js)
- [mobile/src/ecrans/Comptes.js](#f-mobile-src-ecrans-comptes-js)
- [mobile/src/ecrans/Statistiques.js](#f-mobile-src-ecrans-statistiques-js)

<a id="f-mobile-src-ecrans-presentation-js"></a>

## `mobile/src/ecrans/Presentation.js`

**Rôle.** Les trois pages de la première ouverture.

```javascript
 1  import Ionicons from '@expo/vector-icons/Ionicons';
 2  import { useEffect, useState } from 'react';
 3  import { StyleSheet, View } from 'react-native';
 4  import Animated, {
 5    Easing, useAnimatedStyle, useSharedValue, withRepeat, withSpring,
 6    withTiming,
 7  } from 'react-native-reanimated';
 8  import { useSafeAreaInsets } from 'react-native-safe-area-context';
 9  import { useDispatch } from 'react-redux';
10
11  import { Bouton, Message, Texte } from '../composants/base';
12  import ChoixLangue from '../composants/ChoixLangue';
13  import Fond, { Halo } from '../composants/Fond';
14  import { Entree, VerreFlou } from '../composants/Verre';
15  import { useT } from '../i18n';
16  import { changerPreference } from '../store/preferences';
17  import { couleurs, espace, voile } from '../theme';
```

Imports.

```javascript
19  const ETAPES = [
20    { icone: 'scan', couleur: couleurs.violet, titre: 'introTitre1', texte: 'intro1' },
21    { icone: 'sparkles', couleur: couleurs.cyan, titre: 'introTitre2', texte: 'intro2' },
22    { icone: 'radio', couleur: couleurs.saine, titre: 'introTitre3', texte: 'intro3' },
23  ];
```

Les trois étapes : icône, couleur, titre et texte.

```javascript
25  /** Sphère de verre qui flotte, entourée de deux anneaux qui tournent. */
26  function Sphere({ icone, couleur }) {
27    const flotte = useSharedValue(0);
28    const tour = useSharedValue(0);
29    useEffect(() => {
30      flotte.set(withRepeat(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }), -1, true));
31      tour.set(withRepeat(withTiming(360, { duration: 18000, easing: Easing.linear }), -1));
32    }, [flotte, tour]);
```

Deux animations sans fin : flotter (aller-retour) et tourner (360 degrés).

```javascript
33    const monte = useAnimatedStyle(() => ({ transform: [{ translateY: flotte.value * -14 }] }));
34    const tourne = useAnimatedStyle(() => ({ transform: [{ rotate: `${tour.value}deg` }] }));
35    const inverse = useAnimatedStyle(() => ({ transform: [{ rotate: `${-tour.value * 1.6}deg` }] }));
```

Applique les mouvements ; le petit anneau tourne en sens inverse.

```javascript
36    return (
37      <View style={styles.scene}>
38        <Halo couleur={couleur} taille={380} opacite={0.55} style={styles.halo} />
39        <Animated.View style={[styles.anneau, styles.grand, tourne]}>
40          <View style={[styles.astre, { backgroundColor: couleur, boxShadow: `0 0 16px ${couleur}` }]} />
41        </Animated.View>
42        <Animated.View style={[styles.anneau, styles.petit, inverse]}>
43          <View style={[styles.astre, styles.astreBlanc]} />
44        </Animated.View>
45        <Animated.View style={monte}>
46          <VerreFlou style={[styles.sphere, { boxShadow: `0 24px 70px ${voile(couleur, 0.5)}` }]}>
47            <Entree key={icone}><Ionicons name={icone} size={62} color={couleurs.texte} /></Entree>
48          </VerreFlou>
49        </Animated.View>
50      </View>
51    );
52  }
```

Dessine halo, anneaux et sphère.

```javascript
54  function Point({ actif }) {
55    const largeur = useAnimatedStyle(() => ({
56      width: withSpring(actif ? 30 : 8, { damping: 18, stiffness: 240 }),
57    }));
58    return <Animated.View style={[styles.point, actif && styles.pointActif, largeur]} />;
59  }
```

Point de progression qui s'allonge quand il est actif.

```javascript
61  export default function Presentation() {
62    const t = useT();
63    const dispatch = useDispatch();
64    const { top, bottom } = useSafeAreaInsets();
65    const [etape, setEtape] = useState(0);
66    const { icone, couleur, titre, texte } = ETAPES[etape];
67    const derniere = etape === ETAPES.length - 1;
```

Numéro de l'étape affichée, et s'il s'agit de la dernière.

```javascript
68    return (
69      <View style={[styles.plein, { paddingTop: top + espace.m, paddingBottom: bottom + espace.l }]}>
70        <Fond teinte={couleur} />
71        <View style={styles.colonne}>
72          <View style={styles.haut}>
73            <Texte type="sousTitre" poids={700} style={styles.souple}>AgriVision</Texte>
74            <ChoixLangue />
75          </View>
76          <Sphere icone={icone} couleur={couleur} />
77          <Entree key={titre} style={styles.textes}>
78            <Texte type="geant">{t(titre)}</Texte>
79            <Texte style={styles.explication}>{t(texte)}</Texte>
80            {derniere && <Message ton="doute">{t('avertissement')}</Message>}
81          </Entree>
```

Titre, langue, sphère et texte. L'avertissement est sur la dernière page.

```javascript
82          <View style={styles.points}>{ETAPES.map((e, i) => <Point key={e.titre} actif={i === etape} />)}</View>
83          <Bouton titre={t(derniere ? 'commencer' : 'continuer')} onPress={() => (derniere
84            ? dispatch(changerPreference({ cle: 'presentationVue', valeur: true }))
85            : setEtape(etape + 1))} />
86        </View>
87      </View>
88    );
89  }
```

Bouton : page suivante, ou enregistre `presentationVue`. La navigation passe alors seule à la connexion.

```javascript
 91  const styles = StyleSheet.create({
 92    plein: { flex: 1, paddingHorizontal: espace.l },
 93    colonne: { flex: 1, width: '100%', maxWidth: 520, alignSelf: 'center', gap: espace.l },
 94    haut: { flexDirection: 'row', alignItems: 'center', gap: espace.m },
 95    souple: { flex: 1 },
 96    scene: { flex: 1, minHeight: 240, alignItems: 'center', justifyContent: 'center' },
 97    halo: { position: 'absolute' },
 98    sphere: { width: 150, height: 150, borderRadius: 75, alignItems: 'center', justifyContent: 'center' },
 99    anneau: { position: 'absolute', borderWidth: 1, borderColor: couleurs.bordure, alignItems: 'center' },
100    grand: { width: 286, height: 286, borderRadius: 143 },
101    petit: { width: 218, height: 218, borderRadius: 109 },
102    astre: { width: 12, height: 12, borderRadius: 6, marginTop: -6 },
103    astreBlanc: { width: 8, height: 8, marginTop: -4, backgroundColor: couleurs.texte },
104    textes: { gap: espace.s },
105    explication: { color: couleurs.texteDoux, fontSize: 17, lineHeight: 26 },
106    points: { flexDirection: 'row', gap: 6 },
107    point: { height: 8, borderRadius: 4, backgroundColor: couleurs.reflet },
108    pointActif: { backgroundColor: couleurs.texte },
109  });
```

Styles.

<a id="f-mobile-src-ecrans-compte-js"></a>

## `mobile/src/ecrans/Compte.js`

**Rôle.** Deux écrans, connexion et inscription, avec un seul formulaire.

```javascript
 1  // Connexion et inscription : deux écrans qui partagent le même formulaire.
 2  import Ionicons from '@expo/vector-icons/Ionicons';
 3  import { useState } from 'react';
 4  import { StyleSheet } from 'react-native';
 5  import { useDispatch, useSelector } from 'react-redux';
 6
 7  import { Bouton, Champ, Ecran, Erreur, Message, Texte } from '../composants/base';
 8  import ChoixLangue from '../composants/ChoixLangue';
 9  import Logo from '../composants/Logo';
10  import ReglageServeur from '../composants/ReglageServeur';
11  import { Entree, Tactile, Verre } from '../composants/Verre';
12  import { useT } from '../i18n';
13  import { vibrer } from '../services/vibration';
14  import { connecter, inscrire } from '../store/session';
15  import { couleurs, espace } from '../theme';
```

Imports.

```javascript
17  /** Vérifie la saisie avant tout envoi. Renvoie { champ: cleDuMessage }. */
18  export function verifier({ nom, email, mot_de_passe: motDePasse }, inscription) {
19    const problemes = {};
20    if (inscription && !nom.trim()) problemes.nom = 'champObligatoire';
21    if (!/^\S+@\S+\.\S+$/.test(email.trim())) problemes.email = 'emailInvalide';
22    if (!motDePasse) problemes.mot_de_passe = 'champObligatoire';
23    else if (inscription && motDePasse.length < 8) problemes.mot_de_passe = 'motDePasseCourt';
24    return problemes;
25  }
```

Vérifie la saisie sans appeler le serveur. L'expression régulière exige « texte @ texte . texte ».

```javascript
27  function Formulaire({ inscription, navigation }) {
28    const t = useT();
29    const dispatch = useDispatch();
30    const expiree = useSelector((e) => e.session.expiree);
31    const [valeurs, setValeurs] = useState({ nom: '', email: '', mot_de_passe: '' });
32    const [problemes, setProblemes] = useState({});
33    const [erreur, setErreur] = useState(null);
34    const [charge, setCharge] = useState(false);
```

État : valeurs tapées, problèmes, erreur, chargement.

```javascript
36    const champ = (nom) => ({
37      testID: nom,
38      value: valeurs[nom],
39      onChangeText: (texte) => setValeurs({ ...valeurs, [nom]: texte }),
40      // Un message du serveur est affiché tel quel ; un message local est traduit.
41      erreur: problemes[nom] && t(problemes[nom]),
42    });
```

Fabrique les réglages d'un champ. Ce champ est **contrôlé** : sa valeur vient de l'état et chaque lettre tapée met l'état à jour.

```javascript
44    async function envoyer() {
45      const trouves = verifier(valeurs, inscription);
46      setProblemes(trouves);
47      setErreur(null);
48      if (Object.keys(trouves).length) {
49        vibrer.attention();
50        return;
51      }
```

Un problème : vibration et arrêt.

```javascript
52      setCharge(true);
53      const envoi = { ...valeurs, email: valeurs.email.trim() };
54      const resultat = await dispatch((inscription ? inscrire : connecter)(envoi));
55      setCharge(false);
```

Envoie la connexion ou l'inscription.

```javascript
56      if (resultat.error) {
57        vibrer.attention();
58        setErreur(resultat.payload);
59        const champs = resultat.payload.champs ?? {};
60        setProblemes(Object.fromEntries(
61          Object.entries(champs).map(([nom, messages]) => [nom, [messages].flat().join(' ')])));
62      }
```

Range les erreurs du serveur sous les bons champs.

```javascript
63      // En cas de succès, la navigation affiche seule l'accueil.
64    }
```

Rien à faire en cas de succès : la navigation suit l'état.

```javascript
66    return (
67      <Ecran onglet={!inscription}>
68        {!inscription && (
69          <Entree style={styles.haut}><Logo /><ChoixLangue /></Entree>
70        )}
71        <Entree rang={1}>
72          <Texte type="geant">{t(inscription ? 'inscription' : 'connexion')}</Texte>
73          <Texte style={styles.aide}>{t(inscription ? 'inscriptionAide' : 'connexionAide')}</Texte>
74        </Entree>
```

Logo, langue, titre et aide.

```javascript
75        {expiree && !inscription && <Message ton="doute">{t('sessionExpiree')}</Message>}
```

Prévient si la session a expiré.

```javascript
76        <Entree rang={2}>
77          <Verre style={styles.formulaire}>
78            {inscription && (
79              <Champ libelle={t('nom')} icone="person-outline" autoComplete="name" maxLength={100}
80                {...champ('nom')} />
81            )}
82            <Champ libelle={t('email')} icone="mail-outline" keyboardType="email-address"
83              autoCapitalize="none" autoCorrect={false} autoComplete="email" {...champ('email')} />
84            <Champ libelle={t('motDePasse')} icone="lock-closed-outline" secret autoCapitalize="none"
85              autoComplete={inscription ? 'new-password' : 'current-password'}
86              aide={inscription && t('motDePasseAide')} onSubmitEditing={envoyer}
87              {...champ('mot_de_passe')} />
88            <Erreur erreur={erreur} />
89            <Bouton titre={t(inscription ? 'creerCompte' : 'seConnecter')} charge={charge}
90              onPress={envoyer} />
91          </Verre>
92        </Entree>
```

Champs, erreur et bouton. `{...champ('email')}` recopie tous les réglages préparés plus haut.

```javascript
 93        <Entree rang={3}>
 94          <Tactile style={styles.autre} onPress={() => (inscription
 95            ? navigation.goBack() : navigation.navigate('Inscription'))}>
 96            <Texte type="petit">{t(inscription ? 'dejaCompte' : 'pasDeCompte')}</Texte>
 97            <Texte type="petit" poids={600} style={styles.lien}>
 98              {t(inscription ? 'seConnecter' : 'inscription')}
 99            </Texte>
100            <Ionicons name="arrow-forward" size={16} color={couleurs.violetClair} />
101          </Tactile>
102        </Entree>
103        <ReglageServeur />
104      </Ecran>
105    );
106  }
```

Lien vers l'autre écran et réglage du serveur.

```javascript
108  const styles = StyleSheet.create({
109    haut: {
110      flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
111      marginTop: espace.m, marginBottom: espace.m,
112    },
113    aide: { color: couleurs.texteDoux },
114    formulaire: { gap: espace.m, padding: espace.l - 4 },
115    autre: {
116      flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, minHeight: 48,
117    },
118    lien: { color: couleurs.violetClair },
119  });
```

Styles.

```javascript
121  export const Connexion = (props) => <Formulaire {...props} />;
122  export const Inscription = (props) => <Formulaire inscription {...props} />;
```

Les deux écrans : le même formulaire, avec ou sans `inscription`.

<a id="f-mobile-src-ecrans-accueil-js"></a>

## `mobile/src/ecrans/Accueil.js`

**Rôle.** Le tableau de bord.

```javascript
 1  import Ionicons from '@expo/vector-icons/Ionicons';
 2  import { useCallback, useEffect } from 'react';
 3  import { RefreshControl, StyleSheet, View } from 'react-native';
 4  import { LinearGradient } from 'expo-linear-gradient';
 5  import { useFocusEffect } from '@react-navigation/native';
 6  import { useDispatch, useSelector } from 'react-redux';
 7
 8  import { BoutonIcone, Ecran, Erreur, Texte, TitrePartie, Vide } from '../composants/base';
 9  import { Halo } from '../composants/Fond';
10  import LigneAlerte from '../composants/LigneAlerte';
11  import LigneDiagnostic from '../composants/LigneDiagnostic';
12  import { Entree, Tactile, Verre } from '../composants/Verre';
13  import { useLangue, useT } from '../i18n';
14  import { chargerAlertes, lireAlerte, nombreNonLues } from '../store/foyers';
15  import { preparerHorsLigne, synchroniser } from '../store/historique';
16  import { couleurs, degrades, espace, rayon, voile } from '../theme';
```

Imports.

```javascript
18  /** Grande tuile : l'action principale de l'application. */
19  function TuileScan({ onPress }) {
20    const t = useT();
21    return (
22      <Tactile onPress={onPress} accessibilityLabel={t('scannerPlante')} style={styles.scan}>
23        <LinearGradient colors={degrades.principal} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
24          style={StyleSheet.absoluteFill} />
25        <Halo couleur="#FFFFFF" taille={300} opacite={0.3} style={styles.scanHalo} />
26        <Ionicons name="leaf" size={150} color="rgba(255,255,255,0.13)" style={styles.scanFeuille} />
27        <View style={styles.scanIcone}><Ionicons name="scan" size={26} color="#FFFFFF" /></View>
28        <View>
29          <Texte type="titre" style={styles.scanTitre}>{t('scannerPlante')}</Texte>
30          <Texte style={styles.scanAide}>{t('scannerAide')}</Texte>
31        </View>
32      </Tactile>
33    );
34  }
```

Grande tuile « Scanner une plante ».

```javascript
36  /** Petite tuile de la grille : une icône, une valeur, un libellé. */
37  function Tuile({ icone, couleur, valeur, libelle, onPress, large }) {
38    return (
39      <Verre onPress={onPress} style={[styles.tuile, large && styles.tuileLarge]}>
40        <View style={[styles.tuileIcone, { backgroundColor: voile(couleur, 0.16) }]}>
41          <Ionicons name={icone} size={19} color={couleur} />
42        </View>
43        <View style={large && styles.souple}>
44          <Texte poids={700} numberOfLines={1} style={large ? styles.valeurTexte : styles.valeur}>{valeur}</Texte>
45          <Texte type="petit" numberOfLines={2}>{libelle}</Texte>
46        </View>
47      </Verre>
48    );
49  }
```

Petite tuile : icône, valeur et libellé.

```javascript
51  export default function Accueil({ navigation }) {
52    const t = useT();
53    const langue = useLangue();
54    const dispatch = useDispatch();
55    const utilisateur = useSelector((e) => e.session.utilisateur);
56    const { liste, chargement, erreur } = useSelector((e) => e.historique);
57    const { alertes } = useSelector((e) => e.foyers);
58    const nonLues = useSelector(nombreNonLues);
59    const agriculteur = utilisateur.role === 'agriculteur';
60    const zone = utilisateur.latitude != null;
```

Lit utilisateur, historique et alertes. Vérifie le rôle et la zone.

```javascript
62    const actualiser = useCallback(() => {
63      dispatch(synchroniser());
64      dispatch(chargerAlertes());
65    }, [dispatch]);
```

Actualiser : synchronise et charge les alertes.

```javascript
66    // À chaque retour sur l'accueil : envoi des photos en attente et nouvelles alertes.
67    useFocusEffect(actualiser);
68    useEffect(() => { dispatch(preparerHorsLigne()); }, [dispatch, langue]);
```

Le fait à chaque retour sur l'écran, et prépare les fiches hors ligne.

```javascript
70    return (
71      <Ecran onglet rafraichissement={
72        <RefreshControl refreshing={chargement} onRefresh={actualiser} tintColor={couleurs.violetClair}
73          colors={[couleurs.violet]} progressBackgroundColor={couleurs.fondHaut} />
74      }>
```

Permet de tirer vers le bas pour actualiser.

```javascript
75        <Entree style={styles.haut}>
76          <View style={styles.souple}>
77            <Texte type="petit" poids={500}>{t(`role_${utilisateur.role}`)}</Texte>
78            <Texte type="titre" numberOfLines={1}>{t('bonjour', { nom: utilisateur.nom.split(' ')[0] })}</Texte>
79          </View>
80          {agriculteur && (
81            <View>
82              <BoutonIcone icone="notifications-outline" libelle={t('alertes')}
83                onPress={() => navigation.navigate('Alertes')} />
84              {nonLues > 0 && <View style={styles.pointAlerte} />}
85            </View>
86          )}
87        </Entree>
```

Rôle, bonjour (premier mot du nom) et cloche.

```javascript
 89        <Entree rang={1}><TuileScan onPress={() => navigation.navigate('Scan')} /></Entree>
 90        <Entree rang={2} style={styles.grille}>
 91          <Tuile icone="pulse" couleur={couleurs.violetClair} valeur={liste.length}
 92            libelle={t('diagnostics')} onPress={() => navigation.navigate('Historique')} />
 93          {agriculteur ? (
 94            <Tuile icone="notifications" couleur={couleurs.malade} valeur={alertes.length}
 95              libelle={nonLues ? `${t('alertes')} · ${nonLues} ${t('nouvelles')}` : t('alertes')}
 96              onPress={() => navigation.navigate('Alertes')} />
 97          ) : (
 98            <Tuile icone="map" couleur={couleurs.cyan} valeur={t('carte')} libelle={t('explorerCarte')}
 99              onPress={() => navigation.navigate('Carte')} />
100          )}
101        </Entree>
```

Tuiles. La deuxième dépend du rôle.

```javascript
102        {agriculteur && (
103          <Entree rang={3}>
104            <Tuile large icone={zone ? 'shield-checkmark' : 'location'} couleur={zone ? couleurs.saine : couleurs.doute}
105              valeur={t(zone ? 'zoneActive' : 'choisirZone')} libelle={t(zone ? 'rayonZone' : 'activerZone')}
106              onPress={() => navigation.navigate('Zone')} />
107          </Entree>
108        )}
```

Zone d'alerte, pour les agriculteurs.

```javascript
109        <Erreur erreur={erreur} onReessayer={actualiser} />
110
111        {agriculteur && alertes.length > 0 && (
112          <Entree rang={4} style={styles.groupe}>
113            <TitrePartie titre={t('alertesRecentes')} lien={alertes.length > 2 && t('toutVoir')}
114              onLien={() => navigation.navigate('Alertes')} />
115            {alertes.slice(0, 2).map((a) => (
116              <LigneAlerte key={a.id} alerte={a} onPress={() => {
117                if (!a.lue) dispatch(lireAlerte(a.id));
118                navigation.navigate('Alertes');
119              }} />
120            ))}
121          </Entree>
122        )}
```

Erreur éventuelle, puis deux alertes au maximum. Toucher une alerte la marque comme lue.

```javascript
124        <Entree rang={5} style={styles.groupe}>
125          <TitrePartie titre={t('derniersDiagnostics')} lien={liste.length > 3 && t('toutVoir')}
126            onLien={() => navigation.navigate('Historique')} />
127          {liste.length === 0 && (
128            <Vide icone="leaf-outline" titre={t('aucunDiagnostic')} aide={t('aucunDiagnosticAide')} />
129          )}
130          {liste.slice(0, 3).map((d) => (
131            <LigneDiagnostic key={d.id} diagnostic={d}
132              onPress={() => navigation.navigate('Resultat', { id: d.id })} />
133          ))}
134        </Entree>
135      </Ecran>
136    );
137  }
```

Trois derniers diagnostics, ou un message si la liste est vide.

```javascript
139  const styles = StyleSheet.create({
140    haut: { flexDirection: 'row', alignItems: 'center', gap: espace.m },
141    souple: { flex: 1 },
142    pointAlerte: {
143      position: 'absolute', top: 1, end: 1, width: 12, height: 12, borderRadius: 6,
144      backgroundColor: couleurs.malade, borderWidth: 2, borderColor: couleurs.fond,
145    },
146    scan: {
147      minHeight: 196, borderRadius: rayon.l, padding: espace.l - 4, justifyContent: 'space-between',
148      overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)',
149      boxShadow: `0 18px 44px ${voile(couleurs.violet, 0.36)}`,
150    },
151    scanHalo: { position: 'absolute', top: -140, end: -90 },
152    scanFeuille: { position: 'absolute', end: -22, bottom: -30, transform: [{ rotate: '-14deg' }] },
153    scanIcone: {
154      width: 52, height: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center',
155      backgroundColor: 'rgba(255,255,255,0.18)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.32)',
156    },
157    scanTitre: { fontSize: 27, lineHeight: 34, color: '#FFFFFF' },
158    scanAide: { color: 'rgba(255,255,255,0.88)' },
159    grille: { flexDirection: 'row', gap: espace.m },
160    tuile: { flex: 1, minHeight: 138, justifyContent: 'space-between' },
161    tuileLarge: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 0 },
162    tuileIcone: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
163    valeur: { fontSize: 28, lineHeight: 36 },
164    valeurTexte: { fontSize: 16, lineHeight: 23 },
165    groupe: { gap: 12 },
166  });
```

Styles.

<a id="f-mobile-src-ecrans-scan-js"></a>

## `mobile/src/ecrans/Scan.js`

**Rôle.** Prendre ou choisir une photo, puis lancer l'analyse.

```javascript
 1  import Ionicons from '@expo/vector-icons/Ionicons';
 2  import { CameraView, useCameraPermissions } from 'expo-camera';
 3  import * as ImagePicker from 'expo-image-picker';
 4  import { LinearGradient } from 'expo-linear-gradient';
 5  import { useEffect, useRef, useState } from 'react';
 6  import { ActivityIndicator, Image, Linking, StyleSheet, View } from 'react-native';
 7  import { useIsFocused } from '@react-navigation/native';
 8  import Animated, {
 9    Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming,
10  } from 'react-native-reanimated';
11  import { useSafeAreaInsets } from 'react-native-safe-area-context';
12  import { useDispatch } from 'react-redux';
13
14  import { Attente, Bouton, BoutonIcone, Ecran, Erreur, Texte } from '../composants/base';
15  import { Entree, Tactile, Verre } from '../composants/Verre';
16  import { useT } from '../i18n';
17  import { compresser } from '../services/photo';
18  import { diagnostiquer } from '../store/historique';
19  import { couleurs, espace, HAUTEUR_BARRE, rayon, voile } from '../theme';
```

Imports.

```javascript
21  /** Quatre coins lumineux, et un trait qui balaie l'image pendant l'analyse. */
22  function Viseur({ analyse }) {
23    const [hauteur, setHauteur] = useState(0);
24    const balayage = useSharedValue(0);
25    useEffect(() => {
26      if (!analyse) return;
27      balayage.set(0);
28      balayage.set(withRepeat(
29        withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.quad) }), -1, true));
30    }, [analyse, balayage]);
31    const trait = useAnimatedStyle(() => ({ transform: [{ translateY: balayage.value * (hauteur - 90) }] }));
```

Viseur : mesure sa hauteur et anime un trait pendant l'analyse.

```javascript
32    return (
33      <View pointerEvents="none" style={styles.viseur} onLayout={(e) => setHauteur(e.nativeEvent.layout.height)}>
34        <View style={[styles.coin, styles.hautDebut]} />
35        <View style={[styles.coin, styles.hautFin]} />
36        <View style={[styles.coin, styles.basDebut]} />
37        <View style={[styles.coin, styles.basFin]} />
38        {analyse && (
39          <Animated.View style={[styles.balayage, trait]}>
40            <LinearGradient colors={['transparent', voile(couleurs.cyan, 0.42)]} style={styles.souple} />
41            <View style={styles.trait} />
42          </Animated.View>
43        )}
44      </View>
45    );
46  }
```

Quatre coins et trait lumineux.

```javascript
48  function Declencheur({ onPress, charge, inactif, libelle }) {
49    return (
50      <Tactile onPress={onPress} disabled={charge || inactif} enfonce={0.88} accessibilityLabel={libelle}
51        style={[styles.declencheur, inactif && { opacity: 0.5 }]}>
52        <View style={styles.pastilleBlanche}>
53          {charge && <ActivityIndicator color={couleurs.violet} />}
54        </View>
55      </Tactile>
56    );
57  }
```

Gros bouton rond de la photo.

```javascript
59  export default function Scan({ navigation }) {
60    const t = useT();
61    const dispatch = useDispatch();
62    const visible = useIsFocused(); // la caméra s'éteint quand on change d'onglet
63    const { top, bottom } = useSafeAreaInsets();
64    const camera = useRef(null);
65    const [permission, demander] = useCameraPermissions();
66    const [prete, setPrete] = useState(false);
67    const [lampe, setLampe] = useState(false);
68    const [photo, setPhoto] = useState(null);
69    const [etat, setEtat] = useState('attente'); // attente, capture, analyse
70    const [erreur, setErreur] = useState(null);
```

État : autorisation, caméra prête, lampe, photo et étape.

```javascript
72    async function photographier() {
73      setEtat('capture');
74      setErreur(null);
75      try {
76        setPhoto(await camera.current.takePictureAsync({ quality: 0.9 }));
77      } catch {
78        setErreur({ code: 'photo' });
79      }
80      setLampe(false);
81      setEtat('attente');
82    }
```

Prend la photo. `await` attend le résultat sans bloquer l'application.

```javascript
84    async function choisir() {
85      setErreur(null);
86      // Le sélecteur d'Android donne accès à la seule photo choisie : aucune permission à demander.
87      const choix = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
88      if (!choix.canceled) setPhoto(choix.assets[0]);
89    }
```

Choisit dans la galerie, sauf annulation.

```javascript
 91    async function analyser() {
 92      setEtat('analyse');
 93      setErreur(null);
 94      let uri;
 95      try {
 96        uri = await compresser(photo.uri, photo.width);
 97      } catch {
 98        setErreur({ code: 'photo' });
 99        setEtat('attente');
100        return;
101      }
```

Réduit la photo. Échec : message, et on s'arrête.

```javascript
102      const resultat = await dispatch(diagnostiquer(uri));
103      setEtat('attente');
104      if (resultat.error) {
105        setErreur(resultat.payload);
106        return;
107      }
108      setPhoto(null);
109      navigation.navigate('Resultat', { id: resultat.payload.id });
110    }
```

Lance `diagnostiquer`, puis ouvre le résultat.

```javascript
112    if (photo) {
113      const analyse = etat === 'analyse';
114      return (
115        <Ecran onglet>
116          <Entree>
117            <Texte type="titre">{t(analyse ? 'analyseEnCours' : 'apercu')}</Texte>
118            <Texte type="petit">{t('apercuAide')}</Texte>
119          </Entree>
120          <Entree rang={1} style={styles.apercu}>
121            <Image source={{ uri: photo.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
122            <Viseur analyse={analyse} />
123          </Entree>
124          <Erreur erreur={erreur} />
125          <Bouton icone="sparkles" titre={t(analyse ? 'analyseEnCours' : 'analyser')}
126            charge={analyse} onPress={analyser} />
127          <Bouton variante="ligne" icone="refresh" titre={t('reprendre')} inactif={analyse}
128            onPress={() => { setPhoto(null); setErreur(null); }} />
129        </Ecran>
130      );
131    }
```

Avec une photo : aperçu, « Analyser » et « Reprendre ».

```javascript
132    if (!permission) return <Attente />;
133    if (!permission.granted) {
134      return (
135        <Ecran onglet>
136          <Texte type="titre">{t('scan')}</Texte>
137          <Entree>
138            <Verre style={styles.permission}>
139              <View style={styles.permissionIcone}>
140                <Ionicons name="camera" size={34} color={couleurs.violetClair} />
141              </View>
142              <Texte style={styles.centre}>{t('cameraNecessaire')}</Texte>
143            </Verre>
144          </Entree>
```

Autorisation pas encore connue : attente. Refusée : explication.

```javascript
145          {/* Après deux refus, Android ne pose plus la question : il faut passer par les réglages. */}
146          {permission.canAskAgain
147            ? <Bouton icone="camera" titre={t('autoriserCamera')} onPress={demander} />
148            : <Bouton icone="settings" titre={t('ouvrirReglages')} onPress={Linking.openSettings} />}
149          <Bouton variante="ligne" icone="images-outline" titre={t('galerie')} onPress={choisir} />
150        </Ecran>
151      );
152    }
```

Demande l'autorisation, ou ouvre les réglages si Android ne la propose plus.

```javascript
153    return (
154      <View style={styles.plein}>
155        {visible && (
156          <CameraView ref={camera} style={StyleSheet.absoluteFill} facing="back" enableTorch={lampe}
157            onCameraReady={() => setPrete(true)} />
158        )}
159        <LinearGradient pointerEvents="none" style={StyleSheet.absoluteFill} locations={[0, 0.2, 0.62, 1]}
160          colors={['rgba(7,7,15,0.8)', 'rgba(7,7,15,0)', 'rgba(7,7,15,0)', 'rgba(7,7,15,0.94)']} />
```

Caméra plein écran, seulement si l'onglet est visible, et dégradé pour lire les textes.

```javascript
161        <View style={[styles.interface, {
162          paddingTop: top + espace.m, paddingBottom: bottom + HAUTEUR_BARRE + espace.l + 8,
163        }]}>
164          <View style={styles.consigne}><Texte type="petit" poids={500} style={styles.consigneTexte}>{t('cadrer')}</Texte></View>
165          <View style={styles.zoneViseur}><Viseur /></View>
166          <Erreur erreur={erreur} />
167          <View style={styles.commandes}>
168            <BoutonIcone icone="images-outline" libelle={t('galerie')} onPress={choisir} style={styles.cote} />
169            <Declencheur libelle={t('prendrePhoto')} inactif={!prete} charge={etat === 'capture'}
170              onPress={photographier} />
171            <BoutonIcone icone={lampe ? 'flash' : 'flash-outline'} actif={lampe} style={styles.cote}
172              libelle={t(lampe ? 'eteindreFlash' : 'allumerFlash')} onPress={() => setLampe(!lampe)} />
173          </View>
174        </View>
175      </View>
176    );
177  }
```

Consigne, viseur, puis galerie, déclencheur et lampe.

```javascript
179  const COIN = { borderColor: '#FFFFFF' };
180  const styles = StyleSheet.create({
181    plein: { flex: 1, backgroundColor: '#000000' },
182    souple: { flex: 1 },
183    interface: { flex: 1, paddingHorizontal: espace.l, gap: espace.m },
184    consigne: {
185      alignSelf: 'center', paddingHorizontal: espace.m, paddingVertical: 9, borderRadius: rayon.rond,
186      backgroundColor: 'rgba(7,7,15,0.62)', borderWidth: 1, borderColor: couleurs.bordure,
187    },
188    consigneTexte: { textAlign: 'center', color: couleurs.texte },
189    zoneViseur: { flex: 1, justifyContent: 'center' },
190    viseur: { width: '86%', maxWidth: 340, aspectRatio: 1, alignSelf: 'center', margin: 'auto' },
191    coin: { position: 'absolute', width: 42, height: 42, ...COIN },
192    hautDebut: { top: 0, start: 0, borderTopWidth: 3, borderStartWidth: 3, borderTopStartRadius: 20 },
193    hautFin: { top: 0, end: 0, borderTopWidth: 3, borderEndWidth: 3, borderTopEndRadius: 20 },
194    basDebut: { bottom: 0, start: 0, borderBottomWidth: 3, borderStartWidth: 3, borderBottomStartRadius: 20 },
195    basFin: { bottom: 0, end: 0, borderBottomWidth: 3, borderEndWidth: 3, borderBottomEndRadius: 20 },
196    balayage: { position: 'absolute', start: 6, end: 6, top: 0, height: 90 },
197    trait: { height: 2, borderRadius: 1, backgroundColor: couleurs.cyan, boxShadow: `0 0 18px 2px ${couleurs.cyan}` },
198    commandes: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: espace.m },
199    cote: { width: 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(7,7,15,0.6)' },
200    declencheur: {
201      width: 84, height: 84, borderRadius: 42, borderWidth: 3, borderColor: '#FFFFFF', padding: 5,
202      boxShadow: `0 0 36px ${voile(couleurs.violet, 0.75)}`,
203    },
204    pastilleBlanche: { flex: 1, borderRadius: 40, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
205    apercu: {
206      width: '100%', aspectRatio: 1, borderRadius: rayon.l, overflow: 'hidden', borderWidth: 1,
207      borderColor: couleurs.bordure, backgroundColor: couleurs.verre,
208    },
209    permission: { alignItems: 'center', gap: espace.m, padding: espace.l },
210    permissionIcone: {
211      width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center',
212      backgroundColor: voile(couleurs.violet, 0.16),
213    },
214    centre: { textAlign: 'center' },
215  });
```

Styles.

<a id="f-mobile-src-ecrans-resultat-js"></a>

## `mobile/src/ecrans/Resultat.js`

**Rôle.** Affiche un diagnostic.

```javascript
 1  import Ionicons from '@expo/vector-icons/Ionicons';
 2  import { LinearGradient } from 'expo-linear-gradient';
 3  import { useEffect } from 'react';
 4  import { Image, StyleSheet, View } from 'react-native';
 5  import { useDispatch, useSelector } from 'react-redux';
 6
 7  import Anneau from '../composants/Anneau';
 8  import { Bouton, Ecran, Message, Pastille, Texte, Vide } from '../composants/base';
 9  import DiagnosticComplet from '../composants/DiagnosticComplet';
10  import { cleResultat } from '../composants/LigneDiagnostic';
11  import { Entree, Verre } from '../composants/Verre';
12  import { useT } from '../i18n';
13  import { vibrer } from '../services/vibration';
14  import { useNoms } from '../services/useNoms';
15  import { synchroniser } from '../store/historique';
16  import { couleurs, espace, rayon, styleResultat } from '../theme';
```

Imports.

```javascript
18  const AIDES = {
19    saine: 'saineAide', incertain: 'incertainAide', en_attente: 'attenteAide', refuse: 'refuseAide',
20  };
```

Phrase d'aide selon le résultat.

```javascript
22  export default function Resultat({ route, navigation }) {
23    const t = useT();
24    const dispatch = useDispatch();
25    const { nomMaladie, nomCulture } = useNoms();
26    const { liste, chargement } = useSelector((e) => e.historique);
27    const d = liste.find((x) => x.id === route.params.id);
28    const resultat = d?.resultat;
```

Retrouve le diagnostic grâce à l'identifiant reçu.

```javascript
29    useEffect(() => {
30      if (resultat === 'saine') vibrer.succes();
31      else if (resultat) vibrer.attention();
32    }, [resultat]);
33    if (!d) return <Ecran><Vide icone="alert-circle-outline" titre={t('introuvable')} /></Ecran>;
```

Vibre selon le résultat. Introuvable : message.

```javascript
35    // Sans réseau, on montre l'avis provisoire calculé par le téléphone.
36    const vu = d.avis && d.resultat === 'en_attente' ? { ...d, ...d.avis } : d;
37    const modele = styleResultat[vu.resultat] ?? styleResultat.incertain;
```

Sans réseau, montre l'avis du téléphone.

```javascript
38    // Plante inconnue de notre modèle : l'IA en ligne prend le relais, sa réponse remplace la carte.
39    const relais = d.resultat === 'incertain' && d.complet_disponible;
40    const aReprendre = (d.resultat === 'incertain' && !relais) || d.resultat === 'refuse';
```

Décide si Gemini prend le relais et si on conseille une autre photo.

```javascript
41    return (
42      <Ecran teinte={modele.couleur}>
43        <Entree>
44          <View style={styles.cadre}>
45            {d.image ? <Image source={{ uri: d.image }} style={StyleSheet.absoluteFill} />
46              : <Ionicons name="leaf" size={90} color={couleurs.bordure} />}
47            <LinearGradient pointerEvents="none" colors={['transparent', 'rgba(7,7,15,0.9)']}
48              locations={[0.45, 1]} style={StyleSheet.absoluteFill} />
49            {!(relais && d.complet) && (
50              <View style={styles.pastille}><Pastille texte={t(cleResultat(vu.resultat))} modele={modele} /></View>
51            )}
52          </View>
53        </Entree>
```

Photo et statut.

```javascript
54        {d.simulation && <Message ton="doute">{t('simulation')}</Message>}
55        {vu !== d && <Message ton="doute">{t('avisProvisoire')}</Message>}
```

Avertit si le résultat est simulé ou provisoire.

```javascript
56        {!relais && (
57          <Entree rang={1}>
58            <Verre teinte={modele.couleur} style={styles.verdict}>
59              <View style={styles.verdictTexte}>
60                <Texte type="titre" style={styles.nom}>
61                  {nomMaladie(vu.maladie) ?? nomCulture(vu.culture) ?? t(cleResultat(vu.resultat))}
62                </Texte>
63                {vu.maladie && <Texte type="petit">{nomCulture(vu.culture)}</Texte>}
64                {AIDES[vu.resultat] && <Texte type="petit">{t(AIDES[vu.resultat])}</Texte>}
65              </View>
66              {vu.confiance != null && vu.resultat !== 'incertain' && (
67                <View accessible accessibilityLabel={t('confiance', { valeur: Math.round(vu.confiance * 100) })}>
68                  <Anneau valeur={vu.confiance} legende={t('confianceCourt')} couleur={modele.couleur} />
69                </View>
70              )}
71            </Verre>
72          </Entree>
73        )}
```

Verdict : nom, culture, aide et anneau de confiance.

```javascript
75        {d.complet_disponible && ['malade', 'saine', 'incertain'].includes(d.resultat) && (
76          <DiagnosticComplet key={d.id} diagnostic={d} />
77        )}
```

Diagnostic complet, si le serveur le propose.

```javascript
79        <Entree rang={2} style={styles.actions}>
80          {d.resultat === 'en_attente' && (
81            <Bouton icone="cloud-upload" titre={t('envoyerMaintenant')} charge={chargement}
82              onPress={() => dispatch(synchroniser())} />
83          )}
84          {vu.maladie && (
85            <Bouton icone="reader" titre={t('voirFiche')} variante={vu === d ? 'plein' : 'ligne'}
86              onPress={() => navigation.navigate('Fiche', { id: vu.maladie.id })} />
87          )}
88          {d.resultat === 'malade' && (
89            <Bouton variante="ligne" icone="megaphone-outline" titre={t('signalerFoyer')}
90              onPress={() => navigation.navigate('Signalement', { id: d.id })} />
91          )}
92          {d.resultat !== 'en_attente' && (
93            <Bouton variante={aReprendre ? 'plein' : 'ligne'} icone="scan" titre={t('autrePhoto')}
94              onPress={() => navigation.navigate('Onglets', { screen: 'Scan' })} />
95          )}
```

Actions selon la situation : envoyer, voir la fiche, signaler, refaire une photo.

```javascript
 96        </Entree>
 97        <Texte type="petit" style={styles.note}>{t('avertissement')}</Texte>
 98      </Ecran>
 99    );
100  }
```

Avertissement permanent.

```javascript
102  const styles = StyleSheet.create({
103    cadre: {
104      width: '100%', aspectRatio: 1.15, borderRadius: rayon.l, overflow: 'hidden', borderWidth: 1,
105      borderColor: couleurs.bordure, backgroundColor: couleurs.verre, alignItems: 'center',
106      justifyContent: 'center',
107    },
108    pastille: { position: 'absolute', bottom: espace.m, start: espace.m },
109    verdict: { flexDirection: 'row', alignItems: 'center', gap: espace.m, padding: espace.l - 4 },
110    verdictTexte: { flex: 1, gap: espace.xs },
111    nom: { fontSize: 24, lineHeight: 31 },
112    actions: { gap: 12 },
113    note: { textAlign: 'center', fontSize: 13 },
114  });
```

Styles.

<a id="f-mobile-src-ecrans-fiche-js"></a>

## `mobile/src/ecrans/Fiche.js`

**Rôle.** Une maladie : symptômes, causes et conseils. L'administrateur peut la modifier.

```javascript
 1  import Ionicons from '@expo/vector-icons/Ionicons';
 2  import { useCallback, useEffect, useState } from 'react';
 3  import { StyleSheet, View } from 'react-native';
 4  import { useSelector } from 'react-redux';
 5
 6  import { lireErreur } from '../api/client';
 7  import { lireFiche, modifierFiche } from '../api/routes';
 8  import { Bouton, Champ, Ecran, Erreur, Message, Squelette, Texte } from '../composants/base';
 9  import { Entree, Verre } from '../composants/Verre';
10  import { useLangue, useT } from '../i18n';
11  import { useNoms } from '../services/useNoms';
12  import { ecrireReglage, lireReglage } from '../stockage/baseLocale';
13  import { cleFiche } from '../store/historique';
14  import { couleurs, espace, voile } from '../theme';
```

Imports.

```javascript
16  const PARTIES = ['symptomes', 'causes', 'traitements'];
17  const STYLES = {
18    symptomes: ['eye', couleurs.malade], causes: ['bug', couleurs.doute], traitements: ['medkit', couleurs.saine],
19  };
```

Trois parties, avec icône et couleur.

```javascript
21  export default function Fiche({ route }) {
22    const t = useT();
23    const langue = useLangue();
24    const { nomCulture } = useNoms();
25    const { id } = route.params;
26    const administrateur = useSelector((e) => e.session.utilisateur.role === 'administrateur');
27    const [fiche, setFiche] = useState(null);
28    const [horsLigne, setHorsLigne] = useState(false);
29    const [erreur, setErreur] = useState(null);
30    const [textes, setTextes] = useState(null); // non nul pendant une modification
31    const [charge, setCharge] = useState(false);
```

État : fiche, hors ligne, erreur, textes en cours de modification.

```javascript
33    const charger = useCallback(async () => {
34      setErreur(null);
35      const cle = cleFiche(id, langue);
36      try {
37        const recue = await lireFiche(id, langue);
38        setFiche(recue);
39        setHorsLigne(false);
40        await ecrireReglage(cle, recue);
```

Télécharge la fiche et en garde une copie.

```javascript
41      } catch (e) {
42        // Sans réseau, on affiche la dernière version enregistrée si elle existe.
43        const enregistree = await lireReglage(cle);
44        if (enregistree) {
45          setFiche(enregistree);
46          setHorsLigne(true);
47        } else {
48          setErreur(lireErreur(e));
49        }
50      }
51    }, [id, langue]);
52    useEffect(() => { charger(); }, [charger]);
```

Sans réseau, lit la copie. Aucune copie : erreur.

```javascript
54    async function enregistrer() {
55      setCharge(true);
56      setErreur(null);
57      try {
58        const champs = Object.fromEntries(PARTIES.map((p) => [
59          p, textes[p].split('\n').map((l) => l.trim()).filter(Boolean),
60        ]));
61        setFiche(await modifierFiche(id, langue, champs));
62        setTextes(null);
63      } catch (e) {
64        setErreur(lireErreur(e));
65      }
66      setCharge(false);
67    }
```

Enregistre : chaque ligne du texte devient une phrase de la liste.

```javascript
69    if (!fiche) {
70      return <Ecran>{erreur ? <Erreur erreur={erreur} onReessayer={charger} /> : <Squelette />}</Ecran>;
71    }
```

Chargement ou erreur.

```javascript
72    return (
73      <Ecran>
74        <View>
75          <Texte type="petit" poids={600} style={styles.culture}>{nomCulture(fiche.culture)}</Texte>
76          <Texte type="titre">{fiche.nom}</Texte>
77        </View>
78        {horsLigne && <Message>{t('horsLigne')}</Message>}
```

Culture, nom et mention hors ligne.

```javascript
79        {PARTIES.map((partie, rang) => (textes ? (
80          <Champ key={partie} libelle={t(partie)} aide={t('uneParLigne')} multiline
81            value={textes[partie]} onChangeText={(x) => setTextes({ ...textes, [partie]: x })} />
82        ) : (
```

En modification : un champ par partie.

```javascript
83          <Entree key={partie} rang={rang + 1}>
84            <Verre style={styles.partie}>
85              <View style={styles.titre}>
86                <View style={[styles.icone, { backgroundColor: voile(STYLES[partie][1], 0.16) }]}>
87                  <Ionicons name={STYLES[partie][0]} size={19} color={STYLES[partie][1]} />
88                </View>
89                <Texte type="sousTitre">{t(partie)}</Texte>
90              </View>
91              {fiche[partie].map((ligne) => (
92                <View key={ligne} style={styles.ligne}>
93                  <View style={[styles.puce, { backgroundColor: STYLES[partie][1] }]} />
94                  <Texte style={styles.souple}>{ligne}</Texte>
95                </View>
96              ))}
97            </Verre>
98          </Entree>
99        )))}
```

En lecture : une carte par partie.

```javascript
100        <Erreur erreur={erreur} />
101        {administrateur && !horsLigne && (textes ? (
102          <>
103            <Bouton titre={t('enregistrer')} charge={charge} onPress={enregistrer} />
104            <Bouton variante="ligne" titre={t('annuler')} onPress={() => setTextes(null)} />
105          </>
106        ) : (
107          <Bouton variante="ligne" icone="create" titre={t('modifier')} onPress={() => setTextes(
108            Object.fromEntries(PARTIES.map((p) => [p, fiche[p].join('\n')])))} />
109        ))}
110        <Texte type="petit">{t('avertissement')}</Texte>
111      </Ecran>
112    );
113  }
```

Boutons de l'administrateur et avertissement.

```javascript
115  const styles = StyleSheet.create({
116    culture: { color: couleurs.violetClair },
117    partie: { gap: 12, padding: espace.l - 4 },
118    titre: { flexDirection: 'row', alignItems: 'center', gap: 12 },
119    icone: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
120    ligne: { flexDirection: 'row', gap: 12 },
121    puce: { width: 6, height: 6, borderRadius: 3, marginTop: 9 },
122    souple: { flex: 1 },
123  });
```

Styles.

<a id="f-mobile-src-ecrans-historique-js"></a>

## `mobile/src/ecrans/Historique.js`

**Rôle.** Tous les diagnostics, avec recherche et filtre.

```javascript
 1  import { useMemo, useState } from 'react';
 2  import { StyleSheet, View } from 'react-native';
 3  import { useDispatch, useSelector } from 'react-redux';
 4
 5  import { Champ, Choix, Message, Texte, Vide } from '../composants/base';
 6  import LigneDiagnostic from '../composants/LigneDiagnostic';
 7  import Liste from '../composants/Liste';
 8  import { useT } from '../i18n';
 9  import { useNoms } from '../services/useNoms';
10  import { synchroniser } from '../store/historique';
11  import { espace } from '../theme';
```

Imports.

```javascript
13  const sansAccent = (texte) => texte.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
```

Enlève les accents : « blé » et « ble » deviennent identiques.

```javascript
15  const texteParDefaut = (d) => `${d.maladie?.nom ?? ''} ${d.culture ?? ''}`;
16
17  /** Filtre par résultat et par texte. nommer(d) donne le texte affiché, dans lequel on cherche. */
18  export function filtrer(liste, resultat, recherche, nommer = texteParDefaut) {
19    const mots = sansAccent(recherche.trim());
20    return liste.filter((d) =>
21      (!resultat || d.resultat === resultat)
22      && (!mots || sansAccent(nommer(d)).includes(mots)));
23  }
```

Garde les lignes qui respectent le filtre **et** la recherche.

```javascript
25  export default function Historique({ navigation }) {
26    const t = useT();
27    const dispatch = useDispatch();
28    const { liste, chargement, erreur } = useSelector((e) => e.historique);
29    const [resultat, setResultat] = useState(null);
30    const [recherche, setRecherche] = useState('');
31    const { nomMaladie, nomCulture } = useNoms();
```

État et noms traduits.

```javascript
32    const visibles = useMemo(
33      () => filtrer(liste, resultat, recherche, (d) => `${nomMaladie(d.maladie) ?? ''} ${nomCulture(d.culture) ?? ''} ${d.complet?.plante ?? ''} ${d.complet?.probleme ?? ''}`),
34      [liste, resultat, recherche, nomMaladie, nomCulture]);
35    const actualiser = () => dispatch(synchroniser());
```

`useMemo` ne refait le calcul que si une valeur a changé.

```javascript
37    return (
38      <Liste onglet chargement={chargement} onActualiser={actualiser}
39        data={visibles} keyExtractor={(d) => d.id}
40        ListHeaderComponent={
41          <View style={styles.entete}>
42            <Texte type="titre">{t('historique')}</Texte>
43            {erreur && <Message ton="doute">{t('historiqueLocal')}</Message>}
44            <Champ libelle={t('rechercher')} icone="search" value={recherche} onChangeText={setRecherche} />
45            <Choix valeur={resultat} onChange={setResultat} options={[
46              { valeur: null, titre: t('tous') },
47              { valeur: 'malade', titre: t('filtreMalade') },
48              { valeur: 'saine', titre: t('filtreSaine') },
49              { valeur: 'incertain', titre: t('filtreIncertain') },
50            ]} />
51          </View>
52        }
```

En-tête : titre, message hors ligne, recherche et filtres.

```javascript
53        ListEmptyComponent={
54          <Vide icone="leaf-outline" titre={t(liste.length ? 'aucunResultat' : 'aucunDiagnostic')} />
55        }
56        renderItem={({ item }) => (
57          <LigneDiagnostic diagnostic={item}
58            onPress={() => navigation.navigate('Resultat', { id: item.id })} />
59        )} />
60    );
61  }
```

Message si vide, sinon une ligne par diagnostic.

```javascript
63  const styles = StyleSheet.create({
64    entete: { gap: espace.m, marginBottom: espace.xs },
65  });
```

Styles.

<a id="f-mobile-src-ecrans-signalement-js"></a>

## `mobile/src/ecrans/Signalement.js`

**Rôle.** Signaler un foyer sur la carte.

```javascript
 1  import Ionicons from '@expo/vector-icons/Ionicons';
 2  import { useCallback, useEffect, useState } from 'react';
 3  import { StyleSheet, View } from 'react-native';
 4  import { useDispatch, useSelector } from 'react-redux';
 5
 6  import { Bouton, BoutonIcone, Champ, Ecran, Erreur, Texte, Vide } from '../composants/base';
 7  import Carte from '../composants/Carte';
 8  import { Entree, Verre } from '../composants/Verre';
 9  import { CASABLANCA } from '../config';
10  import { useT } from '../i18n';
11  import { maPosition } from '../services/position';
12  import { signaler } from '../store/historique';
13  import { vibrer } from '../services/vibration';
14  import { useNoms } from '../services/useNoms';
15  import { couleurs, espace, rayon, voile } from '../theme';
```

Imports.

```javascript
17  export default function Signalement({ route, navigation }) {
18    const t = useT();
19    const dispatch = useDispatch();
20    const { nomMaladie } = useNoms();
21    const diagnostic = useSelector((e) => e.historique.liste.find((d) => d.id === route.params.id));
22    const { latitude, longitude } = useSelector((e) => e.session.utilisateur);
23    const [centre, setCentre] = useState(latitude != null ? { latitude, longitude } : CASABLANCA);
24    const [position, setPosition] = useState(null);
25    const [commentaire, setCommentaire] = useState('');
26    const [charge, setCharge] = useState(false);
27    const [erreur, setErreur] = useState(null);
28    const [fini, setFini] = useState(null);
```

État : centre de la carte, position choisie, commentaire et fin.

```javascript
30    const localiser = useCallback(async () => {
31      setErreur(null);
32      try {
33        const trouvee = await maPosition();
34        setPosition(trouvee);
35        setCentre(trouvee);
36      } catch (e) {
37        setErreur(e); // l'utilisateur peut encore toucher la carte
38      }
39    }, []);
40    useEffect(() => { localiser(); }, [localiser]);
```

Cherche la position dès l'ouverture.

```javascript
42    async function envoyer() {
43      setCharge(true);
44      setErreur(null);
45      const resultat = await dispatch(signaler({
46        diagnostic_id: diagnostic.id, ...position, commentaire: commentaire.trim(),
47      }));
48      setCharge(false);
49      if (resultat.error) setErreur(resultat.payload);
50      else {
51        vibrer.succes();
52        setFini(resultat.payload.enAttente ? 'signalementAttente' : 'signalementEnvoye');
53      }
54    }
```

Envoie. Le message final dépend du réseau.

```javascript
56    if (!diagnostic) return <Ecran><Vide icone="alert-circle-outline" titre={t('introuvable')} /></Ecran>;
57    if (fini) {
58      return (
59        <Ecran>
60          <Entree style={styles.fini}>
61            <View style={styles.finiIcone}><Ionicons name="checkmark" size={54} color={couleurs.saine} /></View>
62            <Texte type="sousTitre" style={styles.centre}>{t(fini)}</Texte>
63          </Entree>
64          <Bouton icone="map" titre={t('carte')}
65            onPress={() => navigation.navigate('Onglets', { screen: 'Carte' })} />
66        </Ecran>
67      );
68    }
```

Diagnostic introuvable, ou écran de confirmation.

```javascript
69    return (
70      <Ecran>
71        <Texte type="titre">{nomMaladie(diagnostic.maladie)}</Texte>
72        <View>
73          <Texte type="sousTitre">{t('positionFoyer')}</Texte>
74          <Texte type="petit">{t('positionFoyerAide')}</Texte>
75        </View>
76        <View style={styles.carte}>
77          <Carte donnees={{ centre, marque: position, zoom: 14 }} onChoix={setPosition} />
78          <BoutonIcone icone="locate" libelle={t('maPosition')} onPress={localiser} style={styles.locate} />
79        </View>
```

Maladie et carte. Toucher la carte corrige la position.

```javascript
80        <Champ libelle={t('commentaire')} value={commentaire} onChangeText={setCommentaire}
81          multiline maxLength={500} />
82        <Verre style={styles.note}>
83          <Ionicons name="shield-checkmark-outline" size={20} color={couleurs.saine} />
84          <Texte type="petit" style={styles.souple}>{t('signalementAnonyme')}</Texte>
85        </Verre>
86        <Erreur erreur={erreur} />
87        {!position && <Texte type="petit">{t('positionManquante')}</Texte>}
88        <Bouton icone="megaphone" titre={t('envoyerSignalement')} charge={charge} inactif={!position}
89          onPress={envoyer} />
90      </Ecran>
91    );
92  }
```

Commentaire, rappel de l'anonymat et bouton bloqué sans position.

```javascript
 94  const styles = StyleSheet.create({
 95    carte: {
 96      height: 300, borderRadius: rayon.m, overflow: 'hidden', borderWidth: 1, borderColor: couleurs.bordure,
 97    },
 98    locate: { position: 'absolute', bottom: 12, end: 12, backgroundColor: couleurs.verreOpaque },
 99    note: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 },
100    souple: { flex: 1 },
101    fini: { flex: 1, minHeight: 300, alignItems: 'center', justifyContent: 'center', gap: espace.l },
102    finiIcone: {
103      width: 120, height: 120, borderRadius: 60, alignItems: 'center', justifyContent: 'center',
104      backgroundColor: voile(couleurs.saine, 0.14), borderWidth: 1, borderColor: voile(couleurs.saine, 0.4),
105      boxShadow: `0 0 60px ${voile(couleurs.saine, 0.35)}`,
106    },
107    centre: { textAlign: 'center' },
108  });
```

Styles.

<a id="f-mobile-src-ecrans-cartefoyers-js"></a>

## `mobile/src/ecrans/CarteFoyers.js`

**Rôle.** La carte des foyers. Les techniciens y confirment ou rejettent.

```javascript
 1  import { useCallback, useEffect, useRef, useState } from 'react';
 2  import { ScrollView, StyleSheet, View } from 'react-native';
 3  import { useSafeAreaInsets } from 'react-native-safe-area-context';
 4  import { useIsFocused } from '@react-navigation/native';
 5  import { useDispatch, useSelector } from 'react-redux';
 6
 7  import { listerMaladies } from '../api/routes';
 8  import { Bouton, BoutonIcone, Choix, Erreur, Pastille, Texte } from '../composants/base';
 9  import Carte from '../composants/Carte';
10  import { Entree, VerreFlou } from '../composants/Verre';
11  import { CASABLANCA } from '../config';
12  import { formaterDate, formaterDistance, useLangue, useT } from '../i18n';
13  import { maPosition } from '../services/position';
14  import { useNoms } from '../services/useNoms';
15  import { chargerFoyers, deciderFoyer } from '../store/foyers';
16  import { couleurs, espace, HAUTEUR_BARRE, rayon, styleStatut } from '../theme';
17
18  const RAYON_KM = 50;
```

Imports et rayon de recherche : 50 km.

```javascript
20  function DetailFoyer({ foyer, avecDistance, onFermer }) {
21    const t = useT();
22    const langue = useLangue();
23    const dispatch = useDispatch();
24    const role = useSelector((e) => e.session.utilisateur.role);
25    const { nomMaladie } = useNoms();
26    const [charge, setCharge] = useState(null);
27    const [erreur, setErreur] = useState(null);
```

Panneau d'un foyer.

```javascript
29    async function decider(statut) {
30      setCharge(statut);
31      setErreur(null);
32      const resultat = await dispatch(deciderFoyer({ id: foyer.id, statut }));
33      setCharge(null);
34      if (resultat.error) setErreur(resultat.payload);
35      else if (statut === 'rejete') onFermer();
36    }
```

Envoie la décision. Un foyer rejeté ferme le panneau.

```javascript
38    return (
39      <ScrollView style={styles.defile} contentContainerStyle={styles.detail}>
40        <View style={styles.entete}>
41          <Pastille texte={t(`statut_${foyer.statut}`)} modele={styleStatut[foyer.statut]} />
42          <BoutonIcone icone="close" libelle={t('fermer')} onPress={onFermer} />
43        </View>
44        <Texte type="sousTitre">{nomMaladie(foyer.maladie)}</Texte>
45        <Texte type="petit">
46          {avecDistance
47            && `${t('aDistance', { distance: formaterDistance(foyer.distance_m, langue) })} · `}
48          {formaterDate(foyer.date, langue)}
49          {foyer.est_le_mien && ` · ${t('votreSignalement')}`}
50        </Texte>
51        {!!foyer.commentaire && <Texte>{foyer.commentaire}</Texte>}
52        <Erreur erreur={erreur} />
```

Statut, maladie, distance, date et commentaire.

```javascript
53        {role !== 'agriculteur' && (
54          <View style={styles.boutons}>
55            {foyer.statut !== 'confirme' && (
56              <View style={styles.large}>
57                <Bouton icone="checkmark" titre={t('confirmer')} charge={charge === 'confirme'}
58                  onPress={() => decider('confirme')} />
59              </View>
60            )}
61            <View style={styles.moitie}>
62              <Bouton variante="danger" titre={t('rejeter')} charge={charge === 'rejete'}
63                onPress={() => decider('rejete')} />
64            </View>
65          </View>
66        )}
67      </ScrollView>
68    );
69  }
```

Boutons, cachés aux agriculteurs. Le serveur vérifie aussi ce droit : cacher un bouton ne protège rien.

```javascript
71  export default function CarteFoyers({ route }) {
72    const t = useT();
73    const langue = useLangue();
74    const dispatch = useDispatch();
75    const visible = useIsFocused();
76    const { top, bottom } = useSafeAreaInsets();
77    const { foyers, chargement, erreur } = useSelector((e) => e.foyers);
78    const { latitude, longitude } = useSelector((e) => e.session.utilisateur);
79    const demande = route.params?.position; // foyer ouvert depuis une alerte
80    const [centre, setCentre] = useState(
81      demande ?? (latitude != null ? { latitude, longitude } : CASABLANCA));
```

Lit l'état. Le centre vient de l'alerte, sinon de la zone, sinon de Casablanca.

```javascript
82    const vue = useRef(centre); // centre actuel de la carte, après un déplacement
83    const [maladies, setMaladies] = useState([]);
84    const [maladieId, setMaladieId] = useState(null);
85    const [choisi, setChoisi] = useState(route.params?.foyerId ?? null);
86    const [erreurPosition, setErreurPosition] = useState(null);
```

`useRef` garde le centre actuel **sans** redessiner l'écran.

```javascript
88    useEffect(() => {
89      if (!demande) return;
90      setCentre(demande);
91      setChoisi(route.params.foyerId);
92      setMaladieId(null);
93    }, [demande, route.params?.foyerId]);
94
95    useEffect(() => {
96      listerMaladies(langue).then(setMaladies, () => {}); // sans la liste, la carte marche quand même
97    }, [langue]);
```

Réagit à une nouvelle alerte ouverte ; charge la liste des maladies.

```javascript
 99    const chercher = useCallback(() => {
100      dispatch(chargerFoyers({ ...centre, rayon_km: RAYON_KM, maladie_id: maladieId ?? undefined }));
101    }, [dispatch, centre, maladieId]);
102    useEffect(() => { if (visible) chercher(); }, [visible, chercher]);
```

Cherche les foyers quand la carte devient visible ou change.

```javascript
104    async function allerAMaPosition() {
105      setErreurPosition(null);
106      try {
107        setCentre(await maPosition());
108      } catch (e) {
109        setErreurPosition(e);
110      }
111    }
112    const suivre = useCallback((position) => { vue.current = position; }, []);
```

Va à ma position ; suit les déplacements.

```javascript
114    const foyer = foyers.find((f) => f.id === choisi);
115    const filtres = [
116      { valeur: null, titre: t('toutesMaladies') },
117      ...maladies.map((m) => ({ valeur: m.id, titre: m.nom })),
118    ];
119    const compte = foyers.length
120      ? t('nombreFoyers', { nombre: foyers.length, rayon: RAYON_KM })
121      : t('aucunFoyer', { rayon: RAYON_KM });
```

Foyer choisi, liste des filtres et texte du compte.

```javascript
122    return (
123      <View style={styles.plein}>
124        <Carte donnees={{ centre, marque: centre, rayonKm: RAYON_KM, foyers, zoom: demande ? 13 : 9 }}
125          onFoyer={setChoisi} onCentre={suivre} margeHaut={top + 76} />
126        <View pointerEvents="box-none" style={[styles.haut, { paddingTop: top + espace.s }]}>
127          <VerreFlou style={styles.filtres}>
128            <Choix options={filtres} valeur={maladieId} onChange={setMaladieId} />
129          </VerreFlou>
130          <Erreur erreur={erreurPosition ?? erreur} onReessayer={erreur && chercher} />
131        </View>
```

Carte et filtres.

```javascript
132        <Entree key={foyer?.id ?? 'resume'}
133          pointerEvents="box-none" style={[styles.bas, { bottom: bottom + HAUTEUR_BARRE + espace.l }]}>
134          <VerreFlou style={styles.panneau}>
135            {foyer ? (
136              // Depuis une alerte, la carte est centrée sur le foyer : la distance vaudrait 0.
137              <DetailFoyer foyer={foyer} avecDistance={centre !== demande} onFermer={() => setChoisi(null)} />
138            ) : (
```

Panneau du foyer choisi.

```javascript
139              <View style={styles.resume}>
140                <View style={styles.moitie}>
141                  <Texte poids={600}>{t('autourDeVous')}</Texte>
142                  <Texte type="petit">{chargement ? '…' : erreur ? '–' : compte}</Texte>
143                </View>
144                <BoutonIcone icone="search" libelle={t('chercherIci')}
145                  onPress={() => setCentre({ ...vue.current })} />
146                <BoutonIcone icone="locate" libelle={t('maPosition')} onPress={allerAMaPosition} />
147              </View>
148            )}
149          </VerreFlou>
150        </Entree>
151      </View>
152    );
153  }
```

Sinon résumé, « Chercher ici » et « Ma position ».

```javascript
155  const styles = StyleSheet.create({
156    plein: { flex: 1, backgroundColor: couleurs.fond },
157    haut: { position: 'absolute', top: 0, start: 0, end: 0, paddingHorizontal: espace.m, gap: espace.s },
158    filtres: { paddingHorizontal: espace.s, paddingVertical: 6 },
159    bas: { position: 'absolute', start: espace.m, end: espace.m, alignItems: 'center' },
160    panneau: { width: '100%', maxWidth: 480, borderRadius: rayon.l },
161    resume: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: espace.m },
162    defile: { maxHeight: 340, flexGrow: 0 },
163    detail: { padding: espace.m + 4, gap: 10 },
164    entete: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
165    boutons: { flexDirection: 'row', gap: 10, marginTop: espace.xs },
166    large: { flex: 1.7 },
167    moitie: { flex: 1 },
168  });
```

Styles.

<a id="f-mobile-src-ecrans-alertes-js"></a>

## `mobile/src/ecrans/Alertes.js`

**Rôle.** La liste des alertes.

```javascript
1  import { useCallback } from 'react';
2  import { useFocusEffect } from '@react-navigation/native';
3  import { useDispatch, useSelector } from 'react-redux';
4
5  import { Erreur, Vide } from '../composants/base';
6  import LigneAlerte from '../composants/LigneAlerte';
7  import Liste from '../composants/Liste';
8  import { useT } from '../i18n';
9  import { chargerAlertes, lireAlerte } from '../store/foyers';
```

Imports.

```javascript
11  export default function Alertes({ navigation }) {
12    const t = useT();
13    const dispatch = useDispatch();
14    const { alertes, chargementAlertes, erreurAlertes } = useSelector((e) => e.foyers);
15    const actualiser = useCallback(() => { dispatch(chargerAlertes()); }, [dispatch]);
16    useFocusEffect(actualiser);
```

Charge les alertes à chaque ouverture.

```javascript
18    function ouvrir({ id, lue, foyer }) {
19      if (!lue) dispatch(lireAlerte(id));
20      if (foyer.statut === 'rejete') return; // ce foyer n'est plus sur la carte
21      const { latitude, longitude } = foyer;
22      navigation.navigate('Onglets', {
23        screen: 'Carte', params: { foyerId: foyer.id, position: { latitude, longitude } },
24      });
25    }
```

Marque comme lue, puis ouvre la carte sur le foyer.

```javascript
27    return (
28      <Liste chargement={chargementAlertes} onActualiser={actualiser}
29        data={alertes} keyExtractor={(a) => a.id}
30        ListHeaderComponent={<Erreur erreur={erreurAlertes} onReessayer={actualiser} />}
31        ListEmptyComponent={
32          !erreurAlertes && <Vide icone="notifications-outline" titre={t('aucuneAlerte')} />
33        }
34        renderItem={({ item }) => <LigneAlerte alerte={item} onPress={() => ouvrir(item)} />} />
35    );
36  }
```

Liste, erreur ou message vide.

<a id="f-mobile-src-ecrans-zone-js"></a>

## `mobile/src/ecrans/Zone.js`

**Rôle.** Choisir sa zone et donner ou retirer son accord.

```javascript
 1  import { useState } from 'react';
 2  import { StyleSheet, Switch, View } from 'react-native';
 3  import { useDispatch, useSelector } from 'react-redux';
 4
 5  import { Bouton, BoutonIcone, Ecran, Erreur, Texte } from '../composants/base';
 6  import Carte from '../composants/Carte';
 7  import { Entree, Verre } from '../composants/Verre';
 8  import { CASABLANCA, RAYON_ALERTE_KM } from '../config';
 9  import { useT } from '../i18n';
10  import { maPosition } from '../services/position';
11  import { vibrer } from '../services/vibration';
12  import { modifierProfil } from '../store/session';
13  import { couleurs, espace, rayon } from '../theme';
```

Imports.

```javascript
15  export default function Zone({ navigation }) {
16    const t = useT();
17    const dispatch = useDispatch();
18    const u = useSelector((e) => e.session.utilisateur);
19    const enregistree = u.latitude != null ? { latitude: u.latitude, longitude: u.longitude } : null;
20    const [accord, setAccord] = useState(u.consentement_localisation);
21    const [position, setPosition] = useState(enregistree);
22    const [centre, setCentre] = useState(enregistree ?? CASABLANCA);
23    const [charge, setCharge] = useState(false);
24    const [erreur, setErreur] = useState(null);
```

État de départ, pris dans le profil.

```javascript
26    async function localiser() {
27      setErreur(null);
28      try {
29        const trouvee = await maPosition();
30        setPosition(trouvee);
31        setCentre(trouvee);
32      } catch (e) {
33        setErreur(e);
34      }
35    }
```

Utilise le GPS.

```javascript
37    async function enregistrer() {
38      setCharge(true);
39      setErreur(null);
40      const resultat = await dispatch(modifierProfil({
41        consentement_localisation: accord,
42        latitude: accord ? position.latitude : null,
43        longitude: accord ? position.longitude : null,
44      }));
```

Envoie l'accord et la position, ou `null` pour l'effacer.

```javascript
45      setCharge(false);
46      if (resultat.error) setErreur(resultat.payload);
47      else {
48        vibrer.succes();
49        navigation.goBack();
50      }
51    }
```

Affiche l'erreur ou revient en arrière.

```javascript
53    return (
54      <Ecran>
55        <Verre style={styles.accord} teinte={accord ? couleurs.saine : undefined}>
56          <View style={styles.ligne}>
57            <Texte poids={500} style={styles.souple}>{t('consentement')}</Texte>
58            <Switch accessibilityLabel={t('consentement')} value={accord} onValueChange={setAccord}
59              trackColor={{ true: couleurs.violet, false: couleurs.reflet }} thumbColor="#FFFFFF" />
60          </View>
61          <Texte type="petit">{t('consentementAide')}</Texte>
62        </Verre>
```

Interrupteur d'accord.

```javascript
63        {accord && (
64          <Entree style={styles.groupe}>
65            <Texte type="petit">{t('zoneAide')}</Texte>
66            <View style={styles.carte}>
67              <Carte donnees={{ centre, marque: position, rayonKm: RAYON_ALERTE_KM, zoom: 10 }}
68                onChoix={setPosition} />
69              <BoutonIcone icone="locate" libelle={t('maPosition')} onPress={localiser} style={styles.locate} />
70            </View>
71            {!position && <Texte type="petit">{t('zoneManquante')}</Texte>}
72          </Entree>
73        )}
```

Carte avec un cercle de 10 km, seulement si l'accord est donné.

```javascript
74        <Erreur erreur={erreur} />
75        <Bouton titre={t('enregistrer')} charge={charge} inactif={accord && !position}
76          onPress={enregistrer} />
77      </Ecran>
78    );
79  }
```

Bouton bloqué s'il manque la position.

```javascript
81  const styles = StyleSheet.create({
82    ligne: { flexDirection: 'row', alignItems: 'center', gap: espace.m },
83    souple: { flex: 1 },
84    accord: { gap: espace.s },
85    groupe: { gap: 12 },
86    carte: {
87      height: 380, borderRadius: rayon.m, overflow: 'hidden', borderWidth: 1, borderColor: couleurs.bordure,
88    },
89    locate: { position: 'absolute', bottom: 12, end: 12, backgroundColor: couleurs.verreOpaque },
90  });
```

Styles.

<a id="f-mobile-src-ecrans-profil-js"></a>

## `mobile/src/ecrans/Profil.js`

**Rôle.** Compte, menu selon le rôle, langue, déconnexion.

```javascript
 1  import Ionicons from '@expo/vector-icons/Ionicons';
 2  import { LinearGradient } from 'expo-linear-gradient';
 3  import { useState } from 'react';
 4  import { StyleSheet, View } from 'react-native';
 5  import { useDispatch, useSelector } from 'react-redux';
 6
 7  import { Bouton, Champ, Ecran, Erreur, Texte } from '../composants/base';
 8  import ChoixLangue from '../composants/ChoixLangue';
 9  import { Entree, Tactile, Verre } from '../composants/Verre';
10  import { useLangue, useT } from '../i18n';
11  import { deconnecter, supprimerCompte } from '../store/session';
12  import { couleurs, degrades, espace, voile } from '../theme';
```

Imports.

```javascript
14  function Ligne({ icone, couleur, titre, detail, onPress }) {
15    const langue = useLangue();
16    return (
17      <Tactile onPress={onPress} style={styles.ligne}>
18        <View style={[styles.icone, { backgroundColor: voile(couleur, 0.16) }]}>
19          <Ionicons name={icone} size={19} color={couleur} />
20        </View>
21        <View style={styles.souple}>
22          <Texte poids={600}>{titre}</Texte>
23          {detail && <Texte type="petit">{detail}</Texte>}
24        </View>
25        <Ionicons name={langue === 'ar' ? 'chevron-back' : 'chevron-forward'} size={18}
26          color={couleurs.texteDoux} />
27      </Tactile>
28    );
29  }
```

Une ligne de menu.

```javascript
31  function Suppression() {
32    const t = useT();
33    const dispatch = useDispatch();
34    const [ouverte, setOuverte] = useState(false);
35    const [motDePasse, setMotDePasse] = useState('');
36    const [charge, setCharge] = useState(false);
37    const [erreur, setErreur] = useState(null);
```

Suppression du compte : panneau fermé au départ.

```javascript
39    async function supprimer() {
40      setCharge(true);
41      setErreur(null);
42      const resultat = await dispatch(supprimerCompte(motDePasse));
43      if (resultat.error) {
44        setCharge(false);
45        setErreur(resultat.payload);
46      }
47    }
```

Supprime, ou affiche l'erreur.

```javascript
49    if (!ouverte) {
50      return (
51        <Tactile onPress={() => setOuverte(true)} style={styles.supprimer}>
52          <Ionicons name="trash-outline" size={17} color={couleurs.malade} />
53          <Texte type="petit" poids={600} style={{ color: couleurs.malade }}>{t('supprimerCompte')}</Texte>
54        </Tactile>
55      );
56    }
```

Fermé : un simple lien.

```javascript
57    return (
58      <Entree>
59        <Verre style={styles.bloc} teinte={couleurs.malade}>
60          <Texte>{t('supprimerAide')}</Texte>
61          <Champ libelle={t('motDePasse')} icone="lock-closed-outline" secret autoCapitalize="none"
62            value={motDePasse} onChangeText={setMotDePasse} />
63          <Erreur erreur={erreur} />
64          <Bouton variante="danger" titre={t('supprimer')} charge={charge} inactif={!motDePasse}
65            onPress={supprimer} />
66          <Bouton variante="ligne" titre={t('annuler')} onPress={() => setOuverte(false)} />
67        </Verre>
68      </Entree>
69    );
70  }
```

Ouvert : explication, mot de passe et deux boutons.

```javascript
72  export default function Profil({ navigation }) {
73    const t = useT();
74    const dispatch = useDispatch();
75    const u = useSelector((e) => e.session.utilisateur);
76    const [charge, setCharge] = useState(false);
77    const aller = (ecran) => () => navigation.navigate(ecran);
```

Profil. `aller` renvoie une fonction prête à être appelée au toucher.

```javascript
78    return (
79      <Ecran onglet>
80        <Entree style={styles.identite}>
81          <LinearGradient colors={degrades.lumiere} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
82            style={styles.contour}>
83            <View style={styles.avatar}>
84              <Texte type="titre">{u.nom.trim().slice(0, 1).toUpperCase()}</Texte>
85            </View>
86          </LinearGradient>
87          <Texte type="titre" numberOfLines={1} style={styles.centre}>{u.nom}</Texte>
88          <Texte type="petit" numberOfLines={1}>{u.email}</Texte>
89          <View style={styles.role}><Texte type="petit" poids={600} style={{ color: couleurs.violetClair }}>{t(`role_${u.role}`)}</Texte></View>
90        </Entree>
```

Initiale, nom, email et rôle.

```javascript
 91        {u.role === 'agriculteur' && (
 92          <Entree rang={1}>
 93            <Verre style={styles.menu}>
 94              <Ligne icone="location" couleur={couleurs.saine} titre={t('zone')} onPress={aller('Zone')}
 95                detail={t(u.latitude != null ? 'zoneDefinie' : 'zoneAbsente')} />
 96              <View style={styles.trait} />
 97              <Ligne icone="notifications" couleur={couleurs.malade} titre={t('alertes')} onPress={aller('Alertes')} />
 98            </Verre>
 99          </Entree>
100        )}
```

Menu de l'agriculteur.

```javascript
101        {u.role === 'administrateur' && (
102          <Entree rang={1}>
103            <Verre style={styles.menu}>
104              <Ligne icone="stats-chart" couleur={couleurs.cyan} titre={t('statistiques')} onPress={aller('Statistiques')} />
105              <View style={styles.trait} />
106              <Ligne icone="people" couleur={couleurs.violetClair} titre={t('comptes')} onPress={aller('Comptes')} />
107            </Verre>
108          </Entree>
109        )}
```

Menu de l'administrateur.

```javascript
110        <Entree rang={2}>
111          <Verre style={styles.langue}>
112            <Texte poids={600} style={styles.souple}>{t('langue')}</Texte>
113            <ChoixLangue />
114          </Verre>
115        </Entree>
116        <Entree rang={3} style={styles.bloc}>
117          <Bouton variante="ligne" icone="log-out-outline" titre={t('deconnexion')} charge={charge}
118            onPress={() => { setCharge(true); dispatch(deconnecter()); }} />
119          <Suppression />
120        </Entree>
121      </Ecran>
122    );
123  }
```

Langue, déconnexion et suppression.

```javascript
125  const styles = StyleSheet.create({
126    identite: { alignItems: 'center', gap: espace.xs, marginVertical: espace.m },
127    contour: {
128      padding: 3, borderRadius: 54, marginBottom: espace.s,
129      boxShadow: `0 0 44px ${voile(couleurs.violet, 0.5)}`,
130    },
131    avatar: {
132      width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center',
133      backgroundColor: couleurs.fondHaut,
134    },
135    role: {
136      marginTop: espace.xs, paddingHorizontal: 14, paddingVertical: 5, borderRadius: 20,
137      backgroundColor: voile(couleurs.violet, 0.18),
138    },
139    centre: { textAlign: 'center' },
140    menu: { padding: espace.xs },
141    ligne: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, minHeight: 64 },
142    icone: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
143    souple: { flex: 1 },
144    trait: { height: 1, marginStart: 66, backgroundColor: couleurs.bordure },
145    bloc: { gap: 12 },
146    langue: { flexDirection: 'row', alignItems: 'center', gap: espace.m, paddingVertical: 12 },
147    supprimer: { flexDirection: 'row', alignSelf: 'center', alignItems: 'center', gap: 7, minHeight: 48 },
148  });
```

Styles.

<a id="f-mobile-src-ecrans-comptes-js"></a>

## `mobile/src/ecrans/Comptes.js`

**Rôle.** L'administrateur change les rôles.

```javascript
 1  import { useCallback, useState } from 'react';
 2  import { StyleSheet, View } from 'react-native';
 3  import { useSelector } from 'react-redux';
 4
 5  import { lireErreur } from '../api/client';
 6  import { changerRole, listerComptes } from '../api/routes';
 7  import { Champ, Choix, Ecran, Erreur, Squelette, Texte, Vide } from '../composants/base';
 8  import { Entree, Verre } from '../composants/Verre';
 9  import { useT } from '../i18n';
10  import { useDonnees } from '../services/useDonnees';
11  import { couleurs, voile } from '../theme';
12
13  const ROLES = ['agriculteur', 'technicien', 'administrateur'];
```

Imports et rôles.

```javascript
15  export default function Comptes() {
16    const t = useT();
17    const moi = useSelector((e) => e.session.utilisateur.id);
18    const [saisie, setSaisie] = useState('');
19    const [recherche, setRecherche] = useState('');
20    const [erreurRole, setErreurRole] = useState(null);
21    const charger = useCallback(() => listerComptes(recherche || undefined), [recherche]);
22    const { donnees, erreur, charge, actualiser } = useDonnees(charger);
```

État ; charge les comptes avec `useDonnees`.

```javascript
24    async function changer(id, role) {
25      setErreurRole(null);
26      try {
27        await changerRole(id, role);
28        actualiser();
29      } catch (e) {
30        setErreurRole(lireErreur(e));
31      }
32    }
```

Change un rôle, puis recharge.

```javascript
34    return (
35      <Ecran>
36        <Champ libelle={t('rechercherCompte')} icone="search" returnKeyType="search" value={saisie} onChangeText={setSaisie}
37          autoCapitalize="none" keyboardType="email-address"
38          onSubmitEditing={() => setRecherche(saisie.trim())} />
39        <Erreur erreur={erreurRole ?? erreur} onReessayer={erreur && actualiser} />
40        {charge && !donnees && <Squelette />}
41        {donnees?.length === 0 && <Vide icone="people-outline" titre={t('aucunResultat')} />}
```

Recherche, erreur, attente ou liste vide.

```javascript
42        {donnees?.map((c, rang) => (
43          <Entree key={c.id} rang={rang}>
44           <Verre style={styles.bloc}>
45            <View style={styles.ligne}>
46              <View style={styles.avatar}><Texte poids={700}>{c.nom.slice(0, 1).toUpperCase()}</Texte></View>
47              <View style={styles.souple}>
48                <Texte poids={600} numberOfLines={1}>{c.nom}</Texte>
49                <Texte type="petit" numberOfLines={1}>{c.email}</Texte>
50              </View>
51            </View>
```

Une carte par compte.

```javascript
52            {c.id === moi ? <Texte type="petit">{t(`role_${c.role}`)}</Texte> : (
53              <Choix valeur={c.role} onChange={(role) => role !== c.role && changer(c.id, role)}
54                options={ROLES.map((r) => ({ valeur: r, titre: t(`role_${r}`) }))} />
55            )}
56           </Verre>
57          </Entree>
58        ))}
59      </Ecran>
60    );
61  }
```

Son propre rôle n'est pas modifiable.

```javascript
63  const styles = StyleSheet.create({
64    bloc: { gap: 12 },
65    ligne: { flexDirection: 'row', alignItems: 'center', gap: 12 },
66    souple: { flex: 1 },
67    avatar: {
68      width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
69      backgroundColor: voile(couleurs.violet, 0.3), borderWidth: 1, borderColor: couleurs.bordure,
70    },
71  });
```

Styles.

<a id="f-mobile-src-ecrans-statistiques-js"></a>

## `mobile/src/ecrans/Statistiques.js`

**Rôle.** Les graphiques de l'administrateur, dessinés avec de simples `View`.

```javascript
 1  import { useState } from 'react';
 2  import { StyleSheet, View } from 'react-native';
 3  import Ionicons from '@expo/vector-icons/Ionicons';
 4
 5  import { lireStatistiques } from '../api/routes';
 6  import { Ecran, Erreur, Squelette, Texte } from '../composants/base';
 7  import { Entree, Tactile, Verre } from '../composants/Verre';
 8  import { formaterDate, useLangue, useT } from '../i18n';
 9  import { useDonnees } from '../services/useDonnees';
10  import { couleurs, espace, styleResultat, styleStatut, voile } from '../theme';
11
12  const SEMAINES = 12;
13  const somme = (lignes) => lignes.reduce((total, l) => total + l.valeur, 0);
```

Imports et fonction qui additionne.

```javascript
15  function Chiffre({ icone, couleur, valeur, libelle }) {
16    return (
17      <Verre style={styles.chiffre}>
18        <View style={[styles.icone, { backgroundColor: voile(couleur, 0.16) }]}>
19          <Ionicons name={icone} size={18} color={couleur} />
20        </View>
21        <Texte poids={700} style={styles.grand}>{valeur}</Texte>
22        <Texte type="petit" numberOfLines={1}>{libelle}</Texte>
23      </Verre>
24    );
25  }
```

Grand chiffre.

```javascript
27  /** Part de chaque catégorie dans un total. La légende donne le nom et le nombre exacts. */
28  function Repartition({ titre, lignes }) {
29    const t = useT();
30    const visibles = lignes.filter((l) => l.valeur > 0);
31    return (
32      <Verre style={styles.bloc}>
33        <Texte type="sousTitre">{titre}</Texte>
34        {visibles.length === 0 && <Texte type="petit">{t('aucuneDonnee')}</Texte>}
35        <View style={styles.bande}>
36          {visibles.map((l) => (
37            <View key={l.nom} style={[styles.part, { flex: l.valeur, backgroundColor: l.couleur }]} />
38          ))}
39        </View>
```

Bande répartie : `flex` donne à chaque part une largeur proportionnelle.

```javascript
40        {visibles.map((l) => (
41          <View key={l.nom} style={styles.legende}>
42            <View style={[styles.point, { backgroundColor: l.couleur }]} />
43            <Texte type="petit" style={styles.souple}>{l.nom}</Texte>
44            <Texte poids={600} style={styles.valeur}>{l.valeur}</Texte>
45            <Texte type="petit" style={styles.part100}>{`${Math.round((100 * l.valeur) / somme(visibles))} %`}</Texte>
46          </View>
47        ))}
48      </Verre>
49    );
50  }
```

Légende avec nombre et pourcentage.

```javascript
52  /** Barres horizontales : la valeur est écrite, la longueur sert à comparer. */
53  function Barres({ titre, lignes }) {
54    const t = useT();
55    const maximum = Math.max(1, ...lignes.map((l) => l.maximum ?? l.valeur));
56    return (
57      <Verre style={styles.bloc}>
58        <Texte type="sousTitre">{titre}</Texte>
59        {lignes.length === 0 && <Texte type="petit">{t('aucuneDonnee')}</Texte>}
60        {lignes.map((l) => (
61          <View key={l.nom} style={styles.barre}>
62            <View style={styles.legende}>
63              <Texte type="petit" style={styles.souple}>{l.nom}</Texte>
64              <Texte poids={600} style={styles.valeur}>{l.texte ?? l.valeur}</Texte>
65            </View>
66            <View style={styles.piste}>
67              <View style={[styles.remplie, { width: `${(100 * l.valeur) / maximum}%` }]} />
68            </View>
69          </View>
70        ))}
71      </Verre>
72    );
73  }
```

Barres horizontales, mesurées par rapport au maximum.

```javascript
75  /** Colonnes par semaine. Toucher une colonne affiche sa date et sa valeur. */
76  function Colonnes({ titre, lignes }) {
77    const t = useT();
78    const langue = useLangue();
79    const [choisie, setChoisie] = useState(lignes.length - 1);
80    const maximum = Math.max(1, ...lignes.map((l) => l.valeur));
81    const active = lignes[choisie];
```

Colonnes par semaine ; la dernière est choisie au départ.

```javascript
82    return (
83      <Verre style={styles.bloc}>
84        <Texte type="sousTitre">{titre}</Texte>
85        {active ? (
86          <View style={styles.legende}>
87            <Texte type="petit" style={styles.souple}>
88              {t('semaineDu', { date: formaterDate(active.semaine, langue) })}
89            </Texte>
90            <Texte poids={700} style={styles.grand}>{active.valeur}</Texte>
91          </View>
92        ) : <Texte type="petit">{t('aucuneDonnee')}</Texte>}
```

Date et valeur de la colonne choisie.

```javascript
 93        <View style={styles.colonnes}>
 94          {lignes.map((l, i) => (
 95            <Tactile key={l.semaine} vibration="choix" onPress={() => setChoisie(i)} style={styles.colonne}
 96              accessibilityLabel={`${t('semaineDu', { date: formaterDate(l.semaine, langue) })} : ${l.valeur}`}>
 97              <View style={[styles.colonnePleine, {
 98                height: `${Math.max(3, (100 * l.valeur) / maximum)}%`,
 99                backgroundColor: i === choisie ? couleurs.violetClair : voile(couleurs.violet, 0.6),
100              }]} />
101            </Tactile>
102          ))}
103        </View>
104      </Verre>
105    );
106  }
```

Les colonnes. La hauteur minimale de 3 % garde une valeur nulle visible.

```javascript
108  /** Additionne les mois pour obtenir un classement sur l'année. */
109  export function classer(maladiesParMois) {
110    const totaux = {};
111    for (const { maladie, total } of maladiesParMois) {
112      totaux[maladie] = (totaux[maladie] ?? 0) + total;
113    }
114    return Object.entries(totaux).map(([nom, valeur]) => ({ nom, valeur }))
115      .sort((a, b) => b.valeur - a.valeur).slice(0, 6);
116  }
```

Additionne les mois et garde les six maladies les plus fréquentes.

```javascript
118  /** Moyenne par version, pondérée par le nombre de diagnostics de chaque mois. */
119  export function moyennes(confianceParVersion) {
120    const versions = {};
121    for (const { version, total, confiance } of confianceParVersion) {
122      const v = (versions[version] ??= { somme: 0, total: 0 });
123      v.somme += confiance * total;
124      v.total += total;
125    }
126    return Object.entries(versions).map(([nom, v]) => {
127      const valeur = v.somme / v.total;
128      return { nom, valeur, texte: `${Math.round(valeur * 100)} %` };
129    });
130  }
```

Moyenne **pondérée** : un mois avec 100 diagnostics compte plus qu'un mois avec 2.

```javascript
132  export default function Statistiques() {
133    const t = useT();
134    const { donnees: s, erreur, charge, actualiser } = useDonnees(lireStatistiques);
135    if (erreur) return <Ecran><Erreur erreur={erreur} onReessayer={actualiser} /></Ecran>;
136    if (charge && !s) return <Ecran><Squelette hauteurs={[130, 210, 260, 220]} /></Ecran>;
```

Charge les données ; erreur ou attente.

```javascript
138    const utilisateurs = s.utilisateurs.map((u) => ({ nom: t(`role_${u.role}`), valeur: u.total }));
139    const diagnostics = s.diagnostics.map((d) => ({
140      nom: t(d.resultat), valeur: d.total, couleur: styleResultat[d.resultat].couleur,
141    }));
142    const foyers = Object.entries(s.foyers_par_statut).map(([statut, valeur]) => ({
143      nom: t(`statut_${statut}`), valeur, couleur: styleStatut[statut].couleur,
144    }));
145    const semaines = s.foyers_par_semaine.slice(-SEMAINES)
146      .map((f) => ({ semaine: f.semaine, valeur: f.total }));
```

Prépare noms, valeurs et couleurs.

```javascript
147    const blocs = [
148      <Repartition key="d" titre={t('diagnostics')} lignes={diagnostics} />,
149      <Colonnes key="s" titre={t('foyersSemaine')} lignes={semaines} />,
150      <Barres key="m" titre={t('maladiesFrequentes')} lignes={classer(s.maladies_par_mois)} />,
151      <Repartition key="f" titre={t('foyers')} lignes={foyers} />,
152      <Barres key="u" titre={t('utilisateurs')} lignes={utilisateurs} />,
153      <Barres key="c" titre={t('confianceModele')}
154        lignes={moyennes(s.confiance_par_version).map((l) => ({ ...l, maximum: 1 }))} />,
155    ];
```

Les six graphiques.

```javascript
156    return (
157      <Ecran>
158        <Entree style={styles.chiffres}>
159          <Chiffre icone="people" couleur={couleurs.violetClair} valeur={somme(utilisateurs)} libelle={t('utilisateurs')} />
160          <Chiffre icone="pulse" couleur={couleurs.cyan} valeur={somme(diagnostics)} libelle={t('diagnostics')} />
161          <Chiffre icone="flame" couleur={couleurs.malade} valeur={somme(foyers)} libelle={t('foyers')} />
162        </Entree>
163        {blocs.map((bloc, i) => <Entree key={bloc.key} rang={i + 1}>{bloc}</Entree>)}
164      </Ecran>
165    );
166  }
```

Trois chiffres, puis les graphiques.

```javascript
168  const styles = StyleSheet.create({
169    chiffres: { flexDirection: 'row', gap: 10 },
170    chiffre: { flex: 1, gap: espace.xs, padding: 12 },
171    icone: {
172      width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
173      marginBottom: espace.xs,
174    },
175    grand: { fontSize: 24, lineHeight: 31, fontVariant: ['tabular-nums'] },
176    bloc: { gap: 12, padding: espace.l - 4 },
177    bande: { flexDirection: 'row', height: 14, gap: 2 },
178    part: { borderRadius: 4, minWidth: 4 },
179    legende: { flexDirection: 'row', alignItems: 'center', gap: 10 },
180    point: { width: 10, height: 10, borderRadius: 5 },
181    souple: { flex: 1 },
182    valeur: { fontVariant: ['tabular-nums'] },
183    part100: { width: 44, textAlign: 'right' },
184    barre: { gap: 5 },
185    piste: { height: 8, borderRadius: 4, backgroundColor: couleurs.verre },
186    remplie: { height: 8, borderRadius: 4, backgroundColor: couleurs.violet },
187    colonnes: {
188      flexDirection: 'row', alignItems: 'flex-end', height: 130, gap: 4, borderBottomWidth: 1,
189      borderBottomColor: couleurs.bordure,
190    },
191    colonne: { flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center' },
192    colonnePleine: { width: '100%', maxWidth: 24, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
193  });
```

Styles.
