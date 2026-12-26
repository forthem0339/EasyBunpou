import type {
  ActiveBunpouMark,
  AppViewId,
  BunpouMark,
  DailyFlashcardState,
  DailyFocusMode,
  FlashcardFrontMode,
  FlashcardProfile,
  FlashcardScope,
  LastSessionState,
  LevelId,
  N3MapTabId,
  N3SourceFilterId,
  SrsCardState,
  ThemePreference,
  UserProgressStore,
  UserSettings,
} from '../types/bunpou';

export const DAILY_FLASHCARD_PROFILE_ID = '__daily__';
export const DAILY_FIRST_MILESTONE = 5;
export const DAILY_SECOND_MILESTONE = 10;
export const DAILY_MILESTONE_XP = 15;
export const DAILY_MAX_XP = DAILY_MILESTONE_XP * 2;

const PROGRESS_KEY = 'easybunpou-progress-v1';
const SETTINGS_KEY = 'easybunpou-settings-v1';
const COLOR_SCHEME_KEY = 'easybunpou-color-scheme';
const DAY_MS = 86_400_000;

const VALID_VIEWS: AppViewId[] = [
  'learn',
  'flashcard',
  'catalog',
  'mindmap',
  'n3-map',
  'priority',
  'verbs',
  'profile',
];
const VALID_SCOPES: FlashcardScope[] = ['ALL', 'DUE', 'BOOKMARKED', 'N5', 'N4', 'N3', 'N2', 'N1'];
const VALID_N3_FILTERS: N3SourceFilterId[] = ['all', 'merged', 'soumatome-only', 'mori-only'];
const VALID_FRONT_MODES: FlashcardFrontMode[] = ['sentence', 'grammar'];
const VALID_N3_TABS: N3MapTabId[] = ['merged', 'soumatome', 'mori'];
const VALID_LEVELS: LevelId[] = ['N5', 'N4', 'N3', 'N2', 'N1'];
const VALID_MARKS: ActiveBunpouMark[] = ['learn', 'learned', 'hard'];

export function defaultLastSession(): LastSessionState {
  return {
    activeView: 'learn',
    catalogLevelFilter: 'ALL',
    n3MapTab: 'merged',
    priorityLevel: 'N5',
    mindMapFocusId: null,
    flashcard: {
      scope: 'ALL',
      n3Filter: 'all',
      frontMode: 'sentence',
      showPicture: true,
      currentCardId: null,
      scopedLessonId: null,
      activeProfileId: null,
    },
  };
}

function sanitizeLastSession(raw: unknown): LastSessionState {
  const def = defaultLastSession();
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Partial<LastSessionState>;
  const fc = (obj.flashcard && typeof obj.flashcard === 'object'
    ? obj.flashcard
    : {}) as Partial<LastSessionState['flashcard']>;

  return {
    activeView: VALID_VIEWS.includes(obj.activeView as AppViewId)
      ? (obj.activeView as AppViewId)
      : def.activeView,
    catalogLevelFilter:
      obj.catalogLevelFilter === 'ALL' || VALID_LEVELS.includes(obj.catalogLevelFilter as LevelId)
        ? (obj.catalogLevelFilter as LevelId | 'ALL')
        : def.catalogLevelFilter,
    n3MapTab: VALID_N3_TABS.includes(obj.n3MapTab as N3MapTabId)
      ? (obj.n3MapTab as N3MapTabId)
      : def.n3MapTab,
    priorityLevel: VALID_LEVELS.includes(obj.priorityLevel as LevelId)
      ? (obj.priorityLevel as LevelId)
      : def.priorityLevel,
    mindMapFocusId: typeof obj.mindMapFocusId === 'string' ? obj.mindMapFocusId : null,
    flashcard: {
      scope: VALID_SCOPES.includes(fc.scope as FlashcardScope)
        ? (fc.scope as FlashcardScope)
        : def.flashcard.scope,
      n3Filter: VALID_N3_FILTERS.includes(fc.n3Filter as N3SourceFilterId)
        ? (fc.n3Filter as N3SourceFilterId)
        : def.flashcard.n3Filter,
      frontMode: VALID_FRONT_MODES.includes(fc.frontMode as FlashcardFrontMode)
        ? (fc.frontMode as FlashcardFrontMode)
        : def.flashcard.frontMode,
      showPicture:
        typeof fc.showPicture === 'boolean'
          ? fc.showPicture
          : def.flashcard.showPicture,
      currentCardId:
        typeof fc.currentCardId === 'string' ? fc.currentCardId : null,
      scopedLessonId:
        typeof fc.scopedLessonId === 'string' ? fc.scopedLessonId : null,
      activeProfileId:
        typeof fc.activeProfileId === 'string' ? fc.activeProfileId : null,
    },
  };
}

