import { reloadAppAsync } from 'expo';
import { I18nManager, Platform, View } from 'react-native';
import { useDispatch } from 'react-redux';

import { useLangue } from '../i18n';
import { changerPreference } from '../store/preferences';
import { Choix } from './base';

const LANGUES = [{ valeur: 'fr', titre: 'Français' }, { valeur: 'ar', titre: 'العربية' }];

/** Applique le sens de lecture. Sur téléphone, Android l'applique au prochain démarrage. */
export function appliquerSens(langue) {
  const droiteAGauche = langue === 'ar';
  if (Platform.OS === 'web') {
    document.documentElement.dir = droiteAGauche ? 'rtl' : 'ltr';
    return false;
  }
  if (I18nManager.isRTL === droiteAGauche) return false;
  I18nManager.allowRTL(droiteAGauche);
  I18nManager.forceRTL(droiteAGauche);
  return true; // un redémarrage est nécessaire
}

export default function ChoixLangue() {
  const langue = useLangue();
  const dispatch = useDispatch();
  async function changer(valeur) {
    await dispatch(changerPreference({ cle: 'langue', valeur }));
    if (appliquerSens(valeur)) await reloadAppAsync();
  }
  return <View><Choix options={LANGUES} valeur={langue} onChange={changer} /></View>;
}
