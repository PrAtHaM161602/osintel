// ═══════════════════════════════════════════════════════
//  OSINTel — app.js  (Main Orchestrator)
// ═══════════════════════════════════════════════════════
import { initMap, updateMapLocation, addTowerMarkers, addPoliceMarkers, addWifiMarkers, addFlightMarkers, switchMapLayer } from './modules/map.js';
import { loadWeather }    from './modules/weather.js';
import { loadSatellite }  from './modules/satellite.js';
import { loadWindy }      from './modules/windy.js';
import { loadFlights }    from './modules/flights.js';
import { loadCellTowers } from './modules/cell-towers.js';
import { loadNews }       from './modules/news.js';
import { loadSocial }     from './modules/social.js';
import { loadPolice }     from './modules/police.js';
import { loadWifi }       from './modules/wifi.js';
import { loadLinkedIn }   from './modules/linkedin.js';
import { loadPeople }     from './modules/people.js';
import { loadPOI }        from './modules/poi.js';
import { loadWiki }       from './modules/wiki.js';
import { loadSecurity }   from './modules/security.js';
import { initImageInput } from './modules/image-input.js';

// ── Config ────────────────────────────────────────────
const PROXY = () => localStorage.getItem('proxy_url') || 'http://localhost:3001';
export const api = (path) => `${PROXY()}${path}`;

// ── State ─────────────────────────────────────────────
let currentLocation = null;
let scanInProgress  = false;

// ── DOM refs ──────────────────────────────────────────
const locationInput   = document.getElementById('location-input');
const scanBtn         = document.getElementById('scan-btn');
const hero            = document.getElementById('hero');
const dashboard       = document.getElementById('dashboard');
const locationBar     = document.getElementById('location-bar');
const newScanBtn      = document.getElementById('new-scan-btn');
const proxyStatus     = document.getElementById('proxy-status');
const scanStatus      = document.getElementById('scan-status');
const progressWrap    = document.getElementById('scan-progress-wrap');
const progressBar     = document.getElementById('scan-progress-bar');
const progressLabel   = document.getElementById('scan-progress-label');
const locDisplayName  = document.getElementById('loc-display-name');
const locDisplayCoords= document.getElementById('loc-display-coords');
const locCountry      = document.getElementById('loc-country');
const locTimezone     = document.getElementById('loc-timezone');
const locTimestamp    = document.getElementById('loc-timestamp');
const clearLocBtn     = document.getElementById('clear-location');
const settingsBtn     = document.getElementById('settings-btn');
const settingsClose   = document.getElementById('settings-close');
const settingsDrawer  = document.getElementById('settings-drawer');
const settingsOverlay = document.getElementById('settings-overlay');
const saveKeysBtn     = document.getElementById('save-keys-btn');
const windyLayerSel   = document.getElementById('windy-layer');

// ── Clock ─────────────────────────────────────────────
function updateClock() {
  document.getElementById('clock').textContent = new Date().toLocaleTimeString('en-GB', {
    hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit', timeZoneName: 'short'
  });
}
setInterval(updateClock, 1000);
updateClock();

// ── Matrix Background ──────────────────────────────────
(function matrixBg() {
  const canvas = document.getElementById('matrix-bg');
  const ctx    = canvas.getContext('2d');
  let cols, drops;
  const chars  = '01アイウエオカキクケコサシスセソタチツテトナニヌネノ';
  const resize = () => {
    canvas.width  = window.innerWidth;
    canvas.height = window.innerHeight;
    cols  = Math.floor(canvas.width / 14);
    drops = Array(cols).fill(1);
  };
  resize();
  window.addEventListener('resize', resize);
  const draw = () => {
    ctx.fillStyle = 'rgba(2,8,16,.05)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#00ff88';
    ctx.font = '12px monospace';
    drops.forEach((y, i) => {
      const c = chars[Math.floor(Math.random() * chars.length)];
      ctx.fillText(c, i * 14, y * 14);
      if (y * 14 > canvas.height && Math.random() > .975) drops[i] = 0;
      drops[i]++;
    });
  };
  setInterval(draw, 50);
})();

// ── Proxy Health Check ─────────────────────────────────
async function checkProxy() {
  try {
    const r = await fetch(`${PROXY()}/api/health`, { signal: AbortSignal.timeout(3000) });
    if (r.ok) {
      const d = await r.json();
      proxyStatus.textContent = '● PROXY ONLINE';
      proxyStatus.className   = 'pill pill--green';
      return d;
    }
  } catch {}
  proxyStatus.textContent = '● PROXY OFFLINE';
  proxyStatus.style.borderColor = 'rgba(255,56,96,.3)';
  proxyStatus.style.color = '#ff3860';
  return null;
}
checkProxy();
setInterval(checkProxy, 30000);

