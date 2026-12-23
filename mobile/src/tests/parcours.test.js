/* global describe, it, expect, jest, beforeEach */
// L'application entière, comme on l'utilise : on touche les boutons et on lit l'écran.
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import App from '../App';
import ar from '../i18n/ar';
import fr from '../i18n/fr';
import { malade, session, simulerApi, utilisateur } from './outils';

jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: () => [true, null] }));
jest.mock('react-native-webview', () => ({ WebView: 'WebView' }));
jest.mock('expo-camera', () => ({
  CameraView: 'CameraView',
  useCameraPermissions: () => [{ granted: false, canAskAgain: true }, jest.fn()],
}));
jest.mock('expo', () => ({ ...jest.requireActual('expo'), reloadAppAsync: jest.fn() }));
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: false, assets: [{ uri: 'file:///f.jpg' }] })),
}));

const zone = { latitude: 33.5, longitude: -7.6, consentement_localisation: true };
const foyer = {
  id: 'f1', maladie: { id: 4, nom: 'Mildiou de la tomate' }, latitude: 33.5, longitude: -7.6,
  commentaire: 'Taches brunes', statut: 'en_attente', date: '2027-01-15T10:00:00Z',
  distance_m: 3800, est_le_mien: false,
};
const fiche = { nom: 'Mildiou de la tomate', culture: 'Tomate', symptomes: ['Taches sombres'],
  causes: ['Temps humide'], traitements: ['Retirer les plants atteints'] };
const statistiques = {
  utilisateurs: [{ role: 'agriculteur', total: 3 }, { role: 'administrateur', total: 1 }],
  diagnostics: [{ resultat: 'malade', total: 6 }, { resultat: 'saine', total: 4 }],
  maladies_par_mois: [{ mois: '2027-01-01', maladie: 'Mildiou de la tomate', total: 6 }],
  confiance_par_version: [{ mois: '2027-01-01', version: 'v1', total: 10, confiance: 0.9 }],
  foyers_par_statut: { en_attente: 2, confirme: 1 },
  foyers_par_semaine: [{ semaine: '2027-01-11', total: 3 }],
};

/** Un serveur complet, pour un compte donné. */
function serveur(compte) {
  let moi = { ...utilisateur, ...compte };
  return simulerApi({
    'POST /auth/login': () => [200, { ...session, utilisateur: moi }],
    'POST /auth/logout': () => [204, null],
    'PATCH /me': ({ data }) => { moi = { ...moi, ...JSON.parse(data) }; return [200, moi]; },
    'POST /scans': () => [201, { ...malade, fiche }],
    'GET /scans': () => [200, { results: [malade], next: null }],
    'GET /diseases': ({ params }) => [200, [{ id: 4, culture: 'Tomate',
      nom: params?.langue === 'ar' ? 'اللفحة المتأخرة' : 'Mildiou de la tomate' }]],
    'GET /diseases/4': () => [200, fiche],
    'PATCH /diseases/4': ({ data }) => [200, { ...fiche, ...JSON.parse(data) }],
    'GET /reports': () => [200, { source: 'redis', foyers: [foyer] }],
    'POST /reports': () => [201, { id: 'f2' }],
    'PATCH /reports/f1': ({ data }) => [200, { id: 'f1', ...JSON.parse(data) }],
    'GET /alerts': () => [200, [{ id: 'a1', lue: false, date: foyer.date, foyer }]],
    'PATCH /alerts/a1': () => [200, { id: 'a1', lue: true }],
    'GET /stats': () => [200, statistiques],
    'GET /users': () => [200, [{ id: 7, nom: 'Karim', email: 'karim@test.ma', role: 'agriculteur' }]],
    'PATCH /users/7': () => [200, {}],
  });
}

const attendre = (texte) => screen.findByText(texte);
const toucher = async (texte) => fireEvent.press(await screen.findByText(texte));
const onglet = async (nom) => fireEvent.press(await screen.findByRole('tab', { name: new RegExp(`^${nom}`) }));
const message = (contenu) => fireEvent(screen.getByTestId('carte'), 'message',
  { nativeEvent: { data: JSON.stringify(contenu) } });

async function ouvrirEtConnecter(textes = fr) {
  await render(<App />);
  // La présentation ne s'affiche qu'au premier lancement.
  await waitFor(() => expect(screen.queryByText(textes.continuer) ?? screen.queryByText(textes.seConnecter)).toBeTruthy());
  if (screen.queryByText(textes.continuer)) {
    await toucher(textes.continuer);
    await toucher(textes.continuer);
    await toucher(textes.commencer);
  }
  await fireEvent.changeText(await screen.findByLabelText(textes.email), 'amina@test.ma');
  await fireEvent.changeText(screen.getByLabelText(textes.motDePasse), 'Secret123!');
  await toucher(textes.seConnecter);
}
async function seDeconnecter(textes = fr) {
  await onglet(textes.profil);
  await toucher(textes.deconnexion);
  await attendre(textes.seConnecter);
}

describe('parcours complets', () => {
  beforeEach(() => jest.clearAllMocks());

  it('agriculteur : photo, résultat, fiche, signalement, alerte', async () => {
    const demandes = serveur(zone);
    await ouvrirEtConnecter();
    await attendre('Bonjour Amina');

    await onglet(fr.scan);
    await toucher(fr.galerie);
    await toucher(fr.analyser);
    await attendre(fr.malade);
    await toucher(fr.voirFiche);
    await attendre('Retirer les plants atteints');
    await fireEvent.press(screen.getAllByLabelText(fr.retour).at(-1));

    await toucher(fr.signalerFoyer);
    await toucher(fr.envoyerSignalement);
    await attendre(fr.signalementEnvoye);
    expect(demandes.some((d) => d.cle === 'POST /reports')).toBe(true);
    await toucher(fr.carte);
    await attendre('1 foyer(s) dans un rayon de 50 km');
  });

  it('technicien : confirme un foyer depuis la carte', async () => {
    const demandes = serveur({ role: 'technicien' });
    await render(<App />);
    await seDeconnecter();
    await screen.unmount();
    await ouvrirEtConnecter();
    await onglet(fr.carte);
    await attendre('1 foyer(s) dans un rayon de 50 km');
    await message({ type: 'foyer', id: 'f1' });
    await attendre('Taches brunes');
    await toucher(fr.confirmer);
    await attendre(fr.statut_confirme);
    expect(demandes.find((d) => d.cle === 'PATCH /reports/f1').donnees).toContain('confirme');
    await seDeconnecter();
  });

  it('administrateur : statistiques, comptes, puis arabe', async () => {
    const demandes = serveur({ role: 'administrateur' });
    await ouvrirEtConnecter();
    await onglet(fr.profil);
    await toucher(fr.statistiques);
    await attendre('60 %');
    await fireEvent.press(screen.getAllByLabelText(fr.retour).at(-1));
    await toucher(fr.comptes);
    await attendre('karim@test.ma');
    await toucher(fr.role_technicien);
    await waitFor(() => expect(demandes.some((d) => d.cle === 'PATCH /users/7')).toBe(true));
    await fireEvent.press(screen.getAllByLabelText(fr.retour).at(-1));
    await toucher('العربية');
    await attendre(ar.deconnexion);
    // Les noms des maladies suivent la langue, même pour un diagnostic déjà enregistré.
    await onglet(ar.accueil);
    await attendre('اللفحة المتأخرة');
  });
});
