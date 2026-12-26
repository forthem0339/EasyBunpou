import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  Layers,
  Search,
  StickyNote,
  X,
} from 'lucide-react';
import { loadMindMap } from '../lib/data';
import { attachClosedByFallback } from '../lib/dialog';
import { getEffectiveMark } from '../lib/storage';
import type {
  BunpouMark,
  GrammarIndexItem,
  LevelId,
  MindMapCluster,
  MindMapData,
  UserProgressStore,
} from '../types/bunpou';
import { MarkBadge, MarkControl } from './MarkControl';
import type { NoteTarget } from './NoteDialog';

interface MindMapViewProps {
  indexItems: GrammarIndexItem[];
  progress: UserProgressStore;
  focusId: string | null;
  onChangeFocusId: (id: string) => void;
  onSelectMark: (id: string, mark: BunpouMark) => void;
  onOpenNote: (target: NoteTarget) => void;
  onOpenEntry: (id: string, level: LevelId) => void;
}

type TopicCategory = 'all' | 'meaning' | 'form';

const FORM_FAMILY_IDS = new Set([
  'youni-family',
  'bakari-family',
  'tokoro-family',
  'wake-family',
  'mono-family',
  'koto-family',
  'kagiri-family',
]);

function getClusterKind(cluster: MindMapCluster): 'meaning' | 'form' {
  if (FORM_FAMILY_IDS.has(cluster.id) || cluster.id.startsWith('cross-')) {
    return 'form';
  }
  return 'meaning';
}

