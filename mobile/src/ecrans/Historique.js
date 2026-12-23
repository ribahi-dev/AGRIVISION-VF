import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';

import { Champ, Choix, Message, Texte, Vide } from '../composants/base';
import LigneDiagnostic from '../composants/LigneDiagnostic';
import Liste from '../composants/Liste';
import { useT } from '../i18n';
import { useNoms } from '../services/useNoms';
import { synchroniser } from '../store/historique';
import { espace } from '../theme';

const sansAccent = (texte) => texte.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const texteParDefaut = (d) => `${d.maladie?.nom ?? ''} ${d.culture ?? ''}`;

/** Filtre par résultat et par texte. nommer(d) donne le texte affiché, dans lequel on cherche. */
export function filtrer(liste, resultat, recherche, nommer = texteParDefaut) {
  const mots = sansAccent(recherche.trim());
  return liste.filter((d) =>
    (!resultat || d.resultat === resultat)
    && (!mots || sansAccent(nommer(d)).includes(mots)));
}

export default function Historique({ navigation }) {
  const t = useT();
  const dispatch = useDispatch();
  const { liste, chargement, erreur } = useSelector((e) => e.historique);
  const [resultat, setResultat] = useState(null);
  const [recherche, setRecherche] = useState('');
  const { nomMaladie, nomCulture } = useNoms();
  const visibles = useMemo(
    () => filtrer(liste, resultat, recherche, (d) => `${nomMaladie(d.maladie) ?? ''} ${nomCulture(d.culture) ?? ''} ${d.complet?.plante ?? ''} ${d.complet?.probleme ?? ''}`),
    [liste, resultat, recherche, nomMaladie, nomCulture]);
  const actualiser = () => dispatch(synchroniser());

  return (
    <Liste onglet chargement={chargement} onActualiser={actualiser}
      data={visibles} keyExtractor={(d) => d.id}
      ListHeaderComponent={
        <View style={styles.entete}>
          <Texte type="titre">{t('historique')}</Texte>
          {erreur && <Message ton="doute">{t('historiqueLocal')}</Message>}
          <Champ libelle={t('rechercher')} icone="search" value={recherche} onChangeText={setRecherche} />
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
  entete: { gap: espace.m, marginBottom: espace.xs },
});
