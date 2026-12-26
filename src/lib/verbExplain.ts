import type {
  ConjugatedForm,
  MorphClass,
  RuleId,
  VerbEntry,
} from '../types/verbs.ts';
import { applyRuleChain, CONJUGATION_RULES } from './verbConjugator.ts';

export const MORPH_CLASS_LABELS: Record<MorphClass, string> = {
  godan: 'Godan (五段)',
  ichidan: 'Ichidan (一段)',
  suru: 'Suru (〜する)',
  kuru: 'Kuru (来る)',
  'i-adj': 'Kata Sifat-i (い形容詞)',
  'na-adj': 'Kata Sifat-na (な形容詞)',
  terminal: 'Bentuk Akhir',
};

/**
 * Verified mapping from conjugation rules to matching Bunpou entries in `public/data/index.json`.
 */
export const RULE_BUNPOU_IDS: Partial<Record<RuleId, string[]>> = {
  dictionary: ['n5-068'],
  masu: ['n5-010'],
  nai: ['n5-068', 'n5-057'],
  ta: ['n5-068', 'n5-066'],
  te: ['n5-055', 'n4-046'],
  ba: ['n4-034'],
  tara: ['n5-082', 'n5-083'],
  volitional: ['n4-016'],
  imperative: ['n4-024'],
  prohibitive: ['n4-026'],
  zu: ['n3-sou-039'],
  potential: ['n4-005'],
  passive: ['n4-038'],
  causative: ['n4-074', 'n3-sou-001'],
  causative_passive: ['n4-074', 'n4-038'],
  te_iru: ['n5-047', 'n4-009'],
  te_aru: ['n4-013'],
  te_oku: ['n4-014'],
  te_shimau: ['n4-012', 'n3-mori-060'],
  te_miru: ['n4-050'],
  te_kuru: ['n4-058'],
  te_hoshii: ['n3-sou-058'],
  te_ageru: ['n5-078'],
  te_morau: ['n5-080'],
  te_kureru: ['n5-079'],
  tai: ['n5-044'],
  tagaru: ['n3-sou-059'],
  sugiru: ['n4-062'],
  yasui: ['n4-064', 'n3-mori-029'],
  nikui: ['n4-064'],
  nagara: ['n4-008'],
  sou: ['n4-059'],
  hajimeru: ['n3-mori-051'],
  nakereba_naranai: ['n5-058'],
  hazu: ['n4-069', 'n3-sou-046'],
  kamoshirenai: ['n4-020'],
  rashii: ['n3-sou-008'],
  keigo_sonkei: ['n3-mori-007', 'n4-077', 'n4-078'],
  keigo_kenjou: ['n3-mori-006', 'n4-081'],
};

export interface ConjugationStepExplanation {
  stepNumber: number;
  ruleId: RuleId;
  ruleLabel: string;
  shortTag: string;
  fromKanji: string;
  fromReading: string;
  fromClass: MorphClass;
  toKanji: string;
  toReading: string;
  toClass: MorphClass;
  formula: string;
  meaningAfterStep: string;
  bunpouIds: string[];
}

export interface BaseStemExample {
  ruleId: RuleId;
  label: string;
  form: ConjugatedForm;
}

export interface BaseVerbExplanation {
  verb: VerbEntry;
  groupLabel: string;
  summary: string;
  exceptionNote: string | null;
  stems: BaseStemExample[];
  bunpouIds: string[];
}

