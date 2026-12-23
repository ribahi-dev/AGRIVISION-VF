import { useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';

import { Erreur, Vide } from '../composants/base';
import LigneAlerte from '../composants/LigneAlerte';
import Liste from '../composants/Liste';
import { useT } from '../i18n';
import { chargerAlertes, lireAlerte } from '../store/foyers';

export default function Alertes({ navigation }) {
  const t = useT();
  const dispatch = useDispatch();
  const { alertes, chargementAlertes, erreurAlertes } = useSelector((e) => e.foyers);
  const actualiser = useCallback(() => { dispatch(chargerAlertes()); }, [dispatch]);
  useFocusEffect(actualiser);

  function ouvrir({ id, lue, foyer }) {
    if (!lue) dispatch(lireAlerte(id));
    if (foyer.statut === 'rejete') return; // ce foyer n'est plus sur la carte
    const { latitude, longitude } = foyer;
    navigation.navigate('Onglets', {
      screen: 'Carte', params: { foyerId: foyer.id, position: { latitude, longitude } },
    });
  }

  return (
    <Liste chargement={chargementAlertes} onActualiser={actualiser}
      data={alertes} keyExtractor={(a) => a.id}
      ListHeaderComponent={<Erreur erreur={erreurAlertes} onReessayer={actualiser} />}
      ListEmptyComponent={
        !erreurAlertes && <Vide icone="notifications-outline" titre={t('aucuneAlerte')} />
      }
      renderItem={({ item }) => <LigneAlerte alerte={item} onPress={() => ouvrir(item)} />} />
  );
}
