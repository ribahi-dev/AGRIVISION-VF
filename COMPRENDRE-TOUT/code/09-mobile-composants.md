# Code 9 : les composants réutilisables

Un **composant** est une brique d'écran : un bouton, une carte, une ligne. On l'écrit une fois, on l'utilise partout.

**Lire un composant :** la fonction reçoit des *props* (ses réglages) et renvoie du JSX (ce qui s'affiche). En bas, `StyleSheet.create` contient l'apparence.

**Styles que vous verrez partout :** `flex: 1` prend toute la place libre ; `flexDirection: 'row'` aligne côte à côte ; `alignItems` et `justifyContent` alignent ; `gap` espace les enfants ; `padding` espace à l'intérieur, `margin` à l'extérieur ; `position: 'absolute'` pose un élément par-dessus les autres ; `start` et `end` remplacent gauche et droite, et s'inversent en arabe.

## Fichiers de cette partie

- [mobile/src/composants/base.js](#f-mobile-src-composants-base-js)
- [mobile/src/composants/Verre.js](#f-mobile-src-composants-verre-js)
- [mobile/src/composants/Fond.js](#f-mobile-src-composants-fond-js)
- [mobile/src/composants/Logo.js](#f-mobile-src-composants-logo-js)
- [mobile/src/composants/EnTete.js](#f-mobile-src-composants-entete-js)
- [mobile/src/composants/BarreOnglets.js](#f-mobile-src-composants-barreonglets-js)
- [mobile/src/composants/Anneau.js](#f-mobile-src-composants-anneau-js)
- [mobile/src/composants/Liste.js](#f-mobile-src-composants-liste-js)
- [mobile/src/composants/LigneDiagnostic.js](#f-mobile-src-composants-lignediagnostic-js)
- [mobile/src/composants/LigneAlerte.js](#f-mobile-src-composants-lignealerte-js)
- [mobile/src/composants/ChoixLangue.js](#f-mobile-src-composants-choixlangue-js)
- [mobile/src/composants/ReglageServeur.js](#f-mobile-src-composants-reglageserveur-js)
- [mobile/src/composants/DiagnosticComplet.js](#f-mobile-src-composants-diagnosticcomplet-js)
- [mobile/src/composants/useCarte.js](#f-mobile-src-composants-usecarte-js)
- [mobile/src/composants/Carte.js](#f-mobile-src-composants-carte-js)
- [mobile/src/composants/Carte.web.js](#f-mobile-src-composants-carte-web-js)
- [mobile/src/composants/pageCarte.js](#f-mobile-src-composants-pagecarte-js)
- [mobile/src/composants/Ecouter.js](#f-mobile-src-composants-ecouter-js)
- [mobile/src/composants/PlanAction.js](#f-mobile-src-composants-planaction-js)
- [mobile/src/composants/MeteoPlantes.js](#f-mobile-src-composants-meteoplantes-js)
- [mobile/src/composants/LigneSuivi.js](#f-mobile-src-composants-lignesuivi-js)
- [mobile/src/composants/MaladiesPossibles.js](#f-mobile-src-composants-maladiespossibles-js)

<a id="f-mobile-src-composants-base-js"></a>

## `mobile/src/composants/base.js`

**Rôle.** La boîte à outils : texte, bouton, champ, message… Presque tous les écrans l'utilisent.

```javascript
 1  // Petits composants réutilisés par tous les écrans.
 2  import Ionicons from '@expo/vector-icons/Ionicons';
 3  import { LinearGradient } from 'expo-linear-gradient';
 4  import { useEffect, useState } from 'react';
 5  import {
 6    ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View,
 7  } from 'react-native';
 8  import Animated, {
 9    interpolateColor, useAnimatedStyle, useSharedValue, withRepeat, withTiming,
10  } from 'react-native-reanimated';
11  import { useSafeAreaInsets } from 'react-native-safe-area-context';
12
13  import { cleErreur, useLangue, useT } from '../i18n';
14  import {
15    couleurs, degrades, espace, HAUTEUR_BARRE, HAUTEUR_ENTETE, police, rayon, taille, voile,
16  } from '../theme';
17  import Fond from './Fond';
18  import { Entree, Tactile, Verre } from './Verre';
```

Imports.

```javascript
20  /** Place à laisser en haut et en bas. onglet : l'écran passe sous la barre flottante. */
21  export function useMarges(onglet) {
22    const { top, bottom } = useSafeAreaInsets();
23    return {
24      paddingTop: top + (onglet ? espace.m : HAUTEUR_ENTETE + espace.m),
25      paddingBottom: bottom + (onglet ? HAUTEUR_BARRE + espace.xl : espace.l),
26    };
27  }
```

Calcule l'espace à laisser sous l'en-tête et au-dessus de la barre d'onglets.

```javascript
29  /** Fond commun, défilement et clavier qui ne cache pas les champs. */
30  export function Ecran({ children, rafraichissement, onglet, teinte }) {
31    const marges = useMarges(onglet);
32    return (
33      <View style={styles.plein}>
34        <Fond teinte={teinte} />
35        <KeyboardAvoidingView style={styles.plein} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
```

`Ecran` : fond commun, et clavier qui ne cache pas les champs.

```javascript
36          <ScrollView contentContainerStyle={[styles.contenu, marges]} refreshControl={rafraichissement}
37            keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
38            {/* Sur tablette, le contenu reste à une largeur lisible. */}
39            <View style={styles.colonne}>{children}</View>
40          </ScrollView>
41        </KeyboardAvoidingView>
42      </View>
43    );
44  }
```

Zone qui défile, avec une largeur maximale sur tablette. `children` est ce qu'on place entre `<Ecran>` et `</Ecran>`.

```javascript
46  // Calculé ici : une animation ne peut pas appeler une fonction ordinaire comme voile().
47  const CHAMP_ACTIF = voile(couleurs.violet, 0.14);
48  const POIDS = { titre: 700, sousTitre: 600, geant: 700 };
```

Couleur calculée d'avance et épaisseur par type de texte.

```javascript
50  export function Texte({ style, type = 'normal', poids = POIDS[type] ?? 400, ...props }) {
51    const langue = useLangue();
52    // Le resserrement des grands titres casserait les liaisons entre lettres arabes.
53    const serre = langue === 'fr' && (type === 'titre' || type === 'geant') && styles.serre;
54    return (
55      <Text style={[styles.texte, langue === 'ar' && styles.arabe, styles[type], serre, { fontFamily: police(langue, poids) }, style]}
56        {...props} />
57    );
58  }
```

`Texte` choisit police, taille et sens de lecture. Tous les textes de l'application passent par lui.

```javascript
60  /** Rond en verre avec une icône. */
61  export function BoutonIcone({ icone, libelle, onPress, actif, style }) {
62    return (
63      <Tactile accessibilityLabel={libelle} onPress={onPress} enfonce={0.9} hitSlop={6}
64        style={[styles.rond, actif && styles.rondActif, style]}>
65        <Ionicons name={icone} size={21} color={actif ? couleurs.fond : couleurs.texte} />
66      </Tactile>
67    );
68  }
```

Bouton rond avec une icône. `accessibilityLabel` est lu à voix haute aux personnes aveugles.

```javascript
70  export function Bouton({ titre, onPress, icone, variante = 'plein', charge, inactif }) {
71    const plein = variante === 'plein';
72    const couleur = variante === 'danger' ? couleurs.malade : couleurs.texte;
73    const bloque = charge || inactif;
74    return (
```

`Bouton` : trois variantes, et blocage pendant un chargement.

```javascript
75      <Tactile
76        accessibilityState={{ disabled: Boolean(bloque), busy: Boolean(charge) }}
77        disabled={bloque} onPress={onPress}
78        style={[
79          styles.bouton, plein ? styles.boutonPlein : styles.boutonVerre,
80          variante === 'danger' && styles.boutonDanger, inactif && { opacity: 0.45 },
81        ]}>
```

Annonce son état et choisit son style.

```javascript
82        {plein && (
83          <LinearGradient colors={degrades.principal} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
84            style={styles.boutonFond} />
85        )}
86        {charge ? <ActivityIndicator color={couleur} />
87          : icone && <Ionicons name={icone} size={20} color={couleur} />}
88        <Texte poids={600} style={[styles.boutonTexte, { color: couleur }]}>{titre}</Texte>
89      </Tactile>
90    );
91  }
```

Dégradé, puis roue d'attente ou icône, puis titre.

```javascript
93  /** Champ de saisie : le bord s'illumine quand on écrit. */
94  export function Champ({ libelle, aide, erreur, style, icone, secret, onFocus, onBlur, ...props }) {
95    const t = useT();
96    const langue = useLangue();
97    const [visible, setVisible] = useState(false);
98    const actif = useSharedValue(0);
```

`Champ` : état « mot de passe visible » et animation du bord.

```javascript
 99    const cadre = useAnimatedStyle(() => ({
100      borderColor: erreur ? couleurs.malade
101        : interpolateColor(actif.value, [0, 1], [couleurs.bordure, couleurs.violetClair]),
102      backgroundColor: interpolateColor(
103        actif.value, [0, 1], [couleurs.verre, CHAMP_ACTIF]),
104    }), [erreur]);
```

La couleur du bord glisse vers le violet, ou devient rouge en cas d'erreur.

```javascript
105    return (
106      <View style={styles.champ}>
107        <Texte type="petit" poids={500}>{libelle}</Texte>
108        <Animated.View style={[styles.cadre, cadre]}>
109          {icone && <Ionicons name={icone} size={19} color={couleurs.texteDoux} />}
110          <TextInput
111            accessibilityLabel={libelle} placeholderTextColor={couleurs.texteDoux}
112            selectionColor={couleurs.violet} cursorColor={couleurs.cyan} keyboardAppearance="dark"
113            secureTextEntry={secret && !visible}
114            onFocus={(e) => { actif.set(withTiming(1, { duration: 180 })); onFocus?.(e); }}
115            onBlur={(e) => { actif.set(withTiming(0, { duration: 180 })); onBlur?.(e); }}
```

Libellé, icône et zone de saisie. `onFocus` : on entre dans le champ ; `onBlur` : on en sort.

```javascript
116            style={[
117              styles.saisie, { fontFamily: police(langue), textAlign: langue === 'ar' ? 'right' : 'left' },
118              props.multiline && styles.saisieHaute, style,
119            ]} {...props} />
```

Police et alignement selon la langue.

```javascript
120          {secret && (
121            <Tactile enfonce={0.9} hitSlop={12} onPress={() => setVisible(!visible)}
122              accessibilityLabel={t(visible ? 'masquerMotDePasse' : 'afficherMotDePasse')}>
123              <Ionicons name={visible ? 'eye-off-outline' : 'eye-outline'} size={20}
124                color={couleurs.texteDoux} />
125            </Tactile>
126          )}
127        </Animated.View>
```

L'œil qui montre ou cache le mot de passe.

```javascript
128        {erreur ? <Texte type="petit" style={{ color: couleurs.malade }}>{erreur}</Texte>
129          : aide ? <Texte type="petit">{aide}</Texte> : null}
130      </View>
131    );
132  }
```

Affiche l'erreur, sinon l'aide.

```javascript
134  const TONS = {
135    info: [couleurs.cyan, 'information-circle'],
136    succes: [couleurs.saine, 'checkmark-circle'],
137    doute: [couleurs.doute, 'warning'],
138    erreur: [couleurs.malade, 'alert-circle'],
139  };
```

Couleur et icône des quatre tons.

```javascript
141  export function Message({ ton = 'info', children }) {
142    const [couleur, icone] = TONS[ton];
143    return (
144      <View accessibilityRole="alert"
145        style={[styles.message, { backgroundColor: voile(couleur, 0.11), borderColor: voile(couleur, 0.32) }]}>
146        <Ionicons name={icone} size={20} color={couleur} />
147        <Texte style={styles.messageTexte}>{children}</Texte>
148      </View>
149    );
150  }
```

Encadré de message.

```javascript
152  /** Message d'erreur traduit, avec un bouton pour réessayer si c'est utile. */
153  export function Erreur({ erreur, onReessayer }) {
154    const t = useT();
155    if (!erreur) return null;
156    return (
157      <Entree style={{ gap: espace.s }}>
158        <Message ton="erreur">{t(cleErreur(erreur))}</Message>
159        {onReessayer && (
160          <Bouton variante="ligne" icone="refresh" titre={t('reessayer')} onPress={onReessayer} />
161        )}
162      </Entree>
163    );
164  }
```

Erreur traduite, avec un bouton « Réessayer » si une action est donnée.

```javascript
166  export function Vide({ icone, titre, aide }) {
167    return (
168      <Verre style={styles.vide}>
169        <View style={styles.videIcone}><Ionicons name={icone} size={30} color={couleurs.violetClair} /></View>
170        <Texte poids={600} style={styles.centre}>{titre}</Texte>
171        {aide && <Texte type="petit" style={styles.centre}>{aide}</Texte>}
172      </Verre>
173    );
174  }
```

Écran vide : icône, titre et aide.

```javascript
176  /** Formes grises qui respirent pendant un chargement : l'écran garde sa mise en page. */
177  export function Squelette({ hauteurs = [120, 84, 84] }) {
178    const lueur = useSharedValue(0.45);
179    useEffect(() => { lueur.set(withRepeat(withTiming(1, { duration: 850 }), -1, true)); }, [lueur]);
180    const anime = useAnimatedStyle(() => ({ opacity: lueur.value }));
181    return (
182      <Animated.View accessibilityRole="progressbar" style={[{ gap: espace.m }, anime]}>
183        {hauteurs.map((height, i) => <View key={i} style={[styles.squelette, { height }]} />)}
184      </Animated.View>
185    );
186  }
```

Formes grises pendant un chargement.

```javascript
188  export function Attente() {
189    return (
190      <View style={styles.attente}>
191        <Fond />
192        <ActivityIndicator size="large" color={couleurs.violetClair} />
193      </View>
194    );
195  }
```

Écran d'attente du démarrage.

```javascript
197  export function Pastille({ texte, modele }) {
198    return (
199      <View style={[styles.pastille, { backgroundColor: modele.fond, borderColor: voile(modele.couleur, 0.34) }]}>
200        <Ionicons name={modele.icone} size={14} color={modele.couleur} />
201        <Texte type="petit" poids={600} style={{ color: modele.couleur }}>{texte}</Texte>
202      </View>
203    );
204  }
```

Petite étiquette de statut, avec un mot **et** une icône.

```javascript
206  /** Rangée de choix : un seul est actif. */
207  export function Choix({ options, valeur, onChange }) {
208    return (
209      <ScrollView horizontal showsHorizontalScrollIndicator={false}
210        contentContainerStyle={styles.choix} style={styles.choixZone}>
211        {options.map((o) => {
212          const actif = o.valeur === valeur;
213          return (
214            <Tactile
215              key={String(o.valeur)} accessibilityState={{ selected: actif }} vibration="choix"
```

Rangée de choix : parcourt les options et repère celle qui est active.

```javascript
216              onPress={() => onChange(o.valeur)} style={[styles.option, actif && styles.optionActive]}>
217              <Texte type="petit" poids={600} style={{ color: actif ? couleurs.fond : couleurs.texte }}>
218                {o.titre}
219              </Texte>
220            </Tactile>
221          );
222        })}
223      </ScrollView>
224    );
225  }
```

Prévient l'écran du choix avec `onChange`.

```javascript
227  /** Titre d'une partie de l'écran, avec un lien facultatif. */
228  export function TitrePartie({ titre, lien, onLien }) {
229    return (
230      <View style={styles.titrePartie}>
231        <Texte type="sousTitre" accessibilityRole="header" style={styles.souple}>{titre}</Texte>
232        {lien && (
233          <Tactile onPress={onLien} hitSlop={12}>
234            <Texte type="petit" poids={600} style={{ color: couleurs.violetClair }}>{lien}</Texte>
235          </Tactile>
236        )}
237      </View>
238    );
239  }
```

Titre d'une partie, avec un lien facultatif.

```javascript
241  const styles = StyleSheet.create({
242    plein: { flex: 1, backgroundColor: 'transparent' },
243    contenu: { flexGrow: 1, paddingHorizontal: espace.m + 4 },
244    colonne: { width: '100%', maxWidth: 640, alignSelf: 'center', gap: espace.m, flexGrow: 1 },
245    texte: { color: couleurs.texte, fontSize: taille.normal, lineHeight: 24 },
246    normal: {},
247    petit: { color: couleurs.texteDoux, fontSize: taille.petit, lineHeight: 20 },
248    titre: { fontSize: taille.titre, lineHeight: 38 },
249    geant: { fontSize: taille.geant, lineHeight: 48 },
250    sousTitre: { fontSize: taille.sousTitre, lineHeight: 26 },
251    arabe: { writingDirection: 'rtl' },
252    serre: { letterSpacing: -0.7 },
```

Styles : page, colonne et textes.

```javascript
253    rond: {
254      width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
255      backgroundColor: couleurs.verreFort, borderWidth: 1, borderColor: couleurs.bordure,
256    },
257    rondActif: { backgroundColor: couleurs.texte },
258    bouton: {
259      minHeight: 56, borderRadius: rayon.m, paddingHorizontal: espace.m, paddingVertical: espace.s,
260      flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
261    },
262    boutonPlein: { boxShadow: `0 10px 28px ${voile(couleurs.violet, 0.38)}` },
263    boutonFond: {
264      position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, borderRadius: rayon.m, borderWidth: 1,
265      borderColor: 'rgba(255,255,255,0.22)',
266    },
267    boutonVerre: { backgroundColor: couleurs.verreFort, borderWidth: 1, borderColor: couleurs.bordure },
268    boutonDanger: {
269      backgroundColor: voile(couleurs.malade, 0.1), borderColor: voile(couleurs.malade, 0.36),
270    },
271    boutonTexte: { textAlign: 'center', flexShrink: 1 },
```

Styles : boutons.

```javascript
272    champ: { gap: 6 },
273    cadre: {
274      flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: rayon.s + 2,
275      paddingHorizontal: espace.m,
276    },
277    saisie: {
278      flex: 1, minWidth: 0, minHeight: 54, paddingVertical: espace.s, fontSize: taille.normal,
279      color: couleurs.texte, outlineStyle: 'none',
280    },
281    saisieHaute: { minHeight: 110, textAlignVertical: 'top', paddingTop: espace.m },
282    message: {
283      flexDirection: 'row', gap: 10, padding: 14, borderRadius: rayon.s + 2, borderWidth: 1,
284      alignItems: 'flex-start',
285    },
286    messageTexte: { flex: 1, fontSize: 15, lineHeight: 21 },
```

Styles : champs et messages.

```javascript
287    vide: { alignItems: 'center', gap: espace.s, padding: espace.l },
288    videIcone: {
289      width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center',
290      backgroundColor: voile(couleurs.violet, 0.16), marginBottom: espace.xs,
291    },
292    centre: { textAlign: 'center' },
293    souple: { flex: 1 },
294    squelette: {
295      borderRadius: rayon.m, backgroundColor: couleurs.verre, borderWidth: 1, borderColor: couleurs.bordure,
296    },
297    attente: { flex: 1, alignItems: 'center', justifyContent: 'center' },
298    pastille: {
299      flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 5,
300      paddingHorizontal: 10, paddingVertical: 3, borderRadius: rayon.rond, borderWidth: 1,
301    },
```

Styles : vide, squelette, attente et pastille.

```javascript
302    choixZone: { flexGrow: 0 },
303    choix: { gap: espace.s, paddingVertical: 2 },
304    option: {
305      minHeight: 44, justifyContent: 'center', paddingHorizontal: espace.m, borderRadius: rayon.rond,
306      borderWidth: 1, borderColor: couleurs.bordure, backgroundColor: couleurs.verreFort,
307    },
308    optionActive: { backgroundColor: couleurs.texte, borderColor: couleurs.texte },
309    titrePartie: { flexDirection: 'row', alignItems: 'center', gap: espace.s, marginTop: espace.s },
310  });
```

Styles : choix et titres.

<a id="f-mobile-src-composants-verre-js"></a>

## `mobile/src/composants/Verre.js`

**Rôle.** L'effet verre et les animations de base.

```javascript
 1  // Les surfaces : carte en verre et zone tactile animée.
 2  import { BlurView } from 'expo-blur';
 3  import { LinearGradient } from 'expo-linear-gradient';
 4  import { useEffect } from 'react';
 5  import { Pressable, StyleSheet, View } from 'react-native';
 6  import Animated, {
 7    useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring,
 8  } from 'react-native-reanimated';
 9
10  import { vibrer } from '../services/vibration';
11  import { couleurs, espace, rayon, voile } from '../theme';
```

Imports.

```javascript
13  const PressableAnime = Animated.createAnimatedComponent(Pressable);
14  const ENTREE = { damping: 20, stiffness: 140 };
15  const RESSORT = { damping: 18, stiffness: 320, mass: 0.6 };
```

Zone tactile animée et réglages des ressorts : `stiffness` = raideur, `damping` = freinage.

```javascript
17  /** Bouton de base : il s'enfonce légèrement sous le doigt et vibre. */
18  export function Tactile({ style, onPress, enfonce = 0.97, vibration = 'touche', ...props }) {
19    const echelle = useSharedValue(1);
20    const anime = useAnimatedStyle(() => ({ transform: [{ scale: echelle.value }] }));
```

`Tactile` : `useSharedValue` est une valeur lue directement par le moteur d'animation, ce qui reste fluide.

```javascript
21    return (
22      <PressableAnime
23        accessibilityRole="button"
24        onPressIn={() => { echelle.set(withSpring(enfonce, RESSORT)); }}
25        onPressOut={() => { echelle.set(withSpring(1, RESSORT)); }}
26        onPress={onPress && (() => { vibrer[vibration](); onPress(); })}
27        style={[style, anime]} {...props} />
28    );
29  }
```

Rétrécit au toucher, revient au relâchement, vibre, puis appelle l'action.

```javascript
31  /** Lumière qui accroche le bord supérieur, comme sur une vraie plaque de verre. */
32  export function Reflet({ teinte }) {
33    return (
34      <>
35        <LinearGradient pointerEvents="none" style={StyleSheet.absoluteFill}
36          colors={[teinte ? voile(teinte, 0.24) : couleurs.verreFort, 'rgba(168,158,255,0.015)']}
37          start={{ x: 0, y: 0 }} end={{ x: 0.9, y: 1 }} />
38        <LinearGradient pointerEvents="none" style={styles.reflet}
39          colors={['transparent', couleurs.reflet, 'transparent']}
40          start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} />
41      </>
42    );
43  }
```

Deux dégradés imitent la lumière sur le verre.

```javascript
45  /** Carte en verre. Avec onPress, elle devient tactile. */
46  export function Verre({ children, style, teinte, onPress, ...props }) {
47    const contenu = <><Reflet teinte={teinte} />{children}</>;
48    const styleCarte = [styles.carte, teinte && { borderColor: voile(teinte, 0.34) }, style];
49    if (onPress) return <Tactile onPress={onPress} style={styleCarte} {...props}>{contenu}</Tactile>;
50    return <View style={styleCarte} {...props}>{contenu}</View>;
51  }
```

Carte en verre. Si on lui donne `onPress`, elle devient un bouton.

```javascript
53  /** Verre dépoli posé au-dessus d'une carte ou d'une liste qui défile. */
54  export function VerreFlou({ children, style, ...props }) {
55    return (
56      <View style={[styles.flou, style]} {...props}>
57        <BlurView intensity={42} tint="dark" style={StyleSheet.absoluteFill} />
58        <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.teinte]} />
59        <Reflet />
60        {children}
61      </View>
62    );
63  }
```

Verre qui floute ce qui passe derrière.

```javascript
65  /** Fait entrer un bloc en douceur. rang : décalage entre les blocs d'un même écran. */
66  export function Entree({ rang = 0, children, style, ...props }) {
67    // Certains téléphones coupent les animations : le bloc est alors visible tout de suite.
68    const sansAnimation = useReducedMotion();
69    const place = useSharedValue(sansAnimation ? 1 : 0);
```

`Entree` fait apparaître un bloc. Respecte le réglage « réduire les animations ».

```javascript
70    useEffect(() => {
71      if (!sansAnimation) place.set(withDelay(Math.min(rang, 8) * 60, withSpring(1, ENTREE)));
72    }, [place, rang, sansAnimation]);
73    const anime = useAnimatedStyle(() => ({
74      opacity: Math.min(1, place.value), transform: [{ translateY: (1 - place.value) * 24 }],
75    }));
76    return <Animated.View style={[style, anime]} {...props}>{children}</Animated.View>;
77  }
```

Décale chaque bloc de 60 ms selon son rang : effet de cascade.

```javascript
79  const styles = StyleSheet.create({
80    carte: {
81      borderRadius: rayon.m, borderWidth: 1, borderColor: couleurs.bordure, padding: espace.m,
82      backgroundColor: couleurs.verre, overflow: 'hidden',
83    },
84    reflet: { position: 'absolute', top: 0, start: 0, end: 0, height: 1 },
85    flou: {
86      borderWidth: 1, borderColor: couleurs.bordure, overflow: 'hidden', borderRadius: rayon.l,
87    },
88    teinte: { backgroundColor: couleurs.verreOpaque },
89  });
```

Styles.

<a id="f-mobile-src-composants-fond-js"></a>

## `mobile/src/composants/Fond.js`

**Rôle.** Le fond avec ses deux halos.

```javascript
 1  // Fond de tous les écrans : deux halos violet et cyan qui dérivent lentement.
 2  import { useEffect, useId } from 'react';
 3  import { StyleSheet, View } from 'react-native';
 4  import { LinearGradient } from 'expo-linear-gradient';
 5  import Animated, {
 6    Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming,
 7  } from 'react-native-reanimated';
 8  import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
 9
10  import { couleurs } from '../theme';
```

Imports.

```javascript
12  /** Disque lumineux qui s'éteint vers le bord. Un dégradé coûte bien moins cher qu'un vrai flou. */
13  export function Halo({ couleur, taille, opacite = 0.5, style }) {
14    const id = `halo${useId().replace(/\W/g, '')}`;
```

Identifiant unique du dégradé.

```javascript
15    return (
16      <View pointerEvents="none" style={[{ width: taille, height: taille }, style]}>
17        <Svg width={taille} height={taille} viewBox="0 0 100 100">
18          <Defs>
19            <RadialGradient id={id} cx="50%" cy="50%" r="50%">
20              <Stop offset="0" stopColor={couleur} stopOpacity={opacite} />
21              <Stop offset="0.45" stopColor={couleur} stopOpacity={opacite * 0.38} />
22              <Stop offset="1" stopColor={couleur} stopOpacity={0} />
23            </RadialGradient>
24          </Defs>
25          <Circle cx="50" cy="50" r="50" fill={`url(#${id})`} />
26        </Svg>
27      </View>
28    );
29  }
```

Dessine un disque qui s'efface vers le bord.

```javascript
31  export default function Fond({ teinte = couleurs.violet }) {
32    const derive = useSharedValue(0);
33    useEffect(() => {
34      // Un aller-retour à l'ouverture de l'écran, puis repos : une animation sans fin viderait
35      // la batterie et ferait chauffer le téléphone.
36      derive.set(withRepeat(
37        withTiming(1, { duration: 9000, easing: Easing.inOut(Easing.sin) }), 2, true));
38    }, [derive]);
```

Un seul aller-retour de 18 secondes, pour économiser la batterie.

```javascript
39    const haut = useAnimatedStyle(() => ({
40      transform: [{ translateX: derive.value * 50 }, { translateY: derive.value * 34 }],
41    }));
42    const bas = useAnimatedStyle(() => ({
43      transform: [{ translateX: derive.value * -44 }, { translateY: derive.value * -56 }],
44    }));
```

Déplace chaque halo dans un sens différent.

```javascript
45    return (
46      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.fond]}>
47        <LinearGradient colors={[couleurs.fondHaut, couleurs.fond, couleurs.fond]}
48          style={StyleSheet.absoluteFill} />
49        <Animated.View style={[styles.haut, haut]}>
50          <Halo couleur={teinte} taille={460} opacite={0.42} />
51        </Animated.View>
52        <Animated.View style={[styles.bas, bas]}>
53          <Halo couleur={couleurs.cyan} taille={420} opacite={0.24} />
54        </Animated.View>
55      </View>
56    );
57  }
```

Dégradé, puis les deux halos.

```javascript
59  const styles = StyleSheet.create({
60    fond: { backgroundColor: couleurs.fond, overflow: 'hidden' },
61    haut: { position: 'absolute', top: -190, start: -150 },
62    bas: { position: 'absolute', bottom: -120, end: -190 },
63  });
```

Styles : les halos dépassent exprès de l'écran.

<a id="f-mobile-src-composants-logo-js"></a>

## `mobile/src/composants/Logo.js`

**Rôle.** L'emblème : une feuille dans un viseur.

```javascript
1  // Emblème : une feuille dans un viseur, posée sur un halo.
2  import Ionicons from '@expo/vector-icons/Ionicons';
3  import { LinearGradient } from 'expo-linear-gradient';
4  import { StyleSheet, View } from 'react-native';
5
6  import { couleurs, degrades, voile } from '../theme';
```

Imports.

```javascript
 8  export default function Logo({ taille = 72 }) {
 9    return (
10      <View style={[styles.ombre, { borderRadius: taille * 0.32 }]}>
11        <LinearGradient colors={degrades.principal} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
12          style={[styles.fond, { width: taille, height: taille, borderRadius: taille * 0.32 }]}>
13          <Ionicons name="scan-outline" size={taille * 0.68} color="rgba(255,255,255,0.55)" />
14          <Ionicons name="leaf" size={taille * 0.34} color="#FFFFFF" style={styles.feuille} />
15        </LinearGradient>
16      </View>
17    );
18  }
```

Carré arrondi en dégradé et deux icônes superposées. Tout est proportionnel à `taille`.

```javascript
20  const styles = StyleSheet.create({
21    ombre: { boxShadow: `0 12px 40px ${voile(couleurs.violet, 0.55)}`, alignSelf: 'flex-start' },
22    fond: {
23      alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)',
24    },
25    feuille: { position: 'absolute' },
26  });
```

Styles.

<a id="f-mobile-src-composants-entete-js"></a>

## `mobile/src/composants/EnTete.js`

**Rôle.** La barre du haut des écrans de détail.

```javascript
1  // En-tête des écrans de détail : bouton retour en verre et titre centré.
2  import { LinearGradient } from 'expo-linear-gradient';
3  import { StyleSheet, View } from 'react-native';
4  import { useSafeAreaInsets } from 'react-native-safe-area-context';
5
6  import { useLangue, useT } from '../i18n';
7  import { couleurs, espace, voile } from '../theme';
8  import { BoutonIcone, Texte } from './base';
```

Imports.

```javascript
10  export default function EnTete({ navigation, options, back }) {
11    const t = useT();
12    const langue = useLangue();
13    const { top } = useSafeAreaInsets();
```

Reçoit de la navigation le titre et la possibilité de revenir.

```javascript
14    return (
15      <View pointerEvents="box-none" style={[styles.barre, { paddingTop: top + espace.s }]}>
16        {/* Le contenu qui défile s'efface sous l'en-tête. */}
17        <LinearGradient pointerEvents="none" style={StyleSheet.absoluteFill} locations={[0, 0.7, 1]}
18          colors={[couleurs.fondHaut, voile(couleurs.fondHaut, 0.86), voile(couleurs.fondHaut, 0)]} />
```

Dégradé qui efface le contenu en dessous.

```javascript
19        {back ? (
20          <BoutonIcone icone={langue === 'ar' ? 'chevron-forward' : 'chevron-back'}
21            libelle={t('retour')} onPress={navigation.goBack} />
22        ) : <View style={styles.vide} />}
```

Bouton retour, avec une flèche inversée en arabe.

```javascript
23        <Texte poids={600} numberOfLines={1} accessibilityRole="header" style={styles.titre}>
24          {options.title}
25        </Texte>
26        <View style={styles.vide} />
27      </View>
28    );
29  }
```

Titre centré et espace vide de même largeur que le bouton.

```javascript
31  const styles = StyleSheet.create({
32    barre: {
33      flexDirection: 'row', alignItems: 'center', gap: espace.s, paddingHorizontal: espace.m,
34      paddingBottom: espace.m,
35    },
36    titre: { flex: 1, textAlign: 'center' },
37    vide: { width: 44 },
38  });
```

Styles.

<a id="f-mobile-src-composants-barreonglets-js"></a>

## `mobile/src/composants/BarreOnglets.js`

**Rôle.** La barre d'onglets flottante.

```javascript
 1  // Barre d'onglets flottante en verre, avec le bouton Scanner au centre.
 2  import Ionicons from '@expo/vector-icons/Ionicons';
 3  import { LinearGradient } from 'expo-linear-gradient';
 4  import { useEffect } from 'react';
 5  import { StyleSheet, View } from 'react-native';
 6  import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
 7  import { useSafeAreaInsets } from 'react-native-safe-area-context';
 8
 9  import { couleurs, degrades, espace, HAUTEUR_BARRE, rayon, voile } from '../theme';
10  import { Texte } from './base';
11  import { Tactile, VerreFlou } from './Verre';
```

Imports.

```javascript
13  function Onglet({ titre, icone, actif, badge, onPress }) {
14    const etat = useSharedValue(actif ? 1 : 0);
15    useEffect(() => {
16      etat.set(withSpring(actif ? 1 : 0, { damping: 16, stiffness: 220 }));
17    }, [actif, etat]);
```

Un onglet : son état va de 0 à 1 avec un ressort.

```javascript
18    const lueur = useAnimatedStyle(() => ({
19      opacity: etat.value, transform: [{ scaleX: 0.4 + etat.value * 0.6 }],
20    }));
21    const dessin = useAnimatedStyle(() => ({ transform: [{ translateY: etat.value * -2 }] }));
22    const couleur = actif ? couleurs.texte : couleurs.texteDoux;
```

Trait lumineux, léger mouvement et couleur.

```javascript
23    return (
24      <Tactile accessibilityRole="tab" accessibilityState={{ selected: actif }} vibration="choix"
25        accessibilityLabel={badge ? `${titre}, ${badge}` : titre}
26        onPress={onPress} enfonce={0.92} style={styles.onglet}>
```

Zone tactile décrite pour les lecteurs d'écran.

```javascript
27        <Animated.View style={[styles.lueur, lueur]} />
28        <Animated.View style={dessin}>
29          <Ionicons name={actif ? icone : `${icone}-outline`} size={22} color={couleur} />
30          {!!badge && (
31            <View style={styles.badge}><Texte poids={700} style={styles.badgeTexte}>{badge}</Texte></View>
32          )}
33        </Animated.View>
34        <Texte poids={actif ? 600 : 500} numberOfLines={1} style={[styles.titre, { color: couleur }]}>
35          {titre}
36        </Texte>
37      </Tactile>
38    );
39  }
```

Trait, icône (pleine si active), pastille et titre.

```javascript
41  export default function BarreOnglets({ state, descriptors, navigation }) {
42    const { bottom } = useSafeAreaInsets();
43    return (
44      <View pointerEvents="box-none" style={[styles.zone, { bottom: Math.max(bottom, espace.s) + 4 }]}>
45        <VerreFlou style={styles.barre}>
```

La barre, placée au-dessus des boutons d'Android.

```javascript
46          {state.routes.map((route, i) => {
47            const { title, icone, badge } = descriptors[route.key].options;
48            const actif = state.index === i;
49            const aller = () => {
50              const evenement = navigation.emit({
51                type: 'tabPress', target: route.key, canPreventDefault: true,
52              });
53              if (!actif && !evenement.defaultPrevented) navigation.navigate(route.name);
54            };
```

Pour chaque onglet, lit ses options et prépare l'action. Un autre composant peut empêcher le changement.

```javascript
55            if (route.name === 'Scan') {
56              return (
57                <Tactile key={route.key} accessibilityRole="tab" accessibilityLabel={title}
58                  accessibilityState={{ selected: actif }} onPress={aller} enfonce={0.9}
59                  style={styles.scan}>
60                  <LinearGradient colors={degrades.principal} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
61                    style={styles.scanFond}>
62                    <Ionicons name="scan" size={26} color="#FFFFFF" />
63                  </LinearGradient>
64                </Tactile>
65              );
66            }
```

L'onglet Scan est un gros bouton violet.

```javascript
67            return <Onglet key={route.key} titre={title} icone={icone} badge={badge} actif={actif} onPress={aller} />;
68          })}
69        </VerreFlou>
70      </View>
71    );
72  }
```

Les autres onglets.

```javascript
74  const styles = StyleSheet.create({
75    zone: { position: 'absolute', start: espace.m, end: espace.m, alignItems: 'center' },
76    barre: {
77      flexDirection: 'row', alignItems: 'center', height: HAUTEUR_BARRE, width: '100%', maxWidth: 480,
78      paddingHorizontal: espace.s, borderRadius: rayon.l,
79    },
80    onglet: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center', gap: 3 },
81    titre: { fontSize: 11, lineHeight: 15 },
82    lueur: {
83      position: 'absolute', top: 0, width: 30, height: 3, borderBottomLeftRadius: 3,
84      borderBottomRightRadius: 3, backgroundColor: couleurs.cyan,
85      boxShadow: `0 2px 14px ${couleurs.cyan}`,
86    },
87    scan: {
88      marginHorizontal: 4, borderRadius: 24, boxShadow: `0 6px 24px ${voile(couleurs.violet, 0.65)}`,
89    },
90    scanFond: {
91      width: 56, height: 56, borderRadius: 24, alignItems: 'center', justifyContent: 'center',
92      borderWidth: 1, borderColor: 'rgba(255,255,255,0.32)',
93    },
94    badge: {
95      position: 'absolute', top: -6, end: -11, minWidth: 18, height: 18, borderRadius: 9,
96      paddingHorizontal: 4, backgroundColor: couleurs.malade, alignItems: 'center', justifyContent: 'center',
97    },
98    badgeTexte: { fontSize: 11, lineHeight: 14, color: couleurs.fond },
99  });
```

Styles.

<a id="f-mobile-src-composants-anneau-js"></a>

## `mobile/src/composants/Anneau.js`

**Rôle.** L'anneau qui montre la confiance.

```javascript
1  // Anneau de confiance : il se remplit à l'affichage du résultat.
2  import { useEffect, useId } from 'react';
3  import { StyleSheet, View } from 'react-native';
4  import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
5  import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
6
7  import { couleurs } from '../theme';
8  import { Texte } from './base';
```

Imports.

```javascript
10  const CercleAnime = Animated.createAnimatedComponent(Circle);
11  const RAYON = 42;
12  const TOUR = 2 * Math.PI * RAYON;
```

Cercle animé, rayon et longueur du tour (2 × π × rayon).

```javascript
14  export default function Anneau({ valeur, legende, couleur, taille = 112 }) {
15    const id = `anneau${useId().replace(/\W/g, '')}`; // deux écrans ouverts ne partagent pas un dégradé
16    const rempli = useSharedValue(0);
17    useEffect(() => {
18      rempli.set(withDelay(250, withTiming(valeur, { duration: 1100, easing: Easing.out(Easing.cubic) })));
19    }, [rempli, valeur]);
```

Va de 0 à la valeur en 1,1 seconde.

```javascript
20    // Le trait est un pointillé d'un tour : le décalage en cache une partie.
21    const trait = useAnimatedProps(() => ({ strokeDashoffset: TOUR * (1 - rempli.value) }));
```

Astuce : le trait est un pointillé d'un tour. Le décaler en cache une partie.

```javascript
22    return (
23      <View style={{ width: taille, height: taille }}>
24        <Svg width={taille} height={taille} viewBox="0 0 100 100">
25          <Defs>
26            <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
27              <Stop offset="0" stopColor={couleurs.violetClair} />
28              <Stop offset="1" stopColor={couleur} />
29            </LinearGradient>
30          </Defs>
31          <Circle cx="50" cy="50" r={RAYON} fill="none" stroke={couleurs.verreFort} strokeWidth="8" />
```

Dégradé et cercle de fond.

```javascript
32          <CercleAnime cx="50" cy="50" r={RAYON} fill="none" stroke={`url(#${id})`} strokeWidth="8"
33            strokeLinecap="round" strokeDasharray={`${TOUR} ${TOUR}`} rotation="-90" origin="50, 50"
34            animatedProps={trait} />
35        </Svg>
```

Cercle rempli. `rotation="-90"` commence en haut.

```javascript
36        <View style={[StyleSheet.absoluteFill, styles.centre]}>
37          <Texte poids={700} style={styles.valeur}>{`${Math.round(valeur * 100)} %`}</Texte>
38          <Texte type="petit" style={styles.legende}>{legende}</Texte>
39        </View>
40      </View>
41    );
42  }
```

Pourcentage au centre.

```javascript
44  const styles = StyleSheet.create({
45    centre: { alignItems: 'center', justifyContent: 'center' },
46    valeur: { fontSize: 22, lineHeight: 28 },
47    legende: { fontSize: 11, lineHeight: 14 },
48  });
```

Styles.

<a id="f-mobile-src-composants-liste-js"></a>

## `mobile/src/composants/Liste.js`

**Rôle.** Longue liste qu'on tire vers le bas pour actualiser.

```javascript
1  // Longue liste : FlatList ne dessine que les lignes visibles.
2  import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
3
4  import { couleurs, espace } from '../theme';
5  import { useMarges } from './base';
6  import Fond from './Fond';
7
8  export default function Liste({ onglet, chargement, onActualiser, ...props }) {
9    const marges = useMarges(onglet);
```

Imports et marges.

```javascript
10    return (
11      <View style={styles.plein}>
12        <Fond />
13        <FlatList
14          style={styles.plein} contentContainerStyle={[styles.contenu, marges]}
15          keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
16          refreshControl={
17            <RefreshControl refreshing={chargement} onRefresh={onActualiser} tintColor={couleurs.violetClair}
18              colors={[couleurs.violet]} progressBackgroundColor={couleurs.fondHaut} />
19          } {...props} />
20      </View>
21    );
22  }
```

`FlatList` ne dessine que les lignes visibles. `{...props}` transmet tous les autres réglages.

```javascript
24  const styles = StyleSheet.create({
25    plein: { flex: 1 },
26    contenu: {
27      paddingHorizontal: espace.m + 4, gap: 12, width: '100%', maxWidth: 680, alignSelf: 'center',
28    },
29  });
```

Styles.

<a id="f-mobile-src-composants-lignediagnostic-js"></a>

## `mobile/src/composants/LigneDiagnostic.js`

**Rôle.** Une ligne de l'historique.

```javascript
1  import Ionicons from '@expo/vector-icons/Ionicons';
2  import { Image, StyleSheet, View } from 'react-native';
3
4  import { formaterDate, useLangue, useT } from '../i18n';
5  import { useNoms } from '../services/useNoms';
6  import { couleurs, espace, rayon, styleResultat } from '../theme';
7  import { Pastille, Texte } from './base';
8  import { Verre } from './Verre';
```

Imports.

```javascript
10  export const cleResultat = (resultat) =>
11    (resultat === 'en_attente' ? 'en_attente_envoi' : resultat);
```

Clé de traduction du statut.

```javascript
13  export default function LigneDiagnostic({ diagnostic: d, onPress }) {
14    const t = useT();
15    const langue = useLangue();
16    const modele = styleResultat[d.resultat] ?? styleResultat.incertain;
17    const statut = t(cleResultat(d.resultat));
```

Traduction, langue, couleur et statut.

```javascript
18    const { nomMaladie, nomCulture } = useNoms();
19    const nom = nomMaladie(d.maladie ?? d.avis?.maladie) ?? nomCulture(d.culture)
20      ?? (d.complet && `${d.complet.plante} : ${d.complet.probleme}`);
```

Choisit le nom à afficher : maladie, sinon culture, sinon plante reconnue par Gemini. `??` passe au suivant si la valeur manque.

```javascript
21    return (
22      <Verre onPress={onPress} style={styles.ligne}>
23        {d.image ? <Image source={{ uri: d.image }} style={styles.image} /> : (
24          <View style={[styles.image, { backgroundColor: modele.fond }]}>
25            <Ionicons name={d.resultat === 'incertain' ? 'help' : 'leaf'} size={26} color={modele.couleur} />
26          </View>
27        )}
```

Photo, ou icône si la photo n'est pas sur ce téléphone.

```javascript
28        <View style={styles.texte}>
29          <Texte poids={600} numberOfLines={2}>
30            {nom ?? statut}
31          </Texte>
32          {nom && !(d.complet && d.resultat === 'incertain') && <Pastille texte={statut} modele={modele} />}
33          <Texte type="petit" style={styles.date}>{formaterDate(d.date, langue)}</Texte>
34        </View>
```

Nom, statut et date.

```javascript
35        <Ionicons name={langue === 'ar' ? 'chevron-back' : 'chevron-forward'} size={18}
36          color={couleurs.texteDoux} />
37      </Verre>
38    );
39  }
```

Flèche vers le détail.

```javascript
41  const styles = StyleSheet.create({
42    ligne: { flexDirection: 'row', gap: espace.m, alignItems: 'center', padding: 10, paddingEnd: espace.m },
43    image: {
44      width: 82, height: 82, borderRadius: rayon.s, alignItems: 'center', justifyContent: 'center',
45    },
46    texte: { flex: 1, gap: 5 },
47    date: { fontSize: 13 },
48  });
```

Styles.

<a id="f-mobile-src-composants-lignealerte-js"></a>

## `mobile/src/composants/LigneAlerte.js`

**Rôle.** Une ligne d'alerte.

```javascript
1  import { StyleSheet, View } from 'react-native';
2
3  import { formaterDate, formaterDistance, useLangue, useT } from '../i18n';
4  import { useNoms } from '../services/useNoms';
5  import { couleurs, espace, styleStatut } from '../theme';
6  import { Pastille, Texte } from './base';
7  import { Verre } from './Verre';
```

Imports.

```javascript
 9  const EXPLICATIONS = {
10    en_attente: 'alerteNonConfirmee', confirme: 'alerteConfirmee', rejete: 'alerteRejetee',
11  };
```

Phrase selon le statut du foyer.

```javascript
13  export default function LigneAlerte({ alerte, onPress }) {
14    const t = useT();
15    const langue = useLangue();
16    const { nomMaladie } = useNoms();
17    const { foyer, lue } = alerte;
18    const modele = styleStatut[foyer.statut];
```

Lit l'alerte et choisit sa couleur.

```javascript
19    return (
20      <Verre onPress={onPress} style={styles.ligne} teinte={lue ? undefined : modele.couleur}>
21        <View style={styles.entete}>
22          <Pastille texte={t(`statut_${foyer.statut}`)} modele={modele} />
23          {!lue && (
24            <View style={styles.nouvelle}>
25              <View style={styles.point} />
26              <Texte type="petit" poids={600} style={{ color: couleurs.cyan }}>{t('nonLue')}</Texte>
27            </View>
28          )}
29        </View>
```

Statut et mention « Nouvelle ».

```javascript
30        <Texte poids={600}>
31          {t('alerteTitre', {
32            maladie: nomMaladie(foyer.maladie), distance: formaterDistance(foyer.distance_m, langue),
33          })}
34        </Texte>
35        <Texte type="petit">{t(EXPLICATIONS[foyer.statut])}</Texte>
36        <Texte type="petit" style={styles.date}>{formaterDate(alerte.date, langue)}</Texte>
37      </Verre>
38    );
39  }
```

Maladie et distance, explication et date.

```javascript
41  const styles = StyleSheet.create({
42    ligne: { gap: 6 },
43    entete: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 },
44    nouvelle: { flexDirection: 'row', alignItems: 'center', gap: 6 },
45    point: {
46      width: 8, height: 8, borderRadius: 4, backgroundColor: couleurs.cyan,
47      boxShadow: `0 0 10px ${couleurs.cyan}`,
48    },
49    date: { fontSize: 13, marginTop: espace.xs / 2 },
50  });
```

Styles.

<a id="f-mobile-src-composants-choixlangue-js"></a>

## `mobile/src/composants/ChoixLangue.js`

**Rôle.** Français ou arabe.

```javascript
1  import { reloadAppAsync } from 'expo';
2  import { I18nManager, Platform, View } from 'react-native';
3  import { useDispatch } from 'react-redux';
4
5  import { useLangue } from '../i18n';
6  import { changerPreference } from '../store/preferences';
7  import { Choix } from './base';
8
9  const LANGUES = [{ valeur: 'fr', titre: 'Français' }, { valeur: 'ar', titre: 'العربية' }];
```

Imports et liste des langues.

```javascript
11  /** Applique le sens de lecture. Sur téléphone, Android l'applique au prochain démarrage. */
12  export function appliquerSens(langue) {
13    const droiteAGauche = langue === 'ar';
14    if (Platform.OS === 'web') {
15      document.documentElement.dir = droiteAGauche ? 'rtl' : 'ltr';
16      return false;
17    }
```

Dans un navigateur, change simplement le sens de la page.

```javascript
18    if (I18nManager.isRTL === droiteAGauche) return false;
19    I18nManager.allowRTL(droiteAGauche);
20    I18nManager.forceRTL(droiteAGauche);
21    return true; // un redémarrage est nécessaire
22  }
```

Sur téléphone, change le sens. `true` signifie qu'il faut redémarrer.

```javascript
24  export default function ChoixLangue() {
25    const langue = useLangue();
26    const dispatch = useDispatch();
27    async function changer(valeur) {
28      await dispatch(changerPreference({ cle: 'langue', valeur }));
29      if (appliquerSens(valeur)) await reloadAppAsync();
30    }
31    return <View><Choix options={LANGUES} valeur={langue} onChange={changer} /></View>;
32  }
```

Enregistre le choix, puis redémarre l'application si nécessaire.

<a id="f-mobile-src-composants-reglageserveur-js"></a>

## `mobile/src/composants/ReglageServeur.js`

**Rôle.** Changer l'adresse du serveur depuis l'écran de connexion.

```javascript
 1  // Choix du serveur : utile quand l'APK change de Wi-Fi ou passe au serveur en ligne.
 2  import Ionicons from '@expo/vector-icons/Ionicons';
 3  import { useState } from 'react';
 4  import { StyleSheet, View } from 'react-native';
 5  import { useDispatch, useSelector } from 'react-redux';
 6
 7  import { testerServeur } from '../api/routes';
 8  import { API_URL } from '../config';
 9  import { useT } from '../i18n';
10  import { normaliserServeur } from '../services/serveur';
11  import { vibrer } from '../services/vibration';
12  import { changerPreference } from '../store/preferences';
13  import { couleurs, espace } from '../theme';
14  import { Bouton, Champ, Message, Texte } from './base';
15  import { Entree, Tactile, Verre } from './Verre';
```

Imports.

```javascript
17  // Dans un navigateur, l'API est à la même adresse que la page : il n'y a rien à régler.
18  export default function ReglageServeur() {
19    return API_URL.startsWith('/') ? null : <Reglage />;
20  }
```

Dans la version pour navigateur, l'adresse de l'API commence par `/` : elle est la même que celle de la page, donc rien ne s'affiche.

```javascript
22  function Reglage() {
23    const t = useT();
24    const dispatch = useDispatch();
25    const actuel = useSelector((e) => e.preferences.serveur);
26    const [ouvert, setOuvert] = useState(false);
27    const [saisie, setSaisie] = useState(actuel.replace(/\/api$/, ''));
28    const [probleme, setProbleme] = useState(null);
29    const [etat, setEtat] = useState('attente'); // attente, essai, ok
```

État : panneau ouvert, texte tapé, problème et étape.

```javascript
31    async function enregistrer() {
32      const adresse = normaliserServeur(saisie);
33      setProbleme(adresse ? null : 'serveurInvalide');
34      if (!adresse) return;
35      setEtat('essai');
36      const repond = await testerServeur(adresse).catch(() => false);
37      setEtat(repond ? 'ok' : 'attente');
```

Vérifie l'adresse, puis teste si le serveur répond.

```javascript
38      if (!repond) {
39        vibrer.attention();
40        setProbleme('serveurMuet');
41        return;
42      }
43      vibrer.succes();
44      dispatch(changerPreference({ cle: 'serveur', valeur: adresse }));
45    }
```

Pas de réponse : message. Réponse : enregistre l'adresse.

```javascript
47    return (
48      <View style={styles.zone}>
49        <Tactile style={styles.lien} onPress={() => setOuvert(!ouvert)}
50          accessibilityState={{ expanded: ouvert }}>
51          <Ionicons name="server-outline" size={15} color={couleurs.texteDoux} />
52          <Texte type="petit">{t('serveur')}</Texte>
53          <Ionicons name={ouvert ? 'chevron-up' : 'chevron-down'} size={15} color={couleurs.texteDoux} />
54        </Tactile>
```

Lien qui ouvre et ferme le panneau.

```javascript
55        {ouvert && (
56          <Entree>
57            <Verre style={styles.bloc}>
58              <Champ libelle={t('serveur')} aide={t('serveurAide')} erreur={probleme && t(probleme)}
59                testID="serveur" selectTextOnFocus value={saisie} onChangeText={(x) => { setSaisie(x); setEtat('attente'); }}
60                autoCapitalize="none" autoCorrect={false} keyboardType="url" />
61              {etat === 'ok' && <Message ton="succes">{t('serveurOk')}</Message>}
62              <Bouton variante="ligne" titre={t('enregistrer')} charge={etat === 'essai'}
63                onPress={enregistrer} />
64            </Verre>
65          </Entree>
66        )}
67      </View>
68    );
69  }
```

Champ, confirmation et bouton.

```javascript
71  const styles = StyleSheet.create({
72    zone: { gap: espace.s, marginTop: 'auto' },
73    lien: { flexDirection: 'row', alignSelf: 'center', alignItems: 'center', gap: 6, minHeight: 44 },
74    bloc: { gap: espace.m },
75  });
```

Styles.

<a id="f-mobile-src-composants-diagnosticcomplet-js"></a>

## `mobile/src/composants/DiagnosticComplet.js`

**Rôle.** L'affichage et la demande du diagnostic par Gemini.

```javascript
 1  // Diagnostic complet par une IA en ligne : nom de la plante, problème, causes et conseils.
 2  // La photo part chez un tiers : rien n'est envoyé avant l'accord de l'utilisateur.
 3  import Ionicons from '@expo/vector-icons/Ionicons';
 4  import { useCallback, useEffect, useState } from 'react';
 5  import { StyleSheet, View } from 'react-native';
 6  import { useDispatch, useSelector } from 'react-redux';
 7
 8  import { useLangue, useT } from '../i18n';
 9  import { diagnostiquerComplet } from '../store/historique';
10  import { changerPreference } from '../store/preferences';
11  import { couleurs, espace, rayon, voile } from '../theme';
12  import { Bouton, Erreur, Message, Squelette, Texte } from './base';
13  import PlanAction from './PlanAction';
14  import { Entree, Tactile, Verre } from './Verre';
```

Imports. La règle : rien ne part sans accord.

```javascript
16  const PARTIES = [
17    ['symptomes', 'eye', couleurs.malade],
18    ['causes', 'bug', couleurs.doute],
19    ['traitements', 'medkit', couleurs.saine],
20    ['prevention', 'shield-checkmark', couleurs.cyan],
21    ['autres_possibilites', 'git-compare', couleurs.violetClair],
22  ];
23  const COULEURS_ETAT = { saine: couleurs.saine, indetermine: couleurs.doute };
```

Les cinq parties et leurs couleurs.

```javascript
25  function Jauge({ libelle, niveau }) {
26    return (
27      <View style={styles.jauge}>
28        <Texte type="petit">{libelle}</Texte>
29        <Texte poids={600}>{niveau}</Texte>
30      </View>
31    );
32  }
```

Petite case « certitude » ou « gravité ».

```javascript
34  /** Une partie du diagnostic. Fermée, elle ne montre que son titre : l'écran reste court. */
35  function Partie({ cle, icone, teinte, lignes, ouverteAuDepart }) {
36    const t = useT();
37    const [ouverte, setOuverte] = useState(ouverteAuDepart);
38    return (
39      <Verre style={styles.carte}>
40        <Tactile onPress={() => setOuverte(!ouverte)} accessibilityLabel={t(cle)}
41          accessibilityState={{ expanded: ouverte }} style={styles.titre}>
42          <View style={[styles.icone, { backgroundColor: voile(teinte, 0.16) }]}>
43            <Ionicons name={icone} size={19} color={teinte} />
44          </View>
45          <Texte type="sousTitre" style={styles.souple}>{t(cle)}</Texte>
46          <Ionicons name={ouverte ? 'chevron-up' : 'chevron-down'} size={18} color={couleurs.texteDoux} />
47        </Tactile>
48        {ouverte && lignes.map((ligne) => (
49          <View key={ligne} style={styles.ligne}>
50            <View style={[styles.puce, { backgroundColor: teinte }]} />
51            <Texte style={styles.souple}>{ligne}</Texte>
52          </View>
53        ))}
54      </Verre>
55    );
56  }
```

Une partie qui s'ouvre et se ferme au toucher. L'écran reste court, et on lit seulement ce qui intéresse.

```javascript
58  function Contenu({ complet: c, diagnostic, onControler, onSignaler }) {
59    const t = useT();
60    if (!c.est_une_plante) {
61      return <Message ton="doute">{`${t('pasUnePlante')} ${t('pasUnePlanteAide')}`}</Message>;
62    }
```

Si la photo ne montre pas de plante, un simple message.

```javascript
63    const couleur = COULEURS_ETAT[c.etat] ?? couleurs.malade;
64    // Pour une maladie connue de notre modèle, l'écran montre déjà le plan de sa fiche.
65    const plan = c.etat !== 'saine' && c.traitements.length > 0 && diagnostic.resultat !== 'malade';
66    // Notre modèle a hésité, mais l'IA en ligne a reconnu une maladie de nos fiches.
67    const signalable = c.maladie && diagnostic.resultat === 'incertain';
```

Trois décisions : la couleur ; montrer un plan d'action ou non ; proposer le signalement ou non (seulement si Gemini a reconnu une maladie de nos fiches).

```javascript
68    return (
69      <>
70        <Entree>
71          <Verre teinte={couleur} style={styles.carte}>
72            <Texte type="petit" poids={600} style={styles.accent}>{t('complet')}</Texte>
73            <View>
74              <Texte type="sousTitre">{c.plante}</Texte>
75              {c.nom_scientifique ? <Texte type="petit" style={styles.latin}>{c.nom_scientifique}</Texte> : null}
76            </View>
77            <Texte type="titre" style={styles.probleme}>{c.probleme}</Texte>
78            <Texte>{c.resume}</Texte>
```

Carte principale : plante, nom latin, problème et résumé.

```javascript
79            <View style={styles.jauges}>
80              <Jauge libelle={t('certitude')} niveau={t(`niveau_${c.certitude}`)} />
81              {c.etat !== 'saine' && <Jauge libelle={t('gravite')} niveau={t(`niveau_${c.gravite}`)} />}
82            </View>
83          </Verre>
84        </Entree>
```

Certitude, et gravité seulement si la plante n'est pas saine.

```javascript
85        {plan && (
86          <Entree rang={1}>
87            <PlanAction id={diagnostic.id} nom={`${c.plante} : ${c.probleme}`} etapes={[...new Set(c.traitements)]}
88              onControler={onControler} />
89          </Entree>
90        )}
91        {signalable && (
92          <Bouton variante="ligne" icone="megaphone-outline" titre={t('signalerFoyer')} onPress={onSignaler} />
93        )}
```

Plan d'action et bouton « Signaler ce foyer ».

```javascript
 94        {PARTIES.filter(([cle]) => c[cle].length > 0 && !(plan && cle === 'traitements')).map(([cle, icone, teinte], rang) => (
 95          <Entree key={cle} rang={rang + 2}>
 96            <Partie cle={cle} icone={icone} teinte={teinte} lignes={c[cle]}
 97              ouverteAuDepart={cle === 'symptomes' || cle === 'traitements'} />
 98          </Entree>
 99        ))}
100        <Texte type="petit">{t('completNote')}</Texte>
101      </>
102    );
103  }
```

Une partie par liste non vide, puis l'avertissement. Les conseils ne sont pas répétés s'ils sont déjà dans le plan.

```javascript
105  export default function DiagnosticComplet({ diagnostic, onControler, onSignaler }) {
106    const t = useT();
107    const langue = useLangue();
108    const dispatch = useDispatch();
109    const accord = useSelector((e) => e.preferences.accordComplet);
110    const [complet, setComplet] = useState(null);
111    const [charge, setCharge] = useState(false);
112    const [erreur, setErreur] = useState(null);
113    const { id, resultat } = diagnostic;
```

État du composant.

```javascript
115    const demander = useCallback(async (dejaVu) => {
116      setErreur(null);
117      setCharge(!dejaVu);
118      const { payload, error } = await dispatch(diagnostiquerComplet({ id, dejaVu }));
119      if (error) setErreur(payload);
120      else setComplet(payload);
121      setCharge(false);
122    }, [dispatch, id]);
```

Demande au store, puis range la réponse ou l'erreur.

```javascript
124    // Notre modèle ne connaît pas la plante : si l'accord est déjà donné, l'IA en ligne prend le
125    // relais toute seule. Sinon, on montre seulement un diagnostic complet déjà reçu.
126    useEffect(() => { demander(!(accord && resultat === 'incertain')); }, [demander, accord, resultat, langue]);
```

Automatique seulement si l'accord est donné et que notre IA est incertaine.

```javascript
128    async function accepter() {
129      if (!accord) await dispatch(changerPreference({ cle: 'accordComplet', valeur: true }));
130      // Pour un résultat incertain, l'accord relance déjà la demande ci-dessus.
131      if (accord || resultat !== 'incertain') await demander(false);
132    }
```

Enregistre l'accord, puis lance la demande si nécessaire.

```javascript
134    if (complet) return <Contenu complet={complet} diagnostic={diagnostic} onControler={onControler} onSignaler={onSignaler} />;
135    if (charge) {
136      return (
137        <View accessibilityLiveRegion="polite" style={styles.attente}>
138          <Texte poids={600}>{t('completEnCours')}</Texte>
139          <Squelette />
140        </View>
141      );
142    }
```

Résultat, ou attente.

```javascript
143    return (
144      <Verre teinte={couleurs.violet} style={styles.carte}>
145        <View style={styles.titre}>
146          <View style={[styles.icone, { backgroundColor: voile(couleurs.violet, 0.3) }]}>
147            <Ionicons name="sparkles" size={19} color={couleurs.violetClair} />
148          </View>
149          <Texte type="sousTitre" style={styles.souple}>{t('complet')}</Texte>
150        </View>
151        <Texte>{t(resultat === 'incertain' ? 'completAide' : 'completVerifier')}</Texte>
152        {!accord && <Texte type="petit">{t('completAccord')}</Texte>}
153        <Erreur erreur={erreur} />
154        <Bouton icone="sparkles" titre={t(accord ? 'completLancer' : 'completDemander')} onPress={accepter} />
155      </Verre>
156    );
157  }
```

Carte de proposition avec le texte d'accord.

```javascript
159  const styles = StyleSheet.create({
160    carte: { gap: 12, padding: espace.l - 4 },
161    accent: { color: couleurs.violetClair },
162    latin: { fontStyle: 'italic' },
163    probleme: { fontSize: 24, lineHeight: 31 },
164    jauges: { flexDirection: 'row', gap: 12 },
165    jauge: {
166      flex: 1, padding: 12, borderRadius: rayon.s, borderWidth: 1, borderColor: couleurs.bordure,
167      backgroundColor: couleurs.verre,
168    },
169    titre: { flexDirection: 'row', alignItems: 'center', gap: 12 },
170    icone: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
171    ligne: { flexDirection: 'row', gap: 12 },
172    puce: { width: 6, height: 6, borderRadius: 3, marginTop: 9 },
173    souple: { flex: 1 },
174    attente: { gap: 12 },
175  });
```

Styles.

<a id="f-mobile-src-composants-usecarte-js"></a>

## `mobile/src/composants/useCarte.js`

**Rôle.** Fait parler React Native et la page web de la carte.

```javascript
1  // Dialogue avec la page de la carte, commun au téléphone et au navigateur.
2  import { useCallback, useEffect, useState } from 'react';
3
4  export function useCarte({ donnees, executer, onFoyer, onChoix, onCentre }) {
5    const [etat, setEtat] = useState('chargement');
6    const texte = JSON.stringify(donnees);
```

Transforme les données en texte.

```javascript
 8    useEffect(() => {
 9      if (etat === 'prete') executer(texte);
10    }, [etat, texte, executer]);
```

Quand la page est prête, lui envoie les données.

```javascript
12    const recevoir = useCallback((message) => {
13      let m;
14      try { m = JSON.parse(message); } catch { return; }
15      if (m.type === 'prete' || m.type === 'erreur') setEtat(m.type);
16      if (m.type === 'foyer') onFoyer?.(m.id);
17      if (m.type === 'choix') onChoix?.(m.position);
18      if (m.type === 'centre') onCentre?.(m.position);
19    }, [onFoyer, onChoix, onCentre]);
```

Reçoit ses messages : prête, erreur, foyer touché, point choisi, carte déplacée.

```javascript
21    return { recevoir, enErreur: etat === 'erreur' };
22  }
```

Renvoie ce dont la carte a besoin.

<a id="f-mobile-src-composants-carte-js"></a>

## `mobile/src/composants/Carte.js`

**Rôle.** La carte sur téléphone, dans une petite page web intégrée.

```javascript
 1  import { useCallback, useRef } from 'react';
 2  import { Linking, StyleSheet, View } from 'react-native';
 3  import { WebView } from 'react-native-webview';
 4
 5  import { useT } from '../i18n';
 6  import { espace } from '../theme';
 7  import { Message } from './base';
 8  import { PAGE } from './pageCarte';
 9  import { useCarte } from './useCarte';
10
11  // Adresse déclarée à OpenStreetMap, dont les règles demandent d'identifier l'application.
12  const ORIGINE = 'https://github.com/ribahi-dev/PROJET-DEV-MOBILE-V1/';
```

Imports et adresse déclarée à OpenStreetMap.

```javascript
14  /** Carte. donnees : { centre, zoom, marque, rayonKm, foyers }. */
15  export default function Carte({ donnees, margeHaut = 0, onFoyer, onChoix, onCentre }) {
16    const t = useT();
17    const vue = useRef(null);
18    const executer = useCallback(
19      (texte) => vue.current?.injectJavaScript(`afficher(${texte}); true;`), []);
20    const { recevoir, enErreur } = useCarte({
21      donnees: { ...donnees, margeHaut }, executer, onFoyer, onChoix, onCentre,
22    });
```

`useRef` garde un lien vers la page ; `injectJavaScript` y appelle `afficher`.

```javascript
23    return (
24      <View style={styles.zone}>
25        <WebView testID="carte"
26          ref={vue} source={{ html: PAGE, baseUrl: ORIGINE }} originWhitelist={['*']}
27          onMessage={(e) => recevoir(e.nativeEvent.data)}
```

Affiche la page et écoute ses messages.

```javascript
28          // Un lien touché dans la carte s'ouvre dans le navigateur, pas à la place de la carte.
29          onShouldStartLoadWithRequest={({ url }) => {
30            if (url === ORIGINE || url.startsWith('about:')) return true;
31            Linking.openURL(url);
32            return false;
33          }} />
```

Un lien s'ouvre dans le navigateur, pas dans la carte.

```javascript
34        {enErreur && <View style={styles.erreur}><Message ton="erreur">{t('carteHorsLigne')}</Message></View>}
35      </View>
36    );
37  }
```

Message sans Internet.

```javascript
39  const styles = StyleSheet.create({
40    zone: { flex: 1, overflow: 'hidden' },
41    erreur: { position: 'absolute', top: 0, start: 0, end: 0, padding: espace.m },
42  });
```

Styles.

<a id="f-mobile-src-composants-carte-web-js"></a>

## `mobile/src/composants/Carte.web.js`

**Rôle.** La même carte dans un navigateur.

```javascript
 1  // Aperçu dans le navigateur : la même page, dans un cadre.
 2  import { useCallback, useEffect, useRef } from 'react';
 3  import { View } from 'react-native';
 4
 5  import { useT } from '../i18n';
 6  import { Message } from './base';
 7  import { PAGE } from './pageCarte';
 8  import { useCarte } from './useCarte';
 9
10  export default function Carte({ donnees, margeHaut = 0, onFoyer, onChoix, onCentre }) {
11    const t = useT();
12    const cadre = useRef(null);
13    const executer = useCallback(
14      (texte) => cadre.current?.contentWindow.afficher(JSON.parse(texte)), []);
15    const { recevoir, enErreur } = useCarte({
16      donnees: { ...donnees, margeHaut }, executer, onFoyer, onChoix, onCentre,
17    });
```

Même principe avec un cadre `iframe`.

```javascript
18    useEffect(() => {
19      const ecouter = (e) => {
20        if (e.source === cadre.current?.contentWindow) recevoir(e.data);
21      };
22      window.addEventListener('message', ecouter);
23      return () => window.removeEventListener('message', ecouter);
24    }, [recevoir]);
```

Écoute les messages. La fonction renvoyée arrête l'écoute quand l'écran se ferme.

```javascript
25    return (
26      <View style={{ flex: 1 }}>
27        {enErreur && <Message ton="erreur">{t('carteHorsLigne')}</Message>}
28        <iframe ref={cadre} srcDoc={PAGE} title="Carte" style={{ border: 0, flex: 1 }} />
29      </View>
30    );
31  }
```

Affichage.

<a id="f-mobile-src-composants-pagecarte-js"></a>

## `mobile/src/composants/pageCarte.js`

**Rôle.** La page web de la carte : du HTML dans un texte JavaScript.

```javascript
1  // Page web affichée dans la carte : Leaflet et les images d'OpenStreetMap.
2  // Avantage : pas de clé Google, et la carte fonctionne dans Expo Go.
3  // L'attribut « integrity » bloque le fichier s'il a été modifié sur le site.
4  import { couleurs, styleStatut } from '../theme';
5
6  const couleursStatut = JSON.stringify(
7    Object.fromEntries(Object.entries(styleStatut).map(([statut, s]) => [statut, s.couleur])),
8  );
```

Couleur de chaque statut.

```javascript
10  export const PAGE = `<!DOCTYPE html>
11  <html>
12  <head>
13  <meta charset="utf-8">
14  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
15  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
16    integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossorigin="">
17  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
18    integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=" crossorigin=""></script>
```

Charge Leaflet. `integrity` est une empreinte : si le fichier a été modifié, il est bloqué.

```javascript
19  <style>html, body, #carte { height: 100%; margin: 0; background: #0D0D1C; }
20  /* OpenStreetMap n'a pas de fond sombre : on inverse les couleurs de ses images. */
21  .leaflet-tile-pane { filter: invert(1) hue-rotate(195deg) brightness(.82) contrast(.92) saturate(.55); }
22  .leaflet-bar { border: 1px solid rgba(255,255,255,.14) !important; border-radius: 14px; overflow: hidden; }
23  .leaflet-bar a { background: rgba(17,16,36,.92); color: #F6F6FF; border-color: rgba(255,255,255,.12);
24    width: 40px !important; height: 40px !important; line-height: 40px !important; }
25  .leaflet-control-attribution { background: rgba(7,7,15,.7) !important; color: #A9AFCB; }
26  .leaflet-control-attribution a { color: #B7A1FF; }
27  .foyer { filter: drop-shadow(0 0 7px currentColor); }
28  /* Un foyer confirmé respire : on le repère tout de suite. */
29  @keyframes respirer { 50% { stroke-width: 9; stroke-opacity: .35; } }
30  .confirme { animation: respirer 2s ease-in-out infinite; }
31  @media (prefers-reduced-motion: reduce) { .confirme { animation: none; } }
32  </style>
```

Styles : carte sombre et boutons.

```javascript
33  </head>
34  <body>
35  <div id="carte"></div>
36  <script>
37  const COULEURS = ${couleursStatut};
```

Zone de la carte et couleurs reçues.

```javascript
39  function envoyer(message) {
40    const texte = JSON.stringify(message);
41    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(texte);
42    else window.parent.postMessage(texte, '*');
43  }
```

Envoie un message à l'application.

```javascript
45  let carte, calques, dernierCentre;
46
47  if (window.L) {
48    carte = L.map('carte', { zoomControl: false, attributionControl: false }).setView([31.8, -7.1], 6);
49    L.control.zoom({ position: 'topright' }).addTo(carte);
50    L.control.attribution({ position: 'topleft', prefix: 'Leaflet' }).addTo(carte);
51    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
52      maxZoom: 18, attribution: '&copy; OpenStreetMap',
53    }).addTo(carte);
54    calques = L.layerGroup().addTo(carte);
```

Crée la carte du Maroc, le zoom, les images et le calque des foyers.

```javascript
55    carte.on('click', (e) => envoyer({
56      type: 'choix', position: { latitude: e.latlng.lat, longitude: e.latlng.lng },
57    }));
58    carte.on('moveend', () => {
59      const c = carte.getCenter();
60      envoyer({ type: 'centre', position: { latitude: c.lat, longitude: c.lng } });
61    });
```

Prévient quand on touche ou déplace la carte.

```javascript
62    envoyer({ type: 'prete' });
63  } else {
64    envoyer({ type: 'erreur' });
65  }
```

Annonce si Leaflet est chargé.

```javascript
67  // Appelée par l'application à chaque changement.
68  function afficher(donnees) {
69    if (!carte) return;
70    calques.clearLayers();
71    // Les boutons de zoom restent sous les filtres de l'application.
72    document.querySelector('.leaflet-top.leaflet-right').style.top = donnees.margeHaut + 'px';
73    document.querySelector('.leaflet-top.leaflet-left').style.top = donnees.margeHaut + 'px';
```

Efface les anciens points et place les boutons.

```javascript
74    const { centre, marque, rayonKm, foyers } = donnees;
75    if (centre) {
76      const point = [centre.latitude, centre.longitude];
77      const cle = point.join();
78      if (cle !== dernierCentre) { dernierCentre = cle; carte.setView(point, donnees.zoom || 11); }
79    }
```

Recentre seulement si le centre a changé.

```javascript
80    if (marque) {
81      const point = [marque.latitude, marque.longitude];
82      if (rayonKm) {
83        L.circle(point, { radius: rayonKm * 1000, color: '${couleurs.violetClair}', weight: 1.5,
84          fillColor: '${couleurs.violet}', fillOpacity: 0.1, interactive: false }).addTo(calques);
85      }
86      L.circleMarker(point, { radius: 9, color: '#fff', weight: 3, fillOpacity: 1,
87        fillColor: '${couleurs.violet}', interactive: false }).addTo(calques);
88    }
```

Dessine la position et le cercle de 10 km.

```javascript
89    for (const f of foyers || []) {
90      // Contour en pointillé : foyer non confirmé.
91      L.circleMarker([f.latitude, f.longitude], {
92        className: 'foyer ' + f.statut, radius: 9, weight: 2.5, color: COULEURS[f.statut], fillColor: COULEURS[f.statut],
93        fillOpacity: f.statut === 'confirme' ? 0.85 : 0.25,
94        dashArray: f.statut === 'confirme' ? null : '4 4', bubblingMouseEvents: false,
95      }).on('click', () => envoyer({ type: 'foyer', id: f.id })).addTo(calques);
96    }
97  }
```

Dessine les foyers : plein si confirmé, pointillé sinon.

```javascript
 98  </script>
 99  </body>
100  </html>`;
```

Fin de la page.

<a id="f-mobile-src-composants-ecouter-js"></a>

## `mobile/src/composants/Ecouter.js`

**Rôle.** Le bouton « Écouter les conseils », qui devient « Arrêter la lecture ».

```javascript
1  // Bouton « Écouter » : utile dans un champ, ou pour qui lit difficilement.
2  import { useCallback, useEffect, useState } from 'react';
3
4  import { useLangue, useT } from '../i18n';
5  import { arreter, lire } from '../services/parole';
6  import { Bouton, Erreur } from './base';
```

Imports.

```javascript
 8  /** phrases : liste de textes à lire, dans la langue de l'application. */
 9  export default function Ecouter({ phrases }) {
10    const t = useT();
11    const langue = useLangue();
12    const [enCours, setEnCours] = useState(false);
13    const [erreur, setErreur] = useState(null);
14    const finir = useCallback(() => setEnCours(false), []);
15    // La voix se tait quand on quitte l'écran.
16    useEffect(() => () => { arreter(); }, []);
```

État : lecture en cours, erreur. Le dernier `useEffect` renvoie une fonction de nettoyage : la voix s'arrête quand on quitte l'écran.

```javascript
18    async function basculer() {
19      setErreur(null);
20      if (enCours) {
21        finir();
22        await arreter();
23        return;
24      }
```

Une lecture est en cours : on l'arrête.

```javascript
25      setEnCours(true);
26      try {
27        await lire(phrases, langue, finir);
28      } catch (e) {
29        finir();
30        setErreur(e.code ? e : { code: 'voix_absente' });
31      }
32    }
```

Sinon, on lance la lecture. S'il n'y a pas de voix, un message explique où l'ajouter.

```javascript
34    return (
35      <>
36        <Bouton variante="ligne" icone={enCours ? 'stop-circle' : 'volume-high'}
37          titre={t(enCours ? 'arreterLecture' : 'ecouter')} onPress={basculer} />
38        <Erreur erreur={erreur} />
39      </>
40    );
41  }
```

Le bouton et l'erreur éventuelle.

<a id="f-mobile-src-composants-planaction-js"></a>

## `mobile/src/composants/PlanAction.js`

**Rôle.** Le plan d'action. Un diagnostic seul ne soigne pas la plante : ici, l'agriculteur sait quoi faire et quand vérifier.

```javascript
 1  // Après le diagnostic : quoi faire, ce qui est fait, et quand vérifier.
 2  import Ionicons from '@expo/vector-icons/Ionicons';
 3  import { useState } from 'react';
 4  import { Share, StyleSheet, View } from 'react-native';
 5  import { useDispatch, useSelector } from 'react-redux';
 6
 7  import { formaterDate, useLangue, useT } from '../i18n';
 8  import { changerSuivi, prochainControle } from '../store/suivis';
 9  import { couleurs, espace, rayon, voile } from '../theme';
10  import { Bouton, Message, Texte } from './base';
11  import Ecouter from './Ecouter';
12  import { Tactile, Verre } from './Verre';
```

Imports.

```javascript
14  export default function PlanAction({ id, nom, etapes, onControler }) {
15    const t = useT();
16    const langue = useLangue();
17    const dispatch = useDispatch();
18    const suivi = useSelector((e) => e.suivis.plantes[id]);
19    const [maintenant] = useState(() => Date.now());
20    const faites = etapes.filter((e) => suivi?.faites.includes(e));
```

Lit le suivi de cette plante et les étapes déjà faites.

```javascript
21    const changer = (champs) => dispatch(changerSuivi({ id, champs: { total: etapes.length, ...champs } }));
22    const cocher = (etape) => changer({
23      faites: faites.includes(etape) ? faites.filter((e) => e !== etape) : [...faites, etape],
24    });
25    const aControler = suivi && !suivi.guerie && Date.parse(suivi.controle) <= maintenant;
```

`changer` enregistre une modification. `cocher` ajoute ou retire une étape. `aControler` : la date est passée.

```javascript
27    function partager() {
28      const liste = etapes.map((e) => `• ${e}`).join('\n');
29      // L'utilisateur peut fermer la fenêtre de partage : ce n'est pas une erreur.
30      Share.share({ message: `${nom}\n\n${t('planTitre')}\n${liste}\n\n${t('avertissement')}\nAgriVision Maroc` })
31        .catch(() => {});
32    }
```

Ouvre la fenêtre de partage du téléphone : WhatsApp, SMS, email.

```javascript
34    return (
35      <Verre teinte={couleurs.saine} style={styles.carte}>
36        <View style={styles.entete}>
37          <View style={styles.icone}><Ionicons name="checkbox" size={19} color={couleurs.saine} /></View>
38          <Texte type="sousTitre" style={styles.souple}>{t('planTitre')}</Texte>
39          <Texte poids={700} style={styles.compte}>{`${faites.length}/${etapes.length}`}</Texte>
40        </View>
41        <View style={styles.barre}>
42          <View style={[styles.progres, { width: `${(100 * faites.length) / etapes.length}%` }]} />
43        </View>
```

Titre, compte et barre de progression.

```javascript
44        {etapes.map((etape) => {
45          const faite = faites.includes(etape);
46          return (
47            <Tactile key={etape} accessibilityRole="checkbox" accessibilityState={{ checked: faite }}
48              accessibilityLabel={etape} vibration="choix" onPress={() => cocher(etape)} style={styles.etape}>
49              <Ionicons name={faite ? 'checkmark-circle' : 'ellipse-outline'} size={24}
50                color={faite ? couleurs.saine : couleurs.texteDoux} />
51              <Texte style={[styles.souple, faite && styles.faite]}>{etape}</Texte>
52            </Tactile>
53          );
54        })}
```

Une ligne par étape, à cocher. Le rôle `checkbox` permet aux lecteurs d'écran de la lire correctement.

```javascript
55        {!suivi && <Texte type="petit">{t('planAide')}</Texte>}
56        {suivi?.guerie && <Message ton="succes">{t('planGuerie')}</Message>}
```

Aide au départ, ou félicitations.

```javascript
57        {suivi && !suivi.guerie && (
58          <>
59            <Message ton={aControler ? 'doute' : 'info'}>
60              {aControler ? t('controleMaintenant')
61                : t('controlePrevu', { date: formaterDate(suivi.controle, langue) })}
62            </Message>
63            {aControler && (
64              <>
65                <Bouton icone="scan" titre={t('controler')} onPress={onControler} />
66                <Bouton variante="ligne" icone="calendar-outline" titre={t('pasMieux')}
67                  onPress={() => changer({ controle: prochainControle(Date.now()) })} />
68              </>
69            )}
70            <Bouton variante="ligne" icone="happy-outline" titre={t('marquerGuerie')}
71              onPress={() => changer({ guerie: true })} />
72          </>
73        )}
```

Date du prochain contrôle. Le jour venu : reprendre une photo, revoir dans 7 jours, ou marquer la plante comme guérie.

```javascript
74        <Ecouter phrases={[nom, t('planTitre'), ...etapes]} />
75        <Bouton variante="ligne" icone="share-social-outline" titre={t('partager')} onPress={partager} />
76      </Verre>
77    );
78  }
```

Écouter et partager.

```javascript
80  const styles = StyleSheet.create({
81    carte: { gap: 12, padding: espace.l - 4 },
82    entete: { flexDirection: 'row', alignItems: 'center', gap: 12 },
83    icone: {
84      width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center',
85      backgroundColor: voile(couleurs.saine, 0.16),
86    },
87    compte: { color: couleurs.saine },
88    barre: { height: 6, borderRadius: rayon.rond, backgroundColor: couleurs.verreFort, overflow: 'hidden' },
89    progres: { height: 6, borderRadius: rayon.rond, backgroundColor: couleurs.saine },
90    etape: { flexDirection: 'row', gap: 12, minHeight: 44, alignItems: 'center' },
91    faite: { color: couleurs.texteDoux, textDecorationLine: 'line-through' },
92    souple: { flex: 1 },
93  });
```

Styles.

<a id="f-mobile-src-composants-meteoplantes-js"></a>

## `mobile/src/composants/MeteoPlantes.js`

**Rôle.** Carte « risque de mildiou » de l'accueil.

```javascript
 1  // Accueil : le temps des trois prochains jours favorise-t-il le mildiou ?
 2  import { useCallback } from 'react';
 3  import { StyleSheet, View } from 'react-native';
 4  import { useDispatch, useSelector } from 'react-redux';
 5
 6  import { lireMeteo } from '../api/routes';
 7  import { useT } from '../i18n';
 8  import { useDonnees } from '../services/useDonnees';
 9  import { changerPreference } from '../store/preferences';
10  import { couleurs, espace, rayon, styleRisque } from '../theme';
11  import { Bouton, Message, Pastille, Squelette, Texte } from './base';
12  import { Verre } from './Verre';
13
14  const JOURS = ['aujourdhui', 'demain', 'apresDemain'];
```

Imports et noms des trois jours.

```javascript
16  function Previsions({ latitude, longitude }) {
17    const t = useT();
18    const charger = useCallback(() => lireMeteo({ latitude, longitude }), [latitude, longitude]);
19    const { donnees, charge, actualiser } = useDonnees(charger);
20    if (charge) return <Squelette hauteurs={[150]} />;
```

Demande la météo à **notre** serveur. En attendant, un bloc gris animé.

```javascript
21    if (!donnees) {
22      return (
23        <Verre style={styles.carte}>
24          <Message ton="doute">{t('meteoErreur')}</Message>
25          <Bouton variante="ligne" icone="refresh" titre={t('reessayer')} onPress={actualiser} />
26        </Verre>
27      );
28    }
```

En cas de panne : un message et « Réessayer ». Surtout pas « risque faible ».

```javascript
29    const modele = styleRisque[donnees.mildiou];
30    return (
31      <Verre teinte={modele.couleur} style={styles.carte}>
32        <Texte type="sousTitre">{t('meteoTitre')}</Texte>
33        <Pastille texte={t(`risque_${donnees.mildiou}`)} modele={modele} />
34        <Texte>{t(`meteo_${donnees.mildiou}`)}</Texte>
```

Niveau de risque et conseil.

```javascript
35        <View style={styles.jours}>
36          {donnees.jours.slice(0, JOURS.length).map((j, i) => (
37            <View key={JOURS[i]} style={styles.jour}>
38              <Texte type="petit" poids={600} numberOfLines={1} style={styles.nomJour}>{t(JOURS[i])}</Texte>
39              <Texte poids={600}>{`${j.min}° / ${j.max}°`}</Texte>
40              <Texte type="petit" style={styles.detail}>{t('meteoPluie', { mm: Math.round(j.pluie_mm) })}</Texte>
41              <Texte type="petit" style={styles.detail}>{t('meteoHumide', { heures: j.heures_humides })}</Texte>
42            </View>
43          ))}
44        </View>
45        <Texte type="petit" style={styles.detail}>{t('meteoNote')}</Texte>
46      </Verre>
47    );
48  }
```

Une case par jour : température, pluie, heures humides.

```javascript
50  export default function MeteoPlantes({ latitude, longitude }) {
51    const t = useT();
52    const dispatch = useDispatch();
53    const accord = useSelector((e) => e.preferences.accordMeteo);
54    if (accord) return <Previsions latitude={latitude} longitude={longitude} />;
55    return (
56      <Verre teinte={couleurs.cyan} style={styles.carte}>
57        <Texte type="sousTitre">{t('meteoTitre')}</Texte>
58        <Texte type="petit">{t('meteoAccord')}</Texte>
59        <Bouton variante="ligne" icone="partly-sunny" titre={t('meteoActiver')}
60          onPress={() => dispatch(changerPreference({ cle: 'accordMeteo', valeur: true }))} />
61      </Verre>
62    );
63  }
```

Sans accord, on explique ce qui sera envoyé et on attend.

```javascript
65  const styles = StyleSheet.create({
66    carte: { gap: 10 },
67    jours: { flexDirection: 'row', gap: espace.s },
68    jour: {
69      flex: 1, padding: 8, borderRadius: rayon.s, borderWidth: 1, borderColor: couleurs.bordure,
70      backgroundColor: couleurs.verre,
71    },
72    nomJour: { fontSize: 13 },
73    detail: { fontSize: 12, lineHeight: 17 },
74  });
```

Styles.

<a id="f-mobile-src-composants-lignesuivi-js"></a>

## `mobile/src/composants/LigneSuivi.js`

**Rôle.** Une plante suivie, sur l'accueil.

```javascript
 1  // Une plante suivie, sur l'accueil.
 2  import Ionicons from '@expo/vector-icons/Ionicons';
 3  import { useState } from 'react';
 4  import { Image, StyleSheet, View } from 'react-native';
 5
 6  import { formaterDate, useLangue, useT } from '../i18n';
 7  import { useNoms } from '../services/useNoms';
 8  import { couleurs, espace, rayon, voile } from '../theme';
 9  import { Texte } from './base';
10  import { Verre } from './Verre';
```

Imports.

```javascript
12  export default function LigneSuivi({ diagnostic: d, suivi, onPress }) {
13    const t = useT();
14    const langue = useLangue();
15    const { nomMaladie } = useNoms();
16    const [maintenant] = useState(() => Date.now());
17    const aControler = Date.parse(suivi.controle) <= maintenant;
18    const nom = nomMaladie(d.maladie) ?? (d.complet && `${d.complet.plante} : ${d.complet.probleme}`);
```

Cherche le nom de la maladie, ou celui donné par Gemini. Regarde si la date de contrôle est passée.

```javascript
19    return (
20      <Verre onPress={onPress} style={styles.ligne} teinte={aControler ? couleurs.doute : undefined}>
21        {d.image ? <Image source={{ uri: d.image }} style={styles.image} /> : (
22          <View style={[styles.image, styles.vide]}>
23            <Ionicons name="leaf" size={22} color={couleurs.saine} />
24          </View>
25        )}
```

Photo, ou une feuille si elle manque. Bord jaune si un contrôle est à faire.

```javascript
26        <View style={styles.texte}>
27          <Texte poids={600} numberOfLines={2}>{nom ?? t('resultat')}</Texte>
28          <Texte type="petit">{t('etapesFaites', { faites: suivi.faites.length, total: suivi.total })}</Texte>
29          <Texte type="petit" style={aControler && { color: couleurs.doute }}>
30            {aControler ? t('controleMaintenant')
31              : t('controlePrevu', { date: formaterDate(suivi.controle, langue) })}
32          </Texte>
33        </View>
34      </Verre>
35    );
36  }
```

Nom, étapes faites et date.

```javascript
38  const styles = StyleSheet.create({
39    ligne: { flexDirection: 'row', gap: espace.m, alignItems: 'center', padding: 10, paddingEnd: espace.m },
40    image: { width: 64, height: 64, borderRadius: rayon.s, alignItems: 'center', justifyContent: 'center' },
41    vide: { backgroundColor: voile(couleurs.saine, 0.14) },
42    texte: { flex: 1, gap: 2 },
43  });
```

Styles.

<a id="f-mobile-src-composants-maladiespossibles-js"></a>

## `mobile/src/composants/MaladiesPossibles.js`

**Rôle.** Quand le modèle hésite, montre les maladies les plus probables. C'est plus utile que le seul mot « incertain ».

```javascript
 1  // Quand notre modèle hésite : les maladies les plus probables, à comparer avec la plante.
 2  import Ionicons from '@expo/vector-icons/Ionicons';
 3  import { StyleSheet } from 'react-native';
 4
 5  import { useLangue, useT } from '../i18n';
 6  import { useNoms } from '../services/useNoms';
 7  import { couleurs, espace, rayon } from '../theme';
 8  import { Texte } from './base';
 9  import { Tactile, Verre } from './Verre';
10
```

Imports.

```javascript
11  export default function MaladiesPossibles({ maladies, onFiche }) {
12    const t = useT();
13    const langue = useLangue();
14    const { nomMaladie } = useNoms();
15    return (
```

Reçoit la liste des maladies et ce qu'il faut faire quand on en touche une.

```javascript
16      <Verre teinte={couleurs.doute} style={styles.carte}>
17        <Texte type="sousTitre">{t('possiblesTitre')}</Texte>
18        <Texte type="petit">{t('possiblesAide')}</Texte>
19        {maladies.map((m) => (
20          <Tactile key={m.id} onPress={() => onFiche(m.id)} accessibilityLabel={nomMaladie(m)}
21            style={styles.ligne}>
22            <Texte poids={600} style={styles.souple}>{nomMaladie(m)}</Texte>
23            <Ionicons name={langue === 'ar' ? 'chevron-back' : 'chevron-forward'} size={18}
24              color={couleurs.texteDoux} />
25          </Tactile>
26        ))}
27      </Verre>
28    );
29  }
```

Titre, conseil, puis une ligne par maladie. Toucher une ligne ouvre la fiche, pour comparer les symptômes.

```javascript
30
31  const styles = StyleSheet.create({
32    carte: { gap: 10 },
33    ligne: {
34      flexDirection: 'row', alignItems: 'center', gap: espace.s, minHeight: 48,
35      paddingHorizontal: espace.m, paddingVertical: espace.s, borderRadius: rayon.s,
36      borderWidth: 1, borderColor: couleurs.bordure, backgroundColor: couleurs.verre,
37    },
38    souple: { flex: 1 },
39  });
```

Styles.
