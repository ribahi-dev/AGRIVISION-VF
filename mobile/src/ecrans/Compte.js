// Connexion et inscription : deux écrans qui partagent le même formulaire.
import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import { Bouton, Champ, Ecran, Erreur, Message, Texte } from '../composants/base';
import { useT } from '../i18n';
import { connecter, inscrire } from '../store/session';

/** Vérifie la saisie avant tout envoi. Renvoie { champ: cleDuMessage }. */
export function verifier({ nom, email, mot_de_passe: motDePasse }, inscription) {
  const problemes = {};
  if (inscription && !nom.trim()) problemes.nom = 'champObligatoire';
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) problemes.email = 'emailInvalide';
  if (!motDePasse) problemes.mot_de_passe = 'champObligatoire';
  else if (inscription && motDePasse.length < 8) problemes.mot_de_passe = 'motDePasseCourt';
  return problemes;
}

function Formulaire({ inscription, navigation }) {
  const t = useT();
  const dispatch = useDispatch();
  const expiree = useSelector((e) => e.session.expiree);
  const [valeurs, setValeurs] = useState({ nom: '', email: '', mot_de_passe: '' });
  const [problemes, setProblemes] = useState({});
  const [erreur, setErreur] = useState(null);
  const [charge, setCharge] = useState(false);

  const champ = (nom) => ({
    value: valeurs[nom],
    onChangeText: (texte) => setValeurs({ ...valeurs, [nom]: texte }),
    // Un message du serveur est affiché tel quel ; un message local est traduit.
    erreur: problemes[nom] && t(problemes[nom]),
  });

  async function envoyer() {
    const trouves = verifier(valeurs, inscription);
    setProblemes(trouves);
    setErreur(null);
    if (Object.keys(trouves).length) return;
    setCharge(true);
    const envoi = { ...valeurs, email: valeurs.email.trim() };
    const resultat = await dispatch((inscription ? inscrire : connecter)(envoi));
    setCharge(false);
    if (resultat.error) {
      setErreur(resultat.payload);
      const champs = resultat.payload.champs ?? {};
      setProblemes(Object.fromEntries(
        Object.entries(champs).map(([nom, messages]) => [nom, [messages].flat().join(' ')])));
    }
    // En cas de succès, la navigation affiche seule l'accueil.
  }

  return (
    <Ecran>
      <Texte type="titre">AgriVision Maroc</Texte>
      {expiree && !inscription && <Message ton="doute">{t('sessionExpiree')}</Message>}
      {inscription && (
        <Champ libelle={t('nom')} autoComplete="name" maxLength={100} {...champ('nom')} />
      )}
      <Champ libelle={t('email')} keyboardType="email-address" autoCapitalize="none"
        autoCorrect={false} autoComplete="email" {...champ('email')} />
      <Champ libelle={t('motDePasse')} secureTextEntry autoCapitalize="none"
        autoComplete={inscription ? 'new-password' : 'current-password'}
        aide={inscription && t('motDePasseAide')} onSubmitEditing={envoyer}
        {...champ('mot_de_passe')} />
      <Erreur erreur={erreur} />
      <Bouton titre={t(inscription ? 'creerCompte' : 'seConnecter')} charge={charge} onPress={envoyer} />
      <Texte>{t(inscription ? 'dejaCompte' : 'pasDeCompte')}</Texte>
      <Bouton variante="ligne" titre={t(inscription ? 'seConnecter' : 'inscription')}
        onPress={() => navigation.navigate(inscription ? 'Connexion' : 'Inscription')} />
    </Ecran>
  );
}

export const Connexion = (props) => <Formulaire {...props} />;
export const Inscription = (props) => <Formulaire inscription {...props} />;