// ── Settings Drawer ────────────────────────────────────
settingsBtn.addEventListener('click', () => {
  settingsDrawer.classList.add('open');
  settingsOverlay.classList.add('open');
  loadSavedKeys();
});
[settingsClose, settingsOverlay].forEach(el =>
  el.addEventListener('click', () => {
    settingsDrawer.classList.remove('open');
    settingsOverlay.classList.remove('open');
  })
);
saveKeysBtn.addEventListener('click', () => {
  const map = {
    'k-weather': 'ow_key', 'k-news': 'news_key', 'k-rapid': 'rapid_key',
    'k-cellid': 'cell_key', 'k-wigle-name': 'wigle_name', 'k-wigle-token': 'wigle_token'
  };
  Object.entries(map).forEach(([id, key]) => {
    const v = document.getElementById(id).value.trim();
    if (v) localStorage.setItem(key, v);
  });
  const pu = document.getElementById('proxy-url-input').value.trim();
  if (pu) localStorage.setItem('proxy_url', pu);
  saveKeysBtn.textContent = '✅ Saved!';
  setTimeout(() => { saveKeysBtn.textContent = '💾 Save Keys'; }, 2000);
  settingsDrawer.classList.remove('open');
  settingsOverlay.classList.remove('open');
  checkProxy();
});
function loadSavedKeys() {
  const map = {
    'k-weather': 'ow_key', 'k-news': 'news_key', 'k-rapid': 'rapid_key',
    'k-cellid': 'cell_key', 'k-wigle-name': 'wigle_name', 'k-wigle-token': 'wigle_token'
  };
  Object.entries(map).forEach(([id, key]) => {
    const v = localStorage.getItem(key);
    if (v) document.getElementById(id).value = v;
  });
  const pu = localStorage.getItem('proxy_url');
  if (pu) document.getElementById('proxy-url-input').value = pu;
}

// ── Input Enable/Disable ───────────────────────────────
function syncScanBtn() {
  const v = locationInput.value.trim();
  scanBtn.disabled = !v || scanInProgress;
}
locationInput.addEventListener('input', syncScanBtn);
clearLocBtn.addEventListener('click', () => { locationInput.value = ''; syncScanBtn(); });

// ── Quick Examples ─────────────────────────────────────
document.querySelectorAll('.qe-btn').forEach(btn =>
  btn.addEventListener('click', () => {
    locationInput.value = btn.dataset.loc;
    syncScanBtn();
    locationInput.focus();
  })
);

// ── Enter key ─────────────────────────────────────────
locationInput.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !scanBtn.disabled) triggerScan();
});
scanBtn.addEventListener('click', triggerScan);

