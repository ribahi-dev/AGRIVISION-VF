/* global describe, it, expect, beforeEach */
import { diagnostiquerSurTelephone } from '../services/diagnosticLocal';
import * as local from '../stockage/baseLocale';
import { creerStore } from '../store';
import { chargerAlertes, deciderFoyer, chargerFoyers, lireAlerte, nombreNonLues } from '../store/foyers';
import { chargerHistorique, diagnostiquer, preparerHorsLigne, signaler, synchroniser } from '../store/historique';
import { connecter, deconnecter, restaurerSession, supprimerCompte } from '../store/session';
import { malade, session, simulerApi, utilisateur } from './outils';

const scan = { ...malade, fiche: { nom: 'Mildiou' } };
let store;

async function seConnecter() {
  simulerApi({ 'POST /auth/login': () => [200, session] });
  await store.dispatch(connecter({ email: 'a', mot_de_passe: 'b' }));
}

beforeEach(async () => {
  local.toutEffacer();
  store = creerStore();
  await seConnecter();
});

describe('session', () => {
  it('garde la session après un redémarrage', async () => {
    const autre = creerStore();
    await autre.dispatch(restaurerSession());
    expect(autre.getState().session.utilisateur).toEqual(utilisateur);
  });

  it('signale un mauvais mot de passe', async () => {
    simulerApi({ 'POST /auth/login': () => [401, { erreur: 'identifiants_invalides' }] });
    const r = await store.dispatch(connecter({ email: 'a', mot_de_passe: 'x' }));
    expect(r.payload.code).toBe('identifiants_invalides');
  });

  it('ferme la session même sans réseau', async () => {
    simulerApi({});
    await store.dispatch(deconnecter());
    expect(store.getState().session.utilisateur).toBeNull();
    const autre = creerStore();
    await autre.dispatch(restaurerSession());
    expect(autre.getState().session.utilisateur).toBeNull();
  });

  it('efface les données du téléphone avec le compte', async () => {
    await local.ecrireDiagnostic(1, malade);
    await local.ecrireDiagnostic(2, { ...malade, id: 'autre' });
    simulerApi({ 'DELETE /me': () => [204, null] });
    await store.dispatch(supprimerCompte('b'));
    expect(await local.lireDiagnostics(1)).toHaveLength(0);
    expect(await local.lireDiagnostics(2)).toHaveLength(1);
  });
});