function describeStepFormula(
  ruleId: RuleId,
  fromClass: MorphClass,
  fromKanji: string,
  fromReading: string,
  verb: VerbEntry,
  isFirstStep: boolean,
): string {
  const endR = fromReading.slice(-1);
  const irr = isFirstStep ? verb.irregular ?? 'none' : 'none';

  if (fromClass === 'i-adj') {
    switch (ruleId) {
      case 'nai':
        return 'Ubah akhiran い menjadi く lalu tempelkan ない (membentuk kata sifat-i negatif baru).';
      case 'ta':
        return 'Ubah akhiran い menjadi かった untuk menyatakan lampau.';
      case 'te':
        return 'Ubah akhiran い menjadi くて untuk sambungan alasan/urutan.';
      case 'ba':
        return 'Ubah akhiran い menjadi ければ untuk bentuk syarat "kalau".';
      case 'tara':
        return 'Ubah akhiran い menjadi かったら untuk bentuk syarat "jika/setelah".';
      case 'masu':
        return 'Tempelkan です langsung setelah kata sifat-i agar menjadi bentuk sopan.';
      case 'sugiru':
        return 'Buang akhiran い lalu tempelkan すぎる (menjadi kata kerja Ichidan).';
      case 'sou':
        return fromKanji.endsWith('ない')
          ? 'Pengecualian ない: buang い lalu tambah さそう (なさそう = tampaknya tidak).'
          : 'Buang akhiran い lalu tempelkan そう ("tampaknya", menjadi kata sifat-na).';
      case 'nakereba_naranai':
        return 'Ubah い menjadi く lalu sambung なければならない ("harus").';
      case 'hazu':
      case 'kamoshirenai':
      case 'rashii':
        return `Tempelkan akhiran ${CONJUGATION_RULES[ruleId].shortTag} langsung setelah bentuk biasa kata sifat-i.`;
      default:
        return `Terapkan aturan ${CONJUGATION_RULES[ruleId].label} pada kata sifat-i.`;
    }
  }

  if (fromClass === 'na-adj') {
    switch (ruleId) {
      case 'masu':
        return 'Tempelkan です setelah 〜そう agar menjadi bentuk sopan.';
      case 'nai':
        return 'Tempelkan じゃない setelah 〜そう untuk bentuk negatif.';
      case 'ta':
        return 'Tempelkan だった setelah 〜そう untuk bentuk lampau.';
      case 'te':
        return 'Tempelkan で setelah 〜そう untuk menyambung klausa.';
      case 'ba':
        return 'Tempelkan なら setelah 〜そう untuk bentuk syarat.';
      case 'tara':
        return 'Tempelkan だったら setelah 〜そう untuk bentuk "kalau/setelah".';
      default:
        return `Tempelkan ${CONJUGATION_RULES[ruleId].shortTag} langsung setelah kata sifat-na.`;
    }
  }

  if (fromClass === 'terminal') {
    return `Tempelkan ${CONJUGATION_RULES[ruleId].shortTag} setelah bentuk lampau (普通形) untuk menyatakan dugaan/keharusan.`;
  }

  // Verb transformations (godan / ichidan / suru / kuru)
  if (ruleId === 'dictionary') {
    return 'Bentuk dasar kamus sebelum diberi imbuhan konjugasi.';
  }

  if (ruleId === 'keigo_sonkei') {
    if (verb.keigoOverride?.sonkeigo) {
      return `Memakai bentuk hormat khusus (Sonkeigo) untuk ${verb.kanji}: ${verb.keigoOverride.sonkeigo.kanji}.`;
    }
    if (fromClass === 'suru') {
      return 'Pola Sonkeigo Kango+する: ご + kata benda + になる.';
    }
    if (fromClass === 'ichidan' && fromReading.length <= 2) {
      return 'Kata kerja Ichidan pendek memakai bentuk hormat 〜られる.';
    }
    return 'Pola Sonkeigo standar: お + akar ます + になる (hasil bertipe Godan).';
  }

  if (ruleId === 'keigo_kenjou') {
    if (verb.keigoOverride?.kenjougo) {
      return `Memakai bentuk rendah hati khusus (Kenjougo) untuk ${verb.kanji}: ${verb.keigoOverride.kenjougo.kanji}.`;
    }
    if (fromClass === 'suru') {
      return 'Pola Kenjougo Kango+する: ご + kata benda + する.';
    }
    if (fromClass === 'ichidan' && fromReading.length <= 2) {
      return 'Kata kerja Ichidan pendek memakai pola rendah hati 〜ていただく.';
    }
    return 'Pola Kenjougo standar: お + akar ます + する (hasil bertipe Suru).';
  }

  // Exceptions first
  if (irr === 'aru' || (fromKanji.endsWith('てある') && (ruleId === 'nai' || ruleId === 'nakereba_naranai'))) {
    if (ruleId === 'nai') {
      return 'Pengecualian ある: bentuk negatifnya langsung menjadi ない (bukan あらない).';
    }
    if (ruleId === 'nakereba_naranai') {
      return 'Pengecualian ある: langsung menjadi なければならない ("harus ada").';
    }
  }

  if (irr === 'iku' && (ruleId === 'te' || ruleId === 'ta' || ruleId === 'tara' || ruleId.startsWith('te_'))) {
    return `Pengecualian 行く: meski berakhiran く, bentuk て/た memakai っ (行っ + ${ruleId === 'ta' ? 'た' : 'て'}), bukan いて/いた.`;
  }

  if (irr === 'tou' && (ruleId === 'te' || ruleId === 'ta' || ruleId === 'tara' || ruleId.startsWith('te_'))) {
    return `Pengecualian ${verb.kanji}: bentuk て/た tidak memakai っ, melainkan mempertahankan う (${verb.kanji.slice(0, -1)}うて / ${verb.kanji.slice(0, -1)}うた).`;
  }

  if (irr === 'honorific-ru' && (ruleId === 'masu' || ruleId === 'imperative')) {
    return 'Pengecualian kata kerja sopan (-る): akhiran る berubah menjadi い (bukan り/れ) saat diikuti ます atau bentuk perintah.';
  }

  if (irr === 'kureru' && ruleId === 'imperative') {
    return 'Pengecualian くれる: bentuk perintahnya adalah くれ (bukan くれろ).';
  }

  // Te-based forms
  const teBased = ruleId === 'te' || ruleId === 'ta' || ruleId === 'tara' || ruleId.startsWith('te_');
  if (teBased) {
    if (fromClass === 'ichidan') {
      return `Ichidan: buang akhiran る lalu tempelkan ${CONJUGATION_RULES[ruleId].shortTag}.`;
    }
    if (fromClass === 'suru') {
      return `Suru: ubah する menjadi し lalu tempelkan ${CONJUGATION_RULES[ruleId].shortTag}.`;
    }
    if (fromClass === 'kuru') {
      return `Kuru: bacaan く berubah menjadi き lalu tempelkan ${CONJUGATION_RULES[ruleId].shortTag}.`;
    }
    if (fromKanji.endsWith('ていく') && (ruleId === 'te' || ruleId === 'ta' || ruleId === 'tara')) {
      return 'Akhiran 〜ていく mengikuti pola 行く (memakai っ → 〜ていった).';
    }
    if (endR === 'う' || endR === 'つ' || endR === 'る') {
      return `Godan berakhiran ${endR}: berubah menjadi っ + ${ruleId === 'ta' ? 'た' : ruleId === 'tara' ? 'たら' : 'て/た'}.`;
    }
    if (endR === 'む' || endR === 'ぶ' || endR === 'ぬ') {
      return `Godan berakhiran ${endR}: berubah menjadi ん + で/だ/だら.`;
    }
    if (endR === 'く') {
      return 'Godan berakhiran く: berubah menjadi い + て/た/たら.';
    }
    if (endR === 'ぐ') {
      return 'Godan berakhiran ぐ: berubah menjadi い + で/だ/だら.';
    }
    if (endR === 'す') {
      return 'Godan berakhiran す: berubah menjadi し + て/た/たら.';
    }
  }

  // i-stem (masu-stem) rules
  const iStemRules: RuleId[] = [
    'masu',
    'tai',
    'tagaru',
    'yasui',
    'nikui',
    'sugiru',
    'sou',
    'nagara',
    'hajimeru',
    'tsuzukeru',
  ];
  if (iStemRules.includes(ruleId)) {
    if (fromClass === 'ichidan') {
      return `Ichidan: buang る lalu tempelkan ${CONJUGATION_RULES[ruleId].shortTag}.`;
    }
    if (fromClass === 'suru') {
      return `Suru: ubah する menjadi し lalu tempelkan ${CONJUGATION_RULES[ruleId].shortTag}.`;
    }
    if (fromClass === 'kuru') {
      return `Kuru: bacaan く berubah menjadi き lalu tempelkan ${CONJUGATION_RULES[ruleId].shortTag}.`;
    }
    return `Godan: ubah vokal akhir ${endR} ke deret-i (akar ます) lalu tempelkan ${CONJUGATION_RULES[ruleId].shortTag}.`;
  }

  // a-stem rules: nai, zu, nakereba_naranai, passive, causative, causative_passive
  if (ruleId === 'nai' || ruleId === 'zu' || ruleId === 'nakereba_naranai') {
    if (fromClass === 'ichidan') {
      return `Ichidan: buang る lalu tempelkan ${CONJUGATION_RULES[ruleId].shortTag}.`;
    }
    if (fromClass === 'suru') {
      return ruleId === 'zu'
        ? 'Suru bentuk ず: する berubah menjadi せ lalu tambah ず (せず).'
        : `Suru: ubah する menjadi し lalu tempelkan ${CONJUGATION_RULES[ruleId].shortTag}.`;
    }
    if (fromClass === 'kuru') {
      return `Kuru: bacaan く berubah menjadi こ lalu tempelkan ${CONJUGATION_RULES[ruleId].shortTag}.`;
    }
    if (endR === 'う') {
      return `Godan berakhiran う: berubah menjadi わ (deret-a) lalu tambah ${CONJUGATION_RULES[ruleId].shortTag}.`;
    }
    return `Godan: ubah akhiran ${endR} ke deret-a lalu tempelkan ${CONJUGATION_RULES[ruleId].shortTag}.`;
  }

  if (ruleId === 'potential') {
    if (fromClass === 'godan') {
      return `Godan: ubah akhiran ${endR} ke deret-e + る (hasil bertipe Ichidan).`;
    }
    if (fromClass === 'ichidan') {
      return 'Ichidan: buang る lalu tempelkan られる (hasil bertipe Ichidan).';
    }
    if (fromClass === 'suru') {
      return 'Suru: する berubah langsung menjadi できる (hasil bertipe Ichidan).';
    }
    return 'Kuru: bacaan く menjadi こ + られる (来られる / こられる).';
  }

  if (ruleId === 'passive') {
    if (fromClass === 'godan') {
      return endR === 'う'
        ? 'Godan berakhiran う: ubah ke わ + れる (hasil bertipe Ichidan).'
        : `Godan: ubah akhiran ${endR} ke deret-a + れる (hasil bertipe Ichidan).`;
    }
    if (fromClass === 'ichidan') {
      return 'Ichidan: buang る lalu tempelkan られる (hasil bertipe Ichidan).';
    }
    if (fromClass === 'suru') {
      return 'Suru: する berubah menjadi される (hasil bertipe Ichidan).';
    }
    return 'Kuru: bacaan く menjadi こ + られる (来られる / こられる).';
  }

  if (ruleId === 'causative') {
    if (fromClass === 'godan') {
      return endR === 'う'
        ? 'Godan berakhiran う: ubah ke わ + せる (hasil bertipe Ichidan).'
        : `Godan: ubah akhiran ${endR} ke deret-a + せる (hasil bertipe Ichidan).`;
    }
    if (fromClass === 'ichidan') {
      return 'Ichidan: buang る lalu tempelkan させる (hasil bertipe Ichidan).';
    }
    if (fromClass === 'suru') {
      return 'Suru: する berubah menjadi させる (hasil bertipe Ichidan).';
    }
    return 'Kuru: bacaan く menjadi こ + させる (来させる / こさせる).';
  }

  if (ruleId === 'causative_passive') {
    if (fromClass === 'godan') {
      if (endR === 'す') {
        return 'Godan berakhiran す: ubah す ke さ + せられる (tidak disingkat menjadi さされる).';
      }
      return `Godan: ubah ${endR} ke deret-a + される (atau bentuk penuh 〜せられる).`;
    }
    if (fromClass === 'ichidan') {
      return 'Ichidan: buang る lalu tempelkan させられる (hasil bertipe Ichidan).';
    }
    if (fromClass === 'suru') {
      return 'Suru: する berubah menjadi させられる (hasil bertipe Ichidan).';
    }
    return 'Kuru: bacaan く menjadi こ + させられる (来させられる).';
  }

  if (ruleId === 'ba') {
    if (fromClass === 'godan') {
      return `Godan: ubah akhiran ${endR} ke deret-e + ば.`;
    }
    if (fromClass === 'ichidan') {
      return 'Ichidan: buang る lalu tempelkan れば.';
    }
    if (fromClass === 'suru') {
      return 'Suru: する berubah menjadi すれば.';
    }
    return 'Kuru: 来る berubah menjadi 来れば (くれば).';
  }

  if (ruleId === 'volitional') {
    if (fromClass === 'godan') {
      return `Godan: ubah akhiran ${endR} ke deret-o + う.`;
    }
    if (fromClass === 'ichidan') {
      return 'Ichidan: buang る lalu tempelkan よう.';
    }
    if (fromClass === 'suru') {
      return 'Suru: する berubah menjadi しよう.';
    }
    return 'Kuru: 来る berubah menjadi 来よう (こよう).';
  }

  if (ruleId === 'imperative') {
    if (fromClass === 'godan') {
      return `Godan: ubah akhiran ${endR} ke deret-e saja untuk perintah tegas.`;
    }
    if (fromClass === 'ichidan') {
      return 'Ichidan: buang る lalu tempelkan ろ.';
    }
    if (fromClass === 'suru') {
      return 'Suru: する berubah menjadi しろ.';
    }
    return 'Kuru: 来る berubah menjadi 来い (こい).';
  }

  if (ruleId === 'prohibitive') {
    return 'Tempelkan な langsung setelah bentuk kamus untuk larangan keras ("jangan ...!").';
  }

  return `Tempelkan ${CONJUGATION_RULES[ruleId].shortTag} setelah bentuk kamus.`;
}