function sanitizeMarks(
  rawMarks: unknown,
  cards: Record<string, SrsCardState>,
  bookmarks: string[],
): Record<string, ActiveBunpouMark> {
  if (rawMarks && typeof rawMarks === 'object') {
    const out: Record<string, ActiveBunpouMark> = {};
    for (const [k, v] of Object.entries(rawMarks as Record<string, unknown>)) {
      if (VALID_MARKS.includes(v as ActiveBunpouMark)) {
        out[k] = v as ActiveBunpouMark;
      }
    }
    return out;
  }

  // Seamless one-time migration from legacy cards + bookmarks
  const migrated: Record<string, ActiveBunpouMark> = {};
  for (const [id, st] of Object.entries(cards)) {
    if (st?.status === 'mastered') migrated[id] = 'learned';
    else if (st?.status === 'learning') migrated[id] = st.lapses > 0 ? 'hard' : 'learn';
  }
  for (const bm of bookmarks) {
    if (migrated[bm] !== 'learned') {
      migrated[bm] = 'hard';
    }
  }
  return migrated;
}

function sanitizeNotes(rawNotes: unknown): Record<string, string> {
  if (!rawNotes || typeof rawNotes !== 'object') return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawNotes as Record<string, unknown>)) {
    if (typeof v === 'string' && v.trim().length > 0) {
      out[k] = v;
    }
  }
  return out;
}

function sanitizeProfiles(raw: unknown): FlashcardProfile[] {
  if (!Array.isArray(raw)) return [];
  const out: FlashcardProfile[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const p = item as Partial<FlashcardProfile>;
    if (typeof p.id !== 'string' || typeof p.name !== 'string') continue;
    const levels = Array.isArray(p.levels)
      ? p.levels.filter((l): l is LevelId => VALID_LEVELS.includes(l))
      : [];
    const selectedIds = Array.isArray(p.selectedIds)
      ? Array.from(new Set(p.selectedIds.filter((s): s is string => typeof s === 'string')))
      : [];
    const reviewedIds = Array.isArray(p.reviewedIds)
      ? Array.from(new Set(p.reviewedIds.filter((s): s is string => typeof s === 'string')))
      : [];
    out.push({
      id: p.id,
      name: p.name.trim() || 'Dek bunpou',
      description: typeof p.description === 'string' ? p.description : '',
      levels,
      selectedIds,
      frontMode: VALID_FRONT_MODES.includes(p.frontMode as FlashcardFrontMode)
        ? (p.frontMode as FlashcardFrontMode)
        : 'sentence',
      showPicture: typeof p.showPicture === 'boolean' ? p.showPicture : true,
      shuffle: typeof p.shuffle === 'boolean' ? p.shuffle : false,
      currentCardId: typeof p.currentCardId === 'string' ? p.currentCardId : null,
      reviewedIds,
      createdAt: typeof p.createdAt === 'number' ? p.createdAt : Date.now(),
      updatedAt: typeof p.updatedAt === 'number' ? p.updatedAt : Date.now(),
    });
  }
  return out;
}

