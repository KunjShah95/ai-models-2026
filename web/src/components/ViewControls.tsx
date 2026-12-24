import type { Store } from '../lib/store';
import { useStore } from '../lib/store';
import { IconFit, IconMinus, IconPlus, IconRotateLeft, IconRotateRight } from './Icons';

const STEP = Math.PI / 6;

export function ViewControls({ store }: { store: Store }) {
  useStore(store);
  const s = store.scene;
  if (store.ui.listOpen || store.ui.view === 'map') return null;
  return (
    <div className="viewctl" role="group" aria-label="Map controls">
      <button onClick={() => s?.zoomBy(0.7)} aria-label="Zoom in" title="Zoom in"><IconPlus /></button>
      <button onClick={() => s?.zoomBy(1 / 0.7)} aria-label="Zoom out" title="Zoom out"><IconMinus /></button>
      {store.ui.view === 'ride' && (
        <>
          <button onClick={() => s?.orbit(-STEP)} aria-label="Turn left" title="Turn left"><IconRotateLeft /></button>
          <button onClick={() => s?.orbit(STEP)} aria-label="Turn right" title="Turn right"><IconRotateRight /></button>
        </>
      )}
      <button onClick={() => s?.resetView()} aria-label="Fit everything" title="Fit everything"><IconFit /></button>
    </div>
  );
}
