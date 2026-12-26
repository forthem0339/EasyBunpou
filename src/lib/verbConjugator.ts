import type {
  ConjugatedForm,
  FormCategory,
  MorphClass,
  MorphemePart,
  RubyToken,
  RuleId,
  VerbEntry,
  VerbGroup,
  VerbIrregularType,
  VerbTransitivity,
} from '../types/verbs.ts';
import { composeIndonesianMeaning } from './verbMeaningId.ts';

export const MAX_CONJUGATION_LAYERS = 4;

interface MorphState {
  kanji: string;
  reading: string;
  morphClass: MorphClass;
  irregular: VerbIrregularType;
  transitivity: VerbTransitivity;
  isNegated: boolean;
  isPast: boolean;
  hasVoice: boolean;
  hasPhase: boolean;
  hasAspect: boolean;
  hasDesire: boolean;
  hasSou: boolean;
  hasKeigo: boolean;
  lastSlot: number;
  layers: number;
  ruleIds: RuleId[];
  breakdown: MorphemePart[];
  altKanji?: string;
  altReading?: string;
}

export interface RuleDefinition {
  id: RuleId;
  label: string;
  shortTag: string;
  category: FormCategory;
  slotOrder: number;
  accepts: MorphClass[];
  resultClass: MorphClass;
  countsAsLayer: boolean;
  canApply: (state: MorphState, verb: VerbEntry) => boolean;
  apply: (state: MorphState, verb: VerbEntry) => MorphState | null;
}

export type RuleMeta = Pick<
  RuleDefinition,
  'id' | 'label' | 'shortTag' | 'category' | 'slotOrder' | 'accepts' | 'resultClass'
>;

const GODAN_A: Record<string, string> = {
  う: 'わ',
  く: 'か',
  ぐ: 'が',
  す: 'さ',
  つ: 'た',
  ぬ: 'な',
  ぶ: 'ば',
  む: 'ま',
  る: 'ら',
};

const GODAN_I: Record<string, string> = {
  う: 'い',
  く: 'き',
  ぐ: 'ぎ',
  す: 'し',
  つ: 'ち',
  ぬ: 'に',
  ぶ: 'び',
  む: 'み',
  る: 'り',
};

const GODAN_E: Record<string, string> = {
  う: 'え',
  く: 'け',
  ぐ: 'げ',
  す: 'せ',
  つ: 'て',
  ぬ: 'ね',
  ぶ: 'べ',
  む: 'め',
  る: 'れ',
};

const GODAN_O: Record<string, string> = {
  う: 'お',
  く: 'こ',
  ぐ: 'ご',
  す: 'そ',
  つ: 'と',
  ぬ: 'の',
  ぶ: 'ぼ',
  む: 'も',
  る: 'ろ',
};

const GODAN_TE: Record<string, string> = {
  う: 'って',
  つ: 'って',
  る: 'って',
  む: 'んで',
  ぶ: 'んで',
  ぬ: 'んで',
  く: 'いて',
  ぐ: 'いで',
  す: 'して',
};

const GODAN_TA: Record<string, string> = {
  う: 'った',
  つ: 'った',
  る: 'った',
  む: 'んだ',
  ぶ: 'んだ',
  ぬ: 'んだ',
  く: 'いた',
  ぐ: 'いだ',
  す: 'した',
};

function isKanjiChar(ch: string): boolean {
  const code = ch.codePointAt(0) ?? 0;
  return (
    (code >= 0x4e00 && code <= 0x9fff) ||
    (code >= 0x3400 && code <= 0x4dbf) ||
    ch === '々' ||
    ch === 'ヶ'
  );
}

/**
 * Replaces the tail morpheme's kanji and reading endings while keeping
 * `breakdown` concatenation strictly equal to the full surface form.
 */
function mutateTail(
  breakdown: MorphemePart[],
  dropKanji: number,
  addKanji: string,
  dropReading: number,
  addReading: string,
): MorphemePart[] {
  const next = breakdown.map((part) => ({ ...part }));
  const tail = next[next.length - 1];
  const baseK = dropKanji > 0 ? tail.kanji.slice(0, -dropKanji) : tail.kanji;
  const baseR = dropReading > 0 ? tail.reading.slice(0, -dropReading) : tail.reading;
  tail.kanji = baseK + addKanji;
  tail.reading = baseR + addReading;
  if (tail.kanji === '' && tail.reading === '' && next.length > 1) {
    next.pop();
  }
  return next;
}

function appendSuffix(
  state: MorphState,
  breakdown: MorphemePart[],
  suffixKanji: string,
  suffixReading: string,
  ruleId: RuleId,
  label: string,
  resultClass: MorphClass,
  patch: Partial<MorphState> = {},
): MorphState {
  const nextBreakdown: MorphemePart[] = [
    ...breakdown,
    {
      kanji: suffixKanji,
      reading: suffixReading,
      role: 'suffix',
      ruleId,
      label,
      resultClass,
    },
  ];

  return {
    ...state,
    kanji: nextBreakdown.map((p) => p.kanji).join(''),
    reading: nextBreakdown.map((p) => p.reading).join(''),
    morphClass: resultClass,
    irregular: patch.irregular ?? 'none',
    lastSlot: patch.lastSlot ?? state.lastSlot,
    layers: state.layers + 1,
    ruleIds: [...state.ruleIds, ruleId],
    breakdown: nextBreakdown,
    altKanji: patch.altKanji,
    altReading: patch.altReading,
    isNegated: patch.isNegated ?? state.isNegated,
    isPast: patch.isPast ?? state.isPast,
    hasVoice: patch.hasVoice ?? state.hasVoice,
    hasPhase: patch.hasPhase ?? state.hasPhase,
    hasAspect: patch.hasAspect ?? state.hasAspect,
    hasDesire: patch.hasDesire ?? state.hasDesire,
    hasSou: patch.hasSou ?? state.hasSou,
    hasKeigo: patch.hasKeigo ?? state.hasKeigo,
  };
}

/**
 * Extracts a stem transformation for verbs (godan, ichidan, suru, kuru).
 */
function transformVerbStem(
  state: MorphState,
  stemType: 'a' | 'i' | 'e' | 'o' | 'te' | 'ta' | 'dict' | 'suru_se',
): { breakdown: MorphemePart[]; lastChar: string } | null {
  const tail = state.breakdown[state.breakdown.length - 1];
  const k = tail.kanji;
  const r = tail.reading;

  if (state.morphClass === 'ichidan') {
    if (!k.endsWith('る') || !r.endsWith('る')) return null;
    if (stemType === 'dict') {
      return { breakdown: state.breakdown, lastChar: 'る' };
    }
    return {
      breakdown: mutateTail(state.breakdown, 1, '', 1, ''),
      lastChar: 'る',
    };
  }

  if (state.morphClass === 'suru') {
    if (!k.endsWith('する') || !r.endsWith('する')) return null;
    if (stemType === 'dict') {
      return { breakdown: state.breakdown, lastChar: 'する' };
    }
    if (stemType === 'a' || stemType === 'i') {
      return {
        breakdown: mutateTail(state.breakdown, 2, 'し', 2, 'し'),
        lastChar: 'する',
      };
    }
    if (stemType === 'e') {
      return {
        breakdown: mutateTail(state.breakdown, 2, 'すれ', 2, 'すれ'),
        lastChar: 'する',
      };
    }
    if (stemType === 'o') {
      return {
        breakdown: mutateTail(state.breakdown, 2, 'しよ', 2, 'しよ'),
        lastChar: 'する',
      };
    }
    if (stemType === 'te') {
      return {
        breakdown: mutateTail(state.breakdown, 2, 'し', 2, 'し'),
        lastChar: 'する',
      };
    }
    if (stemType === 'ta') {
      return {
        breakdown: mutateTail(state.breakdown, 2, 'し', 2, 'し'),
        lastChar: 'する',
      };
    }
    if (stemType === 'suru_se') {
      return {
        breakdown: mutateTail(state.breakdown, 2, 'せ', 2, 'せ'),
        lastChar: 'する',
      };
    }
  }

  if (state.morphClass === 'kuru') {
    const usesKanji = k.endsWith('来る');
    if (!usesKanji && !k.endsWith('くる')) return null;
    if (!r.endsWith('くる')) return null;
    if (stemType === 'dict') {
      return { breakdown: state.breakdown, lastChar: '来る' };
    }
    const stemK = usesKanji ? '来' : undefined;
    if (stemType === 'a' || stemType === 'o') {
      return {
        breakdown: mutateTail(state.breakdown, 2, stemK ?? 'こ', 2, 'こ'),
        lastChar: '来る',
      };
    }
    if (stemType === 'i' || stemType === 'te' || stemType === 'ta') {
      return {
        breakdown: mutateTail(state.breakdown, 2, stemK ?? 'き', 2, 'き'),
        lastChar: '来る',
      };
    }
    if (stemType === 'e') {
      return {
        breakdown: mutateTail(state.breakdown, 2, (stemK ?? 'く') + 'れ', 2, 'くれ'),
        lastChar: '来る',
      };
    }
  }

  if (state.morphClass === 'godan') {
    const lastK = k.slice(-1);
    const lastR = r.slice(-1);
    if (!GODAN_A[lastR]) return null;
    if (stemType === 'dict') {
      return { breakdown: state.breakdown, lastChar: lastR };
    }

    if (state.irregular === 'honorific-ru' && stemType === 'i') {
      return {
        breakdown: mutateTail(state.breakdown, 1, 'い', 1, 'い'),
        lastChar: lastR,
      };
    }

    if (stemType === 'a') {
      const rep = GODAN_A[lastR];
      return {
        breakdown: mutateTail(state.breakdown, 1, rep, 1, rep),
        lastChar: lastR,
      };
    }
    if (stemType === 'i') {
      const rep = GODAN_I[lastR];
      return {
        breakdown: mutateTail(state.breakdown, 1, rep, 1, rep),
        lastChar: lastR,
      };
    }
    if (stemType === 'e') {
      const rep = GODAN_E[lastR];
      return {
        breakdown: mutateTail(state.breakdown, 1, rep, 1, rep),
        lastChar: lastR,
      };
    }
    if (stemType === 'o') {
      const rep = GODAN_O[lastR];
      return {
        breakdown: mutateTail(state.breakdown, 1, rep, 1, rep),
        lastChar: lastR,
      };
    }
    if (stemType === 'te') {
      if (state.irregular === 'iku') {
        return {
          breakdown: mutateTail(state.breakdown, 1, 'っ', 1, 'っ'),
          lastChar: lastR,
        };
      }
      if (state.irregular === 'tou') {
        return {
          breakdown: mutateTail(state.breakdown, 1, 'う', 1, 'う'),
          lastChar: lastR,
        };
      }
      const teFull = GODAN_TE[lastR];
      const stemOnly = teFull.slice(0, -1);
      return {
        breakdown: mutateTail(
          state.breakdown,
          lastK === lastR ? 1 : 1,
          stemOnly,
          1,
          stemOnly,
        ),
        lastChar: lastR,
      };
    }
    if (stemType === 'ta') {
      if (state.irregular === 'iku') {
        return {
          breakdown: mutateTail(state.breakdown, 1, 'っ', 1, 'っ'),
          lastChar: lastR,
        };
      }
      if (state.irregular === 'tou') {
        return {
          breakdown: mutateTail(state.breakdown, 1, 'う', 1, 'う'),
          lastChar: lastR,
        };
      }
      const taFull = GODAN_TA[lastR];
      const stemOnly = taFull.slice(0, -1);
      return {
        breakdown: mutateTail(state.breakdown, 1, stemOnly, 1, stemOnly),
        lastChar: lastR,
      };
    }
  }

  return null;
}

