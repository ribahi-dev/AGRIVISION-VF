/* global describe, it, expect, jest, beforeEach */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Provider } from 'react-redux';

import { Inscription, verifier } from '../ecrans/Compte';
import { filtrer } from '../ecrans/Historique';
import Resultat from '../ecrans/Resultat';
import { classer, moyennes } from '../ecrans/Statistiques';
import { formaterDistance, traduire } from '../i18n';
import ar from '../i18n/ar';
import fr from '../i18n/fr';
import * as local from '../stockage/baseLocale';
import { creerStore } from '../store';
import { chargerHistorique } from '../store/historique';
import { connecter } from '../store/session';
import { malade, session, simulerApi } from './outils';

const navigation = { navigate: jest.fn() };
const afficher = (store, ecran) => render(<Provider store={store}>{ecran}</Provider>);

async function afficherResultat(diagnostic) {
  const store = creerStore();
  simulerApi({ 'POST /auth/login': () => [200, session] });
  await store.dispatch(connecter({ email: 'a', mot_de_passe: 'b' }));
  await local.ecrireDiagnostic(1, diagnostic);
  await store.dispatch(chargerHistorique());
  await afficher(store, <Resultat navigation={navigation} route={{ params: { id: 'x' } }} />);
}

beforeEach(() => { local.toutEffacer(); navigation.navigate.mockClear(); });

describe('écran Résultat', () => {
  it('annonce clairement un avis donné sans réseau', async () => {
    await afficherResultat({ ...malade, resultat: 'en_attente', maladie: null, avis: malade });
    expect(screen.getByText(fr.avisProvisoire)).toBeTruthy();
    expect(screen.getByText('Mildiou de la tomate')).toBeTruthy();
  });

  it('plante malade : fiche et signalement proposés', async () => {
    await afficherResultat(malade);
    expect(screen.getByText('Mildiou de la tomate')).toBeTruthy();
    expect(screen.getByLabelText('Confiance : 93 %')).toBeTruthy();
    await fireEvent.press(screen.getByText(fr.signalerFoyer));
    expect(navigation.navigate).toHaveBeenCalledWith('Signalement', { id: 'x' });
  });

  it('plante saine : pas de signalement', async () => {
    await afficherResultat({ ...malade, resultat: 'saine', maladie: null });
    expect(screen.getByText(fr.saine)).toBeTruthy();
    expect(screen.queryByText(fr.signalerFoyer)).toBeNull();
  });

  it('résultat incertain : conseils pour reprendre la photo', async () => {
    await afficherResultat({ ...malade, resultat: 'incertain', maladie: null, culture: null });
    expect(screen.getByText(fr.incertainAide)).toBeTruthy();
    expect(screen.queryByText(fr.signalerFoyer)).toBeNull();
  });

  const complet = {
    est_une_plante: true, plante: 'Rosier', nom_scientifique: 'Rosa', etat: 'maladie',
    probleme: 'Taches noires', certitude: 'moyenne', gravite: 'faible', resume: 'Un champignon.',
    symptomes: ['Points noirs'], causes: [], traitements: ['Couper'], prevention: [], autres_possibilites: [],
  };
  const inconnue = {
    ...malade, resultat: 'incertain', maladie: null, culture: null, complet_disponible: true,
  };

  it('diagnostic complet : rien ne part avant l’accord', async () => {
    await afficherResultat(inconnue);
    const demandes = simulerApi({ 'POST /scans/x/complet': () => [201, complet] });
    expect(await screen.findByText(fr.completAccord)).toBeTruthy();
    expect(demandes).toHaveLength(0);
    await fireEvent.press(screen.getByText(fr.completDemander));
    expect(await screen.findByText('Taches noires')).toBeTruthy();
    expect(demandes).toHaveLength(1);
    expect(JSON.parse(demandes[0].donnees)).toEqual({ accord: true });
    expect(screen.getByText('Points noirs')).toBeTruthy();
    expect(screen.queryByText(fr.causes)).toBeNull(); // liste vide : pas de carte
  });

  it('diagnostic complet : une panne est expliquée et on peut réessayer', async () => {
    await afficherResultat({ ...malade, complet_disponible: true });
    simulerApi({ 'POST /scans/x/complet': () => [502, { erreur: 'complet_echec' }] });
    await fireEvent.press(await screen.findByText(fr.completDemander));
    expect(await screen.findByText(fr.erreur_complet_echec)).toBeTruthy();
    expect(screen.getByText(fr.completLancer)).toBeTruthy();
  });

  it('un résultat incertain propose des maladies à comparer', async () => {
    await afficherResultat({
      ...malade, resultat: 'incertain', maladie: null, culture: null,
      possibles: [{ id: 7, nom: 'Alternariose' }],
    });
    await fireEvent.press(await screen.findByLabelText('Alternariose'));
    expect(navigation.navigate).toHaveBeenCalledWith('Fiche', { id: 7 });
  });

  it('annonce clairement un résultat simulé', async () => {
    await afficherResultat({ ...malade, simulation: true });
    expect(screen.getByText(fr.simulation)).toBeTruthy();
  });
});

describe('inscription', () => {
  it('vérifie la saisie avant l’envoi', async () => {
    const demandes = simulerApi({});
    await afficher(creerStore(), <Inscription navigation={navigation} />);
    await fireEvent.press(screen.getByText(fr.creerCompte));
    expect(screen.getByText(fr.emailInvalide)).toBeTruthy();
    expect(demandes).toHaveLength(0);
  });

  it('accepte une saisie correcte', () => {
    expect(verifier({ nom: 'A', email: ' a@b.ma ', mot_de_passe: '12345678' }, true)).toEqual({});
    expect(verifier({ nom: ' ', email: 'a@b', mot_de_passe: '123' }, true)).toEqual({
      nom: 'champObligatoire', email: 'emailInvalide', mot_de_passe: 'motDePasseCourt',
    });
  });
});

describe('fonctions de calcul', () => {
  it('filtre l’historique sans tenir compte des accents', () => {
    const liste = [malade, { id: 'y', resultat: 'saine', culture: 'Poivron' }];
    expect(filtrer(liste, null, 'MILDIÔU')).toEqual([malade]);
    expect(filtrer(liste, 'saine', '')).toHaveLength(1);
  });

  it('résume les statistiques', () => {
    expect(classer([
      { maladie: 'A', total: 2 }, { maladie: 'B', total: 3 }, { maladie: 'A', total: 4 },
    ])).toEqual([{ nom: 'A', valeur: 6 }, { nom: 'B', valeur: 3 }]);
    expect(moyennes([
      { version: 'v', total: 3, confiance: 0.9 }, { version: 'v', total: 1, confiance: 0.5 },
    ])[0].texte).toBe('80 %');
  });

  it('traduit tous les textes en arabe', () => {
    expect(Object.keys(ar).sort()).toEqual(Object.keys(fr).sort());
    const variables = (texte) => (texte.match(/\{\w+\}/g) ?? []).sort();
    for (const cle of Object.keys(fr)) expect(variables(ar[cle])).toEqual(variables(fr[cle]));
    expect(traduire('fr', 'bonjour', { nom: 'Ali' })).toBe('Bonjour Ali');
  });

  it('écrit les distances simplement', () => {
    expect(formaterDistance(314, 'fr')).toBe('310 m');
    expect(formaterDistance(4450, 'fr')).toMatch(/^4,[45] km$/);
  });
});
