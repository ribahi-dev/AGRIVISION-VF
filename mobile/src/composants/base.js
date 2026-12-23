// Petits composants réutilisés par tous les écrans.
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text,
  TextInput, View,
} from 'react-native';

import { cleErreur, useT } from '../i18n';
import { couleurs, espace, police, rayon } from '../theme';

/** Fond commun, défilement et clavier qui ne cache pas les champs. */
export function Ecran({ children, rafraichissement }) {
  return (
    <KeyboardAvoidingView
      style={styles.fond} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView
        contentContainerStyle={styles.contenu} keyboardShouldPersistTaps="handled"
        refreshControl={rafraichissement}>
        {/* Sur tablette, le contenu reste à une largeur lisible. */}
        <View style={styles.colonne}>{children}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Texte({ style, type = 'normal', ...props }) {
  return <Text style={[styles.texte, styles[type], style]} {...props} />;
}

export function Bouton({ titre, onPress, icone, variante = 'plein', charge, inactif }) {
  const plein = variante === 'plein';
  const couleur = plein ? couleurs.surPrincipal
    : variante === 'danger' ? couleurs.erreur : couleurs.principal;
  const bloque = charge || inactif;
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ disabled: bloque, busy: charge }}
      disabled={bloque} onPress={onPress}
      style={({ pressed }) => [
        styles.bouton, plein ? styles.boutonPlein : styles.boutonLigne,
        variante === 'danger' && { borderColor: couleurs.erreur },
        (pressed || bloque) && { opacity: 0.6 },
      ]}>
      {charge ? <ActivityIndicator color={couleur} />
        : icone && <Ionicons name={icone} size={22} color={couleur} />}
      <Text style={[styles.boutonTexte, { color: couleur }]}>{titre}</Text>
    </Pressable>
  );
}

export function Champ({ libelle, aide, erreur, style, ...props }) {
  return (
    <View style={styles.champ}>
      <Texte style={styles.libelle}>{libelle}</Texte>
      <TextInput
        accessibilityLabel={libelle} placeholderTextColor={couleurs.texteDoux}
        style={[styles.saisie, erreur && { borderColor: couleurs.erreur }, style]} {...props} />
      {erreur ? <Texte type="petit" style={{ color: couleurs.erreur }}>{erreur}</Texte>
        : aide ? <Texte type="petit">{aide}</Texte> : null}
    </View>
  );
}

const TONS = {
  info: [couleurs.principalClair, couleurs.principal, 'information-circle'],
  doute: [couleurs.douteClair, couleurs.doute, 'warning'],
  erreur: [couleurs.erreurClair, couleurs.erreur, 'alert-circle'],
};

export function Message({ ton = 'info', children }) {
  const [fond, couleur, icone] = TONS[ton];
  return (
    <View accessibilityRole="alert" style={[styles.message, { backgroundColor: fond }]}>
      <Ionicons name={icone} size={22} color={couleur} />
      <Texte style={[styles.souple, { color: couleur }]}>{children}</Texte>
    </View>
  );
}

/** Message d'erreur traduit, avec un bouton pour réessayer si c'est utile. */
export function Erreur({ erreur, onReessayer }) {
  const t = useT();
  if (!erreur) return null;
  return (
    <View style={{ gap: espace.s }}>
      <Message ton="erreur">{t(cleErreur(erreur))}</Message>
      {onReessayer && (
        <Bouton variante="ligne" icone="refresh" titre={t('reessayer')} onPress={onReessayer} />
      )}
    </View>
  );
}

export function Vide({ icone, titre, aide }) {
  return (
    <View style={styles.vide}>
      <Ionicons name={icone} size={40} color={couleurs.texteDoux} />
      <Texte style={styles.centre}>{titre}</Texte>
      {aide && <Texte type="petit" style={styles.centre}>{aide}</Texte>}
    </View>
  );
}

export function Attente() {
  return <ActivityIndicator size="large" color={couleurs.principal} style={styles.attente} />;
}

export function Pastille({ texte, modele }) {
  return (
    <View style={[styles.pastille, { backgroundColor: modele.fond }]}>
      <Ionicons name={modele.icone} size={16} color={modele.couleur} />
      <Text style={[styles.pastilleTexte, { color: modele.couleur }]}>{texte}</Text>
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
          <Pressable
            key={String(o.valeur)} accessibilityRole="button" accessibilityState={{ selected: actif }}
            onPress={() => onChange(o.valeur)} style={[styles.option, actif && styles.optionActive]}>
            <Text style={[styles.optionTexte, actif && { color: couleurs.surPrincipal }]}>
              {o.titre}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fond: { flex: 1, backgroundColor: couleurs.fond },
  contenu: { flexGrow: 1, padding: espace.m, paddingBottom: espace.xl },
  colonne: { width: '100%', maxWidth: 640, alignSelf: 'center', gap: espace.m },
  texte: { color: couleurs.texte, fontSize: police.normal, lineHeight: 23 },
  normal: {},
  petit: { color: couleurs.texteDoux, fontSize: police.petit, lineHeight: 20 },
  titre: { fontSize: police.titre, lineHeight: 34, fontWeight: '700' },
  sousTitre: { fontSize: police.sousTitre, lineHeight: 26, fontWeight: '600' },
  bouton: {
    minHeight: 54, borderRadius: rayon.m, paddingHorizontal: espace.m, paddingVertical: espace.s,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: espace.s,
  },
  boutonPlein: { backgroundColor: couleurs.principal },
  boutonLigne: { borderWidth: 1.5, borderColor: couleurs.principal },
  boutonTexte: { fontSize: 17, fontWeight: '600', textAlign: 'center', flexShrink: 1 },
  champ: { gap: espace.xs },
  libelle: { fontWeight: '600' },
  saisie: {
    minHeight: 52, borderWidth: 1.5, borderColor: couleurs.bordure, borderRadius: rayon.s,
    backgroundColor: couleurs.carte, paddingHorizontal: espace.m, paddingVertical: espace.s,
    fontSize: police.normal, color: couleurs.texte,
  },
  message: { flexDirection: 'row', gap: espace.s, padding: espace.m, borderRadius: rayon.s },
  souple: { flex: 1 },
  vide: { alignItems: 'center', gap: espace.s, padding: espace.l },
  centre: { textAlign: 'center' },
  attente: { padding: espace.xl },
  pastille: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: espace.xs,
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20,
  },
  pastilleTexte: { fontSize: police.petit, fontWeight: '600' },
  choixZone: { flexGrow: 0 },
  choix: { gap: espace.s, paddingVertical: espace.xs },
  option: {
    minHeight: 44, justifyContent: 'center', paddingHorizontal: espace.m, borderRadius: 22,
    borderWidth: 1, borderColor: couleurs.bordure, backgroundColor: couleurs.carte,
  },
  optionActive: { backgroundColor: couleurs.principal, borderColor: couleurs.principal },
  optionTexte: { color: couleurs.texte, fontSize: police.normal },
});
