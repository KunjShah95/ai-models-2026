import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as RPointer } from 'react';
import type { Release } from '../types';
import { glide, pick, useStore, type Store } from '../lib/store';
import { ACCESS, BY_DATE, DAY, LABS, MONTHS, MONTHS_LONG, START, TODAY, inkOn, makerName, monthOf, shortDate } from '../lib/models';
import { ROW, dayX, lineEnd, laneColor, lanesOf, layoutLane, type Lane, type LaneBox, type Stop } from '../lib/linemap';

const MONTH_DAY = MONTHS.map((_, i) => (Date.UTC(2026, i, 1) - START) / DAY);
const FEW = 60; // with this few on screen, every release gets its name
const DAY_PX = 16; // "Every release": how wide a day is
const dateOf = (m: Release) => (m.monthOnly ? MONTHS[monthOf(m.day)] : shortDate(m.day));

let ctx: CanvasRenderingContext2D | null = null;
function measure(text: string, strong: boolean): number {
  ctx ||= document.createElement('canvas').getContext('2d');
  if (!ctx) return text.length * 8;
  ctx.font = `${strong ? 800 : 600} 13px Overpass, system-ui, sans-serif`;
  return ctx.measureText(text).width + 1;
}

const StopView = memo(function StopView({ s, line, sel }: { s: Stop; line: number; sel: boolean }) {
  const { m } = s;
  const lone = sel && !s.level; // an unnamed tick shows its name while it is open
  const n = lone ? 1 : Math.abs(s.level), up = lone || s.level > 0;
  return (
    <button
      className={`stop t${m.tier}${s.r ? '' : ' tick'}${m.access === 'closed' ? '' : ' open'}${sel ? ' sel' : ''}${s.flip ? ' flip' : ''}${up ? '' : ' under'}`}
      data-slug={m.slug} tabIndex={sel ? 0 : -1} aria-pressed={sel}
      aria-label={`${m.name}, ${makerName(m)}, ${dateOf(m)}, ${ACCESS[m.access].name}`}
      style={{ transform: `translate(${s.x.toFixed(1)}px, ${line}px)`, '--n': n } as CSSProperties}
    >
      <i className="dot" />
      {n > 1 && <i className="stem" />}
      {n > 0 && <span className="nm">{s.label}{s.date && <em>{s.date}</em>}</span>}
    </button>
  );
});

function LaneView({ box, width, end, store, dim }: { box: LaneBox; width: number; end: number; store: Store; dim: boolean }) {
  const { lane } = box, col = laneColor(lane), f = store.filters;
  const alone = lane.maker ? f.q === lane.maker : lane.minor ? false : f.labs.size === 1 && f.labs.has(lane.lab);
  const only = () => {
    // One busy lab on its own has room for every name, so show them.
    if (!alone && lane.items.length > 14) store.patchUI({ mapAll: true });
    if (alone) store.resetFilters();
    else if (lane.maker) store.setFilters({ ...f, q: lane.maker });
    else store.setFilters({ ...f, labs: pick(new Set(LABS.map((l) => l.key)), lane.lab, LABS.map((l) => l.key)) });
  };
  const shared = lane.minor && !lane.maker;
  return (
    <div className={'lane' + (lane.minor ? ' minor' : '') + (dim ? ' dim' : '')} role="group" aria-label={`${lane.name}, ${lane.items.length} releases`}
      style={{ height: `calc(${box.height}px + var(--lh))`, '--c': col, '--on': inkOn(col) } as CSSProperties}>
      <div className="lname" style={{ '--y': box.line + 'px' } as CSSProperties}>
        {shared ? <span className="plate2">{lane.name}</span>
          : <button className="plate2" aria-pressed={alone} title={alone ? 'Show every lab' : `Show only ${lane.name}`} onClick={only}>{lane.name}</button>}
      </div>
      <div className="ltrack" style={{ width }}>
        <i className="rail" style={{ top: box.line, width: end }} />
        {box.stops.map((s) => <StopView key={s.m.id} s={s} line={box.line} sel={store.ui.sel === s.m} />)}
      </div>
    </div>
  );
}

/** What the marks mean, in words, always in sight. */
function Key({ all }: { all: boolean }) {
  return (
    <ul className="lkey" aria-label="How to read the map">
      <li><i className="kd" />Closed: app or API only</li>
      <li><i className="kd o" />You can download it</li>
      <li><i className="kd big" />Flagship</li>
      {!all && <li><i className="kt" /><p>Smaller release<span>: point at it, or pick “Every release”</span></p></li>}
    </ul>
  );
}

