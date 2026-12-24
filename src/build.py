"""Builds the site.

1. Takes the React app's single-file build (web/dist/index.html), stamps in structured data and a
   crawlable summary, and writes index.html at the repo root. Build the app first:
   npm --prefix web run build
2. Assembles dist/, which Cloudflare serves:
     index.html                 the 3D map
     models/                    every release as a list, with answers to common questions
     models/<slug>/             one page per release
     labs/<key>/                one page per lab line
     film/                      the one-minute film, played live in 3D
     data/models.json, .csv     the dataset, for anyone to cite or reuse
     llms.txt, llms-full.txt    plain-text guides for AI assistants and answer engines
     sitemap.xml, robots.txt, _headers, favicon, social image
"""
import csv, io, json, os, re, shutil, subprocess, unicodedata
from datetime import date
from html import escape
from pathlib import Path

DEFAULT_SITE = 'https://modelsrelease2026.kkshah2005.workers.dev'
SITE = os.environ.get('SITE_URL', DEFAULT_SITE).rstrip('/')
HOST = SITE.split('://', 1)[-1]
TITLE = 'Every AI model released in 2026, on one map'
UPDATED = date(2026, 12, 22)

src = Path(__file__).resolve().parent
root = src.parent
dist = root / 'dist'

# ---------- data ----------
raw = subprocess.run(['node', '-e', 'global.window={};eval(require("fs").readFileSync(process.argv[1],"utf8"));'
                      'process.stdout.write(JSON.stringify({labs:window.LABS,models:window.MODELS}))', str(src / 'data.js')],
                     check=True, capture_output=True, text=True).stdout
D = json.loads(raw)
LABS = D['labs']
LAB = {l['key']: l for l in LABS}
MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
ACC = {'closed': 'Closed', 'open-weights': 'Open weights', 'open-source': 'Open source'}
ACC_LONG = {'closed': 'Closed: available through the maker\'s app or API only.',
            'open-weights': 'Open weights: the weights can be downloaded, under the lab\'s own licence with limits.',
            'open-source': 'Open source: weights under a standard open licence that allows commercial use.'}
MAKES = {'text': 'Text and reasoning', 'code': 'Code', 'image': 'Images', 'video': 'Video', 'audio': 'Voice and audio'}
CHECK = {'official': 'Checked at the official page or model card.',
         'reference': 'From a reference article, not the official page.',
         'trackers': 'From release trackers only, not checked at the source.'}


def slug_of(name):
    s = unicodedata.normalize('NFKD', name.lower())
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')


M = D['models']
for i, m in enumerate(M):
    m['i'] = i
    m['slug'] = slug_of(m['name'])
    m['d'] = date.fromisoformat(m['date'])
    m['maker_name'] = m.get('maker') or LAB[m['lab']]['name']
    m['tier'] = m.get('tier') or 3
assert len({m['slug'] for m in M}) == len(M), 'two models share a slug'
by_date = sorted(M, key=lambda m: (m['d'], m['i']))


def when(m):
    return f"{MONTHS[m['d'].month-1]} 2026" if m.get('monthOnly') else f"{MONTHS[m['d'].month-1]} {m['d'].day}, 2026"


def short(m):
    return MONTHS[m['d'].month-1][:3] + ('' if m.get('monthOnly') else f" {m['d'].day}")


# ---------- facts every page and answer is built from ----------
N = len(M)
makers = sorted({m['maker_name'] for m in M})
acc_n = {k: sum(m['access'] == k for m in M) for k in ACC}
open_n = acc_n['open-weights'] + acc_n['open-source']
open_h1 = sum(m['access'] != 'closed' and m['d'].month <= 6 for m in M)
open_h2 = open_n - open_h1
month_n = [sum(m['d'].month == i + 1 for m in M) for i in range(12)]
top_month = max(range(12), key=lambda i: month_n[i])
lab_n = {l['key']: sum(m['lab'] == l['key'] for m in M) for l in LABS}
ranked_labs = sorted((l for l in LABS if l['key'] != 'others'), key=lambda l: -lab_n[l['key']])
check_n = {k: sum(m['checked'] == k for m in M) for k in CHECK}
flagships = [m for m in by_date if m['tier'] == 1]
latest = by_date[-1]
day_n = {}
for m in M:
    if not m.get('monthOnly'):
        day_n[m['d']] = day_n.get(m['d'], 0) + 1
busiest_day = max(day_n, key=lambda d: day_n[d])

