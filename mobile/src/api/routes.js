// Une fonction par route de l'API.
import { joindre } from '../services/photo';
import { http } from './client';

const contenu = (reponse) => reponse.data;
const public_ = { sansJeton: true };

/** Vrai si une API AgriVision répond à cette adresse. */
export const testerServeur = (adresse) =>
  http.get('/health', { ...public_, baseURL: adresse, timeout: 6000 }).then(({ data }) => data.etat === 'ok');

export const inscrire = (formulaire) => http.post('/auth/register', formulaire, public_).then(contenu);
export const connecter = (formulaire) => http.post('/auth/login', formulaire, public_).then(contenu);
export const deconnecter = (refresh) => http.post('/auth/logout', { refresh });

export const modifierProfil = (champs) => http.patch('/me', champs).then(contenu);
export const supprimerCompte = (motDePasse) =>
  http.delete('/me', { data: { mot_de_passe: motDePasse } });

export async function envoyerDiagnostic({ id, date, image, latitude, longitude }, langue) {
  const formulaire = new FormData();
  formulaire.append('id', id);
  formulaire.append('date', date);
  if (latitude != null) {
    formulaire.append('latitude', String(latitude));
    formulaire.append('longitude', String(longitude));
  }
  await joindre(formulaire, image);
  return http.post('/scans', formulaire, {
    params: { langue },
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60000,
  }).then(contenu);
}

/** Diagnostic complet de n'importe quelle plante. accord : l'utilisateur accepte l'envoi de la photo. */
export const demanderComplet = (id, langue) =>
  http.post(`/scans/${id}/complet`, { accord: true }, { params: { langue }, timeout: 60000 }).then(contenu);

export const listerDiagnostics = (page, langue) =>
  http.get('/scans', { params: { page, langue } }).then(contenu);

export const listerMaladies = (langue) => http.get('/diseases', { params: { langue } }).then(contenu);
export const lireFiche = (id, langue) =>
  http.get(`/diseases/${id}`, { params: { langue } }).then(contenu);
export const modifierFiche = (id, langue, champs) =>
  http.patch(`/diseases/${id}`, champs, { params: { langue } }).then(contenu);

export const signaler = (signalement) => http.post('/reports', signalement).then(contenu);
export const listerFoyers = (filtres) => http.get('/reports', { params: filtres }).then(contenu);
export const deciderFoyer = (id, statut) => http.patch(`/reports/${id}`, { statut }).then(contenu);

export const listerAlertes = () => http.get('/alerts').then(contenu);
export const marquerAlerte = (id) => http.patch(`/alerts/${id}`, { lue: true }).then(contenu);

/** Prévisions de la zone et risque de mildiou, calculés par le serveur. */
export const lireMeteo = (position) => http.get('/weather', { params: position }).then(contenu);

export const lireStatistiques = () => http.get('/stats').then(contenu);
export const listerComptes = (q) => http.get('/users', { params: { q } }).then(contenu);
export const changerRole = (id, role) => http.patch(`/users/${id}`, { role }).then(contenu);
