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
12  import LigneSuivi from '../composants/LigneSuivi';
13  import MeteoPlantes from '../composants/MeteoPlantes';
14  import { Entree, Tactile, Verre } from '../composants/Verre';
15  import { useLangue, useT } from '../i18n';
16  import { chargerAlertes, lireAlerte, nombreNonLues } from '../store/foyers';
17  import { preparerHorsLigne, synchroniser } from '../store/historique';
18  import { chargerSuivis } from '../store/suivis';
19  import { couleurs, degrades, espace, rayon, voile } from '../theme';
```

Imports.

```javascript
21  /** Grande tuile : l'action principale de l'application. */
22  function TuileScan({ onPress }) {
23    const t = useT();
24    return (
25      <Tactile onPress={onPress} accessibilityLabel={t('scannerPlante')} style={styles.scan}>
26        <LinearGradient colors={degrades.principal} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
27          style={StyleSheet.absoluteFill} />
28        <Halo couleur="#FFFFFF" taille={300} opacite={0.3} style={styles.scanHalo} />
29        <Ionicons name="leaf" size={150} color="rgba(255,255,255,0.13)" style={styles.scanFeuille} />
30        <View style={styles.scanIcone}><Ionicons name="scan" size={26} color="#FFFFFF" /></View>
31        <View>
32          <Texte type="titre" style={styles.scanTitre}>{t('scannerPlante')}</Texte>
33          <Texte style={styles.scanAide}>{t('scannerAide')}</Texte>
34        </View>
35      </Tactile>
36    );
37  }
```

Grande tuile « Scanner une plante ».

```javascript
39  /** Petite tuile de la grille : une icône, une valeur, un libellé. */
40  function Tuile({ icone, couleur, valeur, libelle, onPress, large }) {
41    return (
42      <Verre onPress={onPress} style={[styles.tuile, large && styles.tuileLarge]}>
43        <View style={[styles.tuileIcone, { backgroundColor: voile(couleur, 0.16) }]}>
44          <Ionicons name={icone} size={19} color={couleur} />
45        </View>
46        <View style={large && styles.souple}>
47          <Texte poids={700} numberOfLines={1} style={large ? styles.valeurTexte : styles.valeur}>{valeur}</Texte>
48          <Texte type="petit" numberOfLines={2}>{libelle}</Texte>
49        </View>
50      </Verre>
51    );
52  }
```

Petite tuile : icône, valeur et libellé.

```javascript
54  export default function Accueil({ navigation }) {
55    const t = useT();
56    const langue = useLangue();
57    const dispatch = useDispatch();
58    const utilisateur = useSelector((e) => e.session.utilisateur);
59    const { liste, chargement, erreur } = useSelector((e) => e.historique);
60    const { alertes } = useSelector((e) => e.foyers);
61    const nonLues = useSelector(nombreNonLues);
62    const suivis = useSelector((e) => e.suivis.plantes);
63    // Les contrôles les plus urgents d'abord.
64    const aSuivre = liste.filter((d) => suivis[d.id] && !suivis[d.id].guerie)
65      .sort((a, b) => suivis[a.id].controle.localeCompare(suivis[b.id].controle));
66    const agriculteur = utilisateur.role === 'agriculteur';
67    const zone = utilisateur.latitude != null;
```

Lit utilisateur, historique, alertes et plantes suivies (la plus urgente d'abord). Vérifie le rôle et la zone.

```javascript
69    const actualiser = useCallback(() => {
70      dispatch(synchroniser());
71      dispatch(chargerAlertes());
72    }, [dispatch]);
```

Actualiser : synchronise et charge les alertes.

```javascript
73    // À chaque retour sur l'accueil : envoi des photos en attente et nouvelles alertes.
74    useFocusEffect(actualiser);
75    useEffect(() => { dispatch(preparerHorsLigne()); }, [dispatch, langue]);
76    useEffect(() => { dispatch(chargerSuivis()); }, [dispatch]);
```

Le fait à chaque retour sur l'écran, prépare les fiches hors ligne et lit les suivis.

```javascript
78    return (
79      <Ecran onglet rafraichissement={
80        <RefreshControl refreshing={chargement} onRefresh={actualiser} tintColor={couleurs.violetClair}
81          colors={[couleurs.violet]} progressBackgroundColor={couleurs.fondHaut} />
82      }>
```

Permet de tirer vers le bas pour actualiser.

```javascript
83        <Entree style={styles.haut}>
84          <View style={styles.souple}>
85            <Texte type="petit" poids={500}>{t(`role_${utilisateur.role}`)}</Texte>
86            <Texte type="titre" numberOfLines={1}>{t('bonjour', { nom: utilisateur.nom.split(' ')[0] })}</Texte>
87          </View>
88          {agriculteur && (
89            <View>
90              <BoutonIcone icone="notifications-outline" libelle={t('alertes')}
91                onPress={() => navigation.navigate('Alertes')} />
92              {nonLues > 0 && <View style={styles.pointAlerte} />}
93            </View>
94          )}
95        </Entree>
```

Rôle, bonjour (premier mot du nom) et cloche.

```javascript
 97        <Entree rang={1}><TuileScan onPress={() => navigation.navigate('Scan')} /></Entree>
 98        <Entree rang={2} style={styles.grille}>
 99          <Tuile icone="pulse" couleur={couleurs.violetClair} valeur={liste.length}
100            libelle={t('diagnostics')} onPress={() => navigation.navigate('Historique')} />
101          {agriculteur ? (
102            <Tuile icone="notifications" couleur={couleurs.malade} valeur={alertes.length}
103              libelle={nonLues ? `${t('alertes')} · ${nonLues} ${t('nouvelles')}` : t('alertes')}
104              onPress={() => navigation.navigate('Alertes')} />
105          ) : (
106            <Tuile icone="map" couleur={couleurs.cyan} valeur={t('carte')} libelle={t('explorerCarte')}
107              onPress={() => navigation.navigate('Carte')} />
108          )}
109        </Entree>
```

Tuiles. La deuxième dépend du rôle.

```javascript
110        {agriculteur && (
111          <Entree rang={3}>
112            <Tuile large icone={zone ? 'shield-checkmark' : 'location'} couleur={zone ? couleurs.saine : couleurs.doute}
113              valeur={t(zone ? 'zoneActive' : 'choisirZone')} libelle={t(zone ? 'rayonZone' : 'activerZone')}
114              onPress={() => navigation.navigate('Zone')} />
115          </Entree>
116        )}
```

Zone d'alerte, pour les agriculteurs.

```javascript
117        {agriculteur && zone && (
118          <Entree rang={3}>
119            <MeteoPlantes latitude={utilisateur.latitude} longitude={utilisateur.longitude} />
120          </Entree>
121        )}
```

Risque de mildiou, si la zone est connue.

```javascript
122        <Erreur erreur={erreur} onReessayer={actualiser} />
123
124        {aSuivre.length > 0 && (
125          <Entree rang={3} style={styles.groupe}>
126            <TitrePartie titre={t('plantesASuivre')} />
127            {aSuivre.slice(0, 3).map((d) => (
128              <LigneSuivi key={d.id} diagnostic={d} suivi={suivis[d.id]}
129                onPress={() => navigation.navigate('Resultat', { id: d.id })} />
130            ))}
131          </Entree>
132        )}
```

Erreur éventuelle, puis trois plantes à suivre au maximum.

```javascript
134        {agriculteur && alertes.length > 0 && (
135          <Entree rang={4} style={styles.groupe}>
136            <TitrePartie titre={t('alertesRecentes')} lien={alertes.length > 2 && t('toutVoir')}
137              onLien={() => navigation.navigate('Alertes')} />
138            {alertes.slice(0, 2).map((a) => (
139              <LigneAlerte key={a.id} alerte={a} onPress={() => {
140                if (!a.lue) dispatch(lireAlerte(a.id));
141                navigation.navigate('Alertes');
142              }} />
143            ))}
144          </Entree>
145        )}
```

Deux alertes au maximum. Toucher une alerte la marque comme lue.

```javascript
147        <Entree rang={5} style={styles.groupe}>
148          <TitrePartie titre={t('derniersDiagnostics')} lien={liste.length > 3 && t('toutVoir')}
149            onLien={() => navigation.navigate('Historique')} />
150          {liste.length === 0 && (
151            <Vide icone="leaf-outline" titre={t('aucunDiagnostic')} aide={t('aucunDiagnosticAide')} />
152          )}
153          {liste.slice(0, 3).map((d) => (
154            <LigneDiagnostic key={d.id} diagnostic={d}
155              onPress={() => navigation.navigate('Resultat', { id: d.id })} />
156          ))}
157        </Entree>
158      </Ecran>
159    );
160  }
```

Trois derniers diagnostics, ou un message si la liste est vide.

```javascript
162  const styles = StyleSheet.create({
163    haut: { flexDirection: 'row', alignItems: 'center', gap: espace.m },
164    souple: { flex: 1 },
165    pointAlerte: {
166      position: 'absolute', top: 1, end: 1, width: 12, height: 12, borderRadius: 6,
167      backgroundColor: couleurs.malade, borderWidth: 2, borderColor: couleurs.fond,
168    },
169    scan: {
170      minHeight: 196, borderRadius: rayon.l, padding: espace.l - 4, justifyContent: 'space-between',
171      overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)',
172      boxShadow: `0 18px 44px ${voile(couleurs.violet, 0.36)}`,
173    },
174    scanHalo: { position: 'absolute', top: -140, end: -90 },
175    scanFeuille: { position: 'absolute', end: -22, bottom: -30, transform: [{ rotate: '-14deg' }] },
176    scanIcone: {
177      width: 52, height: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center',
178      backgroundColor: 'rgba(255,255,255,0.18)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.32)',
179    },
180    scanTitre: { fontSize: 27, lineHeight: 34, color: '#FFFFFF' },
181    scanAide: { color: 'rgba(255,255,255,0.88)' },
182    grille: { flexDirection: 'row', gap: espace.m },
183    tuile: { flex: 1, minHeight: 138, justifyContent: 'space-between' },
184    tuileLarge: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 0 },
185    tuileIcone: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
186    valeur: { fontSize: 28, lineHeight: 36 },
187    valeurTexte: { fontSize: 16, lineHeight: 23 },
188    groupe: { gap: 12 },
189  });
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
 6  import { ActivityIndicator, Image, Linking, Platform, StyleSheet, View } from 'react-native';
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
91    /** Dans un navigateur : ouvre l'appareil photo du téléphone, sans permission à demander. */
92    async function ouvrirAppareil() {
93      setErreur(null);
94      const choix = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], cameraType: 'back' });
95      if (!choix.canceled) setPhoto(choix.assets[0]);
96    }
```

Dans un navigateur, ouvre l'appareil photo du téléphone lui-même : il marche sur tous les modèles.

```javascript
 98    async function analyser() {
 99      setEtat('analyse');
100      setErreur(null);
101      let uri;
102      try {
103        uri = await compresser(photo.uri, photo.width);
104      } catch {
105        setErreur({ code: 'photo' });
106        setEtat('attente');
107        return;
108      }
```

Réduit la photo. Échec : message, et on s'arrête.

```javascript
109      const resultat = await dispatch(diagnostiquer(uri));
110      setEtat('attente');
111      if (resultat.error) {
112        setErreur(resultat.payload);
113        return;
114      }
115      setPhoto(null);
116      navigation.navigate('Resultat', { id: resultat.payload.id });
117    }
```

Lance `diagnostiquer`, puis ouvre le résultat.

```javascript
119    if (photo) {
120      const analyse = etat === 'analyse';
121      return (
122        <Ecran onglet>
123          <Entree>
124            <Texte type="titre">{t(analyse ? 'analyseEnCours' : 'apercu')}</Texte>
125            <Texte type="petit">{t('apercuAide')}</Texte>
126          </Entree>
127          <Entree rang={1} style={styles.apercu}>
128            <Image source={{ uri: photo.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
129            <Viseur analyse={analyse} />
130          </Entree>
131          <Erreur erreur={erreur} />
132          <Bouton icone="sparkles" titre={t(analyse ? 'analyseEnCours' : 'analyser')}
133            charge={analyse} onPress={analyser} />
134          <Bouton variante="ligne" icone="refresh" titre={t('reprendre')} inactif={analyse}
135            onPress={() => { setPhoto(null); setErreur(null); }} />
136        </Ecran>
137      );
138    }
```

Avec une photo : aperçu, « Analyser » et « Reprendre ».

```javascript
139    const web = Platform.OS === 'web';
140    if (!web && !permission) return <Attente />;
141    if (web || !permission.granted) {
142      return (
143        <Ecran onglet>
144          <Texte type="titre">{t('scan')}</Texte>
145          <Entree>
146            <Verre style={styles.permission}>
147              <View style={styles.permissionIcone}>
148                <Ionicons name="camera" size={34} color={couleurs.violetClair} />
149              </View>
150              <Texte style={styles.centre}>{t(web ? 'cadrer' : 'cameraNecessaire')}</Texte>
151            </Verre>
152          </Entree>
```

Autorisation pas encore connue : attente. Navigateur ou autorisation refusée : cet écran, avec une explication.

```javascript
153          {web && <Bouton icone="camera" titre={t('prendrePhoto')} onPress={ouvrirAppareil} />}
154          {/* Après deux refus, Android ne pose plus la question : il faut passer par les réglages. */}
155          {!web && (permission.canAskAgain
156            ? <Bouton icone="camera" titre={t('autoriserCamera')} onPress={demander} />
157            : <Bouton icone="settings" titre={t('ouvrirReglages')} onPress={Linking.openSettings} />)}
158          <Bouton variante="ligne" icone="images-outline" titre={t('galerie')} onPress={choisir} />
159        </Ecran>
160      );
161    }
```

Navigateur : prendre la photo. Application : demander l'autorisation, ou ouvrir les réglages si Android ne la propose plus.

```javascript
162    return (
163      <View style={styles.plein}>
164        {visible && (
165          <CameraView ref={camera} style={StyleSheet.absoluteFill} facing="back" enableTorch={lampe}
166            onCameraReady={() => setPrete(true)} />
167        )}
168        <LinearGradient pointerEvents="none" style={StyleSheet.absoluteFill} locations={[0, 0.2, 0.62, 1]}
169          colors={['rgba(7,7,15,0.8)', 'rgba(7,7,15,0)', 'rgba(7,7,15,0)', 'rgba(7,7,15,0.94)']} />
```

Caméra plein écran, seulement si l'onglet est visible, et dégradé pour lire les textes.

```javascript
170        <View style={[styles.interface, {
171          paddingTop: top + espace.m, paddingBottom: bottom + HAUTEUR_BARRE + espace.l + 8,
172        }]}>
173          <View style={styles.consigne}><Texte type="petit" poids={500} style={styles.consigneTexte}>{t('cadrer')}</Texte></View>
174          <View style={styles.zoneViseur}><Viseur /></View>
175          <Erreur erreur={erreur} />
176          <View style={styles.commandes}>
177            <BoutonIcone icone="images-outline" libelle={t('galerie')} onPress={choisir} style={styles.cote} />
178            <Declencheur libelle={t('prendrePhoto')} inactif={!prete} charge={etat === 'capture'}
179              onPress={photographier} />
180            <BoutonIcone icone={lampe ? 'flash' : 'flash-outline'} actif={lampe} style={styles.cote}
181              libelle={t(lampe ? 'eteindreFlash' : 'allumerFlash')} onPress={() => setLampe(!lampe)} />
182          </View>
183        </View>
184      </View>
185    );
186  }
```

Consigne, viseur, puis galerie, déclencheur et lampe.

```javascript
188  const COIN = { borderColor: '#FFFFFF' };
189  const styles = StyleSheet.create({
190    plein: { flex: 1, backgroundColor: '#000000' },
191    souple: { flex: 1 },
192    interface: { flex: 1, paddingHorizontal: espace.l, gap: espace.m },
193    consigne: {
194      alignSelf: 'center', paddingHorizontal: espace.m, paddingVertical: 9, borderRadius: rayon.rond,
195      backgroundColor: 'rgba(7,7,15,0.62)', borderWidth: 1, borderColor: couleurs.bordure,
196    },
197    consigneTexte: { textAlign: 'center', color: couleurs.texte },
198    zoneViseur: { flex: 1, justifyContent: 'center' },
199    viseur: { width: '86%', maxWidth: 340, aspectRatio: 1, alignSelf: 'center', margin: 'auto' },
200    coin: { position: 'absolute', width: 42, height: 42, ...COIN },
201    hautDebut: { top: 0, start: 0, borderTopWidth: 3, borderStartWidth: 3, borderTopStartRadius: 20 },
202    hautFin: { top: 0, end: 0, borderTopWidth: 3, borderEndWidth: 3, borderTopEndRadius: 20 },
203    basDebut: { bottom: 0, start: 0, borderBottomWidth: 3, borderStartWidth: 3, borderBottomStartRadius: 20 },
204    basFin: { bottom: 0, end: 0, borderBottomWidth: 3, borderEndWidth: 3, borderBottomEndRadius: 20 },
205    balayage: { position: 'absolute', start: 6, end: 6, top: 0, height: 90 },
206    trait: { height: 2, borderRadius: 1, backgroundColor: couleurs.cyan, boxShadow: `0 0 18px 2px ${couleurs.cyan}` },
207    commandes: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: espace.m },
208    cote: { width: 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(7,7,15,0.6)' },
209    declencheur: {
210      width: 84, height: 84, borderRadius: 42, borderWidth: 3, borderColor: '#FFFFFF', padding: 5,
211      boxShadow: `0 0 36px ${voile(couleurs.violet, 0.75)}`,
212    },
213    pastilleBlanche: { flex: 1, borderRadius: 40, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
214    apercu: {
215      width: '100%', aspectRatio: 1, borderRadius: rayon.l, overflow: 'hidden', borderWidth: 1,
216      borderColor: couleurs.bordure, backgroundColor: couleurs.verre,
217    },
218    permission: { alignItems: 'center', gap: espace.m, padding: espace.l },
219    permissionIcone: {
220      width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center',
221      backgroundColor: voile(couleurs.violet, 0.16),
222    },
223    centre: { textAlign: 'center' },
224  });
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
10  import MaladiesPossibles from '../composants/MaladiesPossibles';
11  import { cleResultat } from '../composants/LigneDiagnostic';
12  import PlanAction from '../composants/PlanAction';
13  import { Entree, Verre } from '../composants/Verre';
14  import { useT } from '../i18n';
15  import { vibrer } from '../services/vibration';
16  import { useFiche } from '../services/useFiche';
17  import { useNoms } from '../services/useNoms';
18  import { synchroniser } from '../store/historique';
19  import { couleurs, espace, rayon, styleResultat } from '../theme';
```

Imports.

```javascript
21  const AIDES = {
22    saine: 'saineAide', incertain: 'incertainAide', en_attente: 'attenteAide', refuse: 'refuseAide',
23  };
```

Phrase d'aide selon le résultat.

```javascript
25  export default function Resultat({ route, navigation }) {
26    const t = useT();
27    const dispatch = useDispatch();
28    const { nomMaladie, nomCulture } = useNoms();
29    const { liste, chargement } = useSelector((e) => e.historique);
30    const d = liste.find((x) => x.id === route.params.id);
31    const resultat = d?.resultat;
32    const fiche = useFiche(resultat === 'malade' ? d.maladie?.id : null);
```

Retrouve le diagnostic grâce à l'identifiant reçu, puis sa fiche.

```javascript
33    useEffect(() => {
34      if (resultat === 'saine') vibrer.succes();
35      else if (resultat) vibrer.attention();
36    }, [resultat]);
37    if (!d) return <Ecran><Vide icone="alert-circle-outline" titre={t('introuvable')} /></Ecran>;
```

Vibre selon le résultat. Introuvable : message.

```javascript
39    // Sans réseau, on montre l'avis provisoire calculé par le téléphone.
40    const vu = d.avis && d.resultat === 'en_attente' ? { ...d, ...d.avis } : d;
41    const modele = styleResultat[vu.resultat] ?? styleResultat.incertain;
```

Sans réseau, montre l'avis du téléphone.

```javascript
42    // Plante inconnue de notre modèle : l'IA en ligne prend le relais, sa réponse remplace la carte.
43    const relais = d.resultat === 'incertain' && d.complet_disponible;
44    const aReprendre = (d.resultat === 'incertain' && !relais) || d.resultat === 'refuse';
45    const autrePhoto = () => navigation.navigate('Onglets', { screen: 'Scan' });
46    const signaler = () => navigation.navigate('Signalement', { id: d.id });
```

Décide si Gemini prend le relais et si on conseille une autre photo. Prépare deux déplacements vers d'autres écrans.

```javascript
47    return (
48      <Ecran teinte={modele.couleur}>
49        <Entree>
50          <View style={styles.cadre}>
51            {d.image ? <Image source={{ uri: d.image }} style={StyleSheet.absoluteFill} />
52              : <Ionicons name="leaf" size={90} color={couleurs.bordure} />}
53            <LinearGradient pointerEvents="none" colors={['transparent', 'rgba(7,7,15,0.9)']}
54              locations={[0.45, 1]} style={StyleSheet.absoluteFill} />
55            {!(relais && d.complet) && (
56              <View style={styles.pastille}><Pastille texte={t(cleResultat(vu.resultat))} modele={modele} /></View>
57            )}
58          </View>
59        </Entree>
```

Photo et statut.

```javascript
60        {d.simulation && <Message ton="doute">{t('simulation')}</Message>}
61        {vu !== d && <Message ton="doute">{t('avisProvisoire')}</Message>}
```

Avertit si le résultat est simulé ou provisoire.

```javascript
62        {!relais && (
63          <Entree rang={1}>
64            <Verre teinte={modele.couleur} style={styles.verdict}>
65              <View style={styles.verdictTexte}>
66                <Texte type="titre" style={styles.nom}>
67                  {nomMaladie(vu.maladie) ?? nomCulture(vu.culture) ?? t(cleResultat(vu.resultat))}
68                </Texte>
69                {vu.maladie && <Texte type="petit">{nomCulture(vu.culture)}</Texte>}
70                {AIDES[vu.resultat] && <Texte type="petit">{t(AIDES[vu.resultat])}</Texte>}
71              </View>
72              {vu.confiance != null && vu.resultat !== 'incertain' && (
73                <View accessible accessibilityLabel={t('confiance', { valeur: Math.round(vu.confiance * 100) })}>
74                  <Anneau valeur={vu.confiance} legende={t('confianceCourt')} couleur={modele.couleur} />
75                </View>
76              )}
77            </Verre>
78          </Entree>
79        )}
```

Verdict : nom, culture, aide et anneau de confiance.

```javascript
81        {vu.possibles?.length > 0 && !(relais && d.complet) && (
82          <Entree rang={2}>
83            <MaladiesPossibles maladies={vu.possibles}
84              onFiche={(id) => navigation.navigate('Fiche', { id })} />
85          </Entree>
86        )}
```

Maladies à comparer, si le modèle hésite. Cachées quand Gemini a déjà donné son diagnostic.

```javascript
88        {fiche?.traitements?.length > 0 && (
89          <Entree rang={2}>
90            <PlanAction id={d.id} etapes={fiche.traitements} onControler={autrePhoto}
91              nom={`${nomCulture(d.culture)} : ${nomMaladie(d.maladie)}`} />
92          </Entree>
93        )}
```

Plan d'action, à partir des conseils de la fiche.

```javascript
95        {d.complet_disponible && ['malade', 'saine', 'incertain'].includes(d.resultat) && (
96          <DiagnosticComplet key={d.id} diagnostic={d} onControler={autrePhoto} onSignaler={signaler} />
97        )}
```

Diagnostic complet, si le serveur le propose.

```javascript
 99        <Entree rang={2} style={styles.actions}>
100          {d.resultat === 'en_attente' && (
101            <Bouton icone="cloud-upload" titre={t('envoyerMaintenant')} charge={chargement}
102              onPress={() => dispatch(synchroniser())} />
103          )}
104          {vu.maladie && (
105            <Bouton icone="reader" titre={t('voirFiche')} variante={vu === d ? 'plein' : 'ligne'}
106              onPress={() => navigation.navigate('Fiche', { id: vu.maladie.id })} />
107          )}
108          {d.resultat === 'malade' && (
109            <Bouton variante="ligne" icone="megaphone-outline" titre={t('signalerFoyer')}
110              onPress={signaler} />
111          )}
112          {d.resultat !== 'en_attente' && (
113            <Bouton variante={aReprendre ? 'plein' : 'ligne'} icone="scan" titre={t('autrePhoto')}
114              onPress={autrePhoto} />
115          )}
```

Actions selon la situation : envoyer, voir la fiche, signaler, refaire une photo.

```javascript
116        </Entree>
117        <Texte type="petit" style={styles.note}>{t('avertissement')}</Texte>
118      </Ecran>
119    );
120  }
```

Avertissement permanent.

```javascript
122  const styles = StyleSheet.create({
123    cadre: {
124      width: '100%', aspectRatio: 1.15, borderRadius: rayon.l, overflow: 'hidden', borderWidth: 1,
125      borderColor: couleurs.bordure, backgroundColor: couleurs.verre, alignItems: 'center',
126      justifyContent: 'center',
127    },
128    pastille: { position: 'absolute', bottom: espace.m, start: espace.m },
129    verdict: { flexDirection: 'row', alignItems: 'center', gap: espace.m, padding: espace.l - 4 },
130    verdictTexte: { flex: 1, gap: espace.xs },
131    nom: { fontSize: 24, lineHeight: 31 },
132    actions: { gap: 12 },
133    note: { textAlign: 'center', fontSize: 13 },
134  });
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
 9  import Ecouter from '../composants/Ecouter';
10  import { Entree, Verre } from '../composants/Verre';
11  import { useLangue, useT } from '../i18n';
12  import { useNoms } from '../services/useNoms';
13  import { ecrireReglage, lireReglage } from '../stockage/baseLocale';
14  import { cleFiche } from '../store/historique';
15  import { couleurs, espace, voile } from '../theme';
```

Imports.

```javascript
17  const PARTIES = ['symptomes', 'causes', 'traitements'];
18  const STYLES = {
19    symptomes: ['eye', couleurs.malade], causes: ['bug', couleurs.doute], traitements: ['medkit', couleurs.saine],
20  };
```

Trois parties, avec icône et couleur.

```javascript
22  export default function Fiche({ route }) {
23    const t = useT();
24    const langue = useLangue();
25    const { nomCulture } = useNoms();
26    const { id } = route.params;
27    const administrateur = useSelector((e) => e.session.utilisateur.role === 'administrateur');
28    const [fiche, setFiche] = useState(null);
29    const [horsLigne, setHorsLigne] = useState(false);
30    const [erreur, setErreur] = useState(null);
31    const [textes, setTextes] = useState(null); // non nul pendant une modification
32    const [charge, setCharge] = useState(false);
```

État : fiche, hors ligne, erreur, textes en cours de modification.

```javascript
34    const charger = useCallback(async () => {
35      setErreur(null);
36      const cle = cleFiche(id, langue);
37      try {
38        const recue = await lireFiche(id, langue);
39        setFiche(recue);
40        setHorsLigne(false);
41        await ecrireReglage(cle, recue);
```

Télécharge la fiche et en garde une copie.

```javascript
42      } catch (e) {
43        // Sans réseau, on affiche la dernière version enregistrée si elle existe.
44        const enregistree = await lireReglage(cle);
45        if (enregistree) {
46          setFiche(enregistree);
47          setHorsLigne(true);
48        } else {
49          setErreur(lireErreur(e));
50        }
51      }
52    }, [id, langue]);
53    useEffect(() => { charger(); }, [charger]);
```

Sans réseau, lit la copie. Aucune copie : erreur.

```javascript
55    async function enregistrer() {
56      setCharge(true);
57      setErreur(null);
58      try {
59        const champs = Object.fromEntries(PARTIES.map((p) => [
60          p, textes[p].split('\n').map((l) => l.trim()).filter(Boolean),
61        ]));
62        setFiche(await modifierFiche(id, langue, champs));
63        setTextes(null);
64      } catch (e) {
65        setErreur(lireErreur(e));
66      }
67      setCharge(false);
68    }
```

Enregistre : chaque ligne du texte devient une phrase de la liste.

```javascript
70    if (!fiche) {
71      return <Ecran>{erreur ? <Erreur erreur={erreur} onReessayer={charger} /> : <Squelette />}</Ecran>;
72    }
```

Chargement ou erreur.

```javascript
73    return (
74      <Ecran>
75        <View>
76          <Texte type="petit" poids={600} style={styles.culture}>{nomCulture(fiche.culture)}</Texte>
77          <Texte type="titre">{fiche.nom}</Texte>
78        </View>
79        {horsLigne && <Message>{t('horsLigne')}</Message>}
```

Culture, nom et mention hors ligne.

```javascript
80        {PARTIES.map((partie, rang) => (textes ? (
81          <Champ key={partie} libelle={t(partie)} aide={t('uneParLigne')} multiline
82            value={textes[partie]} onChangeText={(x) => setTextes({ ...textes, [partie]: x })} />
83        ) : (
```

En modification : un champ par partie.

```javascript
 84          <Entree key={partie} rang={rang + 1}>
 85            <Verre style={styles.partie}>
 86              <View style={styles.titre}>
 87                <View style={[styles.icone, { backgroundColor: voile(STYLES[partie][1], 0.16) }]}>
 88                  <Ionicons name={STYLES[partie][0]} size={19} color={STYLES[partie][1]} />
 89                </View>
 90                <Texte type="sousTitre">{t(partie)}</Texte>
 91              </View>
 92              {fiche[partie].map((ligne) => (
 93                <View key={ligne} style={styles.ligne}>
 94                  <View style={[styles.puce, { backgroundColor: STYLES[partie][1] }]} />
 95                  <Texte style={styles.souple}>{ligne}</Texte>
 96                </View>
 97              ))}
 98            </Verre>
 99          </Entree>
100        )))}
```

En lecture : une carte par partie.

```javascript
101        {!textes && (
102          <Ecouter phrases={[fiche.nom, ...PARTIES.flatMap((p) => [t(p), ...fiche[p]])]} />
103        )}
```

Bouton « Écouter » : la voix lit le nom, puis chaque partie.

```javascript
104        <Erreur erreur={erreur} />
105        {administrateur && !horsLigne && (textes ? (
106          <>
107            <Bouton titre={t('enregistrer')} charge={charge} onPress={enregistrer} />
108            <Bouton variante="ligne" titre={t('annuler')} onPress={() => setTextes(null)} />
109          </>
110        ) : (
111          <Bouton variante="ligne" icone="create" titre={t('modifier')} onPress={() => setTextes(
112            Object.fromEntries(PARTIES.map((p) => [p, fiche[p].join('\n')])))} />
113        ))}
114        <Texte type="petit">{t('avertissement')}</Texte>
115      </Ecran>
116    );
117  }
```

Boutons de l'administrateur et avertissement.

```javascript
119  const styles = StyleSheet.create({
120    culture: { color: couleurs.violetClair },
121    partie: { gap: 12, padding: espace.l - 4 },
122    titre: { flexDirection: 'row', alignItems: 'center', gap: 12 },
123    icone: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
124    ligne: { flexDirection: 'row', gap: 12 },
125    puce: { width: 6, height: 6, borderRadius: 3, marginTop: 9 },
126    souple: { flex: 1 },
127  });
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
10  import { Entree, Tactile, VerreFlou } from '../composants/Verre';
11  import { CASABLANCA } from '../config';
12  import { formaterDate, formaterDistance, useLangue, useT } from '../i18n';
13  import { maPosition } from '../services/position';
14  import { evaluerRisque } from '../services/risque';
15  import { useFiche } from '../services/useFiche';
16  import { useNoms } from '../services/useNoms';
17  import { chargerFoyers, deciderFoyer } from '../store/foyers';
18  import { couleurs, espace, HAUTEUR_BARRE, rayon, styleRisque, styleStatut } from '../theme';
19
20  const RAYON_KM = 50;
```

Imports et rayon de recherche : 50 km.

```javascript
22  /** Un chiffre important de la zone. Avec onPress, il mène au foyer concerné. */
23  function Chiffre({ valeur, libelle, couleur, onPress }) {
24    const contenu = (
25      <>
26        <Texte poids={700} numberOfLines={1} style={[styles.valeur, { color: couleur }]}>{valeur}</Texte>
27        <Texte type="petit" numberOfLines={2} style={styles.libelle}>{libelle}</Texte>
28      </>
29    );
30    return onPress
31      ? <Tactile onPress={onPress} accessibilityLabel={`${libelle} : ${valeur}`} style={styles.chiffre}>{contenu}</Tactile>
32      : <View style={styles.chiffre}>{contenu}</View>;
33  }
```

Une case avec un chiffre important. Avec `onPress`, elle devient un bouton.

```javascript
35  /** Situation de la zone : niveau de risque, chiffres, maladie dominante et conseil. */
36  function Situation({ foyers, onFoyer, onScanner }) {
37    const t = useT();
38    const langue = useLangue();
39    const { nomMaladie } = useNoms();
40    const { niveau, proche, dominante, confirmes, nonConfirmes } = evaluerRisque(foyers);
```

Demande à `evaluerRisque` de résumer la zone.

```javascript
41    return (
42      <View style={styles.situation}>
43        <Pastille texte={t(`risque_${niveau}`)} modele={styleRisque[niveau]} />
44        {proche && (
45          <View style={styles.chiffres}>
46            <Chiffre valeur={confirmes} libelle={t('foyersConfirmes')} couleur={couleurs.malade} />
47            <Chiffre valeur={nonConfirmes} libelle={t('foyersAVerifier')} couleur={couleurs.doute} />
48            <Chiffre valeur={formaterDistance(proche.distance_m, langue)} libelle={t('plusProche')}
49              couleur={couleurs.cyan} onPress={() => onFoyer(proche.id)} />
50          </View>
51        )}
52        {dominante && (
53          <Texte type="petit">
54            {t('maladieDominante', { maladie: nomMaladie(dominante.maladie), total: dominante.total })}
55          </Texte>
56        )}
57        <Texte>{t(`conseil_${niveau}`)}</Texte>
58        <Bouton icone="scan" titre={t('controlerPlants')} onPress={onScanner} />
59      </View>
60    );
61  }
```

Niveau de risque, trois chiffres, maladie la plus signalée, conseil et bouton pour contrôler ses plants.

```javascript
63  function DetailFoyer({ foyer, avecDistance, onFermer, onFiche }) {
64    const t = useT();
65    const langue = useLangue();
66    const dispatch = useDispatch();
67    const role = useSelector((e) => e.session.utilisateur.role);
68    const { nomMaladie } = useNoms();
69    const fiche = useFiche(foyer.maladie.id);
70    const [charge, setCharge] = useState(null);
71    const [erreur, setErreur] = useState(null);
```

Panneau d'un foyer, avec la fiche de sa maladie.

```javascript
73    async function decider(statut) {
74      setCharge(statut);
75      setErreur(null);
76      const resultat = await dispatch(deciderFoyer({ id: foyer.id, statut }));
77      setCharge(null);
78      if (resultat.error) setErreur(resultat.payload);
79      else if (statut === 'rejete') onFermer();
80    }
```

Envoie la décision. Un foyer rejeté ferme le panneau.

```javascript
 82    return (
 83      <ScrollView style={styles.defile} contentContainerStyle={styles.detail}>
 84        <View style={styles.entete}>
 85          <Pastille texte={t(`statut_${foyer.statut}`)} modele={styleStatut[foyer.statut]} />
 86          <BoutonIcone icone="close" libelle={t('fermer')} onPress={onFermer} />
 87        </View>
 88        <Texte type="sousTitre">{nomMaladie(foyer.maladie)}</Texte>
 89        <Texte type="petit">
 90          {avecDistance
 91            && `${t('aDistance', { distance: formaterDistance(foyer.distance_m, langue) })} · `}
 92          {formaterDate(foyer.date, langue)}
 93          {foyer.est_le_mien && ` · ${t('votreSignalement')}`}
 94        </Texte>
 95        {!!foyer.commentaire && <Texte>{foyer.commentaire}</Texte>}
 96        {fiche && [['aSurveiller', 'symptomes', couleurs.malade], ['gestesUtiles', 'traitements', couleurs.saine]]
 97          .map(([titre, partie, couleur]) => (
 98            <View key={partie} style={styles.conseils}>
 99              <Texte type="petit" poids={600} style={{ color: couleur }}>{t(titre)}</Texte>
100              {fiche[partie].slice(0, 2).map((ligne) => <Texte key={ligne} type="petit">{`• ${ligne}`}</Texte>)}
101            </View>
102          ))}
103        <Bouton variante="ligne" icone="reader" titre={t('voirFiche')} onPress={() => onFiche(foyer.maladie.id)} />
104        <Erreur erreur={erreur} />
```

Statut, maladie, distance, date, commentaire, deux signes à surveiller, deux gestes utiles et lien vers la fiche.

```javascript
105        {role !== 'agriculteur' && (
106          <View style={styles.boutons}>
107            {foyer.statut !== 'confirme' && (
108              <View style={styles.large}>
109                <Bouton icone="checkmark" titre={t('confirmer')} charge={charge === 'confirme'}
110                  onPress={() => decider('confirme')} />
111              </View>
112            )}
113            <View style={styles.moitie}>
114              <Bouton variante="danger" titre={t('rejeter')} charge={charge === 'rejete'}
115                onPress={() => decider('rejete')} />
116            </View>
117          </View>
118        )}
119      </ScrollView>
120    );
121  }
```

Boutons, cachés aux agriculteurs. Le serveur vérifie aussi ce droit : cacher un bouton ne protège rien.

```javascript
123  export default function CarteFoyers({ route, navigation }) {
124    const t = useT();
125    const langue = useLangue();
126    const dispatch = useDispatch();
127    const visible = useIsFocused();
128    const { top, bottom } = useSafeAreaInsets();
129    const { foyers, chargement, erreur } = useSelector((e) => e.foyers);
130    const { latitude, longitude } = useSelector((e) => e.session.utilisateur);
131    const demande = route.params?.position; // foyer ouvert depuis une alerte
132    const [centre, setCentre] = useState(
133      demande ?? (latitude != null ? { latitude, longitude } : CASABLANCA));
```

Lit l'état. Le centre vient de l'alerte, sinon de la zone, sinon de Casablanca.

```javascript
134    const vue = useRef(centre); // centre actuel de la carte, après un déplacement
135    const [maladies, setMaladies] = useState([]);
136    const [maladieId, setMaladieId] = useState(null);
137    const [choisi, setChoisi] = useState(route.params?.foyerId ?? null);
138    const [replie, setReplie] = useState(false); // panneau réduit, pour voir toute la carte
139    const [erreurPosition, setErreurPosition] = useState(null);
```

`useRef` garde le centre actuel **sans** redessiner l'écran. `replie` réduit le panneau.

```javascript
141    useEffect(() => {
142      if (!demande) return;
143      setCentre(demande);
144      setChoisi(route.params.foyerId);
145      setMaladieId(null);
146    }, [demande, route.params?.foyerId]);
147
148    useEffect(() => {
149      listerMaladies(langue).then(setMaladies, () => {}); // sans la liste, la carte marche quand même
150    }, [langue]);
```

Réagit à une nouvelle alerte ouverte ; charge la liste des maladies.

```javascript
152    const chercher = useCallback(() => {
153      dispatch(chargerFoyers({ ...centre, rayon_km: RAYON_KM, maladie_id: maladieId ?? undefined }));
154    }, [dispatch, centre, maladieId]);
155    useEffect(() => { if (visible) chercher(); }, [visible, chercher]);
```

Cherche les foyers quand la carte devient visible ou change.

```javascript
157    async function allerAMaPosition() {
158      setErreurPosition(null);
159      try {
160        setCentre(await maPosition());
161      } catch (e) {
162        setErreurPosition(e);
163      }
164    }
165    const suivre = useCallback((position) => { vue.current = position; }, []);
```

Va à ma position ; suit les déplacements.

```javascript
167    const foyer = foyers.find((f) => f.id === choisi);
168    const filtres = [
169      { valeur: null, titre: t('toutesMaladies') },
170      ...maladies.map((m) => ({ valeur: m.id, titre: m.nom })),
171    ];
172    const compte = foyers.length
173      ? t('nombreFoyers', { nombre: foyers.length, rayon: RAYON_KM })
174      : t('aucunFoyer', { rayon: RAYON_KM });
```

Foyer choisi, liste des filtres et texte du compte.

```javascript
175    return (
176      <View style={styles.plein}>
177        <Carte donnees={{ centre, marque: centre, rayonKm: RAYON_KM, foyers, zoom: demande ? 13 : 9 }}
178          onFoyer={setChoisi} onCentre={suivre} margeHaut={top + 76} />
179        <View pointerEvents="box-none" style={[styles.haut, { paddingTop: top + espace.s }]}>
180          <VerreFlou style={styles.filtres}>
181            <Choix options={filtres} valeur={maladieId} onChange={setMaladieId} />
182          </VerreFlou>
183          <Erreur erreur={erreurPosition ?? erreur} onReessayer={erreur && chercher} />
184        </View>
```

Carte et filtres.

```javascript
185        <Entree key={foyer?.id ?? 'resume'}
186          pointerEvents="box-none" style={[styles.bas, { bottom: bottom + HAUTEUR_BARRE + espace.l }]}>
187          <VerreFlou style={styles.panneau}>
188            {foyer ? (
189              // Depuis une alerte, la carte est centrée sur le foyer : la distance vaudrait 0.
190              <DetailFoyer foyer={foyer} avecDistance={centre !== demande} onFermer={() => setChoisi(null)}
191                onFiche={(id) => navigation.navigate('Fiche', { id })} />
192            ) : (
```

Panneau du foyer choisi.

```javascript
193              <ScrollView style={styles.defile}>
194                <View style={styles.resume}>
195                  <View style={styles.moitie}>
196                    <Texte poids={600}>{t('autourDeVous')}</Texte>
197                    <Texte type="petit">{chargement ? '…' : erreur ? '–' : compte}</Texte>
198                  </View>
199                  <BoutonIcone icone="search" libelle={t('chercherIci')}
200                    onPress={() => setCentre({ ...vue.current })} />
201                  <BoutonIcone icone="locate" libelle={t('maPosition')} onPress={allerAMaPosition} />
202                  <BoutonIcone icone={replie ? 'chevron-up' : 'chevron-down'}
203                    libelle={t(replie ? 'voirDetails' : 'reduire')} onPress={() => setReplie(!replie)} />
204                </View>
```

Sinon le résumé, avec « Chercher ici », « Ma position » et la flèche qui réduit.

```javascript
205                {/* Sans réponse du serveur, on n'annonce surtout pas un risque faible. */}
206                {!chargement && !erreur && !replie && (
207                  <Situation foyers={foyers} onFoyer={setChoisi} onScanner={() => navigation.navigate('Scan')} />
208                )}
209              </ScrollView>
210            )}
211          </VerreFlou>
212        </Entree>
213      </View>
214    );
215  }
```

La situation de la zone. Si le serveur n'a pas répondu, on n'affiche rien : annoncer un risque faible serait faux.

```javascript
217  const styles = StyleSheet.create({
218    plein: { flex: 1, backgroundColor: couleurs.fond },
219    haut: { position: 'absolute', top: 0, start: 0, end: 0, paddingHorizontal: espace.m, gap: espace.s },
220    filtres: { paddingHorizontal: espace.s, paddingVertical: 6 },
221    bas: { position: 'absolute', start: espace.m, end: espace.m, alignItems: 'center' },
222    panneau: { width: '100%', maxWidth: 480, borderRadius: rayon.l },
223    resume: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: espace.m },
224    situation: { gap: 10, paddingHorizontal: espace.m, paddingBottom: espace.m },
225    chiffres: { flexDirection: 'row', gap: espace.s },
226    chiffre: {
227      flex: 1, padding: 10, borderRadius: rayon.s, borderWidth: 1, borderColor: couleurs.bordure,
228      backgroundColor: couleurs.verre,
229    },
230    valeur: { fontSize: 20, lineHeight: 27 },
231    libelle: { fontSize: 12, lineHeight: 16 },
232    conseils: { gap: 2 },
233    defile: { maxHeight: 340, flexGrow: 0 },
234    detail: { padding: espace.m + 4, gap: 10 },
235    entete: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
236    boutons: { flexDirection: 'row', gap: 10, marginTop: espace.xs },
237    large: { flex: 1.7 },
238    moitie: { flex: 1 },
239  });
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
