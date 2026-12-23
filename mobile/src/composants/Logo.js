// Emblème : une feuille dans un viseur, posée sur un halo.
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { couleurs, degrades, voile } from '../theme';

export default function Logo({ taille = 72 }) {
  return (
    <View style={[styles.ombre, { borderRadius: taille * 0.32 }]}>
      <LinearGradient colors={degrades.principal} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={[styles.fond, { width: taille, height: taille, borderRadius: taille * 0.32 }]}>
        <Ionicons name="scan-outline" size={taille * 0.68} color="rgba(255,255,255,0.55)" />
        <Ionicons name="leaf" size={taille * 0.34} color="#FFFFFF" style={styles.feuille} />
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  ombre: { boxShadow: `0 12px 40px ${voile(couleurs.violet, 0.55)}`, alignSelf: 'flex-start' },
  fond: {
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)',
  },
  feuille: { position: 'absolute' },
});