function getTeSuffixChar(state: MorphState): 'て' | 'で' {
  if (state.morphClass !== 'godan') return 'て';
  if (state.irregular === 'iku' || state.irregular === 'tou') return 'て';
  const lastR = state.reading.slice(-1);
  return GODAN_TE[lastR]?.endsWith('で') ? 'で' : 'て';
}

function getTaSuffixChar(state: MorphState): 'た' | 'だ' {
  if (state.morphClass !== 'godan') return 'た';
  if (state.irregular === 'iku' || state.irregular === 'tou') return 'た';
  const lastR = state.reading.slice(-1);
  return GODAN_TA[lastR]?.endsWith('だ') ? 'だ' : 'た';
}

function getTeBase(state: MorphState): { breakdown: MorphemePart[]; teChar: 'て' | 'で' } | null {
  const stem = transformVerbStem(state, 'te');
  if (!stem) return null;
  return { breakdown: stem.breakdown, teChar: getTeSuffixChar(state) };
}

function applyKuruSpecialVoice(
  state: MorphState,
  ruleId: RuleId,
  label: string,
  kanjiSuffix: string,
  readingSuffix: string,
): MorphState {
  const tail = state.breakdown[state.breakdown.length - 1];
  const usesKanji = tail.kanji.endsWith('来る');
  const nextBreakdown = mutateTail(
    state.breakdown,
    2,
    usesKanji ? '来' : 'こ',
    2,
    'こ',
  );
  return appendSuffix(
    state,
    nextBreakdown,
    kanjiSuffix,
    readingSuffix,
    ruleId,
    label,
    'ichidan',
    { lastSlot: 10, hasVoice: true },
  );
}

function resolveKeigoSurface(
  verb: VerbEntry,
  kind: 'sonkeigo' | 'kenjougo',
): {
  kanji: string;
  reading: string;
  resultClass: MorphClass;
  irregular: VerbIrregularType;
  label: string;
} {
  const override = verb.keigoOverride?.[kind];
  if (override) {
    const isSuru = override.kanji.endsWith('する');
    const isDa = override.kanji.endsWith('だ');
    const isHonorificRu =
      override.kanji.endsWith('いらっしゃる') ||
      override.kanji.endsWith('くださる') ||
      override.kanji.endsWith('おっしゃる') ||
      override.kanji.endsWith('なさる');
    const resultClass: MorphClass = isDa
      ? 'terminal'
      : isSuru
        ? 'suru'
        : override.kanji.endsWith('あげる') || override.kanji.endsWith('える') || override.kanji.endsWith('られる')
          ? 'ichidan'
          : 'godan';
    return {
      kanji: override.kanji,
      reading: override.reading,
      resultClass,
      irregular: isHonorificRu ? 'honorific-ru' : 'none',
      label: kind === 'sonkeigo' ? 'Sonkeigo (Hormat)' : 'Kenjougo (Rendah hati)',
    };
  }

  if (verb.group === 'suru' && verb.kanji.length > 2) {
    const nounK = verb.kanji.slice(0, -2);
    const nounR = verb.reading.slice(0, -2);
    if (kind === 'sonkeigo') {
      return {
        kanji: `ご${nounK}になる`,
        reading: `ご${nounR}になる`,
        resultClass: 'godan',
        irregular: 'none',
        label: 'Sonkeigo (ご〜になる)',
      };
    }
    return {
      kanji: `ご${nounK}する`,
      reading: `ご${nounR}する`,
      resultClass: 'suru',
      irregular: 'none',
      label: 'Kenjougo (ご〜する)',
    };
  }

  // Compute masu-stem for general verbs
  const baseState = createInitialState(verb);
  const stem = transformVerbStem(baseState, 'i');
  const stemK = stem ? stem.breakdown.map((p) => p.kanji).join('') : verb.kanji;
  const stemR = stem ? stem.breakdown.map((p) => p.reading).join('') : verb.reading;

  // 1-mora ichidan stems (寝る, 出る, 着る, 見る) avoid お〜になる
  if (verb.group === 'ichidan' && stemR.length <= 1) {
    if (kind === 'sonkeigo') {
      return {
        kanji: `${stemK}られる`,
        reading: `${stemR}られる`,
        resultClass: 'ichidan',
        irregular: 'none',
        label: 'Sonkeigo (〜られる)',
      };
    }
    const te = getTeBase(baseState);
    const teK = te ? te.breakdown.map((p) => p.kanji).join('') + te.teChar : verb.kanji;
    const teR = te ? te.breakdown.map((p) => p.reading).join('') + te.teChar : verb.reading;
    return {
      kanji: `${teK}いただく`,
      reading: `${teR}いただく`,
      resultClass: 'godan',
      irregular: 'none',
      label: 'Kenjougo (〜ていただく)',
    };
  }

  if (kind === 'sonkeigo') {
    return {
      kanji: `お${stemK}になる`,
      reading: `お${stemR}になる`,
      resultClass: 'godan',
      irregular: 'none',
      label: 'Sonkeigo (お〜になる)',
    };
  }

  return {
    kanji: `お${stemK}する`,
    reading: `お${stemR}する`,
    resultClass: 'suru',
    irregular: 'none',
    label: 'Kenjougo (お〜する)',
  };
}

function createInitialState(verb: VerbEntry): MorphState {
  return {
    kanji: verb.kanji,
    reading: verb.reading,
    morphClass: verb.group,
    irregular: verb.irregular ?? 'none',
    transitivity: verb.transitivity ?? 'both',
    isNegated: false,
    isPast: false,
    hasVoice: false,
    hasPhase: false,
    hasAspect: false,
    hasDesire: false,
    hasSou: false,
    hasKeigo: verb.irregular === 'honorific-ru',
    lastSlot: 0,
    layers: 0,
    ruleIds: [],
    breakdown: [
      {
        kanji: verb.kanji,
        reading: verb.reading,
        role: 'stem',
        label: 'Kata dasar',
        resultClass: verb.group,
      },
    ],
  };
}

const ALL_VERBS: MorphClass[] = ['godan', 'ichidan', 'suru', 'kuru'];

