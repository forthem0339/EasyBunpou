import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Layers,
  Play,
  Plus,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  StickyNote,
  Type,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { loadAllLevelEntries, loadLevelEntries, mediaUrl } from '../lib/data';
import { attachClosedByFallback } from '../lib/dialog';
import {
  DAILY_FIRST_MILESTONE,
  DAILY_FLASHCARD_PROFILE_ID,
  DAILY_MAX_XP,
  DAILY_MILESTONE_XP,
  DAILY_SECOND_MILESTONE,
  getEffectiveDailyState,
  getEffectiveMark,
  previewGradeInterval,
} from '../lib/storage';
import type {
  ActiveBunpouMark,
  BunpouMark,
  DailyFlashcardState,
  FlashcardProfile,
  FlashcardSessionState,
  GrammarEntry,
  GrammarIndexItem,
  LevelId,
  PathLessonNode,
  UserProgressStore,
} from '../types/bunpou';
import { ConfirmDialog } from './ConfirmDialog';
import { FlashcardProfileDialog } from './FlashcardProfileDialog';
import { JapaneseSentence } from './JapaneseSentence';
import { KuroLogo } from './KuroLogo';
import { MarkBadge, MarkControl, MarkIcon } from './MarkControl';
import type { NoteTarget } from './NoteDialog';
import { RichText } from './RichText';

interface FlashcardViewProps {
  indexItems: GrammarIndexItem[];
  progress: UserProgressStore;
  sessionState: FlashcardSessionState;
  showFurigana: boolean;
  autoPlayAudio?: boolean;
  scopedLesson: PathLessonNode | null;
  focusEntry: GrammarEntry | null;
  onUpdateSession: (patch: Partial<FlashcardSessionState>) => void;
  onSelectProfileStudy: (profileId: string | null) => void;
  onBackFromSession: () => void;
  onToggleFurigana: () => void;
  onSelectMark: (id: string, mark: BunpouMark) => void;
  onOpenNote: (target: NoteTarget) => void;
  onGradeCard: (id: string, quality: 1 | 2 | 3 | 4, profileId?: string | null) => void;
  onGradeDailyCard: (id: string, quality: 1 | 2 | 3 | 4) => void;
  onUpdateDailyConfig: (
    patch: Partial<
      Pick<
        DailyFlashcardState,
        'focusMode' | 'focusMarks' | 'frontMode' | 'showPicture' | 'shuffle'
      >
    >,
  ) => void;
  onSeedDailyStarter: (ids: string[]) => void;
  onSaveProfile: (profile: FlashcardProfile) => void;
  onDeleteProfile: (profileId: string) => void;
  onResetProfileProgress: (profileId: string) => void;
  onOpenEntry: (id: string, level: LevelId) => void;
}

type QuickStudyScope = 'due' | 'hard' | 'all' | null;

