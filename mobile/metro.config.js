// Metro prépare le code et les fichiers de l'application.
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);
// Le modèle d'IA vit dans ml/modele : le téléphone et le serveur utilisent le même fichier.
config.watchFolders = [...(config.watchFolders ?? []), path.resolve(__dirname, '../ml/modele')];
// Ce dossier n'a pas de node_modules : on indique celui de l'application.
config.resolver.nodeModulesPaths = [path.resolve(__dirname, 'node_modules')];
config.resolver.assetExts.push('onnx');

module.exports = config;
