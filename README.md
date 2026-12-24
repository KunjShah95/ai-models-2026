# Every AI model released in 2026, on one map

An interactive 3D map of AI model releases from January 1 to December 24, 2026, drawn as a metro system: one line per lab, one stop per model. Built with **React 19 + TypeScript** on top of **Three.js**, bundled by **Vite**.

- **Ride, Map and Ring views** that morph into each other, with a full 360 orbit in every view
- **191 releases from 40 labs**, each marked closed (130), open weights (27) or open source (34), with its licence
- Filters for lab, what the model makes, access and how each release was checked, plus fuzzy search
- A **bento overview** and a month-by-month ledger in the list view
- A station card for every stop: summary, capabilities, reported scores, price, context, licence, source and verification
- Shareable links: `#gpt-5-5` opens a model, `#map` or `#ring` opens a view, `#ring-kimi-k2-5` does both
- Renders only while something moves, so it sits idle at zero frames
- Soft shadows, studio reflections, glossy stops, lab-coloured light pulses and a cinematic film mode
- Light and dark themes (remembered per visitor) and reduced-motion support
- An **arrivals board** with split-flap lettering: the newest releases, what is new since your last visit, saved stations and followed lines
- **Command palette** (`⌘K` / `Ctrl K`) to jump to any model, lab or action
- **Compare** up to three models side by side
- Saved and followed items stay in the browser (localStorage); nothing is sent anywhere
- Keyboard shortcuts: `/` filter search, `⌘K` palette, `B` board, `S` save, `C` compare, arrows step, `1` `2` `3` views, Space plays, Esc closes
- If WebGL or the Three.js CDN is unavailable, the page falls back to the full list

## The film

A one-minute directed tour is built into the page: press **Film** in the header or open `/#film`. The camera rides the year like a train and eases into the stations that tell the story (February 12, five releases in a day; GPT-5.5 and DeepSeek V4 a day apart; two open models in two days in July; GPT-6 Astra; December, the busiest month), pulls up to the map, bends it into the ring, and counts the open releases in each half of the year. Type comes in word by word over the live scene, with letterboxing, vignette and fades. Every number in it is computed from `src/data.js`.

## Repo layout

```
src/data.js            the dataset: labs and every release (the single source of truth)
src/build.py           the static-site generator (SEO pages, JSON-LD, data files, sitemap)
web/                   the React + TypeScript app
  src/components/      header, filters, station card, list, timeline, film layer
  src/scene/           MetroScene.ts: the Three.js metro map, camera, film and interaction
  src/lib/             store, derived model data, formatting
  src/styles.css       the design system: tokens, glass surfaces, motion
  scripts/gen-data.mjs turns src/data.js into a typed module
public/                headers, favicon, social image, robots
dist/                  the assembled deploy output (generated, not committed)
index.html             the built single-file app (committed; CI checks it is fresh)
```

## Build

```bash
npm --prefix web install
npm --prefix web run build    # regenerates the typed data, typechecks, writes web/dist/index.html
python src/build.py          # stamps in SEO/JSON-LD and assembles dist/
```

`python src/build.py` needs `web/dist/index.html`; run the React build first. The web build embeds the data from `src/data.js`, so edit the dataset there and rebuild.

For UI work, `npm --prefix web run dev` serves the app with fast refresh. Static files (headers, favicon, social image, robots) live in `public/`.

## Deploy

The repo is connected to Cloudflare Workers Builds as the worker `modelsrelease2026`; every push to `main` deploys. `wrangler.toml` holds the build:

```toml
[build]
command = "npm --prefix web ci && npm --prefix web run build && python3 src/build.py"
[assets]
directory = "./dist"
```

The site is published at `https://modelsrelease2026.kkshah2005.workers.dev`. To move it to a custom domain, set the build variable `SITE_URL` (used for canonical links, the sitemap, JSON-LD and `llms.txt`) and keep the canonical/Open Graph URLs in `web/index.html` and `public/robots.txt` in sync. `public/_headers` sets security headers (a CSP that allows inline styles/scripts, Google Fonts and jsDelivr for Three.js), caching, and CORS on `/data/*`.

## Tests

`tests/` holds headless Chrome checks (puppeteer-core with @sparticuz/chromium) for layout at four screen sizes, clicks, links, the access filter and deep links. They are not run in CI; CI only verifies that the app builds and that the committed `index.html` matches the sources.

## Licence

MIT. See `LICENSE`.
