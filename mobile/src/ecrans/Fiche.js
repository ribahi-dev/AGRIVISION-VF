import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSelector } from 'react-redux';

import { lireErreur } from '../api/client';
import { lireFiche, modifierFiche } from '../api/routes';
import { Attente, Bouton, Champ, Ecran, Erreur, Message, Texte } from '../composants/base';
import { useLangue, useT } from '../i18n';
import { ecrireReglage, lireReglage } from '../stockage/baseLocale';
import { cleFiche } from '../store/historique';
import { couleurs, espace, rayon } from '../theme';

const PARTIES = ['symptomes', 'causes', 'traitements'];

export default function Fiche({ route }) {
  const t = useT();
  const langue = useLangue();
  const { id } = route.params;
  const administrateur = useSelector((e) => e.session.utilisateur.role === 'administrateur');
  const [fiche, setFiche] = useState(null);
  const [horsLigne, setHorsLigne] = useState(false);
  const [erreur, setErreur] = useState(null);
  const [textes, setTextes] = useState(null); // non nul pendant une modification
  const [charge, setCharge] = useState(false);

  const charger = useCallback(async () => {
    setErreur(null);
    const cle = cleFiche(id, langue);
    try {
      const recue = await lireFiche(id, langue);
      setFiche(recue);
      setHorsLigne(false);
      await ecrireReglage(cle, recue);
    } catch (e) {
      // Sans réseau, on affiche la dernière version enregistrée si elle existe.
      const enregistree = await lireReglage(cle);
      if (enregistree) {
        setFiche(enregistree);
        setHorsLigne(true);
      } else {
        setErreur(lireErreur(e));
      }
    }
  }, [id, langue]);
  useEffect(() => { charger(); }, [charger]);

  async function enregistrer() {
    setCharge(true);
    setErreur(null);
    try {
      const champs = Object.fromEntries(PARTIES.map((p) => [
        p, textes[p].split('\n').map((l) => l.trim()).filter(Boolean),
      ]));
      setFiche(await modifierFiche(id, langue, champs));
      setTextes(null);
    } catch (e) {
      setErreur(lireErreur(e));
    }
    setCharge(false);
  }

  if (!fiche) return erreur ? <Ecran><Erreur erreur={erreur} onReessayer={charger} /></Ecran> : <Attente />;
  return (
    <Ecran>
      <View>
        <Texte type="titre">{fiche.nom}</Texte>
        <Texte type="petit">{fiche.culture}</Texte>
      </View>
      {horsLigne && <Message>{t('horsLigne')}</Message>}
      {PARTIES.map((partie) => (textes ? (
        <Champ key={partie} libelle={t(partie)} aide={t('uneParLigne')} multiline
          value={textes[partie]} onChangeText={(x) => setTextes({ ...textes, [partie]: x })} />
      ) : (
        <View key={partie} style={styles.partie}>
          <Texte type="sousTitre">{t(partie)}</Texte>
          {fiche[partie].map((ligne) => (
            <View key={ligne} style={styles.ligne}>
              <View style={styles.puce} />
              <Texte style={styles.souple}>{ligne}</Texte>
            </View>
          ))}
        </View>
      )))}
      <Erreur erreur={erreur} />
      {administrateur && !horsLigne && (textes ? (
        <>
          <Bouton titre={t('enregistrer')} charge={charge} onPress={enregistrer} />
          <Bouton variante="ligne" titre={t('annuler')} onPress={() => setTextes(null)} />
        </>
      ) : (
        <Bouton variante="ligne" icone="create" titre={t('modifier')} onPress={() => setTextes(
          Object.fromEntries(PARTIES.map((p) => [p, fiche[p].join('\n')])))} />
      ))}
      <Texte type="petit">{t('avertissement')}</Texte>
    </Ecran>
  );
}

const styles = StyleSheet.create({
  partie: { gap: espace.s, padding: espace.m, backgroundColor: couleurs.carte, borderRadius: rayon.m },
  ligne: { flexDirection: 'row', gap: espace.s },
  puce: { width: 7, height: 7, borderRadius: 4, marginTop: 8, backgroundColor: couleurs.principal },
  souple: { flex: 1 },
});
