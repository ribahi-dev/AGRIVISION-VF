// Les surfaces : carte en verre et zone tactile animée.
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  FadeInDown, useAnimatedStyle, useSharedValue, withSpring,
} from 'react-native-reanimated';

import { vibrer } from '../services/vibration';
import { couleurs, espace, rayon, voile } from '../theme';

const PressableAnime = Animated.createAnimatedComponent(Pressable);
const RESSORT = { damping: 18, stiffness: 320, mass: 0.6 };

/** Bouton de base : il s'enfonce légèrement sous le doigt et vibre. */
export function Tactile({ style, onPress, enfonce = 0.97, vibration = 'touche', ...props }) {
  const echelle = useSharedValue(1);
  const anime = useAnimatedStyle(() => ({ transform: [{ scale: echelle.value }] }));
  return (
    <PressableAnime
      accessibilityRole="button"
      onPressIn={() => { echelle.set(withSpring(enfonce, RESSORT)); }}
      onPressOut={() => { echelle.set(withSpring(1, RESSORT)); }}
      onPress={onPress && (() => { vibrer[vibration](); onPress(); })}
      style={[style, anime]} {...props} />
  );
}

/** Lumière qui accroche le bord supérieur, comme sur une vraie plaque de verre. */
export function Reflet({ teinte }) {
  return (
    <>
      <LinearGradient pointerEvents="none" style={StyleSheet.absoluteFill}
        colors={[teinte ? voile(teinte, 0.24) : couleurs.verreFort, 'rgba(168,158,255,0.015)']}
        start={{ x: 0, y: 0 }} end={{ x: 0.9, y: 1 }} />
      <LinearGradient pointerEvents="none" style={styles.reflet}
        colors={['transparent', couleurs.reflet, 'transparent']}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} />
    </>
  );
}

/** Carte en verre. Avec onPress, elle devient tactile. */
export function Verre({ children, style, teinte, onPress, ...props }) {
  const contenu = <><Reflet teinte={teinte} />{children}</>;
  const styleCarte = [styles.carte, teinte && { borderColor: voile(teinte, 0.34) }, style];
  if (onPress) return <Tactile onPress={onPress} style={styleCarte} {...props}>{contenu}</Tactile>;
  return <View style={styleCarte} {...props}>{contenu}</View>;
}

/** Verre dépoli posé au-dessus d'une carte ou d'une liste qui défile. */
export function VerreFlou({ children, style, ...props }) {
  return (
    <View style={[styles.flou, style]} {...props}>
      <BlurView intensity={42} tint="dark" style={StyleSheet.absoluteFill} />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.teinte]} />
      <Reflet />
      {children}
    </View>
  );
}

/** Fait entrer un bloc en douceur. rang : décalage entre les blocs d'un même écran. */
export function Entree({ rang = 0, children, style }) {
  return (
    <Animated.View style={style}
      entering={FadeInDown.duration(420).delay(Math.min(rang, 8) * 60).springify().damping(20)}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  carte: {
    borderRadius: rayon.m, borderWidth: 1, borderColor: couleurs.bordure, padding: espace.m,
    backgroundColor: couleurs.verre, overflow: 'hidden',
  },
  reflet: { position: 'absolute', top: 0, start: 0, end: 0, height: 1 },
  flou: {
    borderWidth: 1, borderColor: couleurs.bordure, overflow: 'hidden', borderRadius: rayon.l,
  },
  teinte: { backgroundColor: couleurs.verreOpaque },
});
