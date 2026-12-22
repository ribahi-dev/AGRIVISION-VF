// Préparation et conservation des photos.
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

const LARGEUR_MAX = 1024;

/** Réduit la photo avant l'envoi : moins de données mobiles et une réponse plus rapide. */
export async function compresser(uri, largeur) {
  const operation = ImageManipulator.manipulate(uri);
  if (!largeur || largeur > LARGEUR_MAX) operation.resize({ width: LARGEUR_MAX });
  const image = await operation.renderAsync();
  const resultat = await image.saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
  return resultat.uri;
}

/** Copie la photo dans les documents : le cache peut être vidé par Android à tout moment. */
export async function conserver(uri, id) {
  const dossier = new Directory(Paths.document, 'photos');
  if (!dossier.exists) dossier.create();
  const copie = new File(dossier, `${id}.jpg`);
  if (!copie.exists) await new File(uri).copy(copie);
  return copie.uri;
}

export function supprimerPhotos(uris) {
  for (const uri of uris) {
    const fichier = new File(uri);
    if (fichier.exists) fichier.delete();
  }
}

/** Ajoute la photo à un formulaire : React Native lit lui-même le fichier à partir de son uri. */
export async function joindre(formulaire, uri) {
  formulaire.append('image', { uri, name: 'photo.jpg', type: 'image/jpeg' });
}
