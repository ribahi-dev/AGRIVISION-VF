// Une plante suivie, sur l'accueil.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { formaterDate, useLangue, useT } from '../i18n';
import { useNoms } from '../services/useNoms';
import { couleurs, espace, rayon, voile } from '../theme';
import { Texte } from './base';
import { Verre } from './Verre';

export default function LigneSuivi({ diagnostic: d, suivi, onPress }) {
  const t = useT();
  const langue = useLangue();
  const { nomMaladie } = useNoms();
  const [maintenant] = useState(() => Date.now());
  const aControler = Date.parse(suivi.controle) <= maintenant;
  const nom = nomMaladie(d.maladie) ?? (d.complet && `${d.complet.plante} : ${d.complet.probleme}`);
  return (
    <Verre onPress={onPress} style={styles.ligne} teinte={aControler ? couleurs.doute : undefined}>
      {d.image ? <Image source={{ uri: d.image }} style={styles.image} /> : (
        <View style={[styles.image, styles.vide]}>
          <Ionicons name="leaf" size={22} color={couleurs.saine} />
        </View>
      )}
      <View style={styles.texte}>
        <Texte poids={600} numberOfLines={2}>{nom ?? t('resultat')}</Texte>
        <Texte type="petit">{t('etapesFaites', { faites: suivi.faites.length, total: suivi.total })}</Texte>
        <Texte type="petit" style={aControler && { color: couleurs.doute }}>
          {aControler ? t('controleMaintenant')
            : t('controlePrevu', { date: formaterDate(suivi.controle, langue) })}
        </Texte>
      </View>
    </Verre>
  );
}

const styles = StyleSheet.create({
  ligne: { flexDirection: 'row', gap: espace.m, alignItems: 'center', padding: 10, paddingEnd: espace.m },
  image: { width: 64, height: 64, borderRadius: rayon.s, alignItems: 'center', justifyContent: 'center' },
  vide: { backgroundColor: voile(couleurs.saine, 0.14) },
  texte: { flex: 1, gap: 2 },
});
