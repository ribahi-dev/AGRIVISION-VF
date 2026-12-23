// Aperçu dans le navigateur, pendant le développement : mêmes fonctions avec localStorage.
const lire = (table) => JSON.parse(localStorage.getItem(table)) ?? {};
const ecrire = (table, donnees) => localStorage.setItem(table, JSON.stringify(donnees));

const lireTable = (table, utilisateurId) =>
  Object.values(lire(table)).filter((l) => l.utilisateurId === utilisateurId).map((l) => l.contenu);

function ajouter(table, cle, utilisateurId, contenu) {
  ecrire(table, { ...lire(table), [cle]: { utilisateurId, contenu } });
}

export const lireDiagnostics = async (utilisateurId) =>
  lireTable('diagnostic', utilisateurId).sort((a, b) => b.date.localeCompare(a.date));
export const ecrireDiagnostic = async (utilisateurId, d) =>
  ajouter('diagnostic', d.id, utilisateurId, d);

export const lireSignalementsEnAttente = async (utilisateurId) =>
  lireTable('signalement', utilisateurId);
export const garderSignalement = async (utilisateurId, s) =>
  ajouter('signalement', s.diagnostic_id, utilisateurId, s);
export async function oublierSignalement(diagnosticId) {
  const { [diagnosticId]: _, ...reste } = lire('signalement');
  ecrire('signalement', reste);
}

export const lireReglage = async (cle) => lire('reglage')[cle] ?? null;
export const ecrireReglage = async (cle, valeur) =>
  ecrire('reglage', { ...lire('reglage'), [cle]: valeur });

export async function effacerUtilisateur(utilisateurId) {
  const { [`suivis:${utilisateurId}`]: _, ...reglages } = lire('reglage');
  ecrire('reglage', reglages);
  for (const table of ['diagnostic', 'signalement']) {
    const lignes = Object.entries(lire(table));
    ecrire(table, Object.fromEntries(lignes.filter(([, l]) => l.utilisateurId !== utilisateurId)));
  }
}
