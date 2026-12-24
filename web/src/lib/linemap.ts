import type { Release } from '../types';
import { LABS, TODAY, labColor } from './models';

/** One horizontal line of the map: a lab, or a shared line for labs with only one or two releases. */
export interface Lane {
  key: string;
  lab: string;
  /** set when the line belongs to one maker inside "Other labs" */
  maker?: string;
  name: string;
  minor: boolean;
  items: Release[];
}

export interface Stop {
  m: Release;
  x: number;
  /** radius; 0 means a tick */
  r: number;
  label: string;
  date: string;
  /** 1 is the row next to the line; positive is above, negative below, 0 has no name */
  level: number;
  /** the name runs to the left of the stop because the map ends on its right */
  flip: boolean;
  w: number;
}

export interface LaneBox { lane: Lane; stops: Stop[]; line: number; height: number }

const OWN_LINE = 3; // makers with this many releases get a line of their own
export const ROW = 19;
const PAD_L = 16;
/** Space after the last day. With every name shown it is wide enough for December's names to run into. */
const padR = (all: boolean) => (all ? 300 : 22);

export function lanesOf(items: Release[], all: Release[]): { major: Lane[]; minor: Lane[] } {
  const major = LABS.filter((l) => !l.dashed).map((l) => ({ key: l.key, lab: l.key, name: l.name, minor: false, items: items.filter((m) => m.lab === l.key) }));
  const other = LABS.find((l) => l.dashed)!.key;
  // Counted over the whole year, so a lab keeps its line when filters thin it out.
  const size = new Map<string, number>();
  all.forEach((m) => { if (m.lab === other) size.set(m.maker!, (size.get(m.maker!) || 0) + 1); });
  const own = [...size].filter(([, n]) => n >= OWN_LINE).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k]) => k);
  const rest = items.filter((m) => m.lab === other);
  const minor: Lane[] = own.map((k) => ({ key: k, lab: other, maker: k, name: k, minor: true, items: rest.filter((m) => m.maker === k) }));
  minor.push({ key: other, lab: other, name: 'Labs with one or two releases', minor: true, items: rest.filter((m) => !own.includes(m.maker!)) });
  return { major: major.filter((l) => l.items.length), minor: minor.filter((l) => l.items.length) };
}

/** On a lab's own line its name is already on the left, so "Midjourney V9" is just "V9". */
export function shortName(m: Release, lane: Lane): string {
  if (!lane.maker) return m.name;
  for (const p of [lane.maker, lane.maker.replace(/ AI$/, '')]) if (m.name.startsWith(p + ' ') && !/^\d/.test(m.name.slice(p.length + 1))) return m.name.slice(p.length + 1);
  return m.name;
}

export const dayX = (day: number, width: number, all: boolean) => PAD_L + (day / TODAY) * (width - PAD_L - padR(all));
export const lineEnd = (width: number, all: boolean) => width - padR(all) + 12;

export interface LayoutOpts {
  width: number;
  /** every release is a named stop with its date; otherwise only the big ones are, and the rest are ticks */
  all: boolean;
  /** few enough releases on screen to name them all on a line that is not crowded */
  few: boolean;
  measure: (text: string, strong: boolean) => number;
  dateOf: (m: Release) => string;
}

type Span = [number, number];
const GAP = 14; // clear space between two names on one row
const CROWDED = 14; // a line with more stops than this cannot name them all in the year view
const radius = (s: Stop) => (s.m.tier === 1 ? 7 : 5);
const clash = (row: Span[] | undefined, a: number, b: number) => !!row && row.some(([c, d]) => a < d && b > c);

/** Rows of names above and below one line. */
class Rows {
  up: Span[][] = [];
  down: Span[][] = [];
  constructor(private width: number) {}

  /** Give one stop the nearest free place, on the row next to the line if it can. */
  put(s: Stop, grow: boolean, side1 = 1, left = false, turn = true): boolean {
    const r = radius(s);
    const most = grow ? 40 : Math.max(1, this.up.length, this.down.length);
    for (let n = 1; n <= most; n++) {
      for (const [side, rows] of (side1 === 1 ? [[1, this.up], [-1, this.down]] : [[-1, this.down], [1, this.up]]) as [number, Span[][]][]) {
        if (!grow && !rows[n - 1] && !(side === 1 && n === 1)) continue;
        // the stem needs a free path through the rows between the name and the line
        if (rows.slice(0, n - 1).some((row) => clash(row, s.x - 3, s.x + 3))) continue;
        const lead = n > 1 ? 5 : -r;
        for (const flip of [left, !left]) {
          if (!turn && flip && s.x + lead + s.w <= this.width - 2) continue;
          const a = flip ? s.x - lead - s.w : s.x + lead, b = a + s.w;
          if (flip ? a < 0 : b > this.width - 2) continue;
          if (clash(rows[n - 1], a - GAP, b + GAP)) continue;
          for (let k = 0; k < n; k++) rows[k] ||= [];
          rows[n - 1].push([Math.min(a, s.x - 1), Math.max(b, s.x + 1)]);
          for (let k = 0; k < n - 1; k++) rows[k].push([s.x - 1, s.x + 1]);
          s.level = side * n;
          s.flip = flip;
          s.r = r;
          return true;
        }
      }
    }
    return false;
  }
}

