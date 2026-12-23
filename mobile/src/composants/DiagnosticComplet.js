// Diagnostic complet par une IA en ligne : nom de la plante, problème, causes et conseils.
// La photo part chez un tiers : rien n'est envoyé avant l'accord de l'utilisateur.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';

import { useLangue, useT } from '../i18n';
import { diagnostiquerComplet } from '../store/historique';
import { changerPreference } from '../store/preferences';
import { couleurs, espace, rayon, voile } from '../theme';
import { Bouton, Erreur, Message, Squelette, Texte } from './base';
import PlanAction from './PlanAction';
import { Entree, Tactile, Verre } from './Verre';

const PARTIES = [
  ['symptomes', 'eye', couleurs.malade],
  ['causes', 'bug', couleurs.doute],
  ['traitements', 'medkit', couleurs.saine],
  ['prevention', 'shield-checkmark', couleurs.cyan],
  ['autres_possibilites', 'git-compare', couleurs.violetClair],
];
const COULEURS_ETAT = { saine: couleurs.saine, indetermine: couleurs.doute };

function Jauge({ libelle, niveau }) {
  return (
    <View style={styles.jauge}>
      <Texte type="petit">{libelle}</Texte>
      <Texte poids={600}>{niveau}</Texte>
    </View>
  );
}

/** Une partie du diagnostic. Fermée, elle ne montre que son titre : l'écran reste court. */
function Partie({ cle, icone, teinte, lignes, ouverteAuDepart }) {
  const t = useT();
  const [ouverte, setOuverte] = useState(ouverteAuDepart);
  return (
    <Verre style={styles.carte}>
      <Tactile onPress={() => setOuverte(!ouverte)} accessibilityLabel={t(cle)}
        accessibilityState={{ expanded: ouverte }} style={styles.titre}>
        <View style={[styles.icone, { backgroundColor: voile(teinte, 0.16) }]}>
          <Ionicons name={icone} size={19} color={teinte} />
        </View>
        <Texte type="sousTitre" style={styles.souple}>{t(cle)}</Texte>
        <Ionicons name={ouverte ? 'chevron-up' : 'chevron-down'} size={18} color={couleurs.texteDoux} />
      </Tactile>
      {ouverte && lignes.map((ligne) => (
        <View key={ligne} style={styles.ligne}>
          <View style={[styles.puce, { backgroundColor: teinte }]} />
          <Texte style={styles.souple}>{ligne}</Texte>
        </View>
      ))}
    </Verre>
  );
}

function Contenu({ complet: c, diagnostic, onControler, onSignaler }) {
  const t = useT();
  if (!c.est_une_plante) {
    return <Message ton="doute">{`${t('pasUnePlante')} ${t('pasUnePlanteAide')}`}</Message>;
  }
  const couleur = COULEURS_ETAT[c.etat] ?? couleurs.malade;
  // Pour une maladie connue de notre modèle, l'écran montre déjà le plan de sa fiche.
  const plan = c.etat !== 'saine' && c.traitements.length > 0 && diagnostic.resultat !== 'malade';
  // Notre modèle a hésité, mais l'IA en ligne a reconnu une maladie de nos fiches.
  const signalable = c.maladie && diagnostic.resultat === 'incertain';
  return (
    <>
      <Entree>
        <Verre teinte={couleur} style={styles.carte}>
          <Texte type="petit" poids={600} style={styles.accent}>{t('complet')}</Texte>
          <View>
            <Texte type="sousTitre">{c.plante}</Texte>
            {c.nom_scientifique ? <Texte type="petit" style={styles.latin}>{c.nom_scientifique}</Texte> : null}
          </View>
          <Texte type="titre" style={styles.probleme}>{c.probleme}</Texte>
          <Texte>{c.resume}</Texte>
          <View style={styles.jauges}>
            <Jauge libelle={t('certitude')} niveau={t(`niveau_${c.certitude}`)} />
            {c.etat !== 'saine' && <Jauge libelle={t('gravite')} niveau={t(`niveau_${c.gravite}`)} />}
          </View>
        </Verre>
      </Entree>
      {plan && (
        <Entree rang={1}>
          <PlanAction id={diagnostic.id} nom={`${c.plante} : ${c.probleme}`} etapes={[...new Set(c.traitements)]}
            onControler={onControler} />
        </Entree>
      )}
      {signalable && (
        <Bouton variante="ligne" icone="megaphone-outline" titre={t('signalerFoyer')} onPress={onSignaler} />
      )}
      {PARTIES.filter(([cle]) => c[cle].length > 0 && !(plan && cle === 'traitements')).map(([cle, icone, teinte], rang) => (
        <Entree key={cle} rang={rang + 2}>
          <Partie cle={cle} icone={icone} teinte={teinte} lignes={c[cle]}
            ouverteAuDepart={cle === 'symptomes' || cle === 'traitements'} />
        </Entree>
      ))}
      <Texte type="petit">{t('completNote')}</Texte>
    </>
  );
}

