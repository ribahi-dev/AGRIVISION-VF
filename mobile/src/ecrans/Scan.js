import Ionicons from '@expo/vector-icons/Ionicons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Linking, Platform, StyleSheet, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import Animated, {
  Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch } from 'react-redux';

import { Attente, Bouton, BoutonIcone, Ecran, Erreur, Texte } from '../composants/base';
import { Entree, Tactile, Verre } from '../composants/Verre';
import { useT } from '../i18n';
import { compresser } from '../services/photo';
import { diagnostiquer } from '../store/historique';
import { couleurs, espace, HAUTEUR_BARRE, rayon, voile } from '../theme';

/** Quatre coins lumineux, et un trait qui balaie l'image pendant l'analyse. */
function Viseur({ analyse }) {
  const [hauteur, setHauteur] = useState(0);
  const balayage = useSharedValue(0);
  useEffect(() => {
    if (!analyse) return;
    balayage.set(0);
    balayage.set(withRepeat(
      withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [analyse, balayage]);
  const trait = useAnimatedStyle(() => ({ transform: [{ translateY: balayage.value * (hauteur - 90) }] }));
  return (
    <View pointerEvents="none" style={styles.viseur} onLayout={(e) => setHauteur(e.nativeEvent.layout.height)}>
      <View style={[styles.coin, styles.hautDebut]} />
      <View style={[styles.coin, styles.hautFin]} />
      <View style={[styles.coin, styles.basDebut]} />
      <View style={[styles.coin, styles.basFin]} />
      {analyse && (
        <Animated.View style={[styles.balayage, trait]}>
          <LinearGradient colors={['transparent', voile(couleurs.cyan, 0.42)]} style={styles.souple} />
          <View style={styles.trait} />
        </Animated.View>
      )}
    </View>
  );
}

function Declencheur({ onPress, charge, inactif, libelle }) {
  return (
    <Tactile onPress={onPress} disabled={charge || inactif} enfonce={0.88} accessibilityLabel={libelle}
      style={[styles.declencheur, inactif && { opacity: 0.5 }]}>
      <View style={styles.pastilleBlanche}>
        {charge && <ActivityIndicator color={couleurs.violet} />}
      </View>
    </Tactile>
  );
}

export default function Scan({ navigation }) {
  const t = useT();
  const dispatch = useDispatch();
  const visible = useIsFocused(); // la caméra s'éteint quand on change d'onglet
  const { top, bottom } = useSafeAreaInsets();
  const camera = useRef(null);
  const [permission, demander] = useCameraPermissions();
  const [prete, setPrete] = useState(false);
  const [lampe, setLampe] = useState(false);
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
    setLampe(false);
    setEtat('attente');
  }

  async function choisir() {
    setErreur(null);
    // Le sélecteur d'Android donne accès à la seule photo choisie : aucune permission à demander.
    const choix = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (!choix.canceled) setPhoto(choix.assets[0]);
  }

  /** Dans un navigateur : ouvre l'appareil photo du téléphone, sans permission à demander. */
  async function ouvrirAppareil() {
    setErreur(null);
    const choix = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], cameraType: 'back' });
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
    const analyse = etat === 'analyse';
    return (
      <Ecran onglet>
        <Entree>
          <Texte type="titre">{t(analyse ? 'analyseEnCours' : 'apercu')}</Texte>
          <Texte type="petit">{t('apercuAide')}</Texte>
        </Entree>
        <Entree rang={1} style={styles.apercu}>
          <Image source={{ uri: photo.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          <Viseur analyse={analyse} />
        </Entree>
        <Erreur erreur={erreur} />
        <Bouton icone="sparkles" titre={t(analyse ? 'analyseEnCours' : 'analyser')}
          charge={analyse} onPress={analyser} />
        <Bouton variante="ligne" icone="refresh" titre={t('reprendre')} inactif={analyse}
          onPress={() => { setPhoto(null); setErreur(null); }} />
      </Ecran>
    );
  }
  const web = Platform.OS === 'web';
  if (!web && !permission) return <Attente />;
  if (web || !permission.granted) {
    return (
      <Ecran onglet>
        <Texte type="titre">{t('scan')}</Texte>
        <Entree>
          <Verre style={styles.permission}>
            <View style={styles.permissionIcone}>
              <Ionicons name="camera" size={34} color={couleurs.violetClair} />
            </View>
            <Texte style={styles.centre}>{t(web ? 'cadrer' : 'cameraNecessaire')}</Texte>
          </Verre>
        </Entree>
        {web && <Bouton icone="camera" titre={t('prendrePhoto')} onPress={ouvrirAppareil} />}
        {/* Après deux refus, Android ne pose plus la question : il faut passer par les réglages. */}
        {!web && (permission.canAskAgain
          ? <Bouton icone="camera" titre={t('autoriserCamera')} onPress={demander} />
          : <Bouton icone="settings" titre={t('ouvrirReglages')} onPress={Linking.openSettings} />)}
        <Bouton variante="ligne" icone="images-outline" titre={t('galerie')} onPress={choisir} />
      </Ecran>
    );
  }
  return (
    <View style={styles.plein}>
      {visible && (
        <CameraView ref={camera} style={StyleSheet.absoluteFill} facing="back" enableTorch={lampe}
          onCameraReady={() => setPrete(true)} />
      )}
      <LinearGradient pointerEvents="none" style={StyleSheet.absoluteFill} locations={[0, 0.2, 0.62, 1]}
        colors={['rgba(7,7,15,0.8)', 'rgba(7,7,15,0)', 'rgba(7,7,15,0)', 'rgba(7,7,15,0.94)']} />
      <View style={[styles.interface, {
        paddingTop: top + espace.m, paddingBottom: bottom + HAUTEUR_BARRE + espace.l + 8,
      }]}>
        <View style={styles.consigne}><Texte type="petit" poids={500} style={styles.consigneTexte}>{t('cadrer')}</Texte></View>
        <View style={styles.zoneViseur}><Viseur /></View>
        <Erreur erreur={erreur} />
        <View style={styles.commandes}>
          <BoutonIcone icone="images-outline" libelle={t('galerie')} onPress={choisir} style={styles.cote} />
          <Declencheur libelle={t('prendrePhoto')} inactif={!prete} charge={etat === 'capture'}
            onPress={photographier} />
          <BoutonIcone icone={lampe ? 'flash' : 'flash-outline'} actif={lampe} style={styles.cote}
            libelle={t(lampe ? 'eteindreFlash' : 'allumerFlash')} onPress={() => setLampe(!lampe)} />
        </View>
      </View>
    </View>
  );
}

const COIN = { borderColor: '#FFFFFF' };
const styles = StyleSheet.create({
  plein: { flex: 1, backgroundColor: '#000000' },
  souple: { flex: 1 },
  interface: { flex: 1, paddingHorizontal: espace.l, gap: espace.m },
  consigne: {
    alignSelf: 'center', paddingHorizontal: espace.m, paddingVertical: 9, borderRadius: rayon.rond,
    backgroundColor: 'rgba(7,7,15,0.62)', borderWidth: 1, borderColor: couleurs.bordure,
  },
  consigneTexte: { textAlign: 'center', color: couleurs.texte },
  zoneViseur: { flex: 1, justifyContent: 'center' },
  viseur: { width: '86%', maxWidth: 340, aspectRatio: 1, alignSelf: 'center', margin: 'auto' },
  coin: { position: 'absolute', width: 42, height: 42, ...COIN },
  hautDebut: { top: 0, start: 0, borderTopWidth: 3, borderStartWidth: 3, borderTopStartRadius: 20 },
  hautFin: { top: 0, end: 0, borderTopWidth: 3, borderEndWidth: 3, borderTopEndRadius: 20 },
  basDebut: { bottom: 0, start: 0, borderBottomWidth: 3, borderStartWidth: 3, borderBottomStartRadius: 20 },
  basFin: { bottom: 0, end: 0, borderBottomWidth: 3, borderEndWidth: 3, borderBottomEndRadius: 20 },
  balayage: { position: 'absolute', start: 6, end: 6, top: 0, height: 90 },
  trait: { height: 2, borderRadius: 1, backgroundColor: couleurs.cyan, boxShadow: `0 0 18px 2px ${couleurs.cyan}` },
  commandes: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: espace.m },
  cote: { width: 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(7,7,15,0.6)' },
  declencheur: {
    width: 84, height: 84, borderRadius: 42, borderWidth: 3, borderColor: '#FFFFFF', padding: 5,
    boxShadow: `0 0 36px ${voile(couleurs.violet, 0.75)}`,
  },
  pastilleBlanche: { flex: 1, borderRadius: 40, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  apercu: {
    width: '100%', aspectRatio: 1, borderRadius: rayon.l, overflow: 'hidden', borderWidth: 1,
    borderColor: couleurs.bordure, backgroundColor: couleurs.verre,
  },
  permission: { alignItems: 'center', gap: espace.m, padding: espace.l },
  permissionIcone: {
    width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center',
    backgroundColor: voile(couleurs.violet, 0.16),
  },
  centre: { textAlign: 'center' },
});
