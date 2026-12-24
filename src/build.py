"""Builds the site.

1. Takes the React app's single-file build (web/dist/index.html), stamps in structured data and a
   crawlable summary, and writes index.html at the repo root. Build the app first:
   npm --prefix web run build
2. Assembles dist/, which Cloudflare serves:
     site.js                    the hall behind the page headers (web/src/lib/trails.js + src/site.js)
     index.html                 the map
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
UPDATED = date(2026, 12, 24)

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
     f"This map counts {N} AI model releases from {len(makers)} labs between January 1 and December 24, 2026: "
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
     'Scores are as the labs reported them. '
     'Many dates, licences and sizes come from the release records of The AI Engineering (theaiengineering.com/releases), used under CC BY 4.0.'),
]

# ---------- shared page shell ----------
CSS = """
:root{--bg:#101214;--surface:#191b1e;--soft:#26292d;--ink:#f4f4f1;--muted:#b0b5ba;--line:rgba(255,255,255,.13);--focus:#8db4ff;--signal:#ffc81f;color-scheme:dark}
@media (prefers-color-scheme:light){:root:not([data-theme=dark]){--bg:#f6f6f3;--surface:#fff;--soft:#eeefec;--ink:#14171a;--muted:#545b63;--line:rgba(20,23,26,.14);--focus:#1f5eff;color-scheme:light}
 :root:not([data-theme=dark]) [style*="--cd"]{--l:var(--c);--on:var(--onc)}}
:root[data-theme=light]{--bg:#f6f6f3;--surface:#fff;--soft:#eeefec;--ink:#14171a;--muted:#545b63;--line:rgba(20,23,26,.14);--focus:#1f5eff;color-scheme:light}
[style*="--cd"]{--l:var(--cd);--on:var(--ond)}
:root[data-theme=light] [style*="--cd"]{--l:var(--c);--on:var(--onc)}
*,*::before,*::after{box-sizing:border-box}html{-webkit-text-size-adjust:100%;scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--ink);font:500 16px/1.6 Overpass,system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}
i,em{font-style:normal}a{color:inherit;text-decoration-color:color-mix(in srgb,currentColor 40%,transparent);text-underline-offset:3px}a:hover{text-decoration-color:currentColor}
:focus-visible{outline:2px solid var(--focus);outline-offset:3px;border-radius:4px}
.wrap{max-width:1080px;margin:0 auto;padding:0 24px}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}

/* the hall */
.hero{position:relative;overflow:hidden;color:#f4f2ea;background:linear-gradient(#17191b,#0c0d0e 62%,#1a1c1e 62%,#101112);color-scheme:dark;--focus:#fff}
.hall{position:absolute;inset:0;width:100%;height:100%}
.hero>.in{position:relative;display:flex;flex-direction:column;align-items:center;min-height:min(660px,88svh);padding:0 20px 40px}
.short>.in{min-height:min(560px,80svh)}
header.site{position:absolute;inset:0 0 auto;z-index:2;color:#f4f2ea;--focus:#fff;background:linear-gradient(rgba(8,9,10,.96) 45%,transparent)}
header.site .wrap{display:flex;align-items:center;gap:12px;height:64px}
header.site .home{display:flex;align-items:center;gap:10px;font:800 21px/1 "Big Shoulders Display","Arial Narrow",sans-serif;text-decoration:none;white-space:nowrap}
header.site nav{margin-left:auto;display:flex;gap:4px;font-size:15px;font-weight:700}
header.site nav a{display:grid;place-items:center;min-height:44px;padding:0 14px;border-radius:6px;text-decoration:none}
header.site nav a:hover,header.site nav a[aria-current]{background:#26292b}

/* what hangs in it: a departures board, or a line sign in the lab's colour */
.board,.sign{position:relative;max-width:100%;margin:112px 0 auto}
.board::before,.board::after,.sign::before,.sign::after{content:"";position:absolute;bottom:100%;width:8px;height:60vh;background:linear-gradient(90deg,#1a1b1c,#77797a 35%,#3a3c3d 60%,#121314)}
.board::before,.sign::before{left:12%}.board::after,.sign::after{right:12%}
.board{--cw:clamp(26px,4.6vw,58px);padding:22px 24px 18px;border-radius:6px;background:linear-gradient(#26282a,#1b1d1e 3%,#161718 92%,#0d0e0f);box-shadow:inset 0 1px 0 #4a4d4f,inset 0 0 0 1px #2c2e30,0 2px 0 #050505,0 40px 60px -20px rgba(0,0,0,.85)}
.board h1{margin:0;font-size:0}
.cells{display:flex;flex-wrap:wrap;gap:calc(var(--cw)*.12) calc(var(--cw)*.7);max-width:calc(var(--cw)*16.4)}
.cells>span{display:flex;gap:calc(var(--cw)*.06)}
.cell{position:relative;width:var(--cw);height:calc(var(--cw)*1.42);font:800 calc(var(--cw)*1.34)/calc(var(--cw)*1.42) "Big Shoulders Display","Arial Narrow",sans-serif;text-align:center;border-radius:calc(var(--cw)*.07);background:#060606;box-shadow:0 1px 0 #34373a}
.cell.lit{color:var(--signal)}
.cell i{position:absolute;left:0;right:0;height:calc(50% - .5px);overflow:hidden}
.cell i:first-child{top:0;border-radius:calc(var(--cw)*.07) calc(var(--cw)*.07) 0 0;background:linear-gradient(#2b2d2e,#212324)}
.cell i:last-child{bottom:0;border-radius:0 0 calc(var(--cw)*.07) calc(var(--cw)*.07);background:linear-gradient(#18191a,#1f2122)}
.cell b{position:absolute;left:0;right:0;height:calc(var(--cw)*1.42);font-weight:inherit}.cell i:first-child b{top:0}.cell i:last-child b{bottom:0}
.cell::before,.cell::after{content:"";position:absolute;z-index:1;top:calc(50% - var(--cw)*.07);width:calc(var(--cw)*.045);height:calc(var(--cw)*.14);background:#000;box-shadow:0 0 0 .5px #45484a}.cell::before{left:0}.cell::after{right:0}
.board .lede{margin:16px 0 0;padding-top:14px;border-top:1px solid #0a0a0a;box-shadow:inset 0 1px 0 #2c2f31;width:0;min-width:100%;max-width:none;color:#d2d3ce}
.sign{width:max-content;min-width:min(560px,100%);padding:26px 34px 28px;border-radius:14px;background:var(--cd);color:var(--ond);box-shadow:inset 0 0 0 5px var(--cd),inset 0 0 0 8px color-mix(in srgb,var(--ond) 88%,transparent),0 3px 0 rgba(0,0,0,.6),0 40px 60px -20px rgba(0,0,0,.85)}
.sign h1{margin:4px 0 10px;font:900 clamp(44px,8vw,104px)/.88 "Big Shoulders Display","Arial Narrow",sans-serif;text-wrap:balance;overflow-wrap:anywhere;max-width:11em}
.sign p{margin:0;font-weight:700;font-size:17px}.sign a{text-decoration-thickness:2px}
.go{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin-top:36px}
.cta{display:inline-flex;align-items:center;gap:12px;min-height:54px;padding:0 26px;border-radius:6px;background:var(--signal);color:#14120a;text-decoration:none;font-weight:800;font-size:17px;transition:transform .15s cubic-bezier(.23,1,.32,1),background .15s}
.cta:hover{background:#ffd34d}.cta:active{transform:scale(.97)}.cta.alt{background:#141516;color:#f4f2ea;box-shadow:inset 0 0 0 1px #45484a;font-weight:700}.cta.alt:hover{background:#2a2d2f}

/* the pages under it */
.crumbs{font-size:14px;color:var(--muted);margin:28px 0 0}.crumbs a{text-decoration:none}.crumbs a:hover{text-decoration:underline}
h2{font:800 clamp(30px,4vw,40px)/1 "Big Shoulders Display","Arial Narrow",sans-serif;margin:64px 0 18px;text-wrap:balance}h2 small{margin-left:8px;font:700 16px Overpass,sans-serif;color:var(--muted)}
.lede{font-size:clamp(17px,1.7vw,20px);line-height:1.5;margin:0;max-width:62ch;text-wrap:pretty}
.intro{margin-top:26px;font-weight:600;font-size:clamp(20px,2.3vw,27px);line-height:1.35}
.note{font-size:14px;color:var(--muted);margin:12px 0 0}
.two{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:0 56px;align-items:start}
.keys{display:flex;flex-wrap:wrap;gap:12px;margin:28px 0 0;padding:0}
.keys>div{flex:1 1 200px;padding:18px 20px;border-radius:14px;background:var(--surface);box-shadow:0 0 0 1px var(--line)}
.keys dt{font-size:14px;color:var(--muted)}.keys dd{margin:2px 0 0;font:800 30px/1.1 "Big Shoulders Display","Arial Narrow",sans-serif}.keys dd small{display:block;margin-top:5px;font:500 14px/1.4 Overpass,sans-serif;color:var(--muted)}
.facts{display:grid;grid-template-columns:minmax(110px,auto) 1fr;margin:0}
.facts dt,.facts dd{margin:0;padding:12px 0;border-top:1px solid var(--line)}.facts dt{color:var(--muted);padding-right:22px}.facts dd{font-weight:700}
.can{list-style:none;margin:0;padding:0}.can li{position:relative;padding:12px 0 12px 30px;border-top:1px solid var(--line);font-weight:600}.can li::before{content:"";position:absolute;left:0;top:21px;width:18px;height:6px;border-radius:3px;background:var(--l)}
.score{margin:0;display:grid;grid-template-columns:1fr auto}.score dt,.score dd{margin:0;padding:12px 0 6px;font-weight:700}.score dd{font-variant-numeric:tabular-nums}.score i{grid-column:1/-1;height:8px;border-radius:4px;background:var(--soft);overflow:hidden}.score i u{display:block;height:100%;border-radius:4px;background:var(--l)}.score i.no{height:1px;background:var(--line)}
/* stops down a line */
.ride{list-style:none;margin:0;padding:0}.ride li{position:relative;padding-left:46px}
.ride li::before{content:"";position:absolute;left:11px;top:0;bottom:0;width:8px;background:var(--l)}.ride li:first-child::before{top:50%}.ride li:last-child::before{bottom:50%}
.ride li::after{content:"";position:absolute;left:6px;top:calc(50% - 9px);width:18px;height:18px;border-radius:50%;background:var(--bg);border:4px solid var(--ink)}
.ride .big::after{left:2px;top:calc(50% - 13px);width:26px;height:26px;border-width:6px}.ride .open::after{background:radial-gradient(circle,var(--ink) 0 28%,var(--bg) 32%)}
.ride a,.list a.r{display:grid;grid-template-columns:70px minmax(0,1.4fr) minmax(0,1fr);gap:16px;align-items:center;min-height:52px;padding:8px 12px;border-radius:8px;text-decoration:none}
.ride a:hover,.list a.r:hover{background:var(--soft)}.ride a[aria-current]{background:var(--soft)}
.d{font-weight:700;font-variant-numeric:tabular-nums}.nm{font-weight:800;line-height:1.3}.x{font-size:15px;color:var(--muted);text-align:right}
.list{list-style:none;margin:0;padding:0}.list li{border-top:1px solid var(--line)}.list li:first-child{border-top:3px solid var(--ink)}
.list a.r{grid-template-columns:70px 24px minmax(0,1.4fr) minmax(0,1fr)}.dot{display:block;width:24px;height:8px;border-radius:4px;background:var(--l)}
/* labs as lines of their own length */
.lines{list-style:none;margin:0;padding:0}.lines a{display:grid;grid-template-columns:130px 1fr 40px 96px;gap:14px;align-items:center;min-height:48px;padding:0 12px;margin:0 -12px;border-radius:8px;text-decoration:none;font-weight:800}
.lines a:hover{background:var(--soft)}.lines i{position:relative;display:block;height:8px}.lines u{position:absolute;inset:0 auto 0 0;border-radius:4px;background:var(--l)}.lines u::after{content:"";position:absolute;right:-4px;top:-6px;width:20px;height:20px;border-radius:50%;background:var(--bg);border:4px solid var(--l)}
.lines b{text-align:right;font-variant-numeric:tabular-nums}.lines span:last-child{font-size:14px;font-weight:500;color:var(--muted);text-align:right}
.faq{columns:2;column-gap:48px;margin:0}.faq div{break-inside:avoid;padding:16px 0;border-top:1px solid var(--line)}.faq dt{font-weight:800;font-size:17px;line-height:1.35}.faq dd{margin:6px 0 0;color:var(--muted)}
.jump{display:flex;flex-wrap:wrap;gap:6px;margin:0;padding:0;list-style:none}.jump a{display:block;min-height:44px;padding:10px 14px;border-radius:8px;background:var(--soft);font-weight:700;text-decoration:none}.jump a:hover{background:var(--ink);color:var(--bg)}
.cue{margin:0}.cue>div{display:grid;grid-template-columns:120px 1fr;gap:20px;padding:22px 0;border-top:1px solid var(--line);align-items:baseline}.cue dt{font:900 48px/1 "Big Shoulders Display","Arial Narrow",sans-serif}.cue dd{margin:0;font-size:18px;max-width:60ch}
.pager{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:64px}.pager a{display:block;padding:20px 22px;border-radius:14px;background:var(--surface);box-shadow:0 0 0 1px var(--line);text-decoration:none;font:800 26px/1.1 "Big Shoulders Display","Arial Narrow",sans-serif}.pager a:hover{background:var(--soft)}.pager small{display:block;margin-bottom:6px;font:500 14px Overpass,sans-serif;color:var(--muted)}.pager a:last-child:not(:first-child){text-align:right}
footer{margin-top:96px;padding:28px 0 0;border-top:1px solid var(--line);font-size:15px;color:var(--muted);overflow:hidden}footer .wrap{display:flex;flex-wrap:wrap;gap:4px 22px}footer a{padding:8px 0;font-weight:700;color:var(--ink)}footer p a{padding:0;font-weight:400;color:inherit;text-decoration:underline}footer p{flex:1 0 100%;max-width:70ch}
.track{display:grid;gap:7px;margin:36px 0 0;transform:skewX(-45deg);transform-origin:0 100%;margin-left:-60px;margin-right:-60px}.track i{height:9px;background:var(--l)}
@media (max-width:820px){.two{display:block}.faq{columns:1}}
@media (max-width:600px){.wrap{padding:0 16px}header.site .home span{display:none}header.site nav a{padding:0 11px}.board{--cw:min(9.4vw,40px);padding:16px 14px;width:100%}.board,.sign{margin-top:92px}.sign{padding:22px 24px 24px;width:100%}
 .ride a{grid-template-columns:56px 1fr;gap:4px 10px}.list a.r{grid-template-columns:56px 10px 1fr;gap:4px 10px}.x{grid-column:2;text-align:left;font-size:14px;line-height:1.3}.list .x{grid-column:3}.dot{width:10px;height:10px;border-radius:50%}.ride li{padding-left:38px}
 .lines a{grid-template-columns:96px 1fr 28px}.lines span:last-child{display:none}.cue>div{grid-template-columns:84px 1fr;gap:12px}.cue dt{font-size:36px}.go{width:100%}.go .cta{flex:1 1 100%;justify-content:center}.pager a{padding:16px;font-size:21px}}
@media (prefers-reduced-motion:reduce){*{transition:none!important;scroll-behavior:auto!important}}
"""

MARK = ('<svg width="28" height="28" viewBox="0 0 30 30" aria-hidden="true"><path d="M3 22 L11 14 H19 L27 6" fill="none" stroke="#ff5a3c" stroke-width="4" '
        'stroke-linecap="round" stroke-linejoin="round"/><path d="M3 8 H12 L20 16 H27" fill="none" stroke="#3b72f4" stroke-width="4" stroke-linecap="round" '
        'stroke-linejoin="round"/><circle cx="15" cy="14" r="4" fill="#0e0f10" stroke="#f4f2ea" stroke-width="2.2"/></svg>')


def ink_on(hex_):
    """Black or white, whichever reads better on a line colour. Same rule as inkOn() in web/src/lib/models.ts."""
    c = [int(hex_[i:i+2], 16) / 255 for i in (1, 3, 5)]
    c = [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c]
    return '#0b0c0e' if .2126 * c[0] + .7152 * c[1] + .0722 * c[2] > .19 else '#ffffff'


def dot_style(l):
    dark = l.get('colorDark') or l['color']
    return f"--c:{l['color']};--cd:{dark};--onc:{ink_on(l['color'])};--ond:{ink_on(dark)}"


def hall(focus=None, horizon=.62):
    colors = ' '.join(l.get('colorDark') or l['color'] for l in LABS)
    return f'<canvas class="hall" aria-hidden="true" data-colors="{colors}" data-horizon="{horizon}"' + ('' if focus is None else f' data-focus="{focus}"') + '></canvas>'


def board(title, lede, actions=''):
    """The departures board. The heading is real text; the turning leaves beside it are decoration."""
    cells = ''.join('<span>' + ''.join(f'<span class="cell{" lit" if ch.isdigit() else ""}" data-c="{escape(ch)}"><i><b>{escape(ch)}</b></i><i><b>{escape(ch)}</b></i></span>'
                                       for ch in word) + '</span>' for word in title.upper().replace(',', '').split())
    return (f'<section class="hero">{hall()}<div class="in"><div class="board"><h1><span class="sr">{escape(title)}</span><span class="cells" aria-hidden="true">{cells}</span></h1>'
            f'<p class="lede">{lede}</p></div><div class="go">{actions}</div></div></section>')


def sign(lab, top, title, bottom, actions=''):
    """An enamel line sign in the lab's colour, over a floor where only that lab's line is lit."""
    return (f'<section class="hero short">{hall(LABS.index(lab), .6)}<div class="in"><div class="sign" style="{dot_style(lab)}"><p>{top}</p><h1>{escape(title)}</h1><p>{bottom}</p></div>'
            f'<div class="go">{actions}</div></div></section>')


def ld(obj):
    return '<script type="application/ld+json">' + json.dumps(obj, ensure_ascii=False).replace('</', '<\\/') + '</script>'


def crumbs_ld(items):
    return {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
        {'@type': 'ListItem', 'position': i + 1, 'name': n, 'item': SITE + u} for i, (n, u) in enumerate(items)]}


def clip(text, n=158):
    return text if len(text) <= n else text[:n].rsplit(' ', 1)[0].rstrip(',;:') + '…'


def page(path, title, desc, body, schemas=(), crumbs=None, hero=''):
    url = SITE + path
    desc = clip(desc)
    crumb_html = ''
    if crumbs:
        crumb_html = '<p class="crumbs">' + ' / '.join(f'<a href="{u}">{escape(n)}</a>' for n, u in crumbs[:-1]) + f' / <span>{escape(crumbs[-1][0])}</span></p>'
        schemas = list(schemas) + [crumbs_ld(crumbs)]
    nav = ''.join(f'<a href="{u}"{" aria-current=page" if u == path else ""}>{n}</a>' for u, n in (('/#map', 'Map'), ('/models/', 'Releases'), ('/film/', 'Film')))
    html = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(title)}</title>
<meta name="description" content="{escape(desc)}">
<link rel="canonical" href="{url}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta name="theme-color" content="#17191b" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#17191b" media="(prefers-color-scheme: dark)">
<meta property="og:type" content="website">
<meta property="og:site_name" content="{escape(TITLE)}">
<meta property="og:title" content="{escape(title)}">
<meta property="og:description" content="{escape(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}/og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@700;800;900&family=Overpass:wght@500;600;700;800&display=swap" rel="stylesheet">
<script>try{{var t=localStorage.getItem('theme');if(t==='light'||t==='dark')document.documentElement.setAttribute('data-theme',t)}}catch(e){{}}</script>
<style>{CSS}</style>
<script src="/site.js" defer></script>
{''.join(ld(s) for s in schemas)}
</head>
<body>
<header class="site"><div class="wrap"><a class="home" href="/">{MARK}<span>AI models of 2026</span></a>
<nav aria-label="Site">{nav}</nav></div></header>
{hero}
<main class="wrap">
{crumb_html}
{body}
</main>
<footer><div class="wrap">
<a href="/#map">Open the map</a><a href="/models/">All {N} releases</a><a href="/data/models.json">Data (JSON)</a><a href="/data/models.csv">Data (CSV)</a><a href="/llms.txt">llms.txt</a>
<p>Data covers January 1 to December 24, 2026, last updated {UPDATED:%B} {UPDATED.day}, {UPDATED.year}. Each release says how its details were checked. MIT licence. Many entries adapt release records from <a href="https://theaiengineering.com/releases">The AI Engineering</a>, under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</p>
</div><div class="track" aria-hidden="true">{TRACK}</div></footer>
</body>
</html>
"""
    out = dist / path.strip('/') / 'index.html' if path != '/' else dist / 'index.html'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(html, encoding='utf-8')
    return url


TRACK = ''.join(f'<i style="{dot_style(l)}"></i>' for l in LABS)


def access_word(m):
    return ACC[m['access']]


def row(m):
    """One release in a plain list."""
    x = m['maker_name'] + ('' if m['access'] == 'closed' else ', ' + access_word(m).lower())
    return (f'<li><a class="r" href="/models/{m["slug"]}/"><span class="d">{short(m)}</span><span class="dot" style="{dot_style(LAB[m["lab"]])}"></span>'
            f'<span class="nm">{escape(m["name"])}</span><span class="x">{escape(x)}</span></a></li>')


def stops(ms, lab, here=None):
    """Releases as stops down the lab's own line, marked the way the map marks them."""
    out = []
    for m in ms:
        cls = ' '.join(c for c, on in (('big', m['tier'] == 1), ('open', m['access'] != 'closed')) if on)
        x = (', '.join(MAKES[k] for k in m['makes'][:2]) + ('' if m['access'] == 'closed' else ', ' + access_word(m))).capitalize()
        out.append(f'<li{f" class={chr(34)}{cls}{chr(34)}" if cls else ""}><a href="/models/{m["slug"]}/"{" aria-current=page" if m is here else ""}><span class="d">{short(m)}</span>'
                   f'<span class="nm">{escape(m["name"])}</span><span class="x">{escape(x)}</span></a></li>')
    return f'<ul class="ride" style="{dot_style(lab)}">' + ''.join(out) + '</ul>'


def score(a, b):
    pct = re.match(r'([\d.]+)%', b)
    return f'<dt>{escape(a)}</dt><dd>{escape(b)}</dd>' + (f'<i><u style="width:{min(100, float(pct[1]))}%"></u></i>' if pct else '<i class="no"></i>')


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
(dist / 'site.js').write_text(re.sub(r'^export ', '', (root / 'web/src/lib/trails.js').read_text(encoding='utf-8'), flags=re.M) + (src / 'site.js').read_text(encoding='utf-8'), encoding='utf-8')
robots = dist / 'robots.txt'
robots.write_text(robots.read_text().replace(DEFAULT_SITE, SITE))

# per-model pages
for k, m in enumerate(by_date):
    lab = LAB[m['lab']]
    same_lab = [x for x in by_date if x['lab'] == m['lab']]
    j = same_lab.index(m)
    same_day = [x for x in by_date if x['d'] == m['d'] and x is not m and not m.get('monthOnly')]
    facts = [('Lab', m['maker_name']), ('Released', when(m)),
             ('Licence', m.get('license') if m['access'] != 'closed' else None),
             ('Makes', ', '.join(MAKES[x] for x in m['makes']).capitalize()),
             ('Source', m.get('source')), ('How it was checked', CHECK[m['checked']])]
    maker = escape(m['maker_name'])
    hero = sign(lab, f'<a href="/labs/{lab["key"]}/">{maker}</a>', m['name'], when(m) + (', flagship' if m['tier'] == 1 else ''),
                f'<a class="cta" href="/#{m["slug"]}">See it on the map <span aria-hidden="true">&rarr;</span></a>')
    short_acc, _, long_acc = ACC_LONG[m['access']].partition(': ')
    keys = [('Can I download it?', ('No' if m['access'] == 'closed' else 'Yes') + f', {short_acc.lower()}<small>{escape(long_acc[0].upper() + long_acc[1:])}</small>'),
            ('Price per 1M tokens, in / out', escape(m['price']) if m.get('price') else None),
            ('Context window', escape(m['context']) if m.get('context') else None)]
    body = [f'<p class="lede intro">{escape(m["summary"])} Released by {maker} on {when(m)}.</p>' if not m.get('monthOnly') else f'<p class="lede intro">{escape(m["summary"])} Released by {maker} in {when(m)}.</p>',
            '<dl class="keys">' + ''.join(f'<div><dt>{a}</dt><dd>{b}</dd></div>' for a, b in keys if b) + '</dl>',
            f'<div class="two" style="{dot_style(lab)}"><div>']
    if m.get('scores'):
        body.append('<h2>Reported scores</h2><dl class="score">' + ''.join(score(a, b) for a, b in m['scores']) +
                    '</dl><p class="note">As reported by the lab or the source named here.</p>')
    if m.get('capabilities'):
        body.append('<h2>What it can do</h2><ul class="can">' + ''.join(f'<li>{escape(c)}</li>' for c in m['capabilities']) + '</ul>')
    if not m.get('scores') and not m.get('capabilities'):
        body.append('<h2>What it makes</h2><ul class="can">' + ''.join(f'<li>{MAKES[x]}</li>' for x in m['makes']) + '</ul>')
    body.append('</div><div><h2>Details</h2><dl class="facts">' + ''.join(f'<dt>{a}</dt><dd>{escape(b)}</dd>' for a, b in facts if b) + '</dl></div></div>')
    body.append(f'<h2>On the {escape(lab["name"])} line</h2>' + stops(same_lab[max(0, j-3):j+4], lab, m) +
                f'<p class="note"><a href="/labs/{lab["key"]}/">All {lab_n[lab["key"]]} {escape(lab["name"])} releases of 2026</a></p>')
    if same_day:
        body.append(f'<h2>Also released on {when(m)}</h2><ul class="list">' + ''.join(row(x) for x in same_day) + '</ul>')
    prev_m, next_m = (by_date[k-1] if k else None), (by_date[k+1] if k + 1 < len(by_date) else None)
    body.append('<nav class="pager" aria-label="Neighbouring releases">' +
                (f'<a href="/models/{prev_m["slug"]}/"><small>Before this</small>{escape(prev_m["name"])}</a>' if prev_m else '<span></span>') +
                (f'<a href="/models/{next_m["slug"]}/"><small>After this</small>{escape(next_m["name"])}</a>' if next_m else '<span></span>') + '</nav>')
    desc = f"{m['name']} by {m['maker_name']}, released {when(m)}. {m['summary']} {ACC[m['access']]}" + \
           (f", {m['license']}." if m['access'] != 'closed' and m.get('license') else '.')
    page(f"/models/{m['slug']}/", f"{m['name']}: {m['maker_name']} AI model, {when(m)}", desc[:300], '\n'.join(body),
         [model_ld(m)], [('Map', '/'), ('All releases', '/models/'), (m['name'], f"/models/{m['slug']}/")], hero)

# per-lab pages
for l in LABS:
    ms = [m for m in by_date if m['lab'] == l['key']]
    if not ms:
        continue
    o = sum(m['access'] != 'closed' for m in ms)
    first, last = ms[0], ms[-1]
    lede = (f"{len(ms)} releases on the {l['name']} line between {when(first)} and {when(last)}"
            + (', all of them open.' if o == len(ms) else f", {o} of them open." if o else ', all closed.'))
    top = max(range(12), key=lambda i: sum(m['d'].month == i + 1 for m in ms))
    top_n = sum(m['d'].month == top + 1 for m in ms)
    hero = sign(l, 'AI models in 2026', l['name'], f"{len(ms)} releases", f'<a class="cta" href="/#map">Open the map <span aria-hidden="true">&rarr;</span></a>')
    big = [m for m in ms if m['tier'] == 1]
    body = (f'<p class="lede intro">{escape(lede)}</p><dl class="keys"><div><dt>Releases</dt><dd>{len(ms)}<small>{len(big)} of them flagships</small></dd></div>'
            f'<div><dt>You can download</dt><dd>{o}<small>Open weights or open source</small></dd></div>'
            f'<div><dt>Busiest month</dt><dd>{MONTHS[top]}<small>{top_n} release{"s" if top_n > 1 else ""}</small></dd></div></dl>'
            f'<h2>Every stop on the line</h2>' + stops(ms, l) + '<p class="note">A large stop is a flagship. A stop with a dot can be downloaded.</p>')
    items = {'@context': 'https://schema.org', '@type': 'ItemList', 'name': f"{l['name']} AI models released in 2026", 'numberOfItems': len(ms),
             'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'url': f"{SITE}/models/{m['slug']}/", 'name': m['name']} for i, m in enumerate(ms)]}
    page(f"/labs/{l['key']}/", f"{l['name']} AI models released in 2026 ({len(ms)})", lede, body, [items],
         [('Map', '/'), ('All releases', '/models/'), (l['name'], f"/labs/{l['key']}/")], hero)

# all releases + answers
faq_ld = {'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [
    {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in FAQ]}
dataset_ld = {
    '@context': 'https://schema.org', '@type': 'Dataset', 'name': 'AI model releases of 2026',
    'description': f'{N} AI model releases from {len(makers)} labs, January 1 to December 24, 2026, with release date, lab, access (closed, open weights or open source), '
                   'licence, modality, reported benchmark scores, price, context window, source and how each entry was checked.',
    'url': SITE + '/models/', 'license': 'https://opensource.org/licenses/MIT', 'isAccessibleForFree': True,
    'temporalCoverage': '2026-01-01/2026-12-24', 'dateModified': UPDATED.isoformat(),
    'keywords': ['AI models', 'LLM releases', '2026', 'open weights', 'open source AI', 'AI labs'],
    'creator': {'@type': 'Organization', 'name': 'AI models of 2026', 'url': SITE},
    'distribution': [{'@type': 'DataDownload', 'encodingFormat': 'application/json', 'contentUrl': SITE + '/data/models.json'},
                     {'@type': 'DataDownload', 'encodingFormat': 'text/csv', 'contentUrl': SITE + '/data/models.csv'}],
    'variableMeasured': ['release date', 'lab', 'access', 'licence', 'modality', 'benchmark scores', 'price', 'context window']}
most = max(lab_n.values())
hero = board('Every AI model released in 2026', f'{N} releases from {len(makers)} labs, January 1 to December 24, 2026: {acc_n["closed"]} closed, '
             f'{acc_n["open-weights"]} open weights and {acc_n["open-source"]} open source.', '<a class="cta" href="/#map">Open the map <span aria-hidden="true">&rarr;</span></a><a class="cta alt" href="#labs">Browse by lab</a>')
body = ['<h2>Quick answers</h2><dl class="faq">' + ''.join(f'<div><dt>{escape(q)}</dt><dd>{escape(a)}</dd></div>' for q, a in FAQ) + '</dl>',
        '<h2 id="labs">The lines, by length</h2><ul class="lines">' +
        ''.join(f'<li><a href="/labs/{l["key"]}/" style="{dot_style(l)}"><span>{escape(l["name"])}</span><i><u style="width:{100 * lab_n[l["key"]] / most:.1f}%"></u></i><b>{lab_n[l["key"]]}</b>'
                f'<span>{sum(m["access"] != "closed" for m in M if m["lab"] == l["key"])} open</span></a></li>' for l in sorted(LABS, key=lambda l: -lab_n[l['key']])) + '</ul>',
        '<h2>By month</h2><ul class="jump">' + ''.join(f'<li><a href="#{MONTHS[i].lower()}">{MONTHS[i]} {month_n[i]}</a></li>' for i in range(12) if month_n[i]) + '</ul>']
for mo in range(12):
    ms = [m for m in by_date if m['d'].month == mo + 1]
    if ms:
        body.append(f'<h2 id="{MONTHS[mo].lower()}">{MONTHS[mo]} 2026<small>{len(ms)}</small></h2><ul class="list">' + ''.join(row(m) for m in ms) + '</ul>')
all_list = {'@context': 'https://schema.org', '@type': 'ItemList', 'name': 'AI models released in 2026', 'numberOfItems': N, 'itemListOrder': 'https://schema.org/ItemListOrderAscending',
            'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'url': f"{SITE}/models/{m['slug']}/", 'name': m['name']} for i, m in enumerate(by_date)]}
page('/models/', f'All {N} AI models released in 2026, by month and lab',
     f'Every AI model released in 2026: {N} releases from {len(makers)} labs, with dates, access, licences and answers to common questions.',
     '\n'.join(body), [faq_ld, dataset_ld, all_list], [('Map', '/'), ('All releases', '/models/')], hero)

# film page: the film plays live in the 3D page; the rendered MP4 lives in media/ and is not deployed
hero = board('AI in 2026, in one minute', f'{N} releases from {len(makers)} labs. The camera rides the year like a train, stops at the days that mattered, then pulls back to the map and bends it into a ring.',
             '<a class="cta" href="/#film">Play the film <span aria-hidden="true">&rarr;</span></a>')
body = ('<h2>What happens in it</h2><dl class="cue">'
        '<div><dt>0:00</dt><dd>The lines draw out from one hub, one per lab.</dd></div>'
        '<div><dt>0:08</dt><dd>The ride through the year: February 12 (five releases in a day), GPT-5.5 and DeepSeek V4 a day apart in April, two open models in two days in July, GPT-6 Astra in September, and November, when 40 models came out in a month.</dd></div>'
        '<div><dt>0:36</dt><dd>Pull back: the year as a map.</dd></div><div><dt>0:44</dt><dd>Bend it: the year as a ring, and how many releases you can download in each half of the year.</dd></div></dl>')
page('/film/', 'AI in 2026, in one minute: the film',
     f'A one-minute film of the year in AI: {N} model releases from {len(makers)} labs, ridden as a metro line, seen as a map and bent into a ring.',
     body, [], [('Map', '/'), ('Film', '/film/')], hero)

# data downloads
fields = ['name', 'maker_name', 'lab', 'date', 'monthOnly', 'access', 'license', 'makes', 'tier', 'summary', 'capabilities', 'scores', 'price', 'context', 'source', 'checked']
clean = [{('maker' if f == 'maker_name' else f): m.get(f) for f in fields} | {'url': f"{SITE}/models/{m['slug']}/"} for m in by_date]
(dist / 'data').mkdir(exist_ok=True)
(dist / 'data' / 'models.json').write_text(json.dumps({'title': 'AI model releases of 2026', 'source': SITE, 'license': 'MIT',
                                                       'credits': 'Entries whose source is theaiengineering.com adapt release records from The AI Engineering (https://theaiengineering.com/releases), CC BY 4.0.',
                                                       'coverage': '2026-01-01 to 2026-12-24', 'updated': UPDATED.isoformat(), 'count': N, 'models': clean}, indent=1, ensure_ascii=False), encoding='utf-8')
buf = io.StringIO()
w = csv.writer(buf)
w.writerow(['name', 'maker', 'lab', 'date', 'date_month_only', 'access', 'license', 'makes', 'tier', 'summary', 'capabilities', 'scores', 'price', 'context', 'source', 'checked', 'url'])
for c in clean:
    w.writerow([c['name'], c['maker'], c['lab'], c['date'], bool(c['monthOnly']), c['access'], c['license'] or '', ';'.join(c['makes']), c['tier'], c['summary'],
                ';'.join(c['capabilities'] or []), ';'.join(f'{a}={b}' for a, b in (c['scores'] or [])), c['price'] or '', c['context'] or '', c['source'] or '', c['checked'], c['url']])
(dist / 'data' / 'models.csv').write_text(buf.getvalue(), encoding='utf-8')

# llms.txt (short guide) and llms-full.txt (every release as plain text)
llms = [f'# {TITLE}', '', f'> An interactive 3D metro map of {N} AI model releases from {len(makers)} labs, January 1 to December 24, 2026. '
        'One line per lab, one stop per release, each marked closed, open weights or open source, with how its details were checked.', '',
        f'Cite counts as "according to the AI models of 2026 map ({HOST})". Dates are release dates; scores are as reported.', '',
        '## Key facts', ''] + [f'- {q} {a}' for q, a in FAQ] + ['', '## Pages', '',
        f'- [All releases]({SITE}/models/): every release by month, with answers to common questions',
        f'- [3D map]({SITE}/): the interactive map; `/#<model-slug>` opens a release; `/#map`, `/#ride`, `/#ring` and `/#list` open a view',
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
     '', hero=board('No stop here', 'This page is not on the map. Go to the full list of releases, or open the map.',
                    '<a class="cta" href="/#map">Open the map <span aria-hidden="true">&rarr;</span></a><a class="cta alt" href="/models/">All releases</a>'))
(dist / '404' / 'index.html').rename(dist / '404.html'); (dist / '404').rmdir()

# sitemap
urls = [('/', '1.0'), ('/models/', '0.9'), ('/film/', '0.7')] + \
       [(f"/labs/{l['key']}/", '0.7') for l in LABS] + [(f"/models/{m['slug']}/", '0.6') for m in by_date]
(dist / 'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
                                  ''.join(f'  <url><loc>{SITE}{u}</loc><lastmod>{UPDATED.isoformat()}</lastmod><priority>{p}</priority></url>\n' for u, p in urls) + '</urlset>\n', encoding='utf-8')

pages = sum(1 for _ in dist.rglob('index.html'))
print(f'wrote {root / "index.html"} and {dist}: {pages} pages, {len(urls)} sitemap urls')