export const CONJUGATION_RULES: Record<RuleId, RuleDefinition> = {
  dictionary: {
    id: 'dictionary',
    label: 'Bentuk Kamus',
    shortTag: 'Kamus',
    category: 'basic',
    slotOrder: 0,
    accepts: ALL_VERBS,
    resultClass: 'terminal',
    countsAsLayer: false,
    canApply: (s) => s.layers === 0,
    apply: (s) => ({
      ...s,
      ruleIds: ['dictionary'],
    }),
  },

  potential: {
    id: 'potential',
    label: 'Potensial (Bisa)',
    shortTag: 'Potensial',
    category: 'voice',
    slotOrder: 10,
    accepts: ALL_VERBS,
    resultClass: 'ichidan',
    countsAsLayer: true,
    canApply: (s) =>
      s.lastSlot < 10 &&
      !s.hasVoice &&
      s.irregular !== 'aru' &&
      s.irregular !== 'honorific-ru' &&
      s.irregular !== 'kureru',
    apply: (s) => {
      if (s.morphClass === 'godan') {
        const stem = transformVerbStem(s, 'e');
        if (!stem) return null;
        return appendSuffix(s, stem.breakdown, 'る', 'る', 'potential', 'Potensial', 'ichidan', {
          lastSlot: 10,
          hasVoice: true,
        });
      }
      if (s.morphClass === 'ichidan') {
        const stem = transformVerbStem(s, 'a');
        if (!stem) return null;
        return appendSuffix(
          s,
          stem.breakdown,
          'られる',
          'られる',
          'potential',
          'Potensial',
          'ichidan',
          { lastSlot: 10, hasVoice: true },
        );
      }
      if (s.morphClass === 'suru') {
        const nextBreakdown = mutateTail(s.breakdown, 2, '', 2, '');
        return appendSuffix(
          s,
          nextBreakdown,
          'できる',
          'できる',
          'potential',
          'Potensial',
          'ichidan',
          { lastSlot: 10, hasVoice: true },
        );
      }
      if (s.morphClass === 'kuru') {
        return applyKuruSpecialVoice(s, 'potential', 'Potensial', 'られる', 'られる');
      }
      return null;
    },
  },

  passive: {
    id: 'passive',
    label: 'Pasif (Di-)',
    shortTag: 'Pasif',
    category: 'voice',
    slotOrder: 10,
    accepts: ALL_VERBS,
    resultClass: 'ichidan',
    countsAsLayer: true,
    canApply: (s) =>
      s.lastSlot < 10 &&
      !s.hasVoice &&
      s.irregular !== 'aru' &&
      s.irregular !== 'honorific-ru' &&
      s.irregular !== 'kureru',
    apply: (s) => {
      if (s.morphClass === 'godan') {
        const stem = transformVerbStem(s, 'a');
        if (!stem) return null;
        return appendSuffix(
          s,
          stem.breakdown,
          'れる',
          'れる',
          'passive',
          'Pasif',
          'ichidan',
          { lastSlot: 10, hasVoice: true },
        );
      }
      if (s.morphClass === 'ichidan') {
        const stem = transformVerbStem(s, 'a');
        if (!stem) return null;
        return appendSuffix(
          s,
          stem.breakdown,
          'られる',
          'られる',
          'passive',
          'Pasif',
          'ichidan',
          { lastSlot: 10, hasVoice: true },
        );
      }
      if (s.morphClass === 'suru') {
        const nextBreakdown = mutateTail(s.breakdown, 2, 'さ', 2, 'さ');
        return appendSuffix(
          s,
          nextBreakdown,
          'れる',
          'れる',
          'passive',
          'Pasif',
          'ichidan',
          { lastSlot: 10, hasVoice: true },
        );
      }
      if (s.morphClass === 'kuru') {
        return applyKuruSpecialVoice(s, 'passive', 'Pasif', 'られる', 'られる');
      }
      return null;
    },
  },

  causative: {
    id: 'causative',
    label: 'Kausatif (Membuat/Menyuruh)',
    shortTag: 'Kausatif',
    category: 'voice',
    slotOrder: 10,
    accepts: ALL_VERBS,
    resultClass: 'ichidan',
    countsAsLayer: true,
    canApply: (s) =>
      s.lastSlot < 10 &&
      !s.hasVoice &&
      s.irregular !== 'aru' &&
      s.irregular !== 'honorific-ru' &&
      s.irregular !== 'kureru',
    apply: (s) => {
      if (s.morphClass === 'godan') {
        const stem = transformVerbStem(s, 'a');
        if (!stem) return null;
        return appendSuffix(
          s,
          stem.breakdown,
          'せる',
          'せる',
          'causative',
          'Kausatif',
          'ichidan',
          { lastSlot: 10, hasVoice: true },
        );
      }
      if (s.morphClass === 'ichidan') {
        const stem = transformVerbStem(s, 'a');
        if (!stem) return null;
        return appendSuffix(
          s,
          stem.breakdown,
          'させる',
          'させる',
          'causative',
          'Kausatif',
          'ichidan',
          { lastSlot: 10, hasVoice: true },
        );
      }
      if (s.morphClass === 'suru') {
        const nextBreakdown = mutateTail(s.breakdown, 2, 'さ', 2, 'さ');
        return appendSuffix(
          s,
          nextBreakdown,
          'せる',
          'せる',
          'causative',
          'Kausatif',
          'ichidan',
          { lastSlot: 10, hasVoice: true },
        );
      }
      if (s.morphClass === 'kuru') {
        return applyKuruSpecialVoice(s, 'causative', 'Kausatif', 'させる', 'させる');
      }
      return null;
    },
  },

  causative_passive: {
    id: 'causative_passive',
    label: 'Kausatif-Pasif (Dipaksa)',
    shortTag: 'Kausatif-Pasif',
    category: 'voice',
    slotOrder: 10,
    accepts: ALL_VERBS,
    resultClass: 'ichidan',
    countsAsLayer: true,
    canApply: (s) =>
      s.lastSlot < 10 &&
      !s.hasVoice &&
      s.irregular !== 'aru' &&
      s.irregular !== 'honorific-ru' &&
      s.irregular !== 'kureru',
    apply: (s) => {
      if (s.morphClass === 'godan') {
        const stem = transformVerbStem(s, 'a');
        if (!stem) return null;
        const isSu = stem.lastChar === 'す';
        const suffix = isSu ? 'せられる' : 'される';
        const altSuffix = isSu ? undefined : 'せられる';
        const stemK = stem.breakdown.map((p) => p.kanji).join('');
        const stemR = stem.breakdown.map((p) => p.reading).join('');
        return appendSuffix(
          s,
          stem.breakdown,
          suffix,
          suffix,
          'causative_passive',
          'Kausatif-Pasif',
          'ichidan',
          {
            lastSlot: 10,
            hasVoice: true,
            altKanji: altSuffix ? stemK + altSuffix : undefined,
            altReading: altSuffix ? stemR + altSuffix : undefined,
          },
        );
      }
      if (s.morphClass === 'ichidan') {
        const stem = transformVerbStem(s, 'a');
        if (!stem) return null;
        return appendSuffix(
          s,
          stem.breakdown,
          'させられる',
          'させられる',
          'causative_passive',
          'Kausatif-Pasif',
          'ichidan',
          { lastSlot: 10, hasVoice: true },
        );
      }
      if (s.morphClass === 'suru') {
        const nextBreakdown = mutateTail(s.breakdown, 2, 'さ', 2, 'さ');
        return appendSuffix(
          s,
          nextBreakdown,
          'せられる',
          'せられる',
          'causative_passive',
          'Kausatif-Pasif',
          'ichidan',
          { lastSlot: 10, hasVoice: true },
        );
      }
      if (s.morphClass === 'kuru') {
        return applyKuruSpecialVoice(
          s,
          'causative_passive',
          'Kausatif-Pasif',
          'させられる',
          'させられる',
        );
      }
      return null;
    },
  },

  hajimeru: {
    id: 'hajimeru',
    label: '〜始める (Mulai)',
    shortTag: '〜始める',
    category: 'advanced',
    slotOrder: 15,
    accepts: ALL_VERBS,
    resultClass: 'ichidan',
    countsAsLayer: true,
    canApply: (s) =>
      s.lastSlot < 15 &&
      !s.hasPhase &&
      !s.hasAspect &&
      s.irregular !== 'aru' &&
      s.irregular !== 'honorific-ru' &&
      s.irregular !== 'kureru',
    apply: (s) => {
      const stem = transformVerbStem(s, 'i');
      if (!stem) return null;
      return appendSuffix(
        s,
        stem.breakdown,
        '始める',
        'はじめる',
        'hajimeru',
        '〜始める',
        'ichidan',
        { lastSlot: 15, hasPhase: true },
      );
    },
  },

  tsuzukeru: {
    id: 'tsuzukeru',
    label: '〜続ける (Terus)',
    shortTag: '〜続ける',
    category: 'advanced',
    slotOrder: 15,
    accepts: ALL_VERBS,
    resultClass: 'ichidan',
    countsAsLayer: true,
    canApply: (s) =>
      s.lastSlot < 15 &&
      !s.hasPhase &&
      !s.hasAspect &&
      s.irregular !== 'aru' &&
      s.irregular !== 'honorific-ru' &&
      s.irregular !== 'kureru',
    apply: (s) => {
      const stem = transformVerbStem(s, 'i');
      if (!stem) return null;
      return appendSuffix(
        s,
        stem.breakdown,
        '続ける',
        'つづける',
        'tsuzukeru',
        '〜続ける',
        'ichidan',
        { lastSlot: 15, hasPhase: true },
      );
    },
  },

  te_iru: {
    id: 'te_iru',
    label: '〜ている (Sedang / Keadaan)',
    shortTag: '〜ている',
    category: 'advanced',
    slotOrder: 20,
    accepts: ALL_VERBS,
    resultClass: 'ichidan',
    countsAsLayer: true,
    canApply: (s) => s.lastSlot < 20 && !s.hasAspect && s.irregular !== 'aru',
    apply: (s) => {
      const te = getTeBase(s);
      if (!te) return null;
      return appendSuffix(
        s,
        te.breakdown,
        `${te.teChar}いる`,
        `${te.teChar}いる`,
        'te_iru',
        '〜ている',
        'ichidan',
        { lastSlot: 20, hasAspect: true },
      );
    },
  },

  te_aru: {
    id: 'te_aru',
    label: '〜てある (Sudah ter-)',
    shortTag: '〜てある',
    category: 'advanced',
    slotOrder: 20,
    accepts: ALL_VERBS,
    resultClass: 'godan',
    countsAsLayer: true,
    canApply: (s) =>
      s.lastSlot < 20 &&
      !s.hasAspect &&
      !s.hasVoice &&
      s.transitivity !== 'intransitive' &&
      s.irregular !== 'aru' &&
      s.irregular !== 'honorific-ru',
    apply: (s) => {
      const te = getTeBase(s);
      if (!te) return null;
      return appendSuffix(
        s,
        te.breakdown,
        `${te.teChar}ある`,
        `${te.teChar}ある`,
        'te_aru',
        '〜てある',
        'godan',
        { lastSlot: 20, hasAspect: true, irregular: 'aru' },
      );
    },
  },

  te_oku: {
    id: 'te_oku',
    label: '〜ておく (Terlebih dahulu)',
    shortTag: '〜ておく',
    category: 'advanced',
    slotOrder: 20,
    accepts: ALL_VERBS,
    resultClass: 'godan',
    countsAsLayer: true,
    canApply: (s) =>
      s.lastSlot < 20 && !s.hasAspect && s.irregular !== 'aru' && s.irregular !== 'honorific-ru',
    apply: (s) => {
      const te = getTeBase(s);
      if (!te) return null;
      return appendSuffix(
        s,
        te.breakdown,
        `${te.teChar}おく`,
        `${te.teChar}おく`,
        'te_oku',
        '〜ておく',
        'godan',
        { lastSlot: 20, hasAspect: true },
      );
    },
  },

  te_shimau: {
    id: 'te_shimau',
    label: '〜てしまう (Selesai / Terlanjur)',
    shortTag: '〜てしまう',
    category: 'advanced',
    slotOrder: 20,
    accepts: ALL_VERBS,
    resultClass: 'godan',
    countsAsLayer: true,
    canApply: (s) =>
      s.lastSlot < 20 && !s.hasAspect && s.irregular !== 'aru' && s.irregular !== 'honorific-ru',
    apply: (s) => {
      const te = getTeBase(s);
      if (!te) return null;
      return appendSuffix(
        s,
        te.breakdown,
        `${te.teChar}しまう`,
        `${te.teChar}しまう`,
        'te_shimau',
        '〜てしまう',
        'godan',
        { lastSlot: 20, hasAspect: true },
      );
    },
  },

  te_miru: {
    id: 'te_miru',
    label: '〜てみる (Mencoba)',
    shortTag: '〜てみる',
    category: 'advanced',
    slotOrder: 20,
    accepts: ALL_VERBS,
    resultClass: 'ichidan',
    countsAsLayer: true,
    canApply: (s) =>
      s.lastSlot < 20 && !s.hasAspect && s.irregular !== 'aru' && s.irregular !== 'honorific-ru',
    apply: (s) => {
      const te = getTeBase(s);
      if (!te) return null;
      return appendSuffix(
        s,
        te.breakdown,
        `${te.teChar}みる`,
        `${te.teChar}みる`,
        'te_miru',
        '〜てみる',
        'ichidan',
        { lastSlot: 20, hasAspect: true },
      );
    },
  },

  te_iku: {
    id: 'te_iku',
    label: '〜ていく (Terus ke depan / Pergi)',
    shortTag: '〜ていく',
    category: 'advanced',
    slotOrder: 20,
    accepts: ALL_VERBS,
    resultClass: 'godan',
    countsAsLayer: true,
    canApply: (s) =>
      s.lastSlot < 20 && !s.hasAspect && s.irregular !== 'aru' && s.irregular !== 'honorific-ru',
    apply: (s) => {
      const te = getTeBase(s);
      if (!te) return null;
      return appendSuffix(
        s,
        te.breakdown,
        `${te.teChar}いく`,
        `${te.teChar}いく`,
        'te_iku',
        '〜ていく',
        'godan',
        { lastSlot: 20, hasAspect: true, irregular: 'iku' },
      );
    },
  },

  te_kuru: {
    id: 'te_kuru',
    label: '〜てくる (Datang / Mulai berlangsung)',
    shortTag: '〜てくる',
    category: 'advanced',
    slotOrder: 20,
    accepts: ALL_VERBS,
    resultClass: 'kuru',
    countsAsLayer: true,
    canApply: (s) =>
      s.lastSlot < 20 && !s.hasAspect && s.irregular !== 'aru' && s.irregular !== 'honorific-ru',
    apply: (s) => {
      const te = getTeBase(s);
      if (!te) return null;
      return appendSuffix(
        s,
        te.breakdown,
        `${te.teChar}くる`,
        `${te.teChar}くる`,
        'te_kuru',
        '〜てくる',
        'kuru',
        { lastSlot: 20, hasAspect: true },
      );
    },
  },

  te_ageru: {
    id: 'te_ageru',
    label: '〜てあげる (Melakukan untuk orang)',
    shortTag: '〜てあげる',
    category: 'advanced',
    slotOrder: 20,
    accepts: ALL_VERBS,
    resultClass: 'ichidan',
    countsAsLayer: true,
    canApply: (s) =>
      s.lastSlot < 20 && !s.hasAspect && s.irregular !== 'aru' && s.irregular !== 'honorific-ru',
    apply: (s) => {
      const te = getTeBase(s);
      if (!te) return null;
      return appendSuffix(
        s,
        te.breakdown,
        `${te.teChar}あげる`,
        `${te.teChar}あげる`,
        'te_ageru',
        '〜てあげる',
        'ichidan',
        { lastSlot: 20, hasAspect: true },
      );
    },
  },

  te_morau: {
    id: 'te_morau',
    label: '〜てもらう (Menerima bantuan)',
    shortTag: '〜てもらう',
    category: 'advanced',
    slotOrder: 20,
    accepts: ALL_VERBS,
    resultClass: 'godan',
    countsAsLayer: true,
    canApply: (s) =>
      s.lastSlot < 20 && !s.hasAspect && s.irregular !== 'aru' && s.irregular !== 'honorific-ru',
    apply: (s) => {
      const te = getTeBase(s);
      if (!te) return null;
      return appendSuffix(
        s,
        te.breakdown,
        `${te.teChar}もらう`,
        `${te.teChar}もらう`,
        'te_morau',
        '〜てもらう',
        'godan',
        { lastSlot: 20, hasAspect: true },
      );
    },
  },

  te_kureru: {
    id: 'te_kureru',
    label: '〜てくれる (Diberi bantuan untukku)',
    shortTag: '〜てくれる',
    category: 'advanced',
    slotOrder: 20,
    accepts: ALL_VERBS,
    resultClass: 'ichidan',
    countsAsLayer: true,
    canApply: (s) =>
      s.lastSlot < 20 &&
      !s.hasAspect &&
      s.irregular !== 'aru' &&
      s.irregular !== 'honorific-ru' &&
      s.irregular !== 'kureru',
    apply: (s) => {
      const te = getTeBase(s);
      if (!te) return null;
      return appendSuffix(
        s,
        te.breakdown,
        `${te.teChar}くれる`,
        `${te.teChar}くれる`,
        'te_kureru',
        '〜てくれる',
        'ichidan',
        { lastSlot: 20, hasAspect: true, irregular: 'kureru' },
      );
    },
  },

  te_hoshii: {
    id: 'te_hoshii',
    label: '〜てほしい (Ingin orang lain melakukan)',
    shortTag: '〜てほしい',
    category: 'advanced',
    slotOrder: 30,
    accepts: ALL_VERBS,
    resultClass: 'i-adj',
    countsAsLayer: true,
    canApply: (s) =>
      s.lastSlot < 30 &&
      !s.hasDesire &&
      !s.isNegated &&
      s.irregular !== 'aru' &&
      s.irregular !== 'honorific-ru',
    apply: (s) => {
      const te = getTeBase(s);
      if (!te) return null;
      return appendSuffix(
        s,
        te.breakdown,
        `${te.teChar}ほしい`,
        `${te.teChar}ほしい`,
        'te_hoshii',
        '〜てほしい',
        'i-adj',
        { lastSlot: 30, hasDesire: true },
      );
    },
  },

  tai: {
    id: 'tai',
    label: '〜たい (Ingin)',
    shortTag: '〜たい',
    category: 'advanced',
    slotOrder: 30,
    accepts: ALL_VERBS,
    resultClass: 'i-adj',
    countsAsLayer: true,
    canApply: (s) =>
      s.lastSlot < 30 &&
      !s.hasDesire &&
      !s.isNegated &&
      s.irregular !== 'aru' &&
      s.irregular !== 'honorific-ru' &&
      s.irregular !== 'kureru',
    apply: (s) => {
      const stem = transformVerbStem(s, 'i');
      if (!stem) return null;
      return appendSuffix(s, stem.breakdown, 'たい', 'たい', 'tai', '〜たい', 'i-adj', {
        lastSlot: 30,
        hasDesire: true,
      });
    },
  },

  tagaru: {
    id: 'tagaru',
    label: '〜たがる (Tampak ingin - orang ke-3)',
    shortTag: '〜たがる',
    category: 'advanced',
    slotOrder: 30,
    accepts: ALL_VERBS,
    resultClass: 'godan',
    countsAsLayer: true,
    canApply: (s) =>
      s.lastSlot < 30 &&
      !s.hasDesire &&
      !s.isNegated &&
      s.irregular !== 'aru' &&
      s.irregular !== 'honorific-ru' &&
      s.irregular !== 'kureru',
    apply: (s) => {
      const stem = transformVerbStem(s, 'i');
      if (!stem) return null;
      return appendSuffix(
        s,
        stem.breakdown,
        'たがる',
        'たがる',
        'tagaru',
        '〜たがる',
        'godan',
        { lastSlot: 30, hasDesire: true },
      );
    },
  },

  yasui: {
    id: 'yasui',
    label: '〜やすい (Mudah di-)',
    shortTag: '〜やすい',
    category: 'advanced',
    slotOrder: 30,
    accepts: ALL_VERBS,
    resultClass: 'i-adj',
    countsAsLayer: true,
    canApply: (s) =>
      s.lastSlot < 30 &&
      !s.hasDesire &&
      !s.isNegated &&
      s.irregular !== 'aru' &&
      s.irregular !== 'honorific-ru' &&
      s.irregular !== 'kureru',
    apply: (s) => {
      const stem = transformVerbStem(s, 'i');
      if (!stem) return null;
      return appendSuffix(s, stem.breakdown, 'やすい', 'やすい', 'yasui', '〜やすい', 'i-adj', {
        lastSlot: 30,
        hasDesire: true,
      });
    },
  },

  nikui: {
    id: 'nikui',
    label: '〜にくい (Sulit di-)',
    shortTag: '〜にくい',
    category: 'advanced',
    slotOrder: 30,
    accepts: ALL_VERBS,
    resultClass: 'i-adj',
    countsAsLayer: true,
    canApply: (s) =>
      s.lastSlot < 30 &&
      !s.hasDesire &&
      !s.isNegated &&
      s.irregular !== 'aru' &&
      s.irregular !== 'honorific-ru' &&
      s.irregular !== 'kureru',
    apply: (s) => {
      const stem = transformVerbStem(s, 'i');
      if (!stem) return null;
      return appendSuffix(s, stem.breakdown, 'にくい', 'にくい', 'nikui', '〜にくい', 'i-adj', {
        lastSlot: 30,
        hasDesire: true,
      });
    },
  },

  sugiru: {
    id: 'sugiru',
    label: '〜すぎる (Terlalu)',
    shortTag: '〜すぎる',
    category: 'advanced',
    slotOrder: 35,
    accepts: [...ALL_VERBS, 'i-adj'],
    resultClass: 'ichidan',
    countsAsLayer: true,
    canApply: (s) =>
      s.lastSlot < 35 &&
      !s.isNegated &&
      s.irregular !== 'aru' &&
      s.irregular !== 'honorific-ru',
    apply: (s) => {
      if (s.morphClass === 'i-adj') {
        if (!s.kanji.endsWith('い') || !s.reading.endsWith('い')) return null;
        const nextBreakdown = mutateTail(s.breakdown, 1, '', 1, '');
        return appendSuffix(
          s,
          nextBreakdown,
          'すぎる',
          'すぎる',
          'sugiru',
          '〜すぎる',
          'ichidan',
          { lastSlot: 35 },
        );
      }
      const stem = transformVerbStem(s, 'i');
      if (!stem) return null;
      return appendSuffix(
        s,
        stem.breakdown,
        'すぎる',
        'すぎる',
        'sugiru',
        '〜すぎる',
        'ichidan',
        { lastSlot: 35 },
      );
    },
  },

  nai: {
    id: 'nai',
    label: 'Bentuk ない (Negatif)',
    shortTag: 'ない',
    category: 'basic',
    slotOrder: 40,
    accepts: [...ALL_VERBS, 'i-adj', 'na-adj'],
    resultClass: 'i-adj',
    countsAsLayer: true,
    canApply: (s) => s.lastSlot < 40 && !s.isNegated,
    apply: (s) => {
      if (s.morphClass === 'i-adj') {
        if (!s.kanji.endsWith('い') || !s.reading.endsWith('い')) return null;
        const nextBreakdown = mutateTail(s.breakdown, 1, 'く', 1, 'く');
        return appendSuffix(s, nextBreakdown, 'ない', 'ない', 'nai', 'ない (Negatif)', 'i-adj', {
          lastSlot: 40,
          isNegated: true,
        });
      }
      if (s.morphClass === 'na-adj') {
        return appendSuffix(
          s,
          s.breakdown,
          'じゃない',
          'じゃない',
          'nai',
          'ない (Negatif)',
          'na-adj',
          { lastSlot: 40, isNegated: true },
        );
      }
      if (s.irregular === 'aru') {
        const nextBreakdown = mutateTail(s.breakdown, 2, '', 2, '');
        return appendSuffix(s, nextBreakdown, 'ない', 'ない', 'nai', 'ない (Negatif)', 'i-adj', {
          lastSlot: 40,
          isNegated: true,
        });
      }
      const stem = transformVerbStem(s, 'a');
      if (!stem) return null;
      return appendSuffix(s, stem.breakdown, 'ない', 'ない', 'nai', 'ない (Negatif)', 'i-adj', {
        lastSlot: 40,
        isNegated: true,
      });
    },
  },

  sou: {
    id: 'sou',
    label: '〜そう (Tampaknya)',
    shortTag: '〜そう',
    category: 'advanced',
    slotOrder: 50,
    accepts: [...ALL_VERBS, 'i-adj'],
    resultClass: 'na-adj',
    countsAsLayer: true,
    canApply: (s) =>
      s.lastSlot < 50 && !s.hasSou && s.irregular !== 'aru' && s.irregular !== 'honorific-ru',
    apply: (s) => {
      if (s.morphClass === 'i-adj') {
        if (s.kanji.endsWith('ない') && s.reading.endsWith('ない')) {
          const nextBreakdown = mutateTail(s.breakdown, 1, '', 1, '');
          return appendSuffix(s, nextBreakdown, 'さそう', 'さそう', 'sou', '〜そう', 'na-adj', {
            lastSlot: 50,
            hasSou: true,
          });
        }
        if (!s.kanji.endsWith('い') || !s.reading.endsWith('い')) return null;
        const nextBreakdown = mutateTail(s.breakdown, 1, '', 1, '');
        return appendSuffix(s, nextBreakdown, 'そう', 'そう', 'sou', '〜そう', 'na-adj', {
          lastSlot: 50,
          hasSou: true,
        });
      }
      const stem = transformVerbStem(s, 'i');
      if (!stem) return null;
      return appendSuffix(s, stem.breakdown, 'そう', 'そう', 'sou', '〜そう', 'na-adj', {
        lastSlot: 50,
        hasSou: true,
      });
    },
  },

  nakereba_naranai: {
    id: 'nakereba_naranai',
    label: '〜なければならない (Harus)',
    shortTag: '〜なければ',
    category: 'advanced',
    slotOrder: 60,
    accepts: [...ALL_VERBS, 'i-adj'],
    resultClass: 'terminal',
    countsAsLayer: true,
    canApply: (s) => s.lastSlot < 40 && !s.isNegated && s.irregular !== 'honorific-ru',
    apply: (s) => {
      if (s.morphClass === 'i-adj') {
        if (!s.kanji.endsWith('い') || !s.reading.endsWith('い')) return null;
        const nextBreakdown = mutateTail(s.breakdown, 1, 'く', 1, 'く');
        return appendSuffix(
          s,
          nextBreakdown,
          'なければならない',
          'なければならない',
          'nakereba_naranai',
          '〜なければならない',
          'terminal',
          { lastSlot: 60 },
        );
      }
      if (s.irregular === 'aru') {
        const nextBreakdown = mutateTail(s.breakdown, 2, '', 2, '');
        return appendSuffix(
          s,
          nextBreakdown,
          'なければならない',
          'なければならない',
          'nakereba_naranai',
          '〜なければならない',
          'terminal',
          { lastSlot: 60 },
        );
      }
      const stem = transformVerbStem(s, 'a');
      if (!stem) return null;
      return appendSuffix(
        s,
        stem.breakdown,
        'なければならない',
        'なければならない',
        'nakereba_naranai',
        '〜なければならない',
        'terminal',
        { lastSlot: 60 },
      );
    },
  },

  keigo_sonkei: {
    id: 'keigo_sonkei',
    label: 'Sonkeigo (Hormat)',
    shortTag: 'Sonkeigo',
    category: 'keigo',
    slotOrder: 70,
    accepts: ALL_VERBS,
    resultClass: 'godan',
    countsAsLayer: true,
    canApply: (s) =>
      s.layers === 0 && s.irregular !== 'aru' && s.irregular !== 'honorific-ru',
    apply: (s, verb) => {
      const resolved = resolveKeigoSurface(verb, 'sonkeigo');
      const nextBreakdown: MorphemePart[] = [
        {
          kanji: resolved.kanji,
          reading: resolved.reading,
          role: 'suffix',
          ruleId: 'keigo_sonkei',
          label: resolved.label,
          resultClass: resolved.resultClass,
        },
      ];
      return {
        ...s,
        kanji: resolved.kanji,
        reading: resolved.reading,
        morphClass: resolved.resultClass,
        irregular: resolved.irregular,
        lastSlot: 70,
        layers: 1,
        ruleIds: ['keigo_sonkei'],
        breakdown: nextBreakdown,
        hasKeigo: true,
      };
    },
  },

  keigo_kenjou: {
    id: 'keigo_kenjou',
    label: 'Kenjougo (Rendah Hati)',
    shortTag: 'Kenjougo',
    category: 'keigo',
    slotOrder: 70,
    accepts: ALL_VERBS,
    resultClass: 'suru',
    countsAsLayer: true,
    canApply: (s) =>
      s.layers === 0 && s.irregular !== 'aru' && s.irregular !== 'honorific-ru',
    apply: (s, verb) => {
      const resolved = resolveKeigoSurface(verb, 'kenjougo');
      const nextBreakdown: MorphemePart[] = [
        {
          kanji: resolved.kanji,
          reading: resolved.reading,
          role: 'suffix',
          ruleId: 'keigo_kenjou',
          label: resolved.label,
          resultClass: resolved.resultClass,
        },
      ];
      return {
        ...s,
        kanji: resolved.kanji,
        reading: resolved.reading,
        morphClass: resolved.resultClass,
        irregular: resolved.irregular,
        lastSlot: 70,
        layers: 1,
        ruleIds: ['keigo_kenjou'],
        breakdown: nextBreakdown,
        hasKeigo: true,
      };
    },
  },

  ta: {
    id: 'ta',
    label: 'Bentuk た (Lampau)',
    shortTag: 'た (Lampau)',
    category: 'basic',
    slotOrder: 75,
    accepts: [...ALL_VERBS, 'i-adj', 'na-adj'],
    resultClass: 'terminal',
    countsAsLayer: true,
    canApply: (s) => s.lastSlot < 75 && !s.isPast,
    apply: (s) => {
      if (s.morphClass === 'i-adj') {
        if (!s.kanji.endsWith('い') || !s.reading.endsWith('い')) return null;
        const nextBreakdown = mutateTail(s.breakdown, 1, 'かっ', 1, 'かっ');
        return appendSuffix(s, nextBreakdown, 'た', 'た', 'ta', 'た (Lampau)', 'terminal', {
          lastSlot: 75,
          isPast: true,
        });
      }
      if (s.morphClass === 'na-adj') {
        return appendSuffix(s, s.breakdown, 'だった', 'だった', 'ta', 'た (Lampau)', 'terminal', {
          lastSlot: 75,
          isPast: true,
        });
      }
      const stem = transformVerbStem(s, 'ta');
      if (!stem) return null;
      const taChar = getTaSuffixChar(s);
      return appendSuffix(s, stem.breakdown, taChar, taChar, 'ta', 'た (Lampau)', 'terminal', {
        lastSlot: 75,
        isPast: true,
      });
    },
  },

  hazu: {
    id: 'hazu',
    label: '〜はず (Seharusnya)',
    shortTag: '〜はず',
    category: 'advanced',
    slotOrder: 80,
    accepts: [...ALL_VERBS, 'i-adj', 'terminal'],
    resultClass: 'terminal',
    countsAsLayer: true,
    canApply: (s) => {
      if (s.lastSlot >= 80) return false;
      if (s.morphClass === 'terminal') return s.isPast;
      return true;
    },
    apply: (s) =>
      appendSuffix(s, s.breakdown, 'はずだ', 'はずだ', 'hazu', '〜はず', 'terminal', {
        lastSlot: 80,
      }),
  },

  kamoshirenai: {
    id: 'kamoshirenai',
    label: '〜かもしれない (Mungkin)',
    shortTag: '〜かも',
    category: 'advanced',
    slotOrder: 80,
    accepts: [...ALL_VERBS, 'i-adj', 'na-adj', 'terminal'],
    resultClass: 'terminal',
    countsAsLayer: true,
    canApply: (s) => {
      if (s.lastSlot >= 80) return false;
      if (s.morphClass === 'terminal') return s.isPast;
      return true;
    },
    apply: (s) =>
      appendSuffix(
        s,
        s.breakdown,
        'かもしれない',
        'かもしれない',
        'kamoshirenai',
        '〜かもしれない',
        'terminal',
        { lastSlot: 80 },
      ),
  },

  rashii: {
    id: 'rashii',
    label: '〜らしい (Katanya)',
    shortTag: '〜らしい',
    category: 'advanced',
    slotOrder: 80,
    accepts: [...ALL_VERBS, 'i-adj', 'na-adj', 'terminal'],
    resultClass: 'terminal',
    countsAsLayer: true,
    canApply: (s) => {
      if (s.lastSlot >= 80) return false;
      if (s.morphClass === 'terminal') return s.isPast;
      return true;
    },
    apply: (s) =>
      appendSuffix(s, s.breakdown, 'らしい', 'らしい', 'rashii', '〜らしい', 'terminal', {
        lastSlot: 80,
      }),
  },

  masu: {
    id: 'masu',
    label: 'Bentuk ます (Sopan)',
    shortTag: 'ます',
    category: 'basic',
    slotOrder: 90,
    accepts: [...ALL_VERBS, 'i-adj', 'na-adj'],
    resultClass: 'terminal',
    countsAsLayer: true,
    canApply: (s) => s.lastSlot < 75,
    apply: (s) => {
      if (s.morphClass === 'i-adj' || s.morphClass === 'na-adj') {
        return appendSuffix(s, s.breakdown, 'です', 'です', 'masu', 'です (Sopan)', 'terminal', {
          lastSlot: 90,
        });
      }
      const stem = transformVerbStem(s, 'i');
      if (!stem) return null;
      return appendSuffix(s, stem.breakdown, 'ます', 'ます', 'masu', 'ます (Sopan)', 'terminal', {
        lastSlot: 90,
      });
    },
  },

  te: {
    id: 'te',
    label: 'Bentuk て (Sambung)',
    shortTag: 'て',
    category: 'basic',
    slotOrder: 90,
    accepts: [...ALL_VERBS, 'i-adj', 'na-adj'],
    resultClass: 'terminal',
    countsAsLayer: true,
    canApply: (s) => s.lastSlot < 75,
    apply: (s) => {
      if (s.morphClass === 'i-adj') {
        if (!s.kanji.endsWith('い') || !s.reading.endsWith('い')) return null;
        const nextBreakdown = mutateTail(s.breakdown, 1, 'く', 1, 'く');
        return appendSuffix(s, nextBreakdown, 'て', 'て', 'te', 'て (Sambung)', 'terminal', {
          lastSlot: 90,
        });
      }
      if (s.morphClass === 'na-adj') {
        return appendSuffix(s, s.breakdown, 'で', 'で', 'te', 'て (Sambung)', 'terminal', {
          lastSlot: 90,
        });
      }
      const te = getTeBase(s);
      if (!te) return null;
      return appendSuffix(
        s,
        te.breakdown,
        te.teChar,
        te.teChar,
        'te',
        'て (Sambung)',
        'terminal',
        { lastSlot: 90 },
      );
    },
  },

  ba: {
    id: 'ba',
    label: 'Bentuk ば (Kondisional)',
    shortTag: 'ば',
    category: 'basic',
    slotOrder: 90,
    accepts: [...ALL_VERBS, 'i-adj', 'na-adj'],
    resultClass: 'terminal',
    countsAsLayer: true,
    canApply: (s) => s.lastSlot < 75,
    apply: (s) => {
      if (s.morphClass === 'i-adj') {
        if (!s.kanji.endsWith('い') || !s.reading.endsWith('い')) return null;
        const nextBreakdown = mutateTail(s.breakdown, 1, 'けれ', 1, 'けれ');
        return appendSuffix(s, nextBreakdown, 'ば', 'ば', 'ba', 'ば (Kondisional)', 'terminal', {
          lastSlot: 90,
        });
      }
      if (s.morphClass === 'na-adj') {
        return appendSuffix(
          s,
          s.breakdown,
          'なら',
          'なら',
          'ba',
          'ば (Kondisional)',
          'terminal',
          { lastSlot: 90 },
        );
      }
      const stem = transformVerbStem(s, s.morphClass === 'ichidan' ? 'a' : 'e');
      if (!stem) return null;
      const baSuffix = s.morphClass === 'ichidan' ? 'れば' : 'ば';
      return appendSuffix(
        s,
        stem.breakdown,
        baSuffix,
        baSuffix,
        'ba',
        'ば (Kondisional)',
        'terminal',
        { lastSlot: 90 },
      );
    },
  },

  tara: {
    id: 'tara',
    label: 'Bentuk たら (Kalau / Setelah)',
    shortTag: 'たら',
    category: 'basic',
    slotOrder: 90,
    accepts: [...ALL_VERBS, 'i-adj', 'na-adj'],
    resultClass: 'terminal',
    countsAsLayer: true,
    canApply: (s) => s.lastSlot < 75,
    apply: (s) => {
      if (s.morphClass === 'i-adj') {
        if (!s.kanji.endsWith('い') || !s.reading.endsWith('い')) return null;
        const nextBreakdown = mutateTail(s.breakdown, 1, 'かっ', 1, 'かっ');
        return appendSuffix(
          s,
          nextBreakdown,
          'たら',
          'たら',
          'tara',
          'たら (Kalau)',
          'terminal',
          { lastSlot: 90 },
        );
      }
      if (s.morphClass === 'na-adj') {
        return appendSuffix(
          s,
          s.breakdown,
          'だったら',
          'だったら',
          'tara',
          'たら (Kalau)',
          'terminal',
          { lastSlot: 90 },
        );
      }
      const stem = transformVerbStem(s, 'ta');
      if (!stem) return null;
      const taraSuffix = getTaSuffixChar(s) === 'だ' ? 'だら' : 'たら';
      return appendSuffix(
        s,
        stem.breakdown,
        taraSuffix,
        taraSuffix,
        'tara',
        'たら (Kalau)',
        'terminal',
        { lastSlot: 90 },
      );
    },
  },

  volitional: {
    id: 'volitional',
    label: 'Volitional (Ajakan)',
    shortTag: 'Volitional',
    category: 'basic',
    slotOrder: 90,
    accepts: ALL_VERBS,
    resultClass: 'terminal',
    countsAsLayer: true,
    canApply: (s) =>
      s.lastSlot < 75 &&
      !s.hasVoice &&
      s.irregular !== 'aru' &&
      s.irregular !== 'honorific-ru',
    apply: (s) => {
      if (s.morphClass === 'godan') {
        const stem = transformVerbStem(s, 'o');
        if (!stem) return null;
        return appendSuffix(
          s,
          stem.breakdown,
          'う',
          'う',
          'volitional',
          'Volitional',
          'terminal',
          { lastSlot: 90 },
        );
      }
      if (s.morphClass === 'ichidan' || s.morphClass === 'suru' || s.morphClass === 'kuru') {
        const stem = transformVerbStem(
          s,
          s.morphClass === 'ichidan' ? 'a' : 'o',
        );
        if (!stem) return null;
        const suf = s.morphClass === 'suru' ? 'う' : 'よう';
        return appendSuffix(
          s,
          stem.breakdown,
          suf,
          suf,
          'volitional',
          'Volitional',
          'terminal',
          { lastSlot: 90 },
        );
      }
      return null;
    },
  },

  imperative: {
    id: 'imperative',
    label: 'Perintah (命令形)',
    shortTag: 'Perintah',
    category: 'basic',
    slotOrder: 90,
    accepts: ALL_VERBS,
    resultClass: 'terminal',
    countsAsLayer: true,
    canApply: (s, verb) => {
      if (s.lastSlot >= 75 || s.hasVoice) return false;
      if (s.irregular === 'aru') return false;
      if (s.irregular === 'honorific-ru' && verb.kanji === 'ござる') return false;
      return true;
    },
    apply: (s) => {
      if (s.irregular === 'honorific-ru') {
        const nextBreakdown = mutateTail(s.breakdown, 1, 'い', 1, 'い');
        return appendSuffix(
          s,
          nextBreakdown,
          '',
          '',
          'imperative',
          'Perintah',
          'terminal',
          { lastSlot: 90 },
        );
      }
      if (s.irregular === 'kureru') {
        const nextBreakdown = mutateTail(s.breakdown, 1, '', 1, '');
        return appendSuffix(
          s,
          nextBreakdown,
          '',
          '',
          'imperative',
          'Perintah',
          'terminal',
          { lastSlot: 90 },
        );
      }
      if (s.morphClass === 'godan') {
        const stem = transformVerbStem(s, 'e');
        if (!stem) return null;
        return appendSuffix(
          s,
          stem.breakdown,
          '',
          '',
          'imperative',
          'Perintah',
          'terminal',
          { lastSlot: 90 },
        );
      }
      if (s.morphClass === 'ichidan') {
        const stem = transformVerbStem(s, 'a');
        if (!stem) return null;
        return appendSuffix(
          s,
          stem.breakdown,
          'ろ',
          'ろ',
          'imperative',
          'Perintah',
          'terminal',
          { lastSlot: 90 },
        );
      }
      if (s.morphClass === 'suru') {
        const nextBreakdown = mutateTail(s.breakdown, 2, 'し', 2, 'し');
        return appendSuffix(
          s,
          nextBreakdown,
          'ろ',
          'ろ',
          'imperative',
          'Perintah',
          'terminal',
          { lastSlot: 90 },
        );
      }
      if (s.morphClass === 'kuru') {
        const stem = transformVerbStem(s, 'a');
        if (!stem) return null;
        return appendSuffix(
          s,
          stem.breakdown,
          'い',
          'い',
          'imperative',
          'Perintah',
          'terminal',
          { lastSlot: 90 },
        );
      }
      return null;
    },
  },

  prohibitive: {
    id: 'prohibitive',
    label: 'Larangan (〜な)',
    shortTag: 'Larangan',
    category: 'basic',
    slotOrder: 90,
    accepts: ALL_VERBS,
    resultClass: 'terminal',
    countsAsLayer: true,
    canApply: (s) =>
      s.lastSlot < 75 &&
      !s.hasVoice &&
      s.irregular !== 'aru' &&
      s.irregular !== 'honorific-ru',
    apply: (s) =>
      appendSuffix(s, s.breakdown, 'な', 'な', 'prohibitive', 'Larangan', 'terminal', {
        lastSlot: 90,
      }),
  },

  zu: {
    id: 'zu',
    label: 'Bentuk ず (Tanpa / Klasik)',
    shortTag: 'ず',
    category: 'basic',
    slotOrder: 90,
    accepts: ALL_VERBS,
    resultClass: 'terminal',
    countsAsLayer: true,
    canApply: (s) => s.lastSlot < 40 && !s.isNegated && s.irregular !== 'honorific-ru',
    apply: (s) => {
      if (s.morphClass === 'suru') {
        const stem = transformVerbStem(s, 'suru_se');
        if (!stem) return null;
        return appendSuffix(s, stem.breakdown, 'ず', 'ず', 'zu', 'ず (Tanpa)', 'terminal', {
          lastSlot: 90,
          isNegated: true,
        });
      }
      const stem = transformVerbStem(s, 'a');
      if (!stem) return null;
      return appendSuffix(s, stem.breakdown, 'ず', 'ず', 'zu', 'ず (Tanpa)', 'terminal', {
        lastSlot: 90,
        isNegated: true,
      });
    },
  },

  nagara: {
    id: 'nagara',
    label: '〜ながら (Sambil)',
    shortTag: '〜ながら',
    category: 'advanced',
    slotOrder: 90,
    accepts: ALL_VERBS,
    resultClass: 'terminal',
    countsAsLayer: true,
    canApply: (s) =>
      s.lastSlot < 75 &&
      !s.hasVoice &&
      s.irregular !== 'aru' &&
      s.irregular !== 'honorific-ru' &&
      s.irregular !== 'kureru',
    apply: (s) => {
      const stem = transformVerbStem(s, 'i');
      if (!stem) return null;
      return appendSuffix(
        s,
        stem.breakdown,
        'ながら',
        'ながら',
        'nagara',
        '〜ながら',
        'terminal',
        { lastSlot: 90 },
      );
    },
  },
};

