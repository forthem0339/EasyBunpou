import type {
  ExerciseBankData,
  GrammarEntry,
  IndexFile,
  LevelId,
  MindMapData,
  N3ReconciliationData,
  PriorityMapData,
} from '../types/bunpou';

const BASE_URL = import.meta.env.BASE_URL.endsWith('/')
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;
const MEDIA_BASE_URL = (import.meta.env.VITE_MEDIA_BASE_URL as string | undefined)?.replace(/\/+$/, '');

let indexCache: IndexFile | null = null;
const levelCache = new Map<LevelId, GrammarEntry[]>();
let reconCache: N3ReconciliationData | null = null;
let mindMapCache: MindMapData | null = null;
let exerciseBankCache: ExerciseBankData | null = null;
let priorityMapCache: PriorityMapData | null = null;

export async function loadIndex(): Promise<IndexFile> {
  if (indexCache) return indexCache;
  const res = await fetch(`${BASE_URL}data/index.json`);
  if (!res.ok) throw new Error(`Gagal memuat indeks (${res.status})`);
  indexCache = (await res.json()) as IndexFile;
  return indexCache;
}

export async function loadLevelEntries(level: LevelId): Promise<GrammarEntry[]> {
  const existing = levelCache.get(level);
  if (existing) return existing;
  const res = await fetch(`${BASE_URL}data/levels/${level.toLowerCase()}.json`);
  if (!res.ok) throw new Error(`Gagal memuat materi ${level} (${res.status})`);
  const data = (await res.json()) as GrammarEntry[];
  levelCache.set(level, data);
  return data;
}

export async function loadAllLevelEntries(): Promise<GrammarEntry[]> {
  const levels: LevelId[] = ['N5', 'N4', 'N3', 'N2', 'N1'];
  const lists = await Promise.all(levels.map((l) => loadLevelEntries(l)));
  return lists.flat();
}

export async function loadN3Reconciliation(): Promise<N3ReconciliationData> {
  if (reconCache) return reconCache;
  const res = await fetch(`${BASE_URL}data/n3-reconciliation.json`);
  if (!res.ok) throw new Error(`Gagal memuat peta N3 (${res.status})`);
  reconCache = (await res.json()) as N3ReconciliationData;
  return reconCache;
}

export async function loadMindMap(): Promise<MindMapData> {
  if (mindMapCache) return mindMapCache;
  const res = await fetch(`${BASE_URL}data/mindmap.json`);
  if (!res.ok) throw new Error(`Gagal memuat mind map (${res.status})`);
  mindMapCache = (await res.json()) as MindMapData;
  return mindMapCache;
}

export async function loadExerciseBank(): Promise<ExerciseBankData> {
  if (exerciseBankCache) return exerciseBankCache;
  const res = await fetch(`${BASE_URL}data/exercises.json`);
  if (!res.ok) throw new Error(`Gagal memuat bank latihan (${res.status})`);
  exerciseBankCache = (await res.json()) as ExerciseBankData;
  return exerciseBankCache;
}

export async function loadPriorityMap(): Promise<PriorityMapData> {
  if (priorityMapCache) return priorityMapCache;
  const res = await fetch(`${BASE_URL}data/priority.json`);
  if (!res.ok) throw new Error(`Gagal memuat peta prioritas JLPT (${res.status})`);
  priorityMapCache = (await res.json()) as PriorityMapData;
  return priorityMapCache;
}

export function mediaUrl(filename: string): string {
  const encoded = encodeURIComponent(filename);
  if (MEDIA_BASE_URL) return `${MEDIA_BASE_URL}/${encoded}`;
  return `${BASE_URL}media/${encoded}`;
}
