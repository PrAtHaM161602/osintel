// modules/map.js — Leaflet + OpenStreetMap interactive map
import { setCardStatus } from '../app.js';

let map = null;
let layers = { towers: null, police: null, wifi: null, flights: null };
let mainMarker = null;

const TILES = {
  standard: {
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; <a href="https://carto.com/">CARTO</a>'
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri'
  },
  terrain: {
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenTopoMap'
  }
};

let currentTileLayer = null;

export async function initMap(loc) {
  const container = document.getElementById('main-map');

  if (map) {
    map.remove();
    map = null;
  }

  map = L.map(container, {
    zoomControl: true,
    attributionControl: true
  }).setView([loc.lat, loc.lng], 13);

  currentTileLayer = L.tileLayer(TILES.standard.url, {
    attribution: TILES.standard.attribution,
    maxZoom: 19
  }).addTo(map);

  // Main location marker
  const icon = L.divIcon({
    html: '<div class="custom-marker marker-main">📍</div>',
    className: '', iconSize: [28, 28], iconAnchor: [14, 14]
  });
  mainMarker = L.marker([loc.lat, loc.lng], { icon })
    .addTo(map)
    .bindPopup(`<b>${loc.name}</b><br><small>${loc.lat.toFixed(5)}, ${loc.lng.toFixed(5)}</small>`);

  // Accuracy circle
  L.circle([loc.lat, loc.lng], {
    color: '#00ff88', fillColor: '#00ff88', fillOpacity: 0.04,
    weight: 1, radius: 500
  }).addTo(map);

  // Init layer groups
  layers.towers  = L.markerClusterGroup({ maxClusterRadius: 40 });
  layers.police  = L.layerGroup();
  layers.wifi    = L.markerClusterGroup({ maxClusterRadius: 30 });
  layers.flights = L.layerGroup();
  Object.values(layers).forEach(l => l.addTo(map));

  // Layer toggles
  document.querySelectorAll('.layer-toggle').forEach(cb => {
    cb.addEventListener('change', () => {
      const type = cb.dataset.type;
      if (layers[type]) {
        if (cb.checked) map.addLayer(layers[type]);
        else            map.removeLayer(layers[type]);
      }
    });
  });

  setCardStatus('map-status', '✓ Live', 'ok');
}

export function updateMapLocation(loc) {
  if (!map) return;
  map.setView([loc.lat, loc.lng], 13);
}

export function switchMapLayer(type) {
  if (!map || !TILES[type]) return;
  if (currentTileLayer) map.removeLayer(currentTileLayer);
  currentTileLayer = L.tileLayer(TILES[type].url, {
    attribution: TILES[type].attribution, maxZoom: 19
  }).addTo(map);
  map.fire('baselayerchange');
}

export function addTowerMarkers(towers = []) {
  if (!map || !layers.towers) return;
  layers.towers.clearLayers();
  towers.forEach(t => {
    const icon = L.divIcon({
      html: '<div class="custom-marker marker-tower">📡</div>',
      className: '', iconSize: [24, 24], iconAnchor: [12, 12]
    });
    L.marker([t.lat, t.lon || t.lng], { icon })
      .bindPopup(`<b>Cell Tower</b><br>MCC:${t.mcc} MNC:${t.mnc}<br>LAC:${t.lac} Cell:${t.cellid}<br>Range: ~${t.range}m`)
      .addTo(layers.towers);
  });
}

export function addPoliceMarkers(stations = []) {
  if (!map || !layers.police) return;
  layers.police.clearLayers();
  stations.forEach(s => {
    const icon = L.divIcon({
      html: '<div class="custom-marker marker-police">🚔</div>',
      className: '', iconSize: [24, 24], iconAnchor: [12, 12]
    });
    const lat = s.lat || s.center?.lat;
    const lon = s.lon || s.center?.lon;
    if (!lat || !lon) return;
    L.marker([lat, lon], { icon })
      .bindPopup(`<b>${s.tags?.name || 'Police Station'}</b><br>${s.tags?.['addr:street'] || ''}`)
      .addTo(layers.police);
  });
}

export function addWifiMarkers(networks = []) {
  if (!map || !layers.wifi) return;
  layers.wifi.clearLayers();
  networks.forEach(n => {
    const icon = L.divIcon({
      html: '<div class="custom-marker marker-wifi">📶</div>',
      className: '', iconSize: [22, 22], iconAnchor: [11, 11]
    });
    if (!n.trilat || !n.trilong) return;
    L.marker([n.trilat, n.trilong], { icon })
      .bindPopup(`<b>${n.ssid || 'Hidden'}</b><br>Encryption: ${n.encryption || 'Unknown'}<br>Last seen: ${n.lastupdt?.split(' ')[0] || '?'}`)
      .addTo(layers.wifi);
  });
}

export function addFlightMarkers(flights = []) {
  if (!map || !layers.flights) return;
  layers.flights.clearLayers();
  flights.forEach(f => {
    if (!f.lat || !f.lon) return;
    const heading = f.track || 0;
    const icon = L.divIcon({
      html: `<div style="transform:rotate(${heading}deg);font-size:1.1rem;filter:drop-shadow(0 0 4px #ffcc00)">✈️</div>`,
      className: '', iconSize: [22, 22], iconAnchor: [11, 11]
    });
    L.marker([f.lat, f.lon], { icon })
      .bindPopup(`<b>${f.flight?.trim() || f.r || 'Unknown'}</b><br>Alt: ${f.alt_baro || 0}ft<br>Speed: ${f.gs || 0}kts<br>From: ${f.orig_iata || '?'} → ${f.dest_iata || '?'}`)
      .addTo(layers.flights);
  });
}
