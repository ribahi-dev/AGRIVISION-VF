// Lecture des conseils à voix haute, par la voix du téléphone (aucune donnée ne sort).
import * as Speech from 'expo-speech';

const VOIX = { fr: 'fr-FR', ar: 'ar-SA' };

/** Vrai si le téléphone a une voix dans cette langue. */
async function voixDisponible(langue) {
  const voix = await Speech.getAvailableVoicesAsync();
  // Certains téléphones n'annoncent leurs voix qu'après la première lecture : on essaie alors.
  return voix.length === 0 || voix.some((v) => v.language.toLowerCase().startsWith(langue));
}

/** Lit des phrases l'une après l'autre. onFin est appelée à la fin ou après une erreur. */
export async function lire(phrases, langue, onFin) {
  await Speech.stop();
  if (!(await voixDisponible(langue))) throw { code: 'voix_absente' };
  phrases.forEach((phrase, rang) => Speech.speak(phrase, {
    language: VOIX[langue], rate: 0.95, onError: onFin,
    onDone: rang === phrases.length - 1 ? onFin : undefined,
  }));
}

export const arreter = () => Speech.stop();
