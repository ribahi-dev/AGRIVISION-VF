// Lecture des foyers d'une zone : ce qu'un agriculteur doit savoir en un coup d'œil.
import { RAYON_ALERTE_KM } from '../config';

/**
 * eleve : un foyer confirmé tout près. moyen : un foyer non confirmé tout près, ou un foyer confirmé
 * plus loin. faible : le reste. Aucun foyer signalé ne veut pas dire aucun risque.
 */
export function evaluerRisque(foyers) {
  const pres = foyers.filter((f) => f.distance_m <= RAYON_ALERTE_KM * 1000);
  const confirmes = foyers.filter((f) => f.statut === 'confirme');
  const niveau = pres.some((f) => f.statut === 'confirme') ? 'eleve'
    : pres.length || confirmes.length ? 'moyen' : 'faible';
  const proche = foyers.reduce((a, f) => (!a || f.distance_m < a.distance_m ? f : a), null);
  const totaux = new Map();
  for (const { maladie } of foyers) {
    const ancien = totaux.get(maladie.id);
    totaux.set(maladie.id, { maladie, total: (ancien?.total ?? 0) + 1 });
  }
  const dominante = [...totaux.values()].sort((a, b) => b.total - a.total)[0] ?? null;
  return {
    niveau, proche, dominante, confirmes: confirmes.length,
    nonConfirmes: foyers.length - confirmes.length,
  };
}
