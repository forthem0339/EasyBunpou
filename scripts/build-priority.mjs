/**
 * Build curated JLPT Priority Map (`public/data/priority.json`) covering all 609 grammar entries
 * across N5, N4, N3, N2, and N1 into 4 exam-frequency tiers:
 *   - high        : Sering keluar (Wajib / Core exam staples)
 *   - medium      : Lumayan sering (Cukup rutin di soal & bacaan)
 *   - recommended : Sebaiknya dipelajari (Penting untuk nuansa & pengecoh)
 *   - low         : Low priority (Jarang langsung diuji / sastra / variasi terbatas)
 *
 * Grounded in multi-source JLPT past-exam analyses (Official JLPT practice workbooks,
 * Shin Kanzen Master, Nihongo Soumatome, Nihongo no Mori, TRY!, Minna no Nihongo,
 * JLPT Sensei, Bunpro, and Japanese past-paper frequency guides).
 *
 * Usage: node scripts/build-priority.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const INDEX_PATH = path.join(ROOT, 'public', 'data', 'index.json');
const OUT_PATH = path.join(ROOT, 'public', 'data', 'priority.json');

const TIERS = {
  N5: {
    high: [
      'n5-001', 'n5-002', 'n5-003', 'n5-009', 'n5-010', 'n5-011', 'n5-013',
      'n5-017', 'n5-019', 'n5-020', 'n5-025', 'n5-026', 'n5-029', 'n5-031',
      'n5-033', 'n5-035', 'n5-041', 'n5-044', 'n5-047', 'n5-048', 'n5-050',
      'n5-051', 'n5-052', 'n5-053', 'n5-058', 'n5-060', 'n5-063', 'n5-064',
      'n5-066', 'n5-072', 'n5-075', 'n5-082', 'n5-084',
    ],
    medium: [
      'n5-005', 'n5-006', 'n5-007', 'n5-012', 'n5-014', 'n5-015', 'n5-016',
      'n5-018', 'n5-022', 'n5-023', 'n5-024', 'n5-027', 'n5-030', 'n5-032',
      'n5-034', 'n5-037', 'n5-040', 'n5-042', 'n5-043', 'n5-045', 'n5-054',
      'n5-055', 'n5-057', 'n5-059', 'n5-062', 'n5-065', 'n5-073', 'n5-076',
      'n5-078', 'n5-079', 'n5-080',
    ],
    recommended: [
      'n5-008', 'n5-021', 'n5-028', 'n5-036', 'n5-038', 'n5-039', 'n5-046',
      'n5-049', 'n5-056', 'n5-061', 'n5-067', 'n5-068', 'n5-071', 'n5-077',
      'n5-081', 'n5-083',
    ],
    low: ['n5-004', 'n5-069', 'n5-070', 'n5-074', 'n5-085'],
  },

  N4: {
    high: [
      'n4-001', 'n4-003', 'n4-004', 'n4-005', 'n4-007', 'n4-008', 'n4-010',
      'n4-013', 'n4-014', 'n4-018', 'n4-020', 'n4-021', 'n4-033', 'n4-034',
      'n4-036', 'n4-037', 'n4-038', 'n4-047', 'n4-049', 'n4-050', 'n4-056',
      'n4-059', 'n4-062', 'n4-064', 'n4-065', 'n4-067', 'n4-069', 'n4-070',
      'n4-072', 'n4-074',
    ],
    medium: [
      'n4-002', 'n4-011', 'n4-012', 'n4-016', 'n4-017', 'n4-019', 'n4-022',
      'n4-027', 'n4-028', 'n4-029', 'n4-030', 'n4-031', 'n4-032', 'n4-035',
      'n4-039', 'n4-040', 'n4-048', 'n4-053', 'n4-055', 'n4-060', 'n4-061',
      'n4-066', 'n4-068', 'n4-073', 'n4-075', 'n4-077', 'n4-079',
    ],
    recommended: [
      'n4-006', 'n4-009', 'n4-015', 'n4-023', 'n4-041', 'n4-042', 'n4-043',
      'n4-044', 'n4-045', 'n4-046', 'n4-051', 'n4-054', 'n4-057', 'n4-058',
      'n4-063', 'n4-076', 'n4-078', 'n4-080', 'n4-081',
    ],
    low: ['n4-024', 'n4-025', 'n4-026', 'n4-052', 'n4-071'],
  },

  N3: {
    high: [
      'n3-sou-001', 'n3-sou-002', 'n3-sou-007', 'n3-sou-008', 'n3-sou-009',
      'n3-sou-010', 'n3-sou-011', 'n3-sou-013', 'n3-sou-016', 'n3-sou-021',
      'n3-sou-022', 'n3-sou-023', 'n3-sou-024', 'n3-sou-025', 'n3-sou-039',
      'n3-sou-041', 'n3-sou-042', 'n3-sou-043', 'n3-sou-046', 'n3-sou-048',
      'n3-sou-049', 'n3-sou-050', 'n3-sou-054', 'n3-sou-056', 'n3-sou-058',
      'n3-sou-060', 'n3-sou-061', 'n3-sou-063', 'n3-sou-065', 'n3-sou-066',
      'n3-sou-067', 'n3-sou-068', 'n3-sou-070', 'n3-sou-071', 'n3-sou-075',
      'n3-sou-084', 'n3-sou-086', 'n3-sou-091', 'n3-sou-110', 'n3-sou-112',
      'n3-sou-116', 'n3-sou-118', 'n3-sou-119', 'n3-sou-120', 'n3-sou-121',
      'n3-mori-001', 'n3-mori-002', 'n3-mori-032', 'n3-mori-033', 'n3-mori-055',
    ],
    medium: [
      'n3-sou-003', 'n3-sou-005', 'n3-sou-006', 'n3-sou-012', 'n3-sou-014',
      'n3-sou-015', 'n3-sou-018', 'n3-sou-019', 'n3-sou-030', 'n3-sou-031',
      'n3-sou-032', 'n3-sou-033', 'n3-sou-044', 'n3-sou-045', 'n3-sou-051',
      'n3-sou-052', 'n3-sou-055', 'n3-sou-059', 'n3-sou-069', 'n3-sou-072',
      'n3-sou-074', 'n3-sou-077', 'n3-sou-079', 'n3-sou-083', 'n3-sou-085',
      'n3-sou-087', 'n3-sou-089', 'n3-sou-090', 'n3-sou-095', 'n3-sou-097',
      'n3-sou-100', 'n3-sou-101', 'n3-sou-102', 'n3-sou-104', 'n3-sou-113',
      'n3-sou-114', 'n3-sou-115', 'n3-sou-117', 'n3-sou-123', 'n3-sou-125',
      'n3-mori-003', 'n3-mori-004', 'n3-mori-005', 'n3-mori-006', 'n3-mori-007',
      'n3-mori-008', 'n3-mori-009', 'n3-mori-017', 'n3-mori-018', 'n3-mori-019',
      'n3-mori-020', 'n3-mori-021', 'n3-mori-022', 'n3-mori-024', 'n3-mori-028',
      'n3-mori-030', 'n3-mori-031', 'n3-mori-037', 'n3-mori-038', 'n3-mori-041',
      'n3-mori-042', 'n3-mori-044', 'n3-mori-046', 'n3-mori-047', 'n3-mori-052',
    ],
    recommended: [
      'n3-sou-004', 'n3-sou-017', 'n3-sou-026', 'n3-sou-028', 'n3-sou-029',
      'n3-sou-034', 'n3-sou-035', 'n3-sou-038', 'n3-sou-040', 'n3-sou-047',
      'n3-sou-053', 'n3-sou-057', 'n3-sou-062', 'n3-sou-064', 'n3-sou-080',
      'n3-sou-081', 'n3-sou-082', 'n3-sou-088', 'n3-sou-094', 'n3-sou-096',
      'n3-sou-098', 'n3-sou-099', 'n3-sou-103', 'n3-sou-106', 'n3-sou-107',
      'n3-sou-111', 'n3-sou-122', 'n3-sou-124', 'n3-sou-126', 'n3-sou-128',
      'n3-mori-011', 'n3-mori-012', 'n3-mori-013', 'n3-mori-014', 'n3-mori-015',
      'n3-mori-016', 'n3-mori-023', 'n3-mori-025', 'n3-mori-026', 'n3-mori-027',
      'n3-mori-029', 'n3-mori-034', 'n3-mori-035', 'n3-mori-036', 'n3-mori-039',
      'n3-mori-040', 'n3-mori-043', 'n3-mori-045', 'n3-mori-048', 'n3-mori-049',
      'n3-mori-050', 'n3-mori-051', 'n3-mori-053', 'n3-mori-054', 'n3-mori-056',
      'n3-mori-058', 'n3-mori-059', 'n3-mori-060',
    ],
    low: [
      'n3-sou-020', 'n3-sou-027', 'n3-sou-036', 'n3-sou-037', 'n3-sou-073',
      'n3-sou-076', 'n3-sou-078', 'n3-sou-092', 'n3-sou-093', 'n3-sou-105',
      'n3-sou-108', 'n3-sou-109', 'n3-sou-127', 'n3-mori-010', 'n3-mori-057',
      'n3-mori-061',
    ],
  },

  N2: {
    high: [
      'n2-001', 'n2-002', 'n2-007', 'n2-014', 'n2-016', 'n2-023', 'n2-024',
      'n2-027', 'n2-028', 'n2-029', 'n2-030', 'n2-031', 'n2-032', 'n2-033',
      'n2-037', 'n2-038', 'n2-042', 'n2-045', 'n2-049', 'n2-054', 'n2-059',
      'n2-064', 'n2-065', 'n2-066', 'n2-068', 'n2-070', 'n2-073', 'n2-076',
      'n2-077', 'n2-083', 'n2-085', 'n2-091', 'n2-099', 'n2-101', 'n2-102',
      'n2-103', 'n2-109', 'n2-117', 'n2-121', 'n2-127',
    ],
    medium: [
      'n2-003', 'n2-005', 'n2-006', 'n2-011', 'n2-015', 'n2-017', 'n2-019',
      'n2-020', 'n2-021', 'n2-022', 'n2-025', 'n2-034', 'n2-043', 'n2-047',
      'n2-048', 'n2-050', 'n2-052', 'n2-053', 'n2-055', 'n2-056', 'n2-058',
      'n2-067', 'n2-072', 'n2-078', 'n2-080', 'n2-084', 'n2-087', 'n2-088',
      'n2-092', 'n2-093', 'n2-094', 'n2-095', 'n2-096', 'n2-097', 'n2-100',
      'n2-105', 'n2-106', 'n2-107', 'n2-108', 'n2-111', 'n2-113', 'n2-116',
      'n2-120', 'n2-126',
    ],
    recommended: [
      'n2-004', 'n2-008', 'n2-009', 'n2-012', 'n2-018', 'n2-026', 'n2-036',
      'n2-039', 'n2-040', 'n2-041', 'n2-044', 'n2-051', 'n2-060', 'n2-061',
      'n2-063', 'n2-069', 'n2-071', 'n2-075', 'n2-079', 'n2-081', 'n2-082',
      'n2-089', 'n2-098', 'n2-104', 'n2-110', 'n2-112', 'n2-114', 'n2-115',
      'n2-118', 'n2-119', 'n2-122', 'n2-124', 'n2-125',
    ],
    low: [
      'n2-010', 'n2-013', 'n2-035', 'n2-046', 'n2-057', 'n2-062', 'n2-074',
      'n2-086', 'n2-090', 'n2-123', 'n2-128',
    ],
  },

  N1: {
    high: [
      'n1-001', 'n1-003', 'n1-007', 'n1-008', 'n1-009', 'n1-014', 'n1-019',
      'n1-021', 'n1-023', 'n1-024', 'n1-028', 'n1-030', 'n1-031', 'n1-034',
      'n1-041', 'n1-046', 'n1-047', 'n1-052', 'n1-067', 'n1-073', 'n1-074',
      'n1-077', 'n1-078', 'n1-081', 'n1-085', 'n1-086', 'n1-088', 'n1-092',
      'n1-094', 'n1-098', 'n1-100', 'n1-106',
    ],
    medium: [
      'n1-002', 'n1-004', 'n1-005', 'n1-006', 'n1-010', 'n1-012', 'n1-015',
      'n1-022', 'n1-026', 'n1-027', 'n1-029', 'n1-035', 'n1-038', 'n1-040',
      'n1-045', 'n1-050', 'n1-051', 'n1-054', 'n1-056', 'n1-059', 'n1-060',
      'n1-062', 'n1-064', 'n1-069', 'n1-072', 'n1-075', 'n1-076', 'n1-080',
      'n1-083', 'n1-087', 'n1-089', 'n1-091', 'n1-093', 'n1-095', 'n1-096',
      'n1-099', 'n1-105', 'n1-108', 'n1-116',
    ],
    recommended: [
      'n1-013', 'n1-016', 'n1-017', 'n1-018', 'n1-020', 'n1-025', 'n1-032',
      'n1-033', 'n1-048', 'n1-049', 'n1-053', 'n1-057', 'n1-061', 'n1-063',
      'n1-068', 'n1-070', 'n1-071', 'n1-084', 'n1-090', 'n1-097', 'n1-101',
      'n1-102', 'n1-103', 'n1-104', 'n1-110', 'n1-111', 'n1-115', 'n1-117',
      'n1-118', 'n1-119', 'n1-120', 'n1-124',
    ],
    low: [
      'n1-011', 'n1-036', 'n1-037', 'n1-039', 'n1-042', 'n1-043', 'n1-044',
      'n1-055', 'n1-058', 'n1-065', 'n1-066', 'n1-079', 'n1-082', 'n1-107',
      'n1-109', 'n1-112', 'n1-113', 'n1-114', 'n1-121', 'n1-122', 'n1-123',
      'n1-125', 'n1-126',
    ],
  },
};

function inferCue(item, tier) {
  const g = item.grammar;
  const m = item.meaningPlain.toLowerCase();
  if (tier === 'high') {
    if (item.reconciliationStatus === 'merged') return 'Inti N3 · 2 sumber';
    if (/受身|受け身|使役|可能|条件/.test(g)) return 'Wajib · konjugasi & soal';
    if (/は|が|を|に|で|から|まで/.test(g) && item.level === 'N5') return 'Partikel inti ujian';
    if (/ば|たら|なら|と|限り|ないことには|さえ/.test(g)) return 'Rutin di soal syarat';
    if (/ものの|くせに|にもかかわらず|のに|反して|とはいえ|ひきかえ/.test(g)) return 'Rutin di soal kontras';
    if (/おかげで|せいで|ため|ものだから|あまり|ことから|ゆえ|とあって/.test(g)) return 'Rutin di sebab-akibat';
    if (/よう|そう|らしい|みたい|はず|違いない|に決まっている/.test(g)) return 'Rutin di dugaan & nuansa';
    return 'Sering di soal & dokkai';
  }
  if (tier === 'medium') {
    if (item.reconciliationStatus === 'merged') return 'Muncul di 2 sumber N3';
    if (/お〜|ご〜|尊敬|謙譲|いただく|くださる|申す|伺う/.test(g) || m.includes('keigo') || m.includes('hormat')) {
      return 'Sering di choukai & keigo';
    }
    if (/うち|とたん|最中|たび|際|次第|や否や|そばから|末|上/.test(g)) return 'Cukup sering · urutan waktu';
    if (/がち|気味|っぽい|だらけ|げ/.test(g)) return 'Sering jadi opsi pembeda';
    return 'Cukup sering di soal & bacaan';
  }
  if (tier === 'recommended') {
    if (/お〜|ご〜|いただく|くださる|願う|越し|申す|伺う|ございます/.test(g) || m.includes('hormat') || m.includes('sopan')) {
      return 'Berguna di keigo & soal dengar';
    }
    if (m.includes('formal') || m.includes('tulisan')) return 'Berguna di teks bacaan';
    return 'Penting untuk pengecoh soal';
  }
  if (m.includes('sastra') || m.includes('klasik') || /べからず|まじき|んがため|ごとく|ごとき|こととて|べくもない|至り/.test(g)) {
    return 'Ragam klasik / sastra';
  }
  if (m.includes('santai') || m.includes('kasual') || /っけ|だって|なあ|かなあ|ときたら|なんのって/.test(g)) {
    return 'Lisan santai · jarang diuji';
  }
  return 'Jarang jadi target soal';
}

const idx = JSON.parse(fs.readFileSync(INDEX_PATH, 'utf8'));
const byId = new Map(idx.items.map((it) => [it.id, it]));

const assigned = new Map();
const errors = [];

for (const [lv, groups] of Object.entries(TIERS)) {
  for (const [tier, ids] of Object.entries(groups)) {
    for (const id of ids) {
      const item = byId.get(id);
      if (!item) {
        errors.push(`Unknown ID ${id} in ${lv}.${tier}`);
        continue;
      }
      if (item.level !== lv) {
        errors.push(`Level mismatch for ${id}: expected ${lv}, got ${item.level}`);
      }
      if (assigned.has(id)) {
        errors.push(`Duplicate ID ${id} (already in ${assigned.get(id)}, repeated in ${tier})`);
      }
      assigned.set(id, tier);
    }
  }
}

for (const item of idx.items) {
  if (!assigned.has(item.id)) {
    errors.push(`Unassigned ID: ${item.id} (${item.level} ${item.grammar})`);
  }
}

if (errors.length > 0) {
  console.error('Priority map validation FAILED:\n' + errors.join('\n'));
  process.exit(1);
}

const entries = {};
const countsByLevel = {};

for (const lv of ['N5', 'N4', 'N3', 'N2', 'N1']) {
  countsByLevel[lv] = { high: 0, medium: 0, recommended: 0, low: 0, total: 0 };
}

for (const item of idx.items) {
  const tier = assigned.get(item.id);
  entries[item.id] = {
    tier,
    cue: inferCue(item, tier),
  };
  countsByLevel[item.level][tier]++;
  countsByLevel[item.level].total++;
}

const payload = {
  generatedAt: new Date().toISOString(),
  totalCount: idx.items.length,
  sources: [
    'Analisis soal & pola JLPT (Official Practice Workbook)',
    'Nihongo Soumatome & Shin Kanzen Master (N5-N1)',
    'Nihongo no Mori, Minna no Nihongo, TRY!',
    'Daftar frekuensi tata bahasa JLPT Sensei & Bunpro',
  ],
  countsByLevel,
  entries,
};

fs.writeFileSync(OUT_PATH, JSON.stringify(payload), 'utf8');
const kb = Math.round(fs.statSync(OUT_PATH).size / 1024);
console.log(`Written ${OUT_PATH} (${kb} KB) — ${payload.totalCount}/609 verified, 0 errors.`);
console.table(countsByLevel);
