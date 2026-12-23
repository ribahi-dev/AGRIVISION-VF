import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';

import { Bouton, BoutonIcone, Champ, Ecran, Erreur, Texte, Vide } from '../composants/base';
import Carte from '../composants/Carte';
import { Entree, Verre } from '../composants/Verre';
import { CASABLANCA } from '../config';
import { useT } from '../i18n';
import { maPosition } from '../services/position';
import { signaler } from '../store/historique';
import { vibrer } from '../services/vibration';
import { useNoms } from '../services/useNoms';
import { couleurs, espace, rayon, voile } from '../theme';

export default function Signalement({ route, navigation }) {
  const t = useT();
  const dispatch = useDispatch();
  const { nomMaladie } = useNoms();
  const diagnostic = useSelector((e) => e.historique.liste.find((d) => d.id === route.params.id));
  const { latitude, longitude } = useSelector((e) => e.session.utilisateur);
  const [centre, setCentre] = useState(latitude != null ? { latitude, longitude } : CASABLANCA);
  const [position, setPosition] = useState(null);
  const [commentaire, setCommentaire] = useState('');
  const [charge, setCharge] = useState(false);
  const [erreur, setErreur] = useState(null);
  const [fini, setFini] = useState(null);

  const localiser = useCallback(async () => {
    setErreur(null);
    try {
      const trouvee = await maPosition();
      setPosition(trouvee);
      setCentre(trouvee);
    } catch (e) {
      setErreur(e); // l'utilisateur peut encore toucher la carte
    }
  }, []);
  useEffect(() => { localiser(); }, [localiser]);

  async function envoyer() {
    setCharge(true);
    setErreur(null);
    const resultat = await dispatch(signaler({
      diagnostic_id: diagnostic.id, ...position, commentaire: commentaire.trim(),
    }));
    setCharge(false);
    if (resultat.error) setErreur(resultat.payload);
    else {
      vibrer.succes();
      setFini(resultat.payload.enAttente ? 'signalementAttente' : 'signalementEnvoye');
    }
  }

  if (!diagnostic) return <Ecran><Vide icone="alert-circle-outline" titre={t('introuvable')} /></Ecran>;
  if (fini) {
    return (
      <Ecran>
        <Entree style={styles.fini}>
          <View style={styles.finiIcone}><Ionicons name="checkmark" size={54} color={couleurs.saine} /></View>
          <Texte type="sousTitre" style={styles.centre}>{t(fini)}</Texte>
        </Entree>
        <Bouton icone="map" titre={t('carte')}
          onPress={() => navigation.navigate('Onglets', { screen: 'Carte' })} />
      </Ecran>
    );
  }
  return (
    <Ecran>
      <Texte type="titre">{nomMaladie(diagnostic.maladie)}</Texte>
      <View>
        <Texte type="sousTitre">{t('positionFoyer')}</Texte>
        <Texte type="petit">{t('positionFoyerAide')}</Texte>
      </View>
      <View style={styles.carte}>
        <Carte donnees={{ centre, marque: position, zoom: 14 }} onChoix={setPosition} />
        <BoutonIcone icone="locate" libelle={t('maPosition')} onPress={localiser} style={styles.locate} />
      </View>
      <Champ libelle={t('commentaire')} value={commentaire} onChangeText={setCommentaire}
        multiline maxLength={500} />
      <Verre style={styles.note}>
        <Ionicons name="shield-checkmark-outline" size={20} color={couleurs.saine} />
        <Texte type="petit" style={styles.souple}>{t('signalementAnonyme')}</Texte>
      </Verre>
      <Erreur erreur={erreur} />
      {!position && <Texte type="petit">{t('positionManquante')}</Texte>}
      <Bouton icone="megaphone" titre={t('envoyerSignalement')} charge={charge} inactif={!position}
        onPress={envoyer} />
    </Ecran>
  );
}

const styles = StyleSheet.create({
  carte: {
    height: 300, borderRadius: rayon.m, overflow: 'hidden', borderWidth: 1, borderColor: couleurs.bordure,
  },
  locate: { position: 'absolute', bottom: 12, end: 12, backgroundColor: couleurs.verreOpaque },
  note: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 },
  souple: { flex: 1 },
  fini: { flex: 1, minHeight: 300, alignItems: 'center', justifyContent: 'center', gap: espace.l },
  finiIcone: {
    width: 120, height: 120, borderRadius: 60, alignItems: 'center', justifyContent: 'center',
    backgroundColor: voile(couleurs.saine, 0.14), borderWidth: 1, borderColor: voile(couleurs.saine, 0.4),
    boxShadow: `0 0 60px ${voile(couleurs.saine, 0.35)}`,
  },
  centre: { textAlign: 'center' },
});
