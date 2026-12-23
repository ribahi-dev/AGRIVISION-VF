import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';

import Anneau from '../composants/Anneau';
import { Bouton, Ecran, Message, Pastille, Texte, Vide } from '../composants/base';
import DiagnosticComplet from '../composants/DiagnosticComplet';
import MaladiesPossibles from '../composants/MaladiesPossibles';
import { cleResultat } from '../composants/LigneDiagnostic';
import PlanAction from '../composants/PlanAction';
import { Entree, Verre } from '../composants/Verre';
import { useT } from '../i18n';
import { vibrer } from '../services/vibration';
import { useFiche } from '../services/useFiche';
import { useNoms } from '../services/useNoms';
import { synchroniser } from '../store/historique';
import { couleurs, espace, rayon, styleResultat } from '../theme';

const AIDES = {
  saine: 'saineAide', incertain: 'incertainAide', en_attente: 'attenteAide', refuse: 'refuseAide',
};

export default function Resultat({ route, navigation }) {
  const t = useT();
  const dispatch = useDispatch();
  const { nomMaladie, nomCulture } = useNoms();
  const { liste, chargement } = useSelector((e) => e.historique);
  const d = liste.find((x) => x.id === route.params.id);
  const resultat = d?.resultat;
  const fiche = useFiche(resultat === 'malade' ? d.maladie?.id : null);
  useEffect(() => {
    if (resultat === 'saine') vibrer.succes();
    else if (resultat) vibrer.attention();
  }, [resultat]);
  if (!d) return <Ecran><Vide icone="alert-circle-outline" titre={t('introuvable')} /></Ecran>;

  // Sans réseau, on montre l'avis provisoire calculé par le téléphone.
  const vu = d.avis && d.resultat === 'en_attente' ? { ...d, ...d.avis } : d;
  const modele = styleResultat[vu.resultat] ?? styleResultat.incertain;
  // Plante inconnue de notre modèle : l'IA en ligne prend le relais, sa réponse remplace la carte.
  const relais = d.resultat === 'incertain' && d.complet_disponible;
  const aReprendre = (d.resultat === 'incertain' && !relais) || d.resultat === 'refuse';
  const autrePhoto = () => navigation.navigate('Onglets', { screen: 'Scan' });
  const signaler = () => navigation.navigate('Signalement', { id: d.id });
  return (
    <Ecran teinte={modele.couleur}>
      <Entree>
        <View style={styles.cadre}>
          {d.image ? <Image source={{ uri: d.image }} style={StyleSheet.absoluteFill} />
            : <Ionicons name="leaf" size={90} color={couleurs.bordure} />}
          <LinearGradient pointerEvents="none" colors={['transparent', 'rgba(7,7,15,0.9)']}
            locations={[0.45, 1]} style={StyleSheet.absoluteFill} />
          {!(relais && d.complet) && (
            <View style={styles.pastille}><Pastille texte={t(cleResultat(vu.resultat))} modele={modele} /></View>
          )}
        </View>
      </Entree>
      {d.simulation && <Message ton="doute">{t('simulation')}</Message>}
      {vu !== d && <Message ton="doute">{t('avisProvisoire')}</Message>}
      {!relais && (
        <Entree rang={1}>
          <Verre teinte={modele.couleur} style={styles.verdict}>
            <View style={styles.verdictTexte}>
              <Texte type="titre" style={styles.nom}>
                {nomMaladie(vu.maladie) ?? nomCulture(vu.culture) ?? t(cleResultat(vu.resultat))}
              </Texte>
              {vu.maladie && <Texte type="petit">{nomCulture(vu.culture)}</Texte>}
              {AIDES[vu.resultat] && <Texte type="petit">{t(AIDES[vu.resultat])}</Texte>}
            </View>
            {vu.confiance != null && vu.resultat !== 'incertain' && (
              <View accessible accessibilityLabel={t('confiance', { valeur: Math.round(vu.confiance * 100) })}>
                <Anneau valeur={vu.confiance} legende={t('confianceCourt')} couleur={modele.couleur} />
              </View>
            )}
          </Verre>
        </Entree>
      )}

      {vu.possibles?.length > 0 && !(relais && d.complet) && (
        <Entree rang={2}>
          <MaladiesPossibles maladies={vu.possibles}
            onFiche={(id) => navigation.navigate('Fiche', { id })} />
        </Entree>
      )}

      {fiche?.traitements?.length > 0 && (
        <Entree rang={2}>
          <PlanAction id={d.id} etapes={fiche.traitements} onControler={autrePhoto}
            nom={`${nomCulture(d.culture)} : ${nomMaladie(d.maladie)}`} />
        </Entree>
      )}

      {d.complet_disponible && ['malade', 'saine', 'incertain'].includes(d.resultat) && (
        <DiagnosticComplet key={d.id} diagnostic={d} onControler={autrePhoto} onSignaler={signaler} />
      )}

      <Entree rang={2} style={styles.actions}>
        {d.resultat === 'en_attente' && (
          <Bouton icone="cloud-upload" titre={t('envoyerMaintenant')} charge={chargement}
            onPress={() => dispatch(synchroniser())} />
        )}
        {vu.maladie && (
          <Bouton icone="reader" titre={t('voirFiche')} variante={vu === d ? 'plein' : 'ligne'}
            onPress={() => navigation.navigate('Fiche', { id: vu.maladie.id })} />
        )}
        {d.resultat === 'malade' && (
          <Bouton variante="ligne" icone="megaphone-outline" titre={t('signalerFoyer')}
            onPress={signaler} />
        )}
        {d.resultat !== 'en_attente' && (
          <Bouton variante={aReprendre ? 'plein' : 'ligne'} icone="scan" titre={t('autrePhoto')}
            onPress={autrePhoto} />
        )}
      </Entree>
      <Texte type="petit" style={styles.note}>{t('avertissement')}</Texte>
    </Ecran>
  );
}

const styles = StyleSheet.create({
  cadre: {
    width: '100%', aspectRatio: 1.15, borderRadius: rayon.l, overflow: 'hidden', borderWidth: 1,
    borderColor: couleurs.bordure, backgroundColor: couleurs.verre, alignItems: 'center',
    justifyContent: 'center',
  },
  pastille: { position: 'absolute', bottom: espace.m, start: espace.m },
  verdict: { flexDirection: 'row', alignItems: 'center', gap: espace.m, padding: espace.l - 4 },
  verdictTexte: { flex: 1, gap: espace.xs },
  nom: { fontSize: 24, lineHeight: 31 },
  actions: { gap: 12 },
  note: { textAlign: 'center', fontSize: 13 },
});
