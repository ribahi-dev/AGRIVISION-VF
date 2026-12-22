import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSelector } from 'react-redux';

import { lireErreur } from '../api/client';
import { changerRole, listerComptes } from '../api/routes';
import { Attente, Bouton, Champ, Choix, Ecran, Erreur, Texte, Vide } from '../composants/base';
import { useT } from '../i18n';
import { useDonnees } from '../services/useDonnees';
import { couleurs, espace, rayon } from '../theme';

const ROLES = ['agriculteur', 'technicien', 'administrateur'];

export default function Comptes() {
  const t = useT();
  const moi = useSelector((e) => e.session.utilisateur.id);
  const [saisie, setSaisie] = useState('');
  const [recherche, setRecherche] = useState('');
  const [erreurRole, setErreurRole] = useState(null);
  const charger = useCallback(() => listerComptes(recherche || undefined), [recherche]);
  const { donnees, erreur, charge, actualiser } = useDonnees(charger);

  async function changer(id, role) {
    setErreurRole(null);
    try {
      await changerRole(id, role);
      actualiser();
    } catch (e) {
      setErreurRole(lireErreur(e));
    }
  }

  return (
    <Ecran>
      <Champ libelle={t('rechercherCompte')} value={saisie} onChangeText={setSaisie}
        autoCapitalize="none" keyboardType="email-address"
        onSubmitEditing={() => setRecherche(saisie.trim())} />
      <Bouton variante="ligne" icone="search" titre={t('rechercherCompte')}
        onPress={() => setRecherche(saisie.trim())} />
      <Erreur erreur={erreurRole ?? erreur} onReessayer={erreur && actualiser} />
      {charge && !donnees && <Attente />}
      {donnees?.length === 0 && <Vide icone="people-outline" titre={t('aucunResultat')} />}
      {donnees?.map((c) => (
        <View key={c.id} style={styles.bloc}>
          <Texte style={styles.nom}>{c.nom}</Texte>
          <Texte type="petit">{c.email}</Texte>
          {c.id === moi ? <Texte type="petit">{t(`role_${c.role}`)}</Texte> : (
            <Choix valeur={c.role} onChange={(role) => role !== c.role && changer(c.id, role)}
              options={ROLES.map((r) => ({ valeur: r, titre: t(`role_${r}`) }))} />
          )}
        </View>
      ))}
    </Ecran>
  );
}

const styles = StyleSheet.create({
  bloc: { padding: espace.m, backgroundColor: couleurs.carte, borderRadius: rayon.m },
  nom: { fontWeight: '600' },
});