// Override empty suffix parts for imperative on godan/honorific-ru/kureru so
// breakdown never carries an empty token.
function cleanBreakdown(parts: MorphemePart[]): MorphemePart[] {
  return parts.filter((p) => p.kanji.length > 0 || p.reading.length > 0);
}

/**
 * Applies a rule chain to a verb, validating compatibility, slot ordering,
 * grammaticality, and the 4-layer ceiling at every step.
 */
export function applyRuleChain(verb: VerbEntry, ruleIds: RuleId[]): ConjugatedForm | null {
  if (ruleIds.length === 0) return null;

  if (ruleIds.length === 1 && ruleIds[0] === 'dictionary') {
    const initial = createInitialState(verb);
    const meaning = composeIndonesianMeaning(verb, ['dictionary']);
    const breakdownText = initial.breakdown.map((p) => p.kanji).join(' + ');
    return {
      key: `${verb.id}::dictionary`,
      verbId: verb.id,
      kanji: initial.kanji,
      reading: initial.reading,
      meaning,
      ruleIds: ['dictionary'],
      ruleLabels: [CONJUGATION_RULES.dictionary.label],
      primaryCategory: 'basic',
      categories: ['basic'],
      layers: 0,
      resultClass: verb.group,
      breakdown: initial.breakdown,
      breakdownText,
      searchKey: `${verb.kanji} ${verb.reading} ${meaning} kamus ${verb.meaning}`.toLowerCase(),
    };
  }

  let state = createInitialState(verb);

  for (const ruleId of ruleIds) {
    if (ruleId === 'dictionary') return null;
    if (state.layers >= MAX_CONJUGATION_LAYERS) return null;

    const rule = CONJUGATION_RULES[ruleId];
    if (!rule) return null;
    if (!rule.accepts.includes(state.morphClass)) return null;
    if (!rule.canApply(state, verb)) return null;

    const next = rule.apply(state, verb);
    if (!next) return null;
    state = {
      ...next,
      breakdown: cleanBreakdown(next.breakdown),
    };
  }

  const ruleLabels = state.ruleIds.map((id) => CONJUGATION_RULES[id].label);
  const categoriesSet = new Set<FormCategory>();
  for (const id of state.ruleIds) {
    categoriesSet.add(CONJUGATION_RULES[id].category);
  }
  const categories = Array.from(categoriesSet);
  const primaryCategory: FormCategory = categories.includes('keigo')
    ? 'keigo'
    : categories.includes('advanced')
      ? 'advanced'
      : categories.includes('voice')
        ? 'voice'
        : 'basic';

  const meaning = composeIndonesianMeaning(verb, state.ruleIds);
  const breakdownText = state.breakdown.map((p) => p.kanji).join(' + ');

  return {
    key: `${verb.id}::${state.ruleIds.join('+')}`,
    verbId: verb.id,
    kanji: state.kanji,
    reading: state.reading,
    meaning,
    altKanji: state.altKanji,
    altReading: state.altReading,
    ruleIds: state.ruleIds,
    ruleLabels,
    primaryCategory,
    categories,
    layers: state.layers,
    resultClass: state.morphClass,
    breakdown: state.breakdown,
    breakdownText,
    searchKey: [
      state.kanji,
      state.reading,
      state.altKanji ?? '',
      state.altReading ?? '',
      meaning,
      breakdownText,
      ...ruleLabels,
      ...state.ruleIds,
      verb.kanji,
      verb.reading,
      verb.meaning,
    ]
      .join(' ')
      .toLowerCase(),
  };
}

