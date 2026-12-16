# Every AI model released in 2026, on one map

An interactive 3D map of AI model releases from January 1 to December 15, 2026, drawn as a metro system: one line per lab, one stop per model.

- **Ride, Map and Ring views** that morph into each other
- **131 releases from 27 labs**, each marked closed (89), open weights (24) or open source (18), with its licence
- Filters for lab, what the model makes, access and how each release was checked
- Shareable links: `#gpt-5-5` opens a model, `#map` or `#ring` opens a view, `#ring-kimi-k2-5` does both
- Renders only while something moves, so it sits idle at zero frames
- Soft shadows, studio reflections and glossy stops, with light and dark themes (toggle, remembered per visitor) and reduced motion support
- Copy-a-link button on every model, keyboard shortcuts (`/` search, arrows step, `1` `2` `3` views, Space plays)

Built with [Three.js](https://threejs.org) 0.160, loaded from jsDelivr. No build step is needed to host it: `index.html` is the whole site.

## The film

A one-minute directed tour, built into the page: press **Film** in the header or open `/#film`. The camera rides the year like a train and eases into the stations that tell the story (February 12, five releases in a day; GPT-5.5 and DeepSeek V4 a day apart; two open models in two days in July; GPT-6 Astra; November, the busiest month), pulls up to the map, bends it into the ring, and counts the open releases in each half of the year. Type comes in word by word over the live scene, with letterboxing, vignette and fades. Every number in it is computed from `src/data.js`.

The same timeline renders to video, frame by frame (1080p, 30 fps), into `media/ai-models-2026-film.mp4`. It has a voiceover by ElevenLabs and a music bed composed in code; the script, timings, mix notes and credits are in `media/film-voiceover.md`, subtitles in `media/film-voiceover.srt`, and the audio tools in `tools/film/` (`voice.py`, `music.py`). The video stays in the repo and is not deployed; `/film/` on the site plays the film live in 3D.

```bash
tools/film/render.sh
```

## Search, answer engines and AI assistants

`python3 src/build.py` also generates a crawlable site around the 3D map:

- `/models/`: every release by month, a lab table, and short factual answers to common questions (FAQPage, Dataset and ItemList structured data)
- `/models/<slug>/`: one page per release with its details, scores, same-day releases and neighbours (SoftwareApplication and BreadcrumbList)
- `/labs/<key>/`: one page per lab line
- `/film/`: what happens in the film, with a link that plays it live
- `/data/models.json` and `/data/models.csv`: the dataset, MIT, open to cross-origin requests
- `/llms.txt` and `/llms-full.txt`: plain-text guides for AI assistants, with citable facts
- `sitemap.xml` listing every page; the home page carries WebSite, WebApplication, Dataset and FAQPage data and a summary with links

## Edit the data

Model data lives in `src/data.js` and the page template in `src/app.html`. Static files (headers, favicon, social image, robots) live in `public/`. After editing, rebuild:

```bash
python3 src/build.py
```

That writes `index.html` (the whole site in one file) and assembles `dist/`, which is what Cloudflare serves. Commit `index.html` too: CI fails if it is stale.

## Deploy on Cloudflare (Workers Builds)

The repo is connected to Cloudflare Workers Builds as the worker `modelsrelease2026`. Every push to `main` deploys to production, and other branches get preview versions. `wrangler.toml` holds everything the build needs:

- `[build] command = "python3 src/build.py"` builds `dist/` before deploy, so the dashboard's build command can stay empty and the deploy command stays `npx wrangler deploy`.
- `[assets] directory = "./dist"` serves the site as static assets, with `404.html` for unknown paths and clean trailing-slash URLs.

To deploy by hand:

```bash
npx wrangler deploy
```

Set the site's public URL (used for canonical links, the sitemap, JSON-LD and `llms.txt`) with the build variable `SITE_URL` in the worker's Settings → Build → Variables, for example `https://modelsrelease2026.<subdomain>.workers.dev` or a custom domain. Also update the canonical and Open Graph URLs in `src/app.html` and `public/robots.txt` to match.

`public/_headers` sets security headers (a CSP that allows only jsDelivr for three.js and Google Fonts), caching, and CORS on `/data/*`.

## Tests

`tests/` holds headless Chrome checks (puppeteer-core with @sparticuz/chromium) for layout at four screen sizes, clicks, links and the access filter.

## Licence

MIT. See `LICENSE`.
