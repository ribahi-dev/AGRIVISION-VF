// Réglages gardés sur le téléphone : langue et présentation déjà vue (F15).
import { createSlice } from '@reduxjs/toolkit';

import { definirServeur } from '../api/client';
import { API_URL } from '../config';
import { ecrireReglage, lireReglage } from '../stockage/baseLocale';
import { action } from './session';

export const chargerPreferences = action('preferences/charger', async () => {
  const serveur = (await lireReglage('serveur')) ?? API_URL;
  definirServeur(serveur);
  return {
    serveur,
    langue: (await lireReglage('langue')) ?? 'fr',
    // Accord pour envoyer les photos à l'IA en ligne (diagnostic complet).
    accordComplet: (await lireReglage('accordComplet')) ?? false,
    // Accord pour demander la météo de la zone à Open-Meteo.
    accordMeteo: (await lireReglage('accordMeteo')) ?? false,
    presentationVue: (await lireReglage('presentationVue')) ?? false,
  };
});

export const changerPreference = action('preferences/changer', async ({ cle, valeur }) => {
  await ecrireReglage(cle, valeur);
  if (cle === 'serveur') definirServeur(valeur);
  return { [cle]: valeur };
});

const preferences = createSlice({
  name: 'preferences',
  initialState: {
    pretes: false, langue: 'fr', presentationVue: false, accordComplet: false, accordMeteo: false,
    serveur: API_URL,
  },
  reducers: {},
  extraReducers: (b) => {
    b.addCase(chargerPreferences.fulfilled, (etat, { payload }) => {
      Object.assign(etat, payload, { pretes: true });
    });
    b.addCase(chargerPreferences.rejected, (etat) => { etat.pretes = true; });
    b.addCase(changerPreference.fulfilled, (etat, { payload }) => Object.assign(etat, payload));
  },
});

export default preferences.reducer;
