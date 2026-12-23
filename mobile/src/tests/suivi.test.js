/* global describe, it, expect, jest, beforeEach */
// Ce qui se passe après le diagnostic, et la lecture de la carte.
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Share } from 'react-native';
import { Provider } from 'react-redux';

import CarteFoyers from '../ecrans/CarteFoyers';
import Resultat from '../ecrans/Resultat';
import { traduire } from '../i18n';
import fr from '../i18n/fr';
import { evaluerRisque } from '../services/risque';
import * as local from '../stockage/baseLocale';
import { creerStore } from '../store';
import { chargerHistorique } from '../store/historique';
import { connecter } from '../store/session';
import { changerSuivi, chargerSuivis, cleSuivis } from '../store/suivis';
import { malade, session, simulerApi } from './outils';

jest.mock('react-native-webview', () => ({ WebView: 'WebView' }));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'), useIsFocused: () => true,
}));

const navigation = { navigate: jest.fn() };
const fiche = {
  nom: 'Mildiou de la tomate', culture: 'Tomate', symptomes: ['Taches sombres', 'Feutrage blanc'],
  causes: ['Humidité'], traitements: ['Retirer les feuilles', 'Aérer les plants'],
};
const foyer = (id, distance_m, statut, maladie = { id: 4, nom: 'Mildiou de la tomate' }) => ({
  id, distance_m, statut, maladie, latitude: 33.5, longitude: -7.6, commentaire: '',
  date: '2027-01-15T10:00:00Z', est_le_mien: false,
});

async function ouvrir(routes) {
  const store = creerStore();
  simulerApi({ 'POST /auth/login': () => [200, session], 'GET /diseases/4': () => [200, fiche],
    'GET /diseases': () => [200, []], ...routes });
  await store.dispatch(connecter({ email: 'a', mot_de_passe: 'b' }));
  return store;
}
async function afficherResultat(diagnostic = malade, routes) {
  const store = await ouvrir(routes);
  await local.ecrireDiagnostic(1, diagnostic);
  await store.dispatch(chargerHistorique());
  await render(<Provider store={store}><Resultat navigation={navigation} route={{ params: { id: 'x' } }} /></Provider>);
  return store;
}

beforeEach(() => { local.toutEffacer(); navigation.navigate.mockClear(); });

