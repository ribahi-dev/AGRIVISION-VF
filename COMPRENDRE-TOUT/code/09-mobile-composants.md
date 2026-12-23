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
 8  import { useT } from '../i18n';
 9  import { normaliserServeur } from '../services/serveur';
10  import { vibrer } from '../services/vibration';
11  import { changerPreference } from '../store/preferences';
12  import { couleurs, espace } from '../theme';
13  import { Bouton, Champ, Message, Texte } from './base';
14  import { Entree, Tactile, Verre } from './Verre';
```

Imports.

```javascript
16  export default function ReglageServeur() {
17    const t = useT();
18    const dispatch = useDispatch();
19    const actuel = useSelector((e) => e.preferences.serveur);
20    const [ouvert, setOuvert] = useState(false);
21    const [saisie, setSaisie] = useState(actuel.replace(/\/api$/, ''));
22    const [probleme, setProbleme] = useState(null);
23    const [etat, setEtat] = useState('attente'); // attente, essai, ok
```

État : panneau ouvert, texte tapé, problème et étape.

```javascript
25    async function enregistrer() {
26      const adresse = normaliserServeur(saisie);
27      setProbleme(adresse ? null : 'serveurInvalide');
28      if (!adresse) return;
29      setEtat('essai');
30      const repond = await testerServeur(adresse).catch(() => false);
31      setEtat(repond ? 'ok' : 'attente');
```

Vérifie l'adresse, puis teste si le serveur répond.

```javascript
32      if (!repond) {
33        vibrer.attention();
34        setProbleme('serveurMuet');
35        return;
36      }
37      vibrer.succes();
38      dispatch(changerPreference({ cle: 'serveur', valeur: adresse }));
39    }
```

Pas de réponse : message. Réponse : enregistre l'adresse.

```javascript
41    return (
42      <View style={styles.zone}>
43        <Tactile style={styles.lien} onPress={() => setOuvert(!ouvert)}
44          accessibilityState={{ expanded: ouvert }}>
45          <Ionicons name="server-outline" size={15} color={couleurs.texteDoux} />
46          <Texte type="petit">{t('serveur')}</Texte>
47          <Ionicons name={ouvert ? 'chevron-up' : 'chevron-down'} size={15} color={couleurs.texteDoux} />
48        </Tactile>
```

Lien qui ouvre et ferme le panneau.

```javascript
49        {ouvert && (
50          <Entree>
51            <Verre style={styles.bloc}>
52              <Champ libelle={t('serveur')} aide={t('serveurAide')} erreur={probleme && t(probleme)}
53                testID="serveur" selectTextOnFocus value={saisie} onChangeText={(x) => { setSaisie(x); setEtat('attente'); }}
54                autoCapitalize="none" autoCorrect={false} keyboardType="url" />
55              {etat === 'ok' && <Message ton="succes">{t('serveurOk')}</Message>}
56              <Bouton variante="ligne" titre={t('enregistrer')} charge={etat === 'essai'}
57                onPress={enregistrer} />
58            </Verre>
59          </Entree>
60        )}
61      </View>
62    );
63  }
```

Champ, confirmation et bouton.

```javascript
65  const styles = StyleSheet.create({
66    zone: { gap: espace.s, marginTop: 'auto' },
67    lien: { flexDirection: 'row', alignSelf: 'center', alignItems: 'center', gap: 6, minHeight: 44 },
68    bloc: { gap: espace.m },
69  });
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
13  import { Entree, Verre } from './Verre';
```

Imports. La règle : rien ne part sans accord.

```javascript
15  const PARTIES = [
16    ['symptomes', 'eye', couleurs.malade],
17    ['causes', 'bug', couleurs.doute],
18    ['traitements', 'medkit', couleurs.saine],
19    ['prevention', 'shield-checkmark', couleurs.cyan],
20    ['autres_possibilites', 'git-compare', couleurs.violetClair],
21  ];
22  const COULEURS_ETAT = { saine: couleurs.saine, indetermine: couleurs.doute };
```

Les cinq parties et leurs couleurs.

```javascript
24  function Jauge({ libelle, niveau }) {
25    return (
26      <View style={styles.jauge}>
27        <Texte type="petit">{libelle}</Texte>
28        <Texte poids={600}>{niveau}</Texte>
29      </View>
30    );
31  }
```

Petite case « certitude » ou « gravité ».

```javascript
33  function Contenu({ complet: c }) {
34    const t = useT();
35    if (!c.est_une_plante) {
36      return <Message ton="doute">{`${t('pasUnePlante')} ${t('pasUnePlanteAide')}`}</Message>;
37    }
38    const couleur = COULEURS_ETAT[c.etat] ?? couleurs.malade;
```

Si la photo ne montre pas de plante, un simple message.

```javascript
39    return (
40      <>
41        <Entree>
42          <Verre teinte={couleur} style={styles.carte}>
43            <Texte type="petit" poids={600} style={styles.accent}>{t('complet')}</Texte>
44            <View>
45              <Texte type="sousTitre">{c.plante}</Texte>
46              {c.nom_scientifique ? <Texte type="petit" style={styles.latin}>{c.nom_scientifique}</Texte> : null}
47            </View>
48            <Texte type="titre" style={styles.probleme}>{c.probleme}</Texte>
49            <Texte>{c.resume}</Texte>
```

Carte principale : plante, nom latin, problème et résumé.

```javascript
50            <View style={styles.jauges}>
51              <Jauge libelle={t('certitude')} niveau={t(`niveau_${c.certitude}`)} />
52              {c.etat !== 'saine' && <Jauge libelle={t('gravite')} niveau={t(`niveau_${c.gravite}`)} />}
53            </View>
54          </Verre>
55        </Entree>
```

Certitude, et gravité seulement si la plante n'est pas saine.

```javascript
56        {PARTIES.filter(([cle]) => c[cle].length > 0).map(([cle, icone, teinte], rang) => (
57          <Entree key={cle} rang={rang + 1}>
58            <Verre style={styles.carte}>
59              <View style={styles.titre}>
60                <View style={[styles.icone, { backgroundColor: voile(teinte, 0.16) }]}>
61                  <Ionicons name={icone} size={19} color={teinte} />
62                </View>
63                <Texte type="sousTitre" style={styles.souple}>{t(cle)}</Texte>
64              </View>
```

Une carte par partie non vide.

```javascript
65              {c[cle].map((ligne) => (
66                <View key={ligne} style={styles.ligne}>
67                  <View style={[styles.puce, { backgroundColor: teinte }]} />
68                  <Texte style={styles.souple}>{ligne}</Texte>
69                </View>
70              ))}
71            </Verre>
72          </Entree>
73        ))}
74        <Texte type="petit">{t('completNote')}</Texte>
75      </>
76    );
77  }
```

Les phrases de la partie, puis l'avertissement.

```javascript
79  export default function DiagnosticComplet({ diagnostic }) {
80    const t = useT();
81    const langue = useLangue();
82    const dispatch = useDispatch();
83    const accord = useSelector((e) => e.preferences.accordComplet);
84    const [complet, setComplet] = useState(null);
85    const [charge, setCharge] = useState(false);
86    const [erreur, setErreur] = useState(null);
87    const { id, resultat } = diagnostic;
```

État du composant.

```javascript
89    const demander = useCallback(async (dejaVu) => {
90      setErreur(null);
91      setCharge(!dejaVu);
92      const { payload, error } = await dispatch(diagnostiquerComplet({ id, dejaVu }));
93      if (error) setErreur(payload);
94      else setComplet(payload);
95      setCharge(false);
96    }, [dispatch, id]);
```

Demande au store, puis range la réponse ou l'erreur.

```javascript
 98    // Notre modèle ne connaît pas la plante : si l'accord est déjà donné, l'IA en ligne prend le
 99    // relais toute seule. Sinon, on montre seulement un diagnostic complet déjà reçu.
100    useEffect(() => { demander(!(accord && resultat === 'incertain')); }, [demander, accord, resultat, langue]);
```

Automatique seulement si l'accord est donné et que notre IA est incertaine.

```javascript
102    async function accepter() {
103      if (!accord) await dispatch(changerPreference({ cle: 'accordComplet', valeur: true }));
104      // Pour un résultat incertain, l'accord relance déjà la demande ci-dessus.
105      if (accord || resultat !== 'incertain') await demander(false);
106    }
```

Enregistre l'accord, puis lance la demande si nécessaire.

```javascript
108    if (complet) return <Contenu complet={complet} />;
109    if (charge) {
110      return (
111        <View accessibilityLiveRegion="polite" style={styles.attente}>
112          <Texte poids={600}>{t('completEnCours')}</Texte>
113          <Squelette />
114        </View>
115      );
116    }
```

Résultat, ou attente.

```javascript
117    return (
118      <Verre teinte={couleurs.violet} style={styles.carte}>
119        <View style={styles.titre}>
120          <View style={[styles.icone, { backgroundColor: voile(couleurs.violet, 0.3) }]}>
121            <Ionicons name="sparkles" size={19} color={couleurs.violetClair} />
122          </View>
123          <Texte type="sousTitre" style={styles.souple}>{t('complet')}</Texte>
124        </View>
125        <Texte>{t(resultat === 'incertain' ? 'completAide' : 'completVerifier')}</Texte>
126        {!accord && <Texte type="petit">{t('completAccord')}</Texte>}
127        <Erreur erreur={erreur} />
128        <Bouton icone="sparkles" titre={t(accord ? 'completLancer' : 'completDemander')} onPress={accepter} />
129      </Verre>
130    );
131  }
```

Carte de proposition avec le texte d'accord.

```javascript
133  const styles = StyleSheet.create({
134    carte: { gap: 12, padding: espace.l - 4 },
135    accent: { color: couleurs.violetClair },
136    latin: { fontStyle: 'italic' },
137    probleme: { fontSize: 24, lineHeight: 31 },
138    jauges: { flexDirection: 'row', gap: 12 },
139    jauge: {
140      flex: 1, padding: 12, borderRadius: rayon.s, borderWidth: 1, borderColor: couleurs.bordure,
141      backgroundColor: couleurs.verre,
142    },
143    titre: { flexDirection: 'row', alignItems: 'center', gap: 12 },
144    icone: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
145    ligne: { flexDirection: 'row', gap: 12 },
146    puce: { width: 6, height: 6, borderRadius: 3, marginTop: 9 },
147    souple: { flex: 1 },
148    attente: { gap: 12 },
149  });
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
28  </style>
```

Styles : carte sombre et boutons.

```javascript
29  </head>
30  <body>
31  <div id="carte"></div>
32  <script>
33  const COULEURS = ${couleursStatut};
```

Zone de la carte et couleurs reçues.

```javascript
35  function envoyer(message) {
36    const texte = JSON.stringify(message);
37    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(texte);
38    else window.parent.postMessage(texte, '*');
39  }
```

Envoie un message à l'application.

```javascript
41  let carte, calques, dernierCentre;
42
43  if (window.L) {
44    carte = L.map('carte', { zoomControl: false, attributionControl: false }).setView([31.8, -7.1], 6);
45    L.control.zoom({ position: 'topright' }).addTo(carte);
46    L.control.attribution({ position: 'topleft', prefix: 'Leaflet' }).addTo(carte);
47    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
48      maxZoom: 18, attribution: '&copy; OpenStreetMap',
49    }).addTo(carte);
50    calques = L.layerGroup().addTo(carte);
```

Crée la carte du Maroc, le zoom, les images et le calque des foyers.

```javascript
51    carte.on('click', (e) => envoyer({
52      type: 'choix', position: { latitude: e.latlng.lat, longitude: e.latlng.lng },
53    }));
54    carte.on('moveend', () => {
55      const c = carte.getCenter();
56      envoyer({ type: 'centre', position: { latitude: c.lat, longitude: c.lng } });
57    });
```

Prévient quand on touche ou déplace la carte.

```javascript
58    envoyer({ type: 'prete' });
59  } else {
60    envoyer({ type: 'erreur' });
61  }
```

Annonce si Leaflet est chargé.

```javascript
63  // Appelée par l'application à chaque changement.
64  function afficher(donnees) {
65    if (!carte) return;
66    calques.clearLayers();
67    // Les boutons de zoom restent sous les filtres de l'application.
68    document.querySelector('.leaflet-top.leaflet-right').style.top = donnees.margeHaut + 'px';
69    document.querySelector('.leaflet-top.leaflet-left').style.top = donnees.margeHaut + 'px';
```

Efface les anciens points et place les boutons.

```javascript
70    const { centre, marque, rayonKm, foyers } = donnees;
71    if (centre) {
72      const point = [centre.latitude, centre.longitude];
73      const cle = point.join();
74      if (cle !== dernierCentre) { dernierCentre = cle; carte.setView(point, donnees.zoom || 11); }
75    }
```

Recentre seulement si le centre a changé.

```javascript
76    if (marque) {
77      const point = [marque.latitude, marque.longitude];
78      if (rayonKm) {
79        L.circle(point, { radius: rayonKm * 1000, color: '${couleurs.violetClair}', weight: 1.5,
80          fillColor: '${couleurs.violet}', fillOpacity: 0.1, interactive: false }).addTo(calques);
81      }
82      L.circleMarker(point, { radius: 9, color: '#fff', weight: 3, fillOpacity: 1,
83        fillColor: '${couleurs.violet}', interactive: false }).addTo(calques);
84    }
```

Dessine la position et le cercle de 10 km.

```javascript
85    for (const f of foyers || []) {
86      // Contour en pointillé : foyer non confirmé.
87      L.circleMarker([f.latitude, f.longitude], {
88        className: 'foyer', radius: 9, weight: 2.5, color: COULEURS[f.statut], fillColor: COULEURS[f.statut],
89        fillOpacity: f.statut === 'confirme' ? 0.85 : 0.25,
90        dashArray: f.statut === 'confirme' ? null : '4 4', bubblingMouseEvents: false,
91      }).on('click', () => envoyer({ type: 'foyer', id: f.id })).addTo(calques);
92    }
93  }
```

Dessine les foyers : plein si confirmé, pointillé sinon.

```javascript
94  </script>
95  </body>
96  </html>`;
```

Fin de la page.
