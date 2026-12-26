import { useEffect, useRef } from 'react';
import { AlertTriangle, HelpCircle, X } from 'lucide-react';
import { attachClosedByFallback } from '../lib/dialog';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Batal',
  tone = 'primary',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    return attachClosedByFallback(dialog);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  function handleDialogClose() {
    const dialog = dialogRef.current;
    if (dialog) dialog.returnValue = '';
    if (open) onCancel();
  }

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog confirm-dialog"
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-desc"
      onClose={handleDialogClose}
    >
      <div className="modal-header">
        <div className="confirm-title-wrap">
          <span
            className={`confirm-icon-badge${tone === 'danger' ? ' is-danger' : ''}`}
            aria-hidden="true"
          >
            {tone === 'danger' ? (
              <AlertTriangle size={16} strokeWidth={1.75} />
            ) : (
              <HelpCircle size={16} strokeWidth={1.75} />
            )}
          </span>
          <h2 id="confirm-dialog-title" className="modal-title">
            {title}
          </h2>
        </div>
        <button
          type="button"
          className="btn btn-icon"
          aria-label="Tutup konfirmasi"
          onClick={onCancel}
        >
          <X size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      <div className="modal-body confirm-body">
        <p id="confirm-dialog-desc" className="confirm-desc">
          {description}
        </p>

        <div className="confirm-actions">
          <button
            type="button"
            className="btn btn-sm"
            autoFocus
            onClick={onCancel}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tone === 'danger' ? 'btn-danger' : 'btn-primary'}`}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
