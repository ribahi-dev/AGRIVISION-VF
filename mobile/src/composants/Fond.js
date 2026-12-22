// Fond de tous les écrans : deux halos violet et cyan qui dérivent lentement.
import { useEffect, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { couleurs } from '../theme';

/** Disque lumineux qui s'éteint vers le bord. Un dégradé coûte bien moins cher qu'un vrai flou. */
export function Halo({ couleur, taille, opacite = 0.5, style }) {
  const id = `halo${useId().replace(/\W/g, '')}`;
  return (
    <View pointerEvents="none" style={[{ width: taille, height: taille }, style]}>
      <Svg width={taille} height={taille} viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={couleur} stopOpacity={opacite} />
            <Stop offset="0.45" stopColor={couleur} stopOpacity={opacite * 0.38} />
            <Stop offset="1" stopColor={couleur} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx="50" cy="50" r="50" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

export default function Fond({ teinte = couleurs.violet }) {
  const derive = useSharedValue(0);
  useEffect(() => {
    // Un aller-retour à l'ouverture de l'écran, puis repos : une animation sans fin viderait
    // la batterie et ferait chauffer le téléphone.
    derive.set(withRepeat(
      withTiming(1, { duration: 9000, easing: Easing.inOut(Easing.sin) }), 2, true));
  }, [derive]);
  const haut = useAnimatedStyle(() => ({
    transform: [{ translateX: derive.value * 50 }, { translateY: derive.value * 34 }],
  }));
  const bas = useAnimatedStyle(() => ({
    transform: [{ translateX: derive.value * -44 }, { translateY: derive.value * -56 }],
  }));
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.fond]}>
      <LinearGradient colors={[couleurs.fondHaut, couleurs.fond, couleurs.fond]}
        style={StyleSheet.absoluteFill} />
      <Animated.View style={[styles.haut, haut]}>
        <Halo couleur={teinte} taille={460} opacite={0.42} />
      </Animated.View>
      <Animated.View style={[styles.bas, bas]}>
        <Halo couleur={couleurs.cyan} taille={420} opacite={0.24} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  fond: { backgroundColor: couleurs.fond, overflow: 'hidden' },
  haut: { position: 'absolute', top: -190, start: -150 },
  bas: { position: 'absolute', bottom: -120, end: -190 },
});
