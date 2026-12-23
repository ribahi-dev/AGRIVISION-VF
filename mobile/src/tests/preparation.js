/* global jest */
// Remplace les fonctions du téléphone : les tests tournent sur l'ordinateur.
jest.mock('react-native-reanimated', () => require('./reanimated'));
jest.mock('../services/photo', () => ({
  compresser: jest.fn(async (uri) => uri),
  conserver: jest.fn(async (uri, id) => `file:///photos/${id}.jpg`),
  supprimerPhotos: jest.fn(),
  joindre: jest.fn(async (formulaire) => formulaire.append('image', 'photo')),
}));
jest.mock('../services/diagnosticLocal', () => ({
  diagnostiquerSurTelephone: jest.fn(async () => null),
}));
jest.mock('../services/position', () => ({
  maPosition: jest.fn(async () => ({ latitude: 33.5, longitude: -7.6 })),
  positionConnue: jest.fn(async () => null),
}));
jest.mock('expo-speech', () => ({
  getAvailableVoicesAsync: jest.fn(async () => [{ language: 'fr-FR' }]),
  speak: jest.fn(),
  stop: jest.fn(async () => {}),
}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('../services/uuid', () => {
  let n = 0;
  return { nouvelIdentifiant: () => `id-${(n += 1)}` };
});
jest.mock('../stockage/coffre', () => {
  let session = null;
  return {
    lireSession: jest.fn(async () => session),
    ecrireSession: jest.fn(async (s) => { session = s; }),
    effacerSession: jest.fn(async () => { session = null; }),
  };
});
// Même contrat que la base SQLite, en mémoire.
jest.mock('../stockage/baseLocale', () => {
  const diagnostics = new Map();
  const signalements = new Map();
  const reglages = new Map();
  const de = (table, u) => [...table.values()].filter((l) => l.u === u).map((l) => l.contenu);
  return {
    lireDiagnostics: async (u) => de(diagnostics, u).sort((a, b) => b.date.localeCompare(a.date)),
    ecrireDiagnostic: async (u, d) => { diagnostics.set(d.id, { u, contenu: d }); },
    lireSignalementsEnAttente: async (u) => de(signalements, u),
    garderSignalement: async (u, s) => { signalements.set(s.diagnostic_id, { u, contenu: s }); },
    oublierSignalement: async (id) => { signalements.delete(id); },
    lireReglage: async (cle) => reglages.get(cle) ?? null,
    ecrireReglage: async (cle, valeur) => { reglages.set(cle, valeur); },
    effacerUtilisateur: async (u) => {
      for (const t of [diagnostics, signalements]) {
        for (const [cle, l] of t) if (l.u === u) t.delete(cle);
      }
    },
    toutEffacer: () => { diagnostics.clear(); signalements.clear(); reglages.clear(); },
  };
});
