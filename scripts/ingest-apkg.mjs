import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const RAW_DECK1 = path.join(ROOT, 'data/raw/deck1/collection.anki21');
const RAW_DECK2 = path.join(ROOT, 'data/raw/deck2/collection.anki21');
const MEDIA_DIR = path.join(ROOT, 'data/media');
const OUT_DIR = path.join(ROOT, 'public/data');
const OUT_LEVELS = path.join(OUT_DIR, 'levels');

fs.mkdirSync(OUT_LEVELS, { recursive: true });

if (!fs.existsSync(RAW_DECK1) || !fs.existsSync(RAW_DECK2)) {
  throw new Error('Missing extracted SQLite databases in data/raw/. Run scripts/extract-media.ps1 first.');
}

// Curated, linguistically verified N3 reconciliation mapping: 42 Soumatome notes <-> 48 Mori notes
const N3_RECONCILIATION_MAP = [
  { souNid: 1794073013510, moriNids: [1794472628511], label: '〜たびに' },
  { souNid: 1794070199328, moriNids: [1794472824661], label: '〜ないと' },
  { souNid: 1794073426664, moriNids: [1794472674963], label: 'たとえ〜ても' },
  { souNid: 1794073392655, moriNids: [1794472249861], label: '〜とおり' },
  { souNid: 1794072565752, moriNids: [1794472686439], label: '〜ことにする' },
  { souNid: 1794072749908, moriNids: [1794472190360], label: '〜ば〜ほど' },
  { souNid: 1794073040799, moriNids: [1794472440956], label: '〜Ｎまで' },
  { souNid: 1794072402253, moriNids: [1794472266537, 1794472485036], label: '〜に対して', umbrella: true },
  { souNid: 1794072750898, moriNids: [1794472412610], label: '〜はずだ' },
  { souNid: 1794072897066, moriNids: [1794472834061], label: '〜ことはない' },
  { souNid: 1794072731734, moriNids: [1794472452235, 1794472430735], label: '〜ほど〜はない', umbrella: true },
  { souNid: 1794072568893, moriNids: [1794472278886], label: '〜に関する' },
  { souNid: 1794071011851, moriNids: [1794472561461], label: '〜みたい' },
  { souNid: 1794073054081, moriNids: [1794472759086], label: '〜るしかない' },
  { souNid: 1794072538105, moriNids: [1794472308286, 1794472916561], label: '〜かわりに', umbrella: true },
  { souNid: 1794072550297, moriNids: [1794471450637, 1794472731937, 1794472784513], label: '〜によって', umbrella: true },
  { souNid: 1794072347557, moriNids: [1794472350236], label: '〜ずに' },
  { souNid: 1794072520852, moriNids: [1794471373712], label: '〜おかげで' },
  { souNid: 1794072965668, moriNids: [1794472361061], label: '〜わけがない' },
  { souNid: 1794072797035, moriNids: [1794472668686], label: '〜うちに' },
  { souNid: 1794072716410, moriNids: [1794472370486], label: '〜くらい' },
  { souNid: 1794072367528, moriNids: [1794472862180, 1794472995583], label: '〜なんか', umbrella: true },
  { souNid: 1794072485206, moriNids: [1794472707163], label: '〜としたら' },
  { souNid: 1794072529946, moriNids: [1794472272712], label: '〜について' },
  { souNid: 1794073647132, moriNids: [1794472988287], label: '〜てほしい' },
  { souNid: 1794071702614, moriNids: [1794472854712], label: '〜ように', senseTag: 'Instruksi' },
  { souNid: 1794073446795, moriNids: [1794471459362], label: '〜まま' },
  { souNid: 1794072556029, moriNids: [1794471364964], label: '〜せいで' },
  { souNid: 1794072501181, moriNids: [1794472210563], label: '〜として' },
  { souNid: 1794072770107, moriNids: [1794472381741], label: '〜ほど' },
  { souNid: 1794072716758, moriNids: [1794472945037], label: '〜切る・〜切れる' },
  { souNid: 1794072587006, moriNids: [1794472815912], label: '〜ことになる' },
  { souNid: 1794071641457, moriNids: [1794472739486], label: '〜ように', senseTag: 'Tujuan' },
  { souNid: 1794071745478, moriNids: [1794472525534], label: '〜ようとする' },
  { souNid: 1794072384548, moriNids: [1794472219413], label: '〜にとって' },
  { souNid: 1794072987639, moriNids: [1794471431811], label: '〜わけだ' },
  { souNid: 1794073007253, moriNids: [1794472289411], label: '〜わけではない' },
  { souNid: 1794072917304, moriNids: [1794472935038], label: '〜ということだ' },
  { souNid: 1794071686653, moriNids: [1794472048137], label: '〜ますように', senseTag: 'Harapan' },
  { souNid: 1794073621105, moriNids: [1794472516010], label: '〜がる' },
  { souNid: 1794072420399, moriNids: [1794472504562], label: '〜に比べて' },
  { souNid: 1794072768881, moriNids: [1794472841211], label: '〜べきだ' },
];