/**
 * Returns all rules that can grammatically follow `currentRuleIds` on `verb`.
 */
export function getAvailableNextRules(
  verb: VerbEntry,
  currentRuleIds: RuleId[],
): RuleMeta[] {
  if (currentRuleIds.length >= MAX_CONJUGATION_LAYERS) return [];

  let state = createInitialState(verb);
  for (const id of currentRuleIds) {
    if (id === 'dictionary') return [];
    const r = CONJUGATION_RULES[id];
    if (!r || !r.accepts.includes(state.morphClass) || !r.canApply(state, verb)) {
      return [];
    }
    const next = r.apply(state, verb);
    if (!next) return [];
    state = next;
  }

  const out: RuleMeta[] = [];
  for (const rule of Object.values(CONJUGATION_RULES)) {
    if (rule.id === 'dictionary') continue;
    if (!rule.accepts.includes(state.morphClass)) continue;
    if (!rule.canApply(state, verb)) continue;
    out.push({
      id: rule.id,
      label: rule.label,
      shortTag: rule.shortTag,
      category: rule.category,
      slotOrder: rule.slotOrder,
      accepts: rule.accepts,
      resultClass: rule.resultClass,
    });
  }
  return out;
}

const CURATED_CHAINS: RuleId[][] = [
  // Layer 0
  ['dictionary'],

  // Layer 1: Basic
  ['masu'],
  ['nai'],
  ['ta'],
  ['te'],
  ['ba'],
  ['tara'],
  ['volitional'],
  ['imperative'],
  ['prohibitive'],
  ['zu'],

  // Layer 1: Voice
  ['potential'],
  ['passive'],
  ['causative'],
  ['causative_passive'],

  // Layer 1: Advanced & Keigo
  ['te_iru'],
  ['te_aru'],
  ['te_oku'],
  ['te_shimau'],
  ['te_miru'],
  ['te_iku'],
  ['te_kuru'],
  ['te_hoshii'],
  ['te_ageru'],
  ['te_morau'],
  ['te_kureru'],
  ['tai'],
  ['tagaru'],
  ['sugiru'],
  ['yasui'],
  ['nikui'],
  ['nagara'],
  ['sou'],
  ['hajimeru'],
  ['tsuzukeru'],
  ['nakereba_naranai'],
  ['hazu'],
  ['kamoshirenai'],
  ['rashii'],
  ['keigo_sonkei'],
  ['keigo_kenjou'],

  // Layer 2: Basic combinations & Voice + inflections
  ['nai', 'ta'],
  ['nai', 'te'],
  ['nai', 'ba'],
  ['nai', 'tara'],
  ['nai', 'masu'],
  ['nai', 'sou'],
  ['nai', 'hazu'],
  ['nai', 'kamoshirenai'],
  ['nai', 'rashii'],
  ['ta', 'hazu'],
  ['ta', 'kamoshirenai'],
  ['ta', 'rashii'],
  ['potential', 'masu'],
  ['potential', 'nai'],
  ['potential', 'ta'],
  ['potential', 'te'],
  ['potential', 'ba'],
  ['passive', 'masu'],
  ['passive', 'nai'],
  ['passive', 'ta'],
  ['passive', 'te'],
  ['passive', 'ba'],
  ['causative', 'masu'],
  ['causative', 'nai'],
  ['causative', 'ta'],
  ['causative', 'te'],
  ['causative', 'tai'],
  ['causative', 'te_kureru'],
  ['causative', 'te_morau'],
  ['causative', 'te_hoshii'],
  ['causative_passive', 'masu'],
  ['causative_passive', 'nai'],
  ['causative_passive', 'ta'],
  ['causative_passive', 'tai'],

  // Layer 2: Aspect / Desire / Ease + inflections
  ['te_iru', 'masu'],
  ['te_iru', 'nai'],
  ['te_iru', 'ta'],
  ['te_iru', 'te'],
  ['te_iru', 'nakereba_naranai'],
  ['te_iru', 'kamoshirenai'],
  ['te_iru', 'rashii'],
  ['te_aru', 'masu'],
  ['te_aru', 'nai'],
  ['te_oku', 'masu'],
  ['te_oku', 'ta'],
  ['te_oku', 'tai'],
  ['te_shimau', 'masu'],
  ['te_shimau', 'ta'],
  ['te_shimau', 'nai'],
  ['te_miru', 'masu'],
  ['te_miru', 'ta'],
  ['te_miru', 'tai'],
  ['te_iku', 'masu'],
  ['te_iku', 'ta'],
  ['te_kuru', 'masu'],
  ['te_kuru', 'nai'],
  ['te_kuru', 'ta'],
  ['te_hoshii', 'nai'],
  ['te_hoshii', 'ta'],
  ['te_ageru', 'masu'],
  ['te_ageru', 'ta'],
  ['te_morau', 'masu'],
  ['te_morau', 'tai'],
  ['te_kureru', 'masu'],
  ['te_kureru', 'ta'],
  ['tai', 'masu'],
  ['tai', 'nai'],
  ['tai', 'ta'],
  ['tai', 'te'],
  ['tai', 'ba'],
  ['tai', 'sugiru'],
  ['yasui', 'nai'],
  ['yasui', 'ta'],
  ['yasui', 'sugiru'],
  ['nikui', 'nai'],
  ['nikui', 'ta'],
  ['sugiru', 'ta'],
  ['sugiru', 'te'],
  ['sou', 'masu'],
  ['sou', 'nai'],
  ['sou', 'ta'],
  ['hajimeru', 'ta'],
  ['tsuzukeru', 'te_iru'],
  ['keigo_sonkei', 'masu'],
  ['keigo_sonkei', 'ta'],
  ['keigo_kenjou', 'masu'],
  ['keigo_kenjou', 'ta'],

  // Layer 3: Rich 3-layer stacks
  ['potential', 'nai', 'ta'],
  ['potential', 'nai', 'te'],
  ['potential', 'nai', 'ba'],
  ['passive', 'nai', 'ta'],
  ['passive', 'nai', 'te'],
  ['passive', 'te_iru', 'ta'],
  ['causative', 'tai', 'nai'],
  ['causative', 'tai', 'ta'],
  ['causative', 'tai', 'te'],
  ['causative', 'te_iru', 'ta'],
  ['causative', 'te_hoshii', 'nai'],
  ['causative', 'te_kureru', 'ta'],
  ['causative', 'nai', 'te'],
  ['causative_passive', 'nai', 'ta'],
  ['causative_passive', 'tai', 'nai'],
  ['te_iru', 'nai', 'ta'],
  ['te_iru', 'nai', 'te'],
  ['te_iru', 'ta', 'rashii'],
  ['te_iru', 'ta', 'hazu'],
  ['te_miru', 'tai', 'ta'],
  ['te_miru', 'tai', 'nai'],
  ['te_oku', 'tai', 'ta'],
  ['te_shimau', 'nai', 'ta'],
  ['te_iku', 'nai', 'ta'],
  ['te_kuru', 'nai', 'ta'],
  ['tai', 'nai', 'ta'],
  ['tai', 'nai', 'te'],
  ['tai', 'nai', 'ba'],
  ['tai', 'nai', 'sou'],
  ['tai', 'sugiru', 'ta'],
  ['yasui', 'nai', 'ta'],
  ['nikui', 'nai', 'ta'],
  ['nai', 'ta', 'hazu'],
  ['nai', 'ta', 'kamoshirenai'],
  ['nai', 'ta', 'rashii'],
  ['hajimeru', 'te_iru', 'ta'],
  ['tsuzukeru', 'te_iru', 'ta'],

  // Layer 4: Signature 4-layer stacks (max depth 4)
  ['causative', 'tai', 'nai', 'te'], // 待たせたくなくて
  ['causative', 'tai', 'nai', 'ta'], // 待たせたくなかった
  ['causative', 'tai', 'nai', 'ba'], // 待たせたくなければ
  ['causative', 'tai', 'nai', 'masu'], // 待たせたくないです
  ['causative', 'te_hoshii', 'nai', 'ta'], // 待たせてほしくなかった
  ['causative', 'te_hoshii', 'nai', 'te'], // 待たせてほしくなくて
  ['causative', 'te_miru', 'tai', 'ta'], // 待たせてみたかった
  ['causative', 'te_iru', 'nai', 'ta'], // 待たせていなかった
  ['causative_passive', 'tai', 'nai', 'te'], // 待たされたくなくて
  ['causative_passive', 'tai', 'nai', 'ta'], // 待たされたくなかった
  ['passive', 'te_iru', 'nai', 'ta'], // 待たれていなかった
  ['potential', 'nai', 'ta', 'kamoshirenai'], // 待てなかったかもしれない
  ['potential', 'nai', 'ta', 'rashii'], // 待てなかったらしい
  ['te_miru', 'tai', 'nai', 'ta'], // 待ってみたくなかった
  ['te_miru', 'tai', 'nai', 'te'], // 待ってみたくなくて
  ['te_iru', 'nai', 'ta', 'hazu'], // 待っていなかったはずだ
  ['te_oku', 'tai', 'nai', 'ta'], // 待っておきたくなかった
  ['hajimeru', 'te_iru', 'nai', 'ta'], // 待ち始めていなかった
];

