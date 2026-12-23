// Petits composants réutilisés par tous les écrans.
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import Animated, {
  interpolateColor, useAnimatedStyle, useSharedValue, withRepeat, withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cleErreur, useLangue, useT } from '../i18n';
import {
  couleurs, degrades, espace, HAUTEUR_BARRE, HAUTEUR_ENTETE, police, rayon, taille, voile,
} from '../theme';
import Fond from './Fond';
import { Entree, Tactile, Verre } from './Verre';

/** Place à laisser en haut et en bas. onglet : l'écran passe sous la barre flottante. */
export function useMarges(onglet) {
  const { top, bottom } = useSafeAreaInsets();
  return {
    paddingTop: top + (onglet ? espace.m : HAUTEUR_ENTETE + espace.m),
    paddingBottom: bottom + (onglet ? HAUTEUR_BARRE + espace.xl : espace.l),
  };
}

/** Fond commun, défilement et clavier qui ne cache pas les champs. */
export function Ecran({ children, rafraichissement, onglet, teinte }) {
  const marges = useMarges(onglet);
  return (
    <View style={styles.plein}>
      <Fond teinte={teinte} />
      <KeyboardAvoidingView style={styles.plein} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={[styles.contenu, marges]} refreshControl={rafraichissement}
          keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {/* Sur tablette, le contenu reste à une largeur lisible. */}
          <View style={styles.colonne}>{children}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

// Calculé ici : une animation ne peut pas appeler une fonction ordinaire comme voile().
const CHAMP_ACTIF = voile(couleurs.violet, 0.14);
const POIDS = { titre: 700, sousTitre: 600, geant: 700 };

export function Texte({ style, type = 'normal', poids = POIDS[type] ?? 400, ...props }) {
  const langue = useLangue();
  // Le resserrement des grands titres casserait les liaisons entre lettres arabes.
  const serre = langue === 'fr' && (type === 'titre' || type === 'geant') && styles.serre;
  return (
    <Text style={[styles.texte, langue === 'ar' && styles.arabe, styles[type], serre, { fontFamily: police(langue, poids) }, style]}
      {...props} />
  );
}

/** Rond en verre avec une icône. */
export function BoutonIcone({ icone, libelle, onPress, actif, style }) {
  return (
    <Tactile accessibilityLabel={libelle} onPress={onPress} enfonce={0.9} hitSlop={6}
      style={[styles.rond, actif && styles.rondActif, style]}>
      <Ionicons name={icone} size={21} color={actif ? couleurs.fond : couleurs.texte} />
    </Tactile>
  );
}

export function Bouton({ titre, onPress, icone, variante = 'plein', charge, inactif }) {
  const plein = variante === 'plein';
  const couleur = variante === 'danger' ? couleurs.malade : couleurs.texte;
  const bloque = charge || inactif;
  return (
    <Tactile
      accessibilityState={{ disabled: Boolean(bloque), busy: Boolean(charge) }}
      disabled={bloque} onPress={onPress}
      style={[
        styles.bouton, plein ? styles.boutonPlein : styles.boutonVerre,
        variante === 'danger' && styles.boutonDanger, inactif && { opacity: 0.45 },
      ]}>
      {plein && (
        <LinearGradient colors={degrades.principal} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={styles.boutonFond} />
      )}
      {charge ? <ActivityIndicator color={couleur} />
        : icone && <Ionicons name={icone} size={20} color={couleur} />}
      <Texte poids={600} style={[styles.boutonTexte, { color: couleur }]}>{titre}</Texte>
    </Tactile>
  );
}

/** Champ de saisie : le bord s'illumine quand on écrit. */
export function Champ({ libelle, aide, erreur, style, icone, secret, onFocus, onBlur, ...props }) {
  const t = useT();
  const langue = useLangue();
  const [visible, setVisible] = useState(false);
  const actif = useSharedValue(0);
  const cadre = useAnimatedStyle(() => ({
    borderColor: erreur ? couleurs.malade
      : interpolateColor(actif.value, [0, 1], [couleurs.bordure, couleurs.violetClair]),
    backgroundColor: interpolateColor(
      actif.value, [0, 1], [couleurs.verre, CHAMP_ACTIF]),
  }), [erreur]);
  return (
    <View style={styles.champ}>
      <Texte type="petit" poids={500}>{libelle}</Texte>
      <Animated.View style={[styles.cadre, cadre]}>
        {icone && <Ionicons name={icone} size={19} color={couleurs.texteDoux} />}
        <TextInput
          accessibilityLabel={libelle} placeholderTextColor={couleurs.texteDoux}
          selectionColor={couleurs.violet} cursorColor={couleurs.cyan} keyboardAppearance="dark"
          secureTextEntry={secret && !visible}
          onFocus={(e) => { actif.set(withTiming(1, { duration: 180 })); onFocus?.(e); }}
          onBlur={(e) => { actif.set(withTiming(0, { duration: 180 })); onBlur?.(e); }}
          style={[
            styles.saisie, { fontFamily: police(langue), textAlign: langue === 'ar' ? 'right' : 'left' },
            props.multiline && styles.saisieHaute, style,
          ]} {...props} />
        {secret && (
          <Tactile enfonce={0.9} hitSlop={12} onPress={() => setVisible(!visible)}
            accessibilityLabel={t(visible ? 'masquerMotDePasse' : 'afficherMotDePasse')}>
            <Ionicons name={visible ? 'eye-off-outline' : 'eye-outline'} size={20}
              color={couleurs.texteDoux} />
          </Tactile>
        )}
      </Animated.View>
      {erreur ? <Texte type="petit" style={{ color: couleurs.malade }}>{erreur}</Texte>
        : aide ? <Texte type="petit">{aide}</Texte> : null}
    </View>
  );
}

const TONS = {
  info: [couleurs.cyan, 'information-circle'],
  succes: [couleurs.saine, 'checkmark-circle'],
  doute: [couleurs.doute, 'warning'],
  erreur: [couleurs.malade, 'alert-circle'],
};

export function Message({ ton = 'info', children }) {
  const [couleur, icone] = TONS[ton];
  return (
    <View accessibilityRole="alert"
      style={[styles.message, { backgroundColor: voile(couleur, 0.11), borderColor: voile(couleur, 0.32) }]}>
      <Ionicons name={icone} size={20} color={couleur} />
      <Texte style={styles.messageTexte}>{children}</Texte>
    </View>
  );
}

/** Message d'erreur traduit, avec un bouton pour réessayer si c'est utile. */
export function Erreur({ erreur, onReessayer }) {
  const t = useT();
  if (!erreur) return null;
  return (
    <Entree style={{ gap: espace.s }}>
      <Message ton="erreur">{t(cleErreur(erreur))}</Message>
      {onReessayer && (
        <Bouton variante="ligne" icone="refresh" titre={t('reessayer')} onPress={onReessayer} />
      )}
    </Entree>
  );
}

export function Vide({ icone, titre, aide }) {
  return (
    <Verre style={styles.vide}>
      <View style={styles.videIcone}><Ionicons name={icone} size={30} color={couleurs.violetClair} /></View>
      <Texte poids={600} style={styles.centre}>{titre}</Texte>
      {aide && <Texte type="petit" style={styles.centre}>{aide}</Texte>}
    </Verre>
  );
}

/** Formes grises qui respirent pendant un chargement : l'écran garde sa mise en page. */
export function Squelette({ hauteurs = [120, 84, 84] }) {
  const lueur = useSharedValue(0.45);
  useEffect(() => { lueur.set(withRepeat(withTiming(1, { duration: 850 }), -1, true)); }, [lueur]);
  const anime = useAnimatedStyle(() => ({ opacity: lueur.value }));
  return (
    <Animated.View accessibilityRole="progressbar" style={[{ gap: espace.m }, anime]}>
      {hauteurs.map((height, i) => <View key={i} style={[styles.squelette, { height }]} />)}
    </Animated.View>
  );
}

export function Attente() {
  return (
    <View style={styles.attente}>
      <Fond />
      <ActivityIndicator size="large" color={couleurs.violetClair} />
    </View>
  );
}

export function Pastille({ texte, modele }) {
  return (
    <View style={[styles.pastille, { backgroundColor: modele.fond, borderColor: voile(modele.couleur, 0.34) }]}>
      <Ionicons name={modele.icone} size={14} color={modele.couleur} />
      <Texte type="petit" poids={600} style={{ color: modele.couleur }}>{texte}</Texte>
    </View>
  );
}

/** Rangée de choix : un seul est actif. */
export function Choix({ options, valeur, onChange }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.choix} style={styles.choixZone}>
      {options.map((o) => {
        const actif = o.valeur === valeur;
        return (
          <Tactile
            key={String(o.valeur)} accessibilityState={{ selected: actif }} vibration="choix"
            onPress={() => onChange(o.valeur)} style={[styles.option, actif && styles.optionActive]}>
            <Texte type="petit" poids={600} style={{ color: actif ? couleurs.fond : couleurs.texte }}>
              {o.titre}
            </Texte>
          </Tactile>
        );
      })}
    </ScrollView>
  );
}