export function todayDateKey(now = Date.now()): string {
  const d = new Date(now);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function defaultDailyFlashcard(): DailyFlashcardState {
  return {
    focusMode: 'free',
    focusMarks: ['hard', 'learn'],
    frontMode: 'sentence',
    showPicture: true,
    shuffle: true,
    date: null,
    reviewedIdsToday: [],
    xpAwardedToday: 0,
  };
}

function sanitizeDailyFlashcard(raw: unknown, today: string): DailyFlashcardState {
  const def = defaultDailyFlashcard();
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Partial<DailyFlashcardState>;
  const focusMode: DailyFocusMode = obj.focusMode === 'mark' ? 'mark' : 'free';
  const focusMarks = Array.isArray(obj.focusMarks)
    ? Array.from(
        new Set(
          obj.focusMarks.filter((m): m is ActiveBunpouMark =>
            VALID_MARKS.includes(m as ActiveBunpouMark),
          ),
        ),
      )
    : def.focusMarks;
  const sameDay = obj.date === today;
  const reviewedIdsToday =
    sameDay && Array.isArray(obj.reviewedIdsToday)
      ? Array.from(new Set(obj.reviewedIdsToday.filter((s): s is string => typeof s === 'string')))
      : [];
  const xpAwardedToday =
    sameDay && typeof obj.xpAwardedToday === 'number'
      ? Math.max(0, Math.min(DAILY_MAX_XP, obj.xpAwardedToday))
      : 0;

  return {
    focusMode,
    focusMarks: focusMarks.length > 0 ? focusMarks : def.focusMarks,
    frontMode: VALID_FRONT_MODES.includes(obj.frontMode as FlashcardFrontMode)
      ? (obj.frontMode as FlashcardFrontMode)
      : def.frontMode,
    showPicture: typeof obj.showPicture === 'boolean' ? obj.showPicture : def.showPicture,
    shuffle: typeof obj.shuffle === 'boolean' ? obj.shuffle : def.shuffle,
    date: sameDay ? today : null,
    reviewedIdsToday,
    xpAwardedToday,
  };
}

function sanitizeEncounteredIds(
  raw: unknown,
  cards: Record<string, SrsCardState>,
  marks: Record<string, ActiveBunpouMark>,
  notes: Record<string, string>,
  lastViewedId: string | null,
): string[] {
  const set = new Set<string>();
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string' && item.trim()) set.add(item);
    }
  }
  for (const id of Object.keys(cards)) set.add(id);
  for (const id of Object.keys(marks)) set.add(id);
  for (const id of Object.keys(notes)) set.add(id);
  if (lastViewedId) set.add(lastViewedId);
  return Array.from(set);
}

export function defaultProgress(): UserProgressStore {
  return {
    version: 1,
    cards: {},
    marks: {},
    notes: {},
    encounteredIds: [],
    dailyFlashcard: defaultDailyFlashcard(),
    flashcardProfiles: [],
    bookmarks: [],
    lastViewedId: null,
    lastLevel: 'N5',
    streakDays: 0,
    lastStudyDate: null,
    reviewsToday: 0,
    reviewsDate: null,
    xpTotal: 0,
    xpToday: 0,
    xpDate: null,
    completedLessons: [],
    lastSession: defaultLastSession(),
  };
}

export function loadProgress(): UserProgressStore {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return defaultProgress();
    const parsed = JSON.parse(raw) as Partial<UserProgressStore>;
    const today = todayDateKey();
    const sameReviewDay = parsed.reviewsDate === today;
    const sameXpDay = parsed.xpDate === today;
    const cards = parsed.cards && typeof parsed.cards === 'object' ? parsed.cards : {};
    const bookmarks = Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [];
    const marks = sanitizeMarks(parsed.marks, cards, bookmarks);
    const notes = sanitizeNotes(parsed.notes);
    const lastViewedId = typeof parsed.lastViewedId === 'string' ? parsed.lastViewedId : null;

    return {
      version: 1,
      cards,
      marks,
      notes,
      encounteredIds: sanitizeEncounteredIds(
        parsed.encounteredIds,
        cards,
        marks,
        notes,
        lastViewedId,
      ),
      dailyFlashcard: sanitizeDailyFlashcard(parsed.dailyFlashcard, today),
      flashcardProfiles: sanitizeProfiles(parsed.flashcardProfiles),
      bookmarks,
      lastViewedId,
      lastLevel:
        parsed.lastLevel === 'ALL' || VALID_LEVELS.includes(parsed.lastLevel as LevelId)
          ? (parsed.lastLevel as LevelId | 'ALL')
          : 'N5',
      streakDays: typeof parsed.streakDays === 'number' ? parsed.streakDays : 0,
      lastStudyDate: typeof parsed.lastStudyDate === 'string' ? parsed.lastStudyDate : null,
      reviewsToday:
        sameReviewDay && typeof parsed.reviewsToday === 'number' ? parsed.reviewsToday : 0,
      reviewsDate: sameReviewDay ? today : null,
      xpTotal: typeof parsed.xpTotal === 'number' ? parsed.xpTotal : 0,
      xpToday: sameXpDay && typeof parsed.xpToday === 'number' ? parsed.xpToday : 0,
      xpDate: sameXpDay ? today : null,
      completedLessons: Array.isArray(parsed.completedLessons)
        ? parsed.completedLessons
        : [],
      lastSession: sanitizeLastSession(parsed.lastSession),
    };
  } catch {
    return defaultProgress();
  }
}

