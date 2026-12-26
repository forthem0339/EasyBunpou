import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { BookOpen, X } from 'lucide-react';
import {
  getCachedVocab,
  loadVocabDictionary,
  type VocabDictionary,
  type VocabLookupResult,
} from '../lib/vocab';

interface VocabContextValue {
  dict: VocabDictionary | null;
  openVocab: (item: VocabLookupResult, anchorEl: HTMLElement) => void;
  closeVocab: () => void;
}

const VocabContext = createContext<VocabContextValue>({
  dict: null,
  openVocab: () => {},
  closeVocab: () => {},
});

export function useVocab() {
  return useContext(VocabContext);
}

interface ActivePopup {
  item: VocabLookupResult;
  top: number;
  left: number;
  placement: 'below' | 'above';
}

export function VocabPopoverProvider({ children }: { children: ReactNode }) {
  const [dict, setDict] = useState<VocabDictionary | null>(() => getCachedVocab());
  const [active, setActive] = useState<ActivePopup | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (dict) return;
    let alive = true;
    loadVocabDictionary().then((loaded) => {
      if (alive && loaded) setDict(loaded);
    });
    return () => {
      alive = false;
    };
  }, [dict]);

  const closeVocab = useCallback(() => {
    setActive(null);
  }, []);

  const openVocab = useCallback(
    (item: VocabLookupResult, anchorEl: HTMLElement) => {
      const rect = anchorEl.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const popW = Math.min(310, vw - 24);
      const popH = 152;

      const spaceBelow = vh - rect.bottom;
      const placement: 'below' | 'above' =
        spaceBelow >= popH + 16 || rect.top < popH + 20 ? 'below' : 'above';

      const top =
        placement === 'below'
          ? Math.min(vh - popH - 12, rect.bottom + 8)
          : Math.max(12, rect.top - popH - 8);
      const centerX = rect.left + rect.width / 2;
      const left = Math.max(12, Math.min(vw - popW - 12, centerX - popW / 2));

      setActive({ item, top, left, placement });
    },
    [],
  );

  useEffect(() => {
    if (!active) return;

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (cardRef.current?.contains(target)) return;
      if (target.closest('.vocab-word')) return;
      setActive(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActive(null);
    };
    const onScroll = () => setActive(null);

    document.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onScroll);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onScroll);
    };
  }, [active]);

  return (
    <VocabContext.Provider value={{ dict, openVocab, closeVocab }}>
      {children}

      {active && (
        <div
          ref={cardRef}
          className="vocab-popover"
          role="dialog"
          aria-label={`Arti kosakata ${active.item.lemma}`}
          style={{
            top: active.top,
            left: active.left,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="vocab-popover-head">
            <div className="vocab-popover-word-wrap">
              <div className="vocab-popover-reading jp">{active.item.reading}</div>
              <div className="vocab-popover-lemma jp">{active.item.lemma}</div>
            </div>
            <button
              type="button"
              className="vocab-popover-close"
              aria-label="Tutup kamus kosakata"
              onClick={closeVocab}
            >
              <X size={15} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>

          <div className="vocab-popover-meta">
            <span className="vocab-pos-chip">
              <BookOpen size={11} strokeWidth={2} aria-hidden="true" />
              <span>{active.item.pos}</span>
            </span>
            {active.item.surface !== active.item.lemma && (
              <span className="vocab-form-chip">
                <span className="jp">{active.item.surface}</span>
                {active.item.formNote ? ` · ${active.item.formNote}` : ''}
              </span>
            )}
          </div>

          <div className="vocab-popover-meaning">{active.item.meaning}</div>
        </div>
      )}
    </VocabContext.Provider>
  );
}