FAQ = [
    ('How many AI models were released in 2026?',
     f"This map counts {N} AI model releases from {len(makers)} labs between January 1 and December 22, 2026: "
     f"{acc_n['closed']} closed, {acc_n['open-weights']} open weights and {acc_n['open-source']} open source."),
    ('Which AI lab released the most models in 2026?',
     f"{ranked_labs[0]['name']} released the most, with {lab_n[ranked_labs[0]['key']]} releases, followed by "
     f"{ranked_labs[1]['name']} ({lab_n[ranked_labs[1]['key']]}) and {ranked_labs[2]['name']} ({lab_n[ranked_labs[2]['key']]})."),
    ('Which month of 2026 had the most AI model releases?',
     f"{MONTHS[top_month]}, with {month_n[top_month]} releases. The busiest single day was "
     f"{MONTHS[busiest_day.month-1]} {busiest_day.day}, with {day_n[busiest_day]} releases."),
    ('How many open AI models were released in 2026?',
     f"{open_n} of the {N} releases can be downloaded: {acc_n['open-weights']} as open weights and {acc_n['open-source']} as open source. "
     f"{open_h1} came out from January to June and {open_h2} from July to December."),
    ('What is the difference between open weights and open source?',
     'Here, open source means the weights are published under a standard open licence such as Apache 2.0 or MIT that allows commercial use. '
     'Open weights means the weights can be downloaded, but under the lab\'s own licence with limits.'),
    ('What were the flagship AI models of 2026?',
     'Flagships on the map include ' + ', '.join(f"{m['name']} ({m['maker_name']}, {short(m)})" for m in flagships[:12]) +
     f", among {len(flagships)} flagship releases."),
    ('What was the most recent AI model release in 2026?',
     f"The latest release on the map is {latest['name']} from {latest['maker_name']}, on {when(latest)}."),
    ('How reliable is this data?',
     f"Each release says how it was checked: {check_n['official']} at the official page or model card, "
     f"{check_n['reference']} from a reference article, and {check_n['trackers']} from release trackers only. "
     'Scores are as the labs reported them.'),
]

