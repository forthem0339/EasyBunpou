import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowUpRight,
  BookmarkCheck,
  Check,
  ChevronDown,
  ChevronRight,
  Flame,
  Info,
  Search,
  SlidersHorizontal,
  TrendingUp,
} from 'lucide-react';
import { loadPriorityMap } from '../lib/data';
import { getEffectiveMark } from '../lib/storage';
import type {
  BunpouMark,
  GrammarIndexItem,
  LevelId,
  PriorityMapData,
  PriorityTierId,
  UserProgressStore,
} from '../types/bunpou';
import { MarkBadge, MarkIcon } from './MarkControl';

interface PriorityMapViewProps {
  items: GrammarIndexItem[];
  activeLevel: LevelId;
  progress: UserProgressStore;
  onChangeLevel: (level: LevelId) => void;
  onOpenEntry: (id: string, level: LevelId) => void;
}

const LEVELS: LevelId[] = ['N5', 'N4', 'N3', 'N2', 'N1'];

interface TierMeta {
  id: PriorityTierId;
  rank: number;
  title: string;
  shortTitle: string;
  desc: string;
  icon: typeof Flame;
  toneClass: string;
}

const TIER_LIST: TierMeta[] = [
  {
    id: 'high',
    rank: 1,
    title: 'Sering keluar',
    shortTitle: 'Sering keluar',
    desc: 'Wajib dikuasai lebih dulu · inti soal tata bahasa, susun kalimat ★, dan dokkai',
    icon: Flame,
    toneClass: 'tier-high',
  },
  {
    id: 'medium',
    rank: 2,
    title: 'Lumayan sering',
    shortTitle: 'Lumayan sering',
    desc: 'Cukup rutin muncul di pilihan ganda, pembeda nuansa, dan teks bacaan/percakapan',
    icon: TrendingUp,
    toneClass: 'tier-medium',
  },
  {
    id: 'recommended',
    rank: 3,
    title: 'Sebaiknya dipelajari',
    shortTitle: 'Sebaiknya dipelajari',
    desc: 'Penting untuk memahami nuansa teks, keigo, dan menghindari jebakan opsi pengecoh',
    icon: BookmarkCheck,
    toneClass: 'tier-recommended',
  },
  {
    id: 'low',
    rank: 4,
    title: 'Low priority',
    shortTitle: 'Low priority',
    desc: 'Jarang menjadi target utama soal · ragam sastra, klasik, atau variasi lisan terbatas',
    icon: Archive,
    toneClass: 'tier-low',
  },
];

type MarkFilterId = 'all' | BunpouMark;

