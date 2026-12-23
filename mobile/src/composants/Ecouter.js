// Bouton « Écouter » : utile dans un champ, ou pour qui lit difficilement.
import { useCallback, useEffect, useState } from 'react';

import { useLangue, useT } from '../i18n';
import { arreter, lire } from '../services/parole';
import { Bouton, Erreur } from './base';

/** phrases : liste de textes à lire, dans la langue de l'application. */
export default function Ecouter({ phrases }) {
  const t = useT();
  const langue = useLangue();
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState(null);
  const finir = useCallback(() => setEnCours(false), []);
  // La voix se tait quand on quitte l'écran.
  useEffect(() => () => { arreter(); }, []);

  async function basculer() {
    setErreur(null);
    if (enCours) {
      finir();
      await arreter();
      return;
    }
    setEnCours(true);
    try {
      await lire(phrases, langue, finir);
    } catch (e) {
      finir();
      setErreur(e.code ? e : { code: 'voix_absente' });
    }
  }

  return (
    <>
      <Bouton variante="ligne" icone={enCours ? 'stop-circle' : 'volume-high'}
        titre={t(enCours ? 'arreterLecture' : 'ecouter')} onPress={basculer} />
      <Erreur erreur={erreur} />
    </>
  );
}
