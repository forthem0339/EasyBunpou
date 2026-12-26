import type {
  GrammarEntry,
  ImmersionScene,
  SentenceToken,
} from '../types/bunpou';

export interface ClozeSegment {
  text: string;
  reading?: string;
  blankIndex?: number;
  inPhrase?: boolean;
}

export interface ClozePlan {
  mode: 'cloze' | 'identify';
  scene: ImmersionScene;
  segments: ClozeSegment[];
  blankAnswers: string[];
  fullPhrase: string;
  blankCount: number;
}

interface AtomicUnit {
  text: string;
  reading?: string;
  kana: string;
}

const TRAILING_PUNCT_RE = /^[かよわねぞなのしけどから？?！!。、…\s]+$/;

function toHiragana(str: string): string {
  return str.replace(/[\u30a1-\u30f6]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x60),
  );
}

function expandAnchorVariants(baseAnchor: string): string[] {
  const set = new Set<string>();
  const clean = baseAnchor.replace(/[？?！!。、…\s]+$/g, '').trim();
  if (!clean) return [];
  set.add(clean);

  const add = (s: string) => {
    if (s && s.length >= 1) set.add(s);
  };

  // Voiced て/た variants (飲んでから, 遊んでください, 泳いでもいい)
  if (clean.startsWith('て')) add('で' + clean.slice(1));
  if (clean.startsWith('た')) add('だ' + clean.slice(1));
  if (clean.startsWith('ちゃ')) add('じゃ' + clean.slice(2));
  if (clean.startsWith('とく')) add('どく' + clean.slice(2));

  // Colloquial particle drops
  if (clean.includes('ことが')) add(clean.replace('ことが', 'こと'));
  if (clean.includes('のは')) add(clean.replace('のは', 'の'));
  if (clean.includes('には')) add(clean.replace('には', 'に'));

  // Inflections on common endings
  const seed = [...set];
  for (const s of seed) {
    if (s.endsWith('です')) {
      const stem = s.slice(0, -2);
      add(stem + 'だ');
      add(stem + 'でした');
      add(stem + 'だった');
      add(stem + 'ですか');
      add(stem + 'でしょう');
      if (stem.length >= 2) add(stem);
    }
    if (s.endsWith('だ')) {
      const stem = s.slice(0, -1);
      add(stem + 'です');
      add(stem + 'だった');
      add(stem + 'でした');
      add(stem + 'な');
      add(stem + 'の');
      add(stem + 'だろう');
      if (stem.length >= 2) add(stem);
    }
    if (s.endsWith('います')) {
      const stem = s.slice(0, -3);
      add(stem + 'いる');
      add(stem + 'いた');
      add(stem + 'いました');
      add(stem + 'いません');
      add(stem + 'いない');
      add(stem + 'います');
      add(stem + 'る'); // てる / でる
      add(stem + 'た'); // てた / でた
      add(stem + 'て');
    }
    if (s.endsWith('ます')) {
      const stem = s.slice(0, -2);
      add(stem + 'ました');
      add(stem + 'ません');
      add(stem + 'ませんでした');
      add(stem + 'ましょう');
      add(stem + 'る');
      add(stem + 'た');
      add(stem + 'ない');
    }
    if (s.endsWith('ません')) {
      const stem = s.slice(0, -3);
      add(stem + 'ない');
      add(stem + 'なかった');
      add(stem + 'ませんでした');
      add(stem + 'ないです');
      add(stem + 'なくちゃ');
      add(stem + 'なきゃ');
    }
    if (s.endsWith('ない')) {
      const stem = s.slice(0, -2);
      add(stem + 'なかった');
      add(stem + 'ません');
      add(stem + 'ませんでした');
      add(stem + 'なくて');
      add(stem + 'ないです');
      add(stem + 'ず');
      add(stem + 'ずに');
      add(stem + 'ん');
      add(stem + 'ねえ');
    }
    if (s.endsWith('たい')) {
      const stem = s.slice(0, -1);
      add(stem + 'かった');
      add(stem + 'くない');
      add(stem + 'くなかった');
      add(s + 'です');
      add(stem + 'がる');
      add(stem + 'がっている');
    }
    if (s.endsWith('ください')) {
      add(s.slice(0, -4) + '下さい');
      add(s.slice(0, -4) + 'くれ');
      add(s.slice(0, -4) + 'ちょうだい');
    }
    if (s.endsWith('しまう')) {
      const stem = s.slice(0, -3);
      add(stem + 'しまった');
      add(stem + 'しまいます');
      add(stem + 'しまいました');
      add(stem + 'ちゃう');
      add(stem + 'ちゃった');
      add(stem + 'じゃう');
      add(stem + 'じゃった');
    }
    if (s.endsWith('できる')) {
      const stem = s.slice(0, -3);
      add(stem + 'できます');
      add(stem + 'できた');
      add(stem + 'できました');
      add(stem + 'できない');
      add(stem + 'できません');
      add(stem + 'できなかった');
    }
    if (s.endsWith('る')) {
      const stem = s.slice(0, -1);
      if (stem.length >= 2) {
        add(stem + 'ます');
        add(stem + 'ました');
        add(stem + 'ません');
        add(stem + 'た');
        add(stem + 'て');
        add(stem + 'ない');
        add(stem + 'なかった');
        add(stem + 'ている');
        add(stem + 'ています');
        add(stem + 'てる');
        add(stem + 'れる');
        add(stem + 'れない');
        add(stem + 'れません');
      }
    }
    if (s.endsWith('く')) {
      const stem = s.slice(0, -1);
      if (stem.length >= 2) {
        add(stem + 'きます');
        add(stem + 'いた');
        add(stem + 'いて');
        add(stem + 'かない');
      }
    }
  }

  return [...set];
}

