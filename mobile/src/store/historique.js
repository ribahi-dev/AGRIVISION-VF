// Diagnostics : envoi, attente hors ligne et synchronisation (F3, F4, F6, F7).
import { createSlice } from '@reduxjs/toolkit';

import infos from '../../../ml/modele/modele.json';
import { estTemporaire, lireErreur } from '../api/client';
import * as api from '../api/routes';
import { diagnostiquerSurTelephone } from '../services/diagnosticLocal';
import { conserver } from '../services/photo';
import { positionConnue } from '../services/position';
import { nouvelIdentifiant } from '../services/uuid';
import * as local from '../stockage/baseLocale';
import { action, deconnecter, sessionExpiree, supprimerCompte } from './session';

const idUtilisateur = (getState) => getState().session.utilisateur.id;

export const chargerHistorique = action('historique/charger', (_, { getState }) =>
  local.lireDiagnostics(idUtilisateur(getState)));

async function envoyer(attente, utilisateurId, langue) {
  const { fiche, ...reponse } = await api.envoyerDiagnostic(attente, langue);
  const diagnostic = { ...reponse, image: attente.image };
  await local.ecrireDiagnostic(utilisateurId, diagnostic);
  if (fiche) await local.ecrireReglage(cleFiche(reponse.maladie.id, langue), fiche);
  return diagnostic;
}

/** Enregistre la photo sur le téléphone, puis essaie de l'envoyer. */
export const diagnostiquer = action('historique/diagnostiquer', async (uri, { getState }) => {
  const { utilisateur } = getState().session;
  const id = nouvelIdentifiant();
  const position = utilisateur.consentement_localisation ? await positionConnue() : null;
  const attente = {
    id, resultat: 'en_attente', date: new Date().toISOString(),
    image: await conserver(uri, id), ...position,
  };
  await local.ecrireDiagnostic(utilisateur.id, attente);
  try {
    return await envoyer(attente, utilisateur.id, getState().preferences.langue);
  } catch (e) {
    const erreur = lireErreur(e);
    if (estTemporaire(erreur)) {
      // Sans réseau : le téléphone donne un avis provisoire (F14). La photo reste en attente
      // et le serveur la vérifiera à la prochaine synchronisation.
      const catalogue = await local.lireReglage(cleCatalogue(getState().preferences.langue));
      const avis = await diagnostiquerSurTelephone(attente.image, catalogue?.maladies ?? []);
      if (!avis) return attente;
      const provisoire = { ...attente, avis };
      await local.ecrireDiagnostic(utilisateur.id, provisoire);
      return provisoire;
    }
    const refuse = { ...attente, resultat: 'refuse', erreur: erreur.code };
    await local.ecrireDiagnostic(utilisateur.id, refuse);
    return refuse;
  }
});

const UN_JOUR = 24 * 3600 * 1000;

/** Une fois par jour, copie les maladies et leurs fiches : tout reste lisible sans réseau.
 *  On recommence aussi quand l'application reçoit un nouveau modèle, qui connaît d'autres maladies. */
export const preparerHorsLigne = action('historique/horsLigne', async (_, { getState }) => {
  const { langue } = getState().preferences;
  const ancien = await local.lireReglage(cleCatalogue(langue));
  const recent = ancien?.modele === infos.version && Date.now() - ancien.date < UN_JOUR;
  if (recent) return ancien.maladies;
  try {
    const maladies = await api.listerMaladies(langue);
    for (const { id } of maladies) {
      await local.ecrireReglage(cleFiche(id, langue), await api.lireFiche(id, langue));
    }
    // En dernier : si le réseau coupe avant, on recommencera la prochaine fois.
    await local.ecrireReglage(cleCatalogue(langue), { date: Date.now(), modele: infos.version, maladies });
    return maladies;
  } catch (e) {
    if (ancien) return ancien.maladies; // sans réseau, l'ancienne copie convient
    throw e;
  }
});

/**
 * Diagnostic complet : lu sur le téléphone s'il existe déjà, sinon demandé au serveur.
 * dejaVu : ne rien demander au serveur, car l'utilisateur n'a pas encore donné son accord.
 */
