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
<style>html, body, #carte { height: 100%; margin: 0; background: #0D0D1C; }
/* OpenStreetMap n'a pas de fond sombre : on inverse les couleurs de ses images. */
.leaflet-tile-pane { filter: invert(1) hue-rotate(195deg) brightness(.82) contrast(.92) saturate(.55); }
.leaflet-bar { border: 1px solid rgba(255,255,255,.14) !important; border-radius: 14px; overflow: hidden; }
.leaflet-bar a { background: rgba(17,16,36,.92); color: #F6F6FF; border-color: rgba(255,255,255,.12);
  width: 40px !important; height: 40px !important; line-height: 40px !important; }
.leaflet-control-attribution { background: rgba(7,7,15,.7) !important; color: #A9AFCB; }
.leaflet-control-attribution a { color: #B7A1FF; }
.foyer { filter: drop-shadow(0 0 7px currentColor); }
/* Un foyer confirmé respire : on le repère tout de suite. */
@keyframes respirer { 50% { stroke-width: 9; stroke-opacity: .35; } }
.confirme { animation: respirer 2s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { .confirme { animation: none; } }
</style>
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
  carte = L.map('carte', { zoomControl: false, attributionControl: false }).setView([31.8, -7.1], 6);
  L.control.zoom({ position: 'topright' }).addTo(carte);
  L.control.attribution({ position: 'topleft', prefix: 'Leaflet' }).addTo(carte);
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
  // Les boutons de zoom restent sous les filtres de l'application.
  document.querySelector('.leaflet-top.leaflet-right').style.top = donnees.margeHaut + 'px';
  document.querySelector('.leaflet-top.leaflet-left').style.top = donnees.margeHaut + 'px';
  const { centre, marque, rayonKm, foyers } = donnees;
  if (centre) {
    const point = [centre.latitude, centre.longitude];
    const cle = point.join();
    if (cle !== dernierCentre) { dernierCentre = cle; carte.setView(point, donnees.zoom || 11); }
  }
  if (marque) {
    const point = [marque.latitude, marque.longitude];
    if (rayonKm) {
      L.circle(point, { radius: rayonKm * 1000, color: '${couleurs.violetClair}', weight: 1.5,
        fillColor: '${couleurs.violet}', fillOpacity: 0.1, interactive: false }).addTo(calques);
    }
    L.circleMarker(point, { radius: 9, color: '#fff', weight: 3, fillOpacity: 1,
      fillColor: '${couleurs.violet}', interactive: false }).addTo(calques);
  }
  for (const f of foyers || []) {
    // Contour en pointillé : foyer non confirmé.
    L.circleMarker([f.latitude, f.longitude], {
      className: 'foyer ' + f.statut, radius: 9, weight: 2.5, color: COULEURS[f.statut], fillColor: COULEURS[f.statut],
      fillOpacity: f.statut === 'confirme' ? 0.85 : 0.25,
      dashArray: f.statut === 'confirme' ? null : '4 4', bubblingMouseEvents: false,
    }).on('click', () => envoyer({ type: 'foyer', id: f.id })).addTo(calques);
  }
}
</script>
</body>
</html>`;
