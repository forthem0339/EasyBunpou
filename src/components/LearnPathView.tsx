import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Flame,
  Layers,
  Play,
  Star,
  Target,
  X,
  Zap,
} from 'lucide-react';
import { buildPathUnits } from '../lib/curriculum';
import { attachClosedByFallback } from '../lib/dialog';
import { getEffectiveMark } from '../lib/storage';
import { MarkBadge } from './MarkControl';
import type {
  IndexFile,
  LevelId,
  PathLessonNode,
  PathUnit,
  UserProgressStore,
} from '../types/bunpou';

interface LearnPathViewProps {
  indexData: IndexFile;
  activeLevel: LevelId;
  progress: UserProgressStore;
  dailyGoalXp: number;
  dueCount: number;
  onSelectLevel: (level: LevelId) => void;
  onStartLesson: (node: PathLessonNode) => void;
  onStartFlashcardsForLesson: (node: PathLessonNode) => void;
  onOpenFlashcardsAll: () => void;
  onOpenEntry: (id: string, level: LevelId) => void;
}

const LEVELS: LevelId[] = ['N5', 'N4', 'N3', 'N2', 'N1'];
const WINDING_OFFSETS = [0, -48, -68, -42, 0, 48, 68, 42];
const RING_RADIUS = 39;
const RING_CIRC = 2 * Math.PI * RING_RADIUS;

