import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { CatalogView } from './components/CatalogView';
import { FlashcardView } from './components/FlashcardView';
import { LearnPathView } from './components/LearnPathView';
import { LessonSession } from './components/LessonSession';
import { MindMapView } from './components/MindMapView';
import { N3MapView } from './components/N3MapView';
import { NoteDialog, type NoteTarget } from './components/NoteDialog';
import { OpeningSplash } from './components/OpeningSplash';
import { OverviewView } from './components/OverviewView';
import { PriorityMapView } from './components/PriorityMapView';
import { SettingsDialog } from './components/SettingsDialog';
import { Sidebar, type AppView } from './components/Sidebar';
import { ToastHost } from './components/ToastHost';
import { VerbConjugationView } from './components/VerbConjugationView';
import { VocabPopoverProvider } from './components/VocabPopoverProvider';
import { buildPathUnits } from './lib/curriculum';
import { loadIndex, loadLevelEntries, loadMindMap } from './lib/data';
import { syncDailyReminder } from './lib/notifications';
import {
  applyColorSchemeMeta,
  bumpStudyActivity,
  DAILY_FLASHCARD_PROFILE_ID,
  defaultProgress,
  exportProgressJson,
  gradeCard,
  isColorSchemeKey,
  isProgressKey,
  levelFromId,
  loadProgress,
  loadSettings,
  markForQuality,
  parseImportedProgress,
  readStoredThemePreference,
  recordDailyFlashcardReview,
  recordEncounteredIds,
  saveProgress,
  saveSettings,
  setCardMarkInStore,
  setEntryNoteInStore,
  updateDailyFlashcardConfig,
} from './lib/storage';
import type {
  BunpouMark,
  DailyFlashcardState,
  FlashcardProfile,
  FlashcardSessionState,
  GrammarEntry,
  IndexFile,
  LevelId,
  N3MapTabId,
  PathLessonNode,
  UserProgressStore,
  UserSettings,
} from './types/bunpou';

interface NavSnapshot {
  view: AppView;
  level: LevelId;
  catalogLevelFilter: LevelId | 'ALL';
  selectedId: string | null;
  catalogShowDetail: boolean;
  activeProfileId: string | null;
  scopedLessonId: string | null;
  mindMapFocusId: string | null;
}

