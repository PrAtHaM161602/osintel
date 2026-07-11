// modules/wifi.js — WiGLE wireless network database
import { api, setCardStatus } from '../app.js';

function encClass(enc = '') {
  const e = enc.toUpperCase();
  if (e.includes('WPA2') || e.includes('WPA3')) return 'wpa2';
  if (e.includes('WPA'))  return 'wpa';
  if (e === 'NONE' || e === 'OPEN') return 'open';
  return 'other';
}

function signalBars(rssi) {
  if (!rssi || rssi < -90) return '▂___';
  if (rssi < -75) return '▂▄__';
  if (rssi < -60) return '▂▄▆_';
  return '▂▄▆█';
}

export async function loadWifi(loc) {
  const body = document.getElementById('wifi-body');
  setCardStatus('wifi-status', 'Loading...', '');

  try {
    const r = await fetch(api(`/api/wifi?lat=${loc.lat}&lng=${loc.lng}`));
    const d = await r.json();

    let rawNetworks = d.wifi || [];
    let isDemo = false;
    let note = '';

    if (d.error && d.demo) {
      isDemo = true;
      note = '⚠ Combain API Error · Showing simulated';
      rawNetworks = generateDemoWifiList(loc);
    } else if (rawNetworks.length === 0) {
      isDemo = true;
      note = '⚠ No live networks in Combain DB · Showing simulated';
      rawNetworks = generateDemoWifiList(loc);
    }

    // Normalize Combain properties to the format expected by our UI and leaflet map
    const networks = rawNetworks.map(n => {
      const isDetailed = n.lat !== undefined && n.lon !== undefined;
      return {
        ssid: n.ssid || '‹hidden›',
        encryption: n.security || 'WPA2',
        qos: n.signal || -75,
        trilat: isDetailed ? parseFloat(n.lat) : parseFloat(loc.lat) + (Math.random() - 0.5) * 0.0016,
        trilong: isDetailed ? parseFloat(n.lon) : parseFloat(loc.lng) + (Math.random() - 0.5) * 0.0016,
        lastupdt: new Date().toISOString().split('T')[0],
        detailed: isDetailed
      };
    });

    renderWifiList(body, networks, networks.length, loc, note);
    setCardStatus('wifi-status', isDemo ? 'Simulated' : `${networks.length} APs ✓`, isDemo ? 'demo' : 'ok');
    return networks;
  } catch (err) {
    console.error('[WIFI]', err);
    const networks = generateDemoWifiList(loc).map(n => ({
      ssid: n.ssid || '‹hidden›',
      encryption: n.security || 'WPA2',
      qos: n.signal || -75,
      trilat: parseFloat(loc.lat) + (Math.random() - 0.5) * 0.0016,
      trilong: parseFloat(loc.lng) + (Math.random() - 0.5) * 0.0016,
      lastupdt: new Date().toISOString().split('T')[0],
      detailed: false
    }));
    renderWifiList(body, networks, networks.length, loc, '⚠ Network error · Showing simulated');
    setCardStatus('wifi-status', 'Simulated', 'demo');
    return networks;
  }
}

function generateDemoWifiList(loc) {
  const shortName = loc.name.split(',')[0].trim().replace(/[\s,]+/g, '-');
  return [
    { ssid: `${shortName}-Guest`, security: 'WPA2', signal: -58 },
    { ssid: 'SFR-Wifi-Public', security: 'OPEN', signal: -78 },
    { ssid: `${shortName}-Internal`, security: 'WPA2', signal: -64 },
    { ssid: 'FreeWifi_Secure', security: 'WPA2', signal: -70 },
    { ssid: 'DIRECT-Printer-WiFi', security: 'WPA', signal: -82 },
    { ssid: 'Linksys_5G_Network', security: 'WPA2', signal: -74 },
    { ssid: 'FREE_WIFI_ZONE', security: 'OPEN', signal: -80 },
    { ssid: 'Netgear-Office-AP', security: 'WPA2', signal: -85 }
  ];
}