export default function DiagnosticComplet({ diagnostic, onControler, onSignaler }) {
  const t = useT();
  const langue = useLangue();
  const dispatch = useDispatch();
  const accord = useSelector((e) => e.preferences.accordComplet);
  const [complet, setComplet] = useState(null);
  const [charge, setCharge] = useState(false);
  const [erreur, setErreur] = useState(null);
  const { id, resultat } = diagnostic;

  const demander = useCallback(async (dejaVu) => {
    setErreur(null);
    setCharge(!dejaVu);
    const { payload, error } = await dispatch(diagnostiquerComplet({ id, dejaVu }));
    if (error) setErreur(payload);
    else setComplet(payload);
    setCharge(false);
  }, [dispatch, id]);

  // Notre modèle ne connaît pas la plante : si l'accord est déjà donné, l'IA en ligne prend le
  // relais toute seule. Sinon, on montre seulement un diagnostic complet déjà reçu.
  useEffect(() => { demander(!(accord && resultat === 'incertain')); }, [demander, accord, resultat, langue]);

  async function accepter() {
    if (!accord) await dispatch(changerPreference({ cle: 'accordComplet', valeur: true }));
    // Pour un résultat incertain, l'accord relance déjà la demande ci-dessus.
    if (accord || resultat !== 'incertain') await demander(false);
  }

  if (complet) return <Contenu complet={complet} diagnostic={diagnostic} onControler={onControler} onSignaler={onSignaler} />;
  if (charge) {
    return (
      <View accessibilityLiveRegion="polite" style={styles.attente}>
        <Texte poids={600}>{t('completEnCours')}</Texte>
        <Squelette />
      </View>
    );
  }
  return (
    <Verre teinte={couleurs.violet} style={styles.carte}>
      <View style={styles.titre}>
        <View style={[styles.icone, { backgroundColor: voile(couleurs.violet, 0.3) }]}>
          <Ionicons name="sparkles" size={19} color={couleurs.violetClair} />
        </View>
        <Texte type="sousTitre" style={styles.souple}>{t('complet')}</Texte>
      </View>
      <Texte>{t(resultat === 'incertain' ? 'completAide' : 'completVerifier')}</Texte>
      {!accord && <Texte type="petit">{t('completAccord')}</Texte>}
      <Erreur erreur={erreur} />
      <Bouton icone="sparkles" titre={t(accord ? 'completLancer' : 'completDemander')} onPress={accepter} />
    </Verre>
  );
}

const styles = StyleSheet.create({
  carte: { gap: 12, padding: espace.l - 4 },
  accent: { color: couleurs.violetClair },
  latin: { fontStyle: 'italic' },
  probleme: { fontSize: 24, lineHeight: 31 },
  jauges: { flexDirection: 'row', gap: 12 },
  jauge: {
    flex: 1, padding: 12, borderRadius: rayon.s, borderWidth: 1, borderColor: couleurs.bordure,
    backgroundColor: couleurs.verre,
  },
  titre: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icone: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  ligne: { flexDirection: 'row', gap: 12 },
  puce: { width: 6, height: 6, borderRadius: 3, marginTop: 9 },
  souple: { flex: 1 },
  attente: { gap: 12 },
});
