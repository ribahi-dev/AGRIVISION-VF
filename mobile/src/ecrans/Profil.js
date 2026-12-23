import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';

import { Bouton, Champ, Ecran, Erreur, Texte } from '../composants/base';
import ChoixLangue from '../composants/ChoixLangue';
import { Entree, Tactile, Verre } from '../composants/Verre';
import { useLangue, useT } from '../i18n';
import { deconnecter, supprimerCompte } from '../store/session';
import { couleurs, degrades, espace, voile } from '../theme';

function Ligne({ icone, couleur, titre, detail, onPress }) {
  const langue = useLangue();
  return (
    <Tactile onPress={onPress} style={styles.ligne}>
      <View style={[styles.icone, { backgroundColor: voile(couleur, 0.16) }]}>
        <Ionicons name={icone} size={19} color={couleur} />
      </View>
      <View style={styles.souple}>
        <Texte poids={600}>{titre}</Texte>
        {detail && <Texte type="petit">{detail}</Texte>}
      </View>
      <Ionicons name={langue === 'ar' ? 'chevron-back' : 'chevron-forward'} size={18}
        color={couleurs.texteDoux} />
    </Tactile>
  );
}

function Suppression() {
  const t = useT();
  const dispatch = useDispatch();
  const [ouverte, setOuverte] = useState(false);
  const [motDePasse, setMotDePasse] = useState('');
  const [charge, setCharge] = useState(false);
  const [erreur, setErreur] = useState(null);

  async function supprimer() {
    setCharge(true);
    setErreur(null);
    const resultat = await dispatch(supprimerCompte(motDePasse));
    if (resultat.error) {
      setCharge(false);
      setErreur(resultat.payload);
    }
  }

  if (!ouverte) {
    return (
      <Tactile onPress={() => setOuverte(true)} style={styles.supprimer}>
        <Ionicons name="trash-outline" size={17} color={couleurs.malade} />
        <Texte type="petit" poids={600} style={{ color: couleurs.malade }}>{t('supprimerCompte')}</Texte>
      </Tactile>
    );
  }
  return (
    <Entree>
      <Verre style={styles.bloc} teinte={couleurs.malade}>
        <Texte>{t('supprimerAide')}</Texte>
        <Champ libelle={t('motDePasse')} icone="lock-closed-outline" secret autoCapitalize="none"
          value={motDePasse} onChangeText={setMotDePasse} />
        <Erreur erreur={erreur} />
        <Bouton variante="danger" titre={t('supprimer')} charge={charge} inactif={!motDePasse}
          onPress={supprimer} />
        <Bouton variante="ligne" titre={t('annuler')} onPress={() => setOuverte(false)} />
      </Verre>
    </Entree>
  );
}

export default function Profil({ navigation }) {
  const t = useT();
  const dispatch = useDispatch();
  const u = useSelector((e) => e.session.utilisateur);
  const [charge, setCharge] = useState(false);
  const aller = (ecran) => () => navigation.navigate(ecran);
  return (
    <Ecran onglet>
      <Entree style={styles.identite}>
        <LinearGradient colors={degrades.lumiere} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={styles.contour}>
          <View style={styles.avatar}>
            <Texte type="titre">{u.nom.trim().slice(0, 1).toUpperCase()}</Texte>
          </View>
        </LinearGradient>
        <Texte type="titre" numberOfLines={1} style={styles.centre}>{u.nom}</Texte>
        <Texte type="petit" numberOfLines={1}>{u.email}</Texte>
        <View style={styles.role}><Texte type="petit" poids={600} style={{ color: couleurs.violetClair }}>{t(`role_${u.role}`)}</Texte></View>
      </Entree>
      {u.role === 'agriculteur' && (
        <Entree rang={1}>
          <Verre style={styles.menu}>
            <Ligne icone="location" couleur={couleurs.saine} titre={t('zone')} onPress={aller('Zone')}
              detail={t(u.latitude != null ? 'zoneDefinie' : 'zoneAbsente')} />
            <View style={styles.trait} />
            <Ligne icone="notifications" couleur={couleurs.malade} titre={t('alertes')} onPress={aller('Alertes')} />
          </Verre>
        </Entree>
      )}
      {u.role === 'administrateur' && (
        <Entree rang={1}>
          <Verre style={styles.menu}>
            <Ligne icone="stats-chart" couleur={couleurs.cyan} titre={t('statistiques')} onPress={aller('Statistiques')} />
            <View style={styles.trait} />
            <Ligne icone="people" couleur={couleurs.violetClair} titre={t('comptes')} onPress={aller('Comptes')} />
          </Verre>
        </Entree>
      )}
      <Entree rang={2}>
        <Verre style={styles.langue}>
          <Texte poids={600} style={styles.souple}>{t('langue')}</Texte>
          <ChoixLangue />
        </Verre>
      </Entree>
      <Entree rang={3} style={styles.bloc}>
        <Bouton variante="ligne" icone="log-out-outline" titre={t('deconnexion')} charge={charge}
          onPress={() => { setCharge(true); dispatch(deconnecter()); }} />
        <Suppression />
      </Entree>
    </Ecran>
  );
}

const styles = StyleSheet.create({
  identite: { alignItems: 'center', gap: espace.xs, marginVertical: espace.m },
  contour: {
    padding: 3, borderRadius: 54, marginBottom: espace.s,
    boxShadow: `0 0 44px ${voile(couleurs.violet, 0.5)}`,
  },
  avatar: {
    width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center',
    backgroundColor: couleurs.fondHaut,
  },
  role: {
    marginTop: espace.xs, paddingHorizontal: 14, paddingVertical: 5, borderRadius: 20,
    backgroundColor: voile(couleurs.violet, 0.18),
  },
  centre: { textAlign: 'center' },
  menu: { padding: espace.xs },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, minHeight: 64 },
  icone: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  souple: { flex: 1 },
  trait: { height: 1, marginStart: 66, backgroundColor: couleurs.bordure },
  bloc: { gap: 12 },
  langue: { flexDirection: 'row', alignItems: 'center', gap: espace.m, paddingVertical: 12 },
  supprimer: { flexDirection: 'row', alignSelf: 'center', alignItems: 'center', gap: 7, minHeight: 48 },
});
