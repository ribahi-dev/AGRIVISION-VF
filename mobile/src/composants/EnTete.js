// En-tête des écrans de détail : bouton retour en verre et titre centré.
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLangue, useT } from '../i18n';
import { couleurs, espace, voile } from '../theme';
import { BoutonIcone, Texte } from './base';

export default function EnTete({ navigation, options, back }) {
  const t = useT();
  const langue = useLangue();
  const { top } = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[styles.barre, { paddingTop: top + espace.s }]}>
      {/* Le contenu qui défile s'efface sous l'en-tête. */}
      <LinearGradient pointerEvents="none" style={StyleSheet.absoluteFill} locations={[0, 0.7, 1]}
        colors={[couleurs.fondHaut, voile(couleurs.fondHaut, 0.86), voile(couleurs.fondHaut, 0)]} />
      {back ? (
        <BoutonIcone icone={langue === 'ar' ? 'chevron-forward' : 'chevron-back'}
          libelle={t('retour')} onPress={navigation.goBack} />
      ) : <View style={styles.vide} />}
      <Texte poids={600} numberOfLines={1} accessibilityRole="header" style={styles.titre}>
        {options.title}
      </Texte>
      <View style={styles.vide} />
    </View>
  );
}

const styles = StyleSheet.create({
  barre: {
    flexDirection: 'row', alignItems: 'center', gap: espace.s, paddingHorizontal: espace.m,
    paddingBottom: espace.m,
  },
  titre: { flex: 1, textAlign: 'center' },
  vide: { width: 44 },
});
