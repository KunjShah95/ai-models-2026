import type { RefObject } from 'react';
import type { Store } from '../lib/store';

export function FilmLayer({ store, layerRef, cuesRef }: { store: Store; layerRef: RefObject<HTMLDivElement | null>; cuesRef: RefObject<HTMLDivElement | null> }) {
  return (
    <div id="filmLayer" ref={layerRef} aria-live="polite">
      <div className="fl-vig" />
      <div className="fl-shade" />
      <div className="fl-top" />
      <div className="fl-dim" />
      <div className="fl-end" />
      <div id="filmCues" ref={cuesRef} />
      <div className="fl-bar t" />
      <div className="fl-bar b" />
      <div className="fl-fade" />
      <div className="fl-prog" />
      <button className="fl-exit" id="filmExit" onClick={() => store.scene?.stopFilm()}>
        Exit film <kbd>Esc</kbd>
      </button>
    </div>
  );
}
