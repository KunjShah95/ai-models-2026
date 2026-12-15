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

That writes `index.html` (the whole site in one file) and assembles `dist/`, which is what Cloudflare Pages serves. Commit `index.html` too: CI fails if it is stale.

## Deploy on Cloudflare Pages

**Live:** https://ai-models-2026.pages.dev (once the first deploy has run)

Every push deploys automatically through `.github/workflows/deploy.yml`:

| Push to | Goes to |
| --- | --- |
| `main` | production, `https://ai-models-2026.pages.dev` |
| any other branch | a preview at `https://<branch>.ai-models-2026.pages.dev`, linked in a comment on the branch's open pull request |

One-time setup, in the GitHub repo under Settings → Secrets and variables → Actions:

- `CLOUDFLARE_API_TOKEN`: create at dash.cloudflare.com → My Profile → API Tokens, with the **Cloudflare Pages: Edit** permission
- `CLOUDFLARE_ACCOUNT_ID`: shown on the right of the Workers & Pages overview page

The workflow creates the Pages project on its first run. To deploy by hand instead:

```bash
python3 src/build.py && npx wrangler pages deploy dist --project-name ai-models-2026
```

Using Cloudflare's Git integration instead of Actions? Use build command `python3 src/build.py` and output directory `dist`.

`public/_headers` sets security headers (a CSP that allows only jsDelivr for three.js and Google Fonts), caching, and `noindex` on preview URLs. If the project ends up with a different name or a custom domain, update `SITE` in `src/build.py`, the canonical and Open Graph URLs in `src/app.html`, the end card in the film, and `public/robots.txt`.

## Tests

`tests/` holds headless Chrome checks (puppeteer-core with @sparticuz/chromium) for layout at four screen sizes, clicks, links and the access filter.

## Licence

MIT. See `LICENSE`.
