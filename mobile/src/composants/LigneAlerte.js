import { Pressable, StyleSheet, View } from 'react-native';

import { formaterDate, formaterDistance, useLangue, useT } from '../i18n';
import { couleurs, espace, rayon, styleStatut } from '../theme';
import { Pastille, Texte } from './base';

const EXPLICATIONS = {
  en_attente: 'alerteNonConfirmee', confirme: 'alerteConfirmee', rejete: 'alerteRejetee',
};

export default function LigneAlerte({ alerte, onPress }) {
  const t = useT();
  const langue = useLangue();
  const { foyer, lue } = alerte;
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [styles.ligne, pressed && { opacity: 0.7 }]}>
      <View style={styles.entete}>
        <Pastille texte={t(`statut_${foyer.statut}`)} modele={styleStatut[foyer.statut]} />
        {!lue && <Texte type="petit" style={styles.nouvelle}>{t('nonLue')}</Texte>}
      </View>
      <Texte style={{ fontWeight: lue ? '400' : '700' }}>
        {t('alerteTitre', {
          maladie: foyer.maladie.nom, distance: formaterDistance(foyer.distance_m, langue),
        })}
      </Texte>
      <Texte type="petit">{t(EXPLICATIONS[foyer.statut])}</Texte>
      <Texte type="petit">{formaterDate(alerte.date, langue)}</Texte>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  ligne: { gap: espace.xs, padding: espace.m, backgroundColor: couleurs.carte, borderRadius: rayon.m },
  entete: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  nouvelle: { color: couleurs.principal, fontWeight: '700' },
});