export function LearnPathView({
  indexData,
  activeLevel,
  progress,
  dailyGoalXp,
  dueCount,
  onSelectLevel,
  onStartLesson,
  onStartFlashcardsForLesson,
  onOpenFlashcardsAll,
  onOpenEntry,
}: LearnPathViewProps) {
  const units = useMemo(
    () => buildPathUnits(activeLevel, indexData.items),
    [activeLevel, indexData.items],
  );

  const completedSet = useMemo(
    () => new Set(progress.completedLessons),
    [progress.completedLessons],
  );

  const [selectedNode, setSelectedNode] = useState<PathLessonNode | null>(null);
  const [guidebookUnit, setGuidebookUnit] = useState<PathUnit | null>(null);

  const nodeDialogRef = useRef<HTMLDialogElement>(null);
  const guideDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const cleanups: Array<() => void> = [];
    if (nodeDialogRef.current) cleanups.push(attachClosedByFallback(nodeDialogRef.current));
    if (guideDialogRef.current) cleanups.push(attachClosedByFallback(guideDialogRef.current));
    return () => cleanups.forEach((fn) => fn());
  }, []);

  useEffect(() => {
    const dlg = nodeDialogRef.current;
    if (!dlg) return;
    if (selectedNode && !dlg.open) dlg.showModal();
    else if (!selectedNode && dlg.open) dlg.close();
  }, [selectedNode]);

  useEffect(() => {
    const dlg = guideDialogRef.current;
    if (!dlg) return;
    if (guidebookUnit && !dlg.open) dlg.showModal();
    else if (!guidebookUnit && dlg.open) dlg.close();
  }, [guidebookUnit]);

  // Identify first incomplete lesson node in this level as the current active node
  const firstActiveNodeId = useMemo(() => {
    for (const u of units) {
      for (const lesson of u.lessons) {
        const allMastered = lesson.items.every(
          (i) => progress.cards[i.id]?.status === 'mastered',
        );
        if (!completedSet.has(lesson.id) && !allMastered) {
          return lesson.id;
        }
      }
    }
    return units[0]?.lessons[0]?.id ?? null;
  }, [units, completedSet, progress.cards]);

  const levelMastered = useMemo(() => {
    return indexData.items.filter(
      (i) => i.level === activeLevel && getEffectiveMark(progress, i.id) === 'learned',
    ).length;
  }, [indexData.items, activeLevel, progress]);

  const levelTotal = indexData.countsByLevel[activeLevel] ?? 0;
  const xpRatio = Math.min(dailyGoalXp, progress.xpToday);

  return (
    <div className="page-container">
      <div className="path-layout">
        <div className="path-main">
          <div>
            <h1 className="page-title">Jalur belajar {activeLevel}</h1>
            <p className="page-subtitle">
              Pilih titik pelajaran untuk latihan interaktif atau kartu balik flashcard
            </p>
          </div>

          <div className="level-strip" role="group" aria-label="Pilih level JLPT">
            {LEVELS.map((lvl) => (
              <button
                key={lvl}
                type="button"
                className="level-pill"
                aria-pressed={activeLevel === lvl}
                onClick={() => onSelectLevel(lvl)}
              >
                <span className="mono">{lvl}</span>
                <span className="nav-count">{indexData.countsByLevel[lvl]}</span>
              </button>
            ))}
          </div>

          <section className="path-compact-hud" aria-label="Ringkasan progres level">
            <div className="path-compact-metrics">
              <span className="path-compact-pill">
                <Flame size={14} strokeWidth={1.8} style={{ color: 'var(--amber)' }} aria-hidden="true" />
                <strong className="tabular">{progress.streakDays}</strong>
                <span>hari</span>
              </span>
              <span className="path-compact-pill">
                <Zap size={14} strokeWidth={1.8} style={{ color: 'var(--blue)' }} aria-hidden="true" />
                <strong className="tabular">{progress.xpToday}</strong>
                <span>/{dailyGoalXp} XP</span>
              </span>
              <span className="path-compact-pill">
                <Target size={14} strokeWidth={1.8} style={{ color: 'var(--accent)' }} aria-hidden="true" />
                <strong className="tabular">
                  {levelMastered}/{levelTotal}
                </strong>
                <span>{activeLevel}</span>
              </span>
            </div>
            <button
              type="button"
              className="btn btn-sm btn-blue path-compact-fc"
              onClick={onOpenFlashcardsAll}
            >
              <Layers size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>{dueCount > 0 ? `Ulas ${dueCount}` : 'Flashcard'}</span>
            </button>
          </section>

          {units.map((unit) => {
            const unitMastered = unit.items.filter(
              (i) => progress.cards[i.id]?.status === 'mastered',
            ).length;

            return (
              <section key={unit.id} className="unit-section" aria-label={unit.title}>
                <div className={`unit-banner tone-${unit.tone}`}>
                  <div>
                    <div className="unit-kicker">
                      Unit {unit.unitNumber} · {unitMastered}/{unit.items.length} dikuasai
                    </div>
                    <h2 className="unit-title">{unit.title}</h2>
                    <p className="unit-desc">{unit.description}</p>
                  </div>

                  <button
                    type="button"
                    className="unit-guide-btn"
                    onClick={() => setGuidebookUnit(unit)}
                  >
                    <BookOpen size={16} strokeWidth={1.75} aria-hidden="true" />
                    <span>Panduan</span>
                  </button>
                </div>

                <div className="unit-nodes">
                  {unit.lessons.map((lesson, idx) => {
                    const masteredCount = lesson.items.filter(
                      (i) => progress.cards[i.id]?.status === 'mastered',
                    ).length;
                    const studiedCount = lesson.items.filter(
                      (i) => Boolean(progress.cards[i.id]),
                    ).length;
                    const isDone =
                      completedSet.has(lesson.id) ||
                      masteredCount === lesson.items.length;
                    const isActive = lesson.id === firstActiveNodeId;
                    const ratio = isDone
                      ? 1
                      : Math.max(
                          masteredCount / lesson.items.length,
                          (studiedCount / lesson.items.length) * 0.5,
                        );
                    const dashOffset = RING_CIRC * (1 - ratio);
                    const offset = WINDING_OFFSETS[idx % WINDING_OFFSETS.length];

                    return (
                      <div
                        key={lesson.id}
                        className="path-node-wrap"
                        style={{ '--node-offset': `${offset}px` } as React.CSSProperties}
                      >
                        {isActive && <div className="node-callout">Mulai</div>}

                        <div className="node-ring-box">
                          <svg
                            className="node-ring-svg"
                            viewBox="0 0 88 88"
                            aria-hidden="true"
                          >
                            <circle
                              cx="44"
                              cy="44"
                              r={RING_RADIUS}
                              fill="none"
                              stroke="var(--border)"
                              strokeWidth="5"
                            />
                            {ratio > 0 && (
                              <circle
                                cx="44"
                                cy="44"
                                r={RING_RADIUS}
                                fill="none"
                                stroke="var(--accent-bar)"
                                strokeWidth="5"
                                strokeLinecap="round"
                                strokeDasharray={RING_CIRC}
                                strokeDashoffset={dashOffset}
                              />
                            )}
                          </svg>

                          <button
                            type="button"
                            className={`node-btn${
                              isDone
                                ? ' state-done'
                                : isActive
                                  ? ` state-active tone-${unit.tone}`
                                  : ''
                            }`}
                            aria-label={`Pelajaran ${idx + 1}: ${lesson.title}`}
                            onClick={() => setSelectedNode(lesson)}
                          >
                            {isDone ? (
                              <Check size={24} strokeWidth={2.25} aria-hidden="true" />
                            ) : isActive ? (
                              <Play size={22} strokeWidth={2} aria-hidden="true" />
                            ) : (
                              <Star size={20} strokeWidth={1.75} aria-hidden="true" />
                            )}
                          </button>
                        </div>

                        <div className="node-caption">
                          <div className="node-caption-jp">{lesson.title}</div>
                          <div className="node-caption-meta">
                            {lesson.subtitle}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        {/* Companion Rail (right column on desktop, compact summary on tablet) */}
        <aside className="path-rail" aria-label="Status harian">
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="rail-stat-grid">
              <div className="rail-mini-card">
                <div className="hud-row">
                  <span className="stat-label">Beruntun</span>
                  <Flame
                    size={16}
                    strokeWidth={1.75}
                    style={{ color: 'var(--amber)' }}
                    aria-hidden="true"
                  />
                </div>
                <span className="stat-value tabular">{progress.streakDays}</span>
                <span className="stat-meta">hari aktif</span>
              </div>

              <div className="rail-mini-card">
                <div className="hud-row">
                  <span className="stat-label">Total XP</span>
                  <Zap
                    size={16}
                    strokeWidth={1.75}
                    style={{ color: 'var(--blue)' }}
                    aria-hidden="true"
                  />
                </div>
                <span className="stat-value tabular">{progress.xpTotal}</span>
                <span className="stat-meta">+{progress.xpToday} hari ini</span>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="hud-row">
                <span className="setting-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Target size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>Target harian</span>
                </span>
                <span className="mono tabular" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  {progress.xpToday} / {dailyGoalXp} XP
                </span>
              </div>
              <progress
                className="duo-progress"
                value={xpRatio}
                max={dailyGoalXp}
                aria-label="Target XP harian"
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="hud-row">
                <span className="setting-label">Penguasaan {activeLevel}</span>
                <span className="mono tabular" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  {levelMastered} / {levelTotal}
                </span>
              </div>
              <progress
                className="duo-progress"
                value={levelMastered}
                max={Math.max(1, levelTotal)}
                aria-label={`Penguasaan level ${activeLevel}`}
                style={{ '--progress-fill': 'var(--blue)' } as React.CSSProperties}
              />
            </div>
          </div>

          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 className="section-heading">Ulasan Flashcard</h2>
            <p className="section-caption">
              {dueCount > 0
                ? `${dueCount} kartu siap diulas kembali dengan jadwal SRS.`
                : 'Latih hafalan cepat dengan kartu balik 3D dan audio anime.'}
            </p>
            <button
              type="button"
              className="btn btn-blue"
              onClick={onOpenFlashcardsAll}
            >
              <Layers size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Buka Flashcard</span>
            </button>
          </div>
        </aside>
      </div>

      {/* Lesson Node Preview Dialog */}
      <dialog
        ref={nodeDialogRef}
        className="modal-dialog"
        {...({ closedby: 'any' } as Record<string, string>)}
        aria-labelledby="node-dialog-title"
        onClose={() => {
          if (nodeDialogRef.current) nodeDialogRef.current.returnValue = '';
          setSelectedNode(null);
        }}
      >
        {selectedNode && (
          <>
            <div className="modal-header">
              <div>
                <div className="detail-meta-row">
                  <span>JLPT {selectedNode.level}</span>
                  <span>·</span>
                  <span>Pelajaran {selectedNode.indexInUnit + 1}</span>
                </div>
                <h2 id="node-dialog-title" className="modal-title jp" style={{ marginTop: 4 }}>
                  {selectedNode.title}
                </h2>
              </div>
              <form method="dialog">
                <button
                  type="submit"
                  className="btn btn-icon"
                  aria-label="Tutup jendela pelajaran"
                  autoFocus
                >
                  <X size={16} strokeWidth={1.75} aria-hidden="true" />
                </button>
              </form>
            </div>

            <div className="modal-body">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="note-block-label">
                  Pola dalam pelajaran ini ({selectedNode.items.length})
                </div>
                {selectedNode.items.map((item) => {
                  const mark = getEffectiveMark(progress, item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-mark={mark}
                      className="grammar-row"
                      style={{
                        border: '2px solid var(--border)',
                        backgroundColor: 'var(--bg-deep)',
                      }}
                      onClick={() => {
                        setSelectedNode(null);
                        onOpenEntry(item.id, item.level);
                      }}
                    >
                      <div className="grammar-row-top">
                        <div className="grammar-row-title-wrap">
                          <MarkBadge mark={mark} size="sm" />
                          <span className="grammar-row-title">{item.grammar}</span>
                          {item.senseTag && (
                            <span className="sense-tag">{item.senseTag}</span>
                          )}
                        </div>
                        <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
                      </div>
                      <div className="grammar-row-meaning">{item.meaningPlain}</div>
                    </button>
                  );
                })}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    const node = selectedNode;
                    setSelectedNode(null);
                    onStartLesson(node);
                  }}
                >
                  <Play size={16} strokeWidth={2} aria-hidden="true" />
                  <span>Mulai latihan (+25 XP)</span>
                </button>

                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    const node = selectedNode;
                    setSelectedNode(null);
                    onStartFlashcardsForLesson(node);
                  }}
                >
                  <Layers size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>Pelajari dengan Flashcard</span>
                </button>
              </div>
            </div>
          </>
        )}
      </dialog>

      {/* Unit Guidebook Dialog */}
      <dialog
        ref={guideDialogRef}
        className="modal-dialog"
        {...({ closedby: 'any' } as Record<string, string>)}
        aria-labelledby="guidebook-title"
        onClose={() => {
          if (guideDialogRef.current) guideDialogRef.current.returnValue = '';
          setGuidebookUnit(null);
        }}
      >
        {guidebookUnit && (
          <>
            <div className="modal-header">
              <div>
                <div className="detail-meta-row">
                  <span>Panduan Unit {guidebookUnit.unitNumber}</span>
                  <span>·</span>
                  <span>JLPT {guidebookUnit.level}</span>
                </div>
                <h2 id="guidebook-title" className="modal-title" style={{ marginTop: 4 }}>
                  {guidebookUnit.title}
                </h2>
              </div>
              <form method="dialog">
                <button
                  type="submit"
                  className="btn btn-icon"
                  aria-label="Tutup panduan unit"
                  autoFocus
                >
                  <X size={16} strokeWidth={1.75} aria-hidden="true" />
                </button>
              </form>
            </div>

            <div className="modal-body">
              <p className="section-caption">{guidebookUnit.description}</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {guidebookUnit.items.map((item) => {
                  const mark = getEffectiveMark(progress, item.id);
                  const meta =
                    item.lokasi && item.lokasi !== '日本語の森'
                      ? item.lokasi
                      : `#${item.order}`;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-mark={mark}
                      className="grammar-row"
                      style={{
                        border: '2px solid var(--border)',
                        backgroundColor: 'var(--bg-deep)',
                      }}
                      onClick={() => {
                        setGuidebookUnit(null);
                        onOpenEntry(item.id, item.level);
                      }}
                    >
                      <div className="grammar-row-top">
                        <div className="grammar-row-title-wrap">
                          <MarkBadge mark={mark} size="sm" />
                          <span className="grammar-row-title">{item.grammar}</span>
                          {item.senseTag && (
                            <span className="sense-tag">{item.senseTag}</span>
                          )}
                        </div>
                        <span className="grammar-row-tag">{meta}</span>
                      </div>
                      <div className="grammar-row-meaning">{item.meaningPlain}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </dialog>
    </div>
  );
}
