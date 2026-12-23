// Couleurs et tailles communes à tous les écrans.
export const couleurs = {
  fond: '#F2F5F0',
  carte: '#FFFFFF',
  texte: '#17251C',
  texteDoux: '#55655A',
  bordure: '#D5DED6',
  principal: '#24563A',
  principalClair: '#DDEBE0',
  surPrincipal: '#FFFFFF',
  alerte: '#A8431A',
  alerteClair: '#FBE9DF',
  doute: '#7A5B00',
  douteClair: '#FBF1CF',
  erreur: '#A3261F',
  erreurClair: '#FBE6E4',
};

export const espace = { xs: 4, s: 8, m: 16, l: 24, xl: 32 };
export const rayon = { s: 8, m: 14 };
export const police = { petit: 14, normal: 16, sousTitre: 19, titre: 26 };

// Un résultat ou un statut se lit toujours par un mot et une icône, pas seulement une couleur.
export const styleResultat = {
  malade: { couleur: couleurs.alerte, fond: couleurs.alerteClair, icone: 'alert-circle' },
  saine: { couleur: couleurs.principal, fond: couleurs.principalClair, icone: 'checkmark-circle' },
  incertain: { couleur: couleurs.doute, fond: couleurs.douteClair, icone: 'help-circle' },
  en_attente: { couleur: couleurs.texteDoux, fond: couleurs.bordure, icone: 'time' },
};

export const styleStatut = {
  en_attente: { couleur: couleurs.doute, fond: couleurs.douteClair, icone: 'help-circle' },
  confirme: { couleur: couleurs.alerte, fond: couleurs.alerteClair, icone: 'alert-circle' },
  rejete: { couleur: couleurs.texteDoux, fond: couleurs.bordure, icone: 'close-circle' },
};