// ── Map layer controls ─────────────────────────────────
document.querySelectorAll('.layer-btn').forEach(btn =>
  btn.addEventListener('click', () => {
    document.querySelectorAll('.layer-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    switchMapLayer(btn.dataset.layer);
  })
);

// ── Windy layer switcher ───────────────────────────────
windyLayerSel?.addEventListener('change', () => {
  if (currentLocation) loadWindy(currentLocation, windyLayerSel.value);
});

// ── Progress helpers ───────────────────────────────────
let progressCount = 0;
const TOTAL_MODULES = 14;
export function reportProgress(label) {
  progressCount++;
  const pct = Math.round((progressCount / TOTAL_MODULES) * 100);
  progressBar.style.width = `${pct}%`;
  progressLabel.textContent = `[${progressCount}/${TOTAL_MODULES}] ${label}`;
  if (progressCount >= TOTAL_MODULES) {
    setTimeout(() => {
      progressWrap.hidden = true;
      scanStatus.textContent = '● SCAN COMPLETE';
      scanStatus.className   = 'pill pill--green';
    }, 1200);
  }
}

// ── Geocode ───────────────────────────────────────────
async function resolveLocation(query) {
  // Detect lat,lng format
  const coordMatch = query.match(/^(-?\d+\.?\d*)\s*,\s*(-?\d+\.?\d*)$/);
  if (coordMatch) {
    const lat = parseFloat(coordMatch[1]);
    const lng = parseFloat(coordMatch[2]);
    try {
      const r = await fetch(`${PROXY()}/api/reverse-geocode?lat=${lat}&lng=${lng}`);
      const d = await r.json();
      return {
        lat, lng,
        name: d.display_name?.split(',').slice(0,2).join(', ') || `${lat}, ${lng}`,
        country: d.address?.country || '',
        full: d
      };
    } catch {
      return { lat, lng, name: `${lat}, ${lng}`, country: '', full: null };
    }
  }
  // Text search
  const r = await fetch(`${PROXY()}/api/geocode?q=${encodeURIComponent(query)}`);
  const d = await r.json();
  if (!d?.length) throw new Error('Location not found — try a more specific name or lat,lng');
  const best = d[0];
  return {
    lat: parseFloat(best.lat),
    lng: parseFloat(best.lon),
    name: best.display_name?.split(',').slice(0,3).join(', '),
    country: best.address?.country || '',
    full: best
  };
}

// ── MAIN SCAN TRIGGER ──────────────────────────────────
async function triggerScan(locationOverride) {
  if (scanInProgress) return;
  
  let query = '';
  if (typeof locationOverride === 'string') {
    query = locationOverride.trim();
  } else if (locationOverride && typeof locationOverride === 'object' && locationOverride.lat !== undefined && locationOverride.lng !== undefined) {
    query = `${locationOverride.lat}, ${locationOverride.lng}`;
  } else {
    query = locationInput.value.trim();
  }
  
  if (!query) return;

  scanInProgress = true;
  progressCount  = 0;
  scanBtn.classList.add('scanning');
  scanBtn.disabled = true;
  scanStatus.textContent = '● SCANNING';
  scanStatus.className   = 'pill pill--blue pill--active';

  // Show progress bar
  progressWrap.hidden = false;
  progressBar.style.width = '0%';
  progressLabel.textContent = 'Resolving location...';

  try {
    const loc = await resolveLocation(query);
    currentLocation = loc;

    // Update location bar
    locDisplayName.textContent   = loc.name;
    locDisplayCoords.textContent = `${loc.lat.toFixed(5)}, ${loc.lng.toFixed(5)}`;
    locCountry.textContent       = `🌍 ${loc.country || 'Unknown'}`;
    locTimezone.textContent      = `🕐 UTC${new Date().toLocaleString('en', { timeZoneName:'short' }).match(/([A-Z]+[+-]?\d*)/g)?.at(-1) || ''}`;
    locTimestamp.textContent     = `🕐 ${new Date().toLocaleTimeString()}`;

    // Show dashboard, hide hero
    hero.style.display      = 'none';
    locationBar.hidden      = false;
    dashboard.hidden        = false;

    // Scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // Fire all modules in parallel
    await Promise.allSettled([
      initMap(loc).then(() => reportProgress('Map loaded')),
      loadWeather(loc).then(() => reportProgress('Weather loaded')),
      loadSatellite(loc).then(() => reportProgress('Satellite loaded')),
      loadWindy(loc, windyLayerSel?.value || 'wind').then(() => reportProgress('Windy loaded')),
      loadFlights(loc).then(() => reportProgress('Flights loaded')),
      loadCellTowers(loc).then((towers) => { addTowerMarkers(towers); reportProgress('Cell towers loaded'); }),
      loadNews(loc).then(() => reportProgress('News loaded')),
      loadSocial(loc).then(() => reportProgress('Social posts loaded')),
      loadPolice(loc).then((stations) => { addPoliceMarkers(stations); reportProgress('Police loaded'); }),
      loadWifi(loc).then((aps) => { addWifiMarkers(aps); reportProgress('WiFi networks loaded'); }),
      loadLinkedIn(loc).then(() => reportProgress('LinkedIn loaded')),
      loadPeople(loc).then(() => reportProgress('People intel loaded')),
      loadPOI(loc).then(() => reportProgress('POI loaded')),
      loadWiki(loc).then(() => reportProgress('Wikipedia loaded')),
    ]);

    loadSecurity(loc); // Non-blocking bonus module

  } catch (err) {
    console.error('[SCAN ERROR]', err);
    progressLabel.textContent = `Error: ${err.message}`;
    progressBar.style.background = 'var(--accent-r)';
    setTimeout(() => { progressWrap.hidden = true; }, 4000);
  }

  scanInProgress = false;
  scanBtn.classList.remove('scanning');
  syncScanBtn();
}

// ── New Scan ───────────────────────────────────────────
newScanBtn.addEventListener('click', () => {
  dashboard.hidden  = true;
  locationBar.hidden= true;
  hero.style.display= '';
  locationInput.value = '';
  syncScanBtn();
  currentLocation = null;
  progressWrap.hidden = true;
  scanStatus.textContent = '● STANDBY';
  scanStatus.className   = 'pill pill--blue';
  window.scrollTo({ top: 0 });
});

// ── Image Input Module ─────────────────────────────────
initImageInput((coords) => {
  locationInput.value = `${coords.lat}, ${coords.lng}`;
  syncScanBtn();
  triggerScan();
});

// ── Export helpers ─────────────────────────────────────
export function setCardStatus(id, text, cls = '') {
  const el = document.getElementById(id);
  if (el) { el.textContent = text; el.className = `card-status ${cls}`; }
}
