import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';

import { Champ, Choix, Message, Vide } from '../composants/base';
import LigneDiagnostic from '../composants/LigneDiagnostic';
import { useT } from '../i18n';
import { synchroniser } from '../store/historique';
import { couleurs, espace } from '../theme';

const sansAccent = (texte) => texte.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Filtre par résultat et par texte. Fonction pure, donc facile à tester. */
export function filtrer(liste, resultat, recherche) {
  const mots = sansAccent(recherche.trim());
  return liste.filter((d) =>
    (!resultat || d.resultat === resultat)
    && (!mots || sansAccent(`${d.maladie?.nom ?? ''} ${d.culture ?? ''}`).includes(mots)));
}

export default function Historique({ navigation }) {
  const t = useT();
  const dispatch = useDispatch();
  const { liste, chargement, erreur } = useSelector((e) => e.historique);
  const [resultat, setResultat] = useState(null);
  const [recherche, setRecherche] = useState('');
  const visibles = useMemo(() => filtrer(liste, resultat, recherche), [liste, resultat, recherche]);
  const actualiser = () => dispatch(synchroniser());

  return (
    <FlatList
      style={styles.fond} contentContainerStyle={styles.contenu}
      data={visibles} keyExtractor={(d) => d.id} keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={chargement} onRefresh={actualiser} />}
      ListHeaderComponent={
        <View style={styles.entete}>
          {erreur && <Message ton="doute">{t('historiqueLocal')}</Message>}
          <Champ libelle={t('rechercher')} value={recherche} onChangeText={setRecherche} />
          <Choix valeur={resultat} onChange={setResultat} options={[
            { valeur: null, titre: t('tous') },
            { valeur: 'malade', titre: t('filtreMalade') },
            { valeur: 'saine', titre: t('filtreSaine') },
            { valeur: 'incertain', titre: t('filtreIncertain') },
          ]} />
        </View>
      }
      ListEmptyComponent={
        <Vide icone="leaf-outline" titre={t(liste.length ? 'aucunResultat' : 'aucunDiagnostic')} />
      }
      renderItem={({ item }) => (
        <LigneDiagnostic diagnostic={item}
          onPress={() => navigation.navigate('Resultat', { id: item.id })} />
      )} />
  );
}

const styles = StyleSheet.create({
  fond: { flex: 1, backgroundColor: couleurs.fond },
  contenu: { padding: espace.m, gap: espace.s, width: '100%', maxWidth: 672, alignSelf: 'center' },
  entete: { gap: espace.s },
});
