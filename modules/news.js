// modules/news.js — NewsAPI live feed with sentiment + video embeds
import { api, setCardStatus } from '../app.js';

const POSITIVE_WORDS = ['win', 'growth', 'success', 'open', 'launch', 'celebrate', 'record', 'best', 'improve'];
const NEGATIVE_WORDS = ['crime', 'attack', 'fire', 'death', 'flood', 'arrest', 'robbery', 'accident', 'shooting', 'explosion'];

function sentiment(title = '') {
  const t = title.toLowerCase();
  const pos = POSITIVE_WORDS.some(w => t.includes(w));
  const neg = NEGATIVE_WORDS.some(w => t.includes(w));
  if (neg) return { cls: 'neg', label: '⚠ ALERT' };
  if (pos) return { cls: 'pos', label: '✓ POSITIVE' };
  return { cls: 'neu', label: 'NEUTRAL' };
}

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60)  return `${mins}m ago`;
  if (mins < 1440) return `${Math.floor(mins/60)}h ago`;
  return `${Math.floor(mins/1440)}d ago`;
}

export async function loadNews(loc) {
  const body = document.getElementById('news-body');
  setCardStatus('news-status', 'Loading...', '');

  // Extract short location name for better search results
  const shortName = loc.name.split(',')[0].trim();

  try {
    const r = await fetch(api(`/api/news?location=${encodeURIComponent(shortName)}`));
    const d = await r.json();

    if (d.error) throw new Error(d.error);
    const articles = d.articles?.filter(a => a.title && a.title !== '[Removed]') || [];

    if (!articles.length) {
      body.innerHTML = `<div class="no-data"><span class="no-data-icon">📰</span><span class="no-data-text">No news found for "${shortName}"</span></div>`;
      setCardStatus('news-status', 'No results', 'demo');
      return;
    }

    const hasBadSentiment = articles.some(a => sentiment(a.title).cls === 'neg');

    body.innerHTML = `
      <div style="display:flex;gap:8px;align-items:center;margin-bottom:10px;flex-wrap:wrap">
        <span style="font-family:var(--text-mono);font-size:.65rem;color:var(--accent-g)">${articles.length} articles found</span>
        ${hasBadSentiment ? '<span style="font-size:.62rem;padding:2px 8px;background:rgba(255,56,96,.1);color:var(--accent-r);border:1px solid rgba(255,56,96,.25);border-radius:3px">⚠ SECURITY EVENTS DETECTED</span>' : ''}
      </div>
      <div class="news-list">
        ${articles.slice(0, 12).map(a => {
          const s = sentiment(a.title);
          return `
          <a class="news-item" href="${a.url}" target="_blank" rel="noopener">
            <img class="news-thumb"
              src="${a.urlToImage || 'data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 64 48%22><rect fill=%22%230c1328%22 width=%2264%22 height=%2248%22/><text x=%2232%22 y=%2228%22 text-anchor=%22middle%22 fill=%22%236b7280%22 font-size=%2220%22>📰</text></svg>'}"
              alt="" loading="lazy"
              onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 64 48%22><rect fill=%22%230c1328%22 width=%2264%22 height=%2248%22/><text x=%2232%22 y=%2228%22 text-anchor=%22middle%22 fill=%22%236b7280%22 font-size=%2220%22>📰</text></svg>'"
            />
            <div class="news-content">
              <span class="news-title">${a.title}</span>
              <div class="news-meta">
                <span class="news-source">${a.source?.name || 'Unknown'}</span>
                <span class="news-date">${timeAgo(a.publishedAt)}</span>
                <span class="news-sentiment ${s.cls}">${s.label}</span>
              </div>
            </div>
          </a>
        `}).join('')}
      </div>
    `;

    setCardStatus('news-status', `${articles.length} articles ✓`, 'ok');
  } catch (err) {
    console.error('[NEWS]', err);
    body.innerHTML = `<div class="no-data"><span class="no-data-icon">📰</span><span class="no-data-text">News unavailable</span><span class="no-data-sub">${err.message}</span></div>`;
    setCardStatus('news-status', 'Error', 'err');
  }
}