/**
 * Generates step-by-step morphological explanations from the base verb to the final form.
 */
export function explainConjugationSteps(
  verb: VerbEntry,
  form: ConjugatedForm,
): ConjugationStepExplanation[] {
  if (
    form.ruleIds.length === 0 ||
    (form.ruleIds.length === 1 && form.ruleIds[0] === 'dictionary')
  ) {
    return [
      {
        stepNumber: 1,
        ruleId: 'dictionary',
        ruleLabel: CONJUGATION_RULES.dictionary.label,
        shortTag: CONJUGATION_RULES.dictionary.shortTag,
        fromKanji: verb.kanji,
        fromReading: verb.reading,
        fromClass: verb.group,
        toKanji: verb.kanji,
        toReading: verb.reading,
        toClass: verb.group,
        formula: describeStepFormula(
          'dictionary',
          verb.group,
          verb.kanji,
          verb.reading,
          verb,
          true,
        ),
        meaningAfterStep: verb.meaning,
        bunpouIds: RULE_BUNPOU_IDS.dictionary ?? [],
      },
    ];
  }

  const steps: ConjugationStepExplanation[] = [];
  let prevKanji = verb.kanji;
  let prevReading = verb.reading;
  let prevClass: MorphClass = verb.group;

  for (let i = 0; i < form.ruleIds.length; i++) {
    const ruleId = form.ruleIds[i];
    const prefixChain = form.ruleIds.slice(0, i + 1);
    const nextForm = applyRuleChain(verb, prefixChain);
    if (!nextForm) break;

    const ruleMeta = CONJUGATION_RULES[ruleId];
    steps.push({
      stepNumber: i + 1,
      ruleId,
      ruleLabel: ruleMeta.label,
      shortTag: ruleMeta.shortTag,
      fromKanji: prevKanji,
      fromReading: prevReading,
      fromClass: prevClass,
      toKanji: nextForm.kanji,
      toReading: nextForm.reading,
      toClass: nextForm.resultClass,
      formula: describeStepFormula(
        ruleId,
        prevClass,
        prevKanji,
        prevReading,
        verb,
        i === 0,
      ),
      meaningAfterStep: nextForm.meaning,
      bunpouIds: RULE_BUNPOU_IDS[ruleId] ?? [],
    });

    prevKanji = nextForm.kanji;
    prevReading = nextForm.reading;
    prevClass = nextForm.resultClass;
  }

  return steps;
}

