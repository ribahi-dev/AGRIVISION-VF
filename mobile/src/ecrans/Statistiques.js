import { StyleSheet, View } from 'react-native';

import { lireStatistiques } from '../api/routes';
import { Attente, Ecran, Erreur, Texte } from '../composants/base';
import { formaterDate, useLangue, useT } from '../i18n';
import { useDonnees } from '../services/useDonnees';
import { couleurs, espace, rayon } from '../theme';

/** Barres horizontales : la valeur est écrite, la longueur sert à comparer. */
function Barres({ titre, lignes }) {
  const t = useT();
  const maximum = Math.max(1, ...lignes.map((l) => l.valeur));
  return (
    <View style={styles.bloc}>
      <Texte type="sousTitre">{titre}</Texte>
      {lignes.length === 0 && <Texte type="petit">{t('aucuneDonnee')}</Texte>}
      {lignes.map((l) => (
        <View key={l.nom} style={styles.barre}>
          <View style={styles.legende}>
            <Texte style={styles.souple}>{l.nom}</Texte>
            <Texte style={styles.valeur}>{l.texte ?? l.valeur}</Texte>
          </View>
          <View style={styles.piste}>
            <View style={[styles.remplie, { width: `${(100 * l.valeur) / maximum}%` }]} />
          </View>
        </View>
      ))}
    </View>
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
  const langue = useLangue();
  const { donnees: s, erreur, charge, actualiser } = useDonnees(lireStatistiques);
  if (erreur) return <Ecran><Erreur erreur={erreur} onReessayer={actualiser} /></Ecran>;
  if (charge && !s) return <Attente />;
  return (
    <Ecran>
      <Barres titre={t('utilisateurs')}
        lignes={s.utilisateurs.map((u) => ({ nom: t(`role_${u.role}`), valeur: u.total }))} />
      <Barres titre={t('diagnostics')}
        lignes={s.diagnostics.map((d) => ({ nom: t(d.resultat), valeur: d.total }))} />
      <Barres titre={t('foyers')} lignes={Object.entries(s.foyers_par_statut).map(
        ([statut, valeur]) => ({ nom: t(`statut_${statut}`), valeur }))} />
      <Barres titre={t('maladiesFrequentes')} lignes={classer(s.maladies_par_mois)} />
      <Barres titre={t('foyersSemaine')} lignes={s.foyers_par_semaine.map((f) => ({
        nom: t('semaineDu', { date: formaterDate(f.semaine, langue) }), valeur: f.total }))} />
      <Barres titre={t('confianceModele')} lignes={moyennes(s.confiance_par_version)} />
    </Ecran>
  );
}

const styles = StyleSheet.create({
  bloc: { gap: espace.s, padding: espace.m, backgroundColor: couleurs.carte, borderRadius: rayon.m },
  barre: { gap: espace.xs },
  legende: { flexDirection: 'row', gap: espace.s },
  souple: { flex: 1 },
  valeur: { fontWeight: '600', fontVariant: ['tabular-nums'] },
  piste: { height: 8, borderRadius: 4, backgroundColor: couleurs.principalClair },
  remplie: { height: 8, borderRadius: 4, backgroundColor: couleurs.principal },
});
