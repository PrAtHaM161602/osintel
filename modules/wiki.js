// modules/wiki.js — Wikipedia intelligence summaries
import { api, setCardStatus } from '../app.js';

export async function loadWiki(loc) {
  const body = document.getElementById('wiki-body');
  setCardStatus('wiki-status', 'Loading...', '');

  const shortName = loc.name.split(',')[0].trim();

  try {
    const r = await fetch(api(`/api/wiki?location=${encodeURIComponent(shortName)}`));
    if (!r.ok) throw new Error('Wiki page not found');
    const d = await r.json();

    body.innerHTML = `
      <div class="wiki-content">
        ${d.thumbnail ? `<img class="wiki-thumb" src="${d.thumbnail.source}" alt="" />` : ''}
        <div style="font-weight: bold; font-size: 0.85rem; color: var(--accent-g); font-family: var(--text-display);">
          ${d.title}
        </div>
        <p class="wiki-extract" style="font-size: 0.72rem; line-height: 1.5; color: var(--text-1);">
          ${d.extract}
        </p>
        <a class="wiki-link" href="${d.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${encodeURIComponent(d.title)}`}" target="_blank" rel="noopener">
          📖 Read full Wikipedia dossier ↗
        </a>
      </div>
    `;

    setCardStatus('wiki-status', '✓ Intel Loaded', 'ok');
  } catch (err) {
    console.error('[WIKI ERROR]', err);
    body.innerHTML = `
      <div class="no-data">
        <span class="no-data-icon">📖</span>
        <span class="no-data-text">No direct Wikipedia dossier found for "${shortName}"</span>
        <a class="wiki-link" style="margin-top: 8px;" href="https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(shortName)}" target="_blank" rel="noopener">
          Search Wikipedia Archives ↗
        </a>
      </div>
    `;
    setCardStatus('wiki-status', 'Unavailable', 'demo');
  }
}
