/* global describe, it, expect, jest, beforeEach */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Speech from 'expo-speech';
import { Provider } from 'react-redux';

import Ecouter from '../composants/Ecouter';
import ar from '../i18n/ar';
import fr from '../i18n/fr';
import { creerStore } from '../store';
import { changerPreference } from '../store/preferences';

async function afficher(langue) {
  const store = creerStore();
  if (langue) await store.dispatch(changerPreference({ cle: 'langue', valeur: langue }));
  return render(<Provider store={store}><Ecouter phrases={['Mildiou', 'Couper']} /></Provider>);
}

beforeEach(() => jest.clearAllMocks());

describe('écouter les conseils', () => {
  it('lit toutes les phrases, puis le bouton revient', async () => {
    await afficher();
    await fireEvent.press(screen.getByText(fr.ecouter));
    expect(Speech.speak.mock.calls.map(([texte]) => texte)).toEqual(['Mildiou', 'Couper']);
    expect(Speech.speak.mock.calls[0][1].language).toBe('fr-FR');
    expect(screen.getByText(fr.arreterLecture)).toBeTruthy();
    await act(async () => Speech.speak.mock.calls[1][1].onDone());
    expect(screen.getByText(fr.ecouter)).toBeTruthy();
  });

  it('s’arrête quand on touche encore le bouton, ou quand on quitte l’écran', async () => {
    const { unmount } = await afficher();
    await fireEvent.press(screen.getByText(fr.ecouter));
    await fireEvent.press(screen.getByText(fr.arreterLecture));
    expect(Speech.stop).toHaveBeenCalledTimes(2); // avant la lecture, puis à l'arrêt
    await unmount();
    expect(Speech.stop).toHaveBeenCalledTimes(3);
  });

  it('explique quoi faire si la voix arabe manque', async () => {
    await afficher('ar');
    await fireEvent.press(screen.getByText(ar.ecouter));
    expect(await screen.findByText(ar.erreur_voix_absente)).toBeTruthy();
    expect(Speech.speak).not.toHaveBeenCalled();
  });
});
