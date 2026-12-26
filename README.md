# GasTrack

Homeowner-friendly propane tank, 40-lb cylinder exchange, and natural gas meter usage & cost tracker built for **Essential Gas Services** (Burgaw, NC).

## Features
- **Propane Tank (Bobtail Delivery):** Tank capacity presets (120 / 250 / 500 / 1,000 gal or custom) with the 80% max-fill rule, visual tank gauge (20% reorder & 80% full markers), gauge checks & bobtail deliveries, estimated days until 20%, cost/day, and monthly spend.
- **40-lb Cylinder Exchange:** One-tap **Log Tank Swap** (default $76.95, ~9.4 gal/cylinder), avg days/tank, next swap estimate, effective $/gal, friendly EGS upgrade nudge at 4+ swaps/month, and 1-tap Call EGS for a Swap.
- **Natural Gas Meter:** DIY meter reading log (CCF or Therms, editable rate & base charge, lower-reading guard), estimated bill so far & projected 30-day bill, plus a built-in **How to Read Your Meter** guide with custom diagrams for the **Honeywell AC-250NXS / Elster smart gas meter** and classic 4-dial meters.
- **Local Weather Context & Safety Check:** Free Open-Meteo historical daily temps by ZIP code (default 28425 Burgaw, NC, cached offline) plus a mild-weather usage-spike safety alert.
- **100% Private & Offline-Ready:** Stored locally in `localStorage`, JSON backup export/import, Save PDF usage statement, and precached offline PWA service worker.

## Scripts
- `npm run dev` — Start local dev server
- `npm test` — Run unit tests
- `npm run typecheck` — TypeScript check
- `npm run lint` — ESLint check
- `npm run build` — Production build into `dist/` (with `dist/sw.js`)

## Deploy (Cloudflare Workers Static Assets)
Configured via `wrangler.jsonc` (`name: "gastrack"`, `assets.directory: "./dist"`).
