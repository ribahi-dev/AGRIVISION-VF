/* global describe, it, expect, jest, beforeEach */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Provider } from 'react-redux';

import MeteoPlantes from '../composants/MeteoPlantes';
import fr from '../i18n/fr';
import { adresseMeteo, analyserMeteo } from '../services/meteo';
import { creerStore } from '../store';

/** Trois jours. Chaque jour : [température minimale, heures humides]. */
const heures = (jours) => ({
  time: jours.flatMap(() => Array(24).fill('')),
  temperature_2m: jours.flatMap(([min]) => [min, ...Array(23).fill(min + 8)]),
  relative_humidity_2m: jours.flatMap(([, h]) => [...Array(h).fill(95), ...Array(24 - h).fill(60)]),
  precipitation: jours.flatMap(() => Array(24).fill(0.5)),
  wind_speed_10m: jours.flatMap(() => Array(24).fill(9)),
});

describe('risque météo', () => {
  it('suit les critères de Smith', () => {
    expect(analyserMeteo(heures([[12, 11], [12, 14], [12, 0]])).niveau).toBe('eleve');
    expect(analyserMeteo(heures([[12, 11], [12, 3], [12, 11]])).niveau).toBe('moyen'); // pas de suite
    expect(analyserMeteo(heures([[9, 20], [9, 20], [9, 20]])).niveau).toBe('faible'); // trop froid
    expect(analyserMeteo(heures([[12, 10], [12, 10], [12, 10]])).niveau).toBe('faible'); // trop sec
    expect(analyserMeteo(heures([[12, 11]])).jours[0]).toMatchObject({ min: 12, max: 20, pluie: 12 });
  });

  it('arrondit la position avant l’envoi', () => {
    expect(adresseMeteo({ latitude: 33.57314, longitude: -7.58981 })).toContain('latitude=33.6&longitude=-7.6&');
  });
});

describe('carte météo', () => {
  beforeEach(() => { global.fetch = jest.fn(); });
  const afficher = (latitude) => render(
    <Provider store={creerStore()}><MeteoPlantes latitude={latitude} longitude={-7.6} /></Provider>);

  it('n’envoie rien avant l’accord', async () => {
    global.fetch.mockResolvedValue({ ok: true, json: async () => ({ hourly: heures([[12, 12], [12, 12], [12, 0]]) }) });
    await afficher(31);
    expect(global.fetch).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText(fr.meteoActiver));
    expect(await screen.findByText(fr.meteo_eleve)).toBeTruthy();
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('une panne n’annonce pas un risque faible', async () => {
    global.fetch.mockRejectedValue(new Error('réseau'));
    await afficher(32);
    await fireEvent.press(screen.getByText(fr.meteoActiver));
    expect(await screen.findByText(fr.meteoErreur)).toBeTruthy();
    expect(screen.queryByText(fr.risque_faible)).toBeNull();
  });
});
