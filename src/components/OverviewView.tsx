import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Flame,
  GitMerge,
  Layers,
  Network,
  Settings,
  StickyNote,
  Zap,
} from 'lucide-react';
import { getEffectiveMark } from '../lib/storage';
import type {
  GrammarIndexItem,
  IndexFile,
  LevelId,
  UserProgressStore,
} from '../types/bunpou';
import { KuroLogo } from './KuroLogo';

interface OverviewViewProps {
  indexData: IndexFile;
  progress: UserProgressStore;
  dailyGoalXp: number;
  dueCount: number;
  onOpenLevel: (level: LevelId) => void;
  onOpenEntry: (id: string, level: LevelId) => void;
  onStartFlashcards: () => void;
  onOpenMindMap: () => void;
  onOpenN3Map: () => void;
  onOpenSettings: () => void;
}

const LEVEL_META: Record<LevelId, string> = {
  N5: 'Dasar & struktur inti',
  N4: 'Percakapan & keigo awal',
  N3: 'Gabungan 3 sumber N3',
  N2: 'Ragam tulis & formal',
  N1: 'Nuansa lanjut & sastra',
};

const LEVELS: LevelId[] = ['N5', 'N4', 'N3', 'N2', 'N1'];

export function OverviewView({
  indexData,
  progress,
  dailyGoalXp,
  dueCount,
  onOpenLevel,
  onOpenEntry,
  onStartFlashcards,
  onOpenMindMap,
  onOpenN3Map,
  onOpenSettings,
}: OverviewViewProps) {
  const itemsByLevel: Record<LevelId, GrammarIndexItem[]> = {
    N5: [],
    N4: [],
    N3: [],
    N2: [],
    N1: [],
  };
  let learnedTotal = 0;
  let learningTotal = 0;
  let hardTotal = 0;

  for (const item of indexData.items) {
    itemsByLevel[item.level].push(item);
    const mark = getEffectiveMark(progress, item.id);
    if (mark === 'learned') learnedTotal++;
    else if (mark === 'learn') learningTotal++;
    else if (mark === 'hard') hardTotal++;
  }

  const totalCount = Math.max(1, indexData.totalCount);
  const unmarkedTotal = Math.max(
    0,
    indexData.totalCount - learnedTotal - learningTotal - hardTotal,
  );
  const pct = Math.round((learnedTotal / totalCount) * 100);
  const learnedPct = (learnedTotal / totalCount) * 100;
  const learnPct = (learningTotal / totalCount) * 100;
  const hardPct = (hardTotal / totalCount) * 100;

  const noteCount = Object.values(progress.notes).filter(
    (v) => v.trim().length > 0,
  ).length;
  const profileCount = progress.flashcardProfiles.length;

  const lastViewedItem = progress.lastViewedId
    ? indexData.items.find((i) => i.id === progress.lastViewedId) ?? indexData.items[0]
    : indexData.items[0];

  return (
    <div className="page-container overview-page">
      {/* Compact Kuro Profile Hero */}
      <header className="profile-overview-hero">
        <div className="profile-hero-id">
          <KuroLogo size={42} />
          <div style={{ minWidth: 0 }}>
            <h1 className="page-title">Profil belajar</h1>
            <p className="page-subtitle">
              {pct}% tuntas · {indexData.totalCount} pola offline · {profileCount} profil kartu
            </p>
          </div>
        </div>
        <div className="profile-hero-actions">
          <button type="button" className="btn btn-sm" onClick={onOpenSettings}>
            <Settings size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>Pengaturan</span>
          </button>
          <button type="button" className="btn btn-sm btn-primary" onClick={onStartFlashcards}>
            <Layers size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>Mulai Flashcard</span>
          </button>
        </div>
      </header>

      {/* Unified Compact KPI Strip + Mark Breakdown Bar */}
      <section className="card overview-summary-strip" aria-label="Ringkasan progres">
        <div className="overview-kpi-row">
          <div className="overview-kpi-cell">
            <span className="stat-label">Beruntun</span>
            <div className="overview-kpi-val">
              <Flame size={15} strokeWidth={1.8} style={{ color: 'var(--amber)' }} aria-hidden="true" />
              <span className="tabular">{progress.streakDays} hari</span>
            </div>
          </div>
          <div className="overview-kpi-cell">
            <span className="stat-label">Target XP</span>
            <div className="overview-kpi-val">
              <Zap size={15} strokeWidth={1.8} style={{ color: 'var(--blue)' }} aria-hidden="true" />
              <span className="tabular">
                {progress.xpToday}/{dailyGoalXp}
              </span>
              <span className="overview-kpi-muted tabular">({progress.xpTotal} total)</span>
            </div>
          </div>
          <div className="overview-kpi-cell">
            <span className="stat-label">Learned</span>
            <div className="overview-kpi-val">
              <CheckCircle2 size={15} strokeWidth={1.8} style={{ color: 'var(--accent)' }} aria-hidden="true" />
              <span className="tabular" style={{ color: 'var(--accent)' }}>
                {learnedTotal}
              </span>
              <span className="overview-kpi-muted tabular">/{indexData.totalCount}</span>
            </div>
          </div>
          <div className="overview-kpi-cell">
            <span className="stat-label">Antrean &amp; catatan</span>
            <div className="overview-kpi-val">
              <StickyNote size={15} strokeWidth={1.8} style={{ color: 'var(--amber)' }} aria-hidden="true" />
              <span className="tabular">{dueCount} kartu</span>
              <span className="overview-kpi-muted tabular">· {noteCount} note</span>
            </div>
          </div>
        </div>

        <div className="mark-breakdown-wrap">
          <div
            className="mark-breakdown-bar"
            role="img"
            aria-label={`Learned ${learnedTotal}, Learn ${learningTotal}, Hard ${hardTotal}, Belum ${unmarkedTotal}`}
          >
            {learnedPct > 0 && (
              <span className="mark-seg seg-learned" style={{ width: `${learnedPct}%` }} />
            )}
            {learnPct > 0 && (
              <span className="mark-seg seg-learn" style={{ width: `${learnPct}%` }} />
            )}
            {hardPct > 0 && (
              <span className="mark-seg seg-hard" style={{ width: `${hardPct}%` }} />
            )}
          </div>
          <div className="mark-breakdown-legend">
            <span className="legend-dot-item">
              <i className="legend-dot seg-learned" aria-hidden="true" />
              Learned {learnedTotal}
            </span>
            <span className="legend-dot-item">
              <i className="legend-dot seg-learn" aria-hidden="true" />
              Learn {learningTotal}
            </span>
            <span className="legend-dot-item">
              <i className="legend-dot seg-hard" aria-hidden="true" />
              Hard {hardTotal}
            </span>
            <span className="legend-dot-item">
              <i className="legend-dot seg-none" aria-hidden="true" />
              Belum {unmarkedTotal}
            </span>
          </div>
        </div>
      </section>

      {/* Main 2-Column Workspace (2 columns starting >= 680px) */}
      <div className="overview-grid">
        <section className="card overview-levels-card" aria-labelledby="mastery-heading">
          <div className="hud-row" style={{ marginBottom: 4 }}>
            <h2 id="mastery-heading" className="section-heading">
              Penguasaan JLPT N5–N1
            </h2>
            <span className="section-caption" style={{ margin: 0 }}>
              Ketuk level
            </span>
          </div>

          <div className="mastery-list">
            {LEVELS.map((lvl) => {
              const list = itemsByLevel[lvl];
              const total = list.length;
              let m = 0;
              let h = 0;
              for (const item of list) {
                const mk = getEffectiveMark(progress, item.id);
                if (mk === 'learned') m++;
                else if (mk === 'hard') h++;
              }

              return (
                <button
                  key={lvl}
                  type="button"
                  className="mastery-row"
                  onClick={() => onOpenLevel(lvl)}
                >
                  <span className="mastery-level">{lvl}</span>
                  <div className="mastery-track-wrap">
                    <progress
                      className="duo-progress"
                      value={m}
                      max={Math.max(1, total)}
                      aria-label={`Progres ${lvl}`}
                    />
                    <span className="mastery-sub">
                      {LEVEL_META[lvl]}
                      {h > 0 ? ` · ${h} hard` : ''}
                    </span>
                  </div>
                  <span className="mastery-counts">
                    {m}/{total}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <aside className="card overview-side-card" aria-labelledby="resume-heading">
          <div>
            <h2 id="resume-heading" className="section-heading">
              Lanjutkan &amp; akses cepat
            </h2>
            <p className="section-caption">
              {progress.reviewsToday > 0
                ? `${progress.reviewsToday} aktivitas tercatat hari ini`
                : 'Target harian & materi terakhir dibuka'}
            </p>
          </div>

          <div className="overview-goal-box">
            <div className="hud-row">
              <span className="setting-label">Target XP hari ini</span>
              <span className="mono tabular" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                {progress.xpToday} / {dailyGoalXp} XP
              </span>
            </div>
            <progress
              className="duo-progress"
              value={Math.min(dailyGoalXp, progress.xpToday)}
              max={dailyGoalXp}
              aria-label="Target XP harian"
            />
          </div>

          {lastViewedItem && (
            <div className="overview-last-card">
              <div className="hud-row">
                <span className="detail-meta-row">
                  <span>Terakhir dibuka</span>
                  <span>·</span>
                  <span>{lastViewedItem.level}</span>
                </span>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onOpenEntry(lastViewedItem.id, lastViewedItem.level)}
                >
                  <BookOpen size={14} strokeWidth={1.75} aria-hidden="true" />
                  <span>Buka</span>
                </button>
              </div>
              <div className="jp overview-last-jp">{lastViewedItem.grammar}</div>
              <p className="overview-last-meaning">{lastViewedItem.meaningPlain}</p>
            </div>
          )}

          <div className="overview-quick-links">
            <button
              type="button"
              className="btn btn-sm"
              style={{ justifyContent: 'space-between' }}
              onClick={onOpenMindMap}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Network size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>Tabel pembeda bunpou</span>
              </span>
              <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
            </button>

            <button
              type="button"
              className="btn btn-sm"
              style={{ justifyContent: 'space-between' }}
              onClick={onOpenN3Map}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <GitMerge size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>Peta N3 ({indexData.n3Summary.mergedGroups} gabungan)</span>
              </span>
              <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
