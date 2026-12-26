import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Search,
  SlidersHorizontal,
  StickyNote,
  X,
} from 'lucide-react';
import { getEffectiveMark } from '../lib/storage';
import type {
  BunpouMark,
  GrammarEntry,
  GrammarIndexItem,
  LevelId,
  UserProgressStore,
} from '../types/bunpou';
import { GrammarDetail } from './GrammarDetail';
import { MarkBadge, MarkIcon } from './MarkControl';

export type StatusFilter = 'all' | 'unmarked' | 'learn' | 'learned' | 'hard';
export type N3SourceFilter = 'all' | 'merged' | 'soumatome-only' | 'mori-only';

interface CatalogViewProps {
  items: GrammarIndexItem[];
  activeLevel: LevelId | 'ALL';
  selectedId: string | null;
  selectedEntry: GrammarEntry | null;
  loadingEntry: boolean;
  mobileShowDetail: boolean;
  mindMapNodeIds?: Set<string>;
  progress: UserProgressStore;
  showFurigana: boolean;
  autoPlayAudio: boolean;
  onSelectLevelFilter: (level: LevelId | 'ALL') => void;
  onSelectEntry: (id: string, level: LevelId, openDetail?: boolean) => void;
  onSetMobileShowDetail: (show: boolean) => void;
  onToggleFurigana: () => void;
  onSelectMark: (id: string, mark: BunpouMark) => void;
  onOpenNote: (entry: GrammarEntry) => void;
  onPracticeEntry: (entry: GrammarEntry) => void;
  onOpenMindMap: (id: string) => void;
}

const STATUS_OPTIONS: { id: StatusFilter; label: string }[] = [
  { id: 'all', label: 'Semua status' },
  { id: 'unmarked', label: 'Belum ditandai' },
  { id: 'learn', label: 'Learn' },
  { id: 'learned', label: 'Learned' },
  { id: 'hard', label: 'Hard' },
];

