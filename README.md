# VayuMitra — Urban Air Quality Assistant

Built for **PromptWars: Virtual, Main Challenge 06 — Urban Air Quality Assistant** (Hack2skill × Google for Developers).

Winter smog is when families need air advice most and get it least: a single AQI number on a weather app does not tell a parent whether the kids can play outside, or a son whether his father's morning walk is safe today. VayuMitra turns live air data into decisions.

## What it does

- **Live AQI for any city** — current US AQI, PM2.5, PM10, NO₂ and Ozone from the Open-Meteo Air Quality API (CAMS), no API key, no login wall. Search any city or use device location; one-tap chips for 12 Indian metros.
- **Cleanest outdoor window** — scans today's hourly AQI forecast and names the best hour for walks, play and ventilating the house.
- **Family plan generator** — pick who is at home (young children, elderly parents, asthma, pregnancy, morning exercisers, commuters) and get a routine tuned to the live reading: outdoor rules, mask guidance, indoor steps, and one low-emission win for the day.
- **Ask Vayu** — a conversational assistant that answers everyday questions (masks, purifiers, kids playing outside, houseplants, why winter smog happens, what AQI means) grounded in the city's live reading, not generic text.
- **Indoor air playbook** — what actually works (ventilation timing, wet mopping, cooking smoke control, purifier placement) including the honest note that houseplants do not purify a room.

## How it works

A single static page (`index.html`, no build step, no backend):

1. City search resolves via the Open-Meteo Geocoding API; air data comes from the Open-Meteo Air Quality API (CAMS model).
2. The AQI is mapped to a health category with plain-language advice, cross-referenced to the Indian NAQI scale families are used to.
3. The plan generator and Ask Vayu are a deterministic guidance engine in vanilla JS, driven by the live AQI value, the day's hourly curve, and WHO/CPCB-consistent thresholds (mask above 150, exertion indoors above 150, purifier and sealing above 200). Deterministic by design: the same reading always produces the same safe advice, with no hallucinated numbers.

## Run it

Open `index.html` in any browser, or serve the folder:

```bash
npx serve .
```

## Data & disclaimer

Air data © Open-Meteo / Copernicus CAMS. Guidance is general information, not medical advice; for breathing difficulty, seek medical care.

## Author

Niraj Sanjay Karnawat — B.E. AI & Data Science, Dr. D. Y. Patil Institute of Technology, Pimpri, Pune.
