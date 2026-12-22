/* global describe, it, expect, jest, afterEach */
import * as Location from 'expo-location';

const { maPosition } = jest.requireActual('../services/position');

jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  requestForegroundPermissionsAsync: jest.fn(async () => ({ granted: true })),
  getForegroundPermissionsAsync: jest.fn(async () => ({ granted: true })),
  getCurrentPositionAsync: jest.fn(),
  getLastKnownPositionAsync: jest.fn(async () => null),
}));
const coords = { latitude: 33.5, longitude: -7.6 };

describe('position', () => {
  afterEach(() => jest.useRealTimers());

  it('donne la position mesurée', async () => {
    Location.getCurrentPositionAsync.mockResolvedValueOnce({ coords });
    await expect(maPosition()).resolves.toEqual(coords);
  });

  it('n’attend pas sans fin un GPS qui ne répond pas', async () => {
    jest.useFakeTimers();
    Location.getCurrentPositionAsync.mockReturnValue(new Promise(() => {}));
    const sansRien = expect(maPosition()).rejects.toEqual({ code: 'position_introuvable' });
    await jest.advanceTimersByTimeAsync(12000);
    await sansRien;
    Location.getLastKnownPositionAsync.mockResolvedValueOnce({ coords });
    const ancienne = expect(maPosition()).resolves.toEqual(coords);
    await jest.advanceTimersByTimeAsync(12000);
    await ancienne;
  });
});
