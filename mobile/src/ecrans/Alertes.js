import { useCallback } from 'react';
import { FlatList, RefreshControl, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';

import { Erreur, Vide } from '../composants/base';
import LigneAlerte from '../composants/LigneAlerte';
import { useT } from '../i18n';
import { chargerAlertes, lireAlerte } from '../store/foyers';
import { couleurs, espace } from '../theme';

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
    <FlatList
      style={styles.fond} contentContainerStyle={styles.contenu}
      data={alertes} keyExtractor={(a) => a.id}
      refreshControl={<RefreshControl refreshing={chargementAlertes} onRefresh={actualiser} />}
      ListHeaderComponent={<Erreur erreur={erreurAlertes} onReessayer={actualiser} />}
      ListEmptyComponent={
        !erreurAlertes && <Vide icone="notifications-outline" titre={t('aucuneAlerte')} />
      }
      renderItem={({ item }) => <LigneAlerte alerte={item} onPress={() => ouvrir(item)} />} />
  );
}

const styles = StyleSheet.create({
  fond: { flex: 1, backgroundColor: couleurs.fond },
  contenu: { padding: espace.m, gap: espace.s, width: '100%', maxWidth: 672, alignSelf: 'center' },
});