export function saveProgress(store: UserProgressStore): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota / privacy block
  }
}

export function getEffectiveMark(store: UserProgressStore, id: string): BunpouMark {
  const explicit = store.marks[id];
  if (explicit) return explicit;
  const st = store.cards[id]?.status;
  if (st === 'mastered') return 'learned';
  if (st === 'learning') return 'learn';
  return 'unmarked';
}

export function recordEncounteredIds(
  store: UserProgressStore,
  ids: string[],
): UserProgressStore {
  if (ids.length === 0) return store;
  const existing = new Set(store.encounteredIds);
  let changed = false;
  for (const id of ids) {
    if (id && !existing.has(id)) {
      existing.add(id);
      changed = true;
    }
  }
  if (!changed) return store;
  return {
    ...store,
    encounteredIds: Array.from(existing),
  };
}

export function getEffectiveDailyState(
  store: UserProgressStore,
  now = Date.now(),
): DailyFlashcardState {
  const today = todayDateKey(now);
  if (store.dailyFlashcard.date === today) {
    return store.dailyFlashcard;
  }
  return {
    ...store.dailyFlashcard,
    date: today,
    reviewedIdsToday: [],
    xpAwardedToday: 0,
  };
}

export function updateDailyFlashcardConfig(
  store: UserProgressStore,
  patch: Partial<
    Pick<
      DailyFlashcardState,
      'focusMode' | 'focusMarks' | 'frontMode' | 'showPicture' | 'shuffle'
    >
  >,
): UserProgressStore {
  const nextMarks =
    patch.focusMarks && patch.focusMarks.length > 0
      ? Array.from(new Set(patch.focusMarks))
      : store.dailyFlashcard.focusMarks;
  return {
    ...store,
    dailyFlashcard: {
      ...store.dailyFlashcard,
      ...patch,
      focusMarks: nextMarks,
    },
  };
}

export function recordDailyFlashcardReview(
  store: UserProgressStore,
  id: string,
  quality: 1 | 2 | 3 | 4,
  now = Date.now(),
): {
  nextStore: UserProgressStore;
  xpAwardedNow: number;
  milestoneReached: 5 | 10 | null;
  reviewedCountToday: number;
} {
  const today = todayDateKey(now);
  const daily = getEffectiveDailyState(store, now);
  const reviewedIdsToday = daily.reviewedIdsToday.includes(id)
    ? daily.reviewedIdsToday
    : [...daily.reviewedIdsToday, id];
  const reviewedCountToday = reviewedIdsToday.length;

  // Daily XP cap: +15 XP at 5 unique bunpou, +15 XP at 10 unique bunpou (max 30 XP/day)
  let targetXp = 0;
  if (reviewedCountToday >= DAILY_SECOND_MILESTONE) {
    targetXp = DAILY_MAX_XP;
  } else if (reviewedCountToday >= DAILY_FIRST_MILESTONE) {
    targetXp = DAILY_MILESTONE_XP;
  }

  const xpAwardedNow = Math.max(0, targetXp - daily.xpAwardedToday);
  const nextXpAwardedToday = Math.min(DAILY_MAX_XP, daily.xpAwardedToday + xpAwardedNow);
  const milestoneReached: 5 | 10 | null =
    xpAwardedNow > 0
      ? reviewedCountToday >= DAILY_SECOND_MILESTONE
        ? 10
        : 5
      : null;

  const nextCard = gradeCard(store.cards[id], quality, now);
  const nextMark = markForQuality(quality, nextCard);

  // Always bump study activity (streak & reviewsToday), passing only milestone XP (0 after daily cap)
  let nextStore = bumpStudyActivity(store, xpAwardedNow, now);
  nextStore = recordEncounteredIds(nextStore, [id]);

  nextStore = {
    ...nextStore,
    cards: {
      ...nextStore.cards,
      [id]: nextCard,
    },
    marks: {
      ...nextStore.marks,
      [id]: nextMark,
    },
    dailyFlashcard: {
      ...daily,
      date: today,
      reviewedIdsToday,
      xpAwardedToday: nextXpAwardedToday,
    },
  };

  return {
    nextStore,
    xpAwardedNow,
    milestoneReached,
    reviewedCountToday,
  };
}