/** Place one line's stops and names. Rows are added until every name that must be shown has a free place. */
export function layoutLane(lane: Lane, o: LayoutOpts): LaneBox {
  const all = o.all || (o.few && lane.items.length <= CROWDED);
  const stops: Stop[] = lane.items.map((m) => {
    const date = o.all ? o.dateOf(m) : '';
    const label = shortName(m, lane);
    return { m, x: dayX(m.day, o.width, o.all), r: 0, label, date, level: 0, flip: false, w: Math.ceil(o.measure(label, m.tier === 1) + (date ? o.measure(date, false) + 6 : 0)) };
  });
  const named = stops.filter((s) => all || s.m.tier === 1);
  spread(named, lineEnd(o.width, o.all) - 6);

  // Which name goes first decides how tall the line gets, so try the sensible orders and keep the lowest.
  let rows = new Rows(o.width), best = Infinity, keep: [number, boolean, number][] = [];
  const orders = [[...named].reverse(), named, [...named].sort((a, b) => b.w - a.w), [...named].sort((a, b) => Math.abs(b.x - o.width / 2) - Math.abs(a.x - o.width / 2))];
  const attempt = (order: Stop[], how: () => [number, boolean, boolean]) => {
    named.forEach((s) => { s.level = 0; s.r = 0; });
    const t = new Rows(o.width);
    const missed = order.filter((s) => !t.put(s, true, ...how())).length;
    const cost = missed * 1000 + t.up.length + t.down.length + named.filter((s) => s.flip).length / 4;
    if (cost < best) { best = cost; rows = t; keep = named.map((s) => [s.level, s.flip, s.r]); }
  };
  for (const turn of [false, true]) orders.forEach((order) => attempt(order, () => [1, false, turn]));
  // A tight group near the end of the year can still miss a name: shuffle (the same way every time) until all fit.
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 400 && best >= 1000; i++) {
    const key = new Map(named.map((s) => [s, rnd()]));
    attempt([...named].sort((a, b) => key.get(a)! - key.get(b)!), () => [rnd() < 0.5 ? 1 : -1, rnd() < 0.5, true]);
  }
  named.forEach((s, i) => { [s.level, s.flip, s.r] = keep[i]; });

  if (!all) {
    // Room left over goes to the next most notable releases, never by adding rows.
    const taken = (s: Stop) => stops.some((t) => t.r && Math.abs(t.x - s.x) < radius(t) + 8);
    for (const tier of lane.minor ? [2, 3] : [2]) {
      stops.filter((s) => !s.r && s.m.tier === tier).reverse().forEach((s) => { if (!taken(s)) rows.put(s, false); });
    }
    clearTicks(stops, lineEnd(o.width, o.all) - 4);
  }
  const line = Math.max(1, rows.up.length) * ROW + 16;
  return { lane, stops, line, height: line + 12 + rows.down.length * ROW + (rows.down.length ? 8 : 4) };
}

/** A tick never sits on a stop or on another tick: it steps aside to the nearest clear spot. */
function clearTicks(stops: Stop[], end: number) {
  const dots = stops.filter((s) => s.r), done: number[] = [];
  const free = (x: number) => x > 2 && x < end && dots.every((d) => Math.abs(d.x - x) >= d.r + 6) && done.every((d) => Math.abs(d - x) >= 5);
  stops.filter((s) => !s.r).forEach((s) => {
    for (let k = 0; k < 80; k++) {
      const x = s.x + (k % 2 ? 1 : -1) * Math.ceil(k / 2);
      if (free(x)) { s.x = x; break; }
    }
    done.push(s.x);
  });
}

/** Stops released on the same or the next day sit side by side instead of on top of each other. */
function spread(list: Stop[], edge: number) {
  const r = radius;
  for (let i = 1; i < list.length; i++) list[i].x = Math.max(list[i].x, list[i - 1].x + r(list[i]) + r(list[i - 1]) + 3);
  for (let i = list.length - 1; i >= 0 && list[i].x > edge; i--) {
    list[i].x = edge;
    if (i) edge -= r(list[i]) + r(list[i - 1]) + 3;
  }
}

export const laneColor = (lane: Lane) => labColor(LABS.find((l) => l.key === lane.lab)!);
