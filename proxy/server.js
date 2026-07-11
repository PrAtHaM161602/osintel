require('dotenv').config();
const { GoogleGenAI } = require("@google/genai");
const express = require('express');
const cors = require('cors');
const axios = require('axios');
const NodeCache = require('node-cache');

const app = express();
const cache = new NodeCache({ stdTTL: 300 }); // 5 min cache
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
// ─── HELPERS ─────────────────────────────────────────────────────────────────
function cached(key, fn, ttl = 300) {
  const hit = cache.get(key);
  if (hit) return Promise.resolve(hit);
  return fn().then(data => { cache.set(key, data, ttl); return data; });
}

function apiError(res, msg, err) {
  console.error(`[PROXY ERROR] ${msg}:`, err?.message || err);
  res.status(500).json({ error: msg, detail: err?.message });
}

app.post('/api/ai', async (req, res) => {
  const imageBase64 = req.body.imagePath;
  if (!imageBase64) {
    res.json({ location: "null" });
    return;
  }

  const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, '');

  const gemini_api_key = process.env.GOOGLE_API_KEY;
  const ai = new GoogleGenAI({ apiKey: gemini_api_key });

  const prompt =
    "Identify the specific place, landmark, or location shown in this image. " +
    "Respond with ONLY the name of the place — no descriptions, no sentences, " +
    "no punctuation, no extra words. If you cannot identify it confidently, " +
    "respond with exactly: Unknown";

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: [
      { text: prompt },
      {
        inlineData: {
          data: base64Data,
          mimeType: "image/jpeg"
        }
      },
    ],
  });
  // console.log(response.text);
  res.json({ location: response.text });
});
// ─── GEOCODING — OpenStreetMap Nominatim ─────────────────────────────────────
app.get('/api/geocode', async (req, res) => {
  const { q } = req.query;
  if (!q) return res.status(400).json({ error: 'Missing query param: q' });
  try {
    const key = `geocode:${q}`;
    const data = await cached(key, () =>
      axios.get('https://nominatim.openstreetmap.org/search', {
        params: { q, format: 'json', limit: 1, addressdetails: 1 },
        headers: { 'User-Agent': 'OSINTel/1.0' }
      }).then(r => r.data)
    );
    res.json(data);
  } catch (err) { apiError(res, 'Geocoding failed', err); }
});

// ─── REVERSE GEOCODING ───────────────────────────────────────────────────────
app.get('/api/reverse-geocode', async (req, res) => {
  const { lat, lng } = req.query;
  if (!lat || !lng) return res.status(400).json({ error: 'Missing lat/lng' });
  try {
    const key = `revgeo:${lat},${lng}`;
    const data = await cached(key, () =>
      axios.get('https://nominatim.openstreetmap.org/reverse', {
        params: { lat, lon: lng, format: 'json', addressdetails: 1 },
        headers: { 'User-Agent': 'OSINTel/1.0' }
      }).then(r => r.data)
    );
    res.json(data);
  } catch (err) { apiError(res, 'Reverse geocoding failed', err); }
});

// ─── WEATHER — OpenWeatherMap ─────────────────────────────────────────────────
app.get('/api/weather', async (req, res) => {
  const { lat, lng } = req.query;
  const apiKey = process.env.OPENWEATHER_API_KEY;
  if (!apiKey) return res.status(503).json({ error: 'OPENWEATHER_API_KEY not configured', demo: true });
  if (!lat || !lng) return res.status(400).json({ error: 'Missing lat/lng' });
  try {
    const key = `weather:${lat},${lng}`;
    const data = await cached(key, async () => {
      const [current, forecast, air] = await Promise.all([
        axios.get('https://api.openweathermap.org/data/2.5/weather', {
          params: { lat, lon: lng, appid: apiKey, units: 'metric' }
        }).then(r => r.data),
        axios.get('https://api.openweathermap.org/data/2.5/forecast', {
          params: { lat, lon: lng, appid: apiKey, units: 'metric', cnt: 8 }
        }).then(r => r.data),
        axios.get('https://api.openweathermap.org/data/2.5/air_pollution', {
          params: { lat, lon: lng, appid: apiKey }
        }).then(r => r.data).catch(() => null)
      ]);
      return { current, forecast, air };
    });
    res.json(data);
  } catch (err) { apiError(res, 'Weather fetch failed', err); }
});

