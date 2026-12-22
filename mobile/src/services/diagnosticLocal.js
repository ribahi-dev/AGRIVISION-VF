// Diagnostic sans réseau (F14) : le même modèle que le serveur, exécuté par le téléphone.
// ONNX Runtime est un module natif : il existe dans l'APK, mais pas dans Expo Go.
import { Asset } from 'expo-asset';
import { decode } from 'jpeg-js';

import infos from '../../../ml/modele/modele.json';
import { interpreter, versEntree } from './calculModele';
import { reduireEnCarre } from './photo';

let moteur;

async function ouvrirModele() {
  const { InferenceSession, Tensor } = require('onnxruntime-react-native');
  const fichier = Asset.fromModule(require('../../../ml/modele/modele.onnx'));
  await fichier.downloadAsync(); // copie depuis l'APK vers un fichier lisible, sans réseau
  return { Tensor, session: await InferenceSession.create(fichier.localUri) };
}

/** Renvoie { resultat, confiance, maladie, culture }, ou null si le téléphone ne peut pas. */
export async function diagnostiquerSurTelephone(uri, maladies) {
  try {
    moteur ??= ouvrirModele();
    const { session, Tensor } = await moteur;
    const { taille } = infos;
    const texte = atob(await reduireEnCarre(uri, taille));
    const jpeg = Uint8Array.from(texte, (c) => c.charCodeAt(0));
    const { data } = decode(jpeg, { useTArray: true, formatAsRGBA: false });
    const image = new Tensor('float32', versEntree(data, taille), [1, 3, taille, taille]);
    const sorties = await session.run({ [session.inputNames[0]]: image });
    return interpreter(sorties[session.outputNames[0]].data, infos, maladies);
  } catch (e) {
    moteur = undefined;
    console.log('Diagnostic local indisponible :', e?.message);
    return null; // la photo sera simplement analysée plus tard par le serveur
  }
}