const UNMERGED_SENSE_TAGS = new Map([
  [1794071716176, 'Perumpamaan'], // Soumatome 〜ように (第一週・五日目)
  [1794072812317, 'Hasil percobaan'], // Soumatome 〜たところ (第六週・三日目)
  [1794472621737, 'Baru saja'], // Mori 〜たところ (mori-idx-069)
  [1794072413118, 'Terus-menerus'], // Soumatome 〜ばかり (第二週・一日目)
  [1794472612865, 'Baru saja'], // Mori 〜ばかり② (mori-idx-068)
]);

const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  '#39': "'",
  nbsp: ' ',
};

function decodeEntities(str) {
  if (!str) return '';
  return str.replace(/&(#(\d+)|#x([0-9a-fA-F]+)|[a-zA-Z0-9]+);/g, (full, entity, dec, hex) => {
    if (dec) return String.fromCodePoint(Number(dec));
    if (hex) return String.fromCodePoint(parseInt(hex, 16));
    return NAMED_ENTITIES[entity] ?? full;
  });
}

function stripTags(html) {
  return decodeEntities(String(html ?? '').replace(/<[^>]+>/g, ''));
}

function parseRichText(html) {
  if (!html) return [];
  const normalized = String(html)
    .replace(/\u26a0\ufe0f?/g, '')
    .replace(/<br\s*\/?>/gi, ' ');

  const segments = [];
  let bold = false;
  let italic = false;
  let strike = false;

  const tokenRe = /(<\/?(?:b|strong|i|em|s|del|span|small)[^>]*>|<[^>]+>|[^<]+)/gi;
  for (const m of normalized.matchAll(tokenRe)) {
    const part = m[0];
    if (part.startsWith('<')) {
      const tag = part.toLowerCase();
      if (/^<(b|strong|em)\b/.test(tag)) bold = true;
      else if (/^<\/(b|strong|em)>/.test(tag)) bold = false;
      else if (/^<i\b/.test(tag)) italic = true;
      else if (/^<\/i>/.test(tag)) italic = false;
      else if (/^<(s|del)\b/.test(tag)) strike = true;
      else if (/^<\/(s|del)>/.test(tag)) strike = false;
      continue;
    }

    const text = decodeEntities(part).replace(/\s+/g, ' ');
    if (!text) continue;

    const prev = segments[segments.length - 1];
    if (
      prev &&
      Boolean(prev.bold) === bold &&
      Boolean(prev.italic) === italic &&
      Boolean(prev.strike) === strike
    ) {
      prev.text += text;
    } else {
      const seg = { text };
      if (bold) seg.bold = true;
      if (italic) seg.italic = true;
      if (strike) seg.strike = true;
      segments.push(seg);
    }
  }

  // Trim outer whitespace cleanly while preserving internal spacing
  if (segments.length) {
    segments[0].text = segments[0].text.replace(/^\s+/, '');
    segments[segments.length - 1].text = segments[segments.length - 1].text.replace(/\s+$/, '');
  }
  return segments.filter((s) => s.text.length > 0);
}

function richToPlain(segments) {
  return segments.map((s) => s.text).join('').trim();
}

function parseFormula(html) {
  if (!html) return [];
  return String(html)
    .split(/<br\s*\/?>/gi)
    .map((line) => parseRichText(line))
    .filter((segs) => segs.length > 0);
}

function parseNuance(html) {
  if (!html) return { points: [], caution: null };
  const raw = String(html);
  const olMatch = raw.match(/<ol[^>]*>([\s\S]*?)<\/ol>/i);
  const points = [];
  let rest = raw;
  if (olMatch) {
    for (const li of olMatch[1].matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)) {
      const segs = parseRichText(li[1]);
      if (segs.length) points.push(segs);
    }
    rest = raw.replace(olMatch[0], ' ');
  }

  const cleanRest = rest.replace(/\u26a0\ufe0f?/g, '').trim();
  const cautionSegs = parseRichText(cleanRest);
  return {
    points,
    caution: cautionSegs.length ? cautionSegs : null,
  };
}

function parseGrammarTitle(rawGrammar) {
  const raw = String(rawGrammar ?? '');
  const smallMatch = raw.match(/<small[^>]*>([\s\S]*?)<\/small>/i);
  const mainHtml = smallMatch ? raw.replace(smallMatch[0], '') : raw;
  const grammar = stripTags(mainHtml).replace(/\s+/g, ' ').trim();
  const variants = smallMatch
    ? stripTags(smallMatch[1])
        .split(/[／/]/)
        .map((v) => v.trim())
        .filter(Boolean)
    : [];
  return { grammar, variants };
}

