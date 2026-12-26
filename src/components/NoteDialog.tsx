import { useEffect, useRef } from 'react';
import { Check, StickyNote, Trash2, X } from 'lucide-react';
import { attachClosedByFallback } from '../lib/dialog';
import type { LevelId } from '../types/bunpou';

export interface NoteTarget {
  id: string;
  grammar: string;
  level: LevelId;
}

interface NoteDialogProps {
  target: NoteTarget | null;
  value: string;
  onChange: (id: string, text: string) => void;
  onClose: () => void;
}

/**
 * Pop-up catatan pribadi ukuran sedang dengan penyimpanan otomatis langsung ke progres.
 */
export function NoteDialog({
  target,
  value,
  onChange,
  onClose,
}: NoteDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    return attachClosedByFallback(dlg);
  }, []);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (target && !dlg.open) {
      dlg.showModal();
      requestAnimationFrame(() => textareaRef.current?.focus());
    } else if (!target && dlg.open) {
      dlg.close();
    }
  }, [target]);

  function handleClose() {
    if (dialogRef.current) dialogRef.current.returnValue = '';
    onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog note-dialog"
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby="note-dialog-title"
      onClose={handleClose}
    >
      <div className="modal-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <span className="note-dialog-icon" aria-hidden="true">
            <StickyNote size={17} strokeWidth={1.75} />
          </span>
          <div style={{ minWidth: 0 }}>
            <h2
              id="note-dialog-title"
              className="modal-title jp"
              style={{
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {target ? `Catatan · ${target.grammar}` : 'Catatan bunpou'}
            </h2>
            <div className="note-autosave-meta">
              <Check size={12} strokeWidth={2.2} aria-hidden="true" />
              <span>Tersimpan otomatis{target ? ` · JLPT ${target.level}` : ''}</span>
            </div>
          </div>
        </div>

        <form method="dialog">
          <button
            type="submit"
            className="btn btn-icon"
            aria-label="Tutup catatan"
          >
            <X size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </form>
      </div>

      <div className="modal-body">
        <textarea
          ref={textareaRef}
          className="note-textarea"
          rows={7}
          placeholder="Tulis catatanmu sendiri di sini: perbedaan dengan pola lain, contoh kalimat buatan sendiri, atau tips hafalan..."
          aria-label="Isi catatan bunpou"
          value={value}
          onChange={(e) => {
            if (target) onChange(target.id, e.target.value);
          }}
        />

        <div className="note-dialog-footer">
          <span className="mono tabular" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {value.length} karakter
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {target && value.trim().length > 0 && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onChange(target.id, '')}
              >
                <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                <span>Hapus</span>
              </button>
            )}
            <form method="dialog">
              <button type="submit" className="btn btn-primary btn-sm">
                Tutup
              </button>
            </form>
          </div>
        </div>
      </div>
    </dialog>
  );
}