export function CatalogView({
  items,
  activeLevel,
  selectedId,
  selectedEntry,
  loadingEntry,
  mobileShowDetail,
  mindMapNodeIds,
  progress,
  showFurigana,
  autoPlayAudio,
  onSelectLevelFilter,
  onSelectEntry,
  onSetMobileShowDetail,
  onToggleFurigana,
  onSelectMark,
  onOpenNote,
  onPracticeEntry,
  onOpenMindMap,
}: CatalogViewProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [onlyWithNote, setOnlyWithNote] = useState(false);
  const [n3SourceFilter, setN3SourceFilter] = useState<N3SourceFilter>('all');
  const [listOpen, setListOpen] = useState(true);

  const uid = useId().replace(/:/g, '');
  const n3PopoverId = `n3-filter-pop-${uid}`;
  const statusPopoverId = `status-filter-pop-${uid}`;

  const n3TriggerRef = useRef<HTMLButtonElement>(null);
  const n3PopoverRef = useRef<HTMLDivElement>(null);
  const statusTriggerRef = useRef<HTMLButtonElement>(null);
  const statusPopoverRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const n3Counts = useMemo(() => {
    let all = 0;
    let merged = 0;
    let soumatome = 0;
    let mori = 0;
    for (const item of items) {
      if (item.level !== 'N3') continue;
      all++;
      if (item.reconciliationStatus === 'merged') merged++;
      else if (item.reconciliationStatus === 'soumatome-only') soumatome++;
      else if (item.reconciliationStatus === 'mori-only') mori++;
    }
    return { all, merged, soumatome, mori };
  }, [items]);

  // Fallback manual coordinates for anchored popovers if CSS position-area is unavailable
  useEffect(() => {
    const bindFallback = (
      popEl: HTMLDivElement | null,
      btnEl: HTMLButtonElement | null,
      popW: number,
    ) => {
      if (!popEl) return () => {};
      const onBeforeToggle = (e: Event) => {
        const te = e as ToggleEvent;
        if (te.newState === 'open' && !CSS.supports('position-area: block-end')) {
          if (!btnEl) return;
          const rect = btnEl.getBoundingClientRect();
          popEl.style.inset = 'auto';
          popEl.style.margin = '0';
          popEl.style.top = `${Math.min(window.innerHeight - 280, rect.bottom + 8)}px`;
          popEl.style.left = `${Math.max(12, Math.min(window.innerWidth - popW - 12, rect.left))}px`;
        }
      };
      popEl.addEventListener('beforetoggle', onBeforeToggle);
      return () => popEl.removeEventListener('beforetoggle', onBeforeToggle);
    };

    const unbindN3 = bindFallback(n3PopoverRef.current, n3TriggerRef.current, 236);
    const unbindStatus = bindFallback(statusPopoverRef.current, statusTriggerRef.current, 248);
    return () => {
      unbindN3();
      unbindStatus();
    };
  }, []);

  const levelFilteredItems = useMemo(() => {
    return items.filter((item) => {
      if (activeLevel !== 'ALL' && item.level !== activeLevel) return false;
      if (activeLevel === 'N3' && n3SourceFilter !== 'all') {
        if (item.reconciliationStatus !== n3SourceFilter) return false;
      }
      return true;
    });
  }, [items, activeLevel, n3SourceFilter]);

  const statusCounts = useMemo(() => {
    const counts: Record<StatusFilter, number> = {
      all: levelFilteredItems.length,
      unmarked: 0,
      learn: 0,
      learned: 0,
      hard: 0,
    };
    let withNote = 0;
    for (const item of levelFilteredItems) {
      const m = getEffectiveMark(progress, item.id);
      counts[m]++;
      if (progress.notes[item.id]?.trim()) withNote++;
    }
    return { counts, withNote };
  }, [levelFilteredItems, progress]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return levelFilteredItems.filter((item) => {
      const mark = getEffectiveMark(progress, item.id);
      if (statusFilter !== 'all' && mark !== statusFilter) return false;
      if (onlyWithNote && !progress.notes[item.id]?.trim()) return false;
      if (q && !item.searchKey.includes(q)) return false;
      return true;
    });
  }, [levelFilteredItems, statusFilter, onlyWithNote, query, progress]);

  useEffect(() => {
    if (activeLevel !== 'N3' && n3SourceFilter !== 'all') {
      setN3SourceFilter('all');
    }
  }, [activeLevel, n3SourceFilter]);

  useEffect(() => {
    if (
      filteredItems.length > 0 &&
      (!selectedId || !filteredItems.some((i) => i.id === selectedId))
    ) {
      onSelectEntry(filteredItems[0].id, filteredItems[0].level, false);
    }
  }, [filteredItems, selectedId, onSelectEntry]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === '/' && !isTyping) {
        e.preventDefault();
        searchRef.current?.focus();
        return;
      }

      if (isTyping) return;

      if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        onToggleFurigana();
        return;
      }

      if (
        e.key === 'ArrowDown' ||
        e.key === 'ArrowUp' ||
        e.key.toLowerCase() === 'j' ||
        e.key.toLowerCase() === 'k'
      ) {
        if (filteredItems.length === 0) return;
        e.preventDefault();
        const curIdx = filteredItems.findIndex((i) => i.id === selectedId);
        const delta = e.key === 'ArrowDown' || e.key.toLowerCase() === 'j' ? 1 : -1;
        const nextIdx =
          curIdx < 0
            ? 0
            : Math.max(0, Math.min(filteredItems.length - 1, curIdx + delta));
        const nextItem = filteredItems[nextIdx];
        onSelectEntry(nextItem.id, nextItem.level, false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [filteredItems, selectedId, onSelectEntry, onToggleFurigana]);

  function handleRowClick(item: GrammarIndexItem) {
    onSelectEntry(item.id, item.level, true);
    onSetMobileShowDetail(true);
  }

  function closePopover(ref: React.RefObject<HTMLDivElement | null>) {
    const el = ref.current;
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

  function handleN3ButtonClick() {
    if (activeLevel !== 'N3') {
      onSelectLevelFilter('N3');
    }
    const el = n3PopoverRef.current;
    if (el && !Object.hasOwn(HTMLElement.prototype, 'popover')) {
      const open = el.classList.toggle(':popover-open');
      if (open && n3TriggerRef.current) {
        const rect = n3TriggerRef.current.getBoundingClientRect();
        el.style.inset = 'auto';
        el.style.margin = '0';
        el.style.top = `${Math.min(window.innerHeight - 250, rect.bottom + 8)}px`;
        el.style.left = `${Math.max(12, Math.min(window.innerWidth - 252, rect.left))}px`;
      }
    }
  }

  function handleFilterButtonClick() {
    const el = statusPopoverRef.current;
    if (el && !Object.hasOwn(HTMLElement.prototype, 'popover')) {
      const open = el.classList.toggle(':popover-open');
      if (open && statusTriggerRef.current) {
        const rect = statusTriggerRef.current.getBoundingClientRect();
        el.style.inset = 'auto';
        el.style.margin = '0';
        el.style.top = `${Math.min(window.innerHeight - 320, rect.bottom + 8)}px`;
        el.style.left = `${Math.max(12, Math.min(window.innerWidth - 260, rect.right - 248))}px`;
      }
    }
  }

  function rowMetaTag(item: GrammarIndexItem): string {
    if (item.level === 'N5' || item.level === 'N4') {
      return activeLevel === 'ALL' ? `${item.level} · ${item.lokasi}` : item.lokasi;
    }
    if (item.level === 'N3') {
      if (item.reconciliationStatus === 'merged') {
        return activeLevel === 'ALL' ? 'N3 · Gabungan' : 'Gabungan';
      }
      if (item.lokasi && item.lokasi !== '日本語の森') {
        return activeLevel === 'ALL' ? `N3 · ${item.lokasi}` : item.lokasi;
      }
      return activeLevel === 'ALL' ? `N3 · #${item.order}` : `#${item.order}`;
    }
    const ord = `#${String(item.order).padStart(2, '0')}`;
    return activeLevel === 'ALL' ? `${item.level} · ${ord}` : ord;
  }

  const n3ShortLabel =
    activeLevel === 'N3' && n3SourceFilter === 'merged'
      ? 'N3·Gab'
      : activeLevel === 'N3' && n3SourceFilter === 'soumatome-only'
        ? 'N3·Sou'
        : activeLevel === 'N3' && n3SourceFilter === 'mori-only'
          ? 'N3·Mori'
          : 'N3';

  const activeFilterCount =
    (statusFilter !== 'all' ? 1 : 0) + (onlyWithNote ? 1 : 0);

  const filterButtonLabel =
    statusFilter === 'all' && !onlyWithNote
      ? 'Filter'
      : statusFilter !== 'all' && !onlyWithNote
        ? statusFilter === 'unmarked'
          ? 'Belum'
          : statusFilter === 'learn'
            ? 'Learn'
            : statusFilter === 'learned'
              ? 'Learned'
              : 'Hard'
        : statusFilter === 'all' && onlyWithNote
          ? 'Note'
          : `Filter (${activeFilterCount})`;

  return (
    <div className="catalog-shell">
      {/* Compact single-row topbar: Toggle list + Search + Levels + Filter pop-up */}
      <div
        className="catalog-topbar"
        data-mobile-hidden={mobileShowDetail ? 'true' : 'false'}
      >
        <button
          type="button"
          className="btn btn-sm btn-icon catalog-list-toggle"
          aria-label={listOpen ? 'Sembunyikan daftar bunpou' : 'Tampilkan daftar bunpou'}
          aria-pressed={!listOpen}
          title={listOpen ? 'Sembunyikan daftar bunpou' : 'Tampilkan daftar bunpou'}
          onClick={() => setListOpen((v) => !v)}
        >
          {listOpen ? (
            <PanelLeftClose size={17} strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <PanelLeftOpen size={17} strokeWidth={1.75} aria-hidden="true" />
          )}
        </button>

        <div className="search-box catalog-search-box">
          <span className="search-icon" aria-hidden="true">
            <Search size={15} strokeWidth={1.75} />
          </span>
          <input
            ref={searchRef}
            type="search"
            className="search-input"
            placeholder="Cari bunpou atau arti"
            aria-label="Cari bunpou atau arti"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query ? (
            <button
              type="button"
              className="btn btn-icon"
              aria-label="Hapus pencarian"
              onClick={() => setQuery('')}
              style={{
                position: 'absolute',
                insetInlineEnd: 2,
                width: 28,
                height: 28,
                border: 0,
                background: 'transparent',
              }}
            >
              <X size={14} strokeWidth={1.75} aria-hidden="true" />
            </button>
          ) : (
            <span className="keycap search-kbd" aria-hidden="true">
              /
            </span>
          )}
        </div>

        <div className="segmented catalog-level-segmented" role="group" aria-label="Filter level">
          {(['ALL', 'N5', 'N4'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              aria-pressed={activeLevel === lvl}
              className="segmented-btn"
              onClick={() => onSelectLevelFilter(lvl)}
            >
              {lvl === 'ALL' ? 'Semua' : lvl}
            </button>
          ))}

          <button
            ref={n3TriggerRef}
            type="button"
            aria-pressed={activeLevel === 'N3'}
            className="segmented-btn n3-segmented-trigger"
            {...({ popoverTarget: n3PopoverId } as Record<string, string>)}
            onClick={handleN3ButtonClick}
          >
            <span>{n3ShortLabel}</span>
            <ChevronDown size={13} strokeWidth={2} aria-hidden="true" />
          </button>

          {(['N2', 'N1'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              aria-pressed={activeLevel === lvl}
              className="segmented-btn"
              onClick={() => onSelectLevelFilter(lvl)}
            >
              {lvl}
            </button>
          ))}
        </div>

        {/* Single compact Filter trigger button -> opens status/note pop-up */}
        <button
          ref={statusTriggerRef}
          type="button"
          className={`btn btn-sm catalog-filter-btn${activeFilterCount > 0 ? ' is-active' : ''}`}
          aria-label="Filter status penguasaan bunpou"
          {...({ popoverTarget: statusPopoverId } as Record<string, string>)}
          onClick={handleFilterButtonClick}
        >
          <SlidersHorizontal size={14} strokeWidth={1.9} aria-hidden="true" />
          <span>{filterButtonLabel}</span>
          {activeFilterCount > 0 && (
            <span className="filter-count-dot">{activeFilterCount}</span>
          )}
        </button>

        {/* N3 Source Model Popover */}
        <div
          ref={n3PopoverRef}
          id={n3PopoverId}
          {...({ popover: 'auto' } as Record<string, string>)}
          className="n3-filter-popover"
        >
          <div className="mark-popover-head">Model materi N3</div>
          <div className="mark-popover-list">
            {(
              [
                ['all', 'Semua N3', n3Counts.all],
                ['merged', 'Gabungan', n3Counts.merged],
                ['soumatome-only', 'Soumatome', n3Counts.soumatome],
                ['mori-only', '日本語の森', n3Counts.mori],
              ] as const
            ).map(([val, label, cnt]) => {
              const selected = activeLevel === 'N3' && n3SourceFilter === val;
              return (
                <button
                  key={val}
                  type="button"
                  className={`n3-filter-option${selected ? ' is-selected' : ''}`}
                  aria-pressed={selected}
                  onClick={() => {
                    onSelectLevelFilter('N3');
                    setN3SourceFilter(val);
                    closePopover(n3PopoverRef);
                  }}
                >
                  <span>{label}</span>
                  <span className="mono tabular" style={{ fontSize: 12, opacity: 0.85 }}>
                    {cnt}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Status & Note Filter Popover */}
        <div
          ref={statusPopoverRef}
          id={statusPopoverId}
          {...({ popover: 'auto' } as Record<string, string>)}
          className="n3-filter-popover catalog-filter-popover"
        >
          <div className="mark-popover-head">Filter status &amp; catatan</div>
          <div className="mark-popover-list">
            {STATUS_OPTIONS.map(({ id, label }) => {
              const selected = statusFilter === id;
              return (
                <button
                  key={id}
                  type="button"
                  className={`n3-filter-option${selected ? ' is-selected' : ''}`}
                  aria-pressed={selected}
                  onClick={() => {
                    setStatusFilter(id);
                    closePopover(statusPopoverRef);
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    {id !== 'all' && <MarkIcon mark={id} size={14} />}
                    <span>{label}</span>
                  </span>
                  <span className="mono tabular" style={{ fontSize: 12, opacity: 0.85 }}>
                    {statusCounts.counts[id]}
                  </span>
                </button>
              );
            })}

            <div style={{ borderTop: '1px solid var(--border)', margin: '4px 0' }} />

            <button
              type="button"
              className={`n3-filter-option${onlyWithNote ? ' is-selected' : ''}`}
              aria-pressed={onlyWithNote}
              onClick={() => {
                setOnlyWithNote((v) => !v);
                closePopover(statusPopoverRef);
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <StickyNote size={14} strokeWidth={1.75} aria-hidden="true" />
                <span>Hanya yang ada Note</span>
              </span>
              <span className="mono tabular" style={{ fontSize: 12, opacity: 0.85 }}>
                {statusCounts.withNote}
              </span>
            </button>

            {activeFilterCount > 0 && (
              <button
                type="button"
                className="mark-clear-btn"
                onClick={() => {
                  setStatusFilter('all');
                  setOnlyWithNote(false);
                  closePopover(statusPopoverRef);
                }}
              >
                <RotateCcw size={13} strokeWidth={2} aria-hidden="true" />
                <span>Atur ulang filter</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <div className={`catalog-split${listOpen ? '' : ' is-list-collapsed'}`}>
        <div
          className="catalog-list-pane"
          data-mobile-hidden={mobileShowDetail ? 'true' : 'false'}
          aria-hidden={!listOpen}
        >
          <div className="catalog-list-meta">
            <span>{activeLevel === 'ALL' ? 'Semua level' : `Level ${activeLevel}`}</span>
            <span className="mono tabular">{filteredItems.length} pola</span>
          </div>

          <div className="catalog-list-scroll" role="listbox" aria-label="Daftar pola bunpou">
            {filteredItems.length === 0 ? (
              <div className="empty-state">
                <p>Tidak ada pola yang cocok dengan filter ini.</p>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setQuery('');
                    setStatusFilter('all');
                    setOnlyWithNote(false);
                    setN3SourceFilter('all');
                  }}
                >
                  Atur ulang filter
                </button>
              </div>
            ) : (
              filteredItems.map((item) => {
                const mark = getEffectiveMark(progress, item.id);
                const hasNote = Boolean(progress.notes[item.id]?.trim());
                const isSelected = item.id === selectedId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    data-mark={mark}
                    className="grammar-row"
                    onClick={() => handleRowClick(item)}
                  >
                    <div className="grammar-row-top">
                      <div className="grammar-row-title-wrap">
                        <MarkBadge mark={mark} size="sm" />
                        <span className="grammar-row-title">{item.grammar}</span>
                        {item.senseTag && (
                          <span className="sense-tag">{item.senseTag}</span>
                        )}
                      </div>
                      <div className="grammar-row-right">
                        {hasNote && (
                          <span
                            className="row-note-indicator"
                            title="Memiliki catatan pribadi"
                            aria-label="Memiliki catatan pribadi"
                          >
                            <StickyNote size={12} strokeWidth={2} aria-hidden="true" />
                          </span>
                        )}
                        <span className="grammar-row-tag">{rowMetaTag(item)}</span>
                      </div>
                    </div>
                    <div className="grammar-row-meaning">{item.meaningPlain}</div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div
          className="catalog-detail-pane"
          data-mobile-hidden={!mobileShowDetail ? 'true' : 'false'}
        >
          {loadingEntry && !selectedEntry ? (
            <div className="empty-state">
              <p>Memuat materi tata bahasa...</p>
            </div>
          ) : selectedEntry ? (
            <GrammarDetail
              entry={selectedEntry}
              mark={getEffectiveMark(progress, selectedEntry.id)}
              hasNote={Boolean(progress.notes[selectedEntry.id]?.trim())}
              hasMindMap={Boolean(mindMapNodeIds?.has(selectedEntry.id))}
              showFurigana={showFurigana}
              autoPlayAudio={autoPlayAudio}
              onSelectMark={onSelectMark}
              onToggleFurigana={onToggleFurigana}
              onOpenNote={onOpenNote}
              onPracticeEntry={onPracticeEntry}
              onOpenMindMap={onOpenMindMap}
              onNavigateRef={(id, lvl) => {
                onSelectEntry(id, lvl, true);
              }}
              onMobileBack={() => onSetMobileShowDetail(false)}
            />
          ) : (
            <div className="empty-state">
              <p>Pilih satu pola tata bahasa dari daftar.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