// ─── NEWS — NewsAPI ───────────────────────────────────────────────────────────
app.get('/api/news', async (req, res) => {
  const { location } = req.query;
  const apiKey = process.env.NEWS_API_KEY;
  if (!apiKey) return res.status(503).json({ error: 'NEWS_API_KEY not configured', demo: true });
  if (!location) return res.status(400).json({ error: 'Missing location param' });
  try {
    const key = `news:${location}`;
    const data = await cached(key, () =>
      axios.get('https://newsapi.org/v2/everything', {
        params: {
          q: `"${location}"`,
          sortBy: 'publishedAt',
          pageSize: 20,
          language: 'en',
          apiKey
        }
      }).then(r => r.data), 600
    );
    res.json(data);
  } catch (err) { apiError(res, 'News fetch failed', err); }
});

// ─── INSTAGRAM LOCATION POSTS — via RapidAPI (instagram-scraper-20251) ───
app.get('/api/social/instagram', async (req, res) => {
  const { location_id, location_name } = req.query;
  const apiKey = process.env.RAPID_API_KEY;
  if (!apiKey) return res.status(503).json({ error: 'RAPID_API_KEY not configured', demo: true });
  try {
    if (!location_id && location_name) {
      const searchRes = await axios.get('https://instagram-scraper-20251.p.rapidapi.com/searchlocation/', {
        params: { keyword: location_name },
        headers: {
          'X-RapidAPI-Key': apiKey,
          'X-RapidAPI-Host': 'instagram-scraper-20251.p.rapidapi.com'
        }
      });
      return res.json(searchRes.data);
    }
    if (location_id) {
      const postsRes = await axios.get('https://instagram-scraper-20251.p.rapidapi.com/locationposts/', {
        params: { location_id },
        headers: {
          'X-RapidAPI-Key': apiKey,
          'X-RapidAPI-Host': 'instagram-scraper-20251.p.rapidapi.com'
        }
      });
      return res.json(postsRes.data);
    }
  } catch (err) {
    console.warn('[PROXY WARN] Instagram API failed:', err.message, err.response?.status);
    res.json({
      demo: true,
      error: true,
      reason: 'api_error',
      message: err.response ? `HTTP ${err.response.status}` : err.message,
      data: []
    });
  }
});

// ─── OVERPASS — Nearby POI (Police, Hospitals, etc.) ─────────────────────
app.get('/api/overpass', async (req, res) => {
  const { lat, lng, radius = 5000, types = 'police' } = req.query;
  if (!lat || !lng) return res.status(400).json({ error: 'Missing lat/lng' });

  // Build regex filter for amenities, e.g. "^(police|hospital)$"
  const amenityFilter = types.split(',').map(t => t.trim()).join('|');
  const query = `[out:json][timeout:25];(node["amenity"~"^(${amenityFilter})$"](around:${radius},${lat},${lng});way["amenity"~"^(${amenityFilter})$"](around:${radius},${lat},${lng}););out body;>;out skel qt;`;

  try {
    const cacheKey = `overpass:${lat},${lng},${radius},${types}`;
    const data = await cached(cacheKey, async () => {
      // Try primary Overpass mirror first, fall back to secondary
      const mirrors = [
        'https://overpass-api.de/api/interpreter',
        'https://overpass.kumi.systems/api/interpreter',
        'https://maps.mail.ru/osm/tools/overpass/api/interpreter'
      ];
      for (const mirror of mirrors) {
        try {
          const r = await axios.post(mirror, `data=${encodeURIComponent(query)}`, {
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded',
              'User-Agent': 'OSINTel/1.0 (contact@example.com)'
            },
            timeout: 20000
          });
          return r.data;
        } catch (e) {
          console.warn(`[OVERPASS] Mirror ${mirror} failed: ${e.message}, trying next...`);
        }
      }
      throw new Error('All Overpass mirrors failed');
    });
    res.json(data);
  } catch (err) { apiError(res, 'Overpass query failed', err); }
});