export function setCardMarkInStore(
  store: UserProgressStore,
  id: string,
  mark: BunpouMark,
  now = Date.now(),
): UserProgressStore {
  const nextMarks = { ...store.marks };
  const nextCards = { ...store.cards };
  const prevCard = nextCards[id];

  let nextStore = store;

  if (mark === 'unmarked') {
    delete nextMarks[id];
    delete nextCards[id];
    return {
      ...nextStore,
      marks: nextMarks,
      cards: nextCards,
    };
  }

  nextMarks[id] = mark;

  if (mark === 'learned') {
    if (prevCard?.status !== 'mastered') {
      nextStore = bumpStudyActivity(nextStore, 5, now);
    }
    nextCards[id] = {
      status: 'mastered',
      reps: Math.max(3, prevCard?.reps ?? 3),
      intervalDays: Math.max(14, prevCard?.intervalDays ?? 14),
      easeFactor: prevCard?.easeFactor ?? 2.5,
      dueAt: now + 14 * DAY_MS,
      lastReviewedAt: now,
      lapses: prevCard?.lapses ?? 0,
    };
  } else if (mark === 'learn') {
    nextCards[id] = {
      status: 'learning',
      reps: Math.max(1, prevCard?.reps ?? 1),
      intervalDays: Math.min(3, Math.max(1, prevCard?.intervalDays ?? 1)),
      easeFactor: prevCard?.easeFactor ?? 2.5,
      dueAt: now + DAY_MS,
      lastReviewedAt: now,
      lapses: prevCard?.lapses ?? 0,
    };
  } else {
    // Hard -> prioritize for prompt review
    nextCards[id] = {
      status: 'learning',
      reps: prevCard?.reps ?? 0,
      intervalDays: 0,
      easeFactor: Math.max(1.3, (prevCard?.easeFactor ?? 2.5) - 0.15),
      dueAt: now,
      lastReviewedAt: now,
      lapses: (prevCard?.lapses ?? 0) + 1,
    };
  }

  return recordEncounteredIds(
    {
      ...nextStore,
      marks: nextMarks,
      cards: nextCards,
    },
    [id],
  );
}

export function setEntryNoteInStore(
  store: UserProgressStore,
  id: string,
  text: string,
): UserProgressStore {
  const nextNotes = { ...store.notes };
  if (text.trim().length === 0) {
    delete nextNotes[id];
  } else {
    nextNotes[id] = text;
  }
  return recordEncounteredIds(
    {
      ...store,
      notes: nextNotes,
    },
    [id],
  );
}

export function loadSettings(): UserSettings {
  let theme: ThemePreference = 'system';
  try {
    const cs = localStorage.getItem(COLOR_SCHEME_KEY);
    if (cs === 'light' || cs === 'dark') theme = cs;
  } catch {
    // Ignore
  }

  let showFurigana = true;
  let autoPlayAudio = false;
  let dailyGoalXp = 50;
  let dailyReminderEnabled = false;
  let dailyReminderTime = '20:00';
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserSettings>;
      if (typeof parsed.showFurigana === 'boolean') showFurigana = parsed.showFurigana;
      if (typeof parsed.autoPlayAudio === 'boolean') autoPlayAudio = parsed.autoPlayAudio;
      if (
        typeof parsed.dailyGoalXp === 'number' &&
        [30, 50, 100].includes(parsed.dailyGoalXp)
      ) {
        dailyGoalXp = parsed.dailyGoalXp;
      }
      if (typeof parsed.dailyReminderEnabled === 'boolean') {
        dailyReminderEnabled = parsed.dailyReminderEnabled;
      }
      if (
        typeof parsed.dailyReminderTime === 'string' &&
        /^\d{2}:\d{2}$/.test(parsed.dailyReminderTime)
      ) {
        dailyReminderTime = parsed.dailyReminderTime;
      }
    }
  } catch {
    // Ignore
  }

  return {
    theme,
    showFurigana,
    autoPlayAudio,
    dailyGoalXp,
    dailyReminderEnabled,
    dailyReminderTime,
  };
}

