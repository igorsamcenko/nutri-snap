import { useEffect, useRef } from 'react';

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]):not([type="hidden"]):not([type="file"]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

export default function AccessibleModal({ labelledBy, onClose, children }) {
  const panel = useRef(null);
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);
  useEffect(() => {
    const dialog = panel.current;
    const trigger = document.activeElement;
    const focusables = () => [...dialog.querySelectorAll(FOCUSABLE)].filter(node => node.getClientRects().length > 0);
    const initial = dialog.querySelector('input:not([type="file"]):not([type="hidden"]), textarea');
    (initial || focusables()[0] || dialog).focus();
    function handleKey(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current?.();
      } else if (event.key === 'Tab') {
        const elements = focusables();
        const first = elements[0];
        const last = elements.at(-1);
        if (!first) { event.preventDefault(); dialog.focus(); }
        else if (!dialog.contains(document.activeElement) || (event.shiftKey && document.activeElement === first) || (!event.shiftKey && document.activeElement === last)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }
    }
    function containFocus(event) {
      if (!dialog.contains(event.target)) (focusables()[0] || dialog).focus();
    }
    document.addEventListener('keydown', handleKey);
    document.addEventListener('focusin', containFocus);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('focusin', containFocus);
      if (trigger?.isConnected && trigger !== document.body) trigger.focus();
      else document.querySelector('[aria-label="Пошук продуктів"]')?.focus();
    };
  }, []);

  return <div className="modal-backdrop" onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div ref={panel} className="modal-content glassmorphic-modal" role="dialog" aria-modal="true" aria-labelledby={labelledBy} tabIndex={-1}>{children}</div>
  </div>;
}