export const diagnostiquerComplet = action('historique/complet', async ({ id, dejaVu }, { getState }) => {
  const { langue } = getState().preferences;
  const enregistre = await local.lireReglage(cleComplet(id, langue));
  if (enregistre || dejaVu) return enregistre;
  const complet = await api.demanderComplet(id, langue);
  await local.ecrireReglage(cleComplet(id, langue), complet);
  const diagnostic = getState().historique.liste.find((d) => d.id === id);
  if (diagnostic && complet.est_une_plante) {
    await local.ecrireDiagnostic(idUtilisateur(getState), {
      ...diagnostic, complet: { plante: complet.plante, probleme: complet.probleme },
    });
  }
  return complet;
});

export const signaler = action('historique/signaler', async (signalement, { getState }) => {
  const utilisateurId = idUtilisateur(getState);
  try {
    await api.signaler(signalement);
  } catch (e) {
    if (!estTemporaire(lireErreur(e))) throw e;
    await local.garderSignalement(utilisateurId, signalement);
    return { enAttente: true };
  }
  return { enAttente: false };
});

/** Envoie ce qui attend, puis récupère les diagnostics faits sur un autre téléphone. */
export const synchroniser = action('historique/synchroniser', async (_, { getState }) => {
  const utilisateurId = idUtilisateur(getState);
  const { langue } = getState().preferences;
  const locaux = await local.lireDiagnostics(utilisateurId);
  for (const d of locaux.filter((x) => x.resultat === 'en_attente')) {
    try {
      await envoyer(d, utilisateurId, langue);
    } catch (e) {
      const erreur = lireErreur(e);
      if (estTemporaire(erreur)) throw e; // toujours pas de réseau : on arrête
      const refuse = { ...d, resultat: 'refuse', erreur: erreur.code };
      await local.ecrireDiagnostic(utilisateurId, refuse);
    }
  }
  for (const s of await local.lireSignalementsEnAttente(utilisateurId)) {
    try {
      await api.signaler(s);
    } catch (e) {
      if (estTemporaire(lireErreur(e))) throw e;
    }
    await local.oublierSignalement(s.diagnostic_id); // envoyé, ou refusé définitivement
  }
  const images = Object.fromEntries(locaux.map((d) => [d.id, d.image]));
  for (let page = 1, suite = true; suite; page += 1) {
    const { results, next } = await api.listerDiagnostics(page, langue);
    for (const d of results) {
      await local.ecrireDiagnostic(utilisateurId, { ...d, image: images[d.id] });
    }
    // On s'arrête dès qu'une page ne contient plus rien de nouveau.
    suite = Boolean(next) && results.some((d) => !(d.id in images));
  }
  return local.lireDiagnostics(utilisateurId);
});

export const cleFiche = (id, langue) => `fiche:${id}:${langue}`;
export const cleComplet = (id, langue) => `complet:${id}:${langue}`;
export const cleCatalogue = (langue) => `catalogue:${langue}`;

// noms : { identifiant: nom de la maladie dans la langue affichée }
const vide = { liste: [], noms: {}, chargement: false, erreur: null, derniereSynchro: null };

const historique = createSlice({
  name: 'historique',
  initialState: vide,
  reducers: {},
  extraReducers: (b) => {
    b.addCase(chargerHistorique.fulfilled, (etat, { payload }) => { etat.liste = payload; });
    b.addCase(diagnostiquer.fulfilled, (etat, { payload }) => {
      etat.liste = [payload, ...etat.liste.filter((d) => d.id !== payload.id)];
    });
    b.addCase(diagnostiquerComplet.fulfilled, (etat, { payload, meta }) => {
      const diagnostic = etat.liste.find((d) => d.id === meta.arg.id);
      if (diagnostic && payload?.est_une_plante) {
        diagnostic.complet = { plante: payload.plante, probleme: payload.probleme };
      }
    });
    b.addCase(preparerHorsLigne.fulfilled, (etat, { payload }) => {
      etat.noms = Object.fromEntries(payload.map((m) => [m.id, m.nom]));
    });
    b.addCase(synchroniser.pending, (etat) => { etat.chargement = true; });
    b.addCase(synchroniser.fulfilled, (etat, { payload }) => {
      Object.assign(etat, { liste: payload, chargement: false, erreur: null,
        derniereSynchro: Date.now() });
    });
    b.addCase(synchroniser.rejected, (etat, { payload }) => {
      Object.assign(etat, { chargement: false, erreur: payload });
    });
    for (const a of [deconnecter.fulfilled, supprimerCompte.fulfilled, sessionExpiree]) {
      b.addCase(a, () => vide);
    }
  },
});

export default historique.reducer;
