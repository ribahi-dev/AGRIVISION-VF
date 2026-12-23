import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';
import { useDispatch } from 'react-redux';

import { Bouton, Ecran, Message, Texte } from '../composants/base';
import ChoixLangue from '../composants/ChoixLangue';
import { useT } from '../i18n';
import { changerPreference } from '../store/preferences';
import { couleurs, espace, rayon } from '../theme';

const ETAPES = [['camera', 'intro1'], ['reader', 'intro2'], ['notifications', 'intro3']];

export default function Presentation() {
  const t = useT();
  const dispatch = useDispatch();
  return (
    <Ecran>
      <View style={styles.entete}>
        <Ionicons name="leaf" size={44} color={couleurs.surPrincipal} />
        <Texte type="titre" style={styles.clair}>AgriVision Maroc</Texte>
        <Texte style={styles.clair}>{t('slogan')}</Texte>
      </View>
      <ChoixLangue />
      {ETAPES.map(([icone, cle]) => (
        <View key={cle} style={styles.etape}>
          <Ionicons name={icone} size={28} color={couleurs.principal} />
          <Texte style={styles.souple}>{t(cle)}</Texte>
        </View>
      ))}
      <Message ton="doute">{t('avertissement')}</Message>
      <Bouton titre={t('commencer')}
        onPress={() => dispatch(changerPreference({ cle: 'presentationVue', valeur: true }))} />
    </Ecran>
  );
}

const styles = StyleSheet.create({
  entete: { backgroundColor: couleurs.principal, borderRadius: rayon.m, padding: espace.l, gap: espace.s },
  clair: { color: couleurs.surPrincipal },
  etape: { flexDirection: 'row', alignItems: 'center', gap: espace.m },
  souple: { flex: 1 },
});
