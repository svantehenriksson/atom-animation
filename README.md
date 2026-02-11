# Atom Animation

Three.js atom visualization built with Vite + React. It renders modern orbital clouds, animated electron trails with noise, and a clustered nucleus (protons + neutrons) for a small set of elements.

## Features

- Element selector (H, He, Li, C, O) with atomic number display
- Modern orbital shapes (s and p clouds) with guided electron trajectories
- Electron trails with time-based persistence and controlled wobble
- Clustered nucleus with isotope-based proton/neutron counts
- Supabase magic-link login UI
- Optional Supabase analytics (sessions, events, anon→user migration)

## Getting Started

Install dependencies and run the dev server:

```
npm install
npm run dev
```

## Supabase Setup

Create a `.env` file in the project root:

```
VITE_SUPABASE_URL=https://bhwfhwmlxigiedqihrpt.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_RwpijrBzjRJ2VD7pY1ar_w_8s_-Bw03
```

Restart the dev server after adding `.env`.

If you want analytics, create the `sessions`, `events`, and `identity_links` tables in Supabase (see the SQL blocks provided in chat) and enable insert/select RLS policies as needed.

## Project Structure

- `src/atom/AtomScene.js`: three.js scene, orbitals, nucleus, trails
- `src/atom/orbitalMath.js`: orbital motion math
- `src/atom/elements.js`: element definitions and isotopes
- `src/components/AuthPanel.jsx`: Supabase auth UI
- `src/analytics/analytics.js`: client-side tracking logic
