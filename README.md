# Vayu Mitra — City Pollution Reporter

Built for **PromptWars: Virtual, Main Challenge 06 — Urban Air Quality Assistant** (Hack2skill × Google for Developers).

Live app: https://vayumitra.vercel.app

## The problem

Urban air does not get dirty in the abstract. It gets dirty at specific spots: garbage burning at one corner, construction dust on one road, a smokestack in one colony. Official AQI stations average all of that away, and citizens who spot a source have no structured way to report it, prove it, or follow it up.

## What Vayu Mitra does

- **Report a pollution source** — citizens submit a report with category, description, a photo, their colony/area and mobile number; the app captures geolocation (latitude/longitude) automatically.
- **Acknowledgment number** — every report gets an ID the citizen can use to **track its status** publicly.
- **Live city picture** — home page shows total, pending and resolved reports, so the city's pollution workload is visible at a glance.
- **Admin dashboard** — authorities log in to a dashboard with all reports on an interactive **Leaflet map with a heat layer** (hotspot view), filter/search reports, update their status, and manage resolved vs unresolved queues.
- **Distance-aware handling** — the app computes distances to reported locations to help prioritise and navigate to a site.

## Tech

- Static front end: HTML, CSS, vanilla JavaScript (single-page app with home, report, track, login and dashboard views)
- **Supabase** as the backend (database + photo storage) via the Supabase JS client
- **Leaflet** + leaflet-heat for maps and hotspot visualisation, Lucide icons
- Deployed on **Vercel**: https://vayumitra.vercel.app

## Run locally

Open `index.html` in a browser, or serve the folder:

```bash
npx serve .
```

## Author

Niraj Sanjay Karnawat — B.E. AI & Data Science, Dr. D. Y. Patil Institute of Technology, Pimpri, Pune.