/** Two depths, in words: the year with its big releases, or every release with its name. */
export function MapDepth({ store }: { store: Store }) {
  useStore(store);
  const all = store.ui.mapAll;
  return (
    <div className="depth" role="group" aria-label="How much to show">
      <button data-depth="year" aria-pressed={!all} onClick={() => store.patchUI({ mapAll: false })}>Big releases</button>
      <button data-depth="all" aria-pressed={all} onClick={() => store.patchUI({ mapAll: true })}>Every release</button>
    </div>
  );
}

export function LineMap({ store }: { store: Store }) {
  useStore(store);
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, narrow: innerWidth <= 820 });
  const [fonts, setFonts] = useState(0);
  const [tip, setTip] = useState<{ m: Release; x: number; y: number; below: boolean } | null>(null);
  const [month, setMonth] = useState(11);
  const goal = useRef<number | null>(null);
  const drag = useRef<{ x: number; y: number; l: number; t: number; on: boolean } | null>(null);
  const dragged = useRef(false);
  const { sel, mapAll: all, panelOpen, focusLab, stage } = store.ui;
  const gut = size.narrow ? 0 : 148;

  useLayoutEffect(() => {
    const el = box.current!;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, narrow: innerWidth <= 820 }));
    ro.observe(el);
    setSize({ w: el.clientWidth, narrow: innerWidth <= 820 });
    // Names are measured, so measure again once the signage face is in.
    Promise.all(['600 13px Overpass', '800 13px Overpass'].map((f) => document.fonts?.load(f))).then(() => setFonts(1)).catch(() => {});
    return () => ro.disconnect();
  }, []);

  const width = all ? TODAY * DAY_PX + 256 : Math.max(size.w - gut, size.narrow ? 1060 : 820);
  const visible = BY_DATE.filter((m) => store.visible(m));
  const counts = MONTHS.map((_, i) => visible.filter((m) => monthOf(m.day) === i).length);
  const ids = visible.map((m) => m.id).join();
  const { major, minor } = useMemo(() => {
    const L = lanesOf(visible, BY_DATE);
    const lay = (lane: Lane) => layoutLane(lane, { width, all, few: visible.length <= FEW, measure, dateOf });
    return { major: L.major.map(lay), minor: L.minor.map(lay) };
  }, [ids, width, all, fonts]);

  const toDay = (day: number, smooth: boolean) => {
    const el = box.current!;
    el.scrollTo({ left: dayX(day, width, all) - 24, behavior: smooth ? glide() : 'auto' });
  };

  // Changing depth keeps your place: the open model, the month you clicked, or the newest releases.
  const first = useRef(true);
  useLayoutEffect(() => {
    if (!size.w) return;
    const day = goal.current ?? (sel ? Math.max(0, sel.day - 20) : null);
    goal.current = null;
    if (day != null) toDay(day, false);
    // The newest releases, with their names, against the right edge.
    else if (all || first.current) box.current!.scrollLeft = gut + dayX(TODAY, width, all) + (size.narrow ? 190 : 300) - box.current!.clientWidth;
    first.current = false;
  }, [all, size.w > 0]);

  // Bring the open model into the part of the map the panel leaves free.
  useEffect(() => {
    const el = box.current!;
    if (!sel || !size.w) return;
    const st = el.querySelector(`[data-slug="${sel.slug}"] .dot`);
    if (!st) return;
    const r = st.getBoundingClientRect(), b = el.getBoundingClientRect();
    const right = panelOpen && !size.narrow ? 412 : 0, low = panelOpen && size.narrow ? innerHeight * 0.58 : 0;
    const L = b.left + gut + 40, R = b.right - right - 150, T = b.top + 110, B = Math.min(b.bottom, innerHeight - low) - 60;
    const dx = r.left < L ? r.left - L : r.left > R ? r.left - R : 0, dy = r.top < T ? r.top - T : r.top > B ? r.top - B : 0;
    if (dx || dy) el.scrollBy({ left: dx, top: dy, behavior: glide() });
  }, [sel, panelOpen, all, size.w]);

  const onScroll = () => {
    if (tip) setTip(null);
    const el = box.current!, mid = el.scrollLeft + (el.clientWidth - gut) / 2;
    const i = el.scrollLeft + el.clientWidth >= gut + dayX(TODAY, width, all) + 100 ? 11 : MONTH_DAY.reduce((a, d, k) => (dayX(d, width, all) <= mid ? k : a), 0);
    if (i !== month) setMonth(i);
  };

  const pointAt = (e: RPointer) => {
    const b = drag.current?.on ? null : (e.target as HTMLElement).closest<HTMLElement>('.stop');
    if (!b || e.pointerType !== 'mouse') { if (tip) setTip(null); return; }
    const m = BY_DATE.find((x) => x.slug === b.dataset.slug)!;
    if (tip?.m === m) return;
    const r = b.querySelector('.dot')!.getBoundingClientRect(), nm = b.querySelector('.nm')?.getBoundingClientRect();
    const top = Math.min(r.top, nm?.top ?? r.top), bottom = Math.max(r.bottom, nm?.bottom ?? r.bottom), below = top < 270;
    setTip({ m, x: Math.max(12, Math.min(innerWidth - 292, r.left + r.width / 2 - 24)), y: below ? bottom + 10 : top - 10, below });
  };

  const lane = (b: LaneBox) => <LaneView key={b.lane.key} box={b} width={width} end={lineEnd(width, all)} store={store} dim={!!focusLab && focusLab !== b.lane.lab} />;
  return (
    <div className={'lmap' + (all ? ' all' : '')} style={{ '--gut': gut + 'px', '--row': ROW + 'px' } as CSSProperties} inert={stage}>
      <div className="lscrollbox" ref={box} tabIndex={0} role="region" aria-label="Map: one line per lab, January to December 2026"
        onScroll={onScroll}
        onPointerDown={(e) => { dragged.current = false; if (e.pointerType === 'mouse' && e.button === 0) { const el = box.current!; drag.current = { x: e.clientX, y: e.clientY, l: el.scrollLeft, t: el.scrollTop, on: false }; } }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (d && e.buttons) {
            if (!d.on && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5) { d.on = dragged.current = true; box.current!.setPointerCapture(e.pointerId); box.current!.classList.add('drag'); }
            if (d.on) { box.current!.scrollLeft = d.l - (e.clientX - d.x); box.current!.scrollTop = d.t - (e.clientY - d.y); }
          }
          pointAt(e);
        }}
        onPointerUp={() => { drag.current = null; box.current!.classList.remove('drag'); }}
        onPointerLeave={() => setTip(null)}
        onClick={(e) => {
          if (dragged.current) return;
          const b = (e.target as HTMLElement).closest<HTMLElement>('.stop');
          if (!b) return;
          setTip(null);
          store.stopPlay();
          store.select(BY_DATE.find((m) => m.slug === b.dataset.slug)!, true);
        }}
      >
        <div className="lin" style={{ width: gut + width, paddingRight: panelOpen && !size.narrow ? 412 : 0 }}>
          <div className="lhead">
            <div className="lcorner" />
            {MONTHS.map((name, i) => {
              const x = dayX(MONTH_DAY[i], width, all), end = i < 11 ? dayX(MONTH_DAY[i + 1], width, all) : width;
              return (
                <button key={name} className="lmonth" style={{ left: gut + x, width: end - x }} aria-label={`${MONTHS_LONG[i]}: ${counts[i]} releases. Show every release`}
                  onClick={() => { if (all) toDay(MONTH_DAY[i], true); else { goal.current = MONTH_DAY[i]; store.patchUI({ mapAll: true }); } }}>
                  <span>{all ? MONTHS_LONG[i] : name}<em>{counts[i]}</em></span>
                </button>
              );
            })}
          </div>
          <div className="lgrid" aria-hidden="true">{MONTH_DAY.map((d) => <i key={d} style={{ left: gut + dayX(d, width, all) }} />)}</div>
          {major.map(lane)}
          {minor.length > 0 && <h2 className="lsec"><span>Other labs</span></h2>}
          {minor.map(lane)}
        </div>
      </div>
      <footer className="lfoot">
        <Key all={all} />
        {all && (
          <div className="ljump" role="group" aria-label="Go to a month">
            {MONTHS.map((name, i) => <button key={name} aria-current={i === month || undefined} aria-label={`Go to ${MONTHS_LONG[i]}`} onClick={() => toDay(MONTH_DAY[i], true)}>{name}</button>)}
          </div>
        )}
      </footer>
      {tip && (
        <div className={'ltip' + (tip.below ? ' below' : '')} aria-hidden="true" style={{ left: tip.x, top: tip.y }}>
          <b>{tip.m.name}</b>
          <p>{makerName(tip.m)}, {dateOf(tip.m)}. {ACCESS[tip.m.access].name}.</p>
          <p>{tip.m.summary}</p>
        </div>
      )}
    </div>
  );
}
