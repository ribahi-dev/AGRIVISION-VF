const expo = require('eslint-config-expo/flat');

module.exports = [
  ...expo,
  { ignores: ['dist/*', 'node_modules/*'] },
  {
    // Charger des données au montage d'un écran, puis les ranger dans l'état, est voulu ici.
    rules: {
      'react-hooks/set-state-in-effect': 'off',
      // N'existe plus sur Android, mais encore dans le navigateur : l'erreur serait invisible.
      'no-restricted-properties': ['error', { object: 'StyleSheet', property: 'absoluteFillObject' }],
    },
  },
  {
    // Les tests utilisent aussi les fonctions ajoutées par la fausse base locale.
    files: ['src/tests/*.js'],
    rules: { 'import/namespace': 'off' },
  },
];
