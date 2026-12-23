// Barre d'onglets flottante en verre, avec le bouton Scanner au centre.
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { couleurs, degrades, espace, HAUTEUR_BARRE, rayon, voile } from '../theme';
import { Texte } from './base';
import { Tactile, VerreFlou } from './Verre';

function Onglet({ titre, icone, actif, badge, onPress }) {
  const etat = useSharedValue(actif ? 1 : 0);
  useEffect(() => {
    etat.set(withSpring(actif ? 1 : 0, { damping: 16, stiffness: 220 }));
  }, [actif, etat]);
  const lueur = useAnimatedStyle(() => ({
    opacity: etat.value, transform: [{ scaleX: 0.4 + etat.value * 0.6 }],
  }));
  const dessin = useAnimatedStyle(() => ({ transform: [{ translateY: etat.value * -2 }] }));
  const couleur = actif ? couleurs.texte : couleurs.texteDoux;
  return (
    <Tactile accessibilityRole="tab" accessibilityState={{ selected: actif }} vibration="choix"
      accessibilityLabel={badge ? `${titre}, ${badge}` : titre}
      onPress={onPress} enfonce={0.92} style={styles.onglet}>
      <Animated.View style={[styles.lueur, lueur]} />
      <Animated.View style={dessin}>
        <Ionicons name={actif ? icone : `${icone}-outline`} size={22} color={couleur} />
        {!!badge && (
          <View style={styles.badge}><Texte poids={700} style={styles.badgeTexte}>{badge}</Texte></View>
        )}
      </Animated.View>
      <Texte poids={actif ? 600 : 500} numberOfLines={1} style={[styles.titre, { color: couleur }]}>
        {titre}
      </Texte>
    </Tactile>
  );
}

export default function BarreOnglets({ state, descriptors, navigation }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[styles.zone, { bottom: Math.max(bottom, espace.s) + 4 }]}>
      <VerreFlou style={styles.barre}>
        {state.routes.map((route, i) => {
          const { title, icone, badge } = descriptors[route.key].options;
          const actif = state.index === i;
          const aller = () => {
            const evenement = navigation.emit({
              type: 'tabPress', target: route.key, canPreventDefault: true,
            });
            if (!actif && !evenement.defaultPrevented) navigation.navigate(route.name);
          };
          if (route.name === 'Scan') {
            return (
              <Tactile key={route.key} accessibilityRole="tab" accessibilityLabel={title}
                accessibilityState={{ selected: actif }} onPress={aller} enfonce={0.9}
                style={styles.scan}>
                <LinearGradient colors={degrades.principal} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                  style={styles.scanFond}>
                  <Ionicons name="scan" size={26} color="#FFFFFF" />
                </LinearGradient>
              </Tactile>
            );
          }
          return <Onglet key={route.key} titre={title} icone={icone} badge={badge} actif={actif} onPress={aller} />;
        })}
      </VerreFlou>
    </View>
  );
}

const styles = StyleSheet.create({
  zone: { position: 'absolute', start: espace.m, end: espace.m, alignItems: 'center' },
  barre: {
    flexDirection: 'row', alignItems: 'center', height: HAUTEUR_BARRE, width: '100%', maxWidth: 480,
    paddingHorizontal: espace.s, borderRadius: rayon.l,
  },
  onglet: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center', gap: 3 },
  titre: { fontSize: 11, lineHeight: 15 },
  lueur: {
    position: 'absolute', top: 0, width: 30, height: 3, borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3, backgroundColor: couleurs.cyan,
    boxShadow: `0 2px 14px ${couleurs.cyan}`,
  },
  scan: {
    marginHorizontal: 4, borderRadius: 24, boxShadow: `0 6px 24px ${voile(couleurs.violet, 0.65)}`,
  },
  scanFond: {
    width: 56, height: 56, borderRadius: 24, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.32)',
  },
  badge: {
    position: 'absolute', top: -6, end: -11, minWidth: 18, height: 18, borderRadius: 9,
    paddingHorizontal: 4, backgroundColor: couleurs.malade, alignItems: 'center', justifyContent: 'center',
  },
  badgeTexte: { fontSize: 11, lineHeight: 14, color: couleurs.fond },
});