function renderWifiList(body, networks, total, loc, note = '') {
  const encStats = { wpa2: 0, wpa: 0, open: 0, other: 0 };
  networks.forEach(n => encStats[encClass(n.encryption)]++);

  body.innerHTML = `
    ${note ? `<div style="margin-bottom:8px;font-size:.62rem;color:var(--accent-y)">${note}</div>` : ''}
    <div style="margin-bottom:10px">
      <div style="font-family:var(--text-mono);font-size:.65rem;color:var(--accent-g);margin-bottom:6px">${total?.toLocaleString() || networks.length} networks in Combain database</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <span style="font-size:.6rem;padding:2px 6px;background:rgba(0,255,136,.08);border:1px solid rgba(0,255,136,.2);border-radius:3px;color:var(--accent-g)">WPA2: ${encStats.wpa2}</span>
        <span style="font-size:.6rem;padding:2px 6px;background:rgba(255,204,0,.08);border:1px solid rgba(255,204,0,.2);border-radius:3px;color:var(--accent-y)">WPA: ${encStats.wpa}</span>
        <span style="font-size:.6rem;padding:2px 6px;background:rgba(255,56,96,.08);border:1px solid rgba(255,56,96,.2);border-radius:3px;color:var(--accent-r)">OPEN: ${encStats.open}</span>
      </div>
    </div>
    <div class="wifi-list">
      ${networks.slice(0, 15).map(n => `
        <div class="wifi-item">
          <span class="wifi-bars" style="font-family:var(--text-mono);font-size:.8rem;color:${n.encryption?.includes('WPA') ? 'var(--accent-g)' : 'var(--accent-r)'}">
            ${signalBars(n.qos)}
          </span>
          <span class="wifi-ssid" style="display:flex;align-items:center;gap:4px">
            ${n.ssid || '‹hidden›'}
            ${n.detailed ? `<span style="font-family:var(--text-mono);font-size:.55rem;padding:1px 4px;background:rgba(0,212,255,.1);border:1px solid rgba(0,212,255,.3);color:var(--accent-c);border-radius:3px;line-height:1">🎯 DETAILED</span>` : ''}
          </span>
          <span class="wifi-enc ${encClass(n.encryption)}">${n.encryption || '?'}</span>
          <span class="wifi-date">${n.lastupdt?.split(' ')[0] || '?'}</span>
        </div>
      `).join('')}
    </div>
    <div style="margin-top:8px">
      <a href="https://combain.com/" target="_blank"
         style="font-size:.62rem;color:var(--accent-c);text-decoration:none">
        🌐 Combain Positioning Database ↗
      </a>
    </div>
  `;
}

function renderDemoWifi(body, loc, msg = '⚠ Add WiGLE API credentials for live data · Showing demo') {
  const demoNets = [
    { ssid: 'DIRECT-CafeWifi', enc: 'WPA2', bars: '▂▄▆█' },
    { ssid: 'Xfinity_Public', enc: 'WPA2', bars: '▂▄▆_' },
    { ssid: 'ATT-WiFi-Hotspot', enc: 'WPA', bars: '▂▄__' },
    { ssid: 'TP-Link_2024', enc: 'WPA2', bars: '▂▄▆█' },
    { ssid: '‹hidden network›', enc: 'WPA2', bars: '▂▄▆_' },
    { ssid: 'FREE_WIFI_HERE', enc: 'OPEN', bars: '▂▄__' },
    { ssid: 'Netgear_Office', enc: 'WPA2', bars: '▂___' },
    { ssid: 'AndroidAP_5G', enc: 'WPA2', bars: '▂▄▆█' },
    { ssid: 'Linksys-Corp', enc: 'WPA', bars: '▂▄__' },
    { ssid: 'ASUS_RT-AX88U', enc: 'WPA2', bars: '▂▄▆_' },
  ];

  body.innerHTML = `
    <div style="margin-bottom:8px;font-size:.62rem;color:var(--accent-y)">${msg}</div>
    <div style="font-family:var(--text-mono);font-size:.65rem;color:var(--text-2);margin-bottom:8px">
      Wireless networks near ${loc?.name?.split(',')[0] || 'location'}:
    </div>
    <div class="wifi-list">
      ${demoNets.map(n => {
        const cls = n.enc === 'OPEN' ? 'open' : n.enc === 'WPA2' ? 'wpa2' : 'wpa';
        const col = n.enc === 'OPEN' ? 'var(--accent-r)' : 'var(--accent-g)';
        return `
        <div class="wifi-item">
          <span style="font-family:var(--text-mono);font-size:.75rem;color:${col}">${n.bars}</span>
          <span class="wifi-ssid">${n.ssid}</span>
          <span class="wifi-enc ${cls}">${n.enc}</span>
          <span class="wifi-date">2025-01</span>
        </div>
      `}).join('')}
    </div>
    <div style="margin-top:8px">
      <a href="https://wigle.net/" target="_blank" style="font-size:.62rem;color:var(--accent-c);text-decoration:none">
        🌐 WiGLE Wardriving Database ↗
      </a>
    </div>
  `;
}
