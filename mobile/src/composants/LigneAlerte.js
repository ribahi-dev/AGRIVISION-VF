import { StyleSheet, View } from 'react-native';

import { formaterDate, formaterDistance, useLangue, useT } from '../i18n';
import { useNoms } from '../services/useNoms';
import { couleurs, espace, styleStatut } from '../theme';
import { Pastille, Texte } from './base';
import { Verre } from './Verre';

const EXPLICATIONS = {
  en_attente: 'alerteNonConfirmee', confirme: 'alerteConfirmee', rejete: 'alerteRejetee',
};

export default function LigneAlerte({ alerte, onPress }) {
  const t = useT();
  const langue = useLangue();
  const { nomMaladie } = useNoms();
  const { foyer, lue } = alerte;
  const modele = styleStatut[foyer.statut];
  return (
    <Verre onPress={onPress} style={styles.ligne} teinte={lue ? undefined : modele.couleur}>
      <View style={styles.entete}>
        <Pastille texte={t(`statut_${foyer.statut}`)} modele={modele} />
        {!lue && (
          <View style={styles.nouvelle}>
            <View style={styles.point} />
            <Texte type="petit" poids={600} style={{ color: couleurs.cyan }}>{t('nonLue')}</Texte>
          </View>
        )}
      </View>
      <Texte poids={600}>
        {t('alerteTitre', {
          maladie: nomMaladie(foyer.maladie), distance: formaterDistance(foyer.distance_m, langue),
        })}
      </Texte>
      <Texte type="petit">{t(EXPLICATIONS[foyer.statut])}</Texte>
      <Texte type="petit" style={styles.date}>{formaterDate(alerte.date, langue)}</Texte>
    </Verre>
  );
}

const styles = StyleSheet.create({
  ligne: { gap: 6 },
  entete: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 },
  nouvelle: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  point: {
    width: 8, height: 8, borderRadius: 4, backgroundColor: couleurs.cyan,
    boxShadow: `0 0 10px ${couleurs.cyan}`,
  },
  date: { fontSize: 13, marginTop: espace.xs / 2 },
});
