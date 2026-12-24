// Choix du serveur : utile quand l'APK change de Wi-Fi ou passe au serveur en ligne.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';

import { testerServeur } from '../api/routes';
import { API_URL } from '../config';
import { useT } from '../i18n';
import { normaliserServeur } from '../services/serveur';
import { vibrer } from '../services/vibration';
import { changerPreference } from '../store/preferences';
import { couleurs, espace } from '../theme';
import { Bouton, Champ, Message, Texte } from './base';
import { Entree, Tactile, Verre } from './Verre';

// Dans un navigateur, l'API est à la même adresse que la page : il n'y a rien à régler.
export default function ReglageServeur() {
  return API_URL.startsWith('/') ? null : <Reglage />;
}

function Reglage() {
  const t = useT();
  const dispatch = useDispatch();
  const actuel = useSelector((e) => e.preferences.serveur);
  const [ouvert, setOuvert] = useState(false);
  const [saisie, setSaisie] = useState(actuel.replace(/\/api$/, ''));
  const [probleme, setProbleme] = useState(null);
  const [etat, setEtat] = useState('attente'); // attente, essai, ok

  async function enregistrer() {
    const adresse = normaliserServeur(saisie);
    setProbleme(adresse ? null : 'serveurInvalide');
    if (!adresse) return;
    setEtat('essai');
    const repond = await testerServeur(adresse).catch(() => false);
    setEtat(repond ? 'ok' : 'attente');
    if (!repond) {
      vibrer.attention();
      setProbleme('serveurMuet');
      return;
    }
    vibrer.succes();
    dispatch(changerPreference({ cle: 'serveur', valeur: adresse }));
  }

  return (
    <View style={styles.zone}>
      <Tactile style={styles.lien} onPress={() => setOuvert(!ouvert)}
        accessibilityState={{ expanded: ouvert }}>
        <Ionicons name="server-outline" size={15} color={couleurs.texteDoux} />
        <Texte type="petit">{t('serveur')}</Texte>
        <Ionicons name={ouvert ? 'chevron-up' : 'chevron-down'} size={15} color={couleurs.texteDoux} />
      </Tactile>
      {ouvert && (
        <Entree>
          <Verre style={styles.bloc}>
            <Champ libelle={t('serveur')} aide={t('serveurAide')} erreur={probleme && t(probleme)}
              testID="serveur" selectTextOnFocus value={saisie} onChangeText={(x) => { setSaisie(x); setEtat('attente'); }}
              autoCapitalize="none" autoCorrect={false} keyboardType="url" />
            {etat === 'ok' && <Message ton="succes">{t('serveurOk')}</Message>}
            <Bouton variante="ligne" titre={t('enregistrer')} charge={etat === 'essai'}
              onPress={enregistrer} />
          </Verre>
        </Entree>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  zone: { gap: espace.s, marginTop: 'auto' },
  lien: { flexDirection: 'row', alignSelf: 'center', alignItems: 'center', gap: 6, minHeight: 44 },
  bloc: { gap: espace.m },
});
