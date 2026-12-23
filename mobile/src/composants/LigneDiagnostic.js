import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, StyleSheet, View } from 'react-native';

import { formaterDate, useLangue, useT } from '../i18n';
import { useNoms } from '../services/useNoms';
import { couleurs, espace, rayon, styleResultat } from '../theme';
import { Pastille, Texte } from './base';
import { Verre } from './Verre';

export const cleResultat = (resultat) =>
  (resultat === 'en_attente' ? 'en_attente_envoi' : resultat);

export default function LigneDiagnostic({ diagnostic: d, onPress }) {
  const t = useT();
  const langue = useLangue();
  const modele = styleResultat[d.resultat] ?? styleResultat.incertain;
  const statut = t(cleResultat(d.resultat));
  const { nomMaladie, nomCulture } = useNoms();
  const nom = nomMaladie(d.maladie ?? d.avis?.maladie) ?? nomCulture(d.culture)
    ?? (d.complet && `${d.complet.plante} : ${d.complet.probleme}`);
  return (
    <Verre onPress={onPress} style={styles.ligne}>
      {d.image ? <Image source={{ uri: d.image }} style={styles.image} /> : (
        <View style={[styles.image, { backgroundColor: modele.fond }]}>
          <Ionicons name={d.resultat === 'incertain' ? 'help' : 'leaf'} size={26} color={modele.couleur} />
        </View>
      )}
      <View style={styles.texte}>
        <Texte poids={600} numberOfLines={2}>
          {nom ?? statut}
        </Texte>
        {nom && !(d.complet && d.resultat === 'incertain') && <Pastille texte={statut} modele={modele} />}
        <Texte type="petit" style={styles.date}>{formaterDate(d.date, langue)}</Texte>
      </View>
      <Ionicons name={langue === 'ar' ? 'chevron-back' : 'chevron-forward'} size={18}
        color={couleurs.texteDoux} />
    </Verre>
  );
}

const styles = StyleSheet.create({
  ligne: { flexDirection: 'row', gap: espace.m, alignItems: 'center', padding: 10, paddingEnd: espace.m },
  image: {
    width: 82, height: 82, borderRadius: rayon.s, alignItems: 'center', justifyContent: 'center',
  },
  texte: { flex: 1, gap: 5 },
  date: { fontSize: 13 },
});
