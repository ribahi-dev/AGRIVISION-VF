// Noms des maladies et des cultures dans la langue affichée.
import { useCallback } from 'react';
import { useSelector } from 'react-redux';

import { useT } from '../i18n';
import fr from '../i18n/fr';

/**
 * Un diagnostic garde le nom français reçu du serveur. nomMaladie() le remplace par celui du
 * catalogue de la langue choisie ; si le catalogue manque, le nom français reste affiché.
 */
export function useNoms() {
  const t = useT();
  const noms = useSelector((e) => e.historique.noms);
  const nomMaladie = useCallback((maladie) => maladie && (noms[maladie.id] ?? maladie.nom), [noms]);
  const nomCulture = useCallback(
    (culture) => (`culture_${culture}` in fr ? t(`culture_${culture}`) : culture), [t]);
  return { nomMaladie, nomCulture };
}
