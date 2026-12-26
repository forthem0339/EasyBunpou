/**
 * Build tailored, morphologically verified exercise bank (`public/data/exercises.json`)
 * for ALL 609 EasyBunpou grammar entries using kuromoji + Japanese verb/adjective conjugator.
 *
 * Eliminates:
 * - Raw category labels ("使役形", "受身形", "可能形") pasted into Japanese sentences
 * - Random incompatible distractors (mixing verb conjugations, conjunctions, and phrase suffixes)
 * - Trivial "identify" questions that spoil the answer in the underlined text
 * - Ambiguous duplicate options or synonyms
 *
 * Usage: node scripts/build-exercises.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import kuromoji from 'kuromoji';

const ROOT = process.cwd();
const LEVELS_DIR = path.join(ROOT, 'public', 'data', 'levels');
const MINDMAP_PATH = path.join(ROOT, 'public', 'data', 'mindmap.json');
const OUT_PATH = path.join(ROOT, 'public', 'data', 'exercises.json');

// =========================================================
// 1. JAPANESE MORPHOLOGICAL CONJUGATION ENGINE
// =========================================================
const GODAN_ROWS = {
  う: { a: 'わ', i: 'い', e: 'え', o: 'お', te: 'って', ta: 'った' },
  く: { a: 'か', i: 'き', e: 'け', o: 'こ', te: 'いて', ta: 'いた' },
  ぐ: { a: 'が', i: 'ぎ', e: 'げ', o: 'ご', te: 'いで', ta: 'いだ' },
  す: { a: 'さ', i: 'し', e: 'せ', o: 'そ', te: 'して', ta: 'した' },
  つ: { a: 'た', i: 'ち', e: 'て', o: 'と', te: 'って', ta: 'った' },
  ぬ: { a: 'な', i: 'に', e: 'ね', o: 'の', te: 'んで', ta: 'んだ' },
  ぶ: { a: 'ば', i: 'び', e: 'べ', o: 'ぼ', te: 'んで', ta: 'んだ' },
  む: { a: 'ま', i: 'み', e: 'め', o: 'も', te: 'んで', ta: 'んだ' },
  る: { a: 'ら', i: 'り', e: 'れ', o: 'ろ', te: 'って', ta: 'った' },
};

function conjugateVerb(lemma, ctype) {
  if (!lemma || lemma.length === 0) return null;
  const isIchidan = ctype.includes('一段');
  const isKuru = ctype.includes('カ変') || lemma === '来る' || lemma === 'くる';
  const isSuru = ctype.includes('サ変') || lemma === 'する' || lemma.endsWith('する');
  const isGodan = ctype.includes('五段');

  if (isKuru) {
    const pre = lemma.slice(0, -2);
    const useKanji = lemma.endsWith('来る');
    const k = useKanji ? '来' : 'く';
    const ki = useKanji ? '来' : 'き';
    const ko = useKanji ? '来' : 'こ';
    return {
      dict: `${pre}${k}る`,
      masu: `${pre}${ki}ます`,
      masen: `${pre}${ki}ません`,
      mashita: `${pre}${ki}ました`,
      ta: `${pre}${ki}た`,
      te: `${pre}${ki}て`,
      nai: `${pre}${ko}ない`,
      nakatta: `${pre}${ko}なかった`,
      teiru: `${pre}${ki}ている`,
      teimasu: `${pre}${ki}ています`,
      potential: `${pre}${ko}られる`,
      potentialMasu: `${pre}${ko}られます`,
      potentialTa: `${pre}${ko}られた`,
      passive: `${pre}${ko}られる`,
      passiveMasu: `${pre}${ko}られます`,
      passiveTa: `${pre}${ko}られた`,
      passiveMashita: `${pre}${ko}られました`,
      passiveNai: `${pre}${ko}られない`,
      causative: `${pre}${ko}させる`,
      causativeMasu: `${pre}${ko}させます`,
      causativeTa: `${pre}${ko}させた`,
      causativeMashita: `${pre}${ko}させました`,
      causativeTe: `${pre}${ko}させて`,
      causativeTai: `${pre}${ko}させたい`,
      volitional: `${pre}${ko}よう`,
      imperative: `${pre}${ko}い`,
      prohibitive: `${pre}${k}るな`,
      ba: `${pre}${k}れば`,
    };
  }

  if (isSuru) {
    const pre = lemma.slice(0, -2);
    return {
      dict: `${pre}する`,
      masu: `${pre}します`,
      masen: `${pre}しません`,
      mashita: `${pre}しました`,
      ta: `${pre}した`,
      te: `${pre}して`,
      nai: `${pre}しない`,
      nakatta: `${pre}しなかった`,
      teiru: `${pre}している`,
      teimasu: `${pre}しています`,
      potential: `${pre}できる`,
      potentialMasu: `${pre}できます`,
      potentialTa: `${pre}できた`,
      passive: `${pre}される`,
      passiveMasu: `${pre}されます`,
      passiveTa: `${pre}された`,
      passiveMashita: `${pre}されました`,
      passiveNai: `${pre}されない`,
      causative: `${pre}させる`,
      causativeMasu: `${pre}させます`,
      causativeTa: `${pre}させた`,
      causativeMashita: `${pre}させました`,
      causativeTe: `${pre}させて`,
      causativeTai: `${pre}させたい`,
      volitional: `${pre}しよう`,
      imperative: `${pre}しろ`,
      prohibitive: `${pre}するな`,
      ba: `${pre}すれば`,
    };
  }

  if (isIchidan && lemma.endsWith('る')) {
    const stem = lemma.slice(0, -1);
    return {
      dict: lemma,
      masu: `${stem}ます`,
      masen: `${stem}ません`,
      mashita: `${stem}ました`,
      ta: `${stem}た`,
      te: `${stem}て`,
      nai: `${stem}ない`,
      nakatta: `${stem}なかった`,
      teiru: `${stem}ている`,
      teimasu: `${stem}ています`,
      potential: `${stem}られる`,
      potentialMasu: `${stem}られます`,
      potentialTa: `${stem}られた`,
      passive: `${stem}られる`,
      passiveMasu: `${stem}られます`,
      passiveTa: `${stem}られた`,
      passiveMashita: `${stem}られました`,
      passiveNai: `${stem}られない`,
      causative: `${stem}させる`,
      causativeMasu: `${stem}させます`,
      causativeTa: `${stem}させた`,
      causativeMashita: `${stem}させました`,
      causativeTe: `${stem}させて`,
      causativeTai: `${stem}させたい`,
      volitional: `${stem}よう`,
      imperative: `${stem}ろ`,
      prohibitive: `${lemma}な`,
      ba: `${stem}れば`,
    };
  }

  if (isGodan) {
    const last = lemma.slice(-1);
    const row = GODAN_ROWS[last];
    if (!row) return null;
    const stem = lemma.slice(0, -1);
    const isIku = lemma === '行く' || lemma === 'いく' || lemma.endsWith('行く');
    const te = isIku ? `${stem}って` : `${stem}${row.te}`;
    const ta = isIku ? `${stem}った` : `${stem}${row.ta}`;
    return {
      dict: lemma,
      masu: `${stem}${row.i}ます`,
      masen: `${stem}${row.i}ません`,
      mashita: `${stem}${row.i}ました`,
      ta,
      te,
      nai: `${stem}${row.a}ない`,
      nakatta: `${stem}${row.a}なかった`,
      teiru: `${te}いる`,
      teimasu: `${te}います`,
      potential: `${stem}${row.e}る`,
      potentialMasu: `${stem}${row.e}ます`,
      potentialTa: `${stem}${row.e}た`,
      passive: `${stem}${row.a}れる`,
      passiveMasu: `${stem}${row.a}れます`,
      passiveTa: `${stem}${row.a}れた`,
      passiveMashita: `${stem}${row.a}られました` && `${stem}${row.a}れました`,
      passiveNai: `${stem}${row.a}れない`,
      causative: `${stem}${row.a}せる`,
      causativeMasu: `${stem}${row.a}せます`,
      causativeTa: `${stem}${row.a}せた`,
      causativeMashita: `${stem}${row.a}せました`,
      causativeTe: `${stem}${row.a}せて`,
      causativeTai: `${stem}${row.a}せたい`,
      volitional: `${stem}${row.o}う`,
      imperative: `${stem}${row.e}`,
      prohibitive: `${lemma}な`,
      ba: `${stem}${row.e}ば`,
    };
  }

  return null;
}

// =========================================================
// 2. GRAMMAR CATEGORY CLASSIFIER (NO MIXING INCOMPATIBLE TYPES!)
// =========================================================
const CONJUGATION_ENTRY_RULES = {
  'n3-sou-001': { target: 'causative', prompt: 'Pilih bentuk 使役形 (kausatif: menyuruh/mengizinkan) yang tepat' },
  'n4-074': { target: 'causative', prompt: 'Pilih bentuk 使役形 (〜せる・〜させる) yang tepat' },
  'n3-sou-002': { target: 'passive', prompt: 'Pilih bentuk 受け身形 (pasif: di-...) yang tepat' },
  'n4-038': { target: 'passive', prompt: 'Pilih bentuk 受身形 (pasif langsung) yang tepat' },
  'n4-039': { target: 'passive', prompt: 'Pilih bentuk 受身形 (pasif merugikan) yang tepat' },
  'n4-040': { target: 'passive', prompt: 'Pilih bentuk 受身形 (pasif benda/umum) yang tepat' },
  'n4-005': { target: 'potential', prompt: 'Pilih bentuk 可能形 (potensial: bisa...) yang tepat' },
  'n4-016': { target: 'volitional', prompt: 'Pilih bentuk 意向形 (ajakan/kehendak) yang tepat' },
  'n4-024': { target: 'imperative', prompt: 'Pilih bentuk 命令形 (perintah langsung) yang tepat' },
  'n4-026': { target: 'prohibitive', prompt: 'Pilih bentuk 禁止形 (larangan keras) yang tepat' },
  'n4-034': { target: 'ba', prompt: 'Pilih bentuk 条件形 (syarat 〜ば) yang tepat' },
  'n4-078': { target: 'passive', prompt: 'Pilih bentuk 尊敬の〜れる・〜られる (hormat) yang tepat' },
  'n5-068': { target: 'plain_verb', prompt: 'Pilih bentuk 普通体 (kata kerja bentuk biasa) yang tepat' },
  'n4-009': { target: 'teiru', prompt: 'Pilih bentuk Ｖています (kebiasaan/berlangsung) yang tepat' },
  'n4-011': { target: 'teiru', prompt: 'Pilih bentuk 自動詞＋ています (hasil keadaan) yang tepat' },
};

// Fixed curated distractor pools for closed-class grammatical sets (demonstratives, keigo, conjunctions, etc.)
const CLOSED_SET_POOLS = {
  // Demonstratives
  'n5-005': ['これ', 'それ', 'あれ', 'どれ'],
  'n5-006': ['この', 'その', 'あの', 'どの'],
  'n5-007': ['ここ', 'そこ', 'あそこ', 'どこ'],
  'n5-008': ['こちら', 'そちら', 'あちら', 'どちら'],
  'n5-027': ['どう', 'どんな', 'どれ', 'どこ'],
  'n5-028': ['よく', 'だいたい', '少し', 'ぜんぜん', 'とても', 'あまり'],
  'n5-032': ['の上', 'の下', 'の中', 'の隣', 'の前', 'の後ろ'],
  // Giving/receiving
  'n5-022': ['もらいました', 'あげました', 'くれました', '貸しました'],
  'n5-023': ['あげます', 'もらいます', 'くれます', '借ります'],
  'n5-081': ['くれた', 'あげた', 'もらった', '貸した'],
  // Keigo
  'n4-054': ['さしあげます', 'いただきます', 'くださいます', 'やります'],
  'n4-077': ['いらっしゃいます', 'おっしゃいます', '召し上がります', 'ご覧になります', 'おります', '参ります'],
  'n4-080': ['申します', '参ります', 'おります', 'いたします', 'いらっしゃいます', 'おっしゃいます'],
  'n4-081': ['伺います', '拝見します', 'お目にかかります', 'いらっしゃいます', 'ご覧になります'],
  'n3-mori-014': ['お目にかかります', '拝見します', '伺います', '参ります'],
  'n3-mori-016': ['伺います', '拝見します', 'お目にかかります', 'いたします'],
  'n2-123': ['おいでになる', 'いらっしゃる', '参られる', '申される'],
  'n2-124': ['ご存知ですか', 'ご覧ですか', 'お越しですか', 'お召し上がりですか'],
  'n1-124': ['お越しになる', 'お召し上がりになる', 'ご覧になる', 'おっしゃる'],
  // Conjunctions (sentence-initial!)
  'n3-sou-079': ['つまり', 'ところが', 'ところで', 'ですから', 'その結果', 'そのうえ'],
  'n3-sou-080': ['そのために', 'ところが', 'ところで', 'つまり', 'それとも'],
  'n3-sou-081': ['なぜなら', 'ところが', 'ところで', 'つまり', 'その結果'],
  'n3-sou-082': ['その結果', 'ところが', 'ところで', 'つまり', 'それとも'],
  'n3-sou-103': ['ですから', 'ところが', 'ところで', 'つまり', 'それとも'],
  'n3-sou-104': ['ところが', 'ですから', 'ところで', 'つまり', 'その結果'],
  'n3-sou-105': ['だけど', 'だから', 'ところで', 'つまり', 'それとも'],
  'n3-sou-106': ['ところで', 'ところが', 'ですから', 'つまり', 'その結果'],
  'n3-sou-108': ['もしも', 'まさか', 'まるで', 'わざわざ', 'せっかく'],
  'n3-sou-126': ['そのうえ', 'ところが', 'ところで', 'つまり', 'それとも'],
  'n3-sou-127': ['それと', 'ところが', 'ですから', 'つまり', 'それとも'],
  'n3-sou-128': ['それとも', 'ところが', 'ですから', 'つまり', 'そのうえ'],
  // Adjectives & basic special
  'n5-002': ['の', 'は', 'を', 'に', 'で'],
  'n5-004': ['そうです', 'ちがいます', 'あります', 'います'],
  'n5-011': ['に', 'で', 'へ', 'を', 'から'],
  'n5-039': ['どのくらい', 'いくつ', 'いつ', 'どこ', 'だれ'],
  'n4-006': ['見える', '聞こえる', '見る', '聞く'],
};

const META_LABEL_RE =
  /形|体|尊敬|謙譲|自動詞|他動詞|形容詞|助数詞|期間|頻度|位置|[ＡＢＮＶA-Za-z0-9＋+\/／・①②③④⑤]/;

function isCleanPhrasePattern(grammar) {
  if (META_LABEL_RE.test(grammar)) return false;
  return grammar.includes('〜') || grammar.includes('～');
}

function cleanSurfaceOption(grammar) {
  return grammar
    .replace(/（[^）]*）/g, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/[①②③④⑤]/g, '')
    .split(/[・／/]/)[0]
    .replace(/[〜～]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' … ');
}

function shortMeaning(text) {
  const clean = (text || '').split('—')[0].trim();
  return clean.length > 62 ? `${clean.slice(0, 59)}...` : clean;
}

function seededRand(seedStr) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return () => {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    return h / 0x100000000;
  };
}

function detShuffle(arr, seedStr) {
  const rand = seededRand(seedStr);
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// =========================================================
// 3. SENTENCE BLANKING & CONJUGATION QUESTION BUILDERS
// =========================================================
function getHighlightRuns(tokens) {
  const runs = [];
  for (let i = 0; i < tokens.length; i++) {
    const hl = Boolean(tokens[i].highlight);
    const prev = runs[runs.length - 1];
    if (prev && prev.highlight === hl) {
      prev.tokens.push(tokens[i]);
    } else {
      runs.push({ highlight: hl, tokens: [tokens[i]] });
    }
  }
  return runs;
}

function extractPhraseAnchors(entry) {
  const anchors = new Set();
  for (const raw of [entry.grammar, ...(entry.variants || [])]) {
    const forms = [
      raw.replace(/（[^）]*）/g, '').replace(/\([^)]*\)/g, '').replace(/[①②③④⑤]/g, ''),
      raw.replace(/[（）\(\)①②③④⑤]/g, ''),
    ];
    for (const f of forms) {
      for (const part of f.split(/[・／/]/)) {
        for (const seg of part.split(/[〜～]+/)) {
          const s = seg
            .replace(/^[ＡＢＮＶA-Za-z0-9＋+\-\s]+/, '')
            .replace(/[ＡＢＮＶA-Za-z0-9＋+\-\s]+$/, '')
            .trim();
          if (s) anchors.add(s);
          // Common inflected variants
          if (s.endsWith('です')) {
            const st = s.slice(0, -2);
            anchors.add(st + 'だ');
            anchors.add(st + 'でした');
            anchors.add(st + 'だった');
            if (st.length >= 2) anchors.add(st);
          }
          if (s.endsWith('だ')) {
            const st = s.slice(0, -1);
            anchors.add(st + 'です');
            anchors.add(st + 'だった');
            anchors.add(st + 'な');
            if (st.length >= 2) anchors.add(st);
          }
          if (s.endsWith('ます')) {
            const st = s.slice(0, -2);
            anchors.add(st + 'ました');
            anchors.add(st + 'ません');
            anchors.add(st + 'る');
            anchors.add(st + 'た');
            anchors.add(st + 'ない');
          }
          if (s.endsWith('ない')) {
            const st = s.slice(0, -2);
            anchors.add(st + 'なかった');
            anchors.add(st + 'ません');
            anchors.add(st + 'なくて');
            anchors.add(st + 'ずに');
          }
          if (s.startsWith('て')) anchors.add('で' + s.slice(1));
          if (s.startsWith('た')) anchors.add('だ' + s.slice(1));
          if (s.endsWith('る') && s.length >= 3) {
            const st = s.slice(0, -1);
            anchors.add(st + 'ます');
            anchors.add(st + 'ました');
            anchors.add(st + 'た');
            anchors.add(st + 'て');
            anchors.add(st + 'ない');
          }
        }
      }
    }
  }
  return [...anchors].filter(Boolean).sort((a, b) => b.length - a.length);
}

function buildSegmentsFromSpan(tokens, blankStartChar, blankEndChar) {
  const segs = [];
  let cursor = 0;
  for (const tok of tokens) {
    const tLen = tok.text.length;
    const tStart = cursor;
    const tEnd = cursor + tLen;
    cursor = tEnd;

    if (tEnd <= blankStartChar || tStart >= blankEndChar) {
      segs.push({ text: tok.text, ...(tok.reading ? { reading: tok.reading } : {}) });
    } else if (tStart >= blankStartChar && tEnd <= blankEndChar) {
      segs.push({
        text: tok.text,
        ...(tok.reading ? { reading: tok.reading } : {}),
        blank: true,
      });
    } else if (tok.reading) {
      // Never split a kanji token with reading across a blank boundary
      segs.push({ text: tok.text, reading: tok.reading, blank: true });
    } else {
      const pre = tok.text.slice(0, Math.max(0, blankStartChar - tStart));
      const mid = tok.text.slice(
        Math.max(0, blankStartChar - tStart),
        Math.min(tLen, blankEndChar - tStart),
      );
      const post = tok.text.slice(Math.min(tLen, blankEndChar - tStart));
      if (pre) segs.push({ text: pre });
      if (mid) segs.push({ text: mid, blank: true });
      if (post) segs.push({ text: post });
    }
  }
  return segs;
}

function getSentencePool(entry) {
  // Prefer clean textbook examples first for grammatical precision, plus anime immersion scenes
  const items = [];
  for (const ex of entry.examples || []) {
    if (ex.tokens?.some((t) => t.highlight)) {
      items.push({
        source: 'example',
        plainText: ex.plainText,
        tokens: ex.tokens,
        translation: ex.translation,
        audio: ex.audio || undefined,
        picture: undefined,
      });
    }
  }
  for (const sc of entry.immersionScenes || []) {
    if (sc.tokens?.some((t) => t.highlight)) {
      items.push({
        source: 'scene',
        plainText: sc.plainText,
        tokens: sc.tokens,
        translation: sc.translation,
        audio: sc.audio || undefined,
        picture: sc.picture || undefined,
      });
    }
  }
  return items;
}

function tryBuildConjugationQuestion(entry, rule, tokenizer) {
  const candidates = getSentencePool(entry);

  for (const sent of candidates) {
    const fullText = sent.tokens.map((t) => t.text).join('');
    const runs = getHighlightRuns(sent.tokens);
    const hlRuns = runs.filter((r) => r.highlight);
    if (hlRuns.length !== 1) continue;

    // Locate highlight char range in fullText
    let hlStart = 0;
    let hlEnd = 0;
    let offset = 0;
    for (const r of runs) {
      const len = r.tokens.map((t) => t.text).join('').length;
      if (r.highlight) {
        hlStart = offset;
        hlEnd = offset + len;
        break;
      }
      offset += len;
    }

    // Tokenize fullText with kuromoji and find the main verb spanning or overlapping [hlStart, hlEnd)
    const kToks = tokenizer.tokenize(fullText);
    let posCursor = 0;
    let verbIdx = -1;
    let verbStart = 0;
    let verbEnd = 0;

    for (let i = 0; i < kToks.length; i++) {
      const kt = kToks[i];
      const s = posCursor;
      const e = s + kt.surface_form.length;
      posCursor = e;
      if (kt.pos === '動詞' && kt.pos_detail_1 === '自立') {
        // Verb overlaps highlight OR ends right at hlStart (like 食べ + させたい)
        if ((e > hlStart && s < hlEnd) || Math.abs(e - hlStart) <= 1) {
          verbIdx = i;
          verbStart = s;
          verbEnd = e;
        }
      }
    }

    if (verbIdx < 0) continue;
    const vTok = kToks[verbIdx];
    let lemma = vTok.basic_form && vTok.basic_form !== '*' ? vTok.basic_form : vTok.surface_form;
    let ctype = vTok.conjugated_type || '';

    // Kuromoji often lemmatizes Godan potential verbs as Ichidan (e.g. 読める instead of 読む).
    // Convert back to the true Godan base verb so distractors are 読みます / 読ませます / 読まれます!
    if (rule.target === 'potential' && /[けげせてねべめれえ]る$/.test(lemma) && lemma.length >= 3) {
      const eToU = {
        け: 'く',
        げ: 'ぐ',
        せ: 'す',
        て: 'つ',
        ね: 'ぬ',
        べ: 'ぶ',
        め: 'む',
        れ: 'る',
        え: 'う',
      };
      const eChar = lemma.slice(-2, -1);
      if (eToU[eChar]) {
        lemma = lemma.slice(0, -2) + eToU[eChar];
        ctype = '五段';
      }
    }

    const conj = conjugateVerb(lemma, ctype);
    if (!conj) continue;

    // Extend verbEnd across attached auxiliaries/te/ta/masu/na/ba/kudasai inside or right after highlight
    let endCursor = verbEnd;
    for (let j = verbIdx + 1; j < kToks.length; j++) {
      const nxt = kToks[j];
      const sf = nxt.surface_form;
      const isAux =
        nxt.pos === '助動詞' ||
        (nxt.pos === '動詞' && nxt.pos_detail_1 === '接尾') ||
        (nxt.pos === '助詞' && ['て', 'で', 'ば', 'な'].includes(sf));
      if (!isAux) break;
      endCursor += sf.length;
      if (endCursor >= hlEnd && !['た', 'ます', 'ました', 'ません', 'ない', 'たい', 'いる', 'います', 'ください'].includes(nxt.basic_form)) {
        break;
      }
    }

    const answerSurface = fullText.slice(verbStart, endCursor).replace(/[？?！!。、…\s]+$/g, '');
    if (!answerSurface || answerSurface.length < 2) continue;

    // Determine tense/politeness of answerSurface to craft parallel grammatical distractors!
    const isPolitePast = answerSurface.endsWith('ました');
    const isPoliteNeg = answerSurface.endsWith('ません');
    const isPolite = answerSurface.endsWith('ます') && !isPolitePast && !isPoliteNeg;
    const isPast = !isPolitePast && (answerSurface.endsWith('た') || answerSurface.endsWith('だ'));
    const isNeg = answerSurface.endsWith('ない');
    const isTai = answerSurface.endsWith('たい');
    const isKudasai = answerSurface.endsWith('ください');

    let distractorCands = [];
    if (rule.target === 'causative') {
      if (isKudasai) {
        distractorCands = [
          conj.te + 'ください',
          conj.passive.slice(0, -1) + 'てください',
          conj.nai + 'でください',
          conj.masu,
        ];
      } else if (isTai) {
        distractorCands = [
          conj.masu.slice(0, -2) + 'たい',
          conj.passiveMasu.slice(0, -2) + 'たい',
          conj.potentialMasu.slice(0, -2) + 'たい',
          conj.ta,
        ];
      } else if (isPolitePast) {
        distractorCands = [conj.passiveMashita, conj.mashita, conj.potentialMasu.replace(/ます$/, 'ました'), conj.masen];
      } else if (isPolite) {
        distractorCands = [conj.passiveMasu, conj.masu, conj.potentialMasu, conj.teimasu];
      } else if (isPast) {
        distractorCands = [conj.passiveTa, conj.potentialTa, conj.ta, conj.nakatta];
      } else {
        distractorCands = [conj.passive, conj.potential, conj.dict, conj.nai];
      }
    } else if (rule.target === 'passive') {
      if (isPolitePast) {
        distractorCands = [conj.causativeMashita, conj.mashita, conj.masu, conj.masen];
      } else if (isPolite) {
        distractorCands = [conj.causativeMasu, conj.masu, conj.teimasu, conj.potentialMasu];
      } else if (isNeg) {
        distractorCands = [conj.nai, conj.causative.slice(0, -1) + 'ない', conj.ta, conj.dict];
      } else if (isPast) {
        distractorCands = [conj.causativeTa, conj.ta, conj.nakatta, conj.teiru];
      } else {
        distractorCands = [conj.causative, conj.dict, conj.nai, conj.teiru];
      }
    } else if (rule.target === 'potential') {
      if (isPolite) {
        distractorCands = [conj.masu, conj.causativeMasu, conj.passiveMasu, conj.teimasu];
      } else if (isPolitePast) {
        distractorCands = [conj.mashita, conj.causativeMashita, conj.passiveMashita, conj.masen];
      } else if (isPast) {
        distractorCands = [conj.ta, conj.causativeTa, conj.passiveTa, conj.nakatta];
      } else {
        distractorCands = [conj.dict, conj.causative, conj.passive, conj.volitional];
      }
    } else if (rule.target === 'volitional') {
      distractorCands = [conj.imperative, conj.prohibitive, conj.ba, conj.ta, conj.nai];
    } else if (rule.target === 'imperative') {
      distractorCands = [conj.prohibitive, conj.volitional, conj.ba, conj.nai, conj.ta];
    } else if (rule.target === 'prohibitive') {
      distractorCands = [conj.imperative, conj.volitional, conj.nai, conj.ba, conj.ta];
    } else if (rule.target === 'ba') {
      distractorCands = [conj.volitional, conj.imperative, conj.ta, conj.nai, conj.potential];
    } else if (rule.target === 'teiru') {
      distractorCands = isPolite
        ? [conj.masu, conj.mashita, conj.masen, conj.passiveMasu]
        : [conj.dict, conj.ta, conj.nai, conj.passive];
    } else {
      // plain_verb
      distractorCands = [conj.ta, conj.nai, conj.ba, conj.volitional, conj.passive];
    }

    const uniqueDistractors = [];
    for (const d of distractorCands) {
      if (!d || d === answerSurface || uniqueDistractors.includes(d)) continue;
      uniqueDistractors.push(d);
      if (uniqueDistractors.length === 3) break;
    }
    if (uniqueDistractors.length < 3) continue;

    const segments = buildSegmentsFromSpan(sent.tokens, verbStart, verbStart + answerSurface.length);
    if (!segments.some((s) => s.blank)) continue;

    return {
      kind: 'form-cloze',
      prompt: rule.prompt,
      sentence: {
        plainText: sent.plainText,
        segments,
        translation: sent.translation,
        audio: sent.audio,
        picture: sent.picture,
      },
      answer: answerSurface,
      options: detShuffle([answerSurface, ...uniqueDistractors], `conj-${entry.id}`),
      explanation: `${answerSurface} adalah bentuk ${entry.grammar} dari kata kerja ${lemma} — ${shortMeaning(entry.meaningPlain)}`,
    };
  }

  return null;
}

function tryBuildClosedSetQuestion(entry, poolTexts) {
  const candidates = getSentencePool(entry);
  for (const sent of candidates) {
    const fullText = sent.tokens.map((t) => t.text).join('');
    const runs = getHighlightRuns(sent.tokens);
    const hlRuns = runs.filter((r) => r.highlight);
    if (hlRuns.length === 0 || hlRuns.length > 2) continue;

    // Pick the most distinctive highlight run (for 2-part patterns like 決して〜ない or なぜなら〜からだ,
    // blank the longer/more distinctive part while keeping the partner part visible as natural context!)
    const hlSpans = [];
    let offset = 0;
    for (const r of runs) {
      const txt = r.tokens.map((t) => t.text).join('');
      if (r.highlight) {
        hlSpans.push({ start: offset, text: txt });
      }
      offset += txt.length;
    }

    const chosenSpan =
      hlSpans.length === 1
        ? hlSpans[0]
        : hlSpans.reduce((best, cur) =>
            cur.text.length > best.text.length ? cur : best,
          );

    const hlStart = chosenSpan.start;
    const hlText = chosenSpan.text;

    const answerClean = hlText.replace(/[？?！!。、…\s]+$/g, '').trim();
    if (!answerClean || answerClean.length > fullText.length * 0.72) continue;

    const distractors = poolTexts
      .filter((p) => p !== answerClean && !answerClean.includes(p) && !p.includes(answerClean))
      .slice(0, 3);
    if (distractors.length < 3) continue;

    const segments = buildSegmentsFromSpan(sent.tokens, hlStart, hlStart + answerClean.length);
    if (!segments.some((s) => s.blank)) continue;

    return {
      kind: 'phrase-cloze',
      prompt: 'Pilih kata atau pola yang tepat untuk melengkapi kalimat',
      sentence: {
        plainText: sent.plainText,
        segments,
        translation: sent.translation,
        audio: sent.audio,
        picture: sent.picture,
      },
      answer: answerClean,
      options: detShuffle([answerClean, ...distractors], `closed-${entry.id}`),
      explanation: `${answerClean} (${entry.grammar}): ${shortMeaning(entry.meaningPlain)}`,
    };
  }
  return null;
}

function tryBuildPhraseClozeQuestion(entry, levelPhraseEntries, clusterSynonyms) {
  const candidates = getSentencePool(entry);
  const anchors = extractPhraseAnchors(entry);

  for (const sent of candidates) {
    const fullText = sent.tokens.map((t) => t.text).join('');
    const runs = getHighlightRuns(sent.tokens);
    const hlRuns = runs.filter((r) => r.highlight);
    if (hlRuns.length === 0 || hlRuns.length > 2) continue;

    // Pick the most distinctive highlight run (for 2-part patterns like 決して〜ない or なぜなら〜からだ,
    // blank the longer/more distinctive part while keeping the partner part visible as natural context!)
    const hlSpans = [];
    let offset = 0;
    for (const r of runs) {
      const txt = r.tokens.map((t) => t.text).join('');
      if (r.highlight) {
        hlSpans.push({ start: offset, text: txt });
      }
      offset += txt.length;
    }

    const chosenSpan =
      hlSpans.length === 1
        ? hlSpans[0]
        : hlSpans.reduce((best, cur) =>
            cur.text.length > best.text.length ? cur : best,
          );

    const hlStart = chosenSpan.start;
    const hlText = chosenSpan.text;

    const cleanHl = hlText.replace(/[？?！!。、…\s]+$/g, '').trim();
    if (!cleanHl) continue;

    // Prefer extracting the grammar suffix anchor inside cleanHl so verb stem remains visible!
    let blankStart = hlStart;
    let answerSurface = cleanHl;

    for (const anc of anchors) {
      if (anc.length === 1 && cleanHl.length > 2) continue;
      const idx = cleanHl.lastIndexOf(anc);
      if (idx >= 0 && idx + anc.length >= cleanHl.length - 1) {
        // Keep stem visible if anc is a clean suffix of cleanHl
        if (idx > 0 && anc.length >= 2) {
          blankStart = hlStart + idx;
          answerSurface = cleanHl.slice(idx);
          break;
        }
        if (idx === 0 && anc.length === cleanHl.length) {
          blankStart = hlStart;
          answerSurface = cleanHl;
          break;
        }
      }
    }

    // Ensure blank does not hide >72% of sentence and has at least 2 visible chars
    const visibleChars = fullText.replace(/\s+/g, '').length - answerSurface.length;
    if (visibleChars < 2 || answerSurface.length / Math.max(1, fullText.length) > 0.72) {
      continue;
    }

    // Avoid blanking an entire conjugated verb if grammar is a pure phrase suffix
    const segments = buildSegmentsFromSpan(
      sent.tokens,
      blankStart,
      blankStart + answerSurface.length,
    );
    if (!segments.some((s) => s.blank)) continue;

    // Pick 3 clean phrase distractors from same level (NOT synonyms in same cluster, NOT meta labels, NOT duplicate text)
    const bannedIds = clusterSynonyms.get(entry.id) || new Set();
    const usedSurfaces = new Set([answerSurface, cleanSurfaceOption(entry.grammar)]);
    const distractors = [];

    const shuffledPool = detShuffle(levelPhraseEntries, `phr-${entry.id}`);
    // First pass: prefer distractors of similar length and NOT in same synonym cluster
    for (const cand of shuffledPool) {
      if (cand.id === entry.id || bannedIds.has(cand.id)) continue;
      const surf = cleanSurfaceOption(cand.grammar);
      if (!surf || surf.includes('…') || META_LABEL_RE.test(surf)) continue;
      if (usedSurfaces.has(surf)) continue;
      if (Math.abs(surf.length - answerSurface.length) > 5) continue;
      usedSurfaces.add(surf);
      distractors.push(surf);
      if (distractors.length === 3) break;
    }

    // Second pass if fewer than 3 found
    if (distractors.length < 3) {
      for (const cand of shuffledPool) {
        if (cand.id === entry.id) continue;
        const surf = cleanSurfaceOption(cand.grammar);
        if (!surf || surf.includes('…') || META_LABEL_RE.test(surf)) continue;
        if (usedSurfaces.has(surf)) continue;
        usedSurfaces.add(surf);
        distractors.push(surf);
        if (distractors.length === 3) break;
      }
    }

    if (distractors.length < 3) continue;

    return {
      kind: 'phrase-cloze',
      prompt: 'Lengkapi bagian kosong dengan pola yang tepat',
      sentence: {
        plainText: sent.plainText,
        segments,
        translation: sent.translation,
        audio: sent.audio,
        picture: sent.picture,
      },
      answer: answerSurface,
      options: detShuffle([answerSurface, ...distractors], `opt-${entry.id}`),
      explanation: `${answerSurface} (${entry.grammar}): ${shortMeaning(entry.meaningPlain)}`,
    };
  }

  return null;
}

function buildContextMeaningQuestion(entry, levelEntries) {
  const sent = getSentencePool(entry)[0] || null;
  const targetMeaning = shortMeaning(entry.meaningPlain);
  const usedMeanings = new Set([targetMeaning.toLowerCase()]);
  const distractors = [];

  for (const cand of detShuffle(levelEntries, `mean-${entry.id}`)) {
    if (cand.id === entry.id) continue;
    const m = shortMeaning(cand.meaningPlain);
    if (!m || usedMeanings.has(m.toLowerCase())) continue;
    // Avoid nearly identical meaning prefixes
    const prefix = m.slice(0, 14).toLowerCase();
    if ([...usedMeanings].some((u) => u.startsWith(prefix) || prefix.startsWith(u.slice(0, 14)))) {
      continue;
    }
    usedMeanings.add(m.toLowerCase());
    distractors.push(m);
    if (distractors.length === 3) break;
  }

  const label = entry.senseTag ? `${entry.grammar} (${entry.senseTag})` : entry.grammar;

  return {
    kind: 'meaning-choice',
    prompt: 'Pilih makna atau fungsi yang paling sesuai dengan kalimat',
    grammarLabel: label,
    sentence: sent
      ? {
          plainText: sent.plainText,
          tokens: sent.tokens,
          translation: sent.translation,
          audio: sent.audio,
          picture: sent.picture,
        }
      : null,
    answer: targetMeaning,
    options: detShuffle([targetMeaning, ...distractors], `mopt-${entry.id}`),
    explanation: `${label} berarti: ${targetMeaning}`,
  };
}

// =========================================================
// 4. MAIN BUILD + 100% VERIFICATION AUDIT
// =========================================================
kuromoji
  .builder({ dicPath: path.join(ROOT, 'node_modules/kuromoji/dict') })
  .build((err, tokenizer) => {
    if (err) throw err;

    const mindmap = JSON.parse(fs.readFileSync(MINDMAP_PATH, 'utf8'));
    const clusterSynonyms = new Map();
    for (const c of mindmap.clusters) {
      // Only treat meaning-similar clusters as potential synonyms to avoid in cloze distractors
      if (['youni-family', 'bakari-family', 'tokoro-family', 'wake-family', 'mono-family', 'koto-family', 'kagiri-family'].includes(c.id)) {
        continue;
      }
      const ids = c.nodes.map((n) => n.id);
      for (const a of ids) {
        if (!clusterSynonyms.has(a)) clusterSynonyms.set(a, new Set());
        for (const b of ids) {
          if (a !== b) clusterSynonyms.get(a).add(b);
        }
      }
    }

    const byId = {};
    const stats = {
      total: 0,
      formCloze: 0,
      phraseCloze: 0,
      meaningFallbackOnly: 0,
      validationErrors: [],
    };

    for (const lv of ['n5', 'n4', 'n3', 'n2', 'n1']) {
      const entries = JSON.parse(
        fs.readFileSync(path.join(LEVELS_DIR, `${lv}.json`), 'utf8'),
      );
      const phraseEntries = entries.filter((e) => isCleanPhrasePattern(e.grammar));

      for (const entry of entries) {
        stats.total++;
        let primary = null;

        if (CONJUGATION_ENTRY_RULES[entry.id]) {
          primary = tryBuildConjugationQuestion(
            entry,
            CONJUGATION_ENTRY_RULES[entry.id],
            tokenizer,
          );
          if (primary) stats.formCloze++;
        }

        if (!primary && CLOSED_SET_POOLS[entry.id]) {
          primary = tryBuildClosedSetQuestion(entry, CLOSED_SET_POOLS[entry.id]);
          if (primary) stats.phraseCloze++;
        }

        if (!primary) {
          primary = tryBuildPhraseClozeQuestion(
            entry,
            phraseEntries,
            clusterSynonyms,
          );
          if (primary) stats.phraseCloze++;
        }

        const meaning = buildContextMeaningQuestion(entry, entries);

        if (!primary) {
          stats.meaningFallbackOnly++;
        }

        // Strict verification checks on every generated question!
        for (const q of [primary, meaning].filter(Boolean)) {
          if (!q.options || q.options.length !== 4) {
            stats.validationErrors.push(`${entry.id} (${q.kind}): options length !== 4`);
          }
          if (!q.options.includes(q.answer)) {
            stats.validationErrors.push(`${entry.id} (${q.kind}): answer missing from options`);
          }
          if (new Set(q.options).size !== q.options.length) {
            stats.validationErrors.push(`${entry.id} (${q.kind}): duplicate options ${JSON.stringify(q.options)}`);
          }
          if (q.kind !== 'meaning-choice') {
            for (const opt of q.options) {
              if (META_LABEL_RE.test(opt) && !/[0-9]/.test(opt)) {
                stats.validationErrors.push(`${entry.id} (${q.kind}): meta label leaked into option "${opt}"`);
              }
            }
          }
        }

        byId[entry.id] = {
          primary,
          meaning,
        };
      }
    }

    if (stats.validationErrors.length > 0) {
      console.error('VALIDATION ERRORS:', stats.validationErrors.slice(0, 20));
      process.exit(1);
    }

    const out = {
      generatedAt: new Date().toISOString(),
      totalEntries: stats.total,
      byId,
    };

    fs.writeFileSync(OUT_PATH, JSON.stringify(out), 'utf8');
    const sizeKb = Math.round(fs.statSync(OUT_PATH).size / 1024);
    console.log('Exercise bank built & verified:', { ...stats, sizeKb: `${sizeKb} KB` });

    // Print concrete samples for inspection (especially shiekikei, ukemikei, kanoukei, nagara, youni)
    for (const id of ['n3-sou-001', 'n3-sou-002', 'n4-038', 'n4-039', 'n4-074', 'n4-005', 'n5-060', 'n3-sou-011', 'n3-sou-014', 'n3-sou-103']) {
      const q = byId[id]?.primary;
      if (q) {
        const rendered = q.sentence.segments.map((s) => (s.blank ? '【＿＿＿】' : s.text)).join('');
        console.log(`\n[${id}] (${q.kind}) ${q.prompt}`);
        console.log(`  Kalimat : ${rendered}`);
        console.log(`  Jawaban : ${q.answer}`);
        console.log(`  Pilihan : ${q.options.join(' | ')}`);
        console.log(`  Info    : ${q.explanation}`);
      } else {
        console.log(`\n[${id}] meaning-only fallback`);
      }
    }
  });