// ─── COMBAIN — WiFi Networks ──────────────────────────────────────────────────
app.get('/api/wifi', async (req, res) => {
  const { lat, lng } = req.query;
  const apiKey = process.env.COMBAIN_API_KEY || process.env.COMBION_API_KEY;
  if (!apiKey) return res.status(503).json({ error: 'Combain credentials not configured', demo: true });
  if (!lat || !lng) return res.status(400).json({ error: 'Missing lat/lng' });
  try {
    const key = `combain:${lat},${lng}`;
    const data = await cached(key, async () => {
      const mainRes = await axios.get('https://apiv2.combain.com/reverse', {
        params: { key: apiKey, lat, lon: lng },
        headers: { 'User-Agent': 'OSINTel/1.0' }
      }).then(r => r.data);

      const wifiList = mainRes.wifi || [];
      if (wifiList.length > 0) {
        // Fetch detailed coordinates for the first 3 access points
        const detailedWifi = await Promise.all(
          wifiList.slice(0, 3).map(async (w) => {
            if (!w.bssid) return w;
            try {
              const detailRes = await axios.get('https://apiv2.combain.com/search', {
                params: { key: apiKey, q: w.bssid },
                headers: { 'User-Agent': 'OSINTel/1.0' }
              }).then(r => r.data);
              const match = detailRes.results?.[0];
              if (match) {
                return {
                  ...w,
                  lat: match.lat,
                  lon: match.lon || match.lng,
                  accuracy: match.accuracy
                };
              }
            } catch (e) {
              console.warn(`[PROXY WARN] Search details failed for BSSID ${w.bssid}:`, e.message);
            }
            return w;
          })
        );

        // Merge details back into the main list
        detailedWifi.forEach((detailed, idx) => {
          wifiList[idx] = detailed;
        });
      }

      return mainRes;
    });
    res.json(data);
  } catch (err) {
    console.warn('[PROXY WARN] Combain failed:', err.message);
    res.json({
      demo: true,
      error: true,
      reason: 'api_error',
      message: err.message
    });
  }
});

// ─── OPENCELLID — Cell Towers via proxy ──────────────────────────────────────
app.get('/api/celltowers', async (req, res) => {
  const { lat, lng } = req.query;
  const apiKey = process.env.OPENCELLID_API_KEY;
  if (!lat || !lng) return res.status(400).json({ error: 'Missing lat/lng' });

  // No API key → always demo
  if (!apiKey) {
    return res.json({ demo: true, cells: generateDemoCellTowers(parseFloat(lat), parseFloat(lng)) });
  }

  const latF = parseFloat(lat);
  const lngF = parseFloat(lng);
  const delta = 0.009; // ~1km radius (BBOX within OpenCellID 4,000,000 sq m limit)
  // OpenCellID BBOX order: lat_min,lon_min,lat_max,lon_max
  const BBOX = `${latF - delta},${lngF - delta},${latF + delta},${lngF + delta}`;

  try {
    const cacheKey = `cell:${lat},${lng}`;
    const data = await cached(cacheKey, () =>
      axios.get('https://opencellid.org/cell/getInArea', {
        params: { key: apiKey, BBOX, format: 'json', limit: 50 },
        headers: { 'User-Agent': 'OSINTel/1.0' },
        timeout: 10000
      }).then(r => r.data)
    );

    // If live API returned 0 cells, supplement with demo so UI is never blank
    const liveCells = data.cells || [];
    if (liveCells.length === 0) {
      return res.json({
        demo: true,
        note: 'No live towers in OpenCellID DB for this area — showing demo',
        cells: generateDemoCellTowers(latF, lngF)
      });
    }

    res.json({ cells: liveCells, count: liveCells.length });
  } catch (err) {
    console.warn('[PROXY WARN] OpenCellID failed, returning demo:', err.message);
    res.json({ demo: true, cells: generateDemoCellTowers(latF, lngF) });
  }
});

