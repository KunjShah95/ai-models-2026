import type { Store } from '../lib/store';
import { useStore } from '../lib/store';
import { IconReset, IconRotateLeft, IconRotateRight } from './Icons';

const STEP = Math.PI / 6;

export function ViewControls({ store }: { store: Store }) {
  useStore(store);
  return (
    <div className="viewctl" role="group" aria-label="Camera">
      <button onClick={() => store.scene?.orbit(-STEP)} aria-label="Rotate view left" title="Rotate left">
        <IconRotateLeft />
      </button>
      <button onClick={() => store.scene?.resetView()} aria-label="Reset view" title="Reset view">
        <IconReset />
      </button>
      <button onClick={() => store.scene?.orbit(STEP)} aria-label="Rotate view right" title="Rotate right">
        <IconRotateRight />
      </button>
    </div>
  );
}
