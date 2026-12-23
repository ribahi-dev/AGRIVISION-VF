// Carte des foyers et alertes (F8 à F11).
import { createSlice } from '@reduxjs/toolkit';

import * as api from '../api/routes';
import { action, deconnecter, sessionExpiree, supprimerCompte } from './session';

export const chargerFoyers = action('foyers/charger', api.listerFoyers);
export const chargerAlertes = action('foyers/alertes', api.listerAlertes);
export const lireAlerte = action('foyers/lireAlerte', api.marquerAlerte);
export const deciderFoyer = action('foyers/decider', ({ id, statut }) =>
  api.deciderFoyer(id, statut));

const vide = {
  foyers: [], chargement: false, erreur: null,
  alertes: [], chargementAlertes: false, erreurAlertes: null,
};

const foyers = createSlice({
  name: 'foyers',
  initialState: vide,
  reducers: {},
  extraReducers: (b) => {
    b.addCase(chargerFoyers.pending, (etat) => { etat.chargement = true; });
    b.addCase(chargerFoyers.fulfilled, (etat, { payload }) => {
      Object.assign(etat, { foyers: payload.foyers, chargement: false, erreur: null });
    });
    b.addCase(chargerFoyers.rejected, (etat, { payload }) => {
      Object.assign(etat, { chargement: false, erreur: payload });
    });
    b.addCase(chargerAlertes.pending, (etat) => { etat.chargementAlertes = true; });
    b.addCase(chargerAlertes.fulfilled, (etat, { payload }) => {
      Object.assign(etat, { alertes: payload, chargementAlertes: false, erreurAlertes: null });
    });
    b.addCase(chargerAlertes.rejected, (etat, { payload }) => {
      Object.assign(etat, { chargementAlertes: false, erreurAlertes: payload });
    });
    b.addCase(lireAlerte.fulfilled, (etat, { payload }) => {
      const alerte = etat.alertes.find((a) => a.id === payload.id);
      if (alerte) alerte.lue = payload.lue;
    });
    b.addCase(deciderFoyer.fulfilled, (etat, { payload }) => {
      etat.foyers = payload.statut === 'rejete'
        ? etat.foyers.filter((f) => f.id !== payload.id)
        : etat.foyers.map((f) => (f.id === payload.id ? { ...f, statut: payload.statut } : f));
    });
    for (const a of [deconnecter.fulfilled, supprimerCompte.fulfilled, sessionExpiree]) {
      b.addCase(a, () => vide);
    }
  },
});

export const nombreNonLues = (etat) => etat.foyers.alertes.filter((a) => !a.lue).length;
export default foyers.reducer;