/**
 * Generates an overview explanation + foundational stems for a base verb.
 */
export function explainBaseVerb(verb: VerbEntry): BaseVerbExplanation {
  const groupSummaryMap: Record<VerbEntry['group'], string> = {
    godan: `Kata kerja Godan (Kelompok 1) berakhiran "${verb.reading.slice(-1)}". Bunyi akhirnya bergeser mengikuti 5 baris vokal (a-i-u-e-o) saat dirangkai imbuhan.`,
    ichidan: 'Kata kerja Ichidan (Kelompok 2). Cukup buang akhiran る untuk menempelkan ます, ない, て, た, たい, られる, atau させる.',
    suru: 'Kata kerja Kelompok 3 (〜する). Bagian する berubah menjadi し (ます/ない/て), すれ (ば), せよ/しろ (perintah), でき (potensial), atau さ (pasif/kausatif).',
    kuru: 'Kata kerja Kelompok 3 (来る). Kanji 来 tetap, tetapi bacaannya bergeser antara く (kamus/ば), き (ます/て/た), dan こ (ない/potensial/kausatif).',
  };

  let exceptionNote: string | null = null;
  if (verb.irregular === 'iku') {
    exceptionNote = 'Pengecualian 行く: meski berakhiran く, bentuk て/た memakai っ (行って / 行った), bukan いて/いた.';
  } else if (verb.irregular === 'aru') {
    exceptionNote = 'Pengecualian ある: bentuk negatifnya langsung menjadi ない (bukan あらない), dan bentuk klasik ず menjadi あらず.';
  } else if (verb.irregular === 'tou') {
    exceptionNote = `Pengecualian ${verb.kanji}: bentuk て/た tetap mempertahankan う (${verb.kanji.slice(0, -1)}うて / ${verb.kanji.slice(0, -1)}うた).`;
  } else if (verb.irregular === 'honorific-ru') {
    exceptionNote = 'Kata kerja sopan berakhiran -る: akar ます dan bentuk perintah memakai い (mis. いらっしゃいます / いらっしゃい).';
  } else if (verb.irregular === 'kureru') {
    exceptionNote = 'Pengecualian くれる: bentuk perintahnya menjadi くれ (tanpa ろ).';
  } else if (verb.godanRuLikeIchidan) {
    exceptionNote = 'Godan mirip Ichidan: berakhiran -いる/-える, tetapi tetap berubah mengikuti pola Godan (mis. 帰らない / 帰って).';
  }

  const candidateRules: Array<{ ruleId: RuleId; label: string }> = [
    { ruleId: 'masu', label: 'ます (Sopan)' },
    { ruleId: 'nai', label: 'ない (Negatif)' },
    { ruleId: 'te', label: 'て (Sambung)' },
    { ruleId: 'ta', label: 'た (Lampau)' },
    { ruleId: 'ba', label: 'ば (Syarat)' },
    { ruleId: 'volitional', label: 'Ajakan' },
  ];

  const stems: BaseStemExample[] = [];
  for (const item of candidateRules) {
    const f = applyRuleChain(verb, [item.ruleId]);
    if (f) stems.push({ ruleId: item.ruleId, label: item.label, form: f });
  }

  return {
    verb,
    groupLabel: MORPH_CLASS_LABELS[verb.group],
    summary: groupSummaryMap[verb.group],
    exceptionNote,
    stems,
    bunpouIds: ['n5-068', 'n5-010'],
  };
}
