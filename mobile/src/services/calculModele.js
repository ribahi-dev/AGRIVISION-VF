// Calculs autour du modèle. Fonctions pures, identiques à celles de backend/core/ia.py.
const MOYENNE = [0.485, 0.456, 0.406];
const ECART_TYPE = [0.229, 0.224, 0.225];
const AUTRE = 'Autre'; // photo que le modèle ne sait pas analyser

/** Range les pixels RVB par couleur et les normalise comme pendant l'entraînement. */
export function versEntree(pixels, taille) {
  const n = taille * taille;
  const entree = new Float32Array(3 * n);
  for (let i = 0; i < n; i += 1) {
    for (let c = 0; c < 3; c += 1) {
      entree[c * n + i] = (pixels[3 * i + c] / 255 - MOYENNE[c]) / ECART_TYPE[c];
    }
  }
  return entree;
}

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
