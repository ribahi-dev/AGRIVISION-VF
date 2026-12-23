import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';

import { BoutonIcone, Ecran, Erreur, Texte, TitrePartie, Vide } from '../composants/base';
import { Halo } from '../composants/Fond';
import LigneAlerte from '../composants/LigneAlerte';
import LigneDiagnostic from '../composants/LigneDiagnostic';
import LigneSuivi from '../composants/LigneSuivi';
import MeteoPlantes from '../composants/MeteoPlantes';
import { Entree, Tactile, Verre } from '../composants/Verre';
import { useLangue, useT } from '../i18n';
import { chargerAlertes, lireAlerte, nombreNonLues } from '../store/foyers';
import { preparerHorsLigne, synchroniser } from '../store/historique';
import { chargerSuivis } from '../store/suivis';
import { couleurs, degrades, espace, rayon, voile } from '../theme';

/** Grande tuile : l'action principale de l'application. */
function TuileScan({ onPress }) {
  const t = useT();
  return (
    <Tactile onPress={onPress} accessibilityLabel={t('scannerPlante')} style={styles.scan}>
      <LinearGradient colors={degrades.principal} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill} />
      <Halo couleur="#FFFFFF" taille={300} opacite={0.3} style={styles.scanHalo} />
      <Ionicons name="leaf" size={150} color="rgba(255,255,255,0.13)" style={styles.scanFeuille} />
      <View style={styles.scanIcone}><Ionicons name="scan" size={26} color="#FFFFFF" /></View>
      <View>
        <Texte type="titre" style={styles.scanTitre}>{t('scannerPlante')}</Texte>
        <Texte style={styles.scanAide}>{t('scannerAide')}</Texte>
      </View>
    </Tactile>
  );
}

/** Petite tuile de la grille : une icône, une valeur, un libellé. */
function Tuile({ icone, couleur, valeur, libelle, onPress, large }) {
  return (
    <Verre onPress={onPress} style={[styles.tuile, large && styles.tuileLarge]}>
      <View style={[styles.tuileIcone, { backgroundColor: voile(couleur, 0.16) }]}>
        <Ionicons name={icone} size={19} color={couleur} />
      </View>
      <View style={large && styles.souple}>
        <Texte poids={700} numberOfLines={1} style={large ? styles.valeurTexte : styles.valeur}>{valeur}</Texte>
        <Texte type="petit" numberOfLines={2}>{libelle}</Texte>
      </View>
    </Verre>
  );
}

