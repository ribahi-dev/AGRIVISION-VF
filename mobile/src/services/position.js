import * as Location from 'expo-location';

const ATTENTE_GPS = 12000; // dans un bâtiment, le GPS peut ne jamais répondre

/** Demande la position. Lève une erreur avec un code que l'écran sait expliquer. */
export async function maPosition() {
  const { granted } = await Location.requestForegroundPermissionsAsync();
  if (!granted) throw { code: 'position_refusee' };
  let minuteur;
  const limite = new Promise((resoudre) => { minuteur = setTimeout(resoudre, ATTENTE_GPS); });
  const mesure = Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
    .catch(() => null);
  const trouvee = await Promise.race([mesure, limite]);
  clearTimeout(minuteur);
  if (!trouvee) {
    // Trop long : une position récente vaut mieux que rien, et la carte permet de la corriger.
    const derniere = await positionConnue();
    if (!derniere) throw { code: 'position_introuvable' };
    return derniere;
  }
  return { latitude: trouvee.coords.latitude, longitude: trouvee.coords.longitude };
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
