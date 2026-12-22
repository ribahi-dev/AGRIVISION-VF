import { useCallback, useRef } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { useT } from '../i18n';
import { espace } from '../theme';
import { Message } from './base';
import { PAGE } from './pageCarte';
import { useCarte } from './useCarte';

// Adresse déclarée à OpenStreetMap, dont les règles demandent d'identifier l'application.
const ORIGINE = 'https://github.com/ribahi-dev/PROJET-DEV-MOBILE-V1/';

/** Carte. donnees : { centre, zoom, marque, rayonKm, foyers }. */
export default function Carte({ donnees, margeHaut = 0, onFoyer, onChoix, onCentre }) {
  const t = useT();
  const vue = useRef(null);
  const executer = useCallback(
    (texte) => vue.current?.injectJavaScript(`afficher(${texte}); true;`), []);
  const { recevoir, enErreur } = useCarte({
    donnees: { ...donnees, margeHaut }, executer, onFoyer, onChoix, onCentre,
  });
  return (
    <View style={styles.zone}>
      <WebView testID="carte"
        ref={vue} source={{ html: PAGE, baseUrl: ORIGINE }} originWhitelist={['*']}
        onMessage={(e) => recevoir(e.nativeEvent.data)}
        // Un lien touché dans la carte s'ouvre dans le navigateur, pas à la place de la carte.
        onShouldStartLoadWithRequest={({ url }) => {
          if (url === ORIGINE || url.startsWith('about:')) return true;
          Linking.openURL(url);
          return false;
        }} />
      {enErreur && <View style={styles.erreur}><Message ton="erreur">{t('carteHorsLigne')}</Message></View>}
    </View>
  );
}

const styles = StyleSheet.create({
  zone: { flex: 1, overflow: 'hidden' },
  erreur: { position: 'absolute', top: 0, start: 0, end: 0, padding: espace.m },
});