/** Titre d'une partie de l'écran, avec un lien facultatif. */
export function TitrePartie({ titre, lien, onLien }) {
  return (
    <View style={styles.titrePartie}>
      <Texte type="sousTitre" accessibilityRole="header" style={styles.souple}>{titre}</Texte>
      {lien && (
        <Tactile onPress={onLien} hitSlop={12}>
          <Texte type="petit" poids={600} style={{ color: couleurs.violetClair }}>{lien}</Texte>
        </Tactile>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  plein: { flex: 1, backgroundColor: 'transparent' },
  contenu: { flexGrow: 1, paddingHorizontal: espace.m + 4 },
  colonne: { width: '100%', maxWidth: 640, alignSelf: 'center', gap: espace.m, flexGrow: 1 },
  texte: { color: couleurs.texte, fontSize: taille.normal, lineHeight: 24 },
  normal: {},
  petit: { color: couleurs.texteDoux, fontSize: taille.petit, lineHeight: 20 },
  titre: { fontSize: taille.titre, lineHeight: 38 },
  geant: { fontSize: taille.geant, lineHeight: 48 },
  sousTitre: { fontSize: taille.sousTitre, lineHeight: 26 },
  arabe: { writingDirection: 'rtl' },
  serre: { letterSpacing: -0.7 },
  rond: {
    width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
    backgroundColor: couleurs.verreFort, borderWidth: 1, borderColor: couleurs.bordure,
  },
  rondActif: { backgroundColor: couleurs.texte },
  bouton: {
    minHeight: 56, borderRadius: rayon.m, paddingHorizontal: espace.m, paddingVertical: espace.s,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
  },
  boutonPlein: { boxShadow: `0 10px 28px ${voile(couleurs.violet, 0.38)}` },
  boutonFond: {
    position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, borderRadius: rayon.m, borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  boutonVerre: { backgroundColor: couleurs.verreFort, borderWidth: 1, borderColor: couleurs.bordure },
  boutonDanger: {
    backgroundColor: voile(couleurs.malade, 0.1), borderColor: voile(couleurs.malade, 0.36),
  },
  boutonTexte: { textAlign: 'center', flexShrink: 1 },
  champ: { gap: 6 },
  cadre: {
    flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: rayon.s + 2,
    paddingHorizontal: espace.m,
  },
  saisie: {
    flex: 1, minWidth: 0, minHeight: 54, paddingVertical: espace.s, fontSize: taille.normal,
    color: couleurs.texte, outlineStyle: 'none',
  },
  saisieHaute: { minHeight: 110, textAlignVertical: 'top', paddingTop: espace.m },
  message: {
    flexDirection: 'row', gap: 10, padding: 14, borderRadius: rayon.s + 2, borderWidth: 1,
    alignItems: 'flex-start',
  },
  messageTexte: { flex: 1, fontSize: 15, lineHeight: 21 },
  vide: { alignItems: 'center', gap: espace.s, padding: espace.l },
  videIcone: {
    width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center',
    backgroundColor: voile(couleurs.violet, 0.16), marginBottom: espace.xs,
  },
  centre: { textAlign: 'center' },
  souple: { flex: 1 },
  squelette: {
    borderRadius: rayon.m, backgroundColor: couleurs.verre, borderWidth: 1, borderColor: couleurs.bordure,
  },
  attente: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pastille: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 5,
    paddingHorizontal: 10, paddingVertical: 3, borderRadius: rayon.rond, borderWidth: 1,
  },
  choixZone: { flexGrow: 0 },
  choix: { gap: espace.s, paddingVertical: 2 },
  option: {
    minHeight: 44, justifyContent: 'center', paddingHorizontal: espace.m, borderRadius: rayon.rond,
    borderWidth: 1, borderColor: couleurs.bordure, backgroundColor: couleurs.verreFort,
  },
  optionActive: { backgroundColor: couleurs.texte, borderColor: couleurs.texte },
  titrePartie: { flexDirection: 'row', alignItems: 'center', gap: espace.s, marginTop: espace.s },
});
