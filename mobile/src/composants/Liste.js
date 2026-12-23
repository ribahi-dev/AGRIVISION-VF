// Longue liste : FlatList ne dessine que les lignes visibles.
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { couleurs, espace } from '../theme';
import { useMarges } from './base';
import Fond from './Fond';

export default function Liste({ onglet, chargement, onActualiser, ...props }) {
  const marges = useMarges(onglet);
  return (
    <View style={styles.plein}>
      <Fond />
      <FlatList
        style={styles.plein} contentContainerStyle={[styles.contenu, marges]}
        keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={chargement} onRefresh={onActualiser} tintColor={couleurs.violetClair}
            colors={[couleurs.violet]} progressBackgroundColor={couleurs.fondHaut} />
        } {...props} />
    </View>
  );
}

const styles = StyleSheet.create({
  plein: { flex: 1 },
  contenu: {
    paddingHorizontal: espace.m + 4, gap: 12, width: '100%', maxWidth: 680, alignSelf: 'center',
  },
});
