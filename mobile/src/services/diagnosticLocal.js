// Diagnostic sans réseau (F14) : le même modèle que le serveur, exécuté par le téléphone.
// Le calcul est fait par notre module Android (modules/diagnostic-local). Il existe dans l'APK,
// mais pas dans Expo Go : la photo attend alors simplement le serveur.
import { requireOptionalNativeModule } from 'expo';
import { Asset } from 'expo-asset';

import infos from '../../../ml/modele/modele.json';
import { ECART_TYPE, interpreter, MOYENNE } from './calculModele';
import { reduireEnCarre } from './photo';

const DiagnosticLocal = requireOptionalNativeModule('DiagnosticLocal');

/** Renvoie { resultat, confiance, maladie, culture }, ou null si le téléphone ne peut pas. */
export async function diagnostiquerSurTelephone(uri, maladies) {
  if (!DiagnosticLocal) return null;
  try {
    const modele = Asset.fromModule(require('../../../ml/modele/modele.onnx'));
    await modele.downloadAsync(); // copie depuis l'APK vers un fichier lisible, sans réseau
    const image = await reduireEnCarre(uri, infos.taille);
    const scores = await DiagnosticLocal.analyser(modele.localUri, image, MOYENNE, ECART_TYPE);
    return interpreter(scores, infos, maladies);
  } catch (e) {
    console.log('Diagnostic local indisponible :', e?.message);
    return null;
  }
}
