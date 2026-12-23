// Risque de mildiou d'après la météo de la zone. Données : Open-Meteo, gratuit et sans clé.

/** Coordonnées arrondies à 0,1° (environ 10 km) : le service ne connaît pas la parcelle exacte. */
export const adresseMeteo = ({ latitude, longitude }) =>
  `https://api.open-meteo.com/v1/forecast?latitude=${latitude.toFixed(1)}&longitude=${longitude.toFixed(1)}`
  + '&hourly=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m&forecast_days=3&timezone=auto';

const HEURES_HUMIDES = 11; // critères de Smith : 11 h à 90 % d'humidité ou plus…
const TEMPERATURE_MIN = 10; // … et jamais moins de 10 °C, deux jours de suite

/** heures : la partie « hourly » de la réponse, 24 valeurs par jour. */
export function analyserMeteo(heures) {
  const jours = [];
  for (let i = 0; i + 24 <= heures.time.length; i += 24) {
    const de = (champ) => heures[champ].slice(i, i + 24);
    const temperatures = de('temperature_2m');
    const humides = de('relative_humidity_2m').filter((h) => h >= 90).length;
    jours.push({
      min: Math.round(Math.min(...temperatures)), max: Math.round(Math.max(...temperatures)), humides,
      pluie: Math.round(de('precipitation').reduce((a, b) => a + b, 0)),
      vent: Math.round(Math.max(...de('wind_speed_10m'))),
      favorable: Math.min(...temperatures) >= TEMPERATURE_MIN && humides >= HEURES_HUMIDES,
    });
  }
  const deSuite = jours.some((j, i) => j.favorable && jours[i + 1]?.favorable);
  const niveau = deSuite ? 'eleve' : jours.some((j) => j.favorable) ? 'moyen' : 'faible';
  return { niveau, jours };
}

const DUREE = 3 * 3600 * 1000;
const memoire = new Map(); // la météo change peu : inutile de la redemander à chaque retour

export async function lireMeteo(position) {
  const adresse = adresseMeteo(position);
  const ancienne = memoire.get(adresse);
  if (ancienne && Date.now() - ancienne.date < DUREE) return ancienne.meteo;
  const arret = new AbortController();
  const minuterie = setTimeout(() => arret.abort(), 10000);
  try {
    // fetch, et pas notre client http : le jeton de connexion ne doit pas partir chez un tiers.
    const reponse = await fetch(adresse, { signal: arret.signal });
    if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
    const meteo = analyserMeteo((await reponse.json()).hourly);
    memoire.set(adresse, { date: Date.now(), meteo });
    return meteo;
  } finally {
    clearTimeout(minuterie);
  }
}
