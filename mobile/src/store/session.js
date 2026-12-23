// État de la connexion : qui est connecté, et avec quels jetons (F1, F2, F12).
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import { definirJetons, lireErreur, lireJetons } from '../api/client';
import * as api from '../api/routes';
import { effacerUtilisateur, lireDiagnostics } from '../stockage/baseLocale';
import { ecrireSession, effacerSession, lireSession } from '../stockage/coffre';
import { supprimerPhotos } from '../services/photo';

/** Crée une action qui appelle l'API et range l'erreur sous une forme simple. */
export const action = (nom, fonction) =>
  createAsyncThunk(nom, async (argument, outils) => {
    try {
      return await fonction(argument, outils);
    } catch (e) {
      return outils.rejectWithValue(lireErreur(e));
    }
  });

async function ouvrir({ access, refresh, utilisateur }) {
  definirJetons({ access, refresh });
  await ecrireSession({ jetons: { access, refresh }, utilisateur });
  return utilisateur;
}

/** Au démarrage : retrouve la session enregistrée, même sans connexion. */
export const restaurerSession = action('session/restaurer', async () => {
  const session = await lireSession();
  if (!session) return null;
  definirJetons(session.jetons);
  return session.utilisateur;
});

export const connecter = action('session/connecter', async (f) => ouvrir(await api.connecter(f)));
export const inscrire = action('session/inscrire', async (f) => ouvrir(await api.inscrire(f)));

export const deconnecter = action('session/deconnecter', async () => {
  try {
    await api.deconnecter(lireJetons()?.refresh);
  } catch {
    // Sans réseau, on ferme quand même la session sur le téléphone.
  }
  definirJetons(null);
  await effacerSession();
});

export const modifierProfil = action('session/modifier', async (champs) => {
  const utilisateur = await api.modifierProfil(champs);
  await ecrireSession({ jetons: lireJetons(), utilisateur });
  return utilisateur;
});

export const supprimerCompte = action('session/supprimer', async (motDePasse, { getState }) => {
  const { id } = getState().session.utilisateur;
  await api.supprimerCompte(motDePasse);
  const photos = (await lireDiagnostics(id)).map((d) => d.image).filter(Boolean);
  supprimerPhotos(photos);
  await effacerUtilisateur(id);
  definirJetons(null);
  await effacerSession();
});

const session = createSlice({
  name: 'session',
  initialState: { prete: false, utilisateur: null, expiree: false },
  reducers: {
    sessionExpiree: (etat) => { etat.utilisateur = null; etat.expiree = true; },
  },
  extraReducers: (b) => {
    b.addCase(restaurerSession.rejected, (etat) => { etat.prete = true; });
    b.addCase(restaurerSession.fulfilled, (etat, { payload }) => {
      etat.prete = true;
      etat.utilisateur = payload;
    });
    for (const a of [connecter, inscrire]) {
      b.addCase(a.fulfilled, (etat, { payload }) => {
        etat.utilisateur = payload;
        etat.expiree = false;
      });
    }
    b.addCase(modifierProfil.fulfilled, (etat, { payload }) => { etat.utilisateur = payload; });
    for (const a of [deconnecter, supprimerCompte]) {
      b.addCase(a.fulfilled, (etat) => { etat.utilisateur = null; });
    }
  },
});

export const { sessionExpiree } = session.actions;
export default session.reducer;
