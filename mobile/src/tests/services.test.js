/* global describe, it, expect */
import infos from '../../../ml/modele/modele.json';
import { interpreter, versEntree } from '../services/calculModele';
import { normaliserServeur } from '../services/serveur';
import { couleurs } from '../theme';

const maladies = [
  { id: 6, nom: 'Mildiou de la tomate', culture: 'Tomate', code_classe: 'Tomato___Late_blight' },
  { id: 2, nom: 'Mildiou', culture: 'Pomme de terre', code_classe: 'Potato___Late_blight' },
];
/** Scores où une classe domine nettement, ou pas. */
const scores = (classe, force = 12) => infos.classes.map((c) => (c === classe ? force : 0));

describe('diagnostic sur le téléphone', () => {
  it('normalise les pixels comme le serveur', () => {
    const entree = versEntree(Uint8Array.from([255, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0]), 2);
    expect(entree).toHaveLength(12);
    expect(entree[0]).toBeCloseTo((1 - 0.485) / 0.229, 5); // rouge du premier pixel
    expect(entree[5]).toBeCloseTo((1 - 0.456) / 0.224, 5); // vert du deuxième
    expect(entree[10]).toBeCloseTo((1 - 0.406) / 0.225, 5); // bleu du troisième
  });

  it('donne les trois résultats possibles', () => {
    expect(interpreter(scores('Tomato___Late_blight'), infos, maladies)).toMatchObject({
      resultat: 'malade', maladie: { id: 6 }, culture: 'Tomate',
    });
    expect(interpreter(scores('Potato___healthy'), infos, maladies)).toMatchObject({
      resultat: 'saine', maladie: null, culture: 'Pomme de terre',
    });
    expect(interpreter(scores('Potato___healthy', 1), infos, maladies).resultat).toBe('incertain');
  });

  it('refuse les autres plantes et les maladies sans nom', () => {
    const avecAutre = { classes: ['Autre', 'Tomato___healthy'], seuil: 0.8 };
    expect(interpreter([9, 0], avecAutre, maladies).resultat).toBe('incertain');
    expect(interpreter(scores('Tomato___Leaf_Mold'), infos, [])).toBeNull();
  });
});

describe('adresse du serveur', () => {
  it('complète une adresse locale', () => {
    expect(normaliserServeur(' 192.168.1.20 ')).toBe('http://192.168.1.20:8000/api');
    expect(normaliserServeur('http://10.0.2.2:8000/api/')).toBe('http://10.0.2.2:8000/api');
  });
  it('impose HTTPS sur Internet', () => {
    expect(normaliserServeur('agrivision.example')).toBe('https://agrivision.example/api');
    expect(normaliserServeur('http://agrivision.example')).toBeNull();
    // Un nom public qui commence comme une adresse locale reste public.
    expect(normaliserServeur('http://10.exemple.com')).toBeNull();
    expect(normaliserServeur('n’importe quoi')).toBeNull();
  });
});

it('les textes restent lisibles sur le fond sombre', () => {
  const lumiere = (hexa) => [1, 3, 5].map((i) => parseInt(hexa.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
  const fond = lumiere(couleurs.fondHaut);
  for (const nom of ['texte', 'texteDoux', 'violetClair', 'cyan', 'saine', 'malade', 'doute']) {
    // 4,5 : contraste minimal recommandé (WCAG AA) pour un texte normal.
    expect((lumiere(couleurs[nom]) + 0.05) / (fond + 0.05)).toBeGreaterThan(4.5);
  }
});
