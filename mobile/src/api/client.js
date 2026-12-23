// Toutes les demandes à l'API passent par ici : adresse, jeton et erreurs.
import { create, isAxiosError } from 'axios';

import { API_URL } from '../config';

export const http = create({ baseURL: API_URL, timeout: 20000 });

let jetons = null; // { access, refresh }
let surChangement = () => {};
let surExpiration = () => {};
let renouvellement = null;

/** Change de serveur, par exemple pour passer du PC de la salle à l'adresse en ligne. */
export const definirServeur = (adresse) => { http.defaults.baseURL = adresse; };

export const definirJetons = (nouveaux) => { jetons = nouveaux; };
export const lireJetons = () => jetons;

/** Le store s'inscrit ici pour enregistrer un nouveau jeton ou fermer la session. */
export function ecouterSession({ changement, expiration }) {
  surChangement = changement;
  surExpiration = expiration;
}

http.interceptors.request.use((demande) => {
  if (jetons?.access && !demande.sansJeton) {
    demande.headers.Authorization = `Bearer ${jetons.access}`;
  }
  return demande;
});

function renouveler() {
  // Si plusieurs demandes échouent en même temps, un seul renouvellement est lancé.
  renouvellement ??= http
    .post('/auth/refresh', { refresh: jetons.refresh }, { sansJeton: true })
    .then(({ data }) => {
      jetons = { ...jetons, access: data.access };
      surChangement(jetons);
    })
    .finally(() => { renouvellement = null; });
  return renouvellement;
}

http.interceptors.response.use(undefined, async (erreur) => {
  const demande = erreur.config;
  const expire = erreur.response?.status === 401 && jetons && !demande.sansJeton;
  if (!expire || demande.dejaRejouee) throw erreur;
  try {
    await renouveler();
  } catch (e) {
    // Fermer la session seulement si le serveur la refuse, pas si le réseau est coupé.
    if (e.response?.status === 401) surExpiration();
    throw e;
  }
  return http({ ...demande, dejaRejouee: true });
});

/** Transforme n'importe quelle erreur en { code, champs } ; l'écran traduit le code. */
export function lireErreur(e) {
  if (e?.response) {
    const { status, data } = e.response;
    if (data?.erreur) return { code: data.erreur, champs: data.champs ?? null };
    return { code: status >= 500 ? 'indisponible' : 'inconnue', champs: null };
  }
  if (isAxiosError(e)) return { code: 'reseau', champs: null };
  return { code: e?.code ?? 'inconnue', champs: null };
}

/** Vrai si la demande pourra réussir plus tard sans être modifiée. */
export const estTemporaire = (erreur) => ['reseau', 'indisponible'].includes(erreur.code);
