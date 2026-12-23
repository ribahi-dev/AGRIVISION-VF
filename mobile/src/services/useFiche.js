// Fiche d'une maladie : la copie du téléphone d'abord, le serveur seulement si elle manque.
import { useEffect, useState } from 'react';

import { lireFiche } from '../api/routes';
import { useLangue } from '../i18n';
import { ecrireReglage, lireReglage } from '../stockage/baseLocale';
import { cleFiche } from '../store/historique';

export function useFiche(id) {
  const langue = useLangue();
  const [etat, setEtat] = useState({ cle: null, fiche: null });
  const cle = id == null ? null : cleFiche(id, langue);
  useEffect(() => {
    if (!cle) return undefined;
    let actuel = true;
    (async () => {
      let fiche = await lireReglage(cle);
      if (!fiche) {
        fiche = await lireFiche(id, langue);
        await ecrireReglage(cle, fiche);
      }
      if (actuel) setEtat({ cle, fiche });
    })().catch(() => {}); // sans fiche, l'écran reste utile
    return () => { actuel = false; };
  }, [cle, id, langue]);
  return etat.cle === cle ? etat.fiche : null; // jamais la fiche d'une autre maladie
}
