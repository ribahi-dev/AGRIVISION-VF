// Identité visuelle : une seule source pour les couleurs, les tailles et les polices.
export const couleurs = {
  fond: '#07070F',
  fondHaut: '#0F0D22',
  texte: '#F6F6FF',
  texteDoux: '#A9AFCB', // 8,6:1 sur le fond : lisible même au soleil
  violet: '#8B5CF6',
  violetClair: '#B7A1FF',
  cyan: '#22D3EE',
  // Verre : un lilas presque transparent, posé sur le fond lumineux.
  verre: 'rgba(168,158,255,0.065)',
  verreFort: 'rgba(178,168,255,0.12)',
  verreOpaque: 'rgba(17,16,36,0.88)', // barres et panneaux posés sur une carte ou une caméra
  bordure: 'rgba(200,192,255,0.15)',
  reflet: 'rgba(255,255,255,0.30)',
  saine: '#34D399',
  malade: '#FB7185',
  doute: '#FBBF24',
  neutre: '#A9AFCB',
};

/** Même couleur, plus ou moins transparente. */
export function voile(hexa, opacite) {
  const n = parseInt(hexa.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${opacite})`;
}

export const degrades = {
  principal: ['#7C3AED', '#4F46E5', '#0E7490'], // assez foncé pour un texte blanc
  lumiere: ['#B7A1FF', '#22D3EE'],
};

export const espace = { xs: 4, s: 8, m: 16, l: 24, xl: 36 };
export const rayon = { s: 14, m: 22, l: 30, rond: 999 };
export const taille = { petit: 14, normal: 16, sousTitre: 18, titre: 30, geant: 40 };
export const HAUTEUR_BARRE = 74; // barre d'onglets flottante
export const HAUTEUR_ENTETE = 60;

// Une police par alphabet : Inter n'a pas de lettres arabes.
const POLICES = {
  fr: { 400: 'Inter-400', 500: 'Inter-500', 600: 'Inter-600', 700: 'Inter-700' },
  ar: { 400: 'PlexArabe-400', 500: 'PlexArabe-500', 600: 'PlexArabe-600', 700: 'PlexArabe-700' },
};
export const police = (langue, poids = 400) => POLICES[langue][poids];

const modele = (couleur, icone) => ({ couleur, fond: voile(couleur, 0.14), icone });

// Un résultat ou un statut se lit toujours par un mot et une icône, pas seulement une couleur.
export const styleResultat = {
  malade: modele(couleurs.malade, 'alert-circle'),
  saine: modele(couleurs.saine, 'checkmark-circle'),
  incertain: modele(couleurs.doute, 'help-circle'),
  en_attente: modele(couleurs.neutre, 'time'),
};

export const styleRisque = {
  faible: modele(couleurs.saine, 'shield-checkmark'),
  moyen: modele(couleurs.doute, 'eye'),
  eleve: modele(couleurs.malade, 'warning'),
};

export const styleStatut = {
  en_attente: modele(couleurs.doute, 'help-circle'),
  confirme: modele(couleurs.malade, 'alert-circle'),
  rejete: modele(couleurs.neutre, 'close-circle'),
};