// ─── FLIGHTS — ADS-B Exchange ────────────────────────────────────────────────
app.get('/api/flights', async (req, res) => {
  const { lat, lng, radius = 25 } = req.query;
  const rapidKey = process.env.RAPID_API_KEY;
  if (!rapidKey) return res.status(503).json({ error: 'RAPID_API_KEY not configured', demo: true });
  if (!lat || !lng) return res.status(400).json({ error: 'Missing lat/lng' });
  try {
    const key = `flights:${lat},${lng}`;
    const data = await cached(key, () =>
      axios.get(`https://adsbexchange-com1.p.rapidapi.com/v2/lat/${lat}/lon/${lng}/dist/${radius}/`, {
        headers: {
          'X-RapidAPI-Key': rapidKey,
          'X-RapidAPI-Host': 'adsbexchange-com1.p.rapidapi.com'
        }
      }).then(r => r.data), 30
    );
    res.json(data);
  } catch (err) {
    console.warn('[PROXY WARN] Flights API failed, serving demo indicator:', err.message);
    res.json({ demo: true, aircraft: [] });
  }
});

// ─── WIKIPEDIA — Location summary ────────────────────────────────────────────
app.get('/api/wiki', async (req, res) => {
  const { location } = req.query;
  if (!location) return res.status(400).json({ error: 'Missing location param' });
  try {
    const key = `wiki:${location}`;
    const data = await cached(key, () =>
      axios.get(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(location)}`, {
        headers: { 'User-Agent': 'OSINTel/1.0 (contact@example.com)' }
      }).then(r => r.data)
    );
    res.json(data);
  } catch (err) { apiError(res, 'Wikipedia fetch failed', err); }
});

// ─── ISS LIVE POSITION — no API key needed ────────────────────────────────────
function getSimulatedISSPosition() {
  const period = 5568; // orbit period in seconds (approx 92.8 minutes)
  const time = Math.floor(Date.now() / 1000) % period;
  const angle = (time / period) * 2 * Math.PI;
  const inclination = 51.64 * Math.PI / 180; // ISS orbit inclination
  const latitude = Math.asin(Math.sin(inclination) * Math.sin(angle)) * 180 / Math.PI;
  const longitude = (((angle * 180 / Math.PI) + (Date.now() / 300000)) % 360) - 180;
  return {
    name: "iss",
    id: 25544,
    latitude: parseFloat(latitude.toFixed(4)),
    longitude: parseFloat(longitude.toFixed(4)),
    altitude: 418 + Math.sin(angle * 2) * 6,
    velocity: 27560 + Math.cos(angle * 2) * 25,
    visibility: Math.sin(angle) > 0 ? "daylight" : "eclipsed",
    footprint: 4500,
    timestamp: Math.floor(Date.now() / 1000),
    simulated: true
  };
}

app.get('/api/iss', async (req, res) => {
  try {
    const [pos, astros] = await Promise.all([
      axios.get('https://api.wheretheiss.at/v1/satellites/25544', {
        headers: { 'User-Agent': 'OSINTel/1.0' }, timeout: 8000
      }).then(r => r.data).catch(async (err) => {
        console.warn('[PROXY WARN] Primary ISS API timed out/failed. Attempting backup...');
        try {
          const backup = await axios.get('http://api.open-notify.org/iss-now.json', { timeout: 4000 }).then(r => r.data);
          return {
            latitude: parseFloat(backup.iss_position.latitude),
            longitude: parseFloat(backup.iss_position.longitude),
            altitude: 420,
            velocity: 27580,
            visibility: 'daylight',
            footprint: 4500
          };
        } catch (errBackup) {
          console.warn('[PROXY WARN] Backup ISS API failed. Serving simulated orbit telemetry.');
          return getSimulatedISSPosition();
        }
      }),
      axios.get('http://api.open-notify.org/astros.json', {
        timeout: 8000
      }).then(r => r.data).catch(() => ({
        people: [
          { name: "Oleg Kononenko", craft: "Soyuz MS-25" },
          { name: "Nikolai Chub", craft: "Soyuz MS-25" },
          { name: "Tracy Dyson", craft: "Soyuz MS-25" },
          { name: "Matthew Dominick", craft: "Crew-8" },
          { name: "Michael Barratt", craft: "Crew-8" },
          { name: "Jeanette Epps", craft: "Crew-8" },
          { name: "Alexander Grebenkin", craft: "Crew-8" },
          { name: "Butch Wilmore", craft: "Starliner" },
          { name: "Suni Williams", craft: "Starliner" }
        ]
      }))
    ]);
    res.json({ position: pos, astronauts: astros });
  } catch (err) {
    apiError(res, 'ISS fetch failed', err);
  }
});

// ─── SATELLITE PASSES — Heavens Above (proxy to avoid CORS) ──────────────────
app.get('/api/satpasses', async (req, res) => {
  const { lat, lng, alt = 0 } = req.query;
  if (!lat || !lng) return res.status(400).json({ error: 'Missing lat/lng' });
  // Fetch ISS passes from open-notify (free, no key)
  try {
    const r = await axios.get(`http://api.open-notify.org/iss-pass.json?lat=${lat}&lon=${lng}&alt=${alt}&n=5`, {
      timeout: 8000
    });
    res.json(r.data);
  } catch (err) {
    // open-notify may be down — return empty gracefully
    res.json({ response: [], message: 'Pass prediction unavailable' });
  }
});

