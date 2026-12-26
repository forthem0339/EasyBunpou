import type {
  ConjugatedForm,
  VerbCardStat,
  VerbEntry,
  VerbGroup,
  VerbIrregularType,
  VerbLevel,
  VerbTransitivity,
  VerbUserStore,
} from '../types/verbs.ts';

const VERB_STORE_KEY = 'easybunpou-verbs-v1';

const VALID_GROUPS: VerbGroup[] = ['godan', 'ichidan', 'suru', 'kuru'];
const VALID_IRREGULARS: VerbIrregularType[] = [
  'none',
  'iku',
  'aru',
  'tou',
  'honorific-ru',
  'kureru',
];
const VALID_TRANSITIVITY: VerbTransitivity[] = ['transitive', 'intransitive', 'both'];
const VALID_LEVELS: VerbLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1', 'custom'];

export function defaultVerbStore(): VerbUserStore {
  return {
    version: 1,
    customVerbs: [],
    stats: {},
  };
}

function sanitizeVerbEntry(raw: unknown): VerbEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<VerbEntry>;
  if (
    typeof obj.id !== 'string' ||
    typeof obj.kanji !== 'string' ||
    typeof obj.reading !== 'string' ||
    typeof obj.meaning !== 'string'
  ) {
    return null;
  }

  const kanji = obj.kanji.trim();
  const reading = obj.reading.trim();
  const meaning = obj.meaning.trim();
  if (!kanji || !reading || !meaning) return null;

  return {
    id: obj.id,
    kanji,
    reading,
    meaning,
    meaningPassive:
      typeof obj.meaningPassive === 'string' && obj.meaningPassive.trim()
        ? obj.meaningPassive.trim()
        : undefined,
    group: VALID_GROUPS.includes(obj.group as VerbGroup)
      ? (obj.group as VerbGroup)
      : 'godan',
    level: VALID_LEVELS.includes(obj.level as VerbLevel)
      ? (obj.level as VerbLevel)
      : 'custom',
    irregular: VALID_IRREGULARS.includes(obj.irregular as VerbIrregularType)
      ? (obj.irregular as VerbIrregularType)
      : 'none',
    transitivity: VALID_TRANSITIVITY.includes(obj.transitivity as VerbTransitivity)
      ? (obj.transitivity as VerbTransitivity)
      : 'both',
    godanRuLikeIchidan: Boolean(obj.godanRuLikeIchidan),
    isCustom: true,
  };
}

function sanitizeStats(raw: unknown): Record<string, VerbCardStat> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, VerbCardStat> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!val || typeof val !== 'object') continue;
    const s = val as Partial<VerbCardStat>;
    out[key] = {
      hits: typeof s.hits === 'number' && s.hits >= 0 ? s.hits : 0,
      misses: typeof s.misses === 'number' && s.misses >= 0 ? s.misses : 0,
      streak: typeof s.streak === 'number' && s.streak >= 0 ? s.streak : 0,
      weight: typeof s.weight === 'number' && s.weight > 0 ? Math.min(20, s.weight) : 1,
      lastSeenAt: typeof s.lastSeenAt === 'number' ? s.lastSeenAt : 0,
    };
  }
  return out;
}

export function loadVerbStore(): VerbUserStore {
  try {
    const raw = localStorage.getItem(VERB_STORE_KEY);
    if (!raw) return defaultVerbStore();
    const parsed = JSON.parse(raw) as Partial<VerbUserStore>;
    const customVerbs = Array.isArray(parsed.customVerbs)
      ? parsed.customVerbs
          .map(sanitizeVerbEntry)
          .filter((v): v is VerbEntry => v !== null)
      : [];
    return {
      version: 1,
      customVerbs,
      stats: sanitizeStats(parsed.stats),
    };
  } catch {
    return defaultVerbStore();
  }
}

export function saveVerbStore(store: VerbUserStore): void {
  try {
    localStorage.setItem(VERB_STORE_KEY, JSON.stringify(store));
  } catch {
    // Ignore quota errors
  }
}

export function addCustomVerb(
  store: VerbUserStore,
  entry: Omit<VerbEntry, 'id' | 'isCustom'>,
): { store: VerbUserStore; verb: VerbEntry } {
  const verb: VerbEntry = {
    ...entry,
    id: `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    isCustom: true,
  };
  const next: VerbUserStore = {
    ...store,
    customVerbs: [verb, ...store.customVerbs],
  };
  saveVerbStore(next);
  return { store: next, verb };
}

export function updateCustomVerb(
  store: VerbUserStore,
  verb: VerbEntry,
): VerbUserStore {
  const next: VerbUserStore = {
    ...store,
    customVerbs: store.customVerbs.map((v) =>
      v.id === verb.id ? { ...verb, isCustom: true } : v,
    ),
  };
  saveVerbStore(next);
  return next;
}

export function deleteCustomVerb(
  store: VerbUserStore,
  verbId: string,
): VerbUserStore {
  const nextStats: Record<string, VerbCardStat> = {};
  for (const [k, v] of Object.entries(store.stats)) {
    if (!k.startsWith(`${verbId}::`)) {
      nextStats[k] = v;
    }
  }
  const next: VerbUserStore = {
    ...store,
    customVerbs: store.customVerbs.filter((v) => v.id !== verbId),
    stats: nextStats,
  };
  saveVerbStore(next);
  return next;
}

export function recordVerbCardResult(
  store: VerbUserStore,
  cardKey: string,
  remembered: boolean,
  now = Date.now(),
): VerbUserStore {
  const prev = store.stats[cardKey] ?? {
    hits: 0,
    misses: 0,
    streak: 0,
    weight: 1,
    lastSeenAt: 0,
  };

  const nextStat: VerbCardStat = remembered
    ? {
        hits: prev.hits + 1,
        misses: prev.misses,
        streak: prev.streak + 1,
        weight: Math.max(0.2, Number((prev.weight * 0.55).toFixed(2))),
        lastSeenAt: now,
      }
    : {
        hits: prev.hits,
        misses: prev.misses + 1,
        streak: 0,
        weight: Math.min(12, Number((prev.weight * 2 + 1.5).toFixed(2))),
        lastSeenAt: now,
      };

  const next: VerbUserStore = {
    ...store,
    stats: {
      ...store.stats,
      [cardKey]: nextStat,
    },
  };
  saveVerbStore(next);
  return next;
}

export function pickWeightedCard(
  pool: ConjugatedForm[],
  stats: Record<string, VerbCardStat>,
  recentKeys: string[] = [],
  sessionBoost: Record<string, number> = {},
): ConjugatedForm | null {
  if (pool.length === 0) return null;
  if (pool.length === 1) return pool[0];

  const recentSet = new Set(recentKeys.slice(-2));
  const candidates = pool.filter((item) => !recentSet.has(item.key));
  const effectivePool = candidates.length > 0 ? candidates : pool;

  let totalWeight = 0;
  const weights = effectivePool.map((item) => {
    const base = stats[item.key]?.weight ?? 1;
    const boost = sessionBoost[item.key] ?? 0;
    const w = Math.max(0.15, base + boost);
    totalWeight += w;
    return w;
  });

  let roll = Math.random() * totalWeight;
  for (let i = 0; i < effectivePool.length; i++) {
    roll -= weights[i];
    if (roll <= 0) {
      return effectivePool[i];
    }
  }
  return effectivePool[effectivePool.length - 1];
}