const formCache = new Map<string, ConjugatedForm[]>();

function verbSignature(verb: VerbEntry): string {
  return [
    verb.id,
    verb.kanji,
    verb.reading,
    verb.meaning,
    verb.meaningPassive ?? '',
    verb.group,
    verb.irregular ?? 'none',
    verb.transitivity ?? 'both',
    verb.keigoOverride?.sonkeigo?.kanji ?? '',
    verb.keigoOverride?.kenjougo?.kanji ?? '',
  ].join('|');
}

/**
 * Generates all curated grammatical forms (0..4 layers) for a verb, memoized
 * by verb signature for fast UI filtering.
 */
export function generateVerbForms(verb: VerbEntry): ConjugatedForm[] {
  const sig = verbSignature(verb);
  const cached = formCache.get(sig);
  if (cached) return cached;

  const forms: ConjugatedForm[] = [];
  const seenKeys = new Set<string>();

  for (const chain of CURATED_CHAINS) {
    const form = applyRuleChain(verb, chain);
    if (!form) continue;
    if (seenKeys.has(form.key)) continue;
    seenKeys.add(form.key);
    forms.push(form);
  }

  formCache.set(sig, forms);
  return forms;
}

/**
 * Aligns kanji and kana segments so `<ruby>` only wraps kanji runs.
 */
