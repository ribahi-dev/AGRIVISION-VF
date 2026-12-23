// Jetons de connexion : rangés dans le coffre chiffré du téléphone.
import * as SecureStore from 'expo-secure-store';

const CLE = 'session';

export async function lireSession() {
  const texte = await SecureStore.getItemAsync(CLE);
  return texte ? JSON.parse(texte) : null;
}

export const ecrireSession = (session) => SecureStore.setItemAsync(CLE, JSON.stringify(session));

export const effacerSession = () => SecureStore.deleteItemAsync(CLE);
