// Aperçu dans le navigateur : la même page, dans un cadre.
import { useCallback, useEffect, useRef } from 'react';
import { View } from 'react-native';

import { useT } from '../i18n';
import { Message } from './base';
import { PAGE } from './pageCarte';
import { useCarte } from './useCarte';

export default function Carte({ donnees, margeHaut = 0, onFoyer, onChoix, onCentre }) {
  const t = useT();
  const cadre = useRef(null);
  const executer = useCallback(
    (texte) => cadre.current?.contentWindow.afficher(JSON.parse(texte)), []);
  const { recevoir, enErreur } = useCarte({
    donnees: { ...donnees, margeHaut }, executer, onFoyer, onChoix, onCentre,
  });
  useEffect(() => {
    const ecouter = (e) => {
      if (e.source === cadre.current?.contentWindow) recevoir(e.data);
    };
    window.addEventListener('message', ecouter);
    return () => window.removeEventListener('message', ecouter);
  }, [recevoir]);
  return (
    <View style={{ flex: 1 }}>
      {enErreur && <Message ton="erreur">{t('carteHorsLigne')}</Message>}
      <iframe ref={cadre} srcDoc={PAGE} title="Carte" style={{ border: 0, flex: 1 }} />
    </View>
  );
}
