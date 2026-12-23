import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { lireStatistiques } from '../api/routes';
import { Ecran, Erreur, Squelette, Texte } from '../composants/base';
import { Entree, Tactile, Verre } from '../composants/Verre';
import { formaterDate, useLangue, useT } from '../i18n';
import { useDonnees } from '../services/useDonnees';
import { couleurs, espace, styleResultat, styleStatut, voile } from '../theme';

const SEMAINES = 12;
const somme = (lignes) => lignes.reduce((total, l) => total + l.valeur, 0);

function Chiffre({ icone, couleur, valeur, libelle }) {
  return (
    <Verre style={styles.chiffre}>
      <View style={[styles.icone, { backgroundColor: voile(couleur, 0.16) }]}>
        <Ionicons name={icone} size={18} color={couleur} />
      </View>
      <Texte poids={700} style={styles.grand}>{valeur}</Texte>
      <Texte type="petit" numberOfLines={1}>{libelle}</Texte>
    </Verre>
  );
}

/** Part de chaque catégorie dans un total. La légende donne le nom et le nombre exacts. */
function Repartition({ titre, lignes }) {
  const t = useT();
  const visibles = lignes.filter((l) => l.valeur > 0);
  return (
    <Verre style={styles.bloc}>
      <Texte type="sousTitre">{titre}</Texte>
      {visibles.length === 0 && <Texte type="petit">{t('aucuneDonnee')}</Texte>}
      <View style={styles.bande}>
        {visibles.map((l) => (
          <View key={l.nom} style={[styles.part, { flex: l.valeur, backgroundColor: l.couleur }]} />
        ))}
      </View>
      {visibles.map((l) => (
        <View key={l.nom} style={styles.legende}>
          <View style={[styles.point, { backgroundColor: l.couleur }]} />
          <Texte type="petit" style={styles.souple}>{l.nom}</Texte>
          <Texte poids={600} style={styles.valeur}>{l.valeur}</Texte>
          <Texte type="petit" style={styles.part100}>{`${Math.round((100 * l.valeur) / somme(visibles))} %`}</Texte>
        </View>
      ))}
    </Verre>
  );
}

/** Barres horizontales : la valeur est écrite, la longueur sert à comparer. */
function Barres({ titre, lignes }) {
  const t = useT();
  const maximum = Math.max(1, ...lignes.map((l) => l.maximum ?? l.valeur));
  return (
    <Verre style={styles.bloc}>
      <Texte type="sousTitre">{titre}</Texte>
      {lignes.length === 0 && <Texte type="petit">{t('aucuneDonnee')}</Texte>}
      {lignes.map((l) => (
        <View key={l.nom} style={styles.barre}>
          <View style={styles.legende}>
            <Texte type="petit" style={styles.souple}>{l.nom}</Texte>
            <Texte poids={600} style={styles.valeur}>{l.texte ?? l.valeur}</Texte>
          </View>
          <View style={styles.piste}>
            <View style={[styles.remplie, { width: `${(100 * l.valeur) / maximum}%` }]} />
          </View>
        </View>
      ))}
    </Verre>
  );
}

/** Colonnes par semaine. Toucher une colonne affiche sa date et sa valeur. */
function Colonnes({ titre, lignes }) {
  const t = useT();
  const langue = useLangue();
  const [choisie, setChoisie] = useState(lignes.length - 1);
  const maximum = Math.max(1, ...lignes.map((l) => l.valeur));
  const active = lignes[choisie];
  return (
    <Verre style={styles.bloc}>
      <Texte type="sousTitre">{titre}</Texte>
      {active ? (
        <View style={styles.legende}>
          <Texte type="petit" style={styles.souple}>
            {t('semaineDu', { date: formaterDate(active.semaine, langue) })}
          </Texte>
          <Texte poids={700} style={styles.grand}>{active.valeur}</Texte>
        </View>
      ) : <Texte type="petit">{t('aucuneDonnee')}</Texte>}
      <View style={styles.colonnes}>
        {lignes.map((l, i) => (
          <Tactile key={l.semaine} vibration="choix" onPress={() => setChoisie(i)} style={styles.colonne}
            accessibilityLabel={`${t('semaineDu', { date: formaterDate(l.semaine, langue) })} : ${l.valeur}`}>
            <View style={[styles.colonnePleine, {
              height: `${Math.max(3, (100 * l.valeur) / maximum)}%`,
              backgroundColor: i === choisie ? couleurs.violetClair : voile(couleurs.violet, 0.6),
            }]} />
          </Tactile>
        ))}
      </View>
    </Verre>
  );
}

