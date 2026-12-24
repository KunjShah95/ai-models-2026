import { useEffect, useRef, useState } from 'react';
import type { Release } from '../types';
import type { Store } from '../lib/store';
import { useStore } from '../lib/store';
import { ACCESS, BY_DATE, LABS, LAB_BY_KEY, MAKER_COUNT, OPEN_COUNT, RELEASES, makerName, shortDate } from '../lib/models';
import { trails, type Trails } from '../lib/trails';
import { FlapCells } from './FlapCells';
import { Flaps } from './Flaps';
import { IconArrowRight, IconPlay, IconRide, Mark } from './Icons';

const POOL = BY_DATE.filter((m) => m.name.length <= 20 && !m.monthOnly).slice(-24).reverse();
const ROWS = 4;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return <time className="sb-clock" aria-hidden="true">{now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}</time>;
}

/** The newest releases, four at a time, like departures. Pointing at a row holds the board still. */
function Departures({ onOpen }: { onOpen: (m: Release) => void }) {
  const [page, setPage] = useState(0);
  const [hold, setHold] = useState(false);
  useEffect(() => {
    if (hold || reduced()) return;
    const id = window.setInterval(() => setPage((p) => (p + ROWS) % POOL.length), 7000);
    return () => window.clearInterval(id);
  }, [hold]);
  return (
    <ul className="deps" aria-label="Latest releases" onPointerEnter={() => setHold(true)} onPointerLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}>
      {POOL.slice(page, page + ROWS).map((m, i) => {
        const lab = LAB_BY_KEY[m.lab];
        return (
          <li key={i}>
            <button onClick={() => onOpen(m)} aria-label={`${m.name}, ${makerName(m)}, ${shortDate(m.day)}. Open on the map`}>
              <Flaps key={'d' + m.id} text={shortDate(m.day).toUpperCase()} delay={i * 90} animate />
              <i className="sw" style={{ background: lab.colorDark || lab.color }} />
              <Flaps key={m.id} text={m.name.toUpperCase()} delay={i * 90 + 120} animate />
              <span className="by">{makerName(m)}</span>
              <span className="ac">{ACCESS[m.access].name}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** The opening: a metro hall with the lab lines set into its floor, and the headline on the departures board.
    Leaving it, the camera climbs until the lines lie flat, and the real map takes over. */
export function Stage({ store }: { store: Store }) {
  useStore(store);
  const on = store.ui.stage;
  const canvas = useRef<HTMLCanvasElement>(null);
  const go = useRef<HTMLButtonElement>(null);
  const fx = useRef<Trails | null>(null);
  const [mounted, setMounted] = useState(on);
  const [leaving, setLeaving] = useState(false);
  const busy = useRef(false);
  if (on && !mounted) { setMounted(true); setLeaving(false); }

  useEffect(() => {
    if (!mounted || !canvas.current) return;
    busy.current = false;
    fx.current = trails(canvas.current, { colors: LABS.map((l) => l.colorDark || l.color), horizon: innerWidth < innerHeight ? 0.62 : 0.58 });
    go.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    return () => { fx.current?.dispose(); fx.current = null; };
  }, [mounted]);

  const leave = (then?: () => void, cut = false) => {
    if (busy.current) return;
    busy.current = true;
    setLeaving(true);
    const near = () => { store.endStage(); then?.(); };
    const done = () => window.setTimeout(() => setMounted(false), 60);
    if (fx.current && !cut && !reduced()) fx.current.leave(near, done);
    else { near(); window.setTimeout(done, 600); }
  };

  // Lifted from outside, by a link to something specific: fade and go.
  useEffect(() => {
    if (on || !mounted || busy.current) return;
    const id = window.setTimeout(() => setMounted(false), 650);
    return () => window.clearTimeout(id);
  }, [on, mounted]);

  useEffect(() => {
    if (!mounted) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape' || e.key === 'ArrowDown' || ((e.key === 'Enter' || e.key === ' ') && e.target === document.body)) { e.preventDefault(); leave(); }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [mounted]);

  if (!mounted) return null;
  const narrow = innerWidth <= 820;
  return (
    <section id="stage" className={(leaving ? 'leaving' : '') + (on ? '' : ' out')} aria-label="Welcome" onWheel={(e) => e.deltaY > 12 && leave()}>
      <canvas ref={canvas} aria-hidden="true" />
      <div className="sboard">
        <header>
          <span className="sb-name"><Mark />AI models of 2026</span>
          <Clock />
        </header>
        <h2 aria-label="Every AI model released in 2026">
          {narrow
            ? <FlapCells cols={8} lines={['Every AI', 'model', 'released', 'in 2026']} accent={/\d/} />
            : <FlapCells cols={16} lines={['Every AI model', 'released in 2026']} accent={/\d/} />}
        </h2>
        <Departures onOpen={(m) => leave(() => store.visit(m))} />
        <p>{RELEASES.length} releases from {MAKER_COUNT} labs on one metro map. A line is a lab, a stop is a model. You can download {OPEN_COUNT} of them.</p>
      </div>
      <div className="st-cta">
        <button className="st-go" id="enter" ref={go} onClick={() => leave()}>Open the map<IconArrowRight /></button>
        <button className="st-alt" onClick={() => leave(() => store.togglePlay(), true)}><IconRide />Ride the year</button>
        <button className="st-alt" onClick={() => leave(() => store.scene?.startFilm(), true)}><IconPlay />Watch the film</button>
      </div>
    </section>
  );
}