describe('plan d’action', () => {
  it('une étape cochée démarre le suivi et reste enregistrée', async () => {
    const store = await afficherResultat();
    await fireEvent.press(await screen.findByLabelText('Retirer les feuilles'));
    expect(await screen.findByText('1/2')).toBeTruthy();
    expect(screen.getByLabelText('Retirer les feuilles').props.accessibilityState.checked).toBe(true);
    await waitFor(async () => expect((await local.lireReglage(cleSuivis(1))).x.faites).toHaveLength(1));
    const { controle } = store.getState().suivis.plantes.x;
    expect(Math.round((Date.parse(controle) - Date.now()) / 86400000)).toBe(7);
    await fireEvent.press(screen.getByText(fr.marquerGuerie));
    expect(await screen.findByText(fr.planGuerie)).toBeTruthy();
  });

  it('à la date de contrôle, propose une nouvelle photo', async () => {
    await local.ecrireReglage(cleSuivis(1), {
      x: { faites: [], total: 2, guerie: false, controle: '2020-01-01T00:00:00Z' },
    });
    const store = await afficherResultat();
    await store.dispatch(chargerSuivis());
    await fireEvent.press(await screen.findByText(fr.controler));
    expect(navigation.navigate).toHaveBeenCalledWith('Onglets', { screen: 'Scan' });
    // La plante ne va pas mieux : le contrôle est repoussé d'une semaine.
    await fireEvent.press(screen.getByText(fr.pasMieux));
    await waitFor(() => expect(screen.queryByText(fr.controleMaintenant)).toBeNull());
    expect(Date.parse(store.getState().suivis.plantes.x.controle)).toBeGreaterThan(Date.now());
  });

  it('un nouveau suivi n’efface pas les anciens', async () => {
    const ancien = { faites: ['a'], total: 1, guerie: false, controle: '2027-01-01T00:00:00Z' };
    await local.ecrireReglage(cleSuivis(1), { ancien });
    const store = await ouvrir();
    await store.dispatch(changerSuivi({ id: 'x', champs: { faites: ['b'], total: 3 } }));
    expect(Object.keys(await local.lireReglage(cleSuivis(1)))).toEqual(['ancien', 'x']);
  });

  it('partage les conseils', async () => {
    const partage = jest.spyOn(Share, 'share').mockResolvedValue({});
    await afficherResultat();
    await fireEvent.press(await screen.findByText(fr.partager));
    expect(partage.mock.calls[0][0].message).toContain('• Retirer les feuilles');
  });

  const complet = {
    est_une_plante: true, plante: 'Rosier', nom_scientifique: '', etat: 'maladie', probleme: 'Rouille',
    certitude: 'elevee', gravite: 'faible', resume: 'Un champignon.', symptomes: [], causes: ['Pluie'],
    traitements: ['Couper'], prevention: [], autres_possibilites: [], maladie: null,
  };
  const incertain = { ...malade, resultat: 'incertain', maladie: null, complet_disponible: true };

  it('le diagnostic complet a aussi son plan, et ses détails s’ouvrent', async () => {
    await local.ecrireReglage('complet:x:fr', complet);
    await afficherResultat(incertain);
    expect(await screen.findByLabelText('Couper')).toBeTruthy();
    expect(screen.queryByText('Pluie')).toBeNull();
    expect(screen.queryByText(fr.signalerFoyer)).toBeNull(); // la rouille n'a pas de fiche
    await fireEvent.press(screen.getByText(fr.causes));
    expect(await screen.findByText('Pluie')).toBeTruthy();
  });

  it('un foyer reconnu seulement par l’IA en ligne peut être signalé', async () => {
    await local.ecrireReglage('complet:x:fr', { ...complet, maladie: malade.maladie });
    await afficherResultat(incertain);
    await fireEvent.press(await screen.findByText(fr.signalerFoyer));
    expect(navigation.navigate).toHaveBeenCalledWith('Signalement', { id: 'x' });
  });
});

describe('risque de la zone', () => {
  it('dépend de la distance et de la confirmation', () => {
    expect(evaluerRisque([]).niveau).toBe('faible');
    expect(evaluerRisque([foyer('a', 40000, 'en_attente')]).niveau).toBe('faible');
    expect(evaluerRisque([foyer('a', 40000, 'confirme')]).niveau).toBe('moyen');
    expect(evaluerRisque([foyer('a', 5000, 'en_attente')]).niveau).toBe('moyen');
    expect(evaluerRisque([foyer('a', 5000, 'confirme')]).niveau).toBe('eleve');
  });

  const mosaique = { id: 9, nom: 'Mosaïque' };
  const foyers = [foyer('a', 12000, 'en_attente'), foyer('b', 3800, 'confirme', mosaique),
    foyer('c', 20000, 'en_attente')];

  it('la carte résume la zone et mène au foyer le plus proche', async () => {
    const store = await ouvrir({
      'GET /reports': () => [200, { foyers }],
      'GET /diseases/9': () => [200, { ...fiche, nom: 'Mosaïque' }],
    });
    await render(<Provider store={store}><CarteFoyers navigation={navigation} route={{}} /></Provider>);
    expect(await screen.findByText(fr.risque_eleve)).toBeTruthy();
    expect(screen.getByText(traduire('fr', 'maladieDominante', { maladie: 'Mildiou de la tomate', total: 2 }))).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(`${fr.plusProche} : 3,8 km`));
    expect(await screen.findByText('• Taches sombres')).toBeTruthy();
    await fireEvent.press(screen.getByText(fr.voirFiche));
    expect(navigation.navigate).toHaveBeenCalledWith('Fiche', { id: 9 });
  });

  it('sans réseau, n’annonce jamais un risque faible', async () => {
    const store = await ouvrir();
    await render(<Provider store={store}><CarteFoyers navigation={navigation} route={{}} /></Provider>);
    expect(await screen.findByText(fr.erreur_reseau)).toBeTruthy();
    expect(screen.queryByText(fr.risque_faible)).toBeNull();
  });
});
