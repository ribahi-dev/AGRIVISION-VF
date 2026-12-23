// Base SQLite du téléphone : historique lisible sans connexion et envois en attente (F6).
import * as SQLite from 'expo-sqlite';

let ouverture;

function base() {
  // La base est ouverte une seule fois, au premier besoin.
  ouverture ??= SQLite.openDatabaseAsync('agrivision.db').then(async (db) => {
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS diagnostic (
        id TEXT PRIMARY KEY,
        utilisateur_id INTEGER NOT NULL,
        date TEXT NOT NULL,
        contenu TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS diagnostic_historique ON diagnostic (utilisateur_id, date);
      CREATE TABLE IF NOT EXISTS signalement_attente (
        diagnostic_id TEXT PRIMARY KEY,
        utilisateur_id INTEGER NOT NULL,
        contenu TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS reglage (cle TEXT PRIMARY KEY, valeur TEXT NOT NULL);
    `);
    return db;
  });
  return ouverture;
}

const lireContenu = (ligne) => JSON.parse(ligne.contenu);

export async function lireDiagnostics(utilisateurId) {
  const db = await base();
  const lignes = await db.getAllAsync(
    'SELECT contenu FROM diagnostic WHERE utilisateur_id = ? ORDER BY date DESC',
    utilisateurId,
  );
  return lignes.map(lireContenu);
}

export async function ecrireDiagnostic(utilisateurId, d) {
  const db = await base();
  // Les « ? » séparent la requête des données : aucune injection SQL possible.
  await db.runAsync(
    'INSERT OR REPLACE INTO diagnostic (id, utilisateur_id, date, contenu) VALUES (?, ?, ?, ?)',
    d.id, utilisateurId, d.date, JSON.stringify(d),
  );
}

export async function lireSignalementsEnAttente(utilisateurId) {
  const db = await base();
  const lignes = await db.getAllAsync(
    'SELECT contenu FROM signalement_attente WHERE utilisateur_id = ?', utilisateurId,
  );
  return lignes.map(lireContenu);
}

export async function garderSignalement(utilisateurId, s) {
  const db = await base();
  await db.runAsync(
    'INSERT OR REPLACE INTO signalement_attente VALUES (?, ?, ?)',
    s.diagnostic_id, utilisateurId, JSON.stringify(s),
  );
}

export async function oublierSignalement(diagnosticId) {
  const db = await base();
  await db.runAsync('DELETE FROM signalement_attente WHERE diagnostic_id = ?', diagnosticId);
}

export async function lireReglage(cle) {
  const db = await base();
  const ligne = await db.getFirstAsync('SELECT valeur FROM reglage WHERE cle = ?', cle);
  return ligne ? JSON.parse(ligne.valeur) : null;
}

export async function ecrireReglage(cle, valeur) {
  const db = await base();
  await db.runAsync('INSERT OR REPLACE INTO reglage VALUES (?, ?)', cle, JSON.stringify(valeur));
}

export async function effacerUtilisateur(utilisateurId) {
  const db = await base();
  await db.runAsync(
    `DELETE FROM reglage WHERE cle IN (
      SELECT 'complet:' || id || ':' || langue FROM diagnostic, (SELECT 'fr' AS langue UNION SELECT 'ar')
      WHERE utilisateur_id = ?)`, utilisateurId,
  );
  await db.runAsync('DELETE FROM reglage WHERE cle = ?', `suivis:${utilisateurId}`);
  await db.runAsync('DELETE FROM diagnostic WHERE utilisateur_id = ?', utilisateurId);
  await db.runAsync('DELETE FROM signalement_attente WHERE utilisateur_id = ?', utilisateurId);
}
