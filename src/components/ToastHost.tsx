import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

interface ToastHostProps {
  message: string | null;
  nonce: number;
  onDismiss: () => void;
}

/**
 * Toast non-intrusif berbasis popover="manual" (modern-web-guidance: persistent-toast-notifications).
 */
export function ToastHost({ message, nonce, onDismiss }: ToastHostProps) {
  const toastRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = toastRef.current as (HTMLDivElement & {
      showPopover?: () => void;
      hidePopover?: () => void;
    }) | null;
    if (!el) return;

    if (!message) {
      el.classList.remove(':popover-open');
      if (typeof el.hidePopover === 'function') {
        try {
          if (el.matches(':popover-open')) el.hidePopover();
        } catch {
          // Ignore when already hidden
        }
      }
      return;
    }

    // Do not surface background toasts while a modal dialog is open
    if (document.querySelector('dialog[open]')) {
      return;
    }

    const docAny = document as Document & { ariaNotify?: (msg: string) => void };
    if (typeof docAny.ariaNotify === 'function') {
      try {
        docAny.ariaNotify(message);
      } catch {
        // Fallback live region handles announcement
      }
    }

    if (typeof el.showPopover === 'function') {
      try {
        if (!el.matches(':popover-open')) {
          el.showPopover();
        }
      } catch {
        el.classList.add(':popover-open');
      }
    } else {
      el.classList.add(':popover-open');
    }

    const timer = window.setTimeout(() => {
      onDismiss();
    }, 2100);

    return () => window.clearTimeout(timer);
  }, [message, nonce, onDismiss]);

  useEffect(() => {
    const el = toastRef.current;
    if (!el) return;
    const onToggle = (e: Event) => {
      const te = e as ToggleEvent;
      if (te.newState === 'closed' && message) {
        onDismiss();
      }
    };
    el.addEventListener('toggle', onToggle);
    return () => el.removeEventListener('toggle', onToggle);
  }, [message, onDismiss]);

  return (
    <div className="toast-region" role="region" aria-label="Notifikasi">
      <div className="sr-only" aria-live="polite">
        {message ?? ''}
      </div>

      <div
        ref={toastRef}
        id="app-toast"
        className="app-toast"
        {...({ popover: 'manual' } as Record<string, string>)}
      >
        <span className="app-toast-text">{message ?? ''}</span>
        <button
          type="button"
          className="app-toast-close"
          aria-label="Tutup notifikasi"
          {...({
            popoverTarget: 'app-toast',
            popoverTargetAction: 'hide',
          } as Record<string, string>)}
          onClick={onDismiss}
        >
          <X size={14} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
