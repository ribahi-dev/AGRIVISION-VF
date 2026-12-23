import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';

import { listerMaladies } from '../api/routes';
import { Bouton, BoutonIcone, Choix, Erreur, Pastille, Texte } from '../composants/base';
import Carte from '../composants/Carte';
import { Entree, Tactile, VerreFlou } from '../composants/Verre';
import { CASABLANCA } from '../config';
import { formaterDate, formaterDistance, useLangue, useT } from '../i18n';
import { maPosition } from '../services/position';
import { evaluerRisque } from '../services/risque';
import { useFiche } from '../services/useFiche';
import { useNoms } from '../services/useNoms';
import { chargerFoyers, deciderFoyer } from '../store/foyers';
import { couleurs, espace, HAUTEUR_BARRE, rayon, styleRisque, styleStatut } from '../theme';

const RAYON_KM = 50;

/** Un chiffre important de la zone. Avec onPress, il mène au foyer concerné. */
function Chiffre({ valeur, libelle, couleur, onPress }) {
  const contenu = (
    <>
      <Texte poids={700} numberOfLines={1} style={[styles.valeur, { color: couleur }]}>{valeur}</Texte>
      <Texte type="petit" numberOfLines={2} style={styles.libelle}>{libelle}</Texte>
    </>
  );
  return onPress
    ? <Tactile onPress={onPress} accessibilityLabel={`${libelle} : ${valeur}`} style={styles.chiffre}>{contenu}</Tactile>
    : <View style={styles.chiffre}>{contenu}</View>;
}

/** Situation de la zone : niveau de risque, chiffres, maladie dominante et conseil. */
function Situation({ foyers, onFoyer, onScanner }) {
  const t = useT();
  const langue = useLangue();
  const { nomMaladie } = useNoms();
  const { niveau, proche, dominante, confirmes, nonConfirmes } = evaluerRisque(foyers);
  return (
    <View style={styles.situation}>
      <Pastille texte={t(`risque_${niveau}`)} modele={styleRisque[niveau]} />
      {proche && (
        <View style={styles.chiffres}>
          <Chiffre valeur={confirmes} libelle={t('foyersConfirmes')} couleur={couleurs.malade} />
          <Chiffre valeur={nonConfirmes} libelle={t('foyersAVerifier')} couleur={couleurs.doute} />
          <Chiffre valeur={formaterDistance(proche.distance_m, langue)} libelle={t('plusProche')}
            couleur={couleurs.cyan} onPress={() => onFoyer(proche.id)} />
        </View>
      )}
      {dominante && (
        <Texte type="petit">
          {t('maladieDominante', { maladie: nomMaladie(dominante.maladie), total: dominante.total })}
        </Texte>
      )}
      <Texte>{t(`conseil_${niveau}`)}</Texte>
      <Bouton icone="scan" titre={t('controlerPlants')} onPress={onScanner} />
    </View>
  );
}

