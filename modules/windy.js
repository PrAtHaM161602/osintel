// modules/windy.js — Windy.com live weather heatmap embed
import { setCardStatus } from '../app.js';

export async function loadWindy(loc, layer = 'wind') {
  const body = document.getElementById('windy-body');
  setCardStatus('windy-status', 'Loading...', '');

  const lat  = loc.lat.toFixed(4);
  const lng  = loc.lng.toFixed(4);
  const zoom = 8;

  const windyUrl = `https://embed.windy.com/embed2.html?lat=${lat}&lon=${lng}&detailLat=${lat}&detailLon=${lng}&width=100%&height=100%&zoom=${zoom}&level=surface&overlay=${layer}&product=ecmwf&menu=&message=true&marker=true&calendar=now&pressure=&type=map&location=coordinates&detail=&metricWind=km%2Fh&metricTemp=%C2%B0C&radarRange=-1`;
  const webcamUrl = `https://www.windy.com/-Webcams/webcams?${lat},${lng},11`;

  body.innerHTML = `
    <div style="display:flex; justify-content:flex-end; margin-bottom: 8px;">
      <a href="${webcamUrl}" target="_blank" rel="noopener" style="display:flex;align-items:center;gap:6px;padding:6px 10px;background:var(--bg-2);border:1px solid var(--border);border-radius:4px;text-decoration:none;color:var(--text-0);font-size:.7rem;transition:all .2s">
        📷 View Live Webcams (Windy) <span style="font-size:.6rem;color:var(--accent-c)">↗</span>
      </a>
    </div>
    <iframe
      src="${windyUrl}"
      class="windy-frame"
      style="width:100%;height:100%;min-height:300px;border:none"
      loading="lazy"
      allowfullscreen
      title="Windy Live Weather Map"
    ></iframe>
  `;

  setCardStatus('windy-status', `✓ ${layer.toUpperCase()}`, 'ok');
}
