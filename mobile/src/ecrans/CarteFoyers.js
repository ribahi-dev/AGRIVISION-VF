import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';

import { listerMaladies } from '../api/routes';
import { Attente, Bouton, Choix, Erreur, Pastille, Texte } from '../composants/base';
import Carte from '../composants/Carte';
import { CASABLANCA } from '../config';
import { formaterDate, formaterDistance, useLangue, useT } from '../i18n';
import { maPosition } from '../services/position';
import { chargerFoyers, deciderFoyer } from '../store/foyers';
import { couleurs, espace, rayon, styleStatut } from '../theme';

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
    <ScrollView style={styles.panneau} contentContainerStyle={styles.detail}>
      <Pastille texte={t(`statut_${foyer.statut}`)} modele={styleStatut[foyer.statut]} />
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
        <>
          {foyer.statut !== 'confirme' && (
            <Bouton icone="checkmark" titre={t('confirmer')} charge={charge === 'confirme'}
              onPress={() => decider('confirme')} />
          )}
          <Bouton variante="danger" icone="close" titre={t('rejeter')} charge={charge === 'rejete'}
            onPress={() => decider('rejete')} />
        </>
      )}
      <Bouton variante="ligne" titre={t('fermer')} onPress={onFermer} />
    </ScrollView>
  );
}

export default function CarteFoyers({ route }) {
  const t = useT();
  const langue = useLangue();
  const dispatch = useDispatch();
  const visible = useIsFocused();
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
      <View style={styles.filtres}>
        <Choix options={filtres} valeur={maladieId} onChange={setMaladieId} />
        <Erreur erreur={erreurPosition ?? erreur} onReessayer={erreur && chercher} />
      </View>
      <Carte donnees={{ centre, marque: centre, rayonKm: RAYON_KM, foyers, zoom: demande ? 13 : 10 }}
        onFoyer={setChoisi} onCentre={suivre} />
      {foyer ? (
        // Depuis une alerte, la carte est centrée sur le foyer : la distance vaudrait 0.
        <DetailFoyer key={foyer.id} foyer={foyer} avecDistance={centre !== demande}
          onFermer={() => setChoisi(null)} />
      ) : (
        <View style={styles.bas}>
          {chargement ? <Attente /> : !erreur && <Texte style={styles.compte}>{compte}</Texte>}
          <View style={styles.boutons}>
            <View style={styles.moitie}>
              <Bouton variante="ligne" icone="locate" titre={t('maPosition')} onPress={allerAMaPosition} />
            </View>
            <View style={styles.moitie}>
              <Bouton variante="ligne" icone="search" titre={t('chercherIci')}
                onPress={() => setCentre({ ...vue.current })} />
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  plein: { flex: 1, backgroundColor: couleurs.fond },
  filtres: { paddingHorizontal: espace.m, paddingVertical: espace.xs, gap: espace.s },
  panneau: {
    maxHeight: '55%', flexGrow: 0, backgroundColor: couleurs.carte,
    borderTopStartRadius: rayon.m, borderTopEndRadius: rayon.m,
  },
  detail: { padding: espace.m, gap: espace.s },
  bas: { padding: espace.m, gap: espace.s },
  compte: { textAlign: 'center' },
  boutons: { flexDirection: 'row', gap: espace.s },
  moitie: { flex: 1 },
});
