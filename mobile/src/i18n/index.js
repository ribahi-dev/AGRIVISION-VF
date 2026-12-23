// Traductions : useT() donne la fonction t('cle', { variable }).
import { useCallback } from 'react';
import { useSelector } from 'react-redux';

import ar from './ar';
import fr from './fr';

const textes = { fr, ar };

export function traduire(langue, cle, variables = {}) {
  const texte = textes[langue][cle] ?? fr[cle] ?? cle;
  return texte.replace(/\{(\w+)\}/g, (_, nom) => variables[nom] ?? '');
}

export function useLangue() {
  return useSelector((etat) => etat.preferences.langue);
}

export function useT() {
  const langue = useLangue();
  return useCallback((cle, variables) => traduire(langue, cle, variables), [langue]);
}

/** Texte d'une erreur venue de l'API ou du téléphone. */
export const cleErreur = (erreur) =>
  (`erreur_${erreur?.code}` in fr ? `erreur_${erreur.code}` : 'erreur_inconnue');

// Chiffres occidentaux (0-9) dans les deux langues, comme c'est l'usage au Maroc.
const LOCALES = { fr: 'fr-FR', ar: 'ar-MA-u-nu-latn' };

export function formaterDate(iso, langue) {
  return new Date(iso).toLocaleDateString(LOCALES[langue], {
    day: 'numeric', month: 'long', year: 'numeric',
  });
}

export function formaterDistance(metres, langue) {
  const unites = langue === 'ar' ? ['م', 'كلم'] : ['m', 'km'];
  if (metres < 1000) return `${Math.round(metres / 10) * 10} ${unites[0]}`;
  const km = (metres / 1000).toFixed(1);
  return `${langue === 'fr' ? km.replace('.', ',') : km} ${unites[1]}`;
}
