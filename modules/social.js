// modules/social.js — Instagram location posts via RapidAPI
import { api, setCardStatus } from '../app.js';

export async function loadSocial(loc) {
  const body = document.getElementById('social-body');
  setCardStatus('social-status', 'Loading...', '');

  const shortName = loc.name.split(',')[0].trim();

  body.innerHTML = `
    <div class="social-search-form">
      <input type="text" class="social-search-input" id="ig-search-input" 
             placeholder="Search Instagram location..." value="${shortName}" />
      <button class="social-search-btn" id="ig-search-btn">Search</button>
    </div>
    <div id="ig-results"><div class="skeleton-loader" style="height:160px"></div></div>
  `;

  document.getElementById('ig-search-btn').addEventListener('click', () => {
    const q = document.getElementById('ig-search-input').value.trim();
    if (q) searchInstagram(q);
  });

  // Auto-search on load
  await searchInstagram(shortName);
}

async function searchInstagram(query) {
  const resultsEl = document.getElementById('ig-results');
  if (!resultsEl) return;
  resultsEl.innerHTML = '<div class="skeleton-loader" style="height:160px"></div>';

  try {
    const r = await fetch(api(`/api/social/instagram?location_name=${encodeURIComponent(query)}`));
    const d = await r.json();

    if (d.error && d.demo) {
      const msg = d.message?.includes('403') ? '⚠ RapidAPI: Not Subscribed to API' : (d.message || '⚠ API Error');
      renderDemoInstagram(resultsEl, query, msg);
      setCardStatus('social-status', 'Demo mode', 'demo');
      return;
    }

    const locations = d.data?.items || d.search_result || d.items || (Array.isArray(d.data) ? d.data : []);
    if (!locations.length) {
      renderDemoInstagram(resultsEl, query, '⚠ No matching locations found · Showing demo');
      setCardStatus('social-status', 'Demo', 'demo');
      return;
    }

    // Aggregate posts from up to 4 locations concurrently for a rich, varied feed
    const promises = locations.slice(0, 4).map(async (loc) => {
      const locId = loc?.location?.pk || loc?.id;
      if (!locId) return [];
      try {
        const r = await fetch(api(`/api/social/instagram?location_id=${locId}`));
        const d = await r.json();
        const posts = d.data?.items || d.items || [];
        // Tag each post with its specific location name
        posts.forEach(p => p._locName = loc?.name || loc?.short_name || query);
        return posts;
      } catch { return []; }
    });

    const results = await Promise.all(promises);
    const allPosts = results.flat().filter(Boolean);

    if (!allPosts.length) {
      renderDemoInstagram(resultsEl, query, '⚠ No posts found for this area · Showing demo');
      setCardStatus('social-status', 'Demo', 'demo');
      return;
    }

    // Shuffle array for variety (Fisher-Yates)
    for (let i = allPosts.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [allPosts[i], allPosts[j]] = [allPosts[j], allPosts[i]];
    }

    // Remove duplicates based on post ID
    const uniquePosts = [];
    const seen = new Set();
    for (const p of allPosts) {
      const id = p.id || p.pk;
      if (!seen.has(id)) {
        seen.add(id);
        uniquePosts.push(p);
      }
    }

    renderInstagramGrid(resultsEl, uniquePosts, query);
    setCardStatus('social-status', `${uniquePosts.length} posts ✓`, 'ok');
  } catch (err) {
    console.error('[SOCIAL]', err);
    renderDemoInstagram(resultsEl, query);
    setCardStatus('social-status', 'Demo', 'demo');
  }
}

async function fetchLocationPosts(el, locationId, name) {
  try {
    const r = await fetch(api(`/api/social/instagram?location_id=${locationId}`));
    const d = await r.json();
    const posts = d.data?.items || d.items || [];

    if (!posts.length) return false;

    renderInstagramGrid(el, posts, name);
    setCardStatus('social-status', `${posts.length} posts ✓`, 'ok');
    return true;
  } catch {
    return false;
  }
}

function renderInstagramGrid(el, posts, name) {
  el.innerHTML = `
    <div style="margin-bottom:8px;font-size:.62rem;color:var(--text-2)">
      📍 Posts tagged at: <span style="color:var(--accent-g)">${name}</span>
    </div>
    <div class="social-grid">
      ${posts.slice(0, 9).map(p => {
        const img = p.thumbnail_url || p.image_versions2?.candidates?.[0]?.url || p.display_url || '';
        const caption = p.caption?.text || p.edge_media_to_caption?.edges?.[0]?.node?.text || '';
        const likes = p.like_count || p.edge_liked_by?.count || 0;
        const locName = p._locName || name;
        return `
        <div class="social-post" onclick="window.open('https://www.instagram.com/p/${p.code || p.shortcode}/', '_blank')">
          ${img ? `<img src="${img}" alt="" loading="lazy" />` : '<div style="width:100%;height:100%;background:var(--bg-3);display:flex;align-items:center;justify-content:center;font-size:2rem">📸</div>'}
          <div class="social-post-overlay">
            <div style="font-size:0.6rem; color:var(--accent-g); margin-bottom: 2px;">📍 ${locName}</div>
            <div style="display:flex;gap:6px;align-items:center">
              <span style="font-size:.7rem; white-space:nowrap;">❤️ ${likes.toLocaleString()}</span>
              <span class="social-post-caption">${caption}</span>
            </div>
          </div>
        </div>
      `}).join('')}
    </div>
    <div style="margin-top:8px;text-align:center">
      <a href="https://www.instagram.com/explore/locations/${posts[0]?.location?.pk || ''}/" target="_blank"
         style="font-size:.62rem;color:var(--accent-c);text-decoration:none">
        View all on Instagram ↗
      </a>
    </div>
  `;
}

function renderDemoInstagram(el, location, msg = '⚠ Add RapidAPI key for live Instagram data · Showing demo') {
  // Generate plausible demo posts
  const hashtags = ['#travel', '#photography', '#explore', '#nature', '#city', '#street'];
  const demoUsers = ['traveler_xyz', 'photo_explorer', 'world_lens', 'urban_shots', 'city_vibes', 'street_eye'];

  el.innerHTML = `
    <div style="margin-bottom:8px;font-size:.62rem;color:var(--accent-y)">
      ${msg}
    </div>
    <div style="margin-bottom:8px;font-size:.62rem;color:var(--text-2)">
      📍 Posts tagged at: <span style="color:var(--accent-g)">${location}</span>
    </div>
    <div class="social-grid">
      ${Array.from({length: 9}, (_, i) => `
        <div class="social-post">
          <div style="width:100%;height:100%;background:linear-gradient(135deg, hsl(${i*40},30%,12%) 0%, hsl(${i*40+30},20%,8%) 100%);display:flex;align-items:center;justify-content:center;font-size:1.5rem">
            ${['🏙️','🌆','🏛️','🌉','🏞️','🌃','🏢','🌇','🗺️'][i]}
          </div>
          <div class="social-post-overlay">
            <span class="social-post-caption">📍 ${location} ${hashtags[i % hashtags.length]} @${demoUsers[i % demoUsers.length]}</span>
          </div>
        </div>
      `).join('')}
    </div>
    <div style="margin-top:8px;text-align:center">
      <a href="https://www.instagram.com/explore/tags/${encodeURIComponent(location.replace(/\s+/g,''))}/" target="_blank"
         style="font-size:.62rem;color:var(--accent-c);text-decoration:none">
        Search #${location.replace(/\s+/g,'')} on Instagram ↗
      </a>
    </div>
  `;
}