/** Additionne les mois pour obtenir un classement sur l'année. */
export function classer(maladiesParMois) {
  const totaux = {};
  for (const { maladie, total } of maladiesParMois) {
    totaux[maladie] = (totaux[maladie] ?? 0) + total;
  }
  return Object.entries(totaux).map(([nom, valeur]) => ({ nom, valeur }))
    .sort((a, b) => b.valeur - a.valeur).slice(0, 6);
}

/** Moyenne par version, pondérée par le nombre de diagnostics de chaque mois. */
export function moyennes(confianceParVersion) {
  const versions = {};
  for (const { version, total, confiance } of confianceParVersion) {
    const v = (versions[version] ??= { somme: 0, total: 0 });
    v.somme += confiance * total;
    v.total += total;
  }
  return Object.entries(versions).map(([nom, v]) => {
    const valeur = v.somme / v.total;
    return { nom, valeur, texte: `${Math.round(valeur * 100)} %` };
  });
}

export default function Statistiques() {
  const t = useT();
  const { donnees: s, erreur, charge, actualiser } = useDonnees(lireStatistiques);
  if (erreur) return <Ecran><Erreur erreur={erreur} onReessayer={actualiser} /></Ecran>;
  if (charge && !s) return <Ecran><Squelette hauteurs={[130, 210, 260, 220]} /></Ecran>;

  const utilisateurs = s.utilisateurs.map((u) => ({ nom: t(`role_${u.role}`), valeur: u.total }));
  const diagnostics = s.diagnostics.map((d) => ({
    nom: t(d.resultat), valeur: d.total, couleur: styleResultat[d.resultat].couleur,
  }));
  const foyers = Object.entries(s.foyers_par_statut).map(([statut, valeur]) => ({
    nom: t(`statut_${statut}`), valeur, couleur: styleStatut[statut].couleur,
  }));
  const semaines = s.foyers_par_semaine.slice(-SEMAINES)
    .map((f) => ({ semaine: f.semaine, valeur: f.total }));
  const blocs = [
    <Repartition key="d" titre={t('diagnostics')} lignes={diagnostics} />,
    <Colonnes key="s" titre={t('foyersSemaine')} lignes={semaines} />,
    <Barres key="m" titre={t('maladiesFrequentes')} lignes={classer(s.maladies_par_mois)} />,
    <Repartition key="f" titre={t('foyers')} lignes={foyers} />,
    <Barres key="u" titre={t('utilisateurs')} lignes={utilisateurs} />,
    <Barres key="c" titre={t('confianceModele')}
      lignes={moyennes(s.confiance_par_version).map((l) => ({ ...l, maximum: 1 }))} />,
  ];
  return (
    <Ecran>
      <Entree style={styles.chiffres}>
        <Chiffre icone="people" couleur={couleurs.violetClair} valeur={somme(utilisateurs)} libelle={t('utilisateurs')} />
        <Chiffre icone="pulse" couleur={couleurs.cyan} valeur={somme(diagnostics)} libelle={t('diagnostics')} />
        <Chiffre icone="flame" couleur={couleurs.malade} valeur={somme(foyers)} libelle={t('foyers')} />
      </Entree>
      {blocs.map((bloc, i) => <Entree key={bloc.key} rang={i + 1}>{bloc}</Entree>)}
    </Ecran>
  );
}

const styles = StyleSheet.create({
  chiffres: { flexDirection: 'row', gap: 10 },
  chiffre: { flex: 1, gap: espace.xs, padding: 12 },
  icone: {
    width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
    marginBottom: espace.xs,
  },
  grand: { fontSize: 24, lineHeight: 31, fontVariant: ['tabular-nums'] },
  bloc: { gap: 12, padding: espace.l - 4 },
  bande: { flexDirection: 'row', height: 14, gap: 2 },
  part: { borderRadius: 4, minWidth: 4 },
  legende: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  point: { width: 10, height: 10, borderRadius: 5 },
  souple: { flex: 1 },
  valeur: { fontVariant: ['tabular-nums'] },
  part100: { width: 44, textAlign: 'right' },
  barre: { gap: 5 },
  piste: { height: 8, borderRadius: 4, backgroundColor: couleurs.verre },
  remplie: { height: 8, borderRadius: 4, backgroundColor: couleurs.violet },
  colonnes: {
    flexDirection: 'row', alignItems: 'flex-end', height: 130, gap: 4, borderBottomWidth: 1,
    borderBottomColor: couleurs.bordure,
  },
  colonne: { flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center' },
  colonnePleine: { width: '100%', maxWidth: 24, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
});
