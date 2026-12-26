import { useEffect, useId, useRef, useState } from 'react';
import {
  BookMarked,
  CheckCircle2,
  ChevronDown,
  CircleDashed,
  Flag,
  RotateCcw,
} from 'lucide-react';
import type { ActiveBunpouMark, BunpouMark } from '../types/bunpou';

export const MARK_META: Record<
  BunpouMark,
  { label: string; shortLabel: string; desc: string }
> = {
  unmarked: {
    label: 'Belum',
    shortLabel: 'Mark',
    desc: 'Belum ditandai atau dipelajari',
  },
  learn: {
    label: 'Learn',
    shortLabel: 'Learn',
    desc: 'Sedang dipelajari / diingat',
  },
  learned: {
    label: 'Learned',
    shortLabel: 'Learned',
    desc: 'Sudah dipahami & dikuasai',
  },
  hard: {
    label: 'Hard',
    shortLabel: 'Hard',
    desc: 'Sulit, perlu diulang lagi',
  },
};

interface MarkBadgeProps {
  mark: BunpouMark;
  showLabel?: boolean;
  size?: 'sm' | 'md';
}

export function MarkIcon({
  mark,
  size = 15,
}: {
  mark: BunpouMark;
  size?: number;
}) {
  if (mark === 'learned') {
    return <CheckCircle2 size={size} strokeWidth={2} aria-hidden="true" />;
  }
  if (mark === 'learn') {
    return <BookMarked size={size} strokeWidth={1.9} aria-hidden="true" />;
  }
  if (mark === 'hard') {
    return <Flag size={size} strokeWidth={2} aria-hidden="true" />;
  }
  return <CircleDashed size={size} strokeWidth={1.75} aria-hidden="true" />;
}

export function MarkBadge({
  mark,
  showLabel = false,
  size = 'sm',
}: MarkBadgeProps) {
  const iconSize = size === 'sm' ? 14 : 16;
  const meta = MARK_META[mark];

  return (
    <span
      className={`mark-badge mark-tone-${mark}${size === 'md' ? ' is-md' : ''}`}
      title={meta.desc}
      aria-label={meta.label}
    >
      <MarkIcon mark={mark} size={iconSize} />
      {showLabel && <span>{meta.label}</span>}
    </span>
  );
}

interface MarkControlProps {
  entryId: string;
  mark: BunpouMark;
  onSelectMark: (entryId: string, nextMark: BunpouMark) => void;
  compact?: boolean;
}

const CHOICES: { id: ActiveBunpouMark; title: string; desc: string }[] = [
  { id: 'learned', title: 'Learned', desc: 'Sudah paham & kuasai' },
  { id: 'learn', title: 'Learn', desc: 'Sedang dipelajari' },
  { id: 'hard', title: 'Hard', desc: 'Sulit, perlu perhatian' },
];

/**
 * Tombol 3-in-1 Mark + pop-up mengambang (Learned / Learn / Hard).
 * Mengikuti viewport-aware-dropdowns: Popover API + Anchor Positioning + fallback.
 */
export function MarkControl({
  entryId,
  mark,
  onSelectMark,
  compact = false,
}: MarkControlProps) {
  const uid = useId().replace(/:/g, '');
  const popoverId = `mark-pop-${uid}`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [popPulse, setPopPulse] = useState(false);

  // Sync manual fallback positioning if CSS Anchor Positioning is unsupported
  useEffect(() => {
    const popEl = popoverRef.current;
    if (!popEl) return;

    const onBeforeToggle = (e: Event) => {
      const te = e as ToggleEvent;
      if (te.newState === 'open' && !CSS.supports('position-area: block-end')) {
        const btn = triggerRef.current;
        if (!btn) return;
        const rect = btn.getBoundingClientRect();
        const top = Math.min(window.innerHeight - 230, rect.bottom + 8);
        const left = Math.max(12, Math.min(window.innerWidth - 232, rect.left));
        popEl.style.inset = 'auto';
        popEl.style.margin = '0';
        popEl.style.top = `${top}px`;
        popEl.style.left = `${left}px`;
      }
    };

    popEl.addEventListener('beforetoggle', onBeforeToggle);
    return () => popEl.removeEventListener('beforetoggle', onBeforeToggle);
  }, []);

  function closePopover() {
    const el = popoverRef.current;
    if (!el) return;
    el.classList.remove(':popover-open');
    if ('hidePopover' in el) {
      try {
        if (el.matches(':popover-open')) el.hidePopover();
      } catch {
        // Ignore
      }
    }
  }

  function handleToggleFallback(e: React.MouseEvent<HTMLButtonElement>) {
    e.stopPropagation();
    const el = popoverRef.current;
    if (!el) return;
    if (!Object.hasOwn(HTMLElement.prototype, 'popover')) {
      const open = el.classList.toggle(':popover-open');
      if (open && triggerRef.current) {
        const rect = triggerRef.current.getBoundingClientRect();
        el.style.inset = 'auto';
        el.style.margin = '0';
        el.style.top = `${Math.min(window.innerHeight - 230, rect.bottom + 8)}px`;
        el.style.left = `${Math.max(12, Math.min(window.innerWidth - 232, rect.left))}px`;
      }
    }
  }

  function handleChoose(choice: BunpouMark) {
    const resolved = choice === mark ? 'unmarked' : choice;
    onSelectMark(entryId, resolved);
    closePopover();
    setPopPulse(false);
    requestAnimationFrame(() => setPopPulse(true));
  }

  const labelText = mark === 'unmarked' ? 'Mark' : MARK_META[mark].shortLabel;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`btn btn-sm mark-trigger mark-tone-${mark}${
          popPulse ? ' pop-active' : ''
        }`}
        aria-label={`Tandai status ${labelText}`}
        {...({ popoverTarget: popoverId } as Record<string, string>)}
        onClick={handleToggleFallback}
      >
        <MarkIcon mark={mark} size={15} />
        {(!compact || mark !== 'unmarked') && <span>{labelText}</span>}
        <ChevronDown size={13} strokeWidth={2} aria-hidden="true" />
      </button>

      <div
        ref={popoverRef}
        id={popoverId}
        {...({ popover: 'auto' } as Record<string, string>)}
        className="mark-popover"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mark-popover-head">Tandai penguasaan</div>
        <div className="mark-popover-list">
          {CHOICES.map((ch) => {
            const active = mark === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                className={`mark-choice mark-tone-${ch.id}${active ? ' is-selected' : ''}`}
                aria-pressed={active}
                onClick={() => handleChoose(ch.id)}
              >
                <span className="mark-choice-icon">
                  <MarkIcon mark={ch.id} size={17} />
                </span>
                <span className="mark-choice-copy">
                  <span className="mark-choice-title">{ch.title}</span>
                  <span className="mark-choice-desc">{ch.desc}</span>
                </span>
              </button>
            );
          })}
        </div>

        {mark !== 'unmarked' && (
          <button
            type="button"
            className="mark-clear-btn"
            onClick={() => handleChoose('unmarked')}
          >
            <RotateCcw size={13} strokeWidth={1.75} aria-hidden="true" />
            <span>Hapus tanda</span>
          </button>
        )}
      </div>
    </>
  );
}
