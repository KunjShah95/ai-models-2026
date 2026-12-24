# Every AI model released in 2026, on one map

An interactive map of AI model releases from January 1 to December 24, 2026, drawn as a metro system: one line per lab, one stop per model, flat or in 3D. Built with **React 19 + TypeScript** on top of **Three.js**, bundled by **Vite**.

- **An opening in a metro hall**: the lab lines are set into a terrazzo floor drawn by a WebGL 2 shader, and a split-flap departures board carries the headline and the newest releases. It shows once per visit, and links to something specific skip it
- **A map you can read**: one level line per lab, with lab names and months always in sight. **Big releases** fits the whole year across the screen; **Every release** gives all 415 stops a name and a date, and no name ever covers another. Click a lab to see only its line, or a month to jump there
- **Four views**: the **Map** (the default), the **3D ride**, the **Year ring** and the **List**
- **415 releases from 62 labs**, each marked closed (242), open weights (59) or open source (114), with its licence
- Filters for lab, what the model makes, access and how each release was checked, plus fuzzy search
- **A list to scan**: one long line of stops, newest first, grouped by month or by lab, with a find box, quick filters and an index that shows where you are
- On a phone the four views sit under the thumb, panels are sheets, and the controls are at least 44 px tall
- A station card for every stop: summary, capabilities, reported scores, price, context, licence, source and verification
- Shareable links: `#gpt-5-5` opens a model; `#map`, `#ride`, `#ring` or `#list` opens a view, `#ring-kimi-k2-5` does both
- Renders only while something moves, so it sits idle at zero frames
- One accent colour, signal yellow, for actions and the current view. Every other colour on the map is a lab
- Light and dark themes (remembered per visitor) and reduced-motion support
- **What's new**, a board with split-flap lettering: the newest releases, what is new since your last visit, saved stations and followed lines
- **Command palette** (`⌘K` / `Ctrl K`) to jump to any model, lab or action
- **Compare** up to three models side by side
- Saved and followed items stay in the browser (localStorage); nothing is sent anywhere
- Keyboard shortcuts: `/` or `⌘K` search, `F` filters, `B` what's new, `S` save, `C` compare, arrows step, `1` to `4` views, Space plays, Esc closes
- The map and the list need no WebGL, so they work even if it or the Three.js CDN is unavailable

## The film

A one-minute directed tour is built into the page: press **Film** in the header or open `/#film`. The camera rides the year like a train and eases into the stations that tell the story (February 12, five releases in a day; GPT-5.5 and DeepSeek V4 a day apart; two open models in two days in July; GPT-6 Astra; December, the busiest month), pulls up to the map, bends it into the ring, and counts the open releases in each half of the year. Type comes in word by word over the live scene, with letterboxing, vignette and fades. Every number in it is computed from `src/data.js`.

## Repo layout

```
src/data.js            the dataset: labs and every release (the single source of truth)
src/build.py           the static-site generator (SEO pages, JSON-LD, data files, sitemap)
src/site.js            the script the static pages run (the hall and the split-flap headings)
web/                   the React + TypeScript app
  src/components/      opening, header, filters, model panel, list, timeline, film layer
  src/scene/           MetroScene.ts: the Three.js metro map, camera, film and interaction
  src/lib/             store, derived model data, formatting, trails.js (the hall shader)
  src/styles.css       the design system: tokens, surfaces, motion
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

`tests/` holds headless Chromium checks (Playwright): `test.mjs` for layout at four screen sizes, `click.mjs` for the opening, picking stops, filters and the keyboard, and `fixes.mjs` for links, going idle and the no-WebGL list. Build first, then run each with `node`. They are not run in CI; CI only verifies that the app builds and that the committed `index.html` matches the sources.

## Licence

MIT. See `LICENSE`.

Entries in `src/data.js` whose source is `theaiengineering.com` adapt the release records of [The AI Engineering](https://theaiengineering.com/releases), used under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Their summaries were rewritten and some releases merged.