export function buildRubyTokens(kanji: string, reading: string): RubyToken[] {
  if (!kanji) return [];
  if (kanji === reading) return [{ text: kanji }];

  const hasAnyKanji = Array.from(kanji).some(isKanjiChar);
  if (!hasAnyKanji) return [{ text: kanji }];

  interface Segment {
    text: string;
    isKanji: boolean;
  }

  const segments: Segment[] = [];
  for (const ch of Array.from(kanji)) {
    const k = isKanjiChar(ch);
    const prev = segments[segments.length - 1];
    if (prev && prev.isKanji === k) {
      prev.text += ch;
    } else {
      segments.push({ text: ch, isKanji: k });
    }
  }

  const totalKanjiChars = (idxFrom: number): number => {
    let count = 0;
    for (let i = idxFrom; i < segments.length; i++) {
      if (segments[i].isKanji) {
        count += Array.from(segments[i].text).length;
      } else {
        count += Array.from(segments[i].text).length;
      }
    }
    return count;
  };

  function align(segIdx: number, readPos: number): RubyToken[] | null {
    if (segIdx === segments.length) {
      return readPos === reading.length ? [] : null;
    }

    const seg = segments[segIdx];
    if (!seg.isKanji) {
      if (!reading.startsWith(seg.text, readPos)) return null;
      const rest = align(segIdx + 1, readPos + seg.text.length);
      if (!rest) return null;
      return [{ text: seg.text }, ...rest];
    }

    const minKanjiReadLen = Array.from(seg.text).length;
    const minRemaining = totalKanjiChars(segIdx + 1);
    const maxEnd = reading.length - minRemaining;

    for (let end = readPos + minKanjiReadLen; end <= maxEnd; end++) {
      const rest = align(segIdx + 1, end);
      if (rest) {
        return [{ text: seg.text, reading: reading.slice(readPos, end) }, ...rest];
      }
    }
    return null;
  }

  const aligned = align(0, 0);
  if (aligned) return aligned;

  return [{ text: kanji, reading }];
}

