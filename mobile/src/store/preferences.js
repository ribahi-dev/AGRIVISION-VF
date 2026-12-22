// Réglages gardés sur le téléphone : langue et présentation déjà vue (F15).
import { createSlice } from '@reduxjs/toolkit';

import { ecrireReglage, lireReglage } from '../stockage/baseLocale';
import { action } from './session';

export const chargerPreferences = action('preferences/charger', async () => ({
  langue: (await lireReglage('langue')) ?? 'fr',
  presentationVue: (await lireReglage('presentationVue')) ?? false,
}));

export const changerPreference = action('preferences/changer', async ({ cle, valeur }) => {
  await ecrireReglage(cle, valeur);
  return { [cle]: valeur };
});

const preferences = createSlice({
  name: 'preferences',
  initialState: { pretes: false, langue: 'fr', presentationVue: false },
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
