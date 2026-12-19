export function Loading({ done }: { done: boolean }) {
  return (
    <div id="loading" className={done ? 'done' : ''} role="status" aria-live="polite" aria-hidden={done}>
      <div className="load-inner">
        <div className="load-orbit" aria-hidden="true"><i /><i /><i /></div>
        <p id="loadMsg">{done ? 'Ready' : 'Loading the 3D map'}</p>
        <div className="lb"><i style={{ width: done ? '100%' : undefined }} /></div>
      </div>
    </div>
  );
}
