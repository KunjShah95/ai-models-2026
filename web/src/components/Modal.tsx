import { useEffect, useRef, type ReactNode } from 'react';

/** A native modal dialog, so focus trapping, Esc and the backdrop come from the browser. */
export function Modal({ open, onClose, className, label, children }: { open: boolean; onClose: () => void; className?: string; label: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    else if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className={'sheet ' + (className || '')}
      aria-label={label}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      {open && children}
    </dialog>
  );
}
