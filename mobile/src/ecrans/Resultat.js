import { Image, StyleSheet } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';

import { Bouton, Ecran, Message, Pastille, Texte, Vide } from '../composants/base';
import { cleResultat } from '../composants/LigneDiagnostic';
import { useT } from '../i18n';
import { synchroniser } from '../store/historique';
import { couleurs, rayon, styleResultat } from '../theme';

const AIDES = {
  saine: 'saineAide', incertain: 'incertainAide', en_attente: 'attenteAide', refuse: 'refuseAide',
};

export default function Resultat({ route, navigation }) {
  const t = useT();
  const dispatch = useDispatch();
  const { liste, chargement } = useSelector((e) => e.historique);
  const d = liste.find((x) => x.id === route.params.id);
  if (!d) return <Vide icone="alert-circle-outline" titre={t('introuvable')} />;

  const reprendre = (
    <Bouton variante={d.resultat === 'incertain' || d.resultat === 'refuse' ? 'plein' : 'ligne'}
      icone="camera" titre={t('autrePhoto')}
      onPress={() => navigation.navigate('Onglets', { screen: 'Scan' })} />
  );
  return (
    <Ecran>
      {d.image && <Image source={{ uri: d.image }} style={styles.image} />}
      {d.simulation && <Message ton="doute">{t('simulation')}</Message>}
      <Pastille texte={t(cleResultat(d.resultat))}
        modele={styleResultat[d.resultat] ?? styleResultat.incertain} />
      {(d.maladie || d.culture) && <Texte type="titre">{d.maladie?.nom ?? d.culture}</Texte>}
      {d.maladie && <Texte type="petit">{d.culture}</Texte>}
      {d.confiance != null && (
        <Texte>{t('confiance', { valeur: Math.round(d.confiance * 100) })}</Texte>
      )}
      {AIDES[d.resultat] && <Texte>{t(AIDES[d.resultat])}</Texte>}

      {d.resultat === 'en_attente' && (
        <Bouton icone="cloud-upload" titre={t('envoyerMaintenant')} charge={chargement}
          onPress={() => dispatch(synchroniser())} />
      )}
      {d.resultat === 'malade' && (
        <>
          <Bouton icone="reader" titre={t('voirFiche')}
            onPress={() => navigation.navigate('Fiche', { id: d.maladie.id })} />
          <Bouton variante="ligne" icone="megaphone" titre={t('signalerFoyer')}
            onPress={() => navigation.navigate('Signalement', { id: d.id })} />
        </>
      )}
      {d.resultat !== 'en_attente' && reprendre}
      <Texte type="petit">{t('avertissement')}</Texte>
    </Ecran>
  );
}

const styles = StyleSheet.create({
  image: { width: '100%', aspectRatio: 4 / 3, borderRadius: rayon.m, backgroundColor: couleurs.bordure },
});