export function applyColorSchemeMeta(theme: ThemePreference): void {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', theme === 'system' ? 'light dark' : theme);
  }
}

export function saveThemePreference(theme: ThemePreference): void {
  applyColorSchemeMeta(theme);
  try {
    if (theme === 'system') {
      localStorage.removeItem(COLOR_SCHEME_KEY);
    } else {
      localStorage.setItem(COLOR_SCHEME_KEY, theme);
    }
  } catch {
    // Ignore
  }
}

export function saveSettings(settings: UserSettings): void {
  saveThemePreference(settings.theme);
  try {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({
        showFurigana: settings.showFurigana,
        autoPlayAudio: settings.autoPlayAudio,
        dailyGoalXp: settings.dailyGoalXp,
        dailyReminderEnabled: settings.dailyReminderEnabled,
        dailyReminderTime: settings.dailyReminderTime,
      }),
    );
  } catch {
    // Ignore
  }
}

export function readStoredThemePreference(): ThemePreference {
  try {
    const cs = localStorage.getItem(COLOR_SCHEME_KEY);
    if (cs === 'light' || cs === 'dark') return cs;
  } catch {
    // Ignore
  }
  return 'system';
}

export function bumpStudyActivity(
  store: UserProgressStore,
  xpGain = 5,
  now = Date.now(),
): UserProgressStore {
  const today = todayDateKey(now);
  const yesterday = todayDateKey(now - DAY_MS);

  let streakDays = store.streakDays;
  if (store.lastStudyDate === today) {
    streakDays = Math.max(1, streakDays);
  } else if (store.lastStudyDate === yesterday) {
    streakDays = streakDays + 1;
  } else {
    streakDays = 1;
  }

  const reviewsToday = store.reviewsDate === today ? store.reviewsToday + 1 : 1;
  const xpToday = (store.xpDate === today ? store.xpToday : 0) + xpGain;

  return {
    ...store,
    streakDays,
    lastStudyDate: today,
    reviewsToday,
    reviewsDate: today,
    xpTotal: store.xpTotal + xpGain,
    xpToday,
    xpDate: today,
  };
}

export function gradeCard(
  prev: SrsCardState | undefined,
  quality: 1 | 2 | 3 | 4,
  now = Date.now(),
): SrsCardState {
  const baseEase = prev?.easeFactor ?? 2.5;
  const baseReps = prev?.reps ?? 0;
  const baseInterval = prev?.intervalDays ?? 0;
  const baseLapses = prev?.lapses ?? 0;

  let reps = baseReps;
  let intervalDays = baseInterval;
  let easeFactor = baseEase;
  let lapses = baseLapses;
  let dueAt = now;

  if (quality === 1) {
    reps = 0;
    intervalDays = 0;
    easeFactor = Math.max(1.3, Number((baseEase - 0.2).toFixed(2)));
    lapses += 1;
    dueAt = now + 10 * 60 * 1000;
  } else if (quality === 2) {
    reps = Math.max(1, baseReps);
    intervalDays = baseReps === 0 ? 0.5 : Math.max(1, Math.round(baseInterval * 1.2));
    easeFactor = Math.max(1.3, Number((baseEase - 0.15).toFixed(2)));
    dueAt = now + Math.round(intervalDays * DAY_MS);
  } else if (quality === 3) {
    if (baseReps === 0) intervalDays = 1;
    else if (baseReps === 1) intervalDays = 4;
    else intervalDays = Math.max(1, Math.round(baseInterval * baseEase));
    reps = baseReps + 1;
    dueAt = now + intervalDays * DAY_MS;
  } else {
    if (baseReps === 0) intervalDays = 4;
    else if (baseReps === 1) intervalDays = 7;
    else intervalDays = Math.max(1, Math.round(baseInterval * baseEase * 1.3));
    reps = baseReps + 1;
    easeFactor = Number((baseEase + 0.15).toFixed(2));
    dueAt = now + intervalDays * DAY_MS;
  }

  const status: SrsCardState['status'] =
    reps >= 2 && intervalDays >= 6 ? 'mastered' : 'learning';

  return {
    status,
    reps,
    intervalDays,
    easeFactor,
    dueAt,
    lastReviewedAt: now,
    lapses,
  };
}

