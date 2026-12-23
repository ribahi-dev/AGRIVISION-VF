import { useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';

import { Bouton, Ecran, Erreur, Texte } from '../composants/base';
import Carte from '../composants/Carte';
import { CASABLANCA, RAYON_ALERTE_KM } from '../config';
import { useT } from '../i18n';
import { maPosition } from '../services/position';
import { modifierProfil } from '../store/session';
import { couleurs, espace, rayon } from '../theme';

export default function Zone({ navigation }) {
  const t = useT();
  const dispatch = useDispatch();
  const u = useSelector((e) => e.session.utilisateur);
  const enregistree = u.latitude != null ? { latitude: u.latitude, longitude: u.longitude } : null;
  const [accord, setAccord] = useState(u.consentement_localisation);
  const [position, setPosition] = useState(enregistree);
  const [centre, setCentre] = useState(enregistree ?? CASABLANCA);
  const [charge, setCharge] = useState(false);
  const [erreur, setErreur] = useState(null);

  async function localiser() {
    setErreur(null);
    try {
      const trouvee = await maPosition();
      setPosition(trouvee);
      setCentre(trouvee);
    } catch (e) {
      setErreur(e);
    }
  }

  async function enregistrer() {
    setCharge(true);
    setErreur(null);
    const resultat = await dispatch(modifierProfil({
      consentement_localisation: accord,
      latitude: accord ? position.latitude : null,
      longitude: accord ? position.longitude : null,
    }));
    setCharge(false);
    if (resultat.error) setErreur(resultat.payload);
    else navigation.goBack();
  }

  return (
    <Ecran>
      <View style={styles.ligne}>
        <Texte style={styles.souple}>{t('consentement')}</Texte>
        <Switch accessibilityLabel={t('consentement')} value={accord} onValueChange={setAccord}
          trackColor={{ true: couleurs.principal, false: couleurs.bordure }} thumbColor="#FFFFFF" />
      </View>
      <Texte type="petit">{t('consentementAide')}</Texte>
      {accord && (
        <>
          <Texte>{t('zoneAide')}</Texte>
          <View style={styles.carte}>
            <Carte donnees={{ centre, marque: position, rayonKm: RAYON_ALERTE_KM, zoom: 10 }}
              onChoix={setPosition} />
          </View>
          <Bouton variante="ligne" icone="locate" titre={t('maPosition')} onPress={localiser} />
          {!position && <Texte type="petit">{t('zoneManquante')}</Texte>}
        </>
      )}
      <Erreur erreur={erreur} />
      <Bouton titre={t('enregistrer')} charge={charge} inactif={accord && !position}
        onPress={enregistrer} />
    </Ecran>
  );
}

const styles = StyleSheet.create({
  ligne: { flexDirection: 'row', alignItems: 'center', gap: espace.m },
  souple: { flex: 1 },
  carte: { height: 320, borderRadius: rayon.m, overflow: 'hidden' },
});
