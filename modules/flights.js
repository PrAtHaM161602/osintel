// modules/flights.js — ADS-B live flight radar + FlightRadar24 embed
import { api, setCardStatus } from '../app.js';
import { addFlightMarkers } from './map.js';

export async function loadFlights(loc) {
  const body = document.getElementById('flights-body');
  setCardStatus('flights-status', 'Loading...', '');

  // Primary: ADS-B Exchange via proxy
  try {
    const r = await fetch(api(`/api/flights?lat=${loc.lat}&lng=${loc.lng}&radius=25`));
    const d = await r.json();

    if (d.demo || d.error) throw new Error(d.error || 'demo');

    const aircraft = d.aircraft || d.ac || [];
    addFlightMarkers(aircraft);
    renderFlightList(body, aircraft);
    setCardStatus('flights-status', `${aircraft.length} aircraft ✓`, 'ok');
    return aircraft;
  } catch {
    // Fallback: FR24 widget iframe
    renderFlightRadarEmbed(body, loc);
    setCardStatus('flights-status', '✓ FR24 Live', 'ok');
    return [];
  }
}

function renderFlightList(body, aircraft) {
  if (!aircraft.length) {
    body.innerHTML = `<div class="no-data"><span class="no-data-icon">✈️</span><span class="no-data-text">No aircraft in range</span></div>`;
    return;
  }

  const top = aircraft.slice(0, 12);
  body.innerHTML = `
    <div style="margin-bottom:8px;display:flex;gap:6px;align-items:center">
      <span style="font-family:var(--text-mono);font-size:.65rem;color:var(--accent-g)">${aircraft.length} aircraft within 25nm</span>
    </div>
    <div class="flights-list">
      ${top.map(f => `
        <div class="flight-item">
          <span class="flight-callsign">${(f.flight || f.r || '???').trim()}</span>
          <div class="flight-details">
            <span class="flight-route">${f.orig_iata || '???'} → ${f.dest_iata || '???'} &nbsp;|&nbsp; ${f.t || f.category || '—'}</span>
            <span class="flight-meta">Spd: ${f.gs || 0}kts &nbsp; Hdg: ${f.track || 0}° &nbsp; Sqk: ${f.squawk || '—'}</span>
          </div>
          <span class="flight-alt">${(f.alt_baro || 0).toLocaleString()}ft</span>
        </div>
      `).join('')}
    </div>
  `;
}

function renderFlightRadarEmbed(body, loc) {
  const lat = loc.lat.toFixed(2);
  const lng = loc.lng.toFixed(2);
  body.innerHTML = `
    <iframe
      src="https://www.flightradar24.com/simple_index.php?lat=${lat}&lon=${lng}&z=9"
      style="width:100%;height:100%;min-height:200px;border:none;border-radius:4px"
      loading="lazy"
      allowfullscreen
      title="FlightRadar24 Live Flights"
    ></iframe>
    <div style="font-size:.6rem;color:var(--text-2);margin-top:4px;text-align:center">
      Powered by FlightRadar24 · Add RapidAPI key for JSON data
    </div>
  `;
}
