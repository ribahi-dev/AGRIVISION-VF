// Quand notre modèle hésite : les maladies les plus probables, à comparer avec la plante.
import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet } from 'react-native';

import { useLangue, useT } from '../i18n';
import { useNoms } from '../services/useNoms';
import { couleurs, espace, rayon } from '../theme';
import { Texte } from './base';
import { Tactile, Verre } from './Verre';

export default function MaladiesPossibles({ maladies, onFiche }) {
  const t = useT();
  const langue = useLangue();
  const { nomMaladie } = useNoms();
  return (
    <Verre teinte={couleurs.doute} style={styles.carte}>
      <Texte type="sousTitre">{t('possiblesTitre')}</Texte>
      <Texte type="petit">{t('possiblesAide')}</Texte>
      {maladies.map((m) => (
        <Tactile key={m.id} onPress={() => onFiche(m.id)} accessibilityLabel={nomMaladie(m)}
          style={styles.ligne}>
          <Texte poids={600} style={styles.souple}>{nomMaladie(m)}</Texte>
          <Ionicons name={langue === 'ar' ? 'chevron-back' : 'chevron-forward'} size={18}
            color={couleurs.texteDoux} />
        </Tactile>
      ))}
    </Verre>
  );
}

const styles = StyleSheet.create({
  carte: { gap: 10 },
  ligne: {
    flexDirection: 'row', alignItems: 'center', gap: espace.s, minHeight: 48,
    paddingHorizontal: espace.m, paddingVertical: espace.s, borderRadius: rayon.s,
    borderWidth: 1, borderColor: couleurs.bordure, backgroundColor: couleurs.verre,
  },
  souple: { flex: 1 },
});
