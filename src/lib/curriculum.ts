import type {
  GrammarIndexItem,
  LevelId,
  PathLessonNode,
  PathUnit,
} from '../types/bunpou';

const UNIT_TONES: PathUnit['tone'][] = ['green', 'blue', 'teal', 'amber'];

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

function parseMinnaChapter(lokasi: string): number {
  const m = lokasi.match(/第(\d+)課/);
  return m ? Number(m[1]) : 99;
}

function parseSoumatomeWeek(lokasi: string): number {
  const map: Record<string, number> = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6 };
  const m = lokasi.match(/第([一二三四五六])週/);
  return m ? (map[m[1]] ?? 7) : 7;
}

function buildLessonsForUnit(
  unitId: string,
  level: LevelId,
  items: GrammarIndexItem[],
): PathLessonNode[] {
  const chunks = chunkArray(items, 5);
  return chunks.map((group, idx) => {
    const first = group[0];
    const restCount = group.length - 1;
    const mergedCount = group.filter((i) => i.reconciliationStatus === 'merged').length;
    const lokasiTag =
      first.lokasi && first.lokasi !== '日本語の森'
        ? first.lokasi
        : `#${first.order}–#${group[group.length - 1].order}`;
    const subtitle =
      mergedCount > 0
        ? `${group.length} pola · ${mergedCount} gabungan`
        : `${group.length} pola · ${lokasiTag}`;

    return {
      id: `${unitId}-L${idx + 1}`,
      unitId,
      level,
      indexInUnit: idx,
      title: restCount > 0 ? `${first.grammar} +${restCount}` : first.grammar,
      subtitle,
      items: group,
    };
  });
}

export function buildPathUnits(
  level: LevelId,
  allItems: GrammarIndexItem[],
): PathUnit[] {
  const levelItems = allItems.filter((i) => i.level === level);
  const rawUnits: { title: string; description: string; items: GrammarIndexItem[] }[] = [];

  if (level === 'N5' || level === 'N4') {
    const startChap = level === 'N5' ? 1 : 26;
    for (let u = 0; u < 5; u++) {
      const from = startChap + u * 5;
      const to = from + 4;
      const slice = levelItems.filter((item) => {
        const ch = parseMinnaChapter(item.lokasi);
        return ch >= from && ch <= to;
      });
      if (slice.length > 0) {
        rawUnits.push({
          title: `Bab ${from}–${to}`,
          description: `Minna no Nihongo · ${slice.length} pola bunpou`,
          items: slice,
        });
      }
    }
  } else if (level === 'N3') {
    for (let w = 1; w <= 6; w++) {
      const slice = levelItems.filter(
        (item) =>
          item.reconciliationStatus !== 'mori-only' &&
          parseSoumatomeWeek(item.lokasi) === w,
      );
      if (slice.length > 0) {
        const merged = slice.filter((i) => i.reconciliationStatus === 'merged').length;
        rawUnits.push({
          title: `Minggu ${w} · Dasar N3`,
          description: `${slice.length} pola (${merged} pola gabungan)`,
          items: slice,
        });
      }
    }

    const moriOnly = levelItems.filter((i) => i.reconciliationStatus === 'mori-only');
    const moriChunks = chunkArray(moriOnly, 20);
    moriChunks.forEach((slice, idx) => {
      rawUnits.push({
        title: `Lanjutan N3 · Bagian ${idx + 1}`,
        description: `Pendalaman pola N3 · ${slice.length} pola`,
        items: slice,
      });
    });
  } else {
    // N2 & N1: clean 20-item units in curriculum order
    const chunks = chunkArray(levelItems, 20);
    chunks.forEach((slice, idx) => {
      const startNum = idx * 20 + 1;
      const endNum = startNum + slice.length - 1;
      rawUnits.push({
        title: `JLPT ${level} · Bagian ${idx + 1}`,
        description: `Urutan #${startNum}–#${endNum} · ${slice.length} pola bunpou`,
        items: slice,
      });
    });
  }

  return rawUnits.map((u, idx) => {
    const unitId = `${level.toLowerCase()}-u${idx + 1}`;
    return {
      id: unitId,
      level,
      unitNumber: idx + 1,
      title: u.title,
      description: u.description,
      tone: UNIT_TONES[idx % UNIT_TONES.length],
      items: u.items,
      lessons: buildLessonsForUnit(unitId, level, u.items),
    };
  });
}
