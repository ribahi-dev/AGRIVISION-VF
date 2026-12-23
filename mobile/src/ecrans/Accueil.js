import { useCallback } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';

import { Bouton, Ecran, Erreur, Message, Texte, Vide } from '../composants/base';
import LigneAlerte from '../composants/LigneAlerte';
import LigneDiagnostic from '../composants/LigneDiagnostic';
import { useT } from '../i18n';
import { chargerAlertes, lireAlerte } from '../store/foyers';
import { synchroniser } from '../store/historique';
import { espace } from '../theme';

export default function Accueil({ navigation }) {
  const t = useT();
  const dispatch = useDispatch();
  const utilisateur = useSelector((e) => e.session.utilisateur);
  const { liste, chargement, erreur } = useSelector((e) => e.historique);
  const { alertes } = useSelector((e) => e.foyers);
  const agriculteur = utilisateur.role === 'agriculteur';

  const actualiser = useCallback(() => {
    dispatch(synchroniser());
    dispatch(chargerAlertes());
  }, [dispatch]);
  // À chaque retour sur l'accueil : envoi des photos en attente et nouvelles alertes.
  useFocusEffect(actualiser);

  return (
    <Ecran rafraichissement={<RefreshControl refreshing={chargement} onRefresh={actualiser} />}>
      <Texte type="titre">{t('bonjour', { nom: utilisateur.nom })}</Texte>
      <Bouton icone="camera" titre={t('scannerPlante')} onPress={() => navigation.navigate('Scan')} />
      <Erreur erreur={erreur} onReessayer={actualiser} />

      {agriculteur && utilisateur.latitude == null && (
        <View style={styles.groupe}>
          <Message>{t('activerZone')}</Message>
          <Bouton variante="ligne" icone="location" titre={t('choisirZone')}
            onPress={() => navigation.navigate('Zone')} />
        </View>
      )}

      {agriculteur && (
        <View style={styles.groupe}>
          <Texte type="sousTitre">{t('alertesRecentes')}</Texte>
          {alertes.length === 0 && <Texte type="petit">{t('aucuneAlerte')}</Texte>}
          {alertes.slice(0, 2).map((a) => (
            <LigneAlerte key={a.id} alerte={a} onPress={() => {
              if (!a.lue) dispatch(lireAlerte(a.id));
              navigation.navigate('Alertes');
            }} />
          ))}
          {alertes.length > 2 && (
            <Bouton variante="ligne" titre={t('toutVoir')} onPress={() => navigation.navigate('Alertes')} />
          )}
        </View>
      )}

      <View style={styles.groupe}>
        <Texte type="sousTitre">{t('derniersDiagnostics')}</Texte>
        {liste.length === 0 && (
          <Vide icone="leaf-outline" titre={t('aucunDiagnostic')} aide={t('aucunDiagnosticAide')} />
        )}
        {liste.slice(0, 3).map((d) => (
          <LigneDiagnostic key={d.id} diagnostic={d}
            onPress={() => navigation.navigate('Resultat', { id: d.id })} />
        ))}
      </View>
    </Ecran>
  );
}

const styles = StyleSheet.create({ groupe: { gap: espace.s } });
