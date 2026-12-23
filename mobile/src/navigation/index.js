// Navigation : présentation, puis connexion, puis application (section 8 du cahier).
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useSelector } from 'react-redux';

import BarreOnglets from '../composants/BarreOnglets';
import EnTete from '../composants/EnTete';
import Accueil from '../ecrans/Accueil';
import Alertes from '../ecrans/Alertes';
import CarteFoyers from '../ecrans/CarteFoyers';
import { Connexion, Inscription } from '../ecrans/Compte';
import Comptes from '../ecrans/Comptes';
import Fiche from '../ecrans/Fiche';
import Historique from '../ecrans/Historique';
import Presentation from '../ecrans/Presentation';
import Profil from '../ecrans/Profil';
import Resultat from '../ecrans/Resultat';
import Scan from '../ecrans/Scan';
import Signalement from '../ecrans/Signalement';
import Statistiques from '../ecrans/Statistiques';
import Zone from '../ecrans/Zone';
import { useT } from '../i18n';
import { nombreNonLues } from '../store/foyers';
import { couleurs } from '../theme';

const Pile = createNativeStackNavigator();
const Onglet = createBottomTabNavigator();

const theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors, primary: couleurs.violet, background: couleurs.fond,
    card: couleurs.fondHaut, text: couleurs.texte, border: couleurs.bordure,
  },
};

const ONGLETS = [
  ['Accueil', Accueil, 'home', 'accueil'],
  ['Historique', Historique, 'time', 'historique'],
  ['Scan', Scan, 'scan', 'scan'],
  ['Carte', CarteFoyers, 'map', 'carte'],
  ['Profil', Profil, 'person', 'profil'],
];

function Onglets() {
  const t = useT();
  const nonLues = useSelector(nombreNonLues);
  return (
    <Onglet.Navigator tabBar={(props) => <BarreOnglets {...props} />}
      screenOptions={{ headerShown: false, animation: 'fade' }}>
      {ONGLETS.map(([nom, composant, icone, cle]) => (
        <Onglet.Screen key={nom} name={nom} component={composant} options={{
          title: t(cle),
          icone,
          badge: nom === 'Accueil' ? nonLues : 0,
        }} />
      ))}
    </Onglet.Navigator>
  );
}

export default function Navigation() {
  const t = useT();
  const connecte = useSelector((e) => Boolean(e.session.utilisateur));
  const presentationVue = useSelector((e) => e.preferences.presentationVue);
  return (
    <NavigationContainer theme={theme}>
      {/* Les écrans qui ne correspondent pas à l'état n'existent pas : impossible d'y accéder. */}
      <Pile.Navigator screenOptions={{
        header: (props) => <EnTete {...props} />, headerTransparent: true,
        animation: 'slide_from_right',
      }}>
        {!presentationVue ? (
          <Pile.Screen name="Presentation" component={Presentation} options={{ headerShown: false, title: 'AgriVision' }} />
        ) : !connecte ? (
          <>
            <Pile.Screen name="Connexion" component={Connexion} options={{ headerShown: false, title: t('connexion'), animation: 'fade' }} />
            <Pile.Screen name="Inscription" component={Inscription} options={{ title: t('inscription') }} />
          </>
        ) : (
          <>
            <Pile.Screen name="Onglets" component={Onglets} options={{ headerShown: false, title: t('accueil'), animation: 'fade' }} />
            <Pile.Screen name="Resultat" component={Resultat} options={{ title: t('resultat'), animation: 'fade_from_bottom' }} />
            <Pile.Screen name="Fiche" component={Fiche} options={{ title: t('fiche') }} />
            <Pile.Screen name="Signalement" component={Signalement} options={{ title: t('signalement') }} />
            <Pile.Screen name="Alertes" component={Alertes} options={{ title: t('alertes') }} />
            <Pile.Screen name="Zone" component={Zone} options={{ title: t('zone') }} />
            <Pile.Screen name="Statistiques" component={Statistiques} options={{ title: t('statistiques') }} />
            <Pile.Screen name="Comptes" component={Comptes} options={{ title: t('comptes') }} />
          </>
        )}
      </Pile.Navigator>
    </NavigationContainer>
  );
}
