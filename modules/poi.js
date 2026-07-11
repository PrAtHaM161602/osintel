// modules/poi.js — Points of interest (Overpass API)
import { api, setCardStatus } from '../app.js';
import { addFlightMarkers } from './map.js'; // Map update hook if needed

export async function loadPOI(loc) {
  const body = document.getElementById('poi-body');
  setCardStatus('poi-status', 'Loading...', '');

  // Query common facilities / infrastructure
  const types = 'bank,atm,restaurant,cafe,hotel,supermarket,fuel,charging_station';

  try {
    const r = await fetch(api(`/api/overpass?lat=${loc.lat}&lng=${loc.lng}&radius=2000&types=${encodeURIComponent(types)}`));
    const d = await r.json();

    const elements = d.elements || [];
    if (!elements.length) {
      body.innerHTML = `<div class="no-data"><span class="no-data-icon">🏢</span><span class="no-data-text">No points of interest found within 2km</span></div>`;
      setCardStatus('poi-status', 'None found', 'demo');
      return;
    }

    // Sort by distance
    const withDist = elements
      .filter(e => e.lat || e.center?.lat)
      .map(e => ({
        ...e,
        dist: haversine(loc.lat, loc.lng, e.lat || e.center?.lat, e.lon || e.center?.lon)
      }))
      .sort((a, b) => a.dist - b.dist);

    const icons = {
      bank: '🏦', atm: '🏧', restaurant: '🍴', cafe: '☕',
      hotel: '🏨', supermarket: '🛒', fuel: '⛽', charging_station: '⚡'
    };

    body.innerHTML = `
      <div style="font-size: 0.65rem; color: var(--text-2); margin-bottom: 8px;">
        Found ${elements.length} establishments within 2km:
      </div>
      <div class="poi-list" style="max-height: 240px; overflow-y: auto;">
        ${withDist.slice(0, 15).map(e => {
          const type = e.tags?.amenity || 'establishment';
          const icon = icons[type] || '🏢';
          const name = e.tags?.name || e.tags?.brand || type.replace('_', ' ');
          const desc = [e.tags?.cuisine, e.tags?.brand, e.tags?.operator].filter(Boolean).join(' · ');
          return `
            <div class="poi-item" style="padding: 6px; font-size: 0.72rem;">
              <span style="font-size: 1rem;">${icon}</span>
              <div class="poi-info">
                <span class="poi-name" style="font-weight: 500;">${name}</span>
                <span class="poi-addr" style="font-size: 0.58rem; color: var(--text-2);">${type.toUpperCase()} ${desc ? `(${desc})` : ''}</span>
              </div>
              <span class="poi-dist" style="font-size: 0.62rem; color: var(--accent-c); font-family: var(--text-mono);">${(e.dist * 1000).toFixed(0)}m</span>
            </div>
          `;
        }).join('')}
      </div>
    `;

    setCardStatus('poi-status', `${elements.length} POIs ✓`, 'ok');
  } catch (err) {
    console.error('[POI ERROR]', err);
    body.innerHTML = `<div class="no-data"><span class="no-data-icon">🏢</span><span class="no-data-text">POI data unavailable</span></div>`;
    setCardStatus('poi-status', 'Error', 'err');
  }
}

function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2)**2 + Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLon/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}