export function MindMapView({
  indexItems,
  progress,
  focusId,
  onChangeFocusId,
  onSelectMark,
  onOpenNote,
  onOpenEntry,
}: MindMapViewProps) {
  const [mindMap, setMindMap] = useState<MindMapData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeClusterId, setActiveClusterId] = useState<string>('conditional');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [topicQuery, setTopicQuery] = useState('');
  const [topicCategory, setTopicCategory] = useState<TopicCategory>('all');
  const [highlightedId, setHighlightedId] = useState<string | null>(focusId);

  const topicDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dlg = topicDialogRef.current;
    if (!dlg) return;
    return attachClosedByFallback(dlg);
  }, []);

  useEffect(() => {
    loadMindMap()
      .then(setMindMap)
      .catch((err: unknown) => {
        setLoadError(
          err instanceof Error ? err.message : 'Gagal memuat data perbandingan bunpou.',
        );
      });
  }, []);

  const itemById = useMemo(
    () => new Map(indexItems.map((it) => [it.id, it])),
    [indexItems],
  );

  // Sync active topic when jumping from Catalog or search
  useEffect(() => {
    if (!mindMap || !focusId) return;
    setHighlightedId(focusId);
    const validForFocus = mindMap.nodeToClusters[focusId] ?? [];
    if (validForFocus.length > 0 && !validForFocus.includes(activeClusterId)) {
      setActiveClusterId(validForFocus[0]);
    }
  }, [mindMap, focusId]);

  const activeCluster = useMemo(() => {
    if (!mindMap) return null;
    return (
      mindMap.clusters.find((c) => c.id === activeClusterId) ??
      mindMap.clusters[0] ??
      null
    );
  }, [mindMap, activeClusterId]);

  const relatedClustersForHighlight = useMemo(() => {
    if (!mindMap || !highlightedId) return [];
    const ids = mindMap.nodeToClusters[highlightedId] ?? [];
    return ids
      .map((id) => mindMap.clusters.find((c) => c.id === id))
      .filter((c): c is MindMapCluster => Boolean(c));
  }, [mindMap, highlightedId]);

  const rows = useMemo(() => {
    if (!activeCluster) return [];
    return activeCluster.nodes
      .map((node) => {
        const item = itemById.get(node.id);
        if (!item) return null;
        return { node, item };
      })
      .filter((r): r is { node: MindMapCluster['nodes'][number]; item: GrammarIndexItem } =>
        Boolean(r),
      );
  }, [activeCluster, itemById]);

  // Search suggestions across all bunpou
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || !mindMap) return [];
    const connected: GrammarIndexItem[] = [];
    const others: GrammarIndexItem[] = [];
    for (const item of indexItems) {
      if (!item.searchKey.includes(q)) continue;
      if (mindMap.nodeToClusters[item.id]?.length) {
        connected.push(item);
      } else {
        others.push(item);
      }
      if (connected.length >= 12) break;
    }
    return [...connected, ...others].slice(0, 12);
  }, [searchQuery, indexItems, mindMap]);

  // Topic picker filtered list
  const filteredTopics = useMemo(() => {
    if (!mindMap) return [];
    const q = topicQuery.trim().toLowerCase();
    return mindMap.clusters.filter((cl) => {
      const kind = getClusterKind(cl);
      if (topicCategory !== 'all' && kind !== topicCategory) return false;
      if (!q) return true;
      if (
        cl.title.toLowerCase().includes(q) ||
        cl.shortTitle.toLowerCase().includes(q) ||
        cl.summary.toLowerCase().includes(q)
      ) {
        return true;
      }
      return cl.nodes.some((n) => {
        const it = itemById.get(n.id);
        return it ? it.searchKey.includes(q) : false;
      });
    });
  }, [mindMap, topicCategory, topicQuery, itemById]);

  function handleSelectTopic(cl: MindMapCluster) {
    setActiveClusterId(cl.id);
    setHighlightedId(null);
    if (cl.nodes[0]) {
      onChangeFocusId(cl.nodes[0].id);
    }
    topicDialogRef.current?.close();
    setTopicQuery('');
  }

  function handleJumpToPattern(id: string) {
    if (!mindMap) return;
    const clusters = mindMap.nodeToClusters[id] ?? [];
    if (clusters.length > 0) {
      setActiveClusterId(clusters[0]);
      setHighlightedId(id);
      onChangeFocusId(id);
    }
  }

  if (loadError) {
    return (
      <div className="page-container">
        <div className="card empty-state">
          <p>{loadError}</p>
        </div>
      </div>
    );
  }

  if (!mindMap || !activeCluster) {
    return (
      <div className="page-container">
        <div className="card empty-state">
          <p>Menyiapkan tabel persamaan &amp; perbedaan bunpou...</p>
        </div>
      </div>
    );
  }

  const clusterKind = getClusterKind(activeCluster);
  const meaningCount = mindMap.clusters.filter((c) => getClusterKind(c) === 'meaning').length;
  const formCount = mindMap.clusters.filter((c) => getClusterKind(c) === 'form').length;

  return (
    <div className="compare-shell">
      {/* Single clean top bar: Topic Picker button + Bunpou Search */}
      <div className="compare-topbar">
        <button
          type="button"
          className="btn btn-sm mindmap-topic-btn"
          onClick={() => {
            setTopicQuery('');
            topicDialogRef.current?.showModal();
          }}
        >
          <Layers size={14} strokeWidth={1.9} aria-hidden="true" />
          <span className="mindmap-topic-label">{activeCluster.shortTitle}</span>
          <span className="mono tabular mindmap-topic-count">
            {activeCluster.nodes.length}
          </span>
          <ChevronDown size={14} strokeWidth={2} aria-hidden="true" />
        </button>

        <div className="mindmap-search-wrap">
          <div className="search-box" style={{ maxWidth: 'none' }}>
            <span className="search-icon" aria-hidden="true">
              <Search size={15} strokeWidth={1.75} />
            </span>
            <input
              type="search"
              className="search-input"
              placeholder="Cari bunpou (mis. たら, ように, から, ばかり)"
              aria-label="Cari bunpou untuk dibandingkan"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="btn btn-icon"
                aria-label="Hapus pencarian"
                onClick={() => setSearchQuery('')}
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
            )}
          </div>

          {searchFocused && searchQuery.trim().length > 0 && (
            <div className="mindmap-search-results" role="listbox" aria-label="Hasil pencarian bunpou">
              {searchResults.length === 0 ? (
                <div style={{ padding: 12, fontSize: 13, color: 'var(--text-muted)' }}>
                  Pola tidak ditemukan.
                </div>
              ) : (
                searchResults.map((it) => {
                  const clusters = mindMap.nodeToClusters[it.id] ?? [];
                  const hasMap = clusters.length > 0;
                  const mark = getEffectiveMark(progress, it.id);
                  const firstCluster = hasMap
                    ? mindMap.clusters.find((c) => c.id === clusters[0])
                    : null;
                  return (
                    <button
                      key={it.id}
                      type="button"
                      className="mindmap-search-item"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setSearchQuery('');
                        setSearchFocused(false);
                        if (hasMap) {
                          handleJumpToPattern(it.id);
                        } else {
                          onOpenEntry(it.id, it.level);
                        }
                      }}
                    >
                      <MarkBadge mark={mark} size="sm" />
                      <span className="jp" style={{ fontWeight: 500 }}>
                        {it.grammar}
                      </span>
                      <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {it.level}
                      </span>
                      <span
                        style={{
                          flex: 1,
                          minWidth: 0,
                          fontSize: 12,
                          color: 'var(--text-secondary)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          textAlign: 'end',
                        }}
                      >
                        {firstCluster ? firstCluster.shortTitle : 'Buka katalog ↗'}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>

      {/* Main Scrollable Comparison Table Workspace */}
      <div className="compare-scroll">
        <div className="compare-content">
          {/* Topic Overview Header */}
          <header className="compare-header">
            <div className="compare-header-meta">
              <span className={`compare-kind-pill is-${clusterKind}`}>
                {clusterKind === 'form'
                  ? 'Bentuk sama · Beda fungsi'
                  : 'Makna sama · Beda nuansa'}
              </span>
              <span className="mono tabular" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {rows.length} pola
              </span>
            </div>
            <h1 className="compare-title">{activeCluster.title}</h1>
            <p className="compare-summary">{activeCluster.summary}</p>

            {/* Quick switch if highlighted pattern belongs to multiple comparison groups */}
            {relatedClustersForHighlight.length > 1 && highlightedId && (
              <div className="compare-related-bar">
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Pola <strong className="jp">{itemById.get(highlightedId)?.grammar}</strong> juga ada di:
                </span>
                {relatedClustersForHighlight.map((cl) => (
                  <button
                    key={cl.id}
                    type="button"
                    className={`chip-btn${cl.id === activeCluster.id ? '' : ' is-linked-cluster'}`}
                    aria-pressed={cl.id === activeCluster.id}
                    onClick={() => setActiveClusterId(cl.id)}
                  >
                    {cl.shortTitle}
                  </button>
                ))}
              </div>
            )}
          </header>

          {/* Key Rules Summary */}
          {activeCluster.keyDifferences?.length > 0 && (
            <section className="card compare-rules-card" aria-label="Inti perbedaan">
              <div className="note-block-label">Inti cara membedakan</div>
              <ul className="compare-rules-list">
                {activeCluster.keyDifferences.map((rule, idx) => (
                  <li key={idx}>{rule}</li>
                ))}
              </ul>
            </section>
          )}

          {/* Structured Comparison Table */}
          <section className="compare-table-wrap" aria-label="Tabel persamaan dan perbedaan bunpou">
            <table className="compare-table">
              <thead>
                <tr>
                  <th style={{ width: '24%' }}>Pola &amp; Arti</th>
                  <th style={{ width: '22%' }}>Fungsi / Ciri Khas</th>
                  <th>Perbedaan &amp; Kapan Dipakai</th>
                  <th style={{ width: '164px' }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ node, item }) => {
                  const mark = getEffectiveMark(progress, item.id);
                  const hasNote = Boolean(progress.notes[item.id]?.trim());
                  const isHighlighted = item.id === highlightedId;
                  return (
                    <tr
                      key={item.id}
                      className={isHighlighted ? 'is-highlighted' : undefined}
                    >
                      <td className="compare-cell-pattern">
                        <div className="compare-pattern-head">
                          <MarkBadge mark={mark} size="sm" />
                          <span className="jp compare-pattern-jp">{item.grammar}</span>
                          <span className="mono compare-pattern-lvl">{item.level}</span>
                        </div>
                        <div className="compare-pattern-meaning">{item.meaningPlain}</div>
                      </td>

                      <td className="compare-cell-role">
                        <span className="compare-diff-badge">{node.relationLabel}</span>
                        <div className="compare-role-sub">{node.role}</div>
                      </td>

                      <td className="compare-cell-diff">
                        {node.diffNote || node.role}
                      </td>

                      <td className="compare-cell-actions">
                        <div className="compare-row-actions">
                          <MarkControl
                            entryId={item.id}
                            mark={mark}
                            onSelectMark={onSelectMark}
                            compact
                          />
                          <button
                            type="button"
                            className={`btn btn-sm btn-icon${hasNote ? ' is-note-filled' : ''}`}
                            aria-label={`Catatan untuk ${item.grammar}`}
                            title="Catatan pribadi"
                            onClick={() =>
                              onOpenNote({
                                id: item.id,
                                grammar: item.grammar,
                                level: item.level,
                              })
                            }
                          >
                            <StickyNote size={14} strokeWidth={1.75} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => onOpenEntry(item.id, item.level)}
                          >
                            <span>Materi</span>
                            <ArrowUpRight size={13} strokeWidth={2} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        </div>
      </div>

      {/* Topic Picker Dialog — fixed non-stretching search + Meaning vs Form tabs */}
      <dialog
        ref={topicDialogRef}
        className="modal-dialog topic-picker-dialog"
        {...({ closedby: 'any' } as Record<string, string>)}
        aria-labelledby="topic-picker-title"
        onClose={() => {
          if (topicDialogRef.current) topicDialogRef.current.returnValue = '';
        }}
      >
        <div className="modal-header">
          <div>
            <h2 id="topic-picker-title" className="modal-title">
              Pilih topik perbedaan bunpou
            </h2>
            <div className="setting-desc">
              {mindMap.clusterCount} kelompok · {mindMap.connectedGrammarCount} pola terhubung
            </div>
          </div>
          <form method="dialog">
            <button
              type="submit"
              className="btn btn-icon"
              aria-label="Tutup daftar topik"
            >
              <X size={16} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </form>
        </div>

        <div className="modal-body topic-picker-body">
          <div className="topic-picker-controls">
            <div className="search-box topic-picker-search">
              <span className="search-icon" aria-hidden="true">
                <Search size={15} strokeWidth={1.75} />
              </span>
              <input
                type="search"
                className="search-input"
                placeholder="Cari topik atau pola (mis. ように, ばかり, sebab, syarat)"
                aria-label="Cari topik perbandingan"
                value={topicQuery}
                onChange={(e) => setTopicQuery(e.target.value)}
              />
            </div>

            <div className="segmented topic-picker-tabs" role="group" aria-label="Jenis kelompok">
              <button
                type="button"
                className="segmented-btn"
                aria-pressed={topicCategory === 'all'}
                onClick={() => setTopicCategory('all')}
              >
                Semua ({mindMap.clusterCount})
              </button>
              <button
                type="button"
                className="segmented-btn"
                aria-pressed={topicCategory === 'meaning'}
                onClick={() => setTopicCategory('meaning')}
              >
                Makna sama ({meaningCount})
              </button>
              <button
                type="button"
                className="segmented-btn"
                aria-pressed={topicCategory === 'form'}
                onClick={() => setTopicCategory('form')}
              >
                Bentuk sama ({formCount})
              </button>
            </div>
          </div>

          <div className="topic-picker-grid">
            {filteredTopics.length === 0 ? (
              <div className="empty-state" style={{ gridColumn: '1 / -1', padding: 24 }}>
                <p>Topik tidak ditemukan.</p>
              </div>
            ) : (
              filteredTopics.map((cl) => {
                const isActive = cl.id === activeCluster.id;
                const kind = getClusterKind(cl);
                const previewPatterns = cl.nodes
                  .slice(0, 4)
                  .map((n) => itemById.get(n.id)?.grammar)
                  .filter(Boolean)
                  .join(' · ');
                return (
                  <button
                    key={cl.id}
                    type="button"
                    className={`topic-picker-card${isActive ? ' is-active' : ''}`}
                    aria-pressed={isActive}
                    onClick={() => handleSelectTopic(cl)}
                  >
                    <div className="hud-row">
                      <span className="topic-picker-name">{cl.shortTitle}</span>
                      <span className="mono tabular topic-picker-count">
                        {kind === 'form' ? 'Bentuk' : 'Makna'} · {cl.nodes.length}
                      </span>
                    </div>
                    <div className="jp topic-picker-preview">{previewPatterns}</div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </dialog>
    </div>
  );
}