describe('historique', () => {
  it('enregistre un diagnostic reçu et sa fiche', async () => {
    simulerApi({ 'POST /scans': () => [201, scan] });
    const { payload } = await store.dispatch(diagnostiquer('file:///a.jpg'));
    expect(payload.resultat).toBe('malade');
    expect(payload.fiche).toBeUndefined();
    expect(await local.lireReglage('fiche:4:fr')).toEqual({ nom: 'Mildiou' });
  });

  it('met la photo en attente sans réseau, puis l’envoie avec le même identifiant', async () => {
    simulerApi({});
    const { payload } = await store.dispatch(diagnostiquer('file:///a.jpg'));
    expect(payload.resultat).toBe('en_attente');
    const envoye = { ...scan, id: payload.id };
    const demandes = simulerApi({
      'POST /scans': () => [201, envoye],
      'GET /scans': () => [200, { results: [envoye], next: null }],
    });
    await store.dispatch(synchroniser());
    expect(demandes.filter((d) => d.cle === 'POST /scans')).toHaveLength(1);
    const { liste } = store.getState().historique;
    expect(liste).toHaveLength(1);
    expect(liste[0]).toMatchObject({ resultat: 'malade', image: payload.image });
  });

  it('donne un avis provisoire sans réseau, remplacé ensuite par celui du serveur', async () => {
    const avis = { resultat: 'malade', confiance: 0.9, maladie: { id: 4 }, culture: 'Tomate' };
    diagnostiquerSurTelephone.mockResolvedValueOnce(avis);
    simulerApi({});
    const { payload } = await store.dispatch(diagnostiquer('file:///a.jpg'));
    expect(payload).toMatchObject({ resultat: 'en_attente', avis });
    const envoye = { ...scan, id: payload.id, resultat: 'incertain' };
    simulerApi({
      'POST /scans': () => [201, envoye],
      'GET /scans': () => [200, { results: [envoye], next: null }],
    });
    await store.dispatch(synchroniser());
    const [final] = store.getState().historique.liste;
    expect(final.resultat).toBe('incertain');
    expect(final.avis).toBeUndefined();
  });

  it('copie les maladies et les fiches une seule fois par jour', async () => {
    const demandes = simulerApi({
      'GET /diseases': () => [200, [{ id: 4, nom: 'Mildiou' }]],
      'GET /diseases/4': () => [200, { nom: 'Mildiou' }],
    });
    await store.dispatch(preparerHorsLigne());
    await store.dispatch(preparerHorsLigne());
    expect(demandes).toHaveLength(2);
    expect(await local.lireReglage('fiche:4:fr')).toEqual({ nom: 'Mildiou' });
    expect((await local.lireReglage('catalogue:fr')).maladies).toHaveLength(1);
  });

  it('recopie les fiches quand un nouveau modèle connaît d’autres maladies', async () => {
    await local.ecrireReglage('catalogue:fr', { date: Date.now(), modele: 'ancien', maladies: [] });
    simulerApi({
      'GET /diseases': () => [200, [{ id: 9, nom: 'Œil de paon' }]],
      'GET /diseases/9': () => [200, { nom: 'Œil de paon' }],
    });
    await store.dispatch(preparerHorsLigne());
    expect((await local.lireReglage('catalogue:fr')).maladies).toHaveLength(1);
  });

  it('n’essaie pas sans fin une photo refusée', async () => {
    simulerApi({ 'POST /scans': () => [400, { erreur: 'validation' }] });
    const { payload } = await store.dispatch(diagnostiquer('file:///a.jpg'));
    expect(payload.resultat).toBe('refuse');
    const demandes = simulerApi({ 'GET /scans': () => [200, { results: [], next: null }] });
    await store.dispatch(synchroniser());
    expect(demandes.map((d) => d.cle)).toEqual(['GET /scans']);
  });

  it('récupère toutes les pages sur un nouveau téléphone', async () => {
    simulerApi({
      'GET /scans': ({ params: { page } }) => [200, {
        results: [{ ...malade, id: `p${page}` }], next: page < 3 ? 'suite' : null,
      }],
    });
    await store.dispatch(synchroniser());
    expect(store.getState().historique.liste).toHaveLength(3);
  });

  it('reste lisible hors ligne', async () => {
    await local.ecrireDiagnostic(1, malade);
    simulerApi({});
    await store.dispatch(chargerHistorique());
    await store.dispatch(synchroniser());
    expect(store.getState().historique).toMatchObject({ liste: [malade], erreur: { code: 'reseau' } });
  });

  it('garde un signalement hors ligne et l’envoie plus tard', async () => {
    simulerApi({});
    const signalement = { diagnostic_id: 'x', latitude: 33, longitude: -7, commentaire: '' };
    const r = await store.dispatch(signaler(signalement));
    expect(r.payload.enAttente).toBe(true);
    const demandes = simulerApi({
      'POST /reports': () => [201, {}],
      'GET /scans': () => [200, { results: [], next: null }],
    });
    await store.dispatch(synchroniser());
    await store.dispatch(synchroniser());
    expect(demandes.filter((d) => d.cle === 'POST /reports')).toHaveLength(1);
  });
});

describe('foyers', () => {
  const foyers = [{ id: 'f1', statut: 'en_attente' }, { id: 'f2', statut: 'en_attente' }];

  it('applique la décision du technicien à la carte', async () => {
    simulerApi({
      'GET /reports': () => [200, { foyers }],
      'PATCH /reports/f1': () => [200, { id: 'f1', statut: 'confirme' }],
      'PATCH /reports/f2': () => [200, { id: 'f2', statut: 'rejete' }],
    });
    await store.dispatch(chargerFoyers({}));
    await store.dispatch(deciderFoyer({ id: 'f1', statut: 'confirme' }));
    await store.dispatch(deciderFoyer({ id: 'f2', statut: 'rejete' }));
    expect(store.getState().foyers.foyers).toEqual([{ id: 'f1', statut: 'confirme' }]);
  });

  it('compte les alertes non lues', async () => {
    simulerApi({
      'GET /alerts': () => [200, [{ id: '1', lue: false }, { id: '2', lue: true }]],
      'PATCH /alerts/1': () => [200, { id: '1', lue: true }],
    });
    await store.dispatch(chargerAlertes());
    expect(nombreNonLues(store.getState())).toBe(1);
    await store.dispatch(lireAlerte('1'));
    expect(nombreNonLues(store.getState())).toBe(0);
  });
});
