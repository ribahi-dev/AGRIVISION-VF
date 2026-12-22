import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing, FadeIn, FadeInDown, FadeOut, useAnimatedStyle, useSharedValue, withRepeat, withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch } from 'react-redux';

import { Bouton, Message, Texte } from '../composants/base';
import ChoixLangue from '../composants/ChoixLangue';
import Fond, { Halo } from '../composants/Fond';
import { VerreFlou } from '../composants/Verre';
import { useT } from '../i18n';
import { changerPreference } from '../store/preferences';
import { couleurs, espace, voile } from '../theme';

const ETAPES = [
  { icone: 'scan', couleur: couleurs.violet, titre: 'introTitre1', texte: 'intro1' },
  { icone: 'sparkles', couleur: couleurs.cyan, titre: 'introTitre2', texte: 'intro2' },
  { icone: 'radio', couleur: couleurs.saine, titre: 'introTitre3', texte: 'intro3' },
];

/** Sphère de verre qui flotte, entourée de deux anneaux qui tournent. */
function Sphere({ icone, couleur }) {
  const flotte = useSharedValue(0);
  const tour = useSharedValue(0);
  useEffect(() => {
    flotte.set(withRepeat(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }), -1, true));
    tour.set(withRepeat(withTiming(360, { duration: 18000, easing: Easing.linear }), -1));
  }, [flotte, tour]);
  const monte = useAnimatedStyle(() => ({ transform: [{ translateY: flotte.value * -14 }] }));
  const tourne = useAnimatedStyle(() => ({ transform: [{ rotate: `${tour.value}deg` }] }));
  const inverse = useAnimatedStyle(() => ({ transform: [{ rotate: `${-tour.value * 1.6}deg` }] }));
  return (
    <View style={styles.scene}>
      <Halo couleur={couleur} taille={380} opacite={0.55} style={styles.halo} />
      <Animated.View style={[styles.anneau, styles.grand, tourne]}>
        <View style={[styles.astre, { backgroundColor: couleur, boxShadow: `0 0 16px ${couleur}` }]} />
      </Animated.View>
      <Animated.View style={[styles.anneau, styles.petit, inverse]}>
        <View style={[styles.astre, styles.astreBlanc]} />
      </Animated.View>
      <Animated.View style={monte}>
        <VerreFlou style={[styles.sphere, { boxShadow: `0 24px 70px ${voile(couleur, 0.5)}` }]}>
          <Animated.View key={icone} entering={FadeIn.duration(350)} exiting={FadeOut.duration(150)}>
            <Ionicons name={icone} size={62} color={couleurs.texte} />
          </Animated.View>
        </VerreFlou>
      </Animated.View>
    </View>
  );
}

function Point({ actif }) {
  const largeur = useAnimatedStyle(() => ({
    width: withSpring(actif ? 30 : 8, { damping: 18, stiffness: 240 }),
  }));
  return <Animated.View style={[styles.point, actif && styles.pointActif, largeur]} />;
}

export default function Presentation() {
  const t = useT();
  const dispatch = useDispatch();
  const { top, bottom } = useSafeAreaInsets();
  const [etape, setEtape] = useState(0);
  const { icone, couleur, titre, texte } = ETAPES[etape];
  const derniere = etape === ETAPES.length - 1;
  return (
    <View style={[styles.plein, { paddingTop: top + espace.m, paddingBottom: bottom + espace.l }]}>
      <Fond teinte={couleur} />
      <View style={styles.colonne}>
        <View style={styles.haut}>
          <Texte type="sousTitre" poids={700} style={styles.souple}>AgriVision</Texte>
          <ChoixLangue />
        </View>
        <Sphere icone={icone} couleur={couleur} />
        <Animated.View key={titre} entering={FadeInDown.duration(420)} style={styles.textes}>
          <Texte type="geant">{t(titre)}</Texte>
          <Texte style={styles.explication}>{t(texte)}</Texte>
          {derniere && <Message ton="doute">{t('avertissement')}</Message>}
        </Animated.View>
        <View style={styles.points}>{ETAPES.map((e, i) => <Point key={e.titre} actif={i === etape} />)}</View>
        <Bouton titre={t(derniere ? 'commencer' : 'continuer')} onPress={() => (derniere
          ? dispatch(changerPreference({ cle: 'presentationVue', valeur: true }))
          : setEtape(etape + 1))} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  plein: { flex: 1, paddingHorizontal: espace.l },
  colonne: { flex: 1, width: '100%', maxWidth: 520, alignSelf: 'center', gap: espace.l },
  haut: { flexDirection: 'row', alignItems: 'center', gap: espace.m },
  souple: { flex: 1 },
  scene: { flex: 1, minHeight: 240, alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute' },
  sphere: { width: 150, height: 150, borderRadius: 75, alignItems: 'center', justifyContent: 'center' },
  anneau: { position: 'absolute', borderWidth: 1, borderColor: couleurs.bordure, alignItems: 'center' },
  grand: { width: 286, height: 286, borderRadius: 143 },
  petit: { width: 218, height: 218, borderRadius: 109 },
  astre: { width: 12, height: 12, borderRadius: 6, marginTop: -6 },
  astreBlanc: { width: 8, height: 8, marginTop: -4, backgroundColor: couleurs.texte },
  textes: { gap: espace.s },
  explication: { color: couleurs.texteDoux, fontSize: 17, lineHeight: 26 },
  points: { flexDirection: 'row', gap: 6 },
  point: { height: 8, borderRadius: 4, backgroundColor: couleurs.reflet },
  pointActif: { backgroundColor: couleurs.texte },
});
