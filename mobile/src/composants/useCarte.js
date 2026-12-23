// Dialogue avec la page de la carte, commun au téléphone et au navigateur.
import { useCallback, useEffect, useState } from 'react';

export function useCarte({ donnees, executer, onFoyer, onChoix, onCentre }) {
  const [etat, setEtat] = useState('chargement');
  const texte = JSON.stringify(donnees);

  useEffect(() => {
    if (etat === 'prete') executer(texte);
  }, [etat, texte, executer]);

  const recevoir = useCallback((message) => {
    let m;
    try { m = JSON.parse(message); } catch { return; }
    if (m.type === 'prete' || m.type === 'erreur') setEtat(m.type);
    if (m.type === 'foyer') onFoyer?.(m.id);
    if (m.type === 'choix') onChoix?.(m.position);
    if (m.type === 'centre') onCentre?.(m.position);
  }, [onFoyer, onChoix, onCentre]);

  return { recevoir, enErreur: etat === 'erreur' };
}
