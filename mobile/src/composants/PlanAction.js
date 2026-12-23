// Après le diagnostic : quoi faire, ce qui est fait, et quand vérifier.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';

import { formaterDate, useLangue, useT } from '../i18n';
import { changerSuivi, prochainControle } from '../store/suivis';
import { couleurs, espace, rayon, voile } from '../theme';
import { Bouton, Message, Texte } from './base';
import Ecouter from './Ecouter';
import { Tactile, Verre } from './Verre';

export default function PlanAction({ id, nom, etapes, onControler }) {
  const t = useT();
  const langue = useLangue();
  const dispatch = useDispatch();
  const suivi = useSelector((e) => e.suivis.plantes[id]);
  const [maintenant] = useState(() => Date.now());
  const faites = etapes.filter((e) => suivi?.faites.includes(e));
  const changer = (champs) => dispatch(changerSuivi({ id, champs: { total: etapes.length, ...champs } }));
  const cocher = (etape) => changer({
    faites: faites.includes(etape) ? faites.filter((e) => e !== etape) : [...faites, etape],
  });
  const aControler = suivi && !suivi.guerie && Date.parse(suivi.controle) <= maintenant;

  function partager() {
    const liste = etapes.map((e) => `• ${e}`).join('\n');
    // L'utilisateur peut fermer la fenêtre de partage : ce n'est pas une erreur.
    Share.share({ message: `${nom}\n\n${t('planTitre')}\n${liste}\n\n${t('avertissement')}\nAgriVision Maroc` })
      .catch(() => {});
  }

  return (
    <Verre teinte={couleurs.saine} style={styles.carte}>
      <View style={styles.entete}>
        <View style={styles.icone}><Ionicons name="checkbox" size={19} color={couleurs.saine} /></View>
        <Texte type="sousTitre" style={styles.souple}>{t('planTitre')}</Texte>
        <Texte poids={700} style={styles.compte}>{`${faites.length}/${etapes.length}`}</Texte>
      </View>
      <View style={styles.barre}>
        <View style={[styles.progres, { width: `${(100 * faites.length) / etapes.length}%` }]} />
      </View>
      {etapes.map((etape) => {
        const faite = faites.includes(etape);
        return (
          <Tactile key={etape} accessibilityRole="checkbox" accessibilityState={{ checked: faite }}
            accessibilityLabel={etape} vibration="choix" onPress={() => cocher(etape)} style={styles.etape}>
            <Ionicons name={faite ? 'checkmark-circle' : 'ellipse-outline'} size={24}
              color={faite ? couleurs.saine : couleurs.texteDoux} />
            <Texte style={[styles.souple, faite && styles.faite]}>{etape}</Texte>
          </Tactile>
        );
      })}
      {!suivi && <Texte type="petit">{t('planAide')}</Texte>}
      {suivi?.guerie && <Message ton="succes">{t('planGuerie')}</Message>}
      {suivi && !suivi.guerie && (
        <>
          <Message ton={aControler ? 'doute' : 'info'}>
            {aControler ? t('controleMaintenant')
              : t('controlePrevu', { date: formaterDate(suivi.controle, langue) })}
          </Message>
          {aControler && (
            <>
              <Bouton icone="scan" titre={t('controler')} onPress={onControler} />
              <Bouton variante="ligne" icone="calendar-outline" titre={t('pasMieux')}
                onPress={() => changer({ controle: prochainControle(Date.now()) })} />
            </>
          )}
          <Bouton variante="ligne" icone="happy-outline" titre={t('marquerGuerie')}
            onPress={() => changer({ guerie: true })} />
        </>
      )}
      <Ecouter phrases={[nom, t('planTitre'), ...etapes]} />
      <Bouton variante="ligne" icone="share-social-outline" titre={t('partager')} onPress={partager} />
    </Verre>
  );
}

const styles = StyleSheet.create({
  carte: { gap: 12, padding: espace.l - 4 },
  entete: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icone: {
    width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center',
    backgroundColor: voile(couleurs.saine, 0.16),
  },
  compte: { color: couleurs.saine },
  barre: { height: 6, borderRadius: rayon.rond, backgroundColor: couleurs.verreFort, overflow: 'hidden' },
  progres: { height: 6, borderRadius: rayon.rond, backgroundColor: couleurs.saine },
  etape: { flexDirection: 'row', gap: 12, minHeight: 44, alignItems: 'center' },
  faite: { color: couleurs.texteDoux, textDecorationLine: 'line-through' },
  souple: { flex: 1 },
});
