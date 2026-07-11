import { setCardStatus, api } from '../app.js';

export async function loadPeople(loc) {
  const body = document.getElementById('people-body');
  setCardStatus('people-status', 'Searching profiles...', '');

  const shortName = loc.name.split(',')[0].trim();
  const encodedLoc = encodeURIComponent(shortName);

  // 1. Fetch real LinkedIn correlations using LangSearch API
  let realPeopleHtml = '';
  try {
    const r = await fetch(api(`/api/langsearch?query=site:linkedin.com/in"${shortName}"`));
    const d = await r.json();

    if (d.data?.webPages?.value?.length > 0) {
      const linkedInResults = d.data.webPages.value.slice(0, 3).map(p => {
        // e.g. "Horatio Clare - London, England..."
        const cleanName = p.name.split('-')[0].split('|')[0].trim();
        // Clean up snippet whitespace
        const cleanSnippet = p.snippet.replace(/\n+/g, ' ').substring(0, 120) + '...';
        return { name: cleanName, snippet: cleanSnippet, url: p.url };
      });

      realPeopleHtml = `
        <div style="font-size: 0.65rem; color: var(--accent-c); font-weight: bold; margin-bottom: 8px;">
          <span style="color: var(--accent-g)">●</span> Live LinkedIn Correlations
        </div>
        <div class="people-list">
          ${linkedInResults.map(p => {
        const initials = p.name.split(' ').slice(0, 2).map(n => n[0]).join('').toUpperCase() || '?';
        return `
            <div class="person-item" style="padding-bottom: 12px; margin-bottom: 8px;">
              <div class="person-header">
                <div class="person-avatar">${initials}</div>
                <div>
                  <span class="person-name">${p.name}</span>
                  <div class="person-sources" style="margin-top: 2px;">
                    <span class="person-source-tag">LinkedIn</span>
                  </div>
                </div>
              </div>
              <div style="font-size: 0.65rem; color: var(--text-2); margin-top: 6px; line-height: 1.3; text-transform: lowercase;">
                ${p.snippet}
              </div>
              <div class="person-links" style="margin-top: 8px;">
                <a href="${p.url}" class="person-link" target="_blank" rel="noopener">View Profile ↗</a>
              </div>
            </div>
          `}).join('')}
        </div>
        <hr style="border: 0; border-top: 1px solid var(--border-color); margin: 16px 0;">
      `;
    }
  } catch (err) {
    console.error('[PEOPLE] Langsearch API failed:', err);
  }

  // 2. Generate actionable Google Dorks for deeper manual OSINT
  const dorkCategories = [
    {
      title: 'Professional Profiles (LinkedIn)',
      description: 'Find employees, contractors, and executives associated with this location.',
      dork: `site:linkedin.com/in "${shortName}`,
      link: `https://www.google.com/search?q=site:linkedin.com/in+${encodedLoc}`
    },
    {
      title: 'Public Documents & Directories',
      description: 'Discover exposed PDF, Excel, or CSV files containing staff lists or contact info.',
      dork: `"${shortName}" (inurl:staff OR inurl:employees) (ext:pdf OR ext:xls OR ext:csv)`,
      link: `https://www.google.com/search?q=${encodedLoc}+(inurl:staff+OR+inurl:employees)+(ext:pdf+OR+ext:xls+OR+ext:csv)`
    },
    {
      title: 'Resumes & CVs',
      description: 'Locate uploaded resumes mentioning this location to find personnel.',
      dork: `"${shortName}" (intitle:resume OR intitle:cv) -job`,
      link: `https://www.google.com/search?q=${encodedLoc}+(intitle:resume+OR+intitle:cv)+-job`
    }
  ];

  body.innerHTML = `
    ${realPeopleHtml}
    <div style="font-size: 0.65rem; color: var(--text-2); margin-bottom: 8px;">
      Actionable Google Dorks tailored for: <span style="color: var(--accent-g)">${shortName}</span>
    </div>
    <div class="people-list">
      ${dorkCategories.map(d => `
        <div class="person-item" style="padding-bottom: 12px; margin-bottom: 8px;">
          <div class="person-header" style="margin-bottom: 4px;">
            <div><span class="person-name" style="color: var(--accent-g);">${d.title}</span></div>
          </div>
          <div style="font-size: 0.65rem; color: var(--text-2); line-height: 1.3; margin-bottom: 8px;">
            ${d.description}
          </div>
          <div style="background: var(--bg-1); padding: 6px 8px; border-radius: 4px; border: 1px solid var(--border-color); font-family: monospace; font-size: 0.6rem; color: var(--accent-c); margin-bottom: 8px; word-break: break-all;">
            ${d.dork}
          </div>
          <div class="person-links" style="margin-top: 0;">
            <a href="${d.link}" class="person-link" target="_blank" rel="noopener">Execute Google Dork ↗</a>
          </div>
        </div>
      `).join('')}
    </div>
  `;

  setCardStatus('people-status', '✓ Correlation Ready', 'ok');
}
