import Constants from 'expo-constants';

// Adresse de l'API :
// 1. EXPO_PUBLIC_API_URL si elle est définie dans le fichier .env ;
// 2. sinon, le PC qui a lancé « npx expo start », sur le port 8000.
function trouverAdresse() {
  if (process.env.EXPO_PUBLIC_API_URL) return process.env.EXPO_PUBLIC_API_URL;
  const pc = Constants.expoConfig?.hostUri?.split(':')[0];
  return `http://${pc || 'localhost'}:8000/api`;
}

export const API_URL = trouverAdresse();
export const RAYON_ALERTE_KM = 10;
export const CASABLANCA = { latitude: 33.5731, longitude: -7.5898 };