function extractLeadingPunctAndKana(base, reading) {
  // Strip leading quotes, brackets, ellipsis, dashes that accidentally clung to a kanji[reading] token
  const leadPunct = base.match(/^([「『（("'\-、。…\.・]+)(.+)$/);
  let prefix = '';
  let core = base;
  if (leadPunct) {
    prefix = leadPunct[1];
    core = leadPunct[2];
  }
  // Handle katakana prefix followed by kanji where reading belongs only to kanji (e.g. サッカー部[ぶ], ちびイヌ子[こ])
  const kataKanji = core.match(/^([\u30a0-\u30ff]+?)([\u4e00-\u9faf\u3400-\u4dbf々ヶ]+)$/);
  if (kataKanji && !reading.includes('ノ') && !reading.startsWith('イー')) {
    // Convert katakana to hiragana to test whether reading already covers the katakana part
    const hiraPrefix = kataKanji[1].replace(/[\u30a1-\u30f6]/g, (ch) =>
      String.fromCharCode(ch.charCodeAt(0) - 0x60),
    );
    if (!reading.startsWith(hiraPrefix)) {
      prefix += kataKanji[1];
      core = kataKanji[2];
    }
  }
  return { prefix, core };
}

function pushSentenceToken(tokens, token) {
  if (!token.text) return;
  const prev = tokens[tokens.length - 1];
  if (
    prev &&
    !prev.reading &&
    !token.reading &&
    Boolean(prev.highlight) === Boolean(token.highlight)
  ) {
    prev.text += token.text;
    return;
  }
  const out = { text: token.text };
  if (token.reading) out.reading = token.reading;
  if (token.highlight) out.highlight = true;
  tokens.push(out);
}

function trimLastAsciiDelimiterSpace(tokens) {
  const prev = tokens[tokens.length - 1];
  if (!prev || prev.reading) return;
  if (prev.text === ' ') {
    tokens.pop();
  } else if (prev.text.endsWith(' ')) {
    prev.text = prev.text.slice(0, -1);
    if (!prev.text) tokens.pop();
  }
}

function parsePlainChunkWithBrackets(chunk, highlight, tokens) {
  // Match optional leading ASCII space + non-space base + [reading]
  const re = /( ?([^\s\[\]]+)\[([^\]]+)\])/g;
  let lastIndex = 0;
  for (const m of chunk.matchAll(re)) {
    const idx = m.index ?? 0;
    if (idx > lastIndex) {
      pushSentenceToken(tokens, { text: chunk.slice(lastIndex, idx), highlight });
    }
    const hadLeadingSpace = m[1].startsWith(' ');
    const rawBase = m[2];
    const reading = m[3];
    const { prefix, core } = extractLeadingPunctAndKana(rawBase, reading);

    // If delimiter space occurred at start of chunk, trim previous trailing single ASCII space too
    if (!hadLeadingSpace && idx === 0) {
      trimLastAsciiDelimiterSpace(tokens);
    }
    if (prefix) {
      pushSentenceToken(tokens, { text: prefix, highlight });
    }
    pushSentenceToken(tokens, { text: core, reading, highlight });
    lastIndex = idx + m[0].length;
  }
  if (lastIndex < chunk.length) {
    pushSentenceToken(tokens, { text: chunk.slice(lastIndex), highlight });
  }
}

function parseSentence(html) {
  if (!html) return { tokens: [], plainText: '' };
  const raw = decodeEntities(String(html));
  const tokens = [];
  let highlight = false;

  const tagRe = /(<ruby[^>]*>[\s\S]*?<\/ruby>|<\/?b[^>]*>|[^<]+)/gi;
  for (const m of raw.matchAll(tagRe)) {
    const part = m[0];
    if (/^<b\b/i.test(part)) {
      highlight = true;
      continue;
    }
    if (/^<\/b>/i.test(part)) {
      highlight = false;
      continue;
    }
    if (/^<ruby\b/i.test(part)) {
      const rm = part.match(/<ruby[^>]*>([\s\S]*?)<rt[^>]*>([\s\S]*?)<\/rt><\/ruby>/i);
      if (rm) {
        trimLastAsciiDelimiterSpace(tokens);
        pushSentenceToken(tokens, {
          text: stripTags(rm[1]).trim(),
          reading: stripTags(rm[2]).trim(),
          highlight,
        });
      } else {
        pushSentenceToken(tokens, { text: stripTags(part), highlight });
      }
      continue;
    }
    parsePlainChunkWithBrackets(part, highlight, tokens);
  }

  // Clean outer whitespace tokens
  if (tokens.length && !tokens[0].reading) {
    tokens[0].text = tokens[0].text.replace(/^\s+/, '');
    if (!tokens[0].text) tokens.shift();
  }
  if (tokens.length && !tokens[tokens.length - 1].reading) {
    tokens[tokens.length - 1].text = tokens[tokens.length - 1].text.replace(/\s+$/, '');
    if (!tokens[tokens.length - 1].text) tokens.pop();
  }

  const plainText = tokens.map((t) => t.text).join('').trim();
  return { tokens, plainText };
}

function extractPicture(html) {
  const m = String(html ?? '').match(/src="([^"]+)"/i);
  return m ? path.basename(decodeEntities(m[1])) : '';
}

function extractAudio(html) {
  const raw = String(html ?? '');
  const ms = raw.match(/\[sound:([^\]]+)\]/i);
  if (ms) return path.basename(decodeEntities(ms[1]));
  const ma = raw.match(/<audio[^>]+src="([^"]+)"/i);
  if (ma) return path.basename(decodeEntities(ma[1]));
  return '';
}