function DetailFoyer({ foyer, avecDistance, onFermer, onFiche }) {
  const t = useT();
  const langue = useLangue();
  const dispatch = useDispatch();
  const role = useSelector((e) => e.session.utilisateur.role);
  const { nomMaladie } = useNoms();
  const fiche = useFiche(foyer.maladie.id);
  const [charge, setCharge] = useState(null);
  const [erreur, setErreur] = useState(null);

  async function decider(statut) {
    setCharge(statut);
    setErreur(null);
    const resultat = await dispatch(deciderFoyer({ id: foyer.id, statut }));
    setCharge(null);
    if (resultat.error) setErreur(resultat.payload);
    else if (statut === 'rejete') onFermer();
  }

  return (
    <ScrollView style={styles.defile} contentContainerStyle={styles.detail}>
      <View style={styles.entete}>
        <Pastille texte={t(`statut_${foyer.statut}`)} modele={styleStatut[foyer.statut]} />
        <BoutonIcone icone="close" libelle={t('fermer')} onPress={onFermer} />
      </View>
      <Texte type="sousTitre">{nomMaladie(foyer.maladie)}</Texte>
      <Texte type="petit">
        {avecDistance
          && `${t('aDistance', { distance: formaterDistance(foyer.distance_m, langue) })} · `}
        {formaterDate(foyer.date, langue)}
        {foyer.est_le_mien && ` · ${t('votreSignalement')}`}
      </Texte>
      {!!foyer.commentaire && <Texte>{foyer.commentaire}</Texte>}
      {fiche && [['aSurveiller', 'symptomes', couleurs.malade], ['gestesUtiles', 'traitements', couleurs.saine]]
        .map(([titre, partie, couleur]) => (
          <View key={partie} style={styles.conseils}>
            <Texte type="petit" poids={600} style={{ color: couleur }}>{t(titre)}</Texte>
            {fiche[partie].slice(0, 2).map((ligne) => <Texte key={ligne} type="petit">{`• ${ligne}`}</Texte>)}
          </View>
        ))}
      <Bouton variante="ligne" icone="reader" titre={t('voirFiche')} onPress={() => onFiche(foyer.maladie.id)} />
      <Erreur erreur={erreur} />
      {role !== 'agriculteur' && (
        <View style={styles.boutons}>
          {foyer.statut !== 'confirme' && (
            <View style={styles.large}>
              <Bouton icone="checkmark" titre={t('confirmer')} charge={charge === 'confirme'}
                onPress={() => decider('confirme')} />
            </View>
          )}
          <View style={styles.moitie}>
            <Bouton variante="danger" titre={t('rejeter')} charge={charge === 'rejete'}
              onPress={() => decider('rejete')} />
          </View>
        </View>
      )}
    </ScrollView>
  );
}

