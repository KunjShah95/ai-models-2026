import { useReducer, useEffect } from 'react';
import type { Access, Checked, Make, Release, View } from '../types';
import { ACCESS_KEYS, BY_DATE, BY_SLUG, LABS, RELEASES, TODAY, VER_KEYS, MAKES, monthOf } from './models';

export interface Filters {
  labs: Set<string>;
  mods: Set<Make>;
  access: Set<Access>;
  ver: Set<Checked>;
  months: Set<number>; // 0 = January
  q: string;
}

export interface UIState {
  view: View;
  sel: Release | null;
  playing: boolean;
  panelOpen: boolean;
  listOpen: boolean;
  filtersOpen: boolean;
  theme: 'light' | 'dark';
  ready: boolean;
  film: boolean;
  hintVisible: boolean;
  no3d: boolean;
  boardOpen: boolean;
  paletteOpen: boolean;
  compareOpen: boolean;
  /** the map names every release, not only the big ones */
  mapAll: boolean;
  /** the list runs by month or by lab */
  listBy: 'date' | 'lab';
  /** the "How to read" strip */
  keyOpen: boolean;
  /** the opening screen is up; the map waits behind it */
  stage: boolean;
  /** the lab being pointed at in the filter panel */
  focusLab: string | null;
}

/** What the 3D scene needs from the store; kept narrow so the scene stays decoupled. */
export interface SceneHandle {
  wake(): void;
  onSelect(m: Release, fly: boolean): void;
  onSelChange(): void;
  onFilter(): void;
  onView(): void;
  startFilm(): void;
  stopFilm(): void;
  retheme(): void;
  orbit(delta: number): void;
  resetView(): void;
  zoomBy(factor: number): void;
  dispose(): void;
}

type Listener = () => void;

const initialFilters = (): Filters => ({
  labs: new Set(LABS.map((l) => l.key)),
  mods: new Set(MAKES.map((m) => m.k)),
  access: new Set(ACCESS_KEYS),
  ver: new Set(VER_KEYS),
  months: new Set(Array.from({ length: 12 }, (_, i) => i)),
  q: '',
});

function initialTheme(): 'light' | 'dark' {
  const t = document.documentElement.getAttribute('data-theme');
  if (t === 'light' || t === 'dark') return t;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/* What the visitor keeps between visits. Storage can be blocked, so every access is guarded. */
function load(key: string): string[] | null {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(key) || 'null');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : null;
  } catch {
    return null;
  }
}

function save(key: string, v: Iterable<string>) {
  try {
    localStorage.setItem(key, JSON.stringify([...v]));
  } catch {
    /* private mode */
  }
}

export const COMPARE_MAX = 3;
/** Phones and small tablets: panels become bottom sheets. Keep in step with styles.css. */
export const isNarrow = () => innerWidth <= 820;
/** Smooth scrolling, unless the visitor asked for less motion. */
export const glide = (): ScrollBehavior => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

/** Every filter group works the same way: "all" is the resting state, the first pick means "only this",
    more picks add to it, and removing the last one returns to "all". */
export function pick<T>(set: Set<T>, key: T, all: readonly T[]): Set<T> {
  if (set.size === all.length) return new Set([key]);
  const next = new Set(set);
  next.has(key) ? next.delete(key) : next.add(key);
  return next.size ? next : new Set(all);
}

/** Releases added since the visitor last read the board. A first visit has nothing new. */
function unseen(): Set<string> {
  const seen = load('seen');
  if (!seen) {
    save('seen', RELEASES.map((m) => m.slug));
    return new Set();
  }
  const s = new Set(seen);
  return new Set(RELEASES.filter((m) => !s.has(m.slug)).map((m) => m.slug));
}

/** The opening plays once per visit, and never in front of a link to something specific. */
function opening(): boolean {
  if (location.hash.length > 1) return false;
  try {
    return !sessionStorage.getItem('opened');
  } catch {
    return true;
  }
}