# ---------- shared page shell ----------
CSS = """
:root{--bg:#f1ede3;--surface:#fffdf7;--ink:#15130f;--muted:#625c50;--line:rgba(13,17,23,.1);--soft:rgba(13,17,23,.05);--focus:#2f64f0;--accent:#c8321c;--glass:rgba(255,253,247,.86);--shell:rgba(18,24,36,.045);color-scheme:light}
@media (prefers-color-scheme:dark){:root{--bg:#0b0d10;--surface:#13161a;--ink:#f4f1e8;--muted:#9a9c9f;--line:rgba(255,255,255,.09);--soft:rgba(255,255,255,.055);--focus:#86adff;--accent:#ffb000;--glass:rgba(14,16,19,.82);--shell:rgba(255,255,255,.045);color-scheme:dark}}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%;scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.65 Overpass,system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased;
 background-image:radial-gradient(60% 40% at 50% -8%,color-mix(in srgb,var(--accent) 12%,transparent),transparent 70%);background-repeat:no-repeat}
a{color:inherit;text-decoration-color:color-mix(in srgb,currentColor 35%,transparent);text-underline-offset:3px}
a:hover{text-decoration-color:currentColor}
:focus-visible{outline:2px solid var(--focus);outline-offset:2px;border-radius:6px}
.wrap{max-width:860px;margin:0 auto;padding:0 20px}
header.site{position:sticky;top:14px;z-index:5;margin:14px auto 0;max-width:880px;width:calc(100% - 24px);border-radius:12px;background:var(--glass);
 -webkit-backdrop-filter:blur(24px) saturate(1.5);backdrop-filter:blur(24px) saturate(1.5);box-shadow:0 0 0 1px var(--line),0 0 0 5px var(--shell),0 0 0 6px var(--line)}
header.site .wrap{display:flex;align-items:center;gap:12px;height:56px}
header.site .home{display:flex;align-items:center;gap:10px;font-weight:600;letter-spacing:-.02em;text-decoration:none}
header.site nav{margin-left:auto;display:flex;gap:6px;font-size:13px;font-weight:550;color:var(--muted)}
header.site nav a{text-decoration:none;padding:7px 13px;border-radius:8px;transition:background .25s cubic-bezier(.23,1,.32,1),color .25s}
header.site nav a:hover{color:var(--ink);background:var(--soft)}
.crumbs{font:500 11px/1.4 "Overpass Mono",ui-monospace,monospace;letter-spacing:.04em;color:var(--muted);margin:44px 0 0}
.crumbs a{text-decoration:none}.crumbs a:hover{text-decoration:underline}
h1{font-family:"Big Shoulders Display","Arial Narrow",sans-serif;text-transform:uppercase;font-size:clamp(44px,8vw,88px);line-height:.95;margin:14px 0 12px;font-weight:900;text-wrap:balance}
h2{font-family:"Big Shoulders Display","Arial Narrow",sans-serif;text-transform:uppercase;font-size:30px;margin:56px 0 14px;font-weight:800;border-bottom:4px solid var(--accent);padding-bottom:4px}
.lede{font-size:19px;color:var(--muted);margin:0 0 22px;max-width:62ch;text-wrap:pretty}
.meta{display:flex;flex-wrap:wrap;gap:8px;margin:20px 0}
.tag{font:500 11.5px "Overpass Mono",ui-monospace,monospace;letter-spacing:.03em;border-radius:8px;padding:5px 12px;background:var(--soft);box-shadow:inset 0 0 0 1px var(--line)}
.tag.os{background:var(--ink);color:var(--bg)}.tag.ow{box-shadow:inset 0 0 0 1px var(--ink);background:none}
.dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:8px;vertical-align:1px;background:var(--c)}
@media (prefers-color-scheme:dark){.dot{background:var(--cd,var(--c))}}
.cta{display:inline-flex;align-items:center;gap:10px;margin:8px 0 6px;background:var(--ink);color:var(--bg);text-decoration:none;font-weight:600;padding:12px 22px;border-radius:8px;
 transition:transform .35s cubic-bezier(.32,.72,0,1),box-shadow .35s;box-shadow:0 10px 28px -12px color-mix(in srgb,var(--ink) 60%,transparent)}
.cta:hover{transform:translateY(-2px)}.cta:active{transform:scale(.97)}
.card{background:var(--surface);border-radius:12px;padding:8px 24px;margin:14px 0;box-shadow:0 0 0 1px var(--line),0 0 0 6px var(--shell),0 24px 60px -34px rgba(0,0,0,.35)}
dl.facts{display:grid;grid-template-columns:minmax(120px,auto) 1fr;gap:12px 22px;margin:16px 0}
dl.facts dt{color:var(--muted)}dl.facts dd{margin:0;font-weight:550}
table{width:100%;border-collapse:collapse;font-size:15px}
td,th{padding:11px 8px;border-top:1px solid var(--line);text-align:left;vertical-align:top}
th{font:500 10.5px "Overpass Mono",ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);border-top:0}
td.n{text-align:right;font-weight:600;font-variant-numeric:tabular-nums}
.list{list-style:none;padding:0;margin:0}
.list li{display:grid;grid-template-columns:76px 1fr auto;gap:12px;align-items:baseline;padding:11px 0;border-top:1px solid var(--line)}
.list li:first-child{border-top:0}
.list .d{color:var(--muted);font:500 12px "Overpass Mono",ui-monospace,monospace;font-variant-numeric:tabular-nums}
.list .x{color:var(--muted);font-size:13px;text-align:right}
.list a{font-weight:600;text-decoration:none}.list a:hover{text-decoration:underline}
.faq dt{font-weight:600;margin-top:20px}.faq dd{margin:4px 0 0;color:var(--muted)}
.pager{display:flex;justify-content:space-between;gap:12px;margin:40px 0 0;font-weight:550}
footer{margin:72px 0 40px;padding-top:22px;border-top:1px solid var(--line);font-size:13px;color:var(--muted)}
footer a{margin-right:14px}
@media (max-width:560px){.list li{grid-template-columns:62px 1fr}.list .x{grid-column:2;text-align:left;margin-top:-6px}header.site nav a{padding:7px 9px}}
@media (prefers-reduced-motion:reduce){*{transition:none!important;scroll-behavior:auto!important}}
"""

MARK = ('<svg width="26" height="26" viewBox="0 0 30 30" aria-hidden="true"><path d="M3 22 L11 14 H19 L27 6" fill="none" stroke="#e6261f" stroke-width="4" '
        'stroke-linecap="round" stroke-linejoin="round"/><path d="M3 8 H12 L20 16 H27" fill="none" stroke="#0a5cff" stroke-width="4" stroke-linecap="round" '
        'stroke-linejoin="round"/><circle cx="15" cy="14" r="4" fill="var(--surface)" stroke="var(--ink)" stroke-width="2.2"/></svg>')


def ld(obj):
    return '<script type="application/ld+json">' + json.dumps(obj, ensure_ascii=False).replace('</', '<\\/') + '</script>'


