// Connexion et inscription : deux écrans qui partagent le même formulaire.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';

import { Bouton, Champ, Ecran, Erreur, Message, Texte } from '../composants/base';
import ChoixLangue from '../composants/ChoixLangue';
import Logo from '../composants/Logo';
import ReglageServeur from '../composants/ReglageServeur';
import { Entree, Tactile, Verre } from '../composants/Verre';
import { useT } from '../i18n';
import { vibrer } from '../services/vibration';
import { connecter, inscrire } from '../store/session';
import { couleurs, espace } from '../theme';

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
    testID: nom,
    value: valeurs[nom],
    onChangeText: (texte) => setValeurs({ ...valeurs, [nom]: texte }),
    // Un message du serveur est affiché tel quel ; un message local est traduit.
    erreur: problemes[nom] && t(problemes[nom]),
  });

  async function envoyer() {
    const trouves = verifier(valeurs, inscription);
    setProblemes(trouves);
    setErreur(null);
    if (Object.keys(trouves).length) {
      vibrer.attention();
      return;
    }
    setCharge(true);
    const envoi = { ...valeurs, email: valeurs.email.trim() };
    const resultat = await dispatch((inscription ? inscrire : connecter)(envoi));
    setCharge(false);
    if (resultat.error) {
      vibrer.attention();
      setErreur(resultat.payload);
      const champs = resultat.payload.champs ?? {};
      setProblemes(Object.fromEntries(
        Object.entries(champs).map(([nom, messages]) => [nom, [messages].flat().join(' ')])));
    }
    // En cas de succès, la navigation affiche seule l'accueil.
  }

  return (
    <Ecran onglet={!inscription}>
      {!inscription && (
        <Entree style={styles.haut}><Logo /><ChoixLangue /></Entree>
      )}
      <Entree rang={1}>
        <Texte type="geant">{t(inscription ? 'inscription' : 'connexion')}</Texte>
        <Texte style={styles.aide}>{t(inscription ? 'inscriptionAide' : 'connexionAide')}</Texte>
      </Entree>
      {expiree && !inscription && <Message ton="doute">{t('sessionExpiree')}</Message>}
      <Entree rang={2}>
        <Verre style={styles.formulaire}>
          {inscription && (
            <Champ libelle={t('nom')} icone="person-outline" autoComplete="name" maxLength={100}
              {...champ('nom')} />
          )}
          <Champ libelle={t('email')} icone="mail-outline" keyboardType="email-address"
            autoCapitalize="none" autoCorrect={false} autoComplete="email" {...champ('email')} />
          <Champ libelle={t('motDePasse')} icone="lock-closed-outline" secret autoCapitalize="none"
            autoComplete={inscription ? 'new-password' : 'current-password'}
            aide={inscription && t('motDePasseAide')} onSubmitEditing={envoyer}
            {...champ('mot_de_passe')} />
          <Erreur erreur={erreur} />
          <Bouton titre={t(inscription ? 'creerCompte' : 'seConnecter')} charge={charge}
            onPress={envoyer} />
        </Verre>
      </Entree>
      <Entree rang={3}>
        <Tactile style={styles.autre} onPress={() => (inscription
          ? navigation.goBack() : navigation.navigate('Inscription'))}>
          <Texte type="petit">{t(inscription ? 'dejaCompte' : 'pasDeCompte')}</Texte>
          <Texte type="petit" poids={600} style={styles.lien}>
            {t(inscription ? 'seConnecter' : 'inscription')}
          </Texte>
          <Ionicons name="arrow-forward" size={16} color={couleurs.violetClair} />
        </Tactile>
      </Entree>
      <ReglageServeur />
    </Ecran>
  );
}

const styles = StyleSheet.create({
  haut: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginTop: espace.m, marginBottom: espace.m,
  },
  aide: { color: couleurs.texteDoux },
  formulaire: { gap: espace.m, padding: espace.l - 4 },
  autre: {
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, minHeight: 48,
  },
  lien: { color: couleurs.violetClair },
});

export const Connexion = (props) => <Formulaire {...props} />;
export const Inscription = (props) => <Formulaire inscription {...props} />;
