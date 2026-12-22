import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';

import { Bouton, Champ, Ecran, Erreur, Texte } from '../composants/base';
import ChoixLangue from '../composants/ChoixLangue';
import { useT } from '../i18n';
import { deconnecter, supprimerCompte } from '../store/session';
import { couleurs, espace, rayon } from '../theme';

function Suppression() {
  const t = useT();
  const dispatch = useDispatch();
  const [ouverte, setOuverte] = useState(false);
  const [motDePasse, setMotDePasse] = useState('');
  const [charge, setCharge] = useState(false);
  const [erreur, setErreur] = useState(null);

  async function supprimer() {
    setCharge(true);
    setErreur(null);
    const resultat = await dispatch(supprimerCompte(motDePasse));
    if (resultat.error) {
      setCharge(false);
      setErreur(resultat.payload);
    }
  }

  if (!ouverte) {
    return <Bouton variante="danger" icone="trash" titre={t('supprimerCompte')} onPress={() => setOuverte(true)} />;
  }
  return (
    <View style={styles.bloc}>
      <Texte>{t('supprimerAide')}</Texte>
      <Champ libelle={t('motDePasse')} secureTextEntry autoCapitalize="none"
        value={motDePasse} onChangeText={setMotDePasse} />
      <Erreur erreur={erreur} />
      <Bouton variante="danger" titre={t('supprimer')} charge={charge} inactif={!motDePasse}
        onPress={supprimer} />
      <Bouton variante="ligne" titre={t('annuler')} onPress={() => setOuverte(false)} />
    </View>
  );
}

export default function Profil({ navigation }) {
  const t = useT();
  const dispatch = useDispatch();
  const u = useSelector((e) => e.session.utilisateur);
  const [charge, setCharge] = useState(false);
  return (
    <Ecran>
      <View>
        <Texte type="titre">{u.nom}</Texte>
        <Texte type="petit">{u.email}</Texte>
        <Texte type="petit">{t(`role_${u.role}`)}</Texte>
      </View>
      {u.role === 'agriculteur' && (
        <View style={styles.bloc}>
          <Texte type="sousTitre">{t('zone')}</Texte>
          <Texte>{t(u.latitude != null ? 'zoneDefinie' : 'zoneAbsente')}</Texte>
          <Bouton variante="ligne" icone="location" titre={t('choisirZone')}
            onPress={() => navigation.navigate('Zone')} />
          <Bouton variante="ligne" icone="notifications" titre={t('alertes')}
            onPress={() => navigation.navigate('Alertes')} />
        </View>
      )}
      {u.role === 'administrateur' && (
        <View style={styles.bloc}>
          <Bouton variante="ligne" icone="stats-chart" titre={t('statistiques')}
            onPress={() => navigation.navigate('Statistiques')} />
          <Bouton variante="ligne" icone="people" titre={t('comptes')}
            onPress={() => navigation.navigate('Comptes')} />
        </View>
      )}
      <View style={styles.bloc}>
        <Texte type="sousTitre">{t('langue')}</Texte>
        <ChoixLangue />
      </View>
      <Bouton variante="ligne" icone="log-out" titre={t('deconnexion')} charge={charge}
        onPress={() => { setCharge(true); dispatch(deconnecter()); }} />
      <Suppression />
    </Ecran>
  );
}

const styles = StyleSheet.create({
  bloc: { gap: espace.s, padding: espace.m, backgroundColor: couleurs.carte, borderRadius: rayon.m },
});
