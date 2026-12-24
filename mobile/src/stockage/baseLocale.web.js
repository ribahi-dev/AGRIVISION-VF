// Version pour navigateur : mêmes fonctions que baseLocale.js, avec IndexedDB à la place de SQLite.
// localStorage ne convient pas : il est limité à 5 Mo, soit une vingtaine de photos.
const TABLES = ['diagnostic', 'signalement', 'reglage'];
let ouverture = null;

/** IndexedDB répond par des événements : on les transforme en promesse. */
const attendre = (demande) => new Promise((resoudre, rejeter) => {
  demande.onsuccess = () => resoudre(demande.result);
  demande.onerror = () => rejeter(demande.error);
});

function ouvrir() {
  if (!ouverture) {
    const demande = indexedDB.open('agrivision', 1);
    demande.onupgradeneeded = () => {
      for (const table of TABLES) demande.result.createObjectStore(table);
    };
    ouverture = attendre(demande);
  }
  return ouverture;
}

async function table(nom, mode = 'readonly') {
  return (await ouvrir()).transaction(nom, mode).objectStore(nom);
}

const lire = async (nom, cle) => attendre((await table(nom)).get(cle));
const ecrire = async (nom, cle, valeur) =>
  void await attendre((await table(nom, 'readwrite')).put(valeur, cle));
const effacer = async (nom, cle) =>
  void await attendre((await table(nom, 'readwrite')).delete(cle));

async function lireTable(nom, utilisateurId) {
  const lignes = await attendre((await table(nom)).getAll());
  return lignes.filter((l) => l.utilisateurId === utilisateurId).map((l) => l.contenu);
}

export const lireDiagnostics = async (utilisateurId) =>
  (await lireTable('diagnostic', utilisateurId)).sort((a, b) => b.date.localeCompare(a.date));
export const ecrireDiagnostic = (utilisateurId, d) =>
  ecrire('diagnostic', d.id, { utilisateurId, contenu: d });

export const lireSignalementsEnAttente = (utilisateurId) => lireTable('signalement', utilisateurId);
export const garderSignalement = (utilisateurId, s) =>
  ecrire('signalement', s.diagnostic_id, { utilisateurId, contenu: s });
export const oublierSignalement = (diagnosticId) => effacer('signalement', diagnosticId);

export const lireReglage = async (cle) => (await lire('reglage', cle)) ?? null;
export const ecrireReglage = (cle, valeur) => ecrire('reglage', cle, valeur);

export async function effacerUtilisateur(utilisateurId) {
  const diagnostics = await lireDiagnostics(utilisateurId);
  const signalements = await lireSignalementsEnAttente(utilisateurId);
  await effacer('reglage', `suivis:${utilisateurId}`);
  for (const { id } of diagnostics) {
    await effacer('reglage', `complet:${id}:fr`);
    await effacer('reglage', `complet:${id}:ar`);
    await effacer('diagnostic', id);
  }
  for (const s of signalements) await effacer('signalement', s.diagnostic_id);
}
