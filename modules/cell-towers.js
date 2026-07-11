// modules/cell-towers.js — OpenCellID via proxy
import { api, setCardStatus } from '../app.js';

const MNC_MAP = {
  '0': 'BT', '1': 'EE', '2': 'O2', '10': 'O2', '15': 'Vodafone', '20': '3',
  '30': 'T-Mobile', '260': 'T-Mobile', '1': 'AT&T', '410': 'AT&T',
};

function operatorName(mnc) {
  return MNC_MAP[String(mnc)] || `MNC-${mnc}`;
}

export async function loadCellTowers(loc) {
  const body = document.getElementById('towers-body');
  setCardStatus('towers-status', 'Loading...', '');

  try {
    const r = await fetch(api(`/api/celltowers?lat=${loc.lat}&lng=${loc.lng}`));
    const d = await r.json();

    // Proxy always returns { cells: [...], demo?: true, note?: string }
    const towers = Array.isArray(d.cells) ? d.cells : [];
    const isDemo = !!d.demo;

    if (!towers.length) {
      body.innerHTML = `<div class="no-data"><span class="no-data-icon">📡</span><span class="no-data-text">No towers found in 5km radius</span></div>`;
      setCardStatus('towers-status', 'None found', 'demo');
      return [];
    }

    // Group by network
    const byNet = {};
    towers.forEach(t => {
      const key = `${t.mcc}-${t.mnc}`;
      byNet[key] = (byNet[key] || 0) + 1;
    });

    body.innerHTML = `
      ${isDemo ? '<div style="font-size:.62rem;color:var(--accent-y);margin-bottom:8px">⚠ Demo data — add OpenCellID API key for live data</div>' : ''}
      <div class="tower-count-badge">📡 ${towers.length} towers found within 5km</div>
      <div style="margin-bottom:10px;display:flex;gap:6px;flex-wrap:wrap">
        ${Object.entries(byNet).map(([net, count]) => `
          <span style="font-size:.62rem;font-family:var(--text-mono);padding:3px 8px;background:rgba(0,212,255,.08);border:1px solid rgba(0,212,255,.2);border-radius:3px;color:var(--accent-c)">
            ${net}: ${count}
          </span>
        `).join('')}
      </div>
      <div class="tower-list">
        ${towers.slice(0, 10).map((t, i) => {
          const dist = haversine(loc.lat, loc.lng, t.lat, t.lon || t.lng);
          return `
          <div class="tower-item">
            <span class="tower-icon">📡</span>
            <div class="tower-info">
              <span class="tower-id">LAC:${t.lac} · Cell:${t.cellid}</span>
              <span class="tower-net">MCC:${t.mcc} MNC:${t.mnc} · ${operatorName(t.mnc)}</span>
            </div>
            <div style="text-align:right">
              <div class="tower-range">~${t.range || '?'}m</div>
              <div style="font-size:.58rem;color:var(--text-2)">${dist.toFixed(2)}km away</div>
            </div>
          </div>
        `}).join('')}
      </div>

      <div style="margin-top:10px">
        <a href="https://opencellid.org/#zoom=14&lat=${loc.lat}&lon=${loc.lng}" target="_blank"
           style="font-size:.62rem;color:var(--accent-c);text-decoration:none">
          🌐 View on OpenCellID ↗
        </a>
      </div>
    `;

    setCardStatus('towers-status', `${towers.length} towers ✓`, isDemo ? 'demo' : 'ok');
    return towers;
  } catch (err) {
    console.error('[CELL TOWERS]', err);
    body.innerHTML = `<div class="no-data"><span class="no-data-icon">📡</span><span class="no-data-text">Cell tower data unavailable</span><span class="no-data-sub">${err.message}</span></div>`;
    setCardStatus('towers-status', 'Error', 'err');
    return [];
  }
}

function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2)**2 + Math.cos(lat1 * Math.PI/180) * Math.cos(lat2 * Math.PI/180) * Math.sin(dLon/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}
