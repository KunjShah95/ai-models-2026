import { useEffect, useRef } from 'react';
import { isNarrow, store } from './lib/store';
import { useStore } from './lib/store';
import { MetroScene } from './scene/MetroScene';
import { Header } from './components/Header';
import { FiltersPanel } from './components/FiltersPanel';
import { DetailPanel } from './components/DetailPanel';
import { ListPanel } from './components/ListPanel';
import { TimelineStrip } from './components/TimelineStrip';
import { FilmLayer } from './components/FilmLayer';
import { Loading } from './components/Loading';
import { ViewControls } from './components/ViewControls';
import { StationSign } from './components/StationSign';
import { Latest } from './components/Latest';
import { StageBar } from './components/StageBar';
import { LineMap } from './components/LineMap';
import { MapKey } from './components/MapKey';
import { Board } from './components/Board';
import { Palette } from './components/Palette';
import { Stage } from './components/Stage';
import { CompareSheet, CompareTray } from './components/Compare';

export default function App() {
  useStore(store);
  const app = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const hint = useRef<HTMLDivElement>(null);
  const filmLayer = useRef<HTMLDivElement>(null);
  const filmCues = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!canvas.current || !app.current || !tip.current || !hint.current || !filmLayer.current || !filmCues.current) return;
    let scene: MetroScene | null = null;
    const onHash = () => { if (store.ui.stage) store.endStage(); store.readHash(true); };
    try {
      const probe = document.createElement('canvas');
      if (!probe.getContext('webgl2') && !probe.getContext('webgl')) throw new Error('WebGL is not available');
      scene = new MetroScene({
        canvas: canvas.current,
        app: app.current,
        tip: tip.current,
        hint: hint.current,
        filmLayer: filmLayer.current,
        filmCues: filmCues.current,
        store,
      });
      store.scene = scene;
      store.setReady();
      // Station labels are drawn on canvas: redraw them once the signage face has arrived.
      document.fonts?.load('700 20px Overpass').then((f) => f.length && scene?.retheme()).catch(() => {});
    } catch (err) {
      // No WebGL, or the Three.js CDN did not load: the map and the list work without it.
      console.error(err);
      store.patchUI({ no3d: true, ready: true, stage: false, view: 'map' });
    }
    if (location.hash.length > 1) store.readHash(false);
    addEventListener('hashchange', onHash);
    return () => {
      removeEventListener('hashchange', onHash);
      scene?.dispose();
      store.scene = null;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (store.ui.stage) return; // the opening has its own keys
      if (store.ui.film) {
        if (e.key === 'Escape') store.scene?.stopFilm();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        store.overlay(store.ui.paletteOpen ? null : 'palette');
        return;
      }
      // Dialogs handle their own keys, and browser shortcuts stay with the browser.
      if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT') {
        if (e.key === 'Escape') target.blur();
        return;
      }
      if (e.key === 'ArrowRight') { e.preventDefault(); store.step(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); store.step(-1); }
      else if (e.key === 'Escape') { store.ui.sel ? store.closePanel() : store.setListOpen(false); if (isNarrow()) { store.setFiltersOpen(false); store.setKeyOpen(false); } }
      else if (e.key === '/') { e.preventDefault(); store.overlay('palette'); }
      else if (e.key === 'b') store.overlay('board');
      else if (e.key === 's' && store.ui.sel) store.toggleSaved(store.ui.sel);
      else if (e.key === 'c' && store.ui.sel) store.toggleCompare(store.ui.sel);
      else if (e.key === 'f') store.toggleFilters();
      else if (e.key === '1') { store.setListOpen(false); store.setView('map'); }
      else if (e.key === '2') { store.setListOpen(false); store.setView('ride'); }
      else if (e.key === '3') { store.setListOpen(false); store.setView('ring'); }
      else if (e.key === '4') store.setListOpen(true);
      else if (e.key === ' ' && target === document.body) { e.preventDefault(); store.togglePlay(); }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  return (
    <div id="app" ref={app} className={(store.ui.stage ? 'staged' : '') + (store.mapShown() ? ' mapping' : store.sceneHidden() ? ' listing' : '')}>
      <canvas id="gl" ref={canvas} aria-hidden="true" />

      <div className="shell" inert={store.ui.stage}>
      <Header store={store} />
      {store.mapShown() && <LineMap store={store} />}
      <StageBar store={store} />
      <FiltersPanel store={store} />
      <ListPanel store={store} />
      <DetailPanel store={store} />

      <StationSign store={store} />
      <Latest store={store} />
      <MapKey store={store} />
      <ViewControls store={store} />

      <div id="tip" ref={tip} aria-hidden="true" />
      <FilmLayer store={store} layerRef={filmLayer} cuesRef={filmCues} />
      <div id="hint" className="gone" ref={hint}>{matchMedia('(pointer: coarse)').matches ? 'Pinch to zoom in and see names. Tap a stop to open it.' : 'Scroll to zoom in and see more names. Drag to move. Click a stop to open it.'}</div>

      <TimelineStrip store={store} />
      <CompareTray store={store} />
      <Board store={store} />
      <Palette store={store} />
      <CompareSheet store={store} />
      </div>
      <Stage store={store} />
      <Loading done={store.ui.ready} />
    </div>
  );
}
