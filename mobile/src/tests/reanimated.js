/* Remplace react-native-reanimated dans les tests : sa partie native n'existe que sur un téléphone.
 * Chaque animation arrive tout de suite à sa valeur finale, donc les tests voient l'écran terminé. */
const React = require('react');
const { View } = require('react-native');

const courbe = (...args) => (typeof args[0] === 'number' ? args[0] : courbe);

function anime(Composant) {
  return function Anime({ animatedProps, ...props }) {
    return React.createElement(Composant, { ...props, ...animatedProps });
  };
}

module.exports = {
  __esModule: true,
  default: { View: anime(View), createAnimatedComponent: anime },
  Easing: new Proxy({}, { get: () => courbe }),
  interpolateColor: (valeur, entrees, couleurs) => couleurs[valeur >= entrees.at(-1) ? couleurs.length - 1 : 0],
  useAnimatedProps: (calcul) => calcul(),
  useAnimatedStyle: (calcul) => calcul(),
  useReducedMotion: () => true,
  useSharedValue: (depart) => {
    const [valeur] = React.useState(() => ({
      value: depart,
      get() { return this.value; },
      set(v) { this.value = v; },
    }));
    return valeur;
  },
  withDelay: (_, valeur) => valeur,
  withRepeat: (valeur) => valeur,
  withSpring: (valeur) => valeur,
  withTiming: (valeur) => valeur,
};