export function markForQuality(quality: 1 | 2 | 3 | 4, card: SrsCardState): ActiveBunpouMark {
  if (quality === 1 || quality === 2) return 'hard';
  if (card.status === 'mastered' || quality === 4) return 'learned';
  return 'learn';
}

export function formatIntervalId(intervalDays: number): string {
  if (intervalDays <= 0) return '10 mnt';
  if (intervalDays < 1) return `${Math.round(intervalDays * 24)} jam`;
  if (intervalDays < 30) return `${Math.round(intervalDays)} hari`;
  const months = Math.round(intervalDays / 30);
  return `${months} bln`;
}

export function previewGradeInterval(
  prev: SrsCardState | undefined,
  quality: 1 | 2 | 3 | 4,
): string {
  const next = gradeCard(prev, quality, 0);
  return formatIntervalId(next.intervalDays);
}

export function toggleMasteredCard(
  prev: SrsCardState | undefined,
  now = Date.now(),
): SrsCardState {
  if (prev?.status === 'mastered') {
    return {
      ...prev,
      status: 'learning',
      reps: 1,
      intervalDays: 1,
      dueAt: now + DAY_MS,
      lastReviewedAt: now,
    };
  }
  return {
    status: 'mastered',
    reps: Math.max(3, prev?.reps ?? 3),
    intervalDays: Math.max(14, prev?.intervalDays ?? 14),
    easeFactor: prev?.easeFactor ?? 2.5,
    dueAt: now + 14 * DAY_MS,
    lastReviewedAt: now,
    lapses: prev?.lapses ?? 0,
  };
}

export function isProgressKey(key: string | null): boolean {
  return key === PROGRESS_KEY;
}

export function isColorSchemeKey(key: string | null): boolean {
  return key === COLOR_SCHEME_KEY;
}

export function exportProgressJson(store: UserProgressStore): string {
  return JSON.stringify(store, null, 2);
}

export function parseImportedProgress(jsonText: string): UserProgressStore | null {
  try {
    const parsed = JSON.parse(jsonText) as Partial<UserProgressStore>;
    if (!parsed || parsed.version !== 1 || typeof parsed.cards !== 'object') {
      return null;
    }
    const cards = parsed.cards ?? {};
    const bookmarks = Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [];
    const marks = sanitizeMarks(parsed.marks, cards, bookmarks);
    const notes = sanitizeNotes(parsed.notes);
    const lastViewedId = typeof parsed.lastViewedId === 'string' ? parsed.lastViewedId : null;
    const today = todayDateKey();
    return {
      ...defaultProgress(),
      ...parsed,
      cards,
      marks,
      notes,
      encounteredIds: sanitizeEncounteredIds(
        parsed.encounteredIds,
        cards,
        marks,
        notes,
        lastViewedId,
      ),
      dailyFlashcard: sanitizeDailyFlashcard(parsed.dailyFlashcard, today),
      flashcardProfiles: sanitizeProfiles(parsed.flashcardProfiles),
      bookmarks,
      lastViewedId,
      completedLessons: Array.isArray(parsed.completedLessons)
        ? parsed.completedLessons
        : [],
      lastSession: sanitizeLastSession(parsed.lastSession),
    };
  } catch {
    return null;
  }
}

export function levelFromId(id: string): LevelId | null {
  if (id.startsWith('n5-')) return 'N5';
  if (id.startsWith('n4-')) return 'N4';
  if (id.startsWith('n3-')) return 'N3';
  if (id.startsWith('n2-')) return 'N2';
  if (id.startsWith('n1-')) return 'N1';
  return null;
}
