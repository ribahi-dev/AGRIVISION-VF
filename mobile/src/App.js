import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider, useDispatch, useSelector } from 'react-redux';

import { Attente } from './composants/base';
import { appliquerSens } from './composants/ChoixLangue';
import Navigation from './navigation';
import { creerStore } from './store';
import { chargerHistorique } from './store/historique';
import { chargerPreferences } from './store/preferences';
import { restaurerSession } from './store/session';
import { FICHIERS_POLICES } from './polices';

const store = creerStore();

function Demarrage() {
  const dispatch = useDispatch();
  const [policesPretes, erreurPolices] = useFonts(FICHIERS_POLICES);
  const pret = useSelector((e) => e.session.prete && e.preferences.pretes);
  const utilisateurId = useSelector((e) => e.session.utilisateur?.id);
  const langue = useSelector((e) => e.preferences.langue);

  useEffect(() => {
    dispatch(chargerPreferences());
    dispatch(restaurerSession());
  }, [dispatch]);
  useEffect(() => { if (pret) appliquerSens(langue); }, [pret, langue]);
  // L'historique local s'affiche tout de suite, avant toute réponse du serveur.
  useEffect(() => {
    if (utilisateurId) dispatch(chargerHistorique());
  }, [dispatch, utilisateurId]);

  // Si une police manque, la police du téléphone prend le relais.
  return pret && (policesPretes || erreurPolices) ? <Navigation /> : <Attente />;
}

export default function App() {
  return (
    <Provider store={store}>
      <SafeAreaProvider>
        <Demarrage />
        <StatusBar style="light" />
      </SafeAreaProvider>
    </Provider>
  );
}
