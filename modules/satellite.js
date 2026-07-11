// modules/satellite.js — Live ISS position + astronauts + satellite pass predictions
import { api, setCardStatus } from '../app.js';

let issIntervalId = null;

export async function loadSatellite(loc) {
  const body = document.getElementById('satellite-body');
  setCardStatus('sat-status', 'Fetching orbit data...', '');

  // Stop any previous polling interval
  if (issIntervalId) { clearInterval(issIntervalId); issIntervalId = null; }

  body.innerHTML = `<div class="skeleton-loader" style="height:100%;min-height:200px"></div>`;

  try {
    const [issData, passData] = await Promise.all([
      fetch(api('/api/iss')).then(r => r.json()),
      fetch(api(`/api/satpasses?lat=${loc.lat}&lng=${loc.lng}`)).then(r => r.json())
    ]);

    renderSatelliteCard(body, loc, issData, passData);

    // Live-update ISS position every 5s
    issIntervalId = setInterval(async () => {
      try {
        const fresh = await fetch(api('/api/iss')).then(r => r.json());
        updateISSPosition(fresh.position);
      } catch { /* silent */ }
    }, 5000);

    setCardStatus('sat-status', '● LIVE', 'ok');
  } catch (err) {
    console.error('[SATELLITE]', err);
    body.innerHTML = renderFallback(loc);
    setCardStatus('sat-status', 'Partial', 'demo');
  }
}

function renderSatelliteCard(body, loc, issData, passData) {
  const pos      = issData.position || {};
  const people   = issData.astronauts?.people || [];
  const passes   = passData.response || [];

  const distKm   = haversine(loc.lat, loc.lng, pos.latitude || 0, pos.longitude || 0);
  const distToIss = Math.sqrt(distKm ** 2 + ((pos.altitude || 420)) ** 2); // slant range approx

  const issDeg = pos.visibility === 'daylight' ? '☀️ Daylight' : '🌙 Eclipsed';

  body.innerHTML = `
    <!-- ISS Live Position Banner -->
    <div style="background:linear-gradient(135deg,rgba(0,255,136,.06),rgba(0,212,255,.04));border:1px solid rgba(0,255,136,.2);border-radius:6px;padding:10px;margin-bottom:10px">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
        <span style="font-size:1.4rem">🛸</span>
        <div>
          <div style="font-family:var(--text-display);font-size:.75rem;color:var(--accent-g);letter-spacing:.06em">ISS — LIVE POSITION</div>
          <div style="font-size:.6rem;color:var(--text-2);display:flex;align-items:center;gap:4px">
            <span id="iss-live-dot" style="width:6px;height:6px;background:var(--accent-g);border-radius:50%;display:inline-block;animation:pulse-green 1s infinite"></span>
            Updating every 5 seconds
          </div>
        </div>
        <div style="margin-left:auto;text-align:right">
          <div style="font-size:.58rem;color:var(--text-2)">Distance from ${loc.name.split(',')[0]}</div>
          <div style="font-family:var(--text-mono);font-size:.75rem;color:var(--accent-c)">${Math.round(distToIss).toLocaleString()} km</div>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px">
        <div style="background:rgba(0,0,0,.3);border:1px solid var(--border);border-radius:4px;padding:6px;text-align:center">
          <div style="font-size:.55rem;color:var(--text-2);text-transform:uppercase;letter-spacing:.04em">Latitude</div>
          <div id="iss-lat" style="font-family:var(--text-mono);font-size:.72rem;color:var(--accent-g)">${(pos.latitude||0).toFixed(3)}°</div>
        </div>
        <div style="background:rgba(0,0,0,.3);border:1px solid var(--border);border-radius:4px;padding:6px;text-align:center">
          <div style="font-size:.55rem;color:var(--text-2);text-transform:uppercase;letter-spacing:.04em">Longitude</div>
          <div id="iss-lng" style="font-family:var(--text-mono);font-size:.72rem;color:var(--accent-g)">${(pos.longitude||0).toFixed(3)}°</div>
        </div>
        <div style="background:rgba(0,0,0,.3);border:1px solid var(--border);border-radius:4px;padding:6px;text-align:center">
          <div style="font-size:.55rem;color:var(--text-2);text-transform:uppercase;letter-spacing:.04em">Altitude</div>
          <div id="iss-alt" style="font-family:var(--text-mono);font-size:.72rem;color:var(--accent-c)">${Math.round(pos.altitude||420)} km</div>
        </div>
        <div style="background:rgba(0,0,0,.3);border:1px solid var(--border);border-radius:4px;padding:6px;text-align:center">
          <div style="font-size:.55rem;color:var(--text-2);text-transform:uppercase;letter-spacing:.04em">Speed</div>
          <div id="iss-vel" style="font-family:var(--text-mono);font-size:.72rem;color:var(--accent-c)">${Math.round(pos.velocity||27600).toLocaleString()} km/h</div>
        </div>
        <div style="background:rgba(0,0,0,.3);border:1px solid var(--border);border-radius:4px;padding:6px;text-align:center">
          <div style="font-size:.55rem;color:var(--text-2);text-transform:uppercase;letter-spacing:.04em">Status</div>
          <div style="font-family:var(--text-mono);font-size:.65rem;color:var(--accent-y)">${issDeg}</div>
        </div>
        <div style="background:rgba(0,0,0,.3);border:1px solid var(--border);border-radius:4px;padding:6px;text-align:center">
          <div style="font-size:.55rem;color:var(--text-2);text-transform:uppercase;letter-spacing:.04em">Footprint</div>
          <div style="font-family:var(--text-mono);font-size:.72rem;color:var(--text-1)">${Math.round(pos.footprint||4500)} km</div>
        </div>
      </div>
    </div>

    <!-- Crew on board -->
    ${people.length ? `
    <div style="margin-bottom:10px">
      <div style="font-size:.62rem;color:var(--text-2);margin-bottom:6px;text-transform:uppercase;letter-spacing:.06em">🧑‍🚀 Crew Currently in Space (${people.length})</div>
      <div style="display:flex;flex-wrap:wrap;gap:4px">
        ${people.slice(0,6).map(p => `
          <div style="background:rgba(123,47,255,.1);border:1px solid rgba(123,47,255,.25);border-radius:4px;padding:4px 8px;display:flex;align-items:center;gap:4px">
            <span style="font-size:.7rem">🧑‍🚀</span>
            <div>
              <div style="font-size:.65rem;color:var(--text-0)">${p.name}</div>
              <div style="font-size:.55rem;color:var(--text-2)">${p.craft}</div>
            </div>
          </div>
        `).join('')}
      </div>
    </div>
    ` : ''}

    <!-- ISS Pass predictions -->
    ${passes.length ? `
    <div>
      <div style="font-size:.62rem;color:var(--text-2);margin-bottom:6px;text-transform:uppercase;letter-spacing:.06em">
        📡 Next ISS Passes over ${loc.name.split(',')[0]}
      </div>
      <div style="display:flex;flex-direction:column;gap:4px">
        ${passes.map((p, i) => {
          const rise = new Date(p.risetime * 1000);
          return `
          <div style="display:flex;align-items:center;gap:8px;padding:5px 8px;background:var(--bg-2);border:1px solid var(--border);border-radius:4px">
            <span style="font-size:.7rem;color:var(--accent-c);font-family:var(--text-mono);width:14px">${i + 1}</span>
            <div style="flex:1">
              <div style="font-size:.65rem;color:var(--text-0)">${rise.toLocaleString('en-GB', {weekday:'short',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}</div>
              <div style="font-size:.58rem;color:var(--text-2)">Duration: ${Math.floor(p.duration / 60)}m ${p.duration % 60}s</div>
            </div>
            <div style="text-align:right">
              <div style="font-size:.6rem;color:var(--accent-g);font-family:var(--text-mono)">${p.duration > 300 ? '⭐ LONG' : p.duration > 120 ? 'VISIBLE' : 'SHORT'}</div>
            </div>
          </div>
        `}).join('')}
      </div>
    </div>
    ` : `
    <div style="padding:8px;background:rgba(255,204,0,.04);border:1px solid rgba(255,204,0,.15);border-radius:4px">
      <div style="font-size:.62rem;color:var(--accent-y)">⚠ Pass prediction unavailable</div>
      <a href="https://www.n2yo.com/passes/?s=25544&a=1&lat=${loc.lat}&lng=${loc.lng}" target="_blank"
         style="font-size:.62rem;color:var(--accent-c);text-decoration:none;display:block;margin-top:4px">
        View ISS passes on N2YO ↗
      </a>
    </div>
    `}

    <!-- External links -->
    <div style="margin-top:10px;display:flex;gap:6px;flex-wrap:wrap">
      <a href="https://www.n2yo.com/?s=25544" target="_blank"
         style="font-size:.6rem;color:var(--accent-c);padding:4px 10px;border:1px solid rgba(0,212,255,.25);border-radius:4px;text-decoration:none">🛸 N2YO Tracker</a>
      <a href="https://www.heavens-above.com/AllSats.aspx?lat=${loc.lat}&lng=${loc.lng}&loc=${encodeURIComponent(loc.name.split(',')[0])}&alt=0&tz=UTC" target="_blank"
         style="font-size:.6rem;color:var(--accent-c);padding:4px 10px;border:1px solid rgba(0,212,255,.25);border-radius:4px;text-decoration:none">🌐 Heavens Above</a>
      <a href="https://celestrak.org/SOCRATES/" target="_blank"
         style="font-size:.6rem;color:var(--text-2);padding:4px 10px;border:1px solid var(--border);border-radius:4px;text-decoration:none">Celestrak</a>
    </div>
  `;
}

