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

/** Carré central de la photo, réduit pour le modèle. Renvoie un JPEG en base64. */
export async function reduireEnCarre(uri, taille) {
  const { width, height } = await ImageManipulator.manipulate(uri).renderAsync();
  const cote = Math.min(width, height);
  const operation = ImageManipulator.manipulate(uri).crop({
    originX: Math.floor((width - cote) / 2), originY: Math.floor((height - cote) / 2),
    width: cote, height: cote,
  });
  // Réduire en deux fois : en une seule, le téléphone sauterait des pixels et créerait du bruit.
  if (cote > 2 * taille) operation.resize({ width: 2 * taille, height: 2 * taille });
  operation.resize({ width: taille, height: taille });
  const image = await operation.renderAsync();
  const { base64 } = await image.saveAsync({ compress: 1, format: SaveFormat.JPEG, base64: true });
  return base64;
}