export function App() {
  const [indexData, setIndexData] = useState<IndexFile | null>(null);
  const [mindMapNodeIds, setMindMapNodeIds] = useState<Set<string>>(() => new Set());
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showSplash, setShowSplash] = useState(true);

  const [progress, setProgress] = useState<UserProgressStore>(() => loadProgress());
  const [settings, setSettings] = useState<UserSettings>(() => {
    const s = loadSettings();
    applyColorSchemeMeta(s.theme);
    return s;
  });

  // View & route state (restored automatically from saved session)
  const [activeView, setActiveView] = useState<AppView>(
    () => progress.lastSession.activeView,
  );
  const [activeLevel, setActiveLevel] = useState<LevelId>(() =>
    progress.lastLevel !== 'ALL' ? progress.lastLevel : 'N5',
  );
  const [catalogLevelFilter, setCatalogLevelFilter] = useState<LevelId | 'ALL'>(
    () => progress.lastSession.catalogLevelFilter,
  );
  const [selectedId, setSelectedId] = useState<string | null>(
    () => progress.lastViewedId,
  );
  const [catalogShowDetail, setCatalogShowDetail] = useState<boolean>(false);
  const [mindMapFocusId, setMindMapFocusId] = useState<string | null>(
    () => progress.lastSession.mindMapFocusId ?? 'n5-082',
  );

  const [selectedEntry, setSelectedEntry] = useState<GrammarEntry | null>(null);
  const [loadingEntry, setLoadingEntry] = useState(false);

  const [activeLessonNode, setActiveLessonNode] = useState<PathLessonNode | null>(null);
  const [flashcardLesson, setFlashcardLesson] = useState<PathLessonNode | null>(null);
  const [flashcardFocusEntry, setFlashcardFocusEntry] = useState<GrammarEntry | null>(null);

  const [noteTarget, setNoteTarget] = useState<NoteTarget | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string | null; nonce: number }>({
    message: null,
    nonce: 0,
  });

  // Unified internal Back navigation history stack
  const navStackRef = useRef<NavSnapshot[]>([]);
  const [navDepth, setNavDepth] = useState(0);
  const lastBackPressRef = useRef(0);
  const handleBackRef = useRef<() => void>(() => {});

  const showToast = useCallback((message: string) => {
    setToast((prev) => ({ message, nonce: prev.nonce + 1 }));
  }, []);

  const dismissToast = useCallback(() => {
    setToast((prev) => (prev.message ? { ...prev, message: null } : prev));
  }, []);

  const lessonNodeMap = useMemo(() => {
    const map = new Map<string, PathLessonNode>();
    if (!indexData) return map;
    for (const lvl of ['N5', 'N4', 'N3', 'N2', 'N1'] as LevelId[]) {
      for (const u of buildPathUnits(lvl, indexData.items)) {
        for (const l of u.lessons) {
          map.set(l.id, l);
        }
      }
    }
    return map;
  }, [indexData]);

  useEffect(() => {
    loadIndex()
      .then((data) => {
        setIndexData(data);
        setSelectedId((prev) => prev ?? progress.lastViewedId ?? data.items[0]?.id ?? null);

        const savedLessonId = progress.lastSession.flashcard.scopedLessonId;
        if (savedLessonId) {
          const lvl = levelFromId(savedLessonId);
          if (lvl) {
            const units = buildPathUnits(lvl, data.items);
            for (const u of units) {
              const found = u.lessons.find((l) => l.id === savedLessonId);
              if (found) {
                setFlashcardLesson(found);
                break;
              }
            }
          }
        }
      })
      .catch((err: unknown) => {
        setLoadError(
          err instanceof Error ? err.message : 'Gagal memuat data bunpou.',
        );
      });

    loadMindMap()
      .then((mm) => {
        setMindMapNodeIds(new Set(Object.keys(mm.nodeToClusters)));
      })
      .catch(() => {});

    // Keep native daily reminder schedule synced on startup (never prompts without user toggle)
    if (settings.dailyReminderEnabled) {
      void syncDailyReminder(settings, false);
    }
  }, []);

  // Keep color-scheme and progress synced across tabs
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (isColorSchemeKey(e.key) || e.key === null) {
        const theme = readStoredThemePreference();
        applyColorSchemeMeta(theme);
        setSettings((prev) => ({ ...prev, theme }));
      }
      if (isProgressKey(e.key) || e.key === null) {
        setProgress(loadProgress());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Fetch full entry whenever selectedId changes
  useEffect(() => {
    if (!selectedId) {
      setSelectedEntry(null);
      return;
    }
    const lvl = levelFromId(selectedId);
    if (!lvl) return;

    let active = true;
    setLoadingEntry(true);
    loadLevelEntries(lvl)
      .then((list) => {
        if (!active) return;
        const found = list.find((e) => e.id === selectedId) ?? null;
        setSelectedEntry(found);
      })
      .finally(() => {
        if (active) setLoadingEntry(false);
      });

    return () => {
      active = false;
    };
  }, [selectedId]);

  const dueCount = useMemo(() => {
    const now = Date.now();
    let count = 0;
    for (const card of Object.values(progress.cards)) {
      if (card.dueAt <= now) count++;
    }
    return count;
  }, [progress.cards]);

  const updateProgress = useCallback(
    (updater: (prev: UserProgressStore) => UserProgressStore) => {
      setProgress((prev) => {
        const next = updater(prev);
        saveProgress(next);
        return next;
      });
    },
    [],
  );

  const pushNavSnapshot = useCallback(
    (override?: Partial<NavSnapshot>) => {
      const snap: NavSnapshot = {
        view: activeView,
        level: activeLevel,
        catalogLevelFilter,
        selectedId,
        catalogShowDetail,
        activeProfileId: progress.lastSession.flashcard.activeProfileId,
        scopedLessonId: flashcardLesson?.id ?? null,
        mindMapFocusId,
        ...override,
      };
      const stack = navStackRef.current;
      const top = stack[stack.length - 1];
      const sameAsTop =
        top &&
        top.view === snap.view &&
        top.level === snap.level &&
        top.catalogLevelFilter === snap.catalogLevelFilter &&
        top.selectedId === snap.selectedId &&
        top.catalogShowDetail === snap.catalogShowDetail &&
        top.activeProfileId === snap.activeProfileId &&
        top.scopedLessonId === snap.scopedLessonId &&
        top.mindMapFocusId === snap.mindMapFocusId;

      if (!sameAsTop) {
        stack.push(snap);
        if (stack.length > 30) stack.shift();
        setNavDepth(stack.length);
        if (!Capacitor.isNativePlatform()) {
          try {
            window.history.pushState({ easybunpouDepth: stack.length }, '');
          } catch {
            // Ignore history restrictions
          }
        }
      }
    },
    [
      activeView,
      activeLevel,
      catalogLevelFilter,
      selectedId,
      catalogShowDetail,
      progress.lastSession.flashcard.activeProfileId,
      flashcardLesson,
      mindMapFocusId,
    ],
  );

  const applySnapshot = useCallback(
    (snap: NavSnapshot) => {
      setActiveView(snap.view);
      setActiveLevel(snap.level);
      setCatalogLevelFilter(snap.catalogLevelFilter);
      setSelectedId(snap.selectedId);
      setCatalogShowDetail(snap.catalogShowDetail);
      setMindMapFocusId(snap.mindMapFocusId);
      setFlashcardFocusEntry(null);
      setFlashcardLesson(snap.scopedLessonId ? lessonNodeMap.get(snap.scopedLessonId) ?? null : null);

      updateProgress((prev) => ({
        ...prev,
        lastLevel: snap.level,
        lastViewedId: snap.selectedId,
        lastSession: {
          ...prev.lastSession,
          activeView: snap.view,
          catalogLevelFilter: snap.catalogLevelFilter,
          mindMapFocusId: snap.mindMapFocusId,
          flashcard: {
            ...prev.lastSession.flashcard,
            activeProfileId: snap.activeProfileId,
            scopedLessonId: snap.scopedLessonId,
          },
        },
      }));
    },
    [lessonNodeMap, updateProgress],
  );

  const handleBack = useCallback(() => {
    if (showSplash) {
      setShowSplash(false);
      return;
    }

    // 1. Close topmost open native modal <dialog>
    const openDialogs = Array.from(document.querySelectorAll('dialog[open]')) as HTMLDialogElement[];
    if (openDialogs.length > 0) {
      openDialogs[openDialogs.length - 1].close();
      return;
    }

    // 2. Hide any non-toast open popover
    const openPopovers = Array.from(
      document.querySelectorAll('[popover]:popover-open, [popover].\\:popover-open'),
    ).filter((el) => el.id !== 'app-toast') as HTMLElement[];
    if (openPopovers.length > 0) {
      for (const el of openPopovers) {
        el.classList.remove(':popover-open');
        if ('hidePopover' in el) {
          try {
            el.hidePopover();
          } catch {
            // Ignore
          }
        }
      }
      return;
    }

    // 3. Request confirmation before closing fullscreen lesson overlay
    if (activeLessonNode) {
      window.dispatchEvent(new CustomEvent('easybunpou:request-lesson-exit'));
      return;
    }

    // 4. Close note dialog if open
    if (noteTarget) {
      setNoteTarget(null);
      return;
    }

    // 5. Request confirmation if currently inside an active Flashcard study session
    if (
      activeView === 'flashcard' &&
      (flashcardFocusEntry ||
        flashcardLesson ||
        progress.lastSession.flashcard.activeProfileId)
    ) {
      window.dispatchEvent(new CustomEvent('easybunpou:request-flashcard-exit'));
      return;
    }

    // 6. Pop Navigation History Stack
    const prev = navStackRef.current.pop();
    if (prev) {
      setNavDepth(navStackRef.current.length);
      applySnapshot(prev);
      return;
    }

    // 7. Root double-back to quit
    const now = Date.now();
    if (now - lastBackPressRef.current < 2000) {
      if (Capacitor.isNativePlatform()) {
        CapApp.exitApp().catch(() => {});
      }
      return;
    }

    lastBackPressRef.current = now;
    showToast('Tekan sekali lagi untuk keluar');
  }, [
    showSplash,
    activeLessonNode,
    noteTarget,
    activeView,
    flashcardFocusEntry,
    flashcardLesson,
    progress.lastSession.flashcard.activeProfileId,
    updateProgress,
    applySnapshot,
    showToast,
  ]);

  useEffect(() => {
    handleBackRef.current = handleBack;
  }, [handleBack]);

  // Register Android hardware Back button & web popstate listener
  useEffect(() => {
    let removeCapListener: (() => void) | null = null;
    if (Capacitor.isNativePlatform()) {
      const promise = CapApp.addListener('backButton', () => {
        handleBackRef.current();
      });
      promise
        .then((handle) => {
          removeCapListener = () => {
            handle.remove().catch(() => {});
          };
        })
        .catch(() => {});
    }

    const onPopState = () => {
      handleBackRef.current();
    };
    window.addEventListener('popstate', onPopState);

    return () => {
      window.removeEventListener('popstate', onPopState);
      if (removeCapListener) removeCapListener();
    };
  }, []);

  const handleSelectView = useCallback(
    (view: AppView) => {
      if (view === activeView && !(view === 'catalog' && catalogShowDetail)) return;
      pushNavSnapshot();
      setCatalogShowDetail(false);
      setActiveView(view);
      updateProgress((prev) => ({
        ...prev,
        lastSession: {
          ...prev.lastSession,
          activeView: view,
        },
      }));
    },
    [activeView, catalogShowDetail, pushNavSnapshot, updateProgress],
  );

  // Header JLPT pill: direct jump straight to Catalog for that level
  const handleOpenLevelCatalog = useCallback(
    (level: LevelId) => {
      pushNavSnapshot();
      setCatalogLevelFilter(level);
      setCatalogShowDetail(false);
      setActiveLevel(level);
      setActiveView('catalog');
      updateProgress((prev) => ({
        ...prev,
        lastLevel: level,
        lastSession: {
          ...prev.lastSession,
          activeView: 'catalog',
          catalogLevelFilter: level,
        },
      }));
    },
    [pushNavSnapshot, updateProgress],
  );

  const handleSelectCatalogFilter = useCallback(
    (level: LevelId | 'ALL') => {
      setCatalogLevelFilter(level);
      updateProgress((prev) => ({
        ...prev,
        lastSession: {
          ...prev.lastSession,
          catalogLevelFilter: level,
        },
      }));
    },
    [updateProgress],
  );

  const handleUpdateFlashcardSession = useCallback(
    (patch: Partial<FlashcardSessionState>) => {
      updateProgress((prev) => ({
        ...prev,
        lastSession: {
          ...prev.lastSession,
          flashcard: {
            ...prev.lastSession.flashcard,
            ...patch,
          },
        },
      }));
    },
    [updateProgress],
  );

  const handleChangeN3MapTab = useCallback(
    (tab: N3MapTabId) => {
      updateProgress((prev) => ({
        ...prev,
        lastSession: {
          ...prev.lastSession,
          n3MapTab: tab,
        },
      }));
    },
    [updateProgress],
  );

  const handleChangePriorityLevel = useCallback(
    (level: LevelId) => {
      updateProgress((prev) => ({
        ...prev,
        lastSession: {
          ...prev.lastSession,
          priorityLevel: level,
        },
      }));
    },
    [updateProgress],
  );

  const handleSelectEntry = useCallback(
    (id: string, level: LevelId, openDetail = true) => {
      if (openDetail && activeView === 'catalog' && !catalogShowDetail) {
        pushNavSnapshot();
      }
      setSelectedId(id);
      setActiveLevel(level);
      if (openDetail) setCatalogShowDetail(true);
      updateProgress((prev) =>
        recordEncounteredIds(
          {
            ...prev,
            lastViewedId: id,
            lastLevel: level,
          },
          [id],
        ),
      );
    },
    [activeView, catalogShowDetail, pushNavSnapshot, updateProgress],
  );

  const handleOpenEntryFromElsewhere = useCallback(
    (id: string, level: LevelId) => {
      pushNavSnapshot();
      setCatalogLevelFilter(level);
      setSelectedId(id);
      setActiveLevel(level);
      setCatalogShowDetail(true);
      setActiveView('catalog');
      updateProgress((prev) =>
        recordEncounteredIds(
          {
            ...prev,
            lastViewedId: id,
            lastLevel: level,
            lastSession: {
              ...prev.lastSession,
              activeView: 'catalog',
              catalogLevelFilter: level,
            },
          },
          [id],
        ),
      );
    },
    [pushNavSnapshot, updateProgress],
  );

  const handleOpenMindMap = useCallback(
    (focusGrammarId?: string) => {
      pushNavSnapshot();
      const targetId = focusGrammarId ?? mindMapFocusId ?? 'n5-082';
      setMindMapFocusId(targetId);
      setActiveView('mindmap');
      updateProgress((prev) =>
        recordEncounteredIds(
          {
            ...prev,
            lastSession: {
              ...prev.lastSession,
              activeView: 'mindmap',
              mindMapFocusId: targetId,
            },
          },
          focusGrammarId ? [focusGrammarId] : [],
        ),
      );
    },
    [pushNavSnapshot, mindMapFocusId, updateProgress],
  );

  const handleChangeMindMapFocus = useCallback(
    (nextId: string) => {
      if (nextId !== mindMapFocusId) {
        pushNavSnapshot();
      }
      setMindMapFocusId(nextId);
      updateProgress((prev) =>
        recordEncounteredIds(
          {
            ...prev,
            lastSession: {
              ...prev.lastSession,
              mindMapFocusId: nextId,
            },
          },
          [nextId],
        ),
      );
    },
    [mindMapFocusId, pushNavSnapshot, updateProgress],
  );

  const handleSelectLevel = useCallback(
    (level: LevelId) => {
      setActiveLevel(level);
      updateProgress((prev) => ({
        ...prev,
        lastLevel: level,
      }));
    },
    [updateProgress],
  );

  const handleSelectMark = useCallback(
    (id: string, mark: BunpouMark) => {
      updateProgress((prev) => setCardMarkInStore(prev, id, mark));
    },
    [updateProgress],
  );

  const handleChangeNote = useCallback(
    (id: string, text: string) => {
      updateProgress((prev) => setEntryNoteInStore(prev, id, text));
    },
    [updateProgress],
  );

  const handleSaveProfile = useCallback(
    (profile: FlashcardProfile) => {
      updateProgress((prev) => {
        const exists = prev.flashcardProfiles.some((p) => p.id === profile.id);
        const nextProfiles = exists
          ? prev.flashcardProfiles.map((p) => (p.id === profile.id ? profile : p))
          : [profile, ...prev.flashcardProfiles];
        return {
          ...prev,
          flashcardProfiles: nextProfiles,
        };
      });
    },
    [updateProgress],
  );

  const handleDeleteProfile = useCallback(
    (profileId: string) => {
      updateProgress((prev) => ({
        ...prev,
        flashcardProfiles: prev.flashcardProfiles.filter((p) => p.id !== profileId),
        lastSession: {
          ...prev.lastSession,
          flashcard: {
            ...prev.lastSession.flashcard,
            activeProfileId:
              prev.lastSession.flashcard.activeProfileId === profileId
                ? null
                : prev.lastSession.flashcard.activeProfileId,
          },
        },
      }));
    },
    [updateProgress],
  );

  const handleResetProfileProgress = useCallback(
    (profileId: string) => {
      updateProgress((prev) => ({
        ...prev,
        flashcardProfiles: prev.flashcardProfiles.map((p) =>
          p.id === profileId
            ? {
                ...p,
                reviewedIds: [],
                currentCardId: p.selectedIds[0] ?? null,
                updatedAt: Date.now(),
              }
            : p,
        ),
      }));
      showToast('Progres profil diatur ulang');
    },
    [updateProgress, showToast],
  );

  const handleSelectProfileStudy = useCallback(
    (profileId: string | null) => {
      if (profileId) {
        pushNavSnapshot();
      }
      setFlashcardLesson(null);
      setFlashcardFocusEntry(null);
      handleUpdateFlashcardSession({
        activeProfileId: profileId,
        scopedLessonId: null,
      });
    },
    [pushNavSnapshot, handleUpdateFlashcardSession],
  );

  const handleBackFromFlashcardSession = useCallback(() => {
    setFlashcardFocusEntry(null);
    setFlashcardLesson(null);
    handleUpdateFlashcardSession({
      activeProfileId: null,
      scopedLessonId: null,
    });
  }, [handleUpdateFlashcardSession]);

  const handleGradeCard = useCallback(
    (id: string, quality: 1 | 2 | 3 | 4) => {
      const xpGain = quality >= 3 ? 5 : 2;
      updateProgress((prev) => {
        const bumped = bumpStudyActivity(prev, xpGain);
        const nextCard = gradeCard(bumped.cards[id], quality);
        const nextMark = markForQuality(quality, nextCard);
        return recordEncounteredIds(
          {
            ...bumped,
            cards: {
              ...bumped.cards,
              [id]: nextCard,
            },
            marks: {
              ...bumped.marks,
              [id]: nextMark,
            },
          },
          [id],
        );
      });
    },
    [updateProgress],
  );

  const handleGradeDailyCard = useCallback(
    (id: string, quality: 1 | 2 | 3 | 4) => {
      let toastMsg: string | null = null;
      updateProgress((prev) => {
        const res = recordDailyFlashcardReview(prev, id, quality);
        if (res.milestoneReached === 5) {
          toastMsg = `Daily Flashcard 5/10 · +${res.xpAwardedNow} XP diperoleh`;
        } else if (res.milestoneReached === 10) {
          toastMsg = `Target Daily 10/10 tuntas · +${res.xpAwardedNow} XP · Lanjut bebas tanpa batas`;
        }
        return res.nextStore;
      });
      if (toastMsg) showToast(toastMsg);
    },
    [updateProgress, showToast],
  );

  const handleUpdateDailyConfig = useCallback(
    (
      patch: Partial<
        Pick<
          DailyFlashcardState,
          'focusMode' | 'focusMarks' | 'frontMode' | 'showPicture' | 'shuffle'
        >
      >,
    ) => {
      updateProgress((prev) => updateDailyFlashcardConfig(prev, patch));
    },
    [updateProgress],
  );

  const handleSeedDailyStarter = useCallback(
    (ids: string[]) => {
      updateProgress((prev) => recordEncounteredIds(prev, ids));
    },
    [updateProgress],
  );

  const handleCompleteLesson = useCallback(
    (result: {
      lessonId: string;
      xpEarned: number;
      graded: { id: string; quality: 1 | 2 | 3 | 4 }[];
    }) => {
      updateProgress((prev) => {
        const bumped = bumpStudyActivity(prev, result.xpEarned);
        const nextCards = { ...bumped.cards };
        const nextMarks = { ...bumped.marks };
        const encountered: string[] = [];
        for (const item of result.graded) {
          const nextCard = gradeCard(nextCards[item.id], item.quality);
          nextCards[item.id] = nextCard;
          nextMarks[item.id] = markForQuality(item.quality, nextCard);
          encountered.push(item.id);
        }
        const completedLessons = bumped.completedLessons.includes(result.lessonId)
          ? bumped.completedLessons
          : [...bumped.completedLessons, result.lessonId];

        return recordEncounteredIds(
          {
            ...bumped,
            cards: nextCards,
            marks: nextMarks,
            completedLessons,
          },
          encountered,
        );
      });
    },
    [updateProgress],
  );

  const handleUpdateSettings = useCallback((next: UserSettings) => {
    saveSettings(next);
    setSettings(next);
  }, []);

  const handleExportProgress = useCallback(() => {
    const blob = new Blob([exportProgressJson(progress)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `easybunpou-progres-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [progress]);

  const handleImportProgress = useCallback((jsonText: string): boolean => {
    const parsed = parseImportedProgress(jsonText);
    if (!parsed) return false;
    saveProgress(parsed);
    setProgress(parsed);
    return true;
  }, []);

  const handleResetProgress = useCallback(() => {
    const fresh = defaultProgress();
    saveProgress(fresh);
    setProgress(fresh);
    setFlashcardLesson(null);
    setFlashcardFocusEntry(null);
    navStackRef.current = [];
    setNavDepth(0);
  }, []);

  const inFlashcardSession =
    activeView === 'flashcard' &&
    Boolean(
      flashcardFocusEntry ||
        flashcardLesson ||
        progress.lastSession.flashcard.activeProfileId === DAILY_FLASHCARD_PROFILE_ID ||
        (progress.lastSession.flashcard.activeProfileId &&
          progress.flashcardProfiles.some(
            (p) => p.id === progress.lastSession.flashcard.activeProfileId,
          )),
    );

  const canGoBack =
    navDepth > 0 ||
    inFlashcardSession ||
    (activeView === 'catalog' && catalogShowDetail);

  const workspaceLocked =
    activeView === 'catalog' ||
    activeView === 'mindmap' ||
    activeView === 'flashcard' ||
    activeView === 'priority' ||
    activeView === 'verbs';

  if (loadError) {
    return (
      <div className="page-container">
        <div className="card empty-state">
          <p>{loadError}</p>
        </div>
      </div>
    );
  }

  return (
    <VocabPopoverProvider>
      <div className="app-shell">
        {indexData && (
          <>
            <Sidebar
              activeView={activeView}
              activeLevel={activeLevel}
              dueCount={dueCount}
              streakDays={progress.streakDays}
              xpTotal={progress.xpTotal}
              canGoBack={canGoBack}
              onSelectView={handleSelectView}
              onOpenLevelCatalog={handleOpenLevelCatalog}
              onBack={handleBack}
              onOpenSettings={() => setSettingsOpen(true)}
            />

            <main
              className={`main-workspace${workspaceLocked ? ' is-locked' : ''}`}
            >
              {activeView === 'learn' && (
                <div key="view-learn" className="view-enter">
                  <LearnPathView
                    indexData={indexData}
                    activeLevel={activeLevel}
                    progress={progress}
                    dailyGoalXp={settings.dailyGoalXp}
                    dueCount={dueCount}
                    onSelectLevel={handleSelectLevel}
                    onStartLesson={(node) => setActiveLessonNode(node)}
                    onStartFlashcardsForLesson={(node) => {
                      pushNavSnapshot();
                      setFlashcardFocusEntry(null);
                      setFlashcardLesson(node);
                      handleUpdateFlashcardSession({
                        activeProfileId: null,
                        scopedLessonId: node.id,
                        currentCardId: node.items[0]?.id ?? null,
                      });
                      setActiveView('flashcard');
                      updateProgress((prev) =>
                        recordEncounteredIds(
                          {
                            ...prev,
                            lastSession: { ...prev.lastSession, activeView: 'flashcard' },
                          },
                          node.items.map((it) => it.id),
                        ),
                      );
                    }}
                    onOpenFlashcardsAll={() => handleSelectView('flashcard')}
                    onOpenEntry={handleOpenEntryFromElsewhere}
                  />
                </div>
              )}

              {activeView === 'flashcard' && (
                <div
                  key="view-flashcard"
                  className="view-enter view-enter-fill"
                >
                  <FlashcardView
                    indexItems={indexData.items}
                    progress={progress}
                    sessionState={progress.lastSession.flashcard}
                    showFurigana={settings.showFurigana}
                    autoPlayAudio={settings.autoPlayAudio}
                    scopedLesson={flashcardLesson}
                    focusEntry={flashcardFocusEntry}
                    onUpdateSession={handleUpdateFlashcardSession}
                    onSelectProfileStudy={handleSelectProfileStudy}
                    onBackFromSession={handleBackFromFlashcardSession}
                    onToggleFurigana={() =>
                      handleUpdateSettings({
                        ...settings,
                        showFurigana: !settings.showFurigana,
                      })
                    }
                    onSelectMark={handleSelectMark}
                    onOpenNote={setNoteTarget}
                    onGradeCard={handleGradeCard}
                    onGradeDailyCard={handleGradeDailyCard}
                    onUpdateDailyConfig={handleUpdateDailyConfig}
                    onSeedDailyStarter={handleSeedDailyStarter}
                    onSaveProfile={handleSaveProfile}
                    onDeleteProfile={handleDeleteProfile}
                    onResetProfileProgress={handleResetProfileProgress}
                    onOpenEntry={handleOpenEntryFromElsewhere}
                  />
                </div>
              )}

              {activeView === 'catalog' && (
                <div
                  key="view-catalog"
                  className="view-enter view-enter-fill"
                >
                  <CatalogView
                    items={indexData.items}
                    activeLevel={catalogLevelFilter}
                    selectedId={selectedId}
                    selectedEntry={selectedEntry}
                    loadingEntry={loadingEntry}
                    mobileShowDetail={catalogShowDetail}
                    mindMapNodeIds={mindMapNodeIds}
                    progress={progress}
                    showFurigana={settings.showFurigana}
                    autoPlayAudio={settings.autoPlayAudio}
                    onSelectLevelFilter={handleSelectCatalogFilter}
                    onSelectEntry={handleSelectEntry}
                    onSetMobileShowDetail={setCatalogShowDetail}
                    onToggleFurigana={() =>
                      handleUpdateSettings({
                        ...settings,
                        showFurigana: !settings.showFurigana,
                      })
                    }
                    onSelectMark={handleSelectMark}
                    onOpenNote={(entry) =>
                      setNoteTarget({
                        id: entry.id,
                        grammar: entry.grammar,
                        level: entry.level,
                      })
                    }
                    onPracticeEntry={(entry) => {
                      pushNavSnapshot();
                      setFlashcardLesson(null);
                      setFlashcardFocusEntry(entry);
                      handleUpdateFlashcardSession({ activeProfileId: null, scopedLessonId: null });
                      setActiveView('flashcard');
                      updateProgress((prev) =>
                        recordEncounteredIds(
                          {
                            ...prev,
                            lastSession: { ...prev.lastSession, activeView: 'flashcard' },
                          },
                          [entry.id],
                        ),
                      );
                    }}
                    onOpenMindMap={(id) => handleOpenMindMap(id)}
                  />
                </div>
              )}

              {activeView === 'mindmap' && (
                <div
                  key="view-mindmap"
                  className="view-enter view-enter-fill"
                >
                  <MindMapView
                    indexItems={indexData.items}
                    progress={progress}
                    focusId={mindMapFocusId}
                    onChangeFocusId={handleChangeMindMapFocus}
                    onSelectMark={handleSelectMark}
                    onOpenNote={setNoteTarget}
                    onOpenEntry={handleOpenEntryFromElsewhere}
                  />
                </div>
              )}

              {activeView === 'n3-map' && (
                <div key="view-n3map" className="view-enter">
                  <N3MapView
                    activeTab={progress.lastSession.n3MapTab}
                    onChangeTab={handleChangeN3MapTab}
                    onOpenEntry={handleOpenEntryFromElsewhere}
                  />
                </div>
              )}

              {activeView === 'priority' && (
                <div
                  key="view-priority"
                  className="view-enter view-enter-fill"
                >
                  <PriorityMapView
                    items={indexData.items}
                    activeLevel={progress.lastSession.priorityLevel}
                    progress={progress}
                    onChangeLevel={handleChangePriorityLevel}
                    onOpenEntry={handleOpenEntryFromElsewhere}
                  />
                </div>
              )}

              {activeView === 'verbs' && (
                <div
                  key="view-verbs"
                  className="view-enter view-enter-fill"
                >
                  <VerbConjugationView
                    indexItems={indexData.items}
                    showFurigana={settings.showFurigana}
                    onToggleFurigana={() =>
                      handleUpdateSettings({
                        ...settings,
                        showFurigana: !settings.showFurigana,
                      })
                    }
                    onOpenEntry={handleOpenEntryFromElsewhere}
                    onNotify={showToast}
                  />
                </div>
              )}

              {activeView === 'profile' && (
                <div key="view-profile" className="view-enter">
                  <OverviewView
                    indexData={indexData}
                    progress={progress}
                    dailyGoalXp={settings.dailyGoalXp}
                    dueCount={dueCount}
                    onOpenLevel={(lvl) => {
                      pushNavSnapshot();
                      handleSelectLevel(lvl);
                      setActiveView('learn');
                      updateProgress((prev) => ({
                        ...prev,
                        lastSession: { ...prev.lastSession, activeView: 'learn' },
                      }));
                    }}
                    onOpenEntry={handleOpenEntryFromElsewhere}
                    onStartFlashcards={() => handleSelectView('flashcard')}
                    onOpenMindMap={() => handleOpenMindMap()}
                    onOpenN3Map={() => handleSelectView('n3-map')}
                    onOpenSettings={() => setSettingsOpen(true)}
                  />
                </div>
              )}
            </main>
          </>
        )}
      </div>

      {showSplash && (
        <OpeningSplash
          ready={Boolean(indexData)}
          onDone={() => setShowSplash(false)}
        />
      )}

      {activeLessonNode && (
        <LessonSession
          node={activeLessonNode}
          progress={progress}
          showFurigana={settings.showFurigana}
          onToggleFurigana={() =>
            handleUpdateSettings({
              ...settings,
              showFurigana: !settings.showFurigana,
            })
          }
          onComplete={handleCompleteLesson}
          onClose={() => setActiveLessonNode(null)}
        />
      )}

      <NoteDialog
        target={noteTarget}
        value={noteTarget ? progress.notes[noteTarget.id] ?? '' : ''}
        onChange={handleChangeNote}
        onClose={() => setNoteTarget(null)}
      />

      <SettingsDialog
        open={settingsOpen}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={handleUpdateSettings}
        onExportProgress={handleExportProgress}
        onImportProgress={handleImportProgress}
        onResetProgress={handleResetProgress}
      />

      <ToastHost
        message={toast.message}
        nonce={toast.nonce}
        onDismiss={dismissToast}
      />
    </VocabPopoverProvider>
  );
}

export default App;
