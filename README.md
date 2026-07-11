# OSINTel — Location Intelligence Dashboard

An advanced, cyber-themed Open Source Intelligence (OSINT) single-page application that correlates localized geolocation intelligence from coordinates, location names, or images.

## Features

- **Leaflet Interactive Map**: View location standard/satellite/terrain imagery overlaying wardriving AP profiles, cellular nodes, and emergency centers.
- **Wireless Wardriving Overlay**: Leverages WiGLE database parameters to trace localized Wi-Fi hotspot encryption and signal density.
- **OpenCellID cellular mapping**: Tracks surrounding mobile telecom networks, cells, towers, and lac sectors.
- **Embed Satellite Pass Widget**: Monitors orbital satellite positions (Hubble, ISS) transit times relative to local coordinates.
- **Live Flight Overlay**: Tracks nearby airspace flights, callsigns, routes, and altitudes.
- **Emergency POI (Overpass API)**: Pinpoints police sectors, fire dispatch, embassies, court centers, and hospitals.
- **Wikipedia & News Dossiers**: Resolves local summaries, image tags, and sentiment warnings referencing regional events.
- **People Correlation Advisor**: Aggregates target profile search handles, TruePeopleSearch queries, and municipal archives.
- **EXIF Image GPS Parser**: Drop location pictures directly into the terminal to automatically parse coordinate tags.

## Installation

1. Install backend proxy dependencies:
   ```bash
   cd proxy
   npm install
   ```

2. Add your API keys to the `proxy/.env` configuration file:
   ```env
   OPENWEATHER_API_KEY=your_openweather_key_here
   OPENCELLID_API_KEY=your_opencellid_key_here
   COMBION_API_KEY=yourcombion_key_here
   GOOGLE_API_KEY=your_google-ai_api_key
   LANGSEARCH_API_KEY=your_langsearch_api_key
   NEWS_API_KEY=your_news_api_key_here
   RAPID_API_KEY=your_rapidapi_key_here
   PORT=3001
   ```

3. Run the proxy server:
   ```bash
   node server.js
   ```

4. Host the main workspace root directories locally via any static file server:
   ```bash
   # Example serving from project directory
   npx live-server --port=8080
   ```
