import { configureStore } from '@reduxjs/toolkit';

import { ecouterSession } from '../api/client';
import { ecrireSession, effacerSession } from '../stockage/coffre';
import foyers from './foyers';
import historique from './historique';
import preferences from './preferences';
import session, { sessionExpiree } from './session';

export const creerStore = () => {
  const store = configureStore({ reducer: { session, historique, foyers, preferences } });
  ecouterSession({
    changement: (jetons) =>
      ecrireSession({ jetons, utilisateur: store.getState().session.utilisateur }),
    expiration: () => {
      effacerSession();
      store.dispatch(sessionExpiree());
    },
  });
  return store;
};