export function FlashcardView({
  indexItems,
  progress,
  sessionState,
  showFurigana,
  autoPlayAudio = false,
  scopedLesson,
  focusEntry,
  onUpdateSession,
  onSelectProfileStudy,
  onBackFromSession,
  onToggleFurigana,
  onSelectMark,
  onOpenNote,
  onGradeCard,
  onGradeDailyCard,
  onUpdateDailyConfig,
  onSeedDailyStarter,
  onSaveProfile,
  onDeleteProfile,
  onResetProfileProgress,
  onOpenEntry,
}: FlashcardViewProps) {
  const { activeProfileId, frontMode: globalFrontMode, showPicture: globalShowPicture, currentCardId } = sessionState;
  const [quickScope, setQuickScope] = useState<QuickStudyScope>(null);

  const isDailySession = activeProfileId === DAILY_FLASHCARD_PROFILE_ID;
  const dailyState = useMemo(() => getEffectiveDailyState(progress), [progress]);

  const activeProfile = useMemo(
    () =>
      activeProfileId && !isDailySession
        ? progress.flashcardProfiles.find((p) => p.id === activeProfileId) ?? null
        : null,
    [activeProfileId, isDailySession, progress.flashcardProfiles],
  );

  // Determine if user is inside an active card deck session vs Profile Hub
  const inStudySession = Boolean(
    focusEntry || scopedLesson || isDailySession || activeProfile || quickScope,
  );

  // Profile dialog state (create or edit)
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<FlashcardProfile | null>(null);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [sessionInteractions, setSessionInteractions] = useState(0);

  // Quick display options & Daily settings modal refs
  const quickOptionsRef = useRef<HTMLDialogElement>(null);
  const dailySettingsRef = useRef<HTMLDialogElement>(null);

  const [entriesMap, setEntriesMap] = useState<Map<string, GrammarEntry>>(new Map());
  const [loading, setLoading] = useState(false);
  const [flipped, setFlipped] = useState(false);

  // Horizontal swipe gesture state
  const [dragX, setDragX] = useState(0);
  const pointerStartRef = useRef<{ x: number; y: number; active: boolean } | null>(null);
  const didSwipeRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Stable shuffle order seeded per profile/daily opening
  const [shuffleOrder, setShuffleOrder] = useState<string[]>([]);
  const [dailyQueueOrder, setDailyQueueOrder] = useState<string[]>([]);

  useEffect(() => {
    const cleanups: Array<() => void> = [];
    if (quickOptionsRef.current) cleanups.push(attachClosedByFallback(quickOptionsRef.current));
    if (dailySettingsRef.current) cleanups.push(attachClosedByFallback(dailySettingsRef.current));
    return () => cleanups.forEach((fn) => fn());
  }, []);

  // Reset interaction count whenever entering/leaving a study session
  useEffect(() => {
    setSessionInteractions(0);
    setExitConfirmOpen(false);
  }, [inStudySession, activeProfileId, quickScope, scopedLesson?.id, focusEntry?.id]);

  // Listen for Android hardware Back exit request while in flashcard session
  useEffect(() => {
    const onReqExit = () => {
      if (!inStudySession) return;
      if (sessionInteractions > 0) {
        setExitConfirmOpen(true);
      } else {
        performExitSession();
      }
    };
    window.addEventListener('easybunpou:request-flashcard-exit', onReqExit);
    return () => window.removeEventListener('easybunpou:request-flashcard-exit', onReqExit);
  });

  // Compute encountered pool & filtered Daily Flashcard pool
  const validIdSet = useMemo(() => new Set(indexItems.map((i) => i.id)), [indexItems]);

  const encounteredIds = useMemo(
    () => progress.encounteredIds.filter((id) => validIdSet.has(id)),
    [progress.encounteredIds, validIdSet],
  );

  const dailyMarkCounts = useMemo(() => {
    const counts: Record<ActiveBunpouMark, number> = { hard: 0, learn: 0, learned: 0 };
    for (const id of encounteredIds) {
      const m = getEffectiveMark(progress, id);
      if (m !== 'unmarked') counts[m]++;
    }
    return counts;
  }, [encounteredIds, progress]);

  const dailyPoolIds = useMemo(() => {
    if (dailyState.focusMode === 'mark') {
      const allowed = new Set(dailyState.focusMarks);
      return encounteredIds.filter((id) => {
        const m = getEffectiveMark(progress, id);
        return m !== 'unmarked' && allowed.has(m);
      });
    }
    return encounteredIds;
  }, [encounteredIds, dailyState.focusMode, dailyState.focusMarks, progress]);

  const dailyPoolKey = useMemo(
    () => `${dailyState.focusMode}|${dailyState.focusMarks.join(',')}|${dailyState.shuffle}|${dailyPoolIds.length}`,
    [dailyState.focusMode, dailyState.focusMarks, dailyState.shuffle, dailyPoolIds.length],
  );

  useEffect(() => {
    if (!isDailySession) {
      setDailyQueueOrder([]);
      return;
    }
    // Prioritize cards not yet reviewed today, then previously reviewed cards so user can keep playing freely!
    const reviewedTodaySet = new Set(dailyState.reviewedIdsToday);
    const fresh = dailyPoolIds.filter((id) => !reviewedTodaySet.has(id));
    const already = dailyPoolIds.filter((id) => reviewedTodaySet.has(id));

    const shuffleArr = (arr: string[]) => {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };

    const ordered = dailyState.shuffle
      ? [...shuffleArr(fresh), ...shuffleArr(already)]
      : [...fresh, ...already];
    setDailyQueueOrder(ordered);
  }, [isDailySession, dailyPoolKey]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  // Load required level JSON files only when studying cards
  useEffect(() => {
    if (!inStudySession) return;
    let active = true;
    setLoading(true);

    const targetLevel: LevelId | null = scopedLesson
      ? scopedLesson.level
      : activeProfile && activeProfile.levels.length === 1
        ? activeProfile.levels[0]
        : null;

    const loader = targetLevel
      ? loadLevelEntries(targetLevel)
      : loadAllLevelEntries();

    loader
      .then((list) => {
        if (!active) return;
        const map = new Map<string, GrammarEntry>();
        for (const e of list) map.set(e.id, e);
        if (focusEntry) map.set(focusEntry.id, focusEntry);
        setEntriesMap(map);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [inStudySession, scopedLesson, activeProfile, focusEntry]);

  // Build deterministic or shuffled order when profile or shuffle flag changes
  useEffect(() => {
    if (!activeProfile) {
      setShuffleOrder([]);
      return;
    }
    const base = [...activeProfile.selectedIds];
    if (activeProfile.shuffle) {
      for (let i = base.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [base[i], base[j]] = [base[j], base[i]];
      }
    }
    setShuffleOrder(base);
  }, [activeProfile?.id, activeProfile?.shuffle, activeProfile?.selectedIds.length]);

  const quickCounts = useMemo(() => {
    const now = Date.now();
    const dueIds: string[] = [];
    const hardIds: string[] = [];
    for (const item of indexItems) {
      const card = progress.cards[item.id];
      if (card && card.dueAt <= now) dueIds.push(item.id);
      if (getEffectiveMark(progress, item.id) === 'hard') hardIds.push(item.id);
    }
    return { dueIds, hardIds, allIds: indexItems.map((i) => i.id) };
  }, [indexItems, progress]);

  const queueIds = useMemo(() => {
    if (focusEntry) return [focusEntry.id];
    if (scopedLesson) return scopedLesson.items.map((i) => i.id);
    if (isDailySession) {
      return dailyQueueOrder.length > 0 ? dailyQueueOrder : dailyPoolIds;
    }
    if (activeProfile) {
      return shuffleOrder.length === activeProfile.selectedIds.length
        ? shuffleOrder
        : activeProfile.selectedIds;
    }
    if (quickScope === 'due') return quickCounts.dueIds;
    if (quickScope === 'hard') return quickCounts.hardIds;
    if (quickScope === 'all') return quickCounts.allIds;
    return [];
  }, [
    focusEntry,
    scopedLesson,
    isDailySession,
    dailyQueueOrder,
    dailyPoolIds,
    activeProfile,
    shuffleOrder,
    quickScope,
    quickCounts,
  ]);

  const savedCardId = activeProfile ? activeProfile.currentCardId : currentCardId;

  const currentIdx = useMemo(() => {
    if (queueIds.length === 0) return -1;
    if (savedCardId) {
      const idx = queueIds.indexOf(savedCardId);
      if (idx >= 0) return idx;
    }
    return 0;
  }, [queueIds, savedCardId]);

  const activeId = currentIdx >= 0 ? queueIds[currentIdx] : null;
  const currentEntry = activeId ? entriesMap.get(activeId) ?? null : null;
  const currentScene = currentEntry?.immersionScenes[0] ?? null;
  const fallbackExample = currentEntry?.examples[0] ?? null;
  const frontAudio = currentScene?.audio || fallbackExample?.audio || '';

  const effectiveFrontMode = isDailySession
    ? dailyState.frontMode
    : activeProfile
      ? activeProfile.frontMode
      : globalFrontMode;
  const effectiveShowPicture = isDailySession
    ? dailyState.showPicture
    : activeProfile
      ? activeProfile.showPicture
      : globalShowPicture;

  // Auto-save exact position on resume
  useEffect(() => {
    if (!inStudySession || focusEntry || !activeId) return;
    if (activeProfile) {
      if (activeProfile.currentCardId !== activeId) {
        onSaveProfile({
          ...activeProfile,
          currentCardId: activeId,
          updatedAt: Date.now(),
        });
      }
    } else if (activeId !== currentCardId) {
      onUpdateSession({ currentCardId: activeId });
    }
  }, [inStudySession, focusEntry, activeId, activeProfile, currentCardId, onSaveProfile, onUpdateSession]);

  useEffect(() => {
    setFlipped(false);
    setDragX(0);
  }, [activeId]);

  function playClip(filename?: string) {
    if (!filename) return;
    const url = mediaUrl(filename);
    const resolvedUrl = new URL(url, window.location.href).href;
    const existing = audioRef.current;
    if (existing) {
      existing.pause();
      if (existing.src === resolvedUrl) {
        existing.currentTime = 0;
        existing.play().catch(() => {});
        return;
      }
    }
    const audio = new Audio(url);
    audioRef.current = audio;
    audio.play().catch(() => {});
  }

  function advanceToCard(nextId: string) {
    if (activeProfile) {
      onSaveProfile({
        ...activeProfile,
        currentCardId: nextId,
        updatedAt: Date.now(),
      });
    } else {
      onUpdateSession({ currentCardId: nextId });
    }
    setFlipped(false);
    setDragX(0);
  }

  function stepCard(delta: -1 | 1) {
    if (queueIds.length <= 1 || currentIdx < 0) return;
    const nextIdx = (currentIdx + delta + queueIds.length) % queueIds.length;
    advanceToCard(queueIds[nextIdx]);
  }

  function performExitSession() {
    setExitConfirmOpen(false);
    if (quickScope && !activeProfile && !isDailySession && !scopedLesson && !focusEntry) {
      setQuickScope(null);
      return;
    }
    setQuickScope(null);
    onBackFromSession();
  }

  function requestExitSession() {
    if (sessionInteractions > 0) {
      setExitConfirmOpen(true);
    } else {
      performExitSession();
    }
  }

  function submitGrade(quality: 1 | 2 | 3 | 4) {
    if (!currentEntry) return;
    const nextId =
      queueIds.length > 1
        ? queueIds[(currentIdx + 1) % queueIds.length]
        : currentEntry.id;

    setSessionInteractions((c) => c + 1);
    if (isDailySession) {
      onGradeDailyCard(currentEntry.id, quality);
    } else {
      onGradeCard(currentEntry.id, quality, activeProfile?.id ?? null);
    }
    setFlipped(false);
    setDragX(0);

    if (focusEntry && focusEntry.id === currentEntry.id) {
      onBackFromSession();
      return;
    }

    if (activeProfile) {
      const reviewed = activeProfile.reviewedIds.includes(currentEntry.id)
        ? activeProfile.reviewedIds
        : [...activeProfile.reviewedIds, currentEntry.id];
      onSaveProfile({
        ...activeProfile,
        currentCardId: nextId,
        reviewedIds: reviewed,
        updatedAt: Date.now(),
      });
    } else {
      onUpdateSession({ currentCardId: nextId });
    }
  }

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!inStudySession || document.querySelector('dialog[open]') || !currentEntry) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        setSessionInteractions((c) => c + 1);
        setFlipped((f) => {
          const next = !f;
          if (next && autoPlayAudio && frontAudio) playClip(frontAudio);
          return next;
        });
      } else if (e.key.toLowerCase() === 'a') {
        e.preventDefault();
        if (frontAudio) playClip(frontAudio);
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        onToggleFurigana();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepCard(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepCard(1);
      } else if (flipped && ['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault();
        submitGrade(Number(e.key) as 1 | 2 | 3 | 4);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement;
    if (target.closest('button, [popover], .vocab-word, .vocab-popover')) return;
    pointerStartRef.current = { x: e.clientX, y: e.clientY, active: true };
    didSwipeRef.current = false;
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const start = pointerStartRef.current;
    if (!start || !start.active) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      didSwipeRef.current = true;
      setDragX(Math.max(-150, Math.min(150, dx)));
    }
  }

  function onPointerUp() {
    const start = pointerStartRef.current;
    pointerStartRef.current = null;
    if (!start) return;
    if (dragX <= -92) {
      submitGrade(1);
    } else if (dragX >= 92) {
      submitGrade(3);
    } else {
      setDragX(0);
    }
  }

  function handleCardTap(e: React.MouseEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement;
    if (target.closest('button, [popover], .vocab-word, .vocab-popover') || didSwipeRef.current) {
      didSwipeRef.current = false;
      return;
    }
    setSessionInteractions((c) => c + 1);
    setFlipped((f) => {
      const next = !f;
      if (next && autoPlayAudio && frontAudio) playClip(frontAudio);
      return next;
    });
  }

  // Compute profile stats helper
  function getProfileStats(prof: FlashcardProfile) {
    let learned = 0;
    let learn = 0;
    let hard = 0;
    for (const id of prof.selectedIds) {
      const m = getEffectiveMark(progress, id);
      if (m === 'learned') learned++;
      else if (m === 'learn') learn++;
      else if (m === 'hard') hard++;
    }
    const total = Math.max(1, prof.selectedIds.length);
    const doneOrReviewed = Math.max(learned, prof.reviewedIds.length);
    const pct = Math.round((doneOrReviewed / total) * 100);
    return {
      total: prof.selectedIds.length,
      learned,
      learn,
      hard,
      unmarked: prof.selectedIds.length - learned - learn - hard,
      doneOrReviewed,
      pct,
    };
  }

  function toggleDailyFocusMark(mark: ActiveBunpouMark) {
    const exists = dailyState.focusMarks.includes(mark);
    if (exists && dailyState.focusMarks.length === 1) return; // keep at least 1 mark selected
    const next = exists
      ? dailyState.focusMarks.filter((m) => m !== mark)
      : [...dailyState.focusMarks, mark];
    onUpdateDailyConfig({ focusMarks: next });
  }

  const dailyReviewedCount = dailyState.reviewedIdsToday.length;
  const dailyXpToday = dailyState.xpAwardedToday;
  const dailyHitFirst = dailyReviewedCount >= DAILY_FIRST_MILESTONE;
  const dailyHitSecond = dailyReviewedCount >= DAILY_SECOND_MILESTONE;

  const dailyFocusLabel =
    dailyState.focusMode === 'free'
      ? 'Bebas'
      : `Fokus: ${dailyState.focusMarks
          .map((m) => (m === 'hard' ? 'Hard' : m === 'learn' ? 'Learn' : 'Learned'))
          .join(' · ')}`;

  const dailySubtitle =
    encounteredIds.length === 0
      ? 'Otomatis mengumpulkan bunpou yang pernah kamu buka, tandai, atau latih'
      : dailyPoolIds.length === 0
        ? 'Belum ada bunpou ditemui yang cocok dengan filter mark aktif'
        : dailyHitSecond
          ? `Bonus ${DAILY_MAX_XP}/${DAILY_MAX_XP} XP harian tuntas · Kamu tetap bisa lanjut latihan bebas`
          : dailyHitFirst
            ? `Bonus +${DAILY_MILESTONE_XP} XP diperoleh · Ulas ${DAILY_SECOND_MILESTONE - dailyReviewedCount} pola lagi untuk +${DAILY_MILESTONE_XP} XP`
            : `Ulas ${DAILY_FIRST_MILESTONE - dailyReviewedCount} pola lagi untuk bonus +${DAILY_MILESTONE_XP} XP hari ini`;

  const renderDailySettingsDialog = () => (
    <dialog
      ref={dailySettingsRef}
      className="modal-dialog"
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby="daily-fc-settings-title"
      onClose={() => {
        if (dailySettingsRef.current) dailySettingsRef.current.returnValue = '';
      }}
    >
      <div className="modal-header">
        <h2 id="daily-fc-settings-title" className="modal-title">
          Pengaturan Daily Flashcard
        </h2>
        <form method="dialog">
          <button
            type="submit"
            className="btn btn-icon"
            aria-label="Tutup pengaturan Daily Flashcard"
          >
            <X size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </form>
      </div>

      <div className="modal-body">
        <div className="setting-row">
          <div>
            <div className="setting-label">Mode pemilihan kartu</div>
            <div className="setting-desc">
              Ambil semua pola yang pernah ditemui atau fokus pada mark tertentu
            </div>
          </div>
          <div className="segmented" role="group" aria-label="Pilih mode Daily Flashcard">
            <button
              type="button"
              className="segmented-btn"
              aria-pressed={dailyState.focusMode === 'free'}
              onClick={() => onUpdateDailyConfig({ focusMode: 'free' })}
            >
              Bebas
            </button>
            <button
              type="button"
              className="segmented-btn"
              aria-pressed={dailyState.focusMode === 'mark'}
              onClick={() => onUpdateDailyConfig({ focusMode: 'mark' })}
            >
              Fokus Mark
            </button>
          </div>
        </div>

        {dailyState.focusMode === 'mark' && (
          <div className="daily-mark-picker">
            <div className="setting-desc">
              Pilih status mark yang dimasukkan ke sesi Daily:
            </div>
            <div className="daily-mark-chips" role="group" aria-label="Pilih fokus mark">
              {(
                [
                  ['hard', 'Hard'],
                  ['learn', 'Learn'],
                  ['learned', 'Learned'],
                ] as const
              ).map(([markVal, label]) => {
                const active = dailyState.focusMarks.includes(markVal);
                return (
                  <button
                    key={markVal}
                    type="button"
                    className="chip-btn"
                    aria-pressed={active}
                    onClick={() => toggleDailyFocusMark(markVal)}
                  >
                    <MarkIcon mark={markVal} size={14} />
                    <span>{label}</span>
                    <span className="mono tabular">({dailyMarkCounts[markVal]})</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="setting-row">
          <div>
            <div className="setting-label">Sisi depan kartu</div>
            <div className="setting-desc">
              Kalimat anime atau pola bunpou terlebih dulu
            </div>
          </div>
          <div className="segmented" role="group" aria-label="Pilih sisi depan Daily">
            <button
              type="button"
              className="segmented-btn"
              aria-pressed={dailyState.frontMode === 'sentence'}
              onClick={() => onUpdateDailyConfig({ frontMode: 'sentence' })}
            >
              Kalimat anime
            </button>
            <button
              type="button"
              className="segmented-btn"
              aria-pressed={dailyState.frontMode === 'grammar'}
              onClick={() => onUpdateDailyConfig({ frontMode: 'grammar' })}
            >
              Pola bunpou
            </button>
          </div>
        </div>

        <label className="setting-row" style={{ cursor: 'pointer' }}>
          <div>
            <div className="setting-label">Tampilkan gambar anime</div>
            <div className="setting-desc">Cuplikan adegan anime pada sisi depan</div>
          </div>
          <input
            type="checkbox"
            checked={dailyState.showPicture}
            onChange={(e) => onUpdateDailyConfig({ showPicture: e.target.checked })}
          />
        </label>

        <label className="setting-row" style={{ cursor: 'pointer' }}>
          <div>
            <div className="setting-label">Acak urutan kartu</div>
            <div className="setting-desc">
              Kartu yang belum diulas hari ini tetap diprioritaskan di depan
            </div>
          </div>
          <input
            type="checkbox"
            checked={dailyState.shuffle}
            onChange={(e) => onUpdateDailyConfig({ shuffle: e.target.checked })}
          />
        </label>

        <div className="daily-settings-note">
          <Zap size={15} strokeWidth={2} aria-hidden="true" />
          <span>
            Bonus +{DAILY_MILESTONE_XP} XP di pola ke-{DAILY_FIRST_MILESTONE} dan +{DAILY_MILESTONE_XP} XP di pola ke-{DAILY_SECOND_MILESTONE} setiap hari (maks. {DAILY_MAX_XP} XP/hari). Setelah itu kamu tetap bisa mengulas bebas.
          </span>
        </div>
      </div>
    </dialog>
  );

  // =========================================================
  // MODE A: FLASHCARD PROFILE HUB
  // =========================================================
  if (!inStudySession) {
    return (
      <div className="flashcard-hub-scroll">
        <div className="page-container">
          <div className="page-header">
            <div>
              <h1 className="page-title">Profil Flashcard</h1>
              <p className="page-subtitle">
                Latih Daily Flashcard bawaan atau buat profil dek khusus sesuai targetmu
              </p>
            </div>

            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setEditingProfile(null);
                setProfileDialogOpen(true);
              }}
            >
              <Plus size={17} strokeWidth={2.2} aria-hidden="true" />
              <span>Buat profil</span>
            </button>
          </div>

          {/* Built-in Daily Flashcard Profile */}
          <section className="card daily-fc-card" aria-label="Profil bawaan Daily Flashcard">
            <div className="daily-fc-top">
              <div className="daily-fc-identity">
                <div className="daily-fc-mascot">
                  <KuroLogo
                    size={46}
                    mood={
                      dailyHitFirst
                        ? 'happy'
                        : dailyReviewedCount > 0
                          ? 'idle'
                          : 'curious'
                    }
                  />
                </div>
                <div className="daily-fc-copy">
                  <div className="daily-fc-badges">
                    <span className="daily-builtin-pill">
                      <Sparkles size={12} strokeWidth={2} aria-hidden="true" />
                      <span>Bawaan</span>
                    </span>
                    <span className="daily-mode-pill">{dailyFocusLabel}</span>
                    <span className="daily-xp-pill mono tabular">
                      <Zap size={12} strokeWidth={2} aria-hidden="true" />
                      <span>
                        {dailyXpToday}/{DAILY_MAX_XP} XP
                      </span>
                    </span>
                  </div>
                  <h2 className="daily-fc-title">Daily Flashcard</h2>
                  <p className="daily-fc-subtitle">{dailySubtitle}</p>
                </div>
              </div>

              <button
                type="button"
                className="btn btn-sm"
                aria-label="Atur Daily Flashcard"
                onClick={() => dailySettingsRef.current?.showModal()}
              >
                <SlidersHorizontal size={14} strokeWidth={1.75} aria-hidden="true" />
                <span>Atur</span>
              </button>
            </div>

            <div className="daily-fc-progress-block">
              <div className="hud-row">
                <span className="daily-fc-progress-label">
                  {dailyHitSecond
                    ? `${dailyReviewedCount} pola diulas hari ini`
                    : `${dailyReviewedCount}/${DAILY_SECOND_MILESTONE} pola hari ini`}
                </span>
                <span className="mono tabular daily-fc-pool-meta">
                  {dailyPoolIds.length} siap · {encounteredIds.length} ditemui
                </span>
              </div>
              <progress
                className="duo-progress daily-fc-progress"
                value={Math.min(DAILY_SECOND_MILESTONE, dailyReviewedCount)}
                max={DAILY_SECOND_MILESTONE}
                aria-label="Progres target XP Daily Flashcard"
              />
              <div className="daily-milestone-strip">
                <span className={`daily-milestone-chip${dailyHitFirst ? ' is-reached' : ''}`}>
                  {dailyHitFirst ? (
                    <Check size={13} strokeWidth={2.2} aria-hidden="true" />
                  ) : (
                    <Flame size={13} strokeWidth={1.75} aria-hidden="true" />
                  )}
                  <span>
                    {DAILY_FIRST_MILESTONE} pola · +{DAILY_MILESTONE_XP} XP
                  </span>
                </span>
                <span className={`daily-milestone-chip${dailyHitSecond ? ' is-reached' : ''}`}>
                  {dailyHitSecond ? (
                    <Check size={13} strokeWidth={2.2} aria-hidden="true" />
                  ) : (
                    <Zap size={13} strokeWidth={1.75} aria-hidden="true" />
                  )}
                  <span>
                    {DAILY_SECOND_MILESTONE} pola · +{DAILY_MILESTONE_XP} XP
                  </span>
                </span>
                <span className={`daily-milestone-chip${dailyHitSecond ? ' is-free' : ''}`}>
                  <span>{dailyHitSecond ? 'Mode lanjut bebas aktif' : 'Lanjut bebas setelah 10'}</span>
                </span>
              </div>
            </div>

            <div className="daily-fc-footer">
              {encounteredIds.length === 0 ? (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    const starter = indexItems
                      .filter((i) => i.level === 'N5')
                      .slice(0, 5)
                      .map((i) => i.id);
                    onSeedDailyStarter(starter);
                    setQuickScope(null);
                    onSelectProfileStudy(DAILY_FLASHCARD_PROFILE_ID);
                  }}
                >
                  <Play size={15} strokeWidth={2} aria-hidden="true" />
                  <span>Muat 5 pola N5 awal &amp; mulai</span>
                </button>
              ) : dailyPoolIds.length === 0 ? (
                <>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onUpdateDailyConfig({ focusMode: 'free' })}
                  >
                    <span>Pindah ke mode Bebas ({encounteredIds.length})</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => dailySettingsRef.current?.showModal()}
                  >
                    <span>Pilih mark lain</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    setQuickScope(null);
                    onSelectProfileStudy(DAILY_FLASHCARD_PROFILE_ID);
                  }}
                >
                  <Play size={15} strokeWidth={2} aria-hidden="true" />
                  <span>
                    {dailyHitSecond
                      ? 'Lanjut latihan bebas'
                      : dailyReviewedCount > 0
                        ? 'Lanjutkan Daily'
                        : 'Mulai Daily Flashcard'}
                  </span>
                </button>
              )}
            </div>
          </section>

          <section className="card flashcard-quick-bar" aria-label="Mulai latihan cepat">
            <div className="flashcard-quick-meta">
              <div className="setting-label">Latihan cepat</div>
              <div className="setting-desc">Tanpa perlu buat profil dek</div>
            </div>
            <div className="flashcard-quick-actions">
              <button
                type="button"
                className="btn btn-sm btn-blue"
                disabled={quickCounts.dueIds.length === 0}
                onClick={() => {
                  onUpdateSession({ currentCardId: quickCounts.dueIds[0] ?? null });
                  setQuickScope('due');
                }}
              >
                <Layers size={14} strokeWidth={1.75} aria-hidden="true" />
                <span>Siap diulas ({quickCounts.dueIds.length})</span>
              </button>
              <button
                type="button"
                className="btn btn-sm"
                disabled={quickCounts.hardIds.length === 0}
                onClick={() => {
                  onUpdateSession({ currentCardId: quickCounts.hardIds[0] ?? null });
                  setQuickScope('hard');
                }}
              >
                <MarkBadge mark="hard" size="sm" />
                <span>Pola Hard ({quickCounts.hardIds.length})</span>
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  onUpdateSession({ currentCardId: quickCounts.allIds[0] ?? null });
                  setQuickScope('all');
                }}
              >
                <span>Semua pola ({quickCounts.allIds.length})</span>
              </button>
            </div>
          </section>

          {progress.flashcardProfiles.length === 0 ? (
            <div className="card flashcard-empty-hero">
              <KuroLogo size={76} mood="curious" />
              <h2 className="section-heading" style={{ fontSize: 18 }}>
                Belum ada profil flashcard
              </h2>
              <p className="section-caption" style={{ maxWidth: 420 }}>
                Buat profil pertama dengan memilih level JLPT, menyesuaikan daftar centang bunpou, dan pantau bar progres hafalanmu di sini.
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setEditingProfile(null);
                  setProfileDialogOpen(true);
                }}
              >
                <Plus size={16} strokeWidth={2.2} aria-hidden="true" />
                <span>Buat profil pertama</span>
              </button>
            </div>
          ) : (
            <div className="profile-cards-grid">
              {progress.flashcardProfiles.map((prof) => {
                const stats = getProfileStats(prof);
                return (
                  <article key={prof.id} className="card profile-card">
                    <div className="profile-card-head">
                      <div style={{ minWidth: 0 }}>
                        <div className="profile-card-levels">
                          {prof.levels.map((lvl) => (
                            <span key={lvl} className="sense-tag mono">
                              {lvl}
                            </span>
                          ))}
                          <span className="mono tabular" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            {stats.total} kartu
                          </span>
                        </div>
                        <h2 className="section-heading" style={{ fontSize: 17, marginTop: 6 }}>
                          {prof.name}
                        </h2>
                        {prof.description && (
                          <p className="section-caption" style={{ marginTop: 2 }}>
                            {prof.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div className="hud-row">
                        <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                          Progres dek
                        </span>
                        <span className="mono tabular" style={{ fontSize: 12, fontWeight: 500 }}>
                          {stats.doneOrReviewed}/{stats.total} · {stats.pct}%
                        </span>
                      </div>
                      <progress
                        className="duo-progress"
                        value={stats.doneOrReviewed}
                        max={Math.max(1, stats.total)}
                        aria-label={`Progres ${prof.name}`}
                      />
                    </div>

                    <div className="profile-mark-strip">
                      <span className="profile-mark-pill">
                        <MarkBadge mark="learned" size="sm" />
                        <span className="mono tabular">{stats.learned} Learned</span>
                      </span>
                      <span className="profile-mark-pill">
                        <MarkBadge mark="learn" size="sm" />
                        <span className="mono tabular">{stats.learn} Learn</span>
                      </span>
                      <span className="profile-mark-pill">
                        <MarkBadge mark="hard" size="sm" />
                        <span className="mono tabular">{stats.hard} Hard</span>
                      </span>
                    </div>

                    <div className="profile-card-actions">
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        style={{ flex: 1 }}
                        onClick={() => {
                          setQuickScope(null);
                          onSelectProfileStudy(prof.id);
                        }}
                      >
                        <Play size={15} strokeWidth={2} aria-hidden="true" />
                        <span>{stats.doneOrReviewed > 0 ? 'Lanjutkan' : 'Mulai'}</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => {
                          setEditingProfile(prof);
                          setProfileDialogOpen(true);
                        }}
                      >
                        <span>Atur</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        <FlashcardProfileDialog
          open={profileDialogOpen}
          editingProfile={editingProfile}
          indexItems={indexItems}
          progress={progress}
          onClose={() => setProfileDialogOpen(false)}
          onSaveProfile={onSaveProfile}
          onDeleteProfile={onDeleteProfile}
          onResetProfileProgress={onResetProfileProgress}
        />

        {renderDailySettingsDialog()}
      </div>
    );
  }

  // =========================================================
  // MODE B: ACTIVE STUDY SESSION
  // =========================================================
  const deckTitle = focusEntry
    ? focusEntry.grammar
    : scopedLesson
      ? scopedLesson.title
      : isDailySession
        ? 'Daily Flashcard'
        : activeProfile
          ? activeProfile.name
          : quickScope === 'due'
            ? 'Siap diulas'
            : quickScope === 'hard'
              ? 'Pola Hard'
              : 'Semua pola';

  const profileStats = activeProfile ? getProfileStats(activeProfile) : null;
  const barValue = isDailySession
    ? Math.min(DAILY_SECOND_MILESTONE, dailyReviewedCount)
    : profileStats
      ? profileStats.doneOrReviewed
      : Math.max(1, currentIdx + 1);
  const barMax = isDailySession
    ? DAILY_SECOND_MILESTONE
    : profileStats
      ? Math.max(1, profileStats.total)
      : Math.max(1, queueIds.length);

  const hasCurrentNote = currentEntry
    ? Boolean(progress.notes[currentEntry.id]?.trim())
    : false;
  const currentMark: BunpouMark = currentEntry
    ? getEffectiveMark(progress, currentEntry.id)
    : 'unmarked';

  return (
    <div className="flashcard-page">
      <div className="flashcard-shell">
        <div className="flashcard-compact-bar">
          <button
            type="button"
            className="btn btn-sm"
            aria-label="Kembali"
            onClick={requestExitSession}
          >
            <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
            <span>{activeProfile || isDailySession || quickScope ? 'Profil' : 'Kembali'}</span>
          </button>

          <div className="flashcard-bar-progress-wrap">
            <div className="hud-row">
              <span className="flashcard-deck-name jp">{deckTitle}</span>
              <span className="mono tabular" style={{ fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                {isDailySession
                  ? dailyHitSecond
                    ? `${dailyReviewedCount} diulas · Bebas`
                    : `${dailyReviewedCount}/${dailyHitFirst ? DAILY_SECOND_MILESTONE : DAILY_FIRST_MILESTONE} · +${DAILY_MILESTONE_XP} XP`
                  : queueIds.length > 0
                    ? `${currentIdx + 1}/${queueIds.length}`
                    : '0'}
              </span>
            </div>
            <progress
              className="duo-progress"
              style={{ blockSize: 10 }}
              value={barValue}
              max={barMax}
              aria-label="Progres profil flashcard"
            />
          </div>

          <button
            type="button"
            className={`btn btn-sm${showFurigana ? ' is-active' : ''}`}
            aria-pressed={showFurigana}
            aria-label={showFurigana ? 'Sembunyikan furigana' : 'Tampilkan furigana'}
            title="Tampilkan atau sembunyikan furigana (F)"
            onClick={onToggleFurigana}
          >
            <Type size={14} strokeWidth={1.75} aria-hidden="true" />
            <span className="fc-furi-label">Furigana</span>
          </button>

          <button
            type="button"
            className="btn btn-icon"
            aria-label={
              isDailySession
                ? 'Pengaturan Daily Flashcard'
                : activeProfile
                  ? 'Pengaturan profil ini'
                  : 'Tampilan kartu'
            }
            onClick={() => {
              if (isDailySession) {
                dailySettingsRef.current?.showModal();
              } else if (activeProfile) {
                setEditingProfile(activeProfile);
                setProfileDialogOpen(true);
              } else {
                quickOptionsRef.current?.showModal();
              }
            }}
          >
            <SlidersHorizontal size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {loading && !currentEntry ? (
          <div className="card empty-state" style={{ flex: 1, justifyContent: 'center' }}>
            <p>Menyiapkan kartu flashcard...</p>
          </div>
        ) : !currentEntry ? (
          <div className="card empty-state" style={{ flex: 1, justifyContent: 'center' }}>
            <p>Tidak ada kartu pada profil ini.</p>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onBackFromSession}
            >
              Kembali ke profil
            </button>
          </div>
        ) : (
          <>
            <div className="flashcard-scene">
              <div
                className="flashcard-swipe-wrap"
                style={{
                  transform:
                    dragX !== 0
                      ? `translateX(${dragX}px) rotate(${dragX / 28}deg)`
                      : undefined,
                }}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                onClick={handleCardTap}
              >
                {dragX <= -45 && (
                  <div className="swipe-indicator is-left">Ulang</div>
                )}
                {dragX >= 45 && (
                  <div className="swipe-indicator is-right">Baik</div>
                )}

                <div className={`flashcard-inner${flipped ? ' is-flipped' : ''}`}>
                  {/* FRONT FACE */}
                  <div className="flashcard-face flashcard-front">
                    <div className="stage-header">
                      <div className="detail-meta-row">
                        <span className="mono">{currentEntry.level}</span>
                        <span>·</span>
                        <span>
                          {currentEntry.lokasi && currentEntry.lokasi !== '日本語の森'
                            ? currentEntry.lokasi
                            : `#${currentEntry.order}`}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <MarkControl
                          entryId={currentEntry.id}
                          mark={currentMark}
                          onSelectMark={onSelectMark}
                          compact
                        />
                        <button
                          type="button"
                          className="btn btn-sm"
                          aria-label={`Buka materi lengkap ${currentEntry.grammar}`}
                          onClick={() =>
                            onOpenEntry(currentEntry.id, currentEntry.level)
                          }
                        >
                          <span>Bunpou</span>
                          <ArrowUpRight size={14} strokeWidth={1.75} aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="flashcard-center">
                      {effectiveShowPicture && currentScene?.picture && (
                        <div className="flashcard-frame">
                          <img
                            src={mediaUrl(currentScene.picture)}
                            alt={currentScene.sourceAnime || 'Adegan anime'}
                            draggable={false}
                          />
                        </div>
                      )}

                      <div className="flashcard-prompt-stack">
                        {effectiveFrontMode === 'sentence' && (currentScene || fallbackExample) ? (
                          <p className="jp-sentence" style={{ fontSize: 22 }}>
                            <JapaneseSentence
                              tokens={(currentScene ?? fallbackExample)!.tokens}
                              showFurigana={showFurigana}
                              showHighlight
                            />
                          </p>
                        ) : (
                          <div className="detail-title" style={{ fontSize: 34 }}>
                            <span className="bunpou-mark">{currentEntry.grammar}</span>
                          </div>
                        )}

                        {frontAudio && (
                          <button
                            type="button"
                            className="btn btn-blue btn-sm"
                            onClick={() => playClip(frontAudio)}
                          >
                            <Volume2 size={16} strokeWidth={1.75} aria-hidden="true" />
                            <span>Putar suara</span>
                            <span className="keycap" aria-hidden="true">
                              A
                            </span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flashcard-bottom-row">
                      <button
                        type="button"
                        className="btn btn-icon"
                        aria-label="Kartu sebelumnya"
                        disabled={queueIds.length <= 1}
                        onClick={() => stepCard(-1)}
                      >
                        <ChevronLeft size={18} strokeWidth={1.75} aria-hidden="true" />
                      </button>
                      <span style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center' }}>
                        Ketuk kartu untuk melihat arti
                      </span>
                      <button
                        type="button"
                        className="btn btn-icon"
                        aria-label="Kartu berikutnya"
                        disabled={queueIds.length <= 1}
                        onClick={() => stepCard(1)}
                      >
                        <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* BACK FACE */}
                  <div className="flashcard-face flashcard-back">
                    <div className="stage-header" style={{ flexWrap: 'wrap' }}>
                      <div style={{ minWidth: 0 }}>
                        <h2 className="detail-title" style={{ fontSize: 24 }}>
                          <span className="bunpou-mark">{currentEntry.grammar}</span>
                        </h2>
                        {currentEntry.senseTag && (
                          <span
                            className="sense-tag"
                            style={{ marginTop: 4, display: 'inline-block' }}
                          >
                            {currentEntry.senseTag}
                          </span>
                        )}
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
                        <MarkControl
                          entryId={currentEntry.id}
                          mark={currentMark}
                          onSelectMark={onSelectMark}
                        />
                        <button
                          type="button"
                          className={`btn btn-sm${hasCurrentNote ? ' is-note-filled' : ''}`}
                          onClick={() =>
                            onOpenNote({
                              id: currentEntry.id,
                              grammar: currentEntry.grammar,
                              level: currentEntry.level,
                            })
                          }
                        >
                          <StickyNote size={14} strokeWidth={1.75} aria-hidden="true" />
                          <span>Note</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-blue btn-sm"
                          onClick={() =>
                            onOpenEntry(currentEntry.id, currentEntry.level)
                          }
                        >
                          <Layers size={14} strokeWidth={1.75} aria-hidden="true" />
                          <span>Bunpou</span>
                          <ArrowUpRight size={14} strokeWidth={1.75} aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="flashcard-back-grid">
                      <div className="flashcard-back-col">
                        <div>
                          <div className="note-block-label">Makna</div>
                          <p className="meaning-lead" style={{ fontSize: 15 }}>
                            <RichText segments={currentEntry.meaning} />
                          </p>
                        </div>

                        {currentEntry.formulaLines.length > 0 && (
                          <div>
                            <div className="note-block-label">Pola sambung</div>
                            <div className="formula-lines" style={{ fontSize: 13 }}>
                              {currentEntry.formulaLines.map((line, i) => (
                                <div key={i}>
                                  <RichText segments={line} />
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {currentEntry.nuancePoints.length > 0 && (
                          <div>
                            <div className="note-block-label">Nuansa</div>
                            <ol className="nuance-list" style={{ fontSize: 13, lineHeight: '20px' }}>
                              {currentEntry.nuancePoints.slice(0, 2).map((pt, i) => (
                                <li key={i}>
                                  <RichText segments={pt} />
                                </li>
                              ))}
                            </ol>
                          </div>
                        )}
                      </div>

                      {(currentScene || currentEntry.examples.length > 0) && (
                        <div className="flashcard-back-col">
                          <div className="note-block-label">Contoh kalimat</div>
                          <div className="examples-list" style={{ gap: 8 }}>
                            {currentScene && (
                              <div className="example-row" style={{ padding: 10 }}>
                                {currentScene.audio && (
                                  <button
                                    type="button"
                                    className="btn btn-icon"
                                    aria-label="Putar audio adegan anime"
                                    onClick={() => playClip(currentScene.audio)}
                                  >
                                    <Volume2 size={15} strokeWidth={1.75} aria-hidden="true" />
                                  </button>
                                )}
                                <div className="example-body">
                                  <div className="example-jp" style={{ fontSize: 15 }}>
                                    <JapaneseSentence
                                      tokens={currentScene.tokens}
                                      showFurigana={showFurigana}
                                      showHighlight
                                    />
                                  </div>
                                  <div className="example-id">
                                    <RichText segments={currentScene.translation} />
                                  </div>
                                  {currentScene.sourceAnime && (
                                    <div className="stage-source-line">
                                      {currentScene.sourceAnime}
                                    </div>
                                  )}
                                </div>
                              </div>
                            )}

                            {currentEntry.examples.slice(0, 2).map((ex) => (
                              <div key={ex.id} className="example-row" style={{ padding: 10 }}>
                                {ex.audio && (
                                  <button
                                    type="button"
                                    className="btn btn-icon"
                                    aria-label={`Putar contoh ${ex.plainText}`}
                                    onClick={() => playClip(ex.audio)}
                                  >
                                    <Volume2 size={15} strokeWidth={1.75} aria-hidden="true" />
                                  </button>
                                )}
                                <div className="example-body">
                                  <div className="example-jp" style={{ fontSize: 15 }}>
                                    <JapaneseSentence
                                      tokens={ex.tokens}
                                      showFurigana={showFurigana}
                                      showHighlight
                                    />
                                  </div>
                                  <div className="example-id">
                                    <RichText segments={ex.translation} />
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flashcard-bottom-row">
                      {frontAudio ? (
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => playClip(frontAudio)}
                        >
                          <Volume2 size={15} strokeWidth={1.75} aria-hidden="true" />
                          <span>Ulangi audio</span>
                        </button>
                      ) : (
                        <span />
                      )}
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        Geser atau pilih nilai di bawah
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Tactile Bottom Grading Dock */}
            <div style={{ flexShrink: 0 }}>
              {!flipped ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ width: '100%', minBlockSize: 50 }}
                  onClick={() => {
                    setSessionInteractions((c) => c + 1);
                    setFlipped(true);
                    if (autoPlayAudio && frontAudio) playClip(frontAudio);
                  }}
                >
                  <RotateCw size={18} strokeWidth={2} aria-hidden="true" />
                  <span>Balik kartu</span>
                  <span className="keycap" aria-hidden="true">
                    Space
                  </span>
                </button>
              ) : (
                <div className="srs-grade-grid" role="group" aria-label="Nilai hafalan kartu">
                  {(
                    [
                      [1, 'Ulang', 'tone-again', '1'],
                      [2, 'Sulit', 'tone-hard', '2'],
                      [3, 'Baik', 'tone-good', '3'],
                      [4, 'Mudah', 'tone-easy', '4'],
                    ] as const
                  ).map(([q, label, tone, keyHint]) => (
                    <button
                      key={q}
                      type="button"
                      className={`srs-grade-btn ${tone}`}
                      onClick={() => submitGrade(q)}
                    >
                      <span className="srs-grade-label">{label}</span>
                      <span className="srs-grade-interval">
                        {previewGradeInterval(progress.cards[currentEntry.id], q)}
                        <span className="kbd-hint" aria-hidden="true">
                          {' · '}
                          <span className="keycap">{keyHint}</span>
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Quick Display Options Dialog for scoped-lesson / single-entry sessions */}
      <dialog
        ref={quickOptionsRef}
        className="modal-dialog"
        {...({ closedby: 'any' } as Record<string, string>)}
        aria-labelledby="quick-fc-title"
        onClose={() => {
          if (quickOptionsRef.current) quickOptionsRef.current.returnValue = '';
        }}
      >
        <div className="modal-header">
          <h2 id="quick-fc-title" className="modal-title">
            Tampilan kartu
          </h2>
          <form method="dialog">
            <button type="submit" className="btn btn-icon" aria-label="Tutup tampilan kartu">
              <X size={16} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </form>
        </div>
        <div className="modal-body">
          <div className="setting-row">
            <div>
              <div className="setting-label">Sisi depan kartu</div>
              <div className="setting-desc">
                Tampilkan kalimat anime atau judul bunpou dulu
              </div>
            </div>
            <div className="segmented" role="group" aria-label="Pilih sisi depan kartu">
              <button
                type="button"
                className="segmented-btn"
                aria-pressed={globalFrontMode === 'sentence'}
                onClick={() => onUpdateSession({ frontMode: 'sentence' })}
              >
                Kalimat anime
              </button>
              <button
                type="button"
                className="segmented-btn"
                aria-pressed={globalFrontMode === 'grammar'}
                onClick={() => onUpdateSession({ frontMode: 'grammar' })}
              >
                Pola bunpou
              </button>
            </div>
          </div>

          <label className="setting-row" style={{ cursor: 'pointer' }}>
            <div>
              <div className="setting-label">Tampilkan furigana</div>
              <div className="setting-desc">Cara baca hiragana di atas kanji</div>
            </div>
            <input
              type="checkbox"
              checked={showFurigana}
              onChange={onToggleFurigana}
            />
          </label>

          <label className="setting-row" style={{ cursor: 'pointer' }}>
            <div>
              <div className="setting-label">Gambar adegan anime</div>
              <div className="setting-desc">Cuplikan adegan anime pada sisi depan</div>
            </div>
            <input
              type="checkbox"
              checked={globalShowPicture}
              onChange={(e) => onUpdateSession({ showPicture: e.target.checked })}
            />
          </label>
        </div>
      </dialog>

      <FlashcardProfileDialog
        open={profileDialogOpen}
        editingProfile={editingProfile}
        indexItems={indexItems}
        progress={progress}
        onClose={() => setProfileDialogOpen(false)}
        onSaveProfile={onSaveProfile}
        onDeleteProfile={onDeleteProfile}
        onResetProfileProgress={onResetProfileProgress}
      />

      {renderDailySettingsDialog()}

      <ConfirmDialog
        open={exitConfirmOpen}
        title="Keluar dari sesi flashcard?"
        description="Posisi kartu dan penilaianmu sudah tersimpan otomatis. Kamu bisa melanjutkan sesi ini kapan saja."
        confirmLabel="Keluar sesi"
        cancelLabel="Tetap latihan"
        tone="primary"
        onCancel={() => setExitConfirmOpen(false)}
        onConfirm={performExitSession}
      />
    </div>
  );
}