function extractAnchorGroups(grammar: string, variants: string[]): {
  allAnchors: string[];
  splitParts: string[][];
} {
  const rawList = [grammar, ...variants];
  const all = new Set<string>();
  const splitParts: string[][] = [];

  for (const raw of rawList) {
    // Include BOTH form without parenthetical text (e.g. ながら) AND form keeping parenthetical chars (e.g. ながらも, とおりに)
    const forms = new Set([
      raw
        .replace(/（[^）]*）/g, '')
        .replace(/\([^)]*\)/g, '')
        .replace(/[①②③④⑤]/g, '')
        .trim(),
      raw
        .replace(/[（）\(\)①②③④⑤]/g, '')
        .trim(),
    ]);

    for (const cleaned of forms) {
      for (const part of cleaned.split(/[・／/]/)) {
        const p = part.trim();
        if (!p) continue;

        const rawSegs = p
          .split(/[〜～]+/)
          .map((s) =>
            s
              .replace(/^[ＡＢＮＶA-Za-z0-9＋+\-\s]+/, '')
              .replace(/[ＡＢＮＶA-Za-z0-9＋+\-\s]+$/, '')
              .trim(),
          )
          .filter(Boolean);

        if (rawSegs.length >= 2) {
          splitParts.push(rawSegs);
        }
        for (const seg of rawSegs) {
          for (const v of expandAnchorVariants(seg)) {
            all.add(v);
          }
        }
      }
    }
  }

  return {
    allAnchors: [...all].sort((a, b) => b.length - a.length),
    splitParts,
  };
}

function tokensToAtomicUnits(tokens: SentenceToken[]): AtomicUnit[] {
  const units: AtomicUnit[] = [];
  for (const tok of tokens) {
    if (tok.reading) {
      units.push({
        text: tok.text,
        reading: tok.reading,
        kana: toHiragana(tok.reading),
      });
    } else {
      for (const ch of tok.text) {
        units.push({ text: ch, kana: toHiragana(ch) });
      }
    }
  }
  return units;
}

