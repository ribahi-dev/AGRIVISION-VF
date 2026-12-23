// Plantes suivies après un diagnostic : étapes faites, date de contrôle, guérison.
// Tout reste sur le téléphone, donc le suivi marche sans réseau.
import { createSlice } from '@reduxjs/toolkit';

import { ecrireReglage, lireReglage } from '../stockage/baseLocale';
import { action, deconnecter, sessionExpiree, supprimerCompte } from './session';

const DELAI_CONTROLE = 7 * 24 * 3600 * 1000;
/** Date du prochain contrôle : dans une semaine. */
export const prochainControle = (maintenant) => new Date(maintenant + DELAI_CONTROLE).toISOString();
export const cleSuivis = (utilisateurId) => `suivis:${utilisateurId}`;

export const chargerSuivis = action('suivis/charger', async (_, { getState }) =>
  (await lireReglage(cleSuivis(getState().session.utilisateur.id))) ?? {});

/** Modifie le suivi d'un diagnostic ; le crée à la première étape cochée. */
export const changerSuivi = action('suivis/changer', async ({ id, champs }, { getState, dispatch }) => {
  // Sans la liste enregistrée, l'écriture effacerait les autres suivis.
  if (!getState().suivis.prets) await dispatch(chargerSuivis()).unwrap();
  dispatch(noter({ id, champs, maintenant: Date.now() }));
  const etat = getState();
  await ecrireReglage(cleSuivis(etat.session.utilisateur.id), etat.suivis.plantes);
});

const vide = { prets: false, plantes: {} };

const suivis = createSlice({
  name: 'suivis',
  initialState: vide,
  reducers: {
    noter: (etat, { payload: { id, champs, maintenant } }) => {
      const ancien = etat.plantes[id] ?? {
        faites: [], total: 0, guerie: false, controle: prochainControle(maintenant),
      };
      etat.plantes[id] = { ...ancien, ...champs };
    },
  },
  extraReducers: (b) => {
    b.addCase(chargerSuivis.fulfilled, (etat, { payload }) => {
      Object.assign(etat, { prets: true, plantes: payload });
    });
    for (const a of [deconnecter.fulfilled, supprimerCompte.fulfilled, sessionExpiree]) {
      b.addCase(a, () => vide);
    }
  },
});

const { noter } = suivis.actions;
export default suivis.reducer;
