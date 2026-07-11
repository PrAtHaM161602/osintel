// modules/police.js — Overpass API: police stations, fire, hospital, embassy
import { api, setCardStatus } from '../app.js';

const AMENITY_ICONS = {
  police:    { icon: '🚔', label: 'Police Station', color: 'var(--accent-r)' },
  fire_station: { icon: '🚒', label: 'Fire Station', color: '#ff6600' },
  hospital:  { icon: '🏥', label: 'Hospital', color: '#00d4ff' },
  embassy:   { icon: '🏛️', label: 'Embassy', color: '#ffcc00' },
  courthouse:{ icon: '⚖️', label: 'Courthouse', color: '#9b6fff' },
  prison:    { icon: '🔒', label: 'Prison/Detention', color: '#ff3860' },
};

function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2)**2 + Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLon/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}

export async function loadPolice(loc) {
  const body = document.getElementById('police-body');
  setCardStatus('police-status', 'Loading...', '');

  const types = 'police,fire_station,hospital,embassy,courthouse,prison';

  try {
    const r = await fetch(api(`/api/overpass?lat=${loc.lat}&lng=${loc.lng}&radius=10000&types=${encodeURIComponent(types)}`));
    const d = await r.json();

    const elements = d.elements || [];
    if (!elements.length) {
      body.innerHTML = `<div class="no-data"><span class="no-data-icon">🚔</span><span class="no-data-text">No facilities found in 10km radius</span></div>`;
      setCardStatus('police-status', 'None found', 'demo');
      return elements;
    }

    // Sort by distance
    const withDist = elements
      .filter(e => e.lat || e.center?.lat)
      .map(e => ({
        ...e,
        dist: haversine(loc.lat, loc.lng, e.lat || e.center?.lat, e.lon || e.center?.lon)
      }))
      .sort((a, b) => a.dist - b.dist);

    // Group by type
    const byType = {};
    withDist.forEach(e => {
      const t = e.tags?.amenity || 'unknown';
      if (!byType[t]) byType[t] = [];
      byType[t].push(e);
    });

    body.innerHTML = `
      <div style="margin-bottom:10px;display:flex;gap:6px;flex-wrap:wrap">
        ${Object.entries(byType).map(([t, items]) => {
          const meta = AMENITY_ICONS[t] || { icon: '🏢', label: t };
          return `<span style="font-size:.62rem;font-family:var(--text-mono);padding:3px 8px;background:rgba(255,255,255,.04);border:1px solid var(--border);border-radius:3px;color:var(--text-1)">
            ${meta.icon} ${items.length} ${meta.label}
          </span>`;
        }).join('')}
      </div>
      <div class="poi-list">
        ${withDist.slice(0, 12).map(e => {
          const t = e.tags?.amenity || 'other';
          const meta = AMENITY_ICONS[t] || { icon: '🏢', label: t };
          const name = e.tags?.name || e.tags?.['name:en'] || meta.label;
          const addr = [e.tags?.['addr:street'], e.tags?.['addr:city']].filter(Boolean).join(', ');
          const phone = e.tags?.phone || e.tags?.['contact:phone'] || '';
          return `
          <div class="poi-item">
            <span class="poi-icon">${meta.icon}</span>
            <div class="poi-info">
              <span class="poi-name" style="color:${meta.color || 'var(--text-0)'}">${name}</span>
              ${addr ? `<span class="poi-addr">${addr}</span>` : ''}
              ${phone ? `<span class="poi-addr" style="color:var(--accent-c)">📞 ${phone}</span>` : ''}
            </div>
            <span class="poi-dist">${e.dist.toFixed(1)}km</span>
          </div>
        `}).join('')}
      </div>
    `;

    setCardStatus('police-status', `${withDist.length} facilities ✓`, 'ok');
    return withDist;
  } catch (err) {
    console.error('[POLICE]', err);
    body.innerHTML = `<div class="no-data"><span class="no-data-icon">🚔</span><span class="no-data-text">Emergency services unavailable</span><span class="no-data-sub">${err.message}</span></div>`;
    setCardStatus('police-status', 'Error', 'err');
    return [];
  }
}
