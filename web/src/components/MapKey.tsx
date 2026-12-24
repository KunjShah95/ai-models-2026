import type { Store } from '../lib/store';
import { useStore } from '../lib/store';
import { MAKES } from '../lib/models';
import { ACC_SVG, IconClose, SHAPE_SVG } from './Icons';

const Glyph = ({ html }: { html: string }) => <svg viewBox="0 0 14 14" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />;
const SHORT: Record<string, string> = { text: 'Text', code: 'Code', image: 'Images', video: 'Video', audio: 'Audio' };

/** The map's key, on the map: what a line, a stop, its size, its ring and its shape mean. */
export function MapKey({ store }: { store: Store }) {
  useStore(store);
  const u = store.ui;
  if (!u.keyOpen || u.film || u.listOpen || u.panelOpen || u.view === 'map') return null;
  return (
    <section className="mapkey" aria-label="How to read this">
      <ul>
        <li><i className="k-line" />Line: a lab</li>
        <li><i className="k-stops"><b /><b /></i>Stop: a model, bigger if flagship</li>
        <li><Glyph html={ACC_SVG['open-source']} />Ringed: downloadable</li>
        <li className="k-shapes">
          {MAKES.map((m) => <span key={m.k}><Glyph html={SHAPE_SVG[m.k]} />{SHORT[m.k]}</span>)}
        </li>
      </ul>
      <button className="x" aria-label="Hide how to read this" onClick={() => store.setKeyOpen(false)}><IconClose /></button>
    </section>
  );
}
