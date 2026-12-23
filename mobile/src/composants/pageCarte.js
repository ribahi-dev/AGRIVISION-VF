// Page web affichée dans la carte : Leaflet et les images d'OpenStreetMap.
// Avantage : pas de clé Google, et la carte fonctionne dans Expo Go.
// L'attribut « integrity » bloque le fichier s'il a été modifié sur le site.
import { couleurs, styleStatut } from '../theme';

const couleursStatut = JSON.stringify(
  Object.fromEntries(Object.entries(styleStatut).map(([statut, s]) => [statut, s.couleur])),
);

export const PAGE = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
  integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossorigin="">
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
  integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=" crossorigin=""></script>
<style>html, body, #carte { height: 100%; margin: 0; background: #E6ECE5; }</style>
</head>
<body>
<div id="carte"></div>
<script>
const COULEURS = ${couleursStatut};

function envoyer(message) {
  const texte = JSON.stringify(message);
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(texte);
  else window.parent.postMessage(texte, '*');
}

let carte, calques, dernierCentre;

if (window.L) {
  carte = L.map('carte', { zoomControl: false }).setView([31.8, -7.1], 6);
  L.control.zoom({ position: 'bottomright' }).addTo(carte);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18, attribution: '&copy; OpenStreetMap',
  }).addTo(carte);
  calques = L.layerGroup().addTo(carte);
  carte.on('click', (e) => envoyer({
    type: 'choix', position: { latitude: e.latlng.lat, longitude: e.latlng.lng },
  }));
  carte.on('moveend', () => {
    const c = carte.getCenter();
    envoyer({ type: 'centre', position: { latitude: c.lat, longitude: c.lng } });
  });
  envoyer({ type: 'prete' });
} else {
  envoyer({ type: 'erreur' });
}

// Appelée par l'application à chaque changement.
function afficher(donnees) {
  if (!carte) return;
  calques.clearLayers();
  const { centre, marque, rayonKm, foyers } = donnees;
  if (centre) {
    const point = [centre.latitude, centre.longitude];
    const cle = point.join();
    if (cle !== dernierCentre) { dernierCentre = cle; carte.setView(point, donnees.zoom || 11); }
  }
  if (marque) {
    const point = [marque.latitude, marque.longitude];
    if (rayonKm) {
      L.circle(point, { radius: rayonKm * 1000, color: '${couleurs.principal}', weight: 1.5,
        fillOpacity: 0.07, interactive: false }).addTo(calques);
    }
    L.circleMarker(point, { radius: 9, color: '#fff', weight: 3, fillOpacity: 1,
      fillColor: '${couleurs.principal}', interactive: false }).addTo(calques);
  }
  for (const f of foyers || []) {
    // Contour en pointillé : foyer non confirmé.
    L.circleMarker([f.latitude, f.longitude], {
      radius: 12, weight: 3, color: COULEURS[f.statut], fillColor: COULEURS[f.statut],
      fillOpacity: f.statut === 'confirme' ? 0.85 : 0.25,
      dashArray: f.statut === 'confirme' ? null : '4 4', bubblingMouseEvents: false,
    }).on('click', () => envoyer({ type: 'foyer', id: f.id })).addTo(calques);
  }
}
</script>
</body>
</html>`;