function updateISSPosition(pos) {
  if (!pos) return;
  const lat = document.getElementById('iss-lat');
  const lng = document.getElementById('iss-lng');
  const alt = document.getElementById('iss-alt');
  const vel = document.getElementById('iss-vel');
  if (lat) lat.textContent = `${(pos.latitude||0).toFixed(3)}°`;
  if (lng) lng.textContent = `${(pos.longitude||0).toFixed(3)}°`;
  if (alt) alt.textContent = `${Math.round(pos.altitude||420)} km`;
  if (vel) vel.textContent = `${Math.round(pos.velocity||27600).toLocaleString()} km/h`;
}

function renderFallback(loc) {
  return `
    <div style="display:flex;flex-direction:column;gap:8px">
      <div style="font-size:.68rem;color:var(--accent-y)">⚠ Live orbit data unavailable — external links:</div>
      <a href="https://www.n2yo.com/passes/?s=25544&a=1&lat=${loc.lat}&lng=${loc.lng}" target="_blank"
         style="display:block;padding:10px;background:var(--bg-2);border:1px solid var(--border);border-radius:6px;text-decoration:none;color:var(--text-0);font-size:.72rem">
        🛸 ISS Passes over ${loc.name.split(',')[0]} — N2YO ↗
      </a>
      <a href="https://www.heavens-above.com/AllSats.aspx?lat=${loc.lat}&lng=${loc.lng}&loc=Target&alt=0&tz=UTC" target="_blank"
         style="display:block;padding:10px;background:var(--bg-2);border:1px solid var(--border);border-radius:6px;text-decoration:none;color:var(--text-0);font-size:.72rem">
        🌐 All Visible Satellites — Heavens Above ↗
      </a>
    </div>
  `;
}

function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2)**2 + Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLon/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}
