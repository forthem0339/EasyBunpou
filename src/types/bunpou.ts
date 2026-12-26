export type LevelId = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';

export type SourceDeck = 'soumatome' | 'mori' | 'minna';

export type ReconciliationStatus = 'merged' | 'soumatome-only' | 'mori-only' | 'single';

export interface RichSegment {
  text: string;
  bold?: boolean;
  italic?: boolean;
  strike?: boolean;
}

export interface SentenceToken {
  text: string;
  reading?: string;
  highlight?: boolean;
}

export interface ImmersionScene {
  id: string;
  tokens: SentenceToken[];
  plainText: string;
  translation: RichSegment[];
  picture: string;
  audio: string;
  sourceAnime: string;
  fromDeck: SourceDeck;
  moriIdx?: number;
}

export interface TextbookExample {
  id: string;
  tokens: SentenceToken[];
  plainText: string;
  translation: RichSegment[];
  audio: string;
  fromDeck: SourceDeck;
  moriIdx?: number;
}

export interface MoriConnection {
  tag: string;
  pattern: RichSegment[];
  example: string;
  exampleIsNote?: boolean;
}

export interface MoriComparisonRow {
  key: string;
  desc: string;
  isCurrent?: boolean;
  isNote?: boolean;
}

export interface MoriDetail {
  meaningLead: RichSegment[] | null;
  nuanceNote: RichSegment[] | null;
  keyPoints: RichSegment[][];
  connections: MoriConnection[];
  variations: { key: string; desc: string }[];
  comparisons: MoriComparisonRow[];
  caution: RichSegment[] | null;
}

export interface MoriSense {
  moriNid: number;
  moriIdx: number;
  title: string;
  variants: string[];
  meaning: RichSegment[];
  meaningPlain: string;
  formulaLines: RichSegment[][];
  nuancePoints: RichSegment[][];
  caution: RichSegment[] | null;
  detail: MoriDetail | null;
  sceneIds: string[];
  exampleIds: string[];
}

export interface SoumatomeNotes {
  nid: number;
  title: string;
  lokasi: string;
  meaning: RichSegment[];
  meaningPlain: string;
  formulaLines: RichSegment[][];
  nuancePoints: RichSegment[][];
  caution: RichSegment[] | null;
}

export interface CrossLevelRef {
  id: string;
  level: LevelId;
  grammar: string;
  senseTag?: string;
}

export interface GrammarEntry {
  id: string;
  level: LevelId;
  order: number;
  grammar: string;
  variants: string[];
  senseTag?: string;
  lokasi: string;
  sources: SourceDeck[];
  reconciliationStatus: ReconciliationStatus;
  meaning: RichSegment[];
  meaningPlain: string;
  formulaLines: RichSegment[][];
  nuancePoints: RichSegment[][];
  caution: RichSegment[] | null;
  immersionScenes: ImmersionScene[];
  examples: TextbookExample[];
  soumatomeNotes: SoumatomeNotes | null;
  moriSenses: MoriSense[];
  crossLevelRefs: CrossLevelRef[];
}

export interface GrammarIndexItem {
  id: string;
  level: LevelId;
  order: number;
  grammar: string;
  variants: string[];
  senseTag?: string;
  lokasi: string;
  sources: SourceDeck[];
  reconciliationStatus: ReconciliationStatus;
  meaningPlain: string;
  sceneCount: number;
  exampleCount: number;
  moriSenseCount: number;
  searchKey: string;
}

export interface IndexFile {
  generatedAt: string;
  totalCount: number;
  countsByLevel: Record<LevelId, number>;
  n3Summary: {
    soumatomeOriginal: number;
    moriOriginal: number;
    mergedGroups: number;
    moriAbsorbed: number;
    soumatomeOnly: number;
    moriOnly: number;
    unifiedTotal: number;
  };
  items: GrammarIndexItem[];
}

export interface N3MergedRecord {
  id: string;
  grammar: string;
  senseTag?: string;
  umbrella: boolean;
  soumatomeNid: number;
  soumatomeTitle: string;
  lokasi: string;
  moriEntries: {
    nid: number;
    moriIdx: number;
    title: string;
    meaningPlain: string;
  }[];
  sceneCount: number;
  exampleCount: number;
}

export interface N3SingleRecord {
  id: string;
  grammar: string;
  senseTag?: string;
  lokasi: string;
  moriIdx?: number;
  meaningPlain: string;
  sceneCount: number;
  exampleCount: number;
}

export interface N3ReconciliationData {
  summary: IndexFile['n3Summary'];
  merged: N3MergedRecord[];
  soumatomeOnly: N3SingleRecord[];
  moriOnly: N3SingleRecord[];
}

export type MasteryStatus = 'new' | 'learning' | 'mastered';

export interface SrsCardState {
  status: MasteryStatus;
  reps: number;
  intervalDays: number;
  easeFactor: number;
  dueAt: number;
  lastReviewedAt: number;
  lapses: number;
}

export type ThemePreference = 'system' | 'light' | 'dark';

export interface UserSettings {
  theme: ThemePreference;
  showFurigana: boolean;
  autoPlayAudio: boolean;
  dailyGoalXp: number;
  dailyReminderEnabled: boolean;
  dailyReminderTime: string;
}

export type DailyFocusMode = 'free' | 'mark';

