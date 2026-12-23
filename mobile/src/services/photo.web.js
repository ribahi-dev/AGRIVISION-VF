// Aperçu dans le navigateur : la photo est gardée sous forme de texte (data:).
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

export async function compresser(uri, largeur) {
  const operation = ImageManipulator.manipulate(uri);
  if (!largeur || largeur > 1024) operation.resize({ width: 1024 });
  const image = await operation.renderAsync();
  const options = { compress: 0.8, format: SaveFormat.JPEG, base64: true };
  const { base64 } = await image.saveAsync(options);
  return base64.startsWith('data:') ? base64 : `data:image/jpeg;base64,${base64}`;
}

export const conserver = async (uri) => uri;
export const supprimerPhotos = () => {};
export async function joindre(formulaire, uri) {
  formulaire.append('image', await (await fetch(uri)).blob(), 'photo.jpg');
}