function parseMoriDetail(html) {
  if (!html || !String(html).trim()) return null;
  const raw = String(html);

  const result = {
    meaningLead: null,
    nuanceNote: null,
    keyPoints: [],
    connections: [],
    variations: [],
    comparisons: [],
    caution: null,
  };

  // Extract cards inside mo-dgrid by splitting at <div class="mo-d...
  const cardStarts = [...raw.matchAll(/<div class="mo-d([^"]*)">/g)];
  for (let i = 0; i < cardStarts.length; i++) {
    const startIdx = cardStarts[i].index;
    const endIdx = i + 1 < cardStarts.length ? cardStarts[i + 1].index : raw.length;
    const block = raw.slice(startIdx, endIdx);

    const dhMatch = block.match(/<div class="mo-dh"><b>([^<]+)<\/b><span>([^<]+)<\/span><\/div>/);
    const heading = dhMatch ? dhMatch[1].trim() : '';

    if (heading === '意味') {
      const lead = block.match(/<p class="mo-lead">([\s\S]*?)<\/p>/);
      if (lead) result.meaningLead = parseRichText(lead[1]);
      const nu = block.match(/<div class="mo-dnu"><i>[^<]*<\/i><p>([\s\S]*?)<\/p><\/div>/);
      if (nu) result.nuanceNote = parseRichText(nu[1]);
    } else if (heading === '要点') {
      for (const li of block.matchAll(/<li>([\s\S]*?)<\/li>/g)) {
        const segs = parseRichText(li[1]);
        if (segs.length) result.keyPoints.push(segs);
      }
    } else if (heading === '接続') {
      for (const st of block.matchAll(/<div class="mo-st">([\s\S]*?)<\/div>/g)) {
        const inner = st[1];
        const tag = stripTags(inner.match(/<span class="mo-tag">([\s\S]*?)<\/span>/)?.[1] ?? '').trim();
        const patRaw = inner.match(/<span class="mo-pat">([\s\S]*?)<\/span>/)?.[1] ?? '';
        const sxMatch = inner.match(/<span class="mo-sx([^"]*)">([\s\S]*?)<\/span>/);
        const example = sxMatch ? stripTags(sxMatch[2]).trim() : '';
        const exampleIsNote = Boolean(sxMatch && sxMatch[1].includes('id'));
        result.connections.push({
          tag,
          pattern: parseRichText(patRaw),
          example,
          ...(exampleIsNote ? { exampleIsNote: true } : {}),
        });
      }
    } else if (heading === '変形') {
      for (const dr of block.matchAll(/<div class="mo-dr([^"]*)">([\s\S]*?)<\/div>/g)) {
        const cls = dr[1];
        const inner = dr[2];
        if (cls.includes('one')) {
          result.variations.push({ key: '', desc: stripTags(inner).trim() });
        } else {
          const dk = stripTags(inner.match(/<span class="mo-dk">([\s\S]*?)<\/span>/)?.[1] ?? '').trim();
          const dv = stripTags(inner.match(/<span class="mo-dv">([\s\S]*?)<\/span>/)?.[1] ?? '').trim();
          result.variations.push({ key: dk, desc: dv });
        }
      }
    } else if (heading === '比較') {
      for (const dr of block.matchAll(/<div class="mo-dr([^"]*)">([\s\S]*?)<\/div>/g)) {
        const cls = dr[1];
        const inner = dr[2];
        if (cls.includes('one')) {
          result.comparisons.push({ key: '', desc: stripTags(inner).trim(), isNote: true });
        } else {
          const dk = stripTags(inner.match(/<span class="mo-dk">([\s\S]*?)<\/span>/)?.[1] ?? '').trim();
          const dv = stripTags(inner.match(/<span class="mo-dv">([\s\S]*?)<\/span>/)?.[1] ?? '').trim();
          result.comparisons.push({
            key: dk,
            desc: dv,
            ...(cls.includes('me') ? { isCurrent: true } : {}),
          });
        }
      }
    } else if (heading === '注意') {
      const pMatch = block.match(/<div class="mo-dh">[\s\S]*?<\/div>\s*<p>([\s\S]*?)<\/p>/);
      if (pMatch) result.caution = parseRichText(pMatch[1]);
    }
  }

  return result;
}

function parseNoteRow(row, sourceDeck) {
  const f = row.flds.split('\x1f');
  const { grammar, variants } = parseGrammarTitle(f[0]);
  const meaning = parseRichText(f[1]);
  const meaningPlain = richToPlain(meaning);
  const formulaLines = parseFormula(f[2]);
  const { points: nuancePoints, caution } = parseNuance(f[3]);
  const lokasi = decodeEntities(f[4] ?? '').trim();
  const levelRaw = decodeEntities(f[5] ?? '').trim();

  const moriMatch = row.tags.match(/mori-idx-(\d+)/);
  const moriIdx = moriMatch ? Number(moriMatch[1]) : undefined;

  const scenes = [];
  for (let i = 0; i < 5; i++) {
    const base = 6 + i * 6;
    const sentRaw = f[base] ?? '';
    if (!sentRaw.trim()) continue;
    const { tokens, plainText } = parseSentence(sentRaw);
    const translation = parseRichText(f[base + 1] ?? '');
    const picture = extractPicture(f[base + 2] ?? '');
    const audio = extractAudio(f[base + 3] ?? '');
    const sourceAnime = decodeEntities(stripTags(f[base + 5] ?? '')).trim();
    scenes.push({
      tokens,
      plainText,
      translation,
      picture,
      audio,
      sourceAnime,
      fromDeck: sourceDeck,
      ...(moriIdx !== undefined ? { moriIdx } : {}),
    });
  }

  const examples = [];
  for (let i = 0; i < 5; i++) {
    const base = 36 + i * 3;
    const exRaw = f[base] ?? '';
    if (!exRaw.trim()) continue;
    const { tokens, plainText } = parseSentence(exRaw);
    const translation = parseRichText(f[base + 1] ?? '');
    const audio = extractAudio(f[base + 2] ?? '');
    examples.push({
      tokens,
      plainText,
      translation,
      audio,
      fromDeck: sourceDeck,
      ...(moriIdx !== undefined ? { moriIdx } : {}),
    });
  }

  const detail = f[51] ? parseMoriDetail(f[51]) : null;

  return {
    nid: row.id,
    due: row.due,
    tags: row.tags.trim(),
    moriIdx,
    grammar,
    variants,
    meaning,
    meaningPlain,
    formulaLines,
    nuancePoints,
    caution,
    lokasi,
    levelRaw,
    scenes,
    examples,
    detail,
    sourceDeck,
  };
}

