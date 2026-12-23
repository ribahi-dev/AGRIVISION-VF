import { http } from '../api/client';

/**
 * Remplace le réseau. routes : { 'POST /scans': (demande) => [statut, donnees] }.
 * Renvoie la liste des demandes reçues. Une route absente simule une coupure de réseau.
 */
export function simulerApi(routes) {
  const demandes = [];
  http.defaults.adapter = async (config) => {
    const cle = `${config.method.toUpperCase()} ${config.url}`;
    demandes.push({ cle, jeton: config.headers.Authorization, donnees: config.data });
    const erreur = (texte, response) =>
      Object.assign(new Error(texte), { isAxiosError: true, config, response });
    if (!routes[cle]) throw erreur('Network Error');
    const [status, data] = routes[cle](config);
    const response = { status, data, config, headers: {} };
    if (status >= 400) throw erreur(`HTTP ${status}`, response);
    return response;
  };
  return demandes;
}

export const utilisateur = {
  id: 1, nom: 'Amina', email: 'amina@test.ma', role: 'agriculteur',
  latitude: null, longitude: null, consentement_localisation: false,
};
export const session = { access: 'a1', refresh: 'r1', utilisateur };

export const malade = {
  id: 'x', resultat: 'malade', maladie: { id: 4, nom: 'Mildiou de la tomate' }, culture: 'Tomate',
  confiance: 0.93, date: '2027-01-15T10:00:00Z', simulation: false,
};
