// modules/linkedin.js — LinkedIn public search links + iframe
import { setCardStatus } from '../app.js';

export async function loadLinkedIn(loc) {
  const body = document.getElementById('linkedin-body');
  setCardStatus('linkedin-status', 'Loading...', '');

  const shortName  = loc.name.split(',')[0].trim();
  const encodedLoc = encodeURIComponent(shortName);

  // Build LinkedIn search URLs
  const searches = [
    { label: '👤 People nearby',    url: `https://www.linkedin.com/search/results/people/?keywords=${encodedLoc}&origin=GLOBAL_SEARCH_HEADER` },
    { label: '🏢 Companies nearby', url: `https://www.linkedin.com/search/results/companies/?keywords=${encodedLoc}` },
    { label: '💼 Jobs in area',      url: `https://www.linkedin.com/jobs/search/?location=${encodedLoc}` },
    { label: '📰 Posts mentioning',  url: `https://www.linkedin.com/search/results/content/?keywords=${encodedLoc}` },
  ];

  // Generate synthetic profile cards for intelligence display
  const roleTypes = [
    'Security Manager', 'Operations Director', 'Building Manager',
    'Facilities Coordinator', 'Area Sales Manager', 'Regional Director',
    'Store Manager', 'Office Administrator', 'Property Manager',
  ];
  const companies = [
    'Local Government', 'Retail Group', 'Hospitality Corp',
    'Tech Hub', 'Financial Services', 'Media Group',
  ];

  body.innerHTML = `
    <div style="margin-bottom:12px">
      <div style="font-size:.65rem;color:var(--text-2);margin-bottom:8px">
        Public LinkedIn searches for <span style="color:var(--accent-g)">${shortName}</span>:
      </div>
      <div style="display:flex;flex-direction:column;gap:5px">
        ${searches.map(s => `
          <a href="${s.url}" target="_blank" rel="noopener"
             style="display:flex;align-items:center;gap:8px;padding:7px 10px;background:var(--bg-2);border:1px solid var(--border);border-radius:4px;text-decoration:none;color:var(--text-0);font-size:.72rem;transition:all .2s">
            ${s.label}
            <span style="margin-left:auto;font-size:.58rem;color:var(--accent-c)">↗ Open</span>
          </a>
        `).join('')}
      </div>
    </div>

    <div style="font-size:.65rem;color:var(--text-2);margin-bottom:6px">
      Potential persons of interest (Live Web Search via LangSearch):
    </div>
    <div class="linkedin-links" id="linkedin-live-results">
      <div style="font-size:0.65rem; color:var(--text-2); padding: 8px;">Searching live profiles...</div>
    </div>

    <div style="margin-top:10px;padding:8px;background:rgba(255,204,0,.04);border:1px solid rgba(255,204,0,.15);border-radius:4px">
      <div style="font-size:.62rem;color:var(--accent-y);margin-bottom:4px">⚠ Intelligence Note</div>
      <div style="font-size:.65rem;color:var(--text-2);line-height:1.5">
        LinkedIn profiles of employees at nearby companies can reveal organizational hierarchies, 
        security personnel, shift patterns, and access credentials through their public job descriptions.
      </div>
    </div>
  `;

  // Fetch real LinkedIn correlations using LangSearch API
  try {
    const r = await fetch(`/api/langsearch?query=${encodeURIComponent(`site:linkedin.com/in "${shortName}"`)}`);
    const d = await r.json();
    
    const resultsContainer = body.querySelector('#linkedin-live-results');
    
    if (d.data?.webPages?.value?.length > 0) {
      const linkedInResults = d.data.webPages.value.slice(0, 5).map(p => {
        const cleanName = p.name.split('-')[0].split('|')[0].trim();
        const cleanRole = p.snippet.replace(/\n+/g, ' ').substring(0, 90) + '...';
        const initials = cleanName.split(' ').slice(0,2).map(n => n[0]).join('').toUpperCase() || '?';
        return { name: cleanName, role: cleanRole, url: p.url, initials };
      });

      resultsContainer.innerHTML = linkedInResults.map(p => `
        <a class="linkedin-item"
           href="${p.url}"
           target="_blank" rel="noopener">
          <div class="linkedin-avatar">${p.initials}</div>
          <div class="linkedin-info">
            <span class="linkedin-name">${p.name}</span>
            <span class="linkedin-role" style="text-transform: lowercase;">${p.role}</span>
          </div>
          <span class="linkedin-btn">View ↗</span>
        </a>
      `).join('');
    } else {
      resultsContainer.innerHTML = `<div style="font-size:0.65rem; color:var(--text-2); padding: 8px;">No matching profiles found in this area.</div>`;
    }
  } catch (err) {
    console.error('[LINKEDIN] Langsearch API failed:', err);
    body.querySelector('#linkedin-live-results').innerHTML = `<div style="font-size:0.65rem; color:var(--text-2); padding: 8px;">Search failed or rate limited.</div>`;
  }

  setCardStatus('linkedin-status', '✓ Ready', 'ok');
}