function loadDeckSubdecks(dbPath) {
  const db = new DatabaseSync(dbPath, { readOnly: true });
  const decks = JSON.parse(db.prepare('SELECT decks FROM col').get().decks);
  const result = new Map();
  for (const [did, d] of Object.entries(decks)) {
    const rows = db
      .prepare('SELECT n.id, n.tags, n.flds, c.due FROM notes n JOIN cards c ON c.nid = n.id WHERE c.did = ? ORDER BY c.due ASC')
      .all(Number(did));
    if (rows.length) {
      result.set(d.name, rows);
    }
  }
  db.close();
  return result;
}

const KANJI_NUM = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7 };

function parseMinnaChapter(lokasi) {
  const m = lokasi.match(/第(\d+)課/);
  return m ? Number(m[1]) : 999;
}

function parseSoumatomeWeekDay(lokasi) {
  const m = lokasi.match(/第([一二三四五六])週・([一二三四五六七])日目/);
  if (!m) return 999;
  return (KANJI_NUM[m[1]] ?? 9) * 10 + (KANJI_NUM[m[2]] ?? 9);
}

function normalizePatternKey(grammar) {
  return grammar
    .replace(/[〜～・（）\(\)①②③④⑤「」\s]/g, '')
    .toLowerCase();
}

function makeMoriSense(note, sceneIds, exampleIds) {
  return {
    moriNid: note.nid,
    moriIdx: note.moriIdx ?? 0,
    title: note.grammar,
    variants: note.variants,
    meaning: note.meaning,
    meaningPlain: note.meaningPlain,
    formulaLines: note.formulaLines,
    nuancePoints: note.nuancePoints,
    caution: note.caution,
    detail: note.detail,
    sceneIds,
    exampleIds,
  };
}

function makeSingleEntry(note, id, level, order, reconciliationStatus, senseTag) {
  const scenes = note.scenes.map((s, idx) => ({ id: `${id}-sc-${idx + 1}`, ...s }));
  const examples = note.examples.map((e, idx) => ({ id: `${id}-ex-${idx + 1}`, ...e }));
  const moriSenses =
    note.sourceDeck === 'mori'
      ? [
          makeMoriSense(
            note,
            scenes.map((s) => s.id),
            examples.map((e) => e.id),
          ),
        ]
      : [];

  return {
    id,
    level,
    order,
    grammar: note.grammar,
    variants: note.variants,
    ...(senseTag ? { senseTag } : {}),
    lokasi: note.lokasi,
    sources: [note.sourceDeck],
    reconciliationStatus,
    meaning: note.meaning,
    meaningPlain: note.meaningPlain,
    formulaLines: note.formulaLines,
    nuancePoints: note.nuancePoints,
    caution: note.caution,
    immersionScenes: scenes,
    examples,
    soumatomeNotes:
      note.sourceDeck === 'soumatome'
        ? {
            nid: note.nid,
            title: note.grammar,
            lokasi: note.lokasi,
            meaning: note.meaning,
            meaningPlain: note.meaningPlain,
            formulaLines: note.formulaLines,
            nuancePoints: note.nuancePoints,
            caution: note.caution,
          }
        : null,
    moriSenses,
    crossLevelRefs: [],
  };
}