def crumbs_ld(items):
    return {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
        {'@type': 'ListItem', 'position': i + 1, 'name': n, 'item': SITE + u} for i, (n, u) in enumerate(items)]}


def clip(text, n=158):
    return text if len(text) <= n else text[:n].rsplit(' ', 1)[0].rstrip(',;:') + '…'


def page(path, title, desc, body, schemas=(), crumbs=None):
    url = SITE + path
    desc = clip(desc)
    crumb_html = ''
    if crumbs:
        crumb_html = '<p class="crumbs">' + ' / '.join(f'<a href="{u}">{escape(n)}</a>' for n, u in crumbs[:-1]) + f' / <span>{escape(crumbs[-1][0])}</span></p>'
        schemas = list(schemas) + [crumbs_ld(crumbs)]
    html = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(title)}</title>
<meta name="description" content="{escape(desc)}">
<link rel="canonical" href="{url}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta name="theme-color" content="#f6f7f9" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0e1116" media="(prefers-color-scheme: dark)">
<meta property="og:type" content="website">
<meta property="og:site_name" content="{escape(TITLE)}">
<meta property="og:title" content="{escape(title)}">
<meta property="og:description" content="{escape(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}/og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@700;800;900&family=Overpass:wght@400;600;700&family=Overpass+Mono:wght@500;600&display=swap" rel="stylesheet">
<style>{CSS}</style>
{''.join(ld(s) for s in schemas)}
</head>
<body>
<header class="site"><div class="wrap"><a class="home" href="/">{MARK}<span>AI models of 2026</span></a>
<nav aria-label="Site"><a href="/">3D map</a><a href="/models/">All releases</a><a href="/film/">Film</a></nav></div></header>
<main class="wrap">
{crumb_html}
{body}
</main>
<div class="wrap"><footer>
<a href="/">Open the 3D map</a><a href="/models/">All {N} releases</a><a href="/data/models.json">Data (JSON)</a><a href="/data/models.csv">Data (CSV)</a><a href="/llms.txt">llms.txt</a>
<p>Data covers January 1 to December 22, 2026, last updated {UPDATED:%B} {UPDATED.day}, {UPDATED.year}. Each release says how its details were checked. MIT licence.</p>
</footer></div>
</body>
</html>
"""
    out = dist / path.strip('/') / 'index.html' if path != '/' else dist / 'index.html'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(html, encoding='utf-8')
    return url


def dot_style(l):
    return f"--c:{l['color']}" + (f";--cd:{l['colorDark']}" if l.get('colorDark') else '')


def acc_tag(m):
    cls = {'open-source': 'tag os', 'open-weights': 'tag ow'}.get(m['access'], 'tag')
    return f'<span class="{cls}">{ACC[m["access"]]}</span>'


def row(m, extra=None):
    col = dot_style(LAB[m['lab']])
    x = extra if extra is not None else m['maker_name'] + ('' if m['access'] == 'closed' else ', ' + ACC[m['access']].lower())
    return (f'<li><span class="d">{short(m)}</span><span><span class="dot" style="{col}"></span>'
            f'<a href="/models/{m["slug"]}/">{escape(m["name"])}</a></span><span class="x">{escape(x)}</span></li>')


def model_ld(m):
    o = {'@context': 'https://schema.org', '@type': 'SoftwareApplication', 'name': m['name'],
         'applicationCategory': 'AI model', 'datePublished': m['date'], 'description': m['summary'],
         'url': f"{SITE}/models/{m['slug']}/", 'creator': {'@type': 'Organization', 'name': m['maker_name']},
         'isAccessibleForFree': None, 'keywords': ', '.join(MAKES[k] for k in m['makes'])}
    o.pop('isAccessibleForFree')
    if m['access'] != 'closed' and m.get('license') and 'not confirmed' not in m['license']:
        o['license'] = m['license']
    if m.get('capabilities'):
        o['featureList'] = m['capabilities']
    return o


# ---------- build ----------
if dist.exists():
    shutil.rmtree(dist)
shutil.copytree(root / 'public', dist)
robots = dist / 'robots.txt'
robots.write_text(robots.read_text().replace(DEFAULT_SITE, SITE))

# per-model pages
for k, m in enumerate(by_date):
    lab = LAB[m['lab']]
    same_lab = [x for x in by_date if x['lab'] == m['lab']]
    j = same_lab.index(m)
    same_day = [x for x in by_date if x['d'] == m['d'] and x is not m and not m.get('monthOnly')]
    facts = [('Lab', m['maker_name']), ('Released', when(m)), ('Access', ACC_LONG[m['access']]),
             ('Licence', m.get('license') if m['access'] != 'closed' else None),
             ('Makes', ', '.join(MAKES[x] for x in m['makes'])),
             ('Price per 1M tokens', m.get('price')), ('Context window', m.get('context')),
             ('Source', m.get('source')), ('How it was checked', CHECK[m['checked']])]
    body = [f'<h1>{escape(m["name"])}</h1>',
            f'<p class="lede">{escape(m["summary"])} Released by {escape(m["maker_name"])} on {when(m)}.</p>',
            '<div class="meta">' + ('<span class="tag">Flagship</span>' if m['tier'] == 1 else '') + acc_tag(m) +
            ''.join(f'<span class="tag">{MAKES[x]}</span>' for x in m['makes']) + '</div>',
            f'<a class="cta" href="/#{m["slug"]}">See it on the 3D map <span aria-hidden="true">&rarr;</span></a>',
            '<h2>Details</h2><div class="card"><dl class="facts">' +
            ''.join(f'<dt>{a}</dt><dd>{escape(b)}</dd>' for a, b in facts if b) + '</dl></div>']
    if m.get('capabilities'):
        body.append('<h2>What it can do</h2><ul>' + ''.join(f'<li>{escape(c)}</li>' for c in m['capabilities']) + '</ul>')
    if m.get('scores'):
        body.append('<h2>Reported scores</h2><div class="card"><table><thead><tr><th>Benchmark</th><th style="text-align:right">Score</th></tr></thead><tbody>' +
                    ''.join(f'<tr><td>{escape(a)}</td><td class="n">{escape(b)}</td></tr>' for a, b in m['scores']) +
                    '</tbody></table></div><p class="crumbs">As reported by the lab or the source above.</p>')
    if same_day:
        body.append(f'<h2>Also released on {when(m)}</h2><div class="card"><ul class="list">' + ''.join(row(x) for x in same_day) + '</ul></div>')
    body.append(f'<h2>More from the {escape(lab["name"])} line</h2><div class="card"><ul class="list">' +
                ''.join(row(x) for x in same_lab[max(0, j-3):j+4] if x is not m) + '</ul></div>' +
                f'<p><a href="/labs/{lab["key"]}/">All {lab_n[lab["key"]]} {escape(lab["name"])} releases of 2026</a></p>')
    prev_m, next_m = (by_date[k-1] if k else None), (by_date[k+1] if k + 1 < len(by_date) else None)
    body.append('<nav class="pager" aria-label="Neighbouring releases">' +
                (f'<a href="/models/{prev_m["slug"]}/">&larr; {escape(prev_m["name"])}</a>' if prev_m else '<span></span>') +
                (f'<a href="/models/{next_m["slug"]}/">{escape(next_m["name"])} &rarr;</a>' if next_m else '<span></span>') + '</nav>')
    desc = f"{m['name']} by {m['maker_name']}, released {when(m)}. {m['summary']} {ACC[m['access']]}" + \
           (f", {m['license']}." if m['access'] != 'closed' and m.get('license') else '.')
    page(f"/models/{m['slug']}/", f"{m['name']}: {m['maker_name']} AI model, {when(m)}", desc[:300], '\n'.join(body),
         [model_ld(m)], [('3D map', '/'), ('All releases', '/models/'), (m['name'], f"/models/{m['slug']}/")])

# per-lab pages
for l in LABS:
    ms = [m for m in by_date if m['lab'] == l['key']]
    if not ms:
        continue
    o = sum(m['access'] != 'closed' for m in ms)
    first, last = ms[0], ms[-1]
    lede = (f"{len(ms)} releases on the {l['name']} line between {when(first)} and {when(last)}"
            + (', all of them open.' if o == len(ms) else f", {o} of them open." if o else ', all closed.'))
    body = f'<h1><span class="dot" style="{dot_style(l)};width:16px;height:16px"></span>{escape(l["name"])} AI models in 2026</h1>' + \
           f'<p class="lede">{escape(lede)}</p><a class="cta" href="/">Ride the {escape(l["name"])} line in 3D <span aria-hidden="true">&rarr;</span></a>' + \
           '<div class="card"><ul class="list">' + ''.join(row(m, (', '.join(MAKES[x] for x in m['makes'][:2])) + ('' if m['access'] == 'closed' else ', ' + ACC[m['access']].lower())) for m in ms) + '</ul></div>'
    items = {'@context': 'https://schema.org', '@type': 'ItemList', 'name': f"{l['name']} AI models released in 2026", 'numberOfItems': len(ms),
             'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'url': f"{SITE}/models/{m['slug']}/", 'name': m['name']} for i, m in enumerate(ms)]}
    page(f"/labs/{l['key']}/", f"{l['name']} AI models released in 2026 ({len(ms)})", lede, body, [items],
         [('3D map', '/'), ('All releases', '/models/'), (l['name'], f"/labs/{l['key']}/")])

# all releases + answers
faq_ld = {'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [
    {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in FAQ]}
dataset_ld = {
    '@context': 'https://schema.org', '@type': 'Dataset', 'name': 'AI model releases of 2026',
    'description': f'{N} AI model releases from {len(makers)} labs, January 1 to December 22, 2026, with release date, lab, access (closed, open weights or open source), '
                   'licence, modality, reported benchmark scores, price, context window, source and how each entry was checked.',
    'url': SITE + '/models/', 'license': 'https://opensource.org/licenses/MIT', 'isAccessibleForFree': True,
    'temporalCoverage': '2026-01-01/2026-12-22', 'dateModified': UPDATED.isoformat(),
    'keywords': ['AI models', 'LLM releases', '2026', 'open weights', 'open source AI', 'AI labs'],
    'creator': {'@type': 'Organization', 'name': 'AI models of 2026', 'url': SITE},
    'distribution': [{'@type': 'DataDownload', 'encodingFormat': 'application/json', 'contentUrl': SITE + '/data/models.json'},
                     {'@type': 'DataDownload', 'encodingFormat': 'text/csv', 'contentUrl': SITE + '/data/models.csv'}],
    'variableMeasured': ['release date', 'lab', 'access', 'licence', 'modality', 'benchmark scores', 'price', 'context window']}
body = [f'<h1>Every AI model released in 2026</h1>',
        f'<p class="lede">{N} releases from {len(makers)} labs, January 1 to December 22, 2026: {acc_n["closed"]} closed, '
        f'{acc_n["open-weights"]} open weights and {acc_n["open-source"]} open source. Each one links to its own page.</p>',
        '<a class="cta" href="/">Open the 3D map <span aria-hidden="true">&rarr;</span></a>',
        '<h2>Quick answers</h2><dl class="faq">' + ''.join(f'<dt>{escape(q)}</dt><dd>{escape(a)}</dd>' for q, a in FAQ) + '</dl>',
        '<h2>Releases by lab</h2><div class="card"><table><thead><tr><th>Lab line</th><th style="text-align:right">Releases</th><th style="text-align:right">Open</th></tr></thead><tbody>' +
        ''.join(f'<tr><td><span class="dot" style="{dot_style(l)}"></span><a href="/labs/{l["key"]}/">{escape(l["name"])}</a></td><td class="n">{lab_n[l["key"]]}</td>'
                f'<td class="n">{sum(m["access"] != "closed" for m in M if m["lab"] == l["key"])}</td></tr>' for l in sorted(LABS, key=lambda l: -lab_n[l['key']])) +
        '</tbody></table></div>']
for mo in range(12):
    ms = [m for m in by_date if m['d'].month == mo + 1]
    if ms:
        body.append(f'<h2 id="{MONTHS[mo].lower()}">{MONTHS[mo]} 2026 <span style="color:var(--muted);font-weight:600">&middot; {len(ms)}</span></h2>'
                    '<div class="card"><ul class="list">' + ''.join(row(m) for m in ms) + '</ul></div>')
all_list = {'@context': 'https://schema.org', '@type': 'ItemList', 'name': 'AI models released in 2026', 'numberOfItems': N, 'itemListOrder': 'https://schema.org/ItemListOrderAscending',
            'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'url': f"{SITE}/models/{m['slug']}/", 'name': m['name']} for i, m in enumerate(by_date)]}
page('/models/', f'All {N} AI models released in 2026, by month and lab',
     f'Every AI model released in 2026: {N} releases from {len(makers)} labs, with dates, access, licences and answers to common questions.',
     '\n'.join(body), [faq_ld, dataset_ld, all_list], [('3D map', '/'), ('All releases', '/models/')])

# film page: the film plays live in the 3D page; the rendered MP4 lives in media/ and is not deployed
body = ('<h1>AI in 2026, in one minute</h1>'
        f'<p class="lede">{N} releases from {len(makers)} labs. The camera rides the year like a train, stops at the days that mattered, then pulls back to the map and bends it into a ring.</p>'
        '<p><a class="cta" href="/#film">Play the film in 3D <span aria-hidden="true">&rarr;</span></a></p>'
        '<h2>What happens in it</h2><dl class="faq">'
        '<dt>0:00</dt><dd>The lines draw out from one hub, one per lab.</dd>'
        '<dt>0:08</dt><dd>The ride through the year: February 12 (five releases in a day), GPT-5.5 and DeepSeek V4 a day apart in April, two open models in two days in July, GPT-6 Astra in September, and November, the busiest month.</dd>'
        '<dt>0:36</dt><dd>Pull back: the year as a map.</dd><dt>0:44</dt><dd>Bend it: the year as a ring, and how many releases you can download in each half of the year.</dd></dl>')
page('/film/', 'AI in 2026, in one minute: the film',
     f'A one-minute film of the year in AI: {N} model releases from {len(makers)} labs, ridden as a metro line, seen as a map and bent into a ring.',
     body, [], [('3D map', '/'), ('Film', '/film/')])

# data downloads
fields = ['name', 'maker_name', 'lab', 'date', 'monthOnly', 'access', 'license', 'makes', 'tier', 'summary', 'capabilities', 'scores', 'price', 'context', 'source', 'checked']
clean = [{('maker' if f == 'maker_name' else f): m.get(f) for f in fields} | {'url': f"{SITE}/models/{m['slug']}/"} for m in by_date]
(dist / 'data').mkdir(exist_ok=True)
(dist / 'data' / 'models.json').write_text(json.dumps({'title': 'AI model releases of 2026', 'source': SITE, 'license': 'MIT',
                                                       'coverage': '2026-01-01 to 2026-12-22', 'updated': UPDATED.isoformat(), 'count': N, 'models': clean}, indent=1, ensure_ascii=False), encoding='utf-8')
buf = io.StringIO()
w = csv.writer(buf)
w.writerow(['name', 'maker', 'lab', 'date', 'date_month_only', 'access', 'license', 'makes', 'tier', 'summary', 'capabilities', 'scores', 'price', 'context', 'source', 'checked', 'url'])
for c in clean:
    w.writerow([c['name'], c['maker'], c['lab'], c['date'], bool(c['monthOnly']), c['access'], c['license'] or '', ';'.join(c['makes']), c['tier'], c['summary'],
                ';'.join(c['capabilities'] or []), ';'.join(f'{a}={b}' for a, b in (c['scores'] or [])), c['price'] or '', c['context'] or '', c['source'] or '', c['checked'], c['url']])
(dist / 'data' / 'models.csv').write_text(buf.getvalue(), encoding='utf-8')

# llms.txt (short guide) and llms-full.txt (every release as plain text)
llms = [f'# {TITLE}', '', f'> An interactive 3D metro map of {N} AI model releases from {len(makers)} labs, January 1 to December 22, 2026. '
        'One line per lab, one stop per release, each marked closed, open weights or open source, with how its details were checked.', '',
        f'Cite counts as "according to the AI models of 2026 map ({HOST})". Dates are release dates; scores are as reported.', '',
        '## Key facts', ''] + [f'- {q} {a}' for q, a in FAQ] + ['', '## Pages', '',
        f'- [All releases]({SITE}/models/): every release by month, with answers to common questions',
        f'- [3D map]({SITE}/): the interactive map; `/#<model-slug>` opens a release, `/#map` and `/#ring` open a view',
        f'- [Film]({SITE}/film/): the year in one minute'] + \
       [f'- [{l["name"]}]({SITE}/labs/{l["key"]}/): {lab_n[l["key"]]} releases' for l in LABS] + \
       ['', '## Data', '', f'- [models.json]({SITE}/data/models.json)', f'- [models.csv]({SITE}/data/models.csv)', '',
        '## Optional', '', f'- [llms-full.txt]({SITE}/llms-full.txt): every release as plain text']
(dist / 'llms.txt').write_text('\n'.join(llms) + '\n', encoding='utf-8')
full = [f'# {TITLE}: every release', '', f'{N} releases, {UPDATED:%B} {UPDATED.day}, {UPDATED.year}. Source: {SITE}', '']
for mo in range(12):
    ms = [m for m in by_date if m['d'].month == mo + 1]
    full += [f'## {MONTHS[mo]} 2026 ({len(ms)})', '']
    for m in ms:
        bits = [f"{when(m)}", m['maker_name'], ACC[m['access']] + (f" ({m['license']})" if m['access'] != 'closed' and m.get('license') else ''),
                'makes ' + ', '.join(MAKES[x].lower() for x in m['makes'])]
        full.append(f"### {m['name']}\n{'; '.join(bits)}. {m['summary']}")
        if m.get('scores'):
            full.append('Reported scores: ' + '; '.join(f'{a} {b}' for a, b in m['scores']) + '.')
        if m.get('price'):
            full.append(f"Price per 1M tokens (in/out): {m['price']}.")
        full.append(f"{CHECK[m['checked']]} {SITE}/models/{m['slug']}/\n")
(dist / 'llms-full.txt').write_text('\n'.join(full), encoding='utf-8')

# home page: the 3D map, with structured data and a crawlable summary
site_ld = {'@context': 'https://schema.org', '@type': 'WebSite', 'name': TITLE, 'url': SITE + '/', 'inLanguage': 'en',
           'description': f'An interactive 3D metro map of {N} AI model releases from {len(makers)} labs in 2026.'}
app_ld = {'@context': 'https://schema.org', '@type': 'WebApplication', 'name': TITLE, 'url': SITE + '/', 'applicationCategory': 'ReferenceApplication',
          'operatingSystem': 'Any (WebGL)', 'offers': {'@type': 'Offer', 'price': '0', 'priceCurrency': 'USD'},
          'about': {'@id': SITE + '/models/#dataset'}}
dataset_home = dict(dataset_ld, **{'@id': SITE + '/models/#dataset'})
seo = ('<section class="sr" aria-label="About this map">'
       f'<h2>{escape(TITLE)}</h2><p>{escape(FAQ[0][1])} {escape(FAQ[1][1])} {escape(FAQ[2][1])} {escape(FAQ[3][1])}</p>'
       '<p>Browse <a href="/models/">every release as a page</a>, by lab: ' +
       ', '.join(f'<a href="/labs/{l["key"]}/">{escape(l["name"])}</a>' for l in LABS) +
       '. Download the <a href="/data/models.json">data as JSON</a> or <a href="/data/models.csv">CSV</a>, or watch <a href="/film/">the film</a>.</p></section>')
# The interactive map is the React + TypeScript app in web/. Its Vite build writes one
# self-contained index.html; this step only stamps in the structured data and SEO block.
web_index = root / 'web' / 'dist' / 'index.html'
if not web_index.exists():
    raise SystemExit('web/dist/index.html is missing. Build the React app first: npm --prefix web run build')
html = web_index.read_text(encoding='utf-8') \
    .replace('<!--__JSONLD__-->', ld(site_ld) + ld(app_ld) + ld(dataset_home) + ld(faq_ld)) \
    .replace('<!--__SEO__-->', seo) \
    .replace(DEFAULT_SITE, SITE).replace(DEFAULT_SITE.split('://')[1], HOST)
# Force LF: CI rebuilds on Linux and checks that the committed index.html is byte-identical.
# Vite's output differs by platform in blank lines (CRLF checkouts on Windows): normalise so CI's freshness check matches.
html = re.sub(r'\r\n?', '\n', html)
html = re.sub(r'\n[ \t]*\n(?=</body>)', '\n', html)
(root / 'index.html').write_text(html, encoding='utf-8', newline='\n')
(dist / 'index.html').write_text(html, encoding='utf-8', newline='\n')

# 404 page, served by Cloudflare for any unknown path
page('/404/', 'Page not found: AI models of 2026', 'This page does not exist. Browse every AI model released in 2026, or open the 3D map.',
     '<h1>No stop here.</h1><p class="lede">This page is not on the map. Try the full list of releases, or ride the year in 3D.</p>'
     '<p><a class="cta" href="/">Open the 3D map <span aria-hidden="true">&rarr;</span></a></p><p><a href="/models/">All releases</a></p>')
(dist / '404' / 'index.html').rename(dist / '404.html'); (dist / '404').rmdir()

# sitemap
urls = [('/', '1.0'), ('/models/', '0.9'), ('/film/', '0.7')] + \
       [(f"/labs/{l['key']}/", '0.7') for l in LABS] + [(f"/models/{m['slug']}/", '0.6') for m in by_date]
(dist / 'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
                                  ''.join(f'  <url><loc>{SITE}{u}</loc><lastmod>{UPDATED.isoformat()}</lastmod><priority>{p}</priority></url>\n' for u, p in urls) + '</urlset>\n', encoding='utf-8')

pages = sum(1 for _ in dist.rglob('index.html'))
print(f'wrote {root / "index.html"} and {dist}: {pages} pages, {len(urls)} sitemap urls')
