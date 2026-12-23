import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';

import { Bouton, Champ, Ecran, Erreur, Message, Texte, Vide } from '../composants/base';
import Carte from '../composants/Carte';
import { CASABLANCA } from '../config';
import { useT } from '../i18n';
import { maPosition } from '../services/position';
import { signaler } from '../store/historique';
import { espace, rayon } from '../theme';

export default function Signalement({ route, navigation }) {
  const t = useT();
  const dispatch = useDispatch();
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
    else setFini(resultat.payload.enAttente ? 'signalementAttente' : 'signalementEnvoye');
  }

  if (!diagnostic) return <Vide icone="alert-circle-outline" titre={t('introuvable')} />;
  if (fini) {
    return (
      <Ecran>
        <Message>{t(fini)}</Message>
        <Bouton icone="map" titre={t('carte')}
          onPress={() => navigation.navigate('Onglets', { screen: 'Carte' })} />
      </Ecran>
    );
  }
  return (
    <Ecran>
      <Texte type="titre">{diagnostic.maladie?.nom}</Texte>
      <View style={styles.groupe}>
        <Texte type="sousTitre">{t('positionFoyer')}</Texte>
        <Texte type="petit">{t('positionFoyerAide')}</Texte>
        <View style={styles.carte}>
          <Carte donnees={{ centre, marque: position, zoom: 14 }} onChoix={setPosition} />
        </View>
        <Bouton variante="ligne" icone="locate" titre={t('maPosition')} onPress={localiser} />
      </View>
      <Champ libelle={t('commentaire')} value={commentaire} onChangeText={setCommentaire}
        multiline maxLength={500} />
      <Texte type="petit">{t('signalementAnonyme')}</Texte>
      <Erreur erreur={erreur} />
      {!position && <Texte type="petit">{t('positionManquante')}</Texte>}
      <Bouton icone="megaphone" titre={t('envoyerSignalement')} charge={charge} inactif={!position}
        onPress={envoyer} />
    </Ecran>
  );
}

const styles = StyleSheet.create({
  groupe: { gap: espace.s },
  carte: { height: 280, borderRadius: rayon.m, overflow: 'hidden' },
});