function findBestAnchorSpan(
  units: AtomicUnit[],
  anchors: string[],
): { start: number; end: number } | null {
  const n = units.length;
  if (n === 0) return null;

  const fullText = units.map((u) => u.text).join('');
  const fullKana = units.map((u) => u.kana).join('');

  // Exact full-run match
  for (const anchor of anchors) {
    const anchorKana = toHiragana(anchor);
    if (fullText === anchor || fullKana === anchorKana) {
      return { start: 0, end: n };
    }
  }

  // Sub-span search: prefer longest anchor near the end of the run (so verb stem stays visible!)
  let best: { start: number; end: number; score: number } | null = null;

  for (const anchor of anchors) {
    // Avoid accidental 1-char hits inside a multi-char highlighted word unless it is a clean suffix particle
    if (anchor.length === 1 && n > 2) continue;
    const anchorKana = toHiragana(anchor);

    for (let start = 0; start < n; start++) {
      let accText = '';
      let accKana = '';
      for (let end = start + 1; end <= n; end++) {
        accText += units[end - 1].text;
        accKana += units[end - 1].kana;

        if (accText.length > anchor.length + 3 && accKana.length > anchorKana.length + 3) {
          break;
        }

        if (accText === anchor || accKana === anchorKana) {
          const trailingText = units
            .slice(end)
            .map((u) => u.text)
            .join('');
          const atCleanEnd = end === n || TRAILING_PUNCT_RE.test(trailingText);
          const atStart = start === 0;
          if (!atCleanEnd && !atStart) continue;

          // Score: prioritize longer grammar matches and suffix matches that leave a stem intact
          const score =
            anchor.length * 100 +
            (atCleanEnd ? 30 : 0) +
            (start > 0 ? 15 : 0);

          if (!best || score > best.score) {
            best = { start, end, score };
          }
        }
      }
    }
  }

  return best ? { start: best.start, end: best.end } : null;
}

function pushSegment(list: ClozeSegment[], seg: ClozeSegment) {
  if (!seg.text) return;
  const prev = list[list.length - 1];
  if (
    prev &&
    !prev.reading &&
    !seg.reading &&
    prev.blankIndex === seg.blankIndex &&
    Boolean(prev.inPhrase) === Boolean(seg.inPhrase)
  ) {
    prev.text += seg.text;
    return;
  }
  list.push({ ...seg });
}

function analyzeSceneForCloze(
  entry: GrammarEntry,
  scene: ImmersionScene,
): { plan: ClozePlan; qualityScore: number } {
  const { allAnchors } = extractAnchorGroups(entry.grammar, entry.variants);

  // Group tokens into alternating normal and highlighted runs
  const runs: { highlight: boolean; tokens: SentenceToken[] }[] = [];
  for (const tok of scene.tokens) {
    const hl = Boolean(tok.highlight);
    const prev = runs[runs.length - 1];
    if (prev && prev.highlight === hl) {
      prev.tokens.push(tok);
    } else {
      runs.push({ highlight: hl, tokens: [tok] });
    }
  }

  const hlRuns = runs.filter((r) => r.highlight);
  const fullPhrase = hlRuns
    .map((r) => r.tokens.map((t) => t.text).join(''))
    .join(' … ');

  const fallbackIdentify: ClozePlan = {
    mode: 'identify',
    scene,
    segments: scene.tokens.map((t) => ({
      text: t.text,
      reading: t.reading,
      inPhrase: Boolean(t.highlight),
    })),
    blankAnswers: [],
    fullPhrase,
    blankCount: 0,
  };

  if (hlRuns.length === 0 || hlRuns.length > 2) {
    return { plan: fallbackIdentify, qualityScore: 0 };
  }

  const segments: ClozeSegment[] = [];
  const blankAnswers: string[] = [];
  let matchedEveryRun = true;
  let preservedPrefixStem = false;
  let blankCharCount = 0;

  for (const run of runs) {
    if (!run.highlight) {
      for (const tok of run.tokens) {
        pushSegment(segments, { text: tok.text, reading: tok.reading });
      }
      continue;
    }

    const units = tokensToAtomicUnits(run.tokens);
    const span = findBestAnchorSpan(units, allAnchors);
    if (!span) {
      matchedEveryRun = false;
      break;
    }

    if (span.start > 0) preservedPrefixStem = true;
    const blankIdx = blankAnswers.length;
    let blankText = '';

    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (i >= span.start && i < span.end) {
        blankText += u.text;
        pushSegment(segments, {
          text: u.text,
          reading: u.reading,
          blankIndex: blankIdx,
          inPhrase: true,
        });
      } else {
        pushSegment(segments, {
          text: u.text,
          reading: u.reading,
          inPhrase: true,
        });
      }
    }

    blankAnswers.push(blankText);
    blankCharCount += blankText.length;
  }

  const totalChars = scene.plainText.replace(/\s+/g, '').length;
  const visibleChars = totalChars - blankCharCount;

  // Reject cloze if any highlighted run failed clean anchor extraction or if blank hides >70% of sentence
  if (
    !matchedEveryRun ||
    blankAnswers.length === 0 ||
    visibleChars < 3 ||
    blankCharCount / Math.max(1, totalChars) > 0.72
  ) {
    return { plan: fallbackIdentify, qualityScore: 10 };
  }

  const qualityScore =
    100 +
    (blankAnswers.length === 1 ? 25 : 5) +
    (preservedPrefixStem ? 15 : 0) +
    (scene.picture ? 10 : 0) +
    (scene.audio ? 10 : 0);

  return {
    plan: {
      mode: 'cloze',
      scene,
      segments,
      blankAnswers,
      fullPhrase,
      blankCount: blankAnswers.length,
    },
    qualityScore,
  };
}

