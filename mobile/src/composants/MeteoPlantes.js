// Accueil : le temps des trois prochains jours favorise-t-il le mildiou ?
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';

import { useT } from '../i18n';
import { lireMeteo } from '../services/meteo';
import { useDonnees } from '../services/useDonnees';
import { changerPreference } from '../store/preferences';
import { couleurs, espace, rayon, styleRisque } from '../theme';
import { Bouton, Message, Pastille, Squelette, Texte } from './base';
import { Verre } from './Verre';

const JOURS = ['aujourdhui', 'demain', 'apresDemain'];

function Previsions({ latitude, longitude }) {
  const t = useT();
  const charger = useCallback(() => lireMeteo({ latitude, longitude }), [latitude, longitude]);
  const { donnees, charge, actualiser } = useDonnees(charger);
  if (charge) return <Squelette hauteurs={[150]} />;
  if (!donnees) {
    return (
      <Verre style={styles.carte}>
        <Message ton="doute">{t('meteoErreur')}</Message>
        <Bouton variante="ligne" icone="refresh" titre={t('reessayer')} onPress={actualiser} />
      </Verre>
    );
  }
  const modele = styleRisque[donnees.niveau];
  return (
    <Verre teinte={modele.couleur} style={styles.carte}>
      <Texte type="sousTitre">{t('meteoTitre')}</Texte>
      <Pastille texte={t(`risque_${donnees.niveau}`)} modele={modele} />
      <Texte>{t(`meteo_${donnees.niveau}`)}</Texte>
      <View style={styles.jours}>
        {donnees.jours.map((j, i) => (
          <View key={JOURS[i]} style={styles.jour}>
            <Texte type="petit" poids={600}>{t(JOURS[i])}</Texte>
            <Texte poids={600}>{`${j.min}° / ${j.max}°`}</Texte>
            <Texte type="petit" style={styles.detail}>{t('meteoPluie', { mm: j.pluie })}</Texte>
            <Texte type="petit" style={styles.detail}>{t('meteoHumide', { heures: j.humides })}</Texte>
          </View>
        ))}
      </View>
      <Texte type="petit" style={styles.detail}>{t('meteoNote')}</Texte>
    </Verre>
  );
}

export default function MeteoPlantes({ latitude, longitude }) {
  const t = useT();
  const dispatch = useDispatch();
  const accord = useSelector((e) => e.preferences.accordMeteo);
  if (accord) return <Previsions latitude={latitude} longitude={longitude} />;
  return (
    <Verre teinte={couleurs.cyan} style={styles.carte}>
      <Texte type="sousTitre">{t('meteoTitre')}</Texte>
      <Texte type="petit">{t('meteoAccord')}</Texte>
      <Bouton variante="ligne" icone="partly-sunny" titre={t('meteoActiver')}
        onPress={() => dispatch(changerPreference({ cle: 'accordMeteo', valeur: true }))} />
    </Verre>
  );
}

const styles = StyleSheet.create({
  carte: { gap: 10 },
  jours: { flexDirection: 'row', gap: espace.s },
  jour: {
    flex: 1, padding: 10, borderRadius: rayon.s, borderWidth: 1, borderColor: couleurs.bordure,
    backgroundColor: couleurs.verre,
  },
  detail: { fontSize: 12, lineHeight: 17 },
});