export class Store {
  saved = new Set((load('saved') || []).filter((s) => BY_SLUG[s]));
  follows = new Set(load('follows') || []);
  compare: string[] = (load('compare') || []).filter((s) => BY_SLUG[s]).slice(0, COMPARE_MAX);
  fresh = unseen();
  T = TODAY;
  ui: UIState;
  filters: Filters = initialFilters();
  scene: SceneHandle | null = null;
  private listeners = new Set<Listener>();
  private timeListeners = new Set<(t: number) => void>();
  private hashBusy = false;
  private lastHash = location.hash.slice(1);

  constructor() {
    this.ui = {
      view: 'map',
      sel: null,
      playing: false,
      panelOpen: false,
      listOpen: false,
      filtersOpen: false,
      theme: initialTheme(),
      ready: false,
      film: false,
      hintVisible: false,
      no3d: false,
      boardOpen: false,
      paletteOpen: false,
      compareOpen: false,
      mapAll: false,
      listBy: 'date',
      keyOpen: !isNarrow() && load('key')?.[0] !== 'hidden',
      stage: opening(),
      focusLab: null,
    };
  }

  toggleSaved(m: Release) {
    this.saved.has(m.slug) ? this.saved.delete(m.slug) : this.saved.add(m.slug);
    save('saved', this.saved);
    this.notify();
  }

  toggleFollow(lab: string) {
    this.follows.has(lab) ? this.follows.delete(lab) : this.follows.add(lab);
    save('follows', this.follows);
    this.notify();
  }

  toggleCompare(m: Release) {
    if (this.compare.includes(m.slug)) this.compare = this.compare.filter((s) => s !== m.slug);
    else if (this.compare.length < COMPARE_MAX) this.compare = [...this.compare, m.slug];
    else return;
    save('compare', this.compare);
    if (!this.compare.length) this.ui = { ...this.ui, compareOpen: false };
    this.notify();
  }

  clearCompare() {
    this.compare = [];
    save('compare', this.compare);
    this.patchUI({ compareOpen: false });
  }

  markSeen() {
    save('seen', RELEASES.map((m) => m.slug));
    this.fresh = new Set();
    this.notify();
  }

  /** Open one overlay at a time. */
  overlay(which: 'board' | 'palette' | 'compare' | null) {
    if (this.ui.film) return;
    if (which) this.stopPlay();
    this.patchUI({ boardOpen: which === 'board', paletteOpen: which === 'palette', compareOpen: which === 'compare' });
  }

  /** Jump to a release from anywhere in the UI, lifting any filter that would hide it. */
  visit(m: Release) {
    if (!this.visible(m)) this.resetFilters();
    this.patchUI({ boardOpen: false, paletteOpen: false, compareOpen: false, listOpen: false });
    this.stopPlay();
    this.select(m, true);
  }

  subscribe = (l: Listener) => {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  };

  onTime = (l: (t: number) => void) => {
    this.timeListeners.add(l);
    return () => {
      this.timeListeners.delete(l);
    };
  };

  notify() {
    this.listeners.forEach((l) => l());
  }

  /** Film playback drives the UI itself; keep it from rewriting the URL hash. */
  suppressHash(v: boolean) {
    this.hashBusy = v;
  }

  patchUI(patch: Partial<UIState>, notify = true) {
    this.ui = { ...this.ui, ...patch };
    if (notify) this.notify();
  }

  setT(t: number) {
    this.T = Math.max(0, Math.min(TODAY, t));
    this.timeListeners.forEach((l) => l(this.T));
    this.scene?.wake();
  }

  visible(m: Release): boolean {
    const f = this.filters;
    if (!f.labs.has(m.lab)) return false;
    if (!m.makes.some((x) => f.mods.has(x))) return false;
    if (!f.access.has(m.access)) return false;
    if (!f.ver.has(m.checked)) return false;
    if (!f.months.has(monthOf(m.day))) return false;
    return !f.q || this.matches(m, f.q);
  }

  /** Every word appears somewhere in the name, lab, summary, skills or access. */
  matches(m: Release, q: string): boolean {
    const hay = `${m.name} ${m.maker || ''} ${LABS.find((l) => l.key === m.lab)?.name || ''} ${m.summary} ${(m.capabilities || []).join(' ')} ${m.makes.join(' ')} ${m.access}`.toLowerCase();
    return q.toLowerCase().split(/\s+/).every((w) => hay.includes(w));
  }

