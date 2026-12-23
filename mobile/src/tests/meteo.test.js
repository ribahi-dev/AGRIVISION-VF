/* global describe, it, expect */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Provider } from 'react-redux';

import MeteoPlantes from '../composants/MeteoPlantes';
import fr from '../i18n/fr';
import { creerStore } from '../store';
import { simulerApi } from './outils';

const jour = { date: '2027-01-15', min: 12, max: 18, pluie_mm: 3.6, heures_humides: 9, favorable: true };

describe('carte météo', () => {
  const afficher = () => render(
    <Provider store={creerStore()}><MeteoPlantes latitude={33.5} longitude={-7.6} /></Provider>);

  it('ne demande rien avant l’accord, puis annonce le risque', async () => {
    const demandes = simulerApi({
      'GET /weather': () => [200, { mildiou: 'eleve', jours: [jour, jour, jour] }],
    });
    await afficher();
    expect(demandes).toHaveLength(0);
    await fireEvent.press(screen.getByText(fr.meteoActiver));
    expect(await screen.findByText(fr.meteo_eleve)).toBeTruthy();
    expect(screen.getAllByText('12° / 18°')).toHaveLength(3);
    expect(demandes).toHaveLength(1);
  });

  it('une panne n’annonce pas un risque faible', async () => {
    simulerApi({ 'GET /weather': () => [503, { erreur: 'meteo_indisponible' }] });
    await afficher();
    await fireEvent.press(screen.getByText(fr.meteoActiver));
    expect(await screen.findByText(fr.meteoErreur)).toBeTruthy();
    expect(screen.queryByText(fr.risque_faible)).toBeNull();
  });
});
