# Security model — Vayu Mitra

Vayu Mitra is a static front end (HTML/CSS/vanilla JS) backed by Supabase
(database + photo storage). This document states what protects what, honestly,
including the prototype's limits.

## Data access (Supabase)
- The browser ships with the Supabase **anon (publishable) key**. That key is
  public by design; it is not a secret and grants nothing by itself.
- Real access control lives in **Postgres Row Level Security (RLS)** on the
  `reports` table: the anon role can read reports and insert new ones; status
  changes and deletions are restricted. Keep RLS enabled; never expose the
  `service_role` key in client code (it is not present anywhere in this repo).

## Stored-XSS protection
- Citizen-submitted fields (category, colony, description, department, IDs,
  image URLs) are rendered through `escapeHtml()` in `script.js` before any
  `innerHTML` insertion, so a malicious report cannot inject markup or script
  into other visitors' browsers. This is covered by an automated check in
  `tests/static-checks.test.js`.

## Transport / deployment headers
- `vercel.json` sets `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`
  (clickjacking protection) and a restrictive `Permissions-Policy`
  (geolocation/camera only for the site itself, microphone off).

## Admin gate — known prototype limitation
- The department dashboard uses a **client-side role gate with a shared demo
  password**. It is a hackathon-prototype convenience, not production
  authentication: anyone reading the JS can see the gate logic.
- Production path (documented, not yet implemented): move admins to
  **Supabase Auth** with per-department accounts and enforce department scoping
  with RLS policies keyed on the authenticated user's role, so authorisation is
  checked server-side on every query. Do not deploy the demo gate for a real
  municipal rollout.

## Reporting
Found a vulnerability? Open a GitHub issue on this repository (without exploit
details for anything live) or contact the maintainer via the portfolio site
linked in the README.
