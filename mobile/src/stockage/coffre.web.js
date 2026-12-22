// Aperçu dans le navigateur, pendant le développement seulement.
const CLE = 'session';

export const lireSession = async () => JSON.parse(localStorage.getItem(CLE));
export const ecrireSession = async (session) => localStorage.setItem(CLE, JSON.stringify(session));
export const effacerSession = async () => localStorage.removeItem(CLE);
