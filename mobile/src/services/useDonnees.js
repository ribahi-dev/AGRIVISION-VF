import { useCallback, useEffect, useState } from 'react';

import { lireErreur } from '../api/client';

/** Charge des données utilisées par un seul écran, donc inutiles dans Redux. */
export function useDonnees(charger) {
  const [etat, setEtat] = useState({ donnees: null, erreur: null, charge: true });
  const actualiser = useCallback(async () => {
    setEtat((e) => ({ ...e, charge: true }));
    try {
      setEtat({ donnees: await charger(), erreur: null, charge: false });
    } catch (e) {
      setEtat({ donnees: null, erreur: lireErreur(e), charge: false });
    }
  }, [charger]);
  useEffect(() => { actualiser(); }, [actualiser]);
  return { ...etat, actualiser };
}
