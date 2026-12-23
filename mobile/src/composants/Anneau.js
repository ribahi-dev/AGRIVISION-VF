// Anneau de confiance : il se remplit à l'affichage du résultat.
import { useEffect, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

import { couleurs } from '../theme';
import { Texte } from './base';

const CercleAnime = Animated.createAnimatedComponent(Circle);
const RAYON = 42;
const TOUR = 2 * Math.PI * RAYON;

export default function Anneau({ valeur, legende, couleur, taille = 112 }) {
  const id = `anneau${useId().replace(/\W/g, '')}`; // deux écrans ouverts ne partagent pas un dégradé
  const rempli = useSharedValue(0);
  useEffect(() => {
    rempli.set(withDelay(250, withTiming(valeur, { duration: 1100, easing: Easing.out(Easing.cubic) })));
  }, [rempli, valeur]);
  // Le trait est un pointillé d'un tour : le décalage en cache une partie.
  const trait = useAnimatedProps(() => ({ strokeDashoffset: TOUR * (1 - rempli.value) }));
  return (
    <View style={{ width: taille, height: taille }}>
      <Svg width={taille} height={taille} viewBox="0 0 100 100">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={couleurs.violetClair} />
            <Stop offset="1" stopColor={couleur} />
          </LinearGradient>
        </Defs>
        <Circle cx="50" cy="50" r={RAYON} fill="none" stroke={couleurs.verreFort} strokeWidth="8" />
        <CercleAnime cx="50" cy="50" r={RAYON} fill="none" stroke={`url(#${id})`} strokeWidth="8"
          strokeLinecap="round" strokeDasharray={`${TOUR} ${TOUR}`} rotation="-90" origin="50, 50"
          animatedProps={trait} />
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.centre]}>
        <Texte poids={700} style={styles.valeur}>{`${Math.round(valeur * 100)} %`}</Texte>
        <Texte type="petit" style={styles.legende}>{legende}</Texte>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  centre: { alignItems: 'center', justifyContent: 'center' },
  valeur: { fontSize: 22, lineHeight: 28 },
  legende: { fontSize: 11, lineHeight: 14 },
});
