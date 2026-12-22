import { Image, Pressable, StyleSheet, View } from 'react-native';

import { formaterDate, useLangue, useT } from '../i18n';
import { couleurs, espace, rayon, styleResultat } from '../theme';
import { Pastille, Texte } from './base';

export const cleResultat = (resultat) =>
  (resultat === 'en_attente' ? 'en_attente_envoi' : resultat);

export default function LigneDiagnostic({ diagnostic: d, onPress }) {
  const t = useT();
  const langue = useLangue();
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [styles.ligne, pressed && { opacity: 0.7 }]}>
      {d.image ? <Image source={{ uri: d.image }} style={styles.image} />
        : <View style={styles.image} />}
      <View style={styles.texte}>
        <Texte style={styles.titre} numberOfLines={2}>
          {d.maladie?.nom ?? d.culture ?? t(cleResultat(d.resultat))}
        </Texte>
        <Pastille texte={t(cleResultat(d.resultat))}
          modele={styleResultat[d.resultat] ?? styleResultat.incertain} />
        <Texte type="petit">{formaterDate(d.date, langue)}</Texte>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  ligne: {
    flexDirection: 'row', gap: espace.m, alignItems: 'center', padding: espace.s,
    backgroundColor: couleurs.carte, borderRadius: rayon.m,
  },
  image: { width: 76, height: 76, borderRadius: rayon.s, backgroundColor: couleurs.bordure },
  texte: { flex: 1, gap: espace.xs },
  titre: { fontWeight: '600' },
});
