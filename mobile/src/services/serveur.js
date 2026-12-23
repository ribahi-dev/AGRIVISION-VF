// Adresse du serveur saisie par l'utilisateur.
const PRIVEE = /^(localhost|(127|10)(\.\d{1,3}){3}|192\.168(\.\d{1,3}){2}|172\.(1[6-9]|2\d|3[01])(\.\d{1,3}){2})$/;

/**
 * Transforme « 192.168.1.20 » en « http://192.168.1.20:8000/api ». Renvoie null si l'adresse
 * est refusée. HTTP est accepté seulement sur un réseau local : sur Internet, il faut HTTPS.
 */
export function normaliserServeur(saisie) {
  const [, protocole, reste] = saisie.trim().toLowerCase().match(/^(?:(https?):\/\/)?(.*)$/);
  const [, hote, port] = reste.replace(/\/+$/, '').replace(/\/api$/, '')
    .match(/^([a-z0-9.-]+)(?::(\d{2,5}))?$/) ?? [];
  if (!hote || (!hote.includes('.') && hote !== 'localhost')) return null;
  const locale = PRIVEE.test(hote);
  if (protocole === 'http' && !locale) return null;
  if (locale && protocole !== 'https') return `http://${hote}:${port ?? 8000}/api`;
  return `https://${hote}${port ? `:${port}` : ''}/api`;
}
