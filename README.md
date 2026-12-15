# Every AI model released in 2026, on one map

An interactive 3D map of AI model releases from January 1 to December 15, 2026, drawn as a metro system: one line per lab, one stop per model.

- **Ride, Map and Ring views** that morph into each other
- **131 releases from 27 labs**, each marked closed (89), open weights (24) or open source (18), with its licence
- Filters for lab, what the model makes, access and how each release was checked
- Shareable links: `#gpt-5-5` opens a model, `#map` or `#ring` opens a view, `#ring-kimi-k2-5` does both
- Renders only while something moves, so it sits idle at zero frames
- Soft shadows, studio reflections and glossy stops, with light and dark themes and reduced motion support

Built with [Three.js](https://threejs.org) 0.160, loaded from jsDelivr. No build step is needed to host it: `index.html` is the whole site.

## Edit the data

Model data lives in `src/data.js` and the page template in `src/app.html`. After editing, rebuild:

```bash
python3 src/build.py
```

## Deploy on Cloudflare Pages

Framework preset: None. Build command: empty. Build output directory: `/`.

## Tests

`tests/` holds headless Chrome checks (puppeteer-core with @sparticuz/chromium) for layout at four screen sizes, clicks, links and the access filter.

## Licence

MIT. See `LICENSE`.
