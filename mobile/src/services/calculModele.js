// Règles autour du modèle, identiques à celles de backend/core/ia.py.
// Moyenne et écart-type des couleurs rouge, vert et bleu pendant l'entraînement.
export const MOYENNE = [0.485, 0.456, 0.406];
export const ECART_TYPE = [0.229, 0.224, 0.225];
const AUTRE = 'Autre'; // photo que le modèle ne sait pas analyser

/** Transforme les scores bruts en résultat. maladies : liste enregistrée sur le téléphone. */
export function interpreter(scores, { classes, seuil }, maladies) {
  const maximum = Math.max(...scores);
  const exponentielles = Array.from(scores, (s) => Math.exp(s - maximum)); // softmax
  const somme = exponentielles.reduce((a, b) => a + b, 0);
  const meilleur = exponentielles.indexOf(Math.max(...exponentielles));
  const confiance = exponentielles[meilleur] / somme;
  const code = classes[meilleur];
  const incertain = { resultat: 'incertain', confiance, maladie: null, culture: null };
  if (code === AUTRE || confiance < seuil) return incertain;
  if (code.endsWith('___healthy')) {
    const espece = code.split('___')[0];
    const culture = maladies.find((m) => m.code_classe.startsWith(espece))?.culture ?? null;
    return { ...incertain, resultat: 'saine', culture };
  }
  const maladie = maladies.find((m) => m.code_classe === code);
  if (!maladie) return null; // liste jamais téléchargée : impossible de nommer la maladie
  return {
    resultat: 'malade', confiance, culture: maladie.culture,
    maladie: { id: maladie.id, nom: maladie.nom },
  };
}
