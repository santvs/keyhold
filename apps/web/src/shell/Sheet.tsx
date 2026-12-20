import { useEffect, useRef, type ReactNode } from 'react';
import { Icon } from '../lib/icons';

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    close.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <button ref={close} className="close" aria-label="Close" onClick={onClose}><Icon name="x" /></button>
        <h3 className="serif">{title}</h3>
        {children}
      </div>
    </>
  );
}