export default function CarteFoyers({ route, navigation }) {
  const t = useT();
  const langue = useLangue();
  const dispatch = useDispatch();
  const visible = useIsFocused();
  const { top, bottom } = useSafeAreaInsets();
  const { foyers, chargement, erreur } = useSelector((e) => e.foyers);
  const { latitude, longitude } = useSelector((e) => e.session.utilisateur);
  const demande = route.params?.position; // foyer ouvert depuis une alerte
  const [centre, setCentre] = useState(
    demande ?? (latitude != null ? { latitude, longitude } : CASABLANCA));
  const vue = useRef(centre); // centre actuel de la carte, après un déplacement
  const [maladies, setMaladies] = useState([]);
  const [maladieId, setMaladieId] = useState(null);
  const [choisi, setChoisi] = useState(route.params?.foyerId ?? null);
  const [replie, setReplie] = useState(false); // panneau réduit, pour voir toute la carte
  const [erreurPosition, setErreurPosition] = useState(null);

  useEffect(() => {
    if (!demande) return;
    setCentre(demande);
    setChoisi(route.params.foyerId);
    setMaladieId(null);
  }, [demande, route.params?.foyerId]);

  useEffect(() => {
    listerMaladies(langue).then(setMaladies, () => {}); // sans la liste, la carte marche quand même
  }, [langue]);

  const chercher = useCallback(() => {
    dispatch(chargerFoyers({ ...centre, rayon_km: RAYON_KM, maladie_id: maladieId ?? undefined }));
  }, [dispatch, centre, maladieId]);
  useEffect(() => { if (visible) chercher(); }, [visible, chercher]);

  async function allerAMaPosition() {
    setErreurPosition(null);
    try {
      setCentre(await maPosition());
    } catch (e) {
      setErreurPosition(e);
    }
  }
  const suivre = useCallback((position) => { vue.current = position; }, []);

  const foyer = foyers.find((f) => f.id === choisi);
  const filtres = [
    { valeur: null, titre: t('toutesMaladies') },
    ...maladies.map((m) => ({ valeur: m.id, titre: m.nom })),
  ];
  const compte = foyers.length
    ? t('nombreFoyers', { nombre: foyers.length, rayon: RAYON_KM })
    : t('aucunFoyer', { rayon: RAYON_KM });
  return (
    <View style={styles.plein}>
      <Carte donnees={{ centre, marque: centre, rayonKm: RAYON_KM, foyers, zoom: demande ? 13 : 9 }}
        onFoyer={setChoisi} onCentre={suivre} margeHaut={top + 76} />
      <View pointerEvents="box-none" style={[styles.haut, { paddingTop: top + espace.s }]}>
        <VerreFlou style={styles.filtres}>
          <Choix options={filtres} valeur={maladieId} onChange={setMaladieId} />
        </VerreFlou>
        <Erreur erreur={erreurPosition ?? erreur} onReessayer={erreur && chercher} />
      </View>
      <Entree key={foyer?.id ?? 'resume'}
        pointerEvents="box-none" style={[styles.bas, { bottom: bottom + HAUTEUR_BARRE + espace.l }]}>
        <VerreFlou style={styles.panneau}>
          {foyer ? (
            // Depuis une alerte, la carte est centrée sur le foyer : la distance vaudrait 0.
            <DetailFoyer foyer={foyer} avecDistance={centre !== demande} onFermer={() => setChoisi(null)}
              onFiche={(id) => navigation.navigate('Fiche', { id })} />
          ) : (
            <ScrollView style={styles.defile}>
              <View style={styles.resume}>
                <View style={styles.moitie}>
                  <Texte poids={600}>{t('autourDeVous')}</Texte>
                  <Texte type="petit">{chargement ? '…' : erreur ? '–' : compte}</Texte>
                </View>
                <BoutonIcone icone="search" libelle={t('chercherIci')}
                  onPress={() => setCentre({ ...vue.current })} />
                <BoutonIcone icone="locate" libelle={t('maPosition')} onPress={allerAMaPosition} />
                <BoutonIcone icone={replie ? 'chevron-up' : 'chevron-down'}
                  libelle={t(replie ? 'voirDetails' : 'reduire')} onPress={() => setReplie(!replie)} />
              </View>
              {/* Sans réponse du serveur, on n'annonce surtout pas un risque faible. */}
              {!chargement && !erreur && !replie && (
                <Situation foyers={foyers} onFoyer={setChoisi} onScanner={() => navigation.navigate('Scan')} />
              )}
            </ScrollView>
          )}
        </VerreFlou>
      </Entree>
    </View>
  );
}

const styles = StyleSheet.create({
  plein: { flex: 1, backgroundColor: couleurs.fond },
  haut: { position: 'absolute', top: 0, start: 0, end: 0, paddingHorizontal: espace.m, gap: espace.s },
  filtres: { paddingHorizontal: espace.s, paddingVertical: 6 },
  bas: { position: 'absolute', start: espace.m, end: espace.m, alignItems: 'center' },
  panneau: { width: '100%', maxWidth: 480, borderRadius: rayon.l },
  resume: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: espace.m },
  situation: { gap: 10, paddingHorizontal: espace.m, paddingBottom: espace.m },
  chiffres: { flexDirection: 'row', gap: espace.s },
  chiffre: {
    flex: 1, padding: 10, borderRadius: rayon.s, borderWidth: 1, borderColor: couleurs.bordure,
    backgroundColor: couleurs.verre,
  },
  valeur: { fontSize: 20, lineHeight: 27 },
  libelle: { fontSize: 12, lineHeight: 16 },
  conseils: { gap: 2 },
  defile: { maxHeight: 340, flexGrow: 0 },
  detail: { padding: espace.m + 4, gap: 10 },
  entete: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  boutons: { flexDirection: 'row', gap: 10, marginTop: espace.xs },
  large: { flex: 1.7 },
  moitie: { flex: 1 },
});