export default function Accueil({ navigation }) {
  const t = useT();
  const langue = useLangue();
  const dispatch = useDispatch();
  const utilisateur = useSelector((e) => e.session.utilisateur);
  const { liste, chargement, erreur } = useSelector((e) => e.historique);
  const { alertes } = useSelector((e) => e.foyers);
  const nonLues = useSelector(nombreNonLues);
  const suivis = useSelector((e) => e.suivis.plantes);
  // Les contrôles les plus urgents d'abord.
  const aSuivre = liste.filter((d) => suivis[d.id] && !suivis[d.id].guerie)
    .sort((a, b) => suivis[a.id].controle.localeCompare(suivis[b.id].controle));
  const agriculteur = utilisateur.role === 'agriculteur';
  const zone = utilisateur.latitude != null;

  const actualiser = useCallback(() => {
    dispatch(synchroniser());
    dispatch(chargerAlertes());
  }, [dispatch]);
  // À chaque retour sur l'accueil : envoi des photos en attente et nouvelles alertes.
  useFocusEffect(actualiser);
  useEffect(() => { dispatch(preparerHorsLigne()); }, [dispatch, langue]);
  useEffect(() => { dispatch(chargerSuivis()); }, [dispatch]);

  return (
    <Ecran onglet rafraichissement={
      <RefreshControl refreshing={chargement} onRefresh={actualiser} tintColor={couleurs.violetClair}
        colors={[couleurs.violet]} progressBackgroundColor={couleurs.fondHaut} />
    }>
      <Entree style={styles.haut}>
        <View style={styles.souple}>
          <Texte type="petit" poids={500}>{t(`role_${utilisateur.role}`)}</Texte>
          <Texte type="titre" numberOfLines={1}>{t('bonjour', { nom: utilisateur.nom.split(' ')[0] })}</Texte>
        </View>
        {agriculteur && (
          <View>
            <BoutonIcone icone="notifications-outline" libelle={t('alertes')}
              onPress={() => navigation.navigate('Alertes')} />
            {nonLues > 0 && <View style={styles.pointAlerte} />}
          </View>
        )}
      </Entree>

      <Entree rang={1}><TuileScan onPress={() => navigation.navigate('Scan')} /></Entree>
      <Entree rang={2} style={styles.grille}>
        <Tuile icone="pulse" couleur={couleurs.violetClair} valeur={liste.length}
          libelle={t('diagnostics')} onPress={() => navigation.navigate('Historique')} />
        {agriculteur ? (
          <Tuile icone="notifications" couleur={couleurs.malade} valeur={alertes.length}
            libelle={nonLues ? `${t('alertes')} · ${nonLues} ${t('nouvelles')}` : t('alertes')}
            onPress={() => navigation.navigate('Alertes')} />
        ) : (
          <Tuile icone="map" couleur={couleurs.cyan} valeur={t('carte')} libelle={t('explorerCarte')}
            onPress={() => navigation.navigate('Carte')} />
        )}
      </Entree>
      {agriculteur && (
        <Entree rang={3}>
          <Tuile large icone={zone ? 'shield-checkmark' : 'location'} couleur={zone ? couleurs.saine : couleurs.doute}
            valeur={t(zone ? 'zoneActive' : 'choisirZone')} libelle={t(zone ? 'rayonZone' : 'activerZone')}
            onPress={() => navigation.navigate('Zone')} />
        </Entree>
      )}
      {agriculteur && zone && (
        <Entree rang={3}>
          <MeteoPlantes latitude={utilisateur.latitude} longitude={utilisateur.longitude} />
        </Entree>
      )}
      <Erreur erreur={erreur} onReessayer={actualiser} />

      {aSuivre.length > 0 && (
        <Entree rang={3} style={styles.groupe}>
          <TitrePartie titre={t('plantesASuivre')} />
          {aSuivre.slice(0, 3).map((d) => (
            <LigneSuivi key={d.id} diagnostic={d} suivi={suivis[d.id]}
              onPress={() => navigation.navigate('Resultat', { id: d.id })} />
          ))}
        </Entree>
      )}

      {agriculteur && alertes.length > 0 && (
        <Entree rang={4} style={styles.groupe}>
          <TitrePartie titre={t('alertesRecentes')} lien={alertes.length > 2 && t('toutVoir')}
            onLien={() => navigation.navigate('Alertes')} />
          {alertes.slice(0, 2).map((a) => (
            <LigneAlerte key={a.id} alerte={a} onPress={() => {
              if (!a.lue) dispatch(lireAlerte(a.id));
              navigation.navigate('Alertes');
            }} />
          ))}
        </Entree>
      )}

      <Entree rang={5} style={styles.groupe}>
        <TitrePartie titre={t('derniersDiagnostics')} lien={liste.length > 3 && t('toutVoir')}
          onLien={() => navigation.navigate('Historique')} />
        {liste.length === 0 && (
          <Vide icone="leaf-outline" titre={t('aucunDiagnostic')} aide={t('aucunDiagnosticAide')} />
        )}
        {liste.slice(0, 3).map((d) => (
          <LigneDiagnostic key={d.id} diagnostic={d}
            onPress={() => navigation.navigate('Resultat', { id: d.id })} />
        ))}
      </Entree>
    </Ecran>
  );
}

const styles = StyleSheet.create({
  haut: { flexDirection: 'row', alignItems: 'center', gap: espace.m },
  souple: { flex: 1 },
  pointAlerte: {
    position: 'absolute', top: 1, end: 1, width: 12, height: 12, borderRadius: 6,
    backgroundColor: couleurs.malade, borderWidth: 2, borderColor: couleurs.fond,
  },
  scan: {
    minHeight: 196, borderRadius: rayon.l, padding: espace.l - 4, justifyContent: 'space-between',
    overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)',
    boxShadow: `0 18px 44px ${voile(couleurs.violet, 0.36)}`,
  },
  scanHalo: { position: 'absolute', top: -140, end: -90 },
  scanFeuille: { position: 'absolute', end: -22, bottom: -30, transform: [{ rotate: '-14deg' }] },
  scanIcone: {
    width: 52, height: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.32)',
  },
  scanTitre: { fontSize: 27, lineHeight: 34, color: '#FFFFFF' },
  scanAide: { color: 'rgba(255,255,255,0.88)' },
  grille: { flexDirection: 'row', gap: espace.m },
  tuile: { flex: 1, minHeight: 138, justifyContent: 'space-between' },
  tuileLarge: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 0 },
  tuileIcone: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  valeur: { fontSize: 28, lineHeight: 36 },
  valeurTexte: { fontSize: 16, lineHeight: 23 },
  groupe: { gap: 12 },
});
