import { uuid } from 'expo';

/** Identifiant unique créé par le téléphone : il évite les doublons en cas de renvoi. */
export const nouvelIdentifiant = () => uuid.v4();
