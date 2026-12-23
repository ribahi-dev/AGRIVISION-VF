/* global describe, it, expect */
import { definirJetons, ecouterSession, http, lireErreur, lireJetons } from '../api/client';
import { simulerApi } from './outils';

describe('client API', () => {
  it('renouvelle le jeton une seule fois pour plusieurs demandes', async () => {
    definirJetons({ access: 'vieux', refresh: 'r' });
    const demandes = simulerApi({
      'GET /alerts': (c) => (c.headers.Authorization === 'Bearer neuf' ? [200, []] : [401, {}]),
      'POST /auth/refresh': () => [200, { access: 'neuf' }],
    });
    const reponses = await Promise.all([http.get('/alerts'), http.get('/alerts')]);
    expect(reponses.map((r) => r.status)).toEqual([200, 200]);
    expect(demandes.filter((d) => d.cle === 'POST /auth/refresh')).toHaveLength(1);
    expect(lireJetons().access).toBe('neuf');
  });

  it('ferme la session si le serveur la refuse, pas si le réseau est coupé', async () => {
    let expirations = 0;
    ecouterSession({ changement: () => {}, expiration: () => { expirations += 1; } });
    definirJetons({ access: 'vieux', refresh: 'r' });
    simulerApi({ 'GET /alerts': () => [401, {}] }); // le renouvellement échoue : réseau coupé
    await expect(http.get('/alerts')).rejects.toBeDefined();
    expect(expirations).toBe(0);
    simulerApi({
      'GET /alerts': () => [401, {}],
      'POST /auth/refresh': () => [401, { erreur: 'jeton_invalide' }],
    });
    await expect(http.get('/alerts')).rejects.toBeDefined();
    expect(expirations).toBe(1);
  });

  it('donne un code simple pour chaque erreur', () => {
    expect(lireErreur({ response: { status: 429, data: { erreur: 'trop_de_tentatives' } } }).code)
      .toBe('trop_de_tentatives');
    expect(lireErreur({ response: { status: 502, data: '<html>' } }).code).toBe('indisponible');
    expect(lireErreur({ isAxiosError: true }).code).toBe('reseau');
    expect(lireErreur(new Error('x')).code).toBe('inconnue');
  });
});