/**
 * Infers likely verb group & irregular hints for custom user verb input.
 */
export function detectVerbHints(
  kanji: string,
  reading: string,
): { group: VerbGroup; irregular: VerbIrregularType; godanRuLikeIchidan: boolean } {
  const k = kanji.trim();
  const r = reading.trim();

  if (k === '行く' || k === 'いく' || r === 'いく') {
    return { group: 'godan', irregular: 'iku', godanRuLikeIchidan: false };
  }
  if (k === 'ある' || r === 'ある') {
    return { group: 'godan', irregular: 'aru', godanRuLikeIchidan: false };
  }
  if (k === '問う' || k === 'とう' || r === 'とう' || k === '請う' || k === 'こう' || r === 'こう') {
    return { group: 'godan', irregular: 'tou', godanRuLikeIchidan: false };
  }
  if (['いらっしゃる', 'くださる', 'おっしゃる', 'なさる', 'ござる'].includes(k) ||
      ['いらっしゃる', 'くださる', 'おっしゃる', 'なさる', 'ござる'].includes(r)) {
    return { group: 'godan', irregular: 'honorific-ru', godanRuLikeIchidan: false };
  }
  if (k === 'くれる' || r === 'くれる') {
    return { group: 'ichidan', irregular: 'kureru', godanRuLikeIchidan: false };
  }
  if (k.endsWith('する') || r.endsWith('する')) {
    return { group: 'suru', irregular: 'none', godanRuLikeIchidan: false };
  }
  if (k === '来る' || k.endsWith('来る') || r === 'くる') {
    return { group: 'kuru', irregular: 'none', godanRuLikeIchidan: false };
  }

  if (r.endsWith('る')) {
    const prev = r.slice(-2, -1);
    const eAndIRow = 'いきしちにひみりぎじぢびぴえけせてねへめれげぜでべぺ';
    if (eAndIRow.includes(prev)) {
      return { group: 'ichidan', irregular: 'none', godanRuLikeIchidan: false };
    }
  }

  return { group: 'godan', irregular: 'none', godanRuLikeIchidan: false };
}