export interface DailyFlashcardState {
  focusMode: DailyFocusMode;
  focusMarks: ActiveBunpouMark[];
  frontMode: FlashcardFrontMode;
  showPicture: boolean;
  shuffle: boolean;
  date: string | null;
  reviewedIdsToday: string[];
  xpAwardedToday: number;
}

export type AppViewId = 'learn' | 'flashcard' | 'catalog' | 'mindmap' | 'n3-map' | 'priority' | 'verbs' | 'profile';
export type PriorityTierId = 'high' | 'medium' | 'recommended' | 'low';
export type FlashcardScope = 'ALL' | LevelId | 'DUE' | 'BOOKMARKED';
export type N3SourceFilterId = 'all' | 'merged' | 'soumatome-only' | 'mori-only';
export type FlashcardFrontMode = 'sentence' | 'grammar';
export type N3MapTabId = 'merged' | 'soumatome' | 'mori';

export type BunpouMark = 'unmarked' | 'learn' | 'learned' | 'hard';
export type ActiveBunpouMark = Exclude<BunpouMark, 'unmarked'>;

export interface FlashcardProfile {
  id: string;
  name: string;
  description: string;
  levels: LevelId[];
  selectedIds: string[];
  frontMode: FlashcardFrontMode;
  showPicture: boolean;
  shuffle: boolean;
  currentCardId: string | null;
  reviewedIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface FlashcardSessionState {
  scope: FlashcardScope;
  n3Filter: N3SourceFilterId;
  frontMode: FlashcardFrontMode;
  showPicture: boolean;
  currentCardId: string | null;
  scopedLessonId: string | null;
  activeProfileId: string | null;
}

export interface LastSessionState {
  activeView: AppViewId;
  catalogLevelFilter: LevelId | 'ALL';
  n3MapTab: N3MapTabId;
  priorityLevel: LevelId;
  mindMapFocusId: string | null;
  flashcard: FlashcardSessionState;
}

export interface UserProgressStore {
  version: 1;
  cards: Record<string, SrsCardState>;
  marks: Record<string, ActiveBunpouMark>;
  notes: Record<string, string>;
  encounteredIds: string[];
  dailyFlashcard: DailyFlashcardState;
  flashcardProfiles: FlashcardProfile[];
  bookmarks: string[];
  lastViewedId: string | null;
  lastLevel: LevelId | 'ALL';
  streakDays: number;
  lastStudyDate: string | null;
  reviewsToday: number;
  reviewsDate: string | null;
  xpTotal: number;
  xpToday: number;
  xpDate: string | null;
  completedLessons: string[];
  lastSession: LastSessionState;
}

export interface MindMapNodeInfo {
  id: string;
  role: string;
  relationLabel: string;
  diffNote: string;
}

export interface MindMapCluster {
  id: string;
  title: string;
  shortTitle: string;
  tone: 'green' | 'blue' | 'teal' | 'amber';
  summary: string;
  keyDifferences: string[];
  nodes: MindMapNodeInfo[];
}

export interface MindMapEdge {
  from: string;
  to: string;
  clusterId: string;
  relationLabel: string;
}

export interface MindMapData {
  generatedAt: string;
  clusterCount: number;
  connectedGrammarCount: number;
  clusters: MindMapCluster[];
  nodeToClusters: Record<string, string[]>;
  edges: MindMapEdge[];
}

export interface PathLessonNode {
  id: string;
  unitId: string;
  level: LevelId;
  indexInUnit: number;
  title: string;
  subtitle: string;
  items: GrammarIndexItem[];
}

export interface PathUnit {
  id: string;
  level: LevelId;
  unitNumber: number;
  title: string;
  description: string;
  tone: 'green' | 'blue' | 'teal' | 'amber';
  items: GrammarIndexItem[];
  lessons: PathLessonNode[];
}

export interface ExerciseClozeSegment {
  text: string;
  reading?: string;
  blank?: boolean;
}

export interface VerifiedClozeQuestion {
  kind: 'form-cloze' | 'phrase-cloze';
  prompt: string;
  sentence: {
    plainText: string;
    segments: ExerciseClozeSegment[];
    translation: RichSegment[];
    audio?: string;
    picture?: string;
  };
  answer: string;
  options: string[];
  explanation: string;
}

export interface VerifiedMeaningQuestion {
  kind: 'meaning-choice';
  prompt: string;
  grammarLabel: string;
  sentence: {
    plainText: string;
    tokens: SentenceToken[];
    translation: RichSegment[];
    audio?: string;
    picture?: string;
  } | null;
  answer: string;
  options: string[];
  explanation: string;
}

export interface EntryExerciseBundle {
  primary: VerifiedClozeQuestion | null;
  meaning: VerifiedMeaningQuestion;
}

export interface ExerciseBankData {
  generatedAt: string;
  totalEntries: number;
  byId: Record<string, EntryExerciseBundle>;
}

export interface PriorityEntryInfo {
  tier: PriorityTierId;
  cue: string;
}

export interface PriorityLevelCounts {
  high: number;
  medium: number;
  recommended: number;
  low: number;
  total: number;
}

export interface PriorityMapData {
  generatedAt: string;
  totalCount: number;
  sources: string[];
  countsByLevel: Record<LevelId, PriorityLevelCounts>;
  entries: Record<string, PriorityEntryInfo>;
}