function mergeN3Entry(souNote, moriNotes, id, order, senseTag) {
  const mergedVariants = [...souNote.variants];
  const seenVar = new Set(mergedVariants);
  for (const mn of moriNotes) {
    for (const v of [mn.grammar, ...mn.variants]) {
      if (v && v !== souNote.grammar && !seenVar.has(v)) {
        seenVar.add(v);
        mergedVariants.push(v);
      }
    }
  }

  const scenes = [];
  const sceneKeyToId = new Map();
  for (const s of souNote.scenes) {
    const key = s.audio || s.picture || s.plainText;
    const sid = `${id}-sc-${scenes.length + 1}`;
    sceneKeyToId.set(key, sid);
    scenes.push({ id: sid, ...s });
  }

  const examples = [];
  const exKeyToId = new Map();
  for (const e of souNote.examples) {
    const key = e.plainText.replace(/\s+/g, '');
    const eid = `${id}-ex-${examples.length + 1}`;
    exKeyToId.set(key, eid);
    examples.push({ id: eid, ...e });
  }

  const moriSenses = [];
  for (const mn of moriNotes) {
    const mSceneIds = [];
    for (const s of mn.scenes) {
      const key = s.audio || s.picture || s.plainText;
      if (sceneKeyToId.has(key)) {
        mSceneIds.push(sceneKeyToId.get(key));
      } else {
        const sid = `${id}-sc-${scenes.length + 1}`;
        sceneKeyToId.set(key, sid);
        scenes.push({ id: sid, ...s });
        mSceneIds.push(sid);
      }
    }
    const mExIds = [];
    for (const e of mn.examples) {
      const key = e.plainText.replace(/\s+/g, '');
      if (exKeyToId.has(key)) {
        mExIds.push(exKeyToId.get(key));
      } else {
        const eid = `${id}-ex-${examples.length + 1}`;
        exKeyToId.set(key, eid);
        examples.push({ id: eid, ...e });
        mExIds.push(eid);
      }
    }
    moriSenses.push(makeMoriSense(mn, mSceneIds, mExIds));
  }

  return {
    id,
    level: 'N3',
    order,
    grammar: souNote.grammar,
    variants: mergedVariants,
    ...(senseTag ? { senseTag } : {}),
    lokasi: souNote.lokasi,
    sources: ['soumatome', 'mori'],
    reconciliationStatus: 'merged',
    meaning: souNote.meaning,
    meaningPlain: souNote.meaningPlain,
    formulaLines: souNote.formulaLines,
    nuancePoints: souNote.nuancePoints,
    caution: souNote.caution,
    immersionScenes: scenes,
    examples,
    soumatomeNotes: {
      nid: souNote.nid,
      title: souNote.grammar,
      lokasi: souNote.lokasi,
      meaning: souNote.meaning,
      meaningPlain: souNote.meaningPlain,
      formulaLines: souNote.formulaLines,
      nuancePoints: souNote.nuancePoints,
      caution: souNote.caution,
    },
    moriSenses,
    crossLevelRefs: [],
  };
}

// --- Load all subdecks ---
const deck1Subdecks = loadDeckSubdecks(RAW_DECK1);
const deck2Subdecks = loadDeckSubdecks(RAW_DECK2);

const n5Raw = deck1Subdecks.get('Philia Space Bunpou Deck::1. N5 - Minna no Nihongo') ?? [];
const n4Raw = deck1Subdecks.get('Philia Space Bunpou Deck::2. N4 - Minna no Nihongo') ?? [];
const n3SouRaw = deck1Subdecks.get('Philia Space Bunpou Deck::3. N3 - Soumatome') ?? [];

const n3MoriRaw = deck2Subdecks.get('Philia Space Bunpou Deck::4. N3 - 日本語の森') ?? [];
const n2MoriRaw = deck2Subdecks.get('Philia Space Bunpou Deck::5. N2 - 日本語の森') ?? [];
const n1MoriRaw = deck2Subdecks.get('Philia Space Bunpou Deck::6. N1 - 日本語の森') ?? [];

if (!n5Raw.length || !n4Raw.length || !n3SouRaw.length || !n3MoriRaw.length || !n2MoriRaw.length || !n1MoriRaw.length) {
  throw new Error('Failed to locate all 6 expected subdecks inside Anki databases.');
}

// Parse N5 & N4 sorted naturally by chapter
const n5Notes = n5Raw
  .map((r, i) => ({ note: parseNoteRow(r, 'minna'), origIdx: i }))
  .sort((a, b) => parseMinnaChapter(a.note.lokasi) - parseMinnaChapter(b.note.lokasi) || a.origIdx - b.origIdx);
const n5Entries = n5Notes.map((x, i) =>
  makeSingleEntry(x.note, `n5-${String(i + 1).padStart(3, '0')}`, 'N5', i + 1, 'single'),
);

const n4Notes = n4Raw
  .map((r, i) => ({ note: parseNoteRow(r, 'minna'), origIdx: i }))
  .sort((a, b) => parseMinnaChapter(a.note.lokasi) - parseMinnaChapter(b.note.lokasi) || a.origIdx - b.origIdx);
const n4Entries = n4Notes.map((x, i) =>
  makeSingleEntry(x.note, `n4-${String(i + 1).padStart(3, '0')}`, 'N4', i + 1, 'single'),
);

// Parse N3 Soumatome & Mori
const n3SouNotes = n3SouRaw.map((r) => parseNoteRow(r, 'soumatome'));
const n3MoriNotes = n3MoriRaw.map((r) => parseNoteRow(r, 'mori'));

const souByNid = new Map(n3SouNotes.map((n) => [n.nid, n]));
const moriByNid = new Map(n3MoriNotes.map((n) => [n.nid, n]));

const reconBySouNid = new Map();
const absorbedMoriNids = new Set();

for (const rule of N3_RECONCILIATION_MAP) {
  const souNote = souByNid.get(rule.souNid);
  if (!souNote) {
    throw new Error(`Missing Soumatome note ID ${rule.souNid} (${rule.label}) in deck1`);
  }
  const moriNotes = rule.moriNids.map((mid) => {
    const mn = moriByNid.get(mid);
    if (!mn) {
      throw new Error(`Missing Mori note ID ${mid} for ${rule.label} in deck2`);
    }
    if (absorbedMoriNids.has(mid)) {
      throw new Error(`Duplicate Mori note ID ${mid} in N3_RECONCILIATION_MAP`);
    }
    absorbedMoriNids.add(mid);
    return mn;
  });
  reconBySouNid.set(rule.souNid, { rule, moriNotes });
}