/**
 * Selects the best immersion scene for a grammar entry and builds either a
 * stem-preserving Cloze plan (`本を読み [ ＿＿＿ ] 食べるな`) or, when the grammar
 * is a whole-word conjugation / inseparable expression, a clean Pattern-in-Context
 * identification plan so no verb stem ever vanishes ambiguously.
 */
export function buildExerciseClozePlan(entry: GrammarEntry): ClozePlan | null {
  const sceneCandidates = entry.immersionScenes.filter((s) =>
    s.tokens.some((t) => t.highlight),
  );

  // Fallback to textbook examples if an entry has no immersion scenes
  const candidates: ImmersionScene[] =
    sceneCandidates.length > 0
      ? sceneCandidates
      : entry.examples
          .filter((ex) => ex.tokens.some((t) => t.highlight))
          .map((ex) => ({
            id: ex.id,
            tokens: ex.tokens,
            plainText: ex.plainText,
            translation: ex.translation,
            picture: '',
            audio: ex.audio,
            sourceAnime: 'Kalimat buku teks',
            fromDeck: ex.fromDeck,
            moriIdx: ex.moriIdx,
          }));

  if (candidates.length === 0) return null;

  let best: { plan: ClozePlan; qualityScore: number } | null = null;
  for (const scene of candidates) {
    const res = analyzeSceneForCloze(entry, scene);
    if (!best || res.qualityScore > best.qualityScore) {
      best = res;
    }
  }
  return best?.plan ?? null;
}

/**
 * Turns a canonical grammar label like `〜ながら` or `もしかすると〜かもしれない`
 * into natural preview piece(s) to display live inside blank slot(s) when selected.
 */
export function previewOptionInBlank(grammar: string, blankIndex: number, blankCount: number): string {
  const cleaned = grammar
    .replace(/（[^）]*）/g, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/[①②③④⑤]/g, '')
    .split(/[・／/]/)[0]
    .trim();

  const parts = cleaned
    .split(/[〜～]+/)
    .map((p) => p.replace(/^[ＡＢＮＶNＶ\-＋+]+|[ＡＢＮＶNＶ\-＋+]+$/g, '').trim())
    .filter(Boolean);

  if (blankCount > 1 && parts.length >= blankCount) {
    return parts[blankIndex] ?? parts[0] ?? cleaned;
  }
  return parts.join('〜') || cleaned.replace(/[〜～]/g, '');
}
