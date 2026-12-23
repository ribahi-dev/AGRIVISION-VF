import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSelector } from 'react-redux';

import { lireErreur } from '../api/client';
import { changerRole, listerComptes } from '../api/routes';
import { Champ, Choix, Ecran, Erreur, Squelette, Texte, Vide } from '../composants/base';
import { Entree, Verre } from '../composants/Verre';
import { useT } from '../i18n';
import { useDonnees } from '../services/useDonnees';
import { couleurs, voile } from '../theme';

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
      <Champ libelle={t('rechercherCompte')} icone="search" returnKeyType="search" value={saisie} onChangeText={setSaisie}
        autoCapitalize="none" keyboardType="email-address"
        onSubmitEditing={() => setRecherche(saisie.trim())} />
      <Erreur erreur={erreurRole ?? erreur} onReessayer={erreur && actualiser} />
      {charge && !donnees && <Squelette />}
      {donnees?.length === 0 && <Vide icone="people-outline" titre={t('aucunResultat')} />}
      {donnees?.map((c, rang) => (
        <Entree key={c.id} rang={rang}>
         <Verre style={styles.bloc}>
          <View style={styles.ligne}>
            <View style={styles.avatar}><Texte poids={700}>{c.nom.slice(0, 1).toUpperCase()}</Texte></View>
            <View style={styles.souple}>
              <Texte poids={600} numberOfLines={1}>{c.nom}</Texte>
              <Texte type="petit" numberOfLines={1}>{c.email}</Texte>
            </View>
          </View>
          {c.id === moi ? <Texte type="petit">{t(`role_${c.role}`)}</Texte> : (
            <Choix valeur={c.role} onChange={(role) => role !== c.role && changer(c.id, role)}
              options={ROLES.map((r) => ({ valeur: r, titre: t(`role_${r}`) }))} />
          )}
         </Verre>
        </Entree>
      ))}
    </Ecran>
  );
}

const styles = StyleSheet.create({
  bloc: { gap: 12 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  souple: { flex: 1 },
  avatar: {
    width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
    backgroundColor: voile(couleurs.violet, 0.3), borderWidth: 1, borderColor: couleurs.bordure,
  },
});