// ─── DEMO DATA GENERATORS ────────────────────────────────────────────────────
function generateDemoCellTowers(lat, lng) {
  const towers = [];
  for (let i = 0; i < 8; i++) {
    towers.push({
      lat: lat + (Math.random() - 0.5) * 0.08,
      lon: lng + (Math.random() - 0.5) * 0.08,
      mcc: 234,
      mnc: Math.floor(Math.random() * 30),
      lac: Math.floor(Math.random() * 9999),
      cellid: Math.floor(Math.random() * 99999),
      range: Math.floor(Math.random() * 1000) + 200,
      samples: Math.floor(Math.random() * 500) + 10
    });
  }
  return towers;
}

// ─── LANGSEARCH API ──────────────────────────────────────────────────────────────
app.get('/api/langsearch', async (req, res) => {
  const { query } = req.query;
  const apiKey = process.env.LANGSEARCH_API_KEY;
  if (!apiKey) return res.status(503).json({ error: 'LANGSEARCH_API_KEY not configured', demo: true });
  if (!query) return res.status(400).json({ error: 'Missing query param' });
  try {
    const key = `langsearch:${query}`;
    const data = await cached(key, () =>
      axios.post('https://api.langsearch.com/v1/web-search',
        { query: query, freshness: "noLimit", summary: false, count: 5 },
        { headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' } }
      ).then(r => r.data)
    );
    res.json(data);
  } catch (err) { apiError(res, 'Langsearch failed', err); }
});

// ─── HEALTH ───────────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    apis: {
      openweather: !!process.env.OPENWEATHER_API_KEY,
      newsapi: !!process.env.NEWS_API_KEY,
      rapidapi: !!process.env.RAPID_API_KEY,
      opencellid: !!process.env.OPENCELLID_API_KEY,
      combain: !!(process.env.COMBAIN_API_KEY || process.env.COMBION_API_KEY)
    }
  });
});

app.listen(PORT, () => {
  console.log(`\n🔍 OSINTel Proxy running on http://localhost:${PORT}`);
  console.log(`   API Status:`);
  console.log(`   ✅ OpenWeather: ${process.env.OPENWEATHER_API_KEY ? 'configured' : '⚠️  missing'}`);
  console.log(`   ✅ NewsAPI: ${process.env.NEWS_API_KEY ? 'configured' : '⚠️  missing'}`);
  console.log(`   ✅ RapidAPI: ${process.env.RAPID_API_KEY ? 'configured' : '⚠️  missing'}`);
  console.log(`   ✅ OpenCellID: ${process.env.OPENCELLID_API_KEY ? 'configured' : '⚠️  missing (demo mode)'}`);
  console.log(`   ✅ Combain: ${(process.env.COMBAIN_API_KEY || process.env.COMBION_API_KEY) ? 'configured' : '⚠️  missing (demo mode)'}\n`);
});
