import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSelector } from 'react-redux';

import { lireErreur } from '../api/client';
import { lireFiche, modifierFiche } from '../api/routes';
import { Bouton, Champ, Ecran, Erreur, Message, Squelette, Texte } from '../composants/base';
import Ecouter from '../composants/Ecouter';
import { Entree, Verre } from '../composants/Verre';
import { useLangue, useT } from '../i18n';
import { useNoms } from '../services/useNoms';
import { ecrireReglage, lireReglage } from '../stockage/baseLocale';
import { cleFiche } from '../store/historique';
import { couleurs, espace, voile } from '../theme';

const PARTIES = ['symptomes', 'causes', 'traitements'];
const STYLES = {
  symptomes: ['eye', couleurs.malade], causes: ['bug', couleurs.doute], traitements: ['medkit', couleurs.saine],
};

export default function Fiche({ route }) {
  const t = useT();
  const langue = useLangue();
  const { nomCulture } = useNoms();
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

  if (!fiche) {
    return <Ecran>{erreur ? <Erreur erreur={erreur} onReessayer={charger} /> : <Squelette />}</Ecran>;
  }
  return (
    <Ecran>
      <View>
        <Texte type="petit" poids={600} style={styles.culture}>{nomCulture(fiche.culture)}</Texte>
        <Texte type="titre">{fiche.nom}</Texte>
      </View>
      {horsLigne && <Message>{t('horsLigne')}</Message>}
      {PARTIES.map((partie, rang) => (textes ? (
        <Champ key={partie} libelle={t(partie)} aide={t('uneParLigne')} multiline
          value={textes[partie]} onChangeText={(x) => setTextes({ ...textes, [partie]: x })} />
      ) : (
        <Entree key={partie} rang={rang + 1}>
          <Verre style={styles.partie}>
            <View style={styles.titre}>
              <View style={[styles.icone, { backgroundColor: voile(STYLES[partie][1], 0.16) }]}>
                <Ionicons name={STYLES[partie][0]} size={19} color={STYLES[partie][1]} />
              </View>
              <Texte type="sousTitre">{t(partie)}</Texte>
            </View>
            {fiche[partie].map((ligne) => (
              <View key={ligne} style={styles.ligne}>
                <View style={[styles.puce, { backgroundColor: STYLES[partie][1] }]} />
                <Texte style={styles.souple}>{ligne}</Texte>
              </View>
            ))}
          </Verre>
        </Entree>
      )))}
      {!textes && (
        <Ecouter phrases={[fiche.nom, ...PARTIES.flatMap((p) => [t(p), ...fiche[p]])]} />
      )}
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
  culture: { color: couleurs.violetClair },
  partie: { gap: 12, padding: espace.l - 4 },
  titre: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icone: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  ligne: { flexDirection: 'row', gap: 12 },
  puce: { width: 6, height: 6, borderRadius: 3, marginTop: 9 },
  souple: { flex: 1 },
});
