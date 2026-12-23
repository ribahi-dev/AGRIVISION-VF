import { useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';

import { Bouton, BoutonIcone, Ecran, Erreur, Texte } from '../composants/base';
import Carte from '../composants/Carte';
import { Entree, Verre } from '../composants/Verre';
import { CASABLANCA, RAYON_ALERTE_KM } from '../config';
import { useT } from '../i18n';
import { maPosition } from '../services/position';
import { vibrer } from '../services/vibration';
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
    else {
      vibrer.succes();
      navigation.goBack();
    }
  }

  return (
    <Ecran>
      <Verre style={styles.accord} teinte={accord ? couleurs.saine : undefined}>
        <View style={styles.ligne}>
          <Texte poids={500} style={styles.souple}>{t('consentement')}</Texte>
          <Switch accessibilityLabel={t('consentement')} value={accord} onValueChange={setAccord}
            trackColor={{ true: couleurs.violet, false: couleurs.reflet }} thumbColor="#FFFFFF" />
        </View>
        <Texte type="petit">{t('consentementAide')}</Texte>
      </Verre>
      {accord && (
        <Entree style={styles.groupe}>
          <Texte type="petit">{t('zoneAide')}</Texte>
          <View style={styles.carte}>
            <Carte donnees={{ centre, marque: position, rayonKm: RAYON_ALERTE_KM, zoom: 10 }}
              onChoix={setPosition} />
            <BoutonIcone icone="locate" libelle={t('maPosition')} onPress={localiser} style={styles.locate} />
          </View>
          {!position && <Texte type="petit">{t('zoneManquante')}</Texte>}
        </Entree>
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
  accord: { gap: espace.s },
  groupe: { gap: 12 },
  carte: {
    height: 380, borderRadius: rayon.m, overflow: 'hidden', borderWidth: 1, borderColor: couleurs.bordure,
  },
  locate: { position: 'absolute', bottom: 12, end: 12, backgroundColor: couleurs.verreOpaque },
});
