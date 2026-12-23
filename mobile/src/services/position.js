import * as Location from 'expo-location';

/** Demande la position. Lève une erreur avec un code que l'écran sait expliquer. */
export async function maPosition() {
  const { granted } = await Location.requestForegroundPermissionsAsync();
  if (!granted) throw { code: 'position_refusee' };
  try {
    const { coords } = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    return { latitude: coords.latitude, longitude: coords.longitude };
  } catch {
    throw { code: 'position_introuvable' };
  }
}

/** Position déjà connue, sans rien demander à l'utilisateur. Renvoie null si elle manque. */
export async function positionConnue() {
  try {
    const { granted } = await Location.getForegroundPermissionsAsync();
    const position = granted ? await Location.getLastKnownPositionAsync() : null;
    return position && {
      latitude: position.coords.latitude, longitude: position.coords.longitude,
    };
  } catch {
    return null;
  }
}