  /** The line map is on screen. */
  mapShown(): boolean {
    return this.ui.view === 'map' && !this.ui.listOpen && !this.ui.film;
  }

  /** The map or the list covers the screen, so the 3D scene behind it can rest. */
  sceneHidden(): boolean {
    return !this.ui.film && (this.ui.listOpen || this.ui.view === 'map');
  }

  countMatching(q: string): number {
    return RELEASES.filter((m) => this.matches(m, q)).length;
  }

  activeFilterCount(): number {
    const f = this.filters;
    let n = 0;
    if (f.labs.size !== LABS.length) n++;
    if (f.mods.size !== MAKES.length) n++;
    if (f.access.size !== 3) n++;
    if (f.ver.size !== 3) n++;
    if (f.months.size !== 12) n++;
    if (f.q) n++;
    return n;
  }

  setFilters(f: Filters) {
    this.filters = f;
    this.scene?.onFilter();
    this.notify();
    this.scene?.wake();
  }

  resetFilters() {
    this.filters = initialFilters();
    this.scene?.onFilter();
    this.notify();
    this.scene?.wake();
  }

  setKeyOpen(open: boolean) {
    if (!isNarrow()) save('key', [open ? 'shown' : 'hidden']);
    this.patchUI({ keyOpen: open });
  }

  focusLab(lab: string | null) {
    if (this.ui.focusLab === lab) return;
    this.patchUI({ focusLab: lab });
    this.scene?.wake();
  }

  visibleCount(): number {
    return RELEASES.filter((m) => this.visible(m)).length;
  }

  setView(v: View) {
    if (this.ui.view === v || (this.ui.no3d && v !== 'map')) return;
    this.patchUI({ view: v });
    if (v !== 'ride') this.stopPlay();
    this.scene?.onView();
    this.writeHash();
    this.scene?.wake();
  }

  setSelection(m: Release | null, opts: { fly?: boolean; openPanel?: boolean } = {}) {
    const { fly = true, openPanel = true } = opts;
    this.patchUI({ sel: m, panelOpen: m ? openPanel : false }, false);
    if (m) {
      this.scene?.onSelect(m, fly);
      if (!this.scene) this.setT(m.day); // no 3D: still move the year ribbon
    }
    else if (this.T !== 0) {
      /* keep the playhead where it is when closing */
    }
    this.scene?.onSelChange();
    this.notify();
    this.writeHash();
    this.scene?.wake();
  }

  select(m: Release, fly = true) {
    this.setSelection(m, { fly, openPanel: true });
    this.dismissHint();
    if (isNarrow() && this.ui.filtersOpen) this.patchUI({ filtersOpen: false });
  }

  closePanel() {
    if (!this.ui.panelOpen && !this.ui.sel) return;
    this.setSelection(null, { fly: false });
  }

  openPanel() {
    if (this.ui.sel) this.patchUI({ panelOpen: true });
  }

  setPlaying(p: boolean) {
    this.patchUI({ playing: p });
    this.scene?.wake();
  }

  togglePlay() {
    if (this.ui.no3d) return;
    const next = !this.ui.playing;
    if (next) {
      this.setListOpen(false);
      if (this.T >= TODAY - 1) this.setT(0);
      if (this.ui.view !== 'ride') this.setView('ride');
      this.closePanel();
    }
    this.setPlaying(next);
  }

  stopPlay() {
    if (this.ui.playing) this.setPlaying(false);
  }

  toggleFilters() {
    this.setFiltersOpen(!this.ui.filtersOpen);
  }

  setFiltersOpen(open: boolean) {
    if (this.ui.filtersOpen === open) return;
    this.patchUI({ filtersOpen: open, focusLab: null, ...(open && isNarrow() ? { keyOpen: false } : null) });
    // One sheet at a time on a phone.
    if (open && isNarrow()) this.closePanel();
  }

  setListOpen(open: boolean) {
    if (this.ui.listOpen === open) return;
    this.stopPlay();
    this.patchUI({ listOpen: open });
    this.writeHash();
  }

