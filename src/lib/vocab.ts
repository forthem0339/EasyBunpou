import type { SentenceToken } from '../types/bunpou';

export interface VocabDictionary {
  generatedAt: string;
  wordCount: number;
  formCount: number;
  /** lemma -> [reading, pos, meaningId] */
  words: Record<string, [string, string, string]>;
  /** surface -> [lemma, formNote?] */
  forms: Record<string, [string, string?]>;
}

export interface VocabLookupResult {
  surface: string;
  lemma: string;
  reading: string;
  pos: string;
  meaning: string;
  formNote?: string;
}

export interface VocabRun {
  tokens: SentenceToken[];
  vocab: VocabLookupResult | null;
}

const BASE_URL = import.meta.env.BASE_URL.endsWith('/')
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;

let vocabCache: VocabDictionary | null = null;
let vocabPromise: Promise<VocabDictionary | null> | null = null;

export async function loadVocabDictionary(): Promise<VocabDictionary | null> {
  if (vocabCache) return vocabCache;
  if (vocabPromise) return vocabPromise;
  vocabPromise = fetch(`${BASE_URL}data/vocab.json`)
    .then(async (res) => {
      if (!res.ok) return null;
      const data = (await res.json()) as VocabDictionary;
      vocabCache = data;
      return data;
    })
    .catch(() => null);
  return vocabPromise;
}

export function getCachedVocab(): VocabDictionary | null {
  return vocabCache;
}

function lookupExact(
  surface: string,
  dict: VocabDictionary,
): VocabLookupResult | null {
  const formHit = dict.forms[surface];
  if (formHit) {
    const [lemma, formNote] = formHit;
    const w = dict.words[lemma];
    if (w) {
      return {
        surface,
        lemma,
        reading: w[0],
        pos: w[1],
        meaning: w[2],
        formNote,
      };
    }
  }
  const wordHit = dict.words[surface];
  if (wordHit) {
    return {
      surface,
      lemma: surface,
      reading: wordHit[0],
      pos: wordHit[1],
      meaning: wordHit[2],
    };
  }
  return null;
}

const STOP_CHAR_RE = /^[\s　。、！？!?…「」『』（）\(\)・,\.\-:;〜～—]$/;

interface Atom {
  text: string;
  reading?: string;
  highlight?: boolean;
}

function tokensToAtoms(tokens: SentenceToken[]): Atom[] {
  const atoms: Atom[] = [];
  for (const tok of tokens) {
    if (tok.reading) {
      atoms.push({
        text: tok.text,
        reading: tok.reading,
        highlight: tok.highlight,
      });
    } else {
      for (const ch of tok.text) {
        atoms.push({
          text: ch,
          highlight: tok.highlight,
        });
      }
    }
  }
  return atoms;
}

function compactAtomsToTokens(atoms: Atom[]): SentenceToken[] {
  const out: SentenceToken[] = [];
  for (const a of atoms) {
    const prev = out[out.length - 1];
    if (
      prev &&
      !prev.reading &&
      !a.reading &&
      Boolean(prev.highlight) === Boolean(a.highlight)
    ) {
      prev.text += a.text;
    } else {
      out.push({
        text: a.text,
        ...(a.reading ? { reading: a.reading } : {}),
        ...(a.highlight ? { highlight: true } : {}),
      });
    }
  }
  return out;
}

/**
 * Splits a SentenceToken array into interactive vocabulary runs via longest-match,
 * while strictly preserving original ruby readings and bunpou highlight markers.
 */
export function segmentTokensWithVocab(
  tokens: SentenceToken[],
  dict: VocabDictionary | null,
): VocabRun[] {
  if (!dict || tokens.length === 0) {
    return [{ tokens, vocab: null }];
  }

  const atoms = tokensToAtoms(tokens);
  const n = atoms.length;
  const runs: VocabRun[] = [];
  let plainBuf: Atom[] = [];

  const flushPlain = () => {
    if (plainBuf.length > 0) {
      runs.push({ tokens: compactAtomsToTokens(plainBuf), vocab: null });
      plainBuf = [];
    }
  };

  let i = 0;
  while (i < n) {
    const ch = atoms[i].text;
    if (STOP_CHAR_RE.test(ch)) {
      plainBuf.push(atoms[i]);
      i++;
      continue;
    }

    let bestEnd = -1;
    let bestHit: VocabLookupResult | null = null;
    let acc = '';
    const maxEnd = Math.min(n, i + 10);

    for (let j = i; j < maxEnd; j++) {
      if (j > i && STOP_CHAR_RE.test(atoms[j].text)) break;
      acc += atoms[j].text;
      if (acc.length > 14) break;
      const hit = lookupExact(acc, dict);
      if (hit) {
        bestEnd = j + 1;
        bestHit = hit;
      }
    }

    if (bestHit && bestEnd > i) {
      flushPlain();
      runs.push({
        tokens: compactAtomsToTokens(atoms.slice(i, bestEnd)),
        vocab: bestHit,
      });
      i = bestEnd;
    } else {
      plainBuf.push(atoms[i]);
      i++;
    }
  }

  flushPlain();
  return runs;
}