// Order Soumatome N3 entries by week/day, then Mori-only entries by moriIdx
const souSorted = n3SouNotes
  .map((n, origIdx) => ({ note: n, origIdx }))
  .sort((a, b) => parseSoumatomeWeekDay(a.note.lokasi) - parseSoumatomeWeekDay(b.note.lokasi) || a.origIdx - b.origIdx);

const moriOnlySorted = n3MoriNotes
  .filter((n) => !absorbedMoriNids.has(n.nid))
  .sort((a, b) => (a.moriIdx ?? 999) - (b.moriIdx ?? 999));

const n3Entries = [];
const n3Reconciliation = {
  summary: {
    soumatomeOriginal: n3SouNotes.length,
    moriOriginal: n3MoriNotes.length,
    mergedGroups: N3_RECONCILIATION_MAP.length,
    moriAbsorbed: absorbedMoriNids.size,
    soumatomeOnly: n3SouNotes.length - N3_RECONCILIATION_MAP.length,
    moriOnly: moriOnlySorted.length,
    unifiedTotal: 0,
  },
  merged: [],
  soumatomeOnly: [],
  moriOnly: [],
};

for (let i = 0; i < souSorted.length; i++) {
  const souNote = souSorted[i].note;
  const id = `n3-sou-${String(i + 1).padStart(3, '0')}`;
  const order = n3Entries.length + 1;
  const match = reconBySouNid.get(souNote.nid);

  if (match) {
    const senseTag = match.rule.senseTag ?? UNMERGED_SENSE_TAGS.get(souNote.nid);
    const entry = mergeN3Entry(souNote, match.moriNotes, id, order, senseTag);
    n3Entries.push(entry);
    n3Reconciliation.merged.push({
      id: entry.id,
      grammar: entry.grammar,
      ...(entry.senseTag ? { senseTag: entry.senseTag } : {}),
      umbrella: Boolean(match.rule.umbrella),
      soumatomeNid: souNote.nid,
      soumatomeTitle: souNote.grammar,
      lokasi: souNote.lokasi,
      moriEntries: match.moriNotes.map((mn) => ({
        nid: mn.nid,
        moriIdx: mn.moriIdx ?? 0,
        title: mn.grammar,
        meaningPlain: mn.meaningPlain,
      })),
      sceneCount: entry.immersionScenes.length,
      exampleCount: entry.examples.length,
    });
  } else {
    const senseTag = UNMERGED_SENSE_TAGS.get(souNote.nid);
    const entry = makeSingleEntry(souNote, id, 'N3', order, 'soumatome-only', senseTag);
    n3Entries.push(entry);
    n3Reconciliation.soumatomeOnly.push({
      id: entry.id,
      grammar: entry.grammar,
      ...(entry.senseTag ? { senseTag: entry.senseTag } : {}),
      lokasi: entry.lokasi,
      meaningPlain: entry.meaningPlain,
      sceneCount: entry.immersionScenes.length,
      exampleCount: entry.examples.length,
    });
  }
}

for (let i = 0; i < moriOnlySorted.length; i++) {
  const mn = moriOnlySorted[i];
  const id = `n3-mori-${String(i + 1).padStart(3, '0')}`;
  const order = n3Entries.length + 1;
  const senseTag = UNMERGED_SENSE_TAGS.get(mn.nid);
  const entry = makeSingleEntry(mn, id, 'N3', order, 'mori-only', senseTag);
  n3Entries.push(entry);
  n3Reconciliation.moriOnly.push({
    id: entry.id,
    grammar: entry.grammar,
    ...(entry.senseTag ? { senseTag: entry.senseTag } : {}),
    lokasi: entry.lokasi,
    moriIdx: mn.moriIdx,
    meaningPlain: entry.meaningPlain,
    sceneCount: entry.immersionScenes.length,
    exampleCount: entry.examples.length,
  });
}

n3Reconciliation.summary.unifiedTotal = n3Entries.length;

// Parse N2 & N1 sorted strictly by mori-idx
const n2Notes = n2MoriRaw
  .map((r) => parseNoteRow(r, 'mori'))
  .sort((a, b) => (a.moriIdx ?? 999) - (b.moriIdx ?? 999));
const n2Entries = n2Notes.map((n, i) =>
  makeSingleEntry(n, `n2-${String(i + 1).padStart(3, '0')}`, 'N2', i + 1, 'single'),
);

const n1Notes = n1MoriRaw
  .map((r) => parseNoteRow(r, 'mori'))
  .sort((a, b) => (a.moriIdx ?? 999) - (b.moriIdx ?? 999));
const n1Entries = n1Notes.map((n, i) =>
  makeSingleEntry(n, `n1-${String(i + 1).padStart(3, '0')}`, 'N1', i + 1, 'single'),
);

const allLevels = {
  N5: n5Entries,
  N4: n4Entries,
  N3: n3Entries,
  N2: n2Entries,
  N1: n1Entries,
};

