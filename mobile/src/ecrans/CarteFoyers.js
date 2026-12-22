import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';

import { listerMaladies } from '../api/routes';
import { Bouton, BoutonIcone, Choix, Erreur, Pastille, Texte } from '../composants/base';
import Carte from '../composants/Carte';
import { VerreFlou } from '../composants/Verre';
import { CASABLANCA } from '../config';
import { formaterDate, formaterDistance, useLangue, useT } from '../i18n';
import { maPosition } from '../services/position';
import { chargerFoyers, deciderFoyer } from '../store/foyers';
import { couleurs, espace, HAUTEUR_BARRE, rayon, styleStatut } from '../theme';

const RAYON_KM = 50;

function DetailFoyer({ foyer, avecDistance, onFermer }) {
  const t = useT();
  const langue = useLangue();
  const dispatch = useDispatch();
  const role = useSelector((e) => e.session.utilisateur.role);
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
      <Texte type="sousTitre">{foyer.maladie.nom}</Texte>
      <Texte type="petit">
        {avecDistance
          && `${t('aDistance', { distance: formaterDistance(foyer.distance_m, langue) })} · `}
        {formaterDate(foyer.date, langue)}
        {foyer.est_le_mien && ` · ${t('votreSignalement')}`}
      </Texte>
      {!!foyer.commentaire && <Texte>{foyer.commentaire}</Texte>}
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

export default function CarteFoyers({ route }) {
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
      <Animated.View key={foyer?.id ?? 'resume'} entering={SlideInDown.springify().damping(20)}
        pointerEvents="box-none" style={[styles.bas, { bottom: bottom + HAUTEUR_BARRE + espace.l }]}>
        <VerreFlou style={styles.panneau}>
          {foyer ? (
            // Depuis une alerte, la carte est centrée sur le foyer : la distance vaudrait 0.
            <DetailFoyer foyer={foyer} avecDistance={centre !== demande} onFermer={() => setChoisi(null)} />
          ) : (
            <View style={styles.resume}>
              <View style={styles.moitie}>
                <Texte poids={600}>{t('autourDeVous')}</Texte>
                <Texte type="petit">{chargement ? '…' : erreur ? '–' : compte}</Texte>
              </View>
              <BoutonIcone icone="search" libelle={t('chercherIci')}
                onPress={() => setCentre({ ...vue.current })} />
              <BoutonIcone icone="locate" libelle={t('maPosition')} onPress={allerAMaPosition} />
            </View>
          )}
        </VerreFlou>
      </Animated.View>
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
  defile: { maxHeight: 340, flexGrow: 0 },
  detail: { padding: espace.m + 4, gap: 10 },
  entete: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  boutons: { flexDirection: 'row', gap: 10, marginTop: espace.xs },
  large: { flex: 1.7 },
  moitie: { flex: 1 },
});