export function PriorityMapView({
  items,
  activeLevel,
  progress,
  onChangeLevel,
  onOpenEntry,
}: PriorityMapViewProps) {
  const [data, setData] = useState<PriorityMapData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [markFilter, setMarkFilter] = useState<MarkFilterId>('all');
  const [collapsedTiers, setCollapsedTiers] = useState<Record<PriorityTierId, boolean>>({
    high: false,
    medium: false,
    recommended: false,
    low: false,
  });

  const filterPopoverId = 'priority-mark-filter-popover';
  const sourcePopoverId = 'priority-sources-popover';
  const filterPopoverRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef<Record<PriorityTierId, HTMLElement | null>>({
    high: null,
    medium: null,
    recommended: null,
    low: null,
  });

  useEffect(() => {
    let active = true;
    loadPriorityMap()
      .then((d) => {
        if (active) setData(d);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Gagal memuat peta prioritas JLPT.');
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const levelItems = useMemo(
    () => items.filter((it) => it.level === activeLevel),
    [items, activeLevel],
  );

  const grouped = useMemo(() => {
    const out: Record<
      PriorityTierId,
      {
        all: GrammarIndexItem[];
        filtered: GrammarIndexItem[];
        learnedCount: number;
      }
    > = {
      high: { all: [], filtered: [], learnedCount: 0 },
      medium: { all: [], filtered: [], learnedCount: 0 },
      recommended: { all: [], filtered: [], learnedCount: 0 },
      low: { all: [], filtered: [], learnedCount: 0 },
    };

    if (!data) return out;
    const q = query.trim().toLowerCase();

    for (const item of levelItems) {
      const info = data.entries[item.id];
      const tier: PriorityTierId = info?.tier ?? 'recommended';
      const mark = getEffectiveMark(progress, item.id);
      out[tier].all.push(item);
      if (mark === 'learned') out[tier].learnedCount++;

      if (markFilter !== 'all' && mark !== markFilter) continue;
      if (q && !item.searchKey.includes(q)) continue;
      out[tier].filtered.push(item);
    }

    return out;
  }, [data, levelItems, progress, query, markFilter]);

  const totalFiltered =
    grouped.high.filtered.length +
    grouped.medium.filtered.length +
    grouped.recommended.filtered.length +
    grouped.low.filtered.length;

  const totalLearnedInLevel =
    grouped.high.learnedCount +
    grouped.medium.learnedCount +
    grouped.recommended.learnedCount +
    grouped.low.learnedCount;

  function scrollToTier(tierId: PriorityTierId) {
    setCollapsedTiers((prev) => (prev[tierId] ? { ...prev, [tierId]: false } : prev));
    window.requestAnimationFrame(() => {
      sectionRefs.current[tierId]?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    });
  }

  function closeFilterPopover() {
    const el = filterPopoverRef.current;
    if (!el) return;
    el.classList.remove(':popover-open');
    if ('hidePopover' in el) {
      try {
        el.hidePopover();
      } catch {
        // Ignore
      }
    }
  }

  function toggleTierCollapse(tierId: PriorityTierId) {
    setCollapsedTiers((prev) => ({ ...prev, [tierId]: !prev[tierId] }));
  }

  const filterBadgeLabel =
    markFilter === 'all'
      ? 'Filter'
      : markFilter === 'unmarked'
        ? 'Belum'
        : markFilter === 'learn'
          ? 'Learn'
          : markFilter === 'learned'
            ? 'Learned'
            : 'Hard';

  return (
    <div className="priority-shell">
      {/* Compact Single-Row Sticky Topbar */}
      <header className="priority-topbar">
        <div className="segmented priority-level-tabs" role="tablist" aria-label="Pilih level JLPT">
          {LEVELS.map((lvl) => (
            <button
              key={lvl}
              type="button"
              role="tab"
              aria-selected={activeLevel === lvl}
              aria-pressed={activeLevel === lvl}
              className="segmented-btn"
              onClick={() => onChangeLevel(lvl)}
            >
              {lvl}
            </button>
          ))}
        </div>

        <div className="search-box priority-search-box">
          <span className="search-icon" aria-hidden="true">
            <Search size={15} strokeWidth={1.75} />
          </span>
          <input
            type="search"
            className="search-input"
            placeholder={`Cari bunpou ${activeLevel}...`}
            aria-label={`Cari bunpou prioritas ${activeLevel}`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div className="priority-topbar-actions">
          <button
            type="button"
            className={`btn btn-sm${markFilter !== 'all' ? ' is-active' : ''}`}
            popoverTarget={filterPopoverId}
            popoverTargetAction="toggle"
            style={{ anchorName: '--priority-filter-anchor' } as React.CSSProperties}
          >
            <SlidersHorizontal size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>{filterBadgeLabel}</span>
          </button>

          <button
            type="button"
            className="btn btn-icon"
            aria-label="Sumber acuan prioritas JLPT"
            popoverTarget={sourcePopoverId}
            popoverTargetAction="toggle"
            style={{ anchorName: '--priority-source-anchor' } as React.CSSProperties}
          >
            <Info size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {/* Mark Filter Popover */}
        <div
          ref={filterPopoverRef}
          id={filterPopoverId}
          popover="auto"
          className="n3-filter-popover"
          style={{ positionAnchor: '--priority-filter-anchor' } as React.CSSProperties}
        >
          <div className="mark-popover-head">Saring berdasarkan Mark</div>
          <div className="mark-popover-list">
            {(
              [
                ['all', 'Semua status'],
                ['unmarked', 'Belum ditandai'],
                ['learn', 'Learn (sedang dipelajari)'],
                ['learned', 'Learned (dikuasai)'],
                ['hard', 'Hard (perlu diulang)'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                className={`n3-filter-option${markFilter === val ? ' is-selected' : ''}`}
                onClick={() => {
                  setMarkFilter(val);
                  closeFilterPopover();
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  {val !== 'all' && <MarkIcon mark={val} size={14} />}
                  <span>{label}</span>
                </span>
                {markFilter === val && <Check size={14} strokeWidth={2.2} aria-hidden="true" />}
              </button>
            ))}
          </div>
        </div>

        {/* Sources Info Popover */}
        <div
          id={sourcePopoverId}
          popover="auto"
          className="n3-filter-popover priority-source-popover"
          style={{ positionAnchor: '--priority-source-anchor' } as React.CSSProperties}
        >
          <div className="mark-popover-head">Dasar pemeringkatan prioritas</div>
          <ul className="priority-source-list">
            {(data?.sources ?? []).map((src, i) => (
              <li key={i}>{src}</li>
            ))}
          </ul>
          <p className="priority-source-foot">
            Prioritas disusun dari frekuensi kemunculan pada soal tata bahasa, susun kalimat ★, dan teks bacaan JLPT.
          </p>
        </div>
      </header>

      {/* Scrollable Big Priority Map */}
      <div className="priority-scroll">
        <div className="priority-canvas">
          {error ? (
            <div className="card empty-state">
              <p>{error}</p>
            </div>
          ) : !data ? (
            <div className="card empty-state">
              <p>Menyiapkan peta prioritas JLPT...</p>
            </div>
          ) : (
            <>
              {/* Big Map Header & 4-Tier Quick Jump Strip */}
              <section className="card priority-hero" aria-label={`Ringkasan prioritas JLPT ${activeLevel}`}>
                <div className="priority-hero-head">
                  <div>
                    <h1 className="priority-hero-title">
                      Peta Prioritas JLPT {activeLevel}
                    </h1>
                    <p className="priority-hero-sub">
                      Urutan prioritas belajar dari paling sering keluar di atas hingga low priority di bawah · Ketuk pola mana saja untuk langsung membuka materinya
                    </p>
                  </div>
                  <div className="priority-hero-stat">
                    <span className="mono tabular priority-stat-big">
                      {totalLearnedInLevel}/{levelItems.length}
                    </span>
                    <span className="priority-stat-caption">dikuasai</span>
                  </div>
                </div>

                {/* Proportional 4-Tier Visual Bar */}
                <div className="priority-dist-bar" aria-hidden="true">
                  {TIER_LIST.map((t) => {
                    const count = grouped[t.id].all.length;
                    if (count === 0) return null;
                    const pct = (count / Math.max(1, levelItems.length)) * 100;
                    return (
                      <div
                        key={t.id}
                        className={`priority-dist-seg ${t.toneClass}`}
                        style={{ width: `${pct}%` }}
                      />
                    );
                  })}
                </div>

                {/* Quick Jump Cards for the 4 Priority Tiers */}
                <div className="priority-jump-grid">
                  {TIER_LIST.map((tier) => {
                    const Icon = tier.icon;
                    const bucket = grouped[tier.id];
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        className={`priority-jump-card ${tier.toneClass}`}
                        onClick={() => scrollToTier(tier.id)}
                      >
                        <div className="priority-jump-top">
                          <span className={`priority-tier-icon ${tier.toneClass}`}>
                            <Icon size={15} strokeWidth={2} aria-hidden="true" />
                          </span>
                          <span className="mono tabular priority-jump-count">
                            {bucket.filtered.length}
                            {bucket.filtered.length !== bucket.all.length
                              ? `/${bucket.all.length}`
                              : ''}
                          </span>
                        </div>
                        <div className="priority-jump-title">{tier.shortTitle}</div>
                        <div className="priority-jump-meta mono tabular">
                          {bucket.learnedCount}/{bucket.all.length} learned
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {totalFiltered === 0 ? (
                <div className="card empty-state">
                  <p>Tidak ada bunpou {activeLevel} yang cocok dengan pencarian atau filter aktif.</p>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setQuery('');
                      setMarkFilter('all');
                    }}
                  >
                    Tampilkan semua pola {activeLevel}
                  </button>
                </div>
              ) : (
                /* 4 Stacked Priority Map Zones — Highest Priority at the Very Top */
                <div className="priority-zones-stack">
                  {TIER_LIST.map((tier) => {
                    const Icon = tier.icon;
                    const bucket = grouped[tier.id];
                    if (bucket.filtered.length === 0) return null;
                    const isCollapsed = collapsedTiers[tier.id];
                    const learnedPct = Math.round(
                      (bucket.learnedCount / Math.max(1, bucket.all.length)) * 100,
                    );

                    return (
                      <section
                        key={tier.id}
                        ref={(el) => {
                          sectionRefs.current[tier.id] = el;
                        }}
                        className={`card priority-zone ${tier.toneClass}`}
                        aria-labelledby={`priority-zone-${tier.id}`}
                      >
                        <button
                          type="button"
                          className="priority-zone-head"
                          aria-expanded={!isCollapsed}
                          onClick={() => toggleTierCollapse(tier.id)}
                        >
                          <div className="priority-zone-left">
                            <span className={`priority-tier-icon is-lg ${tier.toneClass}`}>
                              <Icon size={18} strokeWidth={2} aria-hidden="true" />
                            </span>
                            <div className="priority-zone-copy">
                              <div className="priority-zone-title-row">
                                <span className={`priority-rank-pill ${tier.toneClass} mono`}>
                                  Prioritas {tier.rank}
                                </span>
                                <h2 id={`priority-zone-${tier.id}`} className="priority-zone-title">
                                  {tier.title}
                                </h2>
                                <span className="priority-zone-count mono tabular">
                                  {bucket.filtered.length} pola
                                </span>
                              </div>
                              <p className="priority-zone-desc">{tier.desc}</p>
                            </div>
                          </div>

                          <div className="priority-zone-right">
                            <span className="priority-zone-learned mono tabular">
                              {learnedPct}% learned
                            </span>
                            <span className="priority-zone-chevron" aria-hidden="true">
                              {isCollapsed ? (
                                <ChevronRight size={18} strokeWidth={1.75} />
                              ) : (
                                <ChevronDown size={18} strokeWidth={1.75} />
                              )}
                            </span>
                          </div>
                        </button>

                        {!isCollapsed && (
                          <div className="priority-tile-grid">
                            {bucket.filtered.map((item) => {
                              const mark = getEffectiveMark(progress, item.id);
                              const info = data.entries[item.id];
                              return (
                                <button
                                  key={item.id}
                                  type="button"
                                  className={`priority-tile ${tier.toneClass}${
                                    mark === 'learned' ? ' is-learned' : ''
                                  }`}
                                  onClick={() => onOpenEntry(item.id, item.level)}
                                >
                                  <div className="priority-tile-top">
                                    <span className="priority-tile-grammar jp">
                                      {item.grammar}
                                    </span>
                                    <span className="priority-tile-badges">
                                      {mark !== 'unmarked' && <MarkBadge mark={mark} size="sm" />}
                                      <ArrowUpRight
                                        size={14}
                                        strokeWidth={1.75}
                                        className="priority-tile-arrow"
                                        aria-hidden="true"
                                      />
                                    </span>
                                  </div>

                                  <div className="priority-tile-meaning">
                                    {item.meaningPlain}
                                  </div>

                                  <div className="priority-tile-foot">
                                    <span className="priority-tile-cue">
                                      {info?.cue ?? tier.shortTitle}
                                    </span>
                                    {item.senseTag && (
                                      <span className="priority-tile-sense">
                                        {item.senseTag}
                                      </span>
                                    )}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </section>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