  setTheme(t: 'light' | 'dark') {
    document.documentElement.setAttribute('data-theme', t);
    try {
      localStorage.setItem('theme', t);
    } catch {
      /* private mode */
    }
    this.patchUI({ theme: t });
  }

  toggleTheme() {
    this.setTheme(this.ui.theme === 'dark' ? 'light' : 'dark');
  }

  endStage() {
    try {
      sessionStorage.setItem('opened', '1');
    } catch {
      /* private mode */
    }
    this.patchUI({ stage: false });
    this.scene?.wake();
  }

  openStage() {
    this.stopPlay();
    this.setListOpen(false);
    this.closePanel();
    this.setView('map');
    this.patchUI({ stage: true });
  }

  setReady() {
    this.patchUI({ ready: true });
  }

  setFilm(on: boolean) {
    this.patchUI({ film: on });
  }

  showHint(text?: string) {
    if (text) this.hintText = text;
    this.patchUI({ hintVisible: true });
  }

  hintText = 'Scroll or drag to move through the year. Tap a stop to open it.';
  private hintTimer = 0;

  armHint() {
    this.showHint();
    window.clearTimeout(this.hintTimer);
    this.hintTimer = window.setTimeout(() => this.dismissHint(), 5000);
  }

  dismissHint() {
    if (this.ui.hintVisible) this.patchUI({ hintVisible: false });
  }

  /* ---- shareable links: #model, #ride, #ring, #list, #ride-model ---- */
  hashFor(): string {
    const s = this.ui.sel ? this.ui.sel.slug : '';
    const v = this.ui.listOpen ? 'list' : this.ui.view;
    return v === 'map' ? s : v + (s ? `-${s}` : '');
  }

  writeHash() {
    if (this.hashBusy) return;
    const h = this.hashFor();
    if (h === this.lastHash) return;
    this.lastHash = h;
    try {
      if (h) location.replace('#' + h);
      else history.replaceState(null, '', location.pathname + location.search);
    } catch {
      /* ignore */
    }
  }

  readHash(fromEvent: boolean) {
    const h = location.hash.slice(1).toLowerCase();
    if (fromEvent && h === this.lastHash) return;
    this.lastHash = h;
    const vm = /^(ride|map|ring|list)(?:-(.+))?$/.exec(h);
    const list = vm?.[1] === 'list';
    const view = (vm && !list ? vm[1] : 'map') as View;
    const m = BY_SLUG[vm ? vm[2] || '' : h] || null;
    if (h && !vm && !m) return;
    this.hashBusy = true;
    if (view !== this.ui.view) this.setView(view);
    if (list !== this.ui.listOpen) this.setListOpen(list);
    if (m) {
      if (m !== this.ui.sel) {
        this.stopPlay();
        this.select(m, true);
      }
    } else if (this.ui.sel) this.closePanel();
    this.hashBusy = false;
  }

  /* ---- helpers used by the UI ---- */
  nextRelease(from: Release, dir: 1 | -1): Release | null {
    const vis = BY_DATE.filter((m) => this.visible(m));
    const i = vis.indexOf(from);
    if (i < 0) return null;
    return vis[i + dir] || null;
  }

  step(dir: 1 | -1) {
    const vis = BY_DATE.filter((m) => this.visible(m));
    if (!vis.length) return;
    let i = this.ui.sel ? vis.indexOf(this.ui.sel) : -1;
    if (i < 0) {
      i = dir > 0 ? vis.findIndex((m) => m.day >= this.T) : (() => {
        let j = -1;
        vis.forEach((m, k) => {
          if (m.day <= this.T) j = k;
        });
        return j;
      })();
      if (i < 0) i = dir > 0 ? 0 : vis.length - 1;
    } else {
      i = Math.max(0, Math.min(vis.length - 1, i + dir));
    }
    this.stopPlay();
    this.select(vis[i], true);
  }
}

export const store = new Store();

/** Re-render a component whenever the store's discrete state changes. */
export function useStore(s: Store = store): Store {
  const [, force] = useReducer((x: number) => x + 1, 0);
  useEffect(() => s.subscribe(() => force()), [s]);
  return s;
}