// Auto-disambiguate any remaining same-level homonyms without a senseTag
for (const entries of Object.values(allLevels)) {
  const byTitle = new Map();
  for (const e of entries) {
    if (!byTitle.has(e.grammar)) byTitle.set(e.grammar, []);
    byTitle.get(e.grammar).push(e);
  }
  for (const [, group] of byTitle) {
    if (group.length > 1) {
      for (const e of group) {
        if (!e.senseTag) {
          const shortSense = e.meaningPlain.split(/[—·/,]/)[0].trim().slice(0, 28);
          e.senseTag = shortSense;
        }
      }
    }
  }
}

// Populate cross-level references across N5-N1
const allEntries = [...n5Entries, ...n4Entries, ...n3Entries, ...n2Entries, ...n1Entries];
const byNorm = new Map();
for (const e of allEntries) {
  const key = normalizePatternKey(e.grammar);
  if (!key) continue;
  if (!byNorm.has(key)) byNorm.set(key, []);
  byNorm.get(key).push(e);
}

for (const e of allEntries) {
  const key = normalizePatternKey(e.grammar);
  const peers = (byNorm.get(key) ?? []).filter((p) => p.id !== e.id && p.level !== e.level);
  e.crossLevelRefs = peers.map((p) => ({
    id: p.id,
    level: p.level,
    grammar: p.grammar,
    ...(p.senseTag ? { senseTag: p.senseTag } : {}),
  }));
}

// Verify all referenced media files exist in data/media and zero raw Anki markup remains
const availableMedia = new Set(fs.existsSync(MEDIA_DIR) ? fs.readdirSync(MEDIA_DIR) : []);
const missingMedia = [];
for (const e of allEntries) {
  for (const s of e.immersionScenes) {
    if (s.picture && !availableMedia.has(s.picture)) missingMedia.push(s.picture);
    if (s.audio && !availableMedia.has(s.audio)) missingMedia.push(s.audio);
  }
  for (const ex of e.examples) {
    if (ex.audio && !availableMedia.has(ex.audio)) missingMedia.push(ex.audio);
  }
}

if (missingMedia.length > 0) {
  throw new Error(`Missing ${missingMedia.length} media files in data/media: ${missingMedia.slice(0, 5).join(', ')}`);
}

// Build index.json
const indexItems = allEntries.map((e) => {
  const jpSearch = [
    ...e.immersionScenes.map((s) => s.plainText),
    ...e.examples.map((ex) => ex.plainText),
  ].join(' ');
  const searchKey = [
    e.grammar,
    ...e.variants,
    e.senseTag ?? '',
    e.lokasi,
    e.meaningPlain,
    jpSearch,
  ]
    .join(' ')
    .toLowerCase();

  return {
    id: e.id,
    level: e.level,
    order: e.order,
    grammar: e.grammar,
    variants: e.variants,
    ...(e.senseTag ? { senseTag: e.senseTag } : {}),
    lokasi: e.lokasi,
    sources: e.sources,
    reconciliationStatus: e.reconciliationStatus,
    meaningPlain: e.meaningPlain,
    sceneCount: e.immersionScenes.length,
    exampleCount: e.examples.length,
    moriSenseCount: e.moriSenses.length,
    searchKey,
  };
});

const indexFile = {
  generatedAt: new Date().toISOString(),
  totalCount: allEntries.length,
  countsByLevel: {
    N5: n5Entries.length,
    N4: n4Entries.length,
    N3: n3Entries.length,
    N2: n2Entries.length,
    N1: n1Entries.length,
  },
  n3Summary: n3Reconciliation.summary,
  items: indexItems,
};

fs.writeFileSync(path.join(OUT_DIR, 'index.json'), JSON.stringify(indexFile));
fs.writeFileSync(path.join(OUT_DIR, 'n3-reconciliation.json'), JSON.stringify(n3Reconciliation, null, 2));
for (const [lvl, entries] of Object.entries(allLevels)) {
  fs.writeFileSync(path.join(OUT_LEVELS, `${lvl.toLowerCase()}.json`), JSON.stringify(entries));
}

// Sanity check generated JSON for forbidden Anki leaks
const leakChecks = [
  { name: 'warning emoji', re: /\u26a0/ },
  { name: '[sound:', re: /\[sound:/ },
  { name: '<audio', re: /<audio/i },
  { name: 'mo- class', re: /class="mo-/ },
];
for (const file of ['index.json', 'n3-reconciliation.json', 'levels/n5.json', 'levels/n4.json', 'levels/n3.json', 'levels/n2.json', 'levels/n1.json']) {
  const txt = fs.readFileSync(path.join(OUT_DIR, file), 'utf8');
  for (const chk of leakChecks) {
    if (chk.re.test(txt)) {
      throw new Error(`Sanity check failed: ${chk.name} leaked into ${file}`);
    }
  }
}

console.log('Ingestion complete:');
console.log(`  N5: ${n5Entries.length}`);
console.log(`  N4: ${n4Entries.length}`);
console.log(`  N3: ${n3Entries.length} (${n3Reconciliation.summary.mergedGroups} merged absorbing ${n3Reconciliation.summary.moriAbsorbed} Mori notes, ${n3Reconciliation.summary.soumatomeOnly} soumatome, ${n3Reconciliation.summary.moriOnly} mori)`);
console.log(`  N2: ${n2Entries.length}`);
console.log(`  N1: ${n1Entries.length}`);
console.log(`  Total: ${allEntries.length}`);
console.log(`  Missing media: ${missingMedia.length}`);
