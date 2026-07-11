// modules/weather.js — OpenWeatherMap live weather + AQI + forecast
import { api, setCardStatus } from '../app.js';

const WX_ICONS = {
  '01': '☀️', '02': '🌤️', '03': '🌥️', '04': '☁️',
  '09': '🌧️', '10': '🌦️', '11': '⛈️', '13': '❄️', '50': '🌫️'
};
const AQI_LABELS = ['', 'Good', 'Fair', 'Moderate', 'Poor', 'Very Poor'];
const AQI_COLORS = ['', '#00ff88', '#ffcc00', '#ff9900', '#ff3860', '#cc00ff'];

function wxIcon(code) {
  return WX_ICONS[code?.slice(0, 2)] || '🌡️';
}

function formatTime(ts) {
  return new Date(ts * 1000).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
}

export async function loadWeather(loc) {
  const body = document.getElementById('weather-body');
  setCardStatus('weather-status', 'Loading...', '');

  try {
    const r = await fetch(api(`/api/weather?lat=${loc.lat}&lng=${loc.lng}`));
    const d = await r.json();

    if (d.error) throw new Error(d.error);

    const { current, forecast, air } = d;
    const aqi = air?.list?.[0]?.main?.aqi;
    const aqiPct = aqi ? ((aqi / 5) * 100) : 0;
    const forecastItems = forecast?.list?.slice(0, 5) || [];

    body.innerHTML = `
      <div class="weather-current">
        <span class="weather-icon-big">${wxIcon(current.weather[0]?.icon)}</span>
        <div>
          <div class="weather-temp">${Math.round(current.main.temp)}<sup>°C</sup></div>
          <div class="weather-desc">${current.weather[0]?.description}</div>
          <div class="weather-city">${current.name}</div>
        </div>
        <div style="margin-left:auto;text-align:right">
          <div style="font-size:.65rem;color:var(--text-2)">Feels like</div>
          <div style="font-family:var(--text-mono);color:var(--accent-c)">${Math.round(current.main.feels_like)}°C</div>
        </div>
      </div>

      <div class="weather-meta">
        <div class="weather-meta-item">
          <span class="weather-meta-label">Humidity</span>
          <span class="weather-meta-value">${current.main.humidity}%</span>
        </div>
        <div class="weather-meta-item">
          <span class="weather-meta-label">Wind</span>
          <span class="weather-meta-value">${Math.round(current.wind.speed * 3.6)} km/h</span>
        </div>
        <div class="weather-meta-item">
          <span class="weather-meta-label">Visibility</span>
          <span class="weather-meta-value">${((current.visibility || 0) / 1000).toFixed(1)} km</span>
        </div>
        <div class="weather-meta-item">
          <span class="weather-meta-label">Pressure</span>
          <span class="weather-meta-value">${current.main.pressure} hPa</span>
        </div>
        <div class="weather-meta-item">
          <span class="weather-meta-label">Sunrise</span>
          <span class="weather-meta-value">${formatTime(current.sys.sunrise)}</span>
        </div>
        <div class="weather-meta-item">
          <span class="weather-meta-label">Sunset</span>
          <span class="weather-meta-value">${formatTime(current.sys.sunset)}</span>
        </div>
      </div>

      ${aqi ? `
      <div class="aqi-bar">
        <span class="aqi-label" style="color:var(--text-2);font-size:.6rem">AQI</span>
        <div class="aqi-track">
          <div class="aqi-fill" style="width:${aqiPct}%;background:${AQI_COLORS[aqi]}"></div>
        </div>
        <span class="aqi-val" style="color:${AQI_COLORS[aqi]}">${AQI_LABELS[aqi]}</span>
      </div>
      ` : ''}

      <div class="forecast-row">
        ${forecastItems.map(f => `
          <div class="forecast-item">
            <span class="forecast-time">${formatTime(f.dt)}</span>
            <span class="forecast-icon">${wxIcon(f.weather[0]?.icon)}</span>
            <span class="forecast-temp">${Math.round(f.main.temp)}°</span>
          </div>
        `).join('')}
      </div>
    `;

    setCardStatus('weather-status', `${Math.round(current.main.temp)}°C ✓`, 'ok');
  } catch (err) {
    console.error('[WEATHER]', err);
    body.innerHTML = `<div class="no-data"><span class="no-data-icon">🌡️</span><span class="no-data-text">Weather unavailable</span><span class="no-data-sub">${err.message}</span></div>`;
    setCardStatus('weather-status', 'Error', 'err');
  }
}
