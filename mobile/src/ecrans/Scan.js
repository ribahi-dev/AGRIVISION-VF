import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { useRef, useState } from 'react';
import { Image, Linking, StyleSheet, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useDispatch } from 'react-redux';

import { Attente, Bouton, Ecran, Erreur, Texte } from '../composants/base';
import { useT } from '../i18n';
import { compresser } from '../services/photo';
import { diagnostiquer } from '../store/historique';
import { couleurs, espace, rayon } from '../theme';

export default function Scan({ navigation }) {
  const t = useT();
  const dispatch = useDispatch();
  const visible = useIsFocused(); // la caméra s'éteint quand on change d'onglet
  const camera = useRef(null);
  const [permission, demander] = useCameraPermissions();
  const [prete, setPrete] = useState(false);
  const [photo, setPhoto] = useState(null);
  const [etat, setEtat] = useState('attente'); // attente, capture, analyse
  const [erreur, setErreur] = useState(null);

  async function photographier() {
    setEtat('capture');
    setErreur(null);
    try {
      setPhoto(await camera.current.takePictureAsync({ quality: 0.9 }));
    } catch {
      setErreur({ code: 'photo' });
    }
    setEtat('attente');
  }

  async function choisir() {
    setErreur(null);
    // Le sélecteur d'Android donne accès à la seule photo choisie : aucune permission à demander.
    const choix = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (!choix.canceled) setPhoto(choix.assets[0]);
  }

  async function analyser() {
    setEtat('analyse');
    setErreur(null);
    let uri;
    try {
      uri = await compresser(photo.uri, photo.width);
    } catch {
      setErreur({ code: 'photo' });
      setEtat('attente');
      return;
    }
    const resultat = await dispatch(diagnostiquer(uri));
    setEtat('attente');
    if (resultat.error) {
      setErreur(resultat.payload);
      return;
    }
    setPhoto(null);
    navigation.navigate('Resultat', { id: resultat.payload.id });
  }

  if (photo) {
    return (
      <Ecran>
        <Image source={{ uri: photo.uri }} style={styles.apercu} resizeMode="cover" />
        <Erreur erreur={erreur} />
        <Bouton icone="search" titre={t(etat === 'analyse' ? 'analyseEnCours' : 'analyser')}
          charge={etat === 'analyse'} onPress={analyser} />
        <Bouton variante="ligne" icone="refresh" titre={t('reprendre')} inactif={etat === 'analyse'}
          onPress={() => { setPhoto(null); setErreur(null); }} />
      </Ecran>
    );
  }
  if (!permission) return <Attente />;
  const galerie = (
    <Bouton variante="ligne" icone="images" titre={t('galerie')} onPress={choisir} />
  );
  if (!permission.granted) {
    return (
      <Ecran>
        <Texte>{t('cameraNecessaire')}</Texte>
        {/* Après deux refus, Android ne pose plus la question : il faut passer par les réglages. */}
        {permission.canAskAgain
          ? <Bouton icone="camera" titre={t('autoriserCamera')} onPress={demander} />
          : <Bouton icone="settings" titre={t('ouvrirReglages')} onPress={Linking.openSettings} />}
        {galerie}
      </Ecran>
    );
  }
  return (
    <View style={styles.plein}>
      {visible && (
        <CameraView ref={camera} style={styles.camera} facing="back"
          onCameraReady={() => setPrete(true)} />
      )}
      <View style={styles.commandes}>
        <Texte style={styles.consigne}>{t('cadrer')}</Texte>
        <Erreur erreur={erreur} />
        <Bouton icone="camera" titre={t('prendrePhoto')} inactif={!prete}
          charge={etat === 'capture'} onPress={photographier} />
        {galerie}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  plein: { flex: 1, backgroundColor: couleurs.fond },
  camera: { flex: 1 },
  commandes: { padding: espace.m, gap: espace.s },
  consigne: { textAlign: 'center' },
  apercu: { width: '100%', aspectRatio: 1, borderRadius: rayon.m, backgroundColor: couleurs.bordure },
});
