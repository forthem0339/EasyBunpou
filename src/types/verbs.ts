export type VerbGroup = 'godan' | 'ichidan' | 'suru' | 'kuru';

export type VerbIrregularType =
  | 'none'
  | 'iku'
  | 'aru'
  | 'tou'
  | 'honorific-ru'
  | 'kureru';

export type VerbTransitivity = 'transitive' | 'intransitive' | 'both';

export type VerbLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1' | 'custom';

export type MorphClass =
  | 'godan'
  | 'ichidan'
  | 'suru'
  | 'kuru'
  | 'i-adj'
  | 'na-adj'
  | 'terminal';

export type FormCategory = 'basic' | 'voice' | 'advanced' | 'keigo';

export type RuleId =
  | 'dictionary'
  | 'masu'
  | 'nai'
  | 'ta'
  | 'te'
  | 'ba'
  | 'tara'
  | 'volitional'
  | 'imperative'
  | 'prohibitive'
  | 'zu'
  | 'potential'
  | 'passive'
  | 'causative'
  | 'causative_passive'
  | 'te_iru'
  | 'te_aru'
  | 'te_oku'
  | 'te_shimau'
  | 'te_miru'
  | 'te_iku'
  | 'te_kuru'
  | 'te_hoshii'
  | 'te_ageru'
  | 'te_morau'
  | 'te_kureru'
  | 'tai'
  | 'tagaru'
  | 'sugiru'
  | 'yasui'
  | 'nikui'
  | 'nagara'
  | 'sou'
  | 'hajimeru'
  | 'tsuzukeru'
  | 'nakereba_naranai'
  | 'hazu'
  | 'kamoshirenai'
  | 'rashii'
  | 'keigo_sonkei'
  | 'keigo_kenjou';

export interface KeigoFormOverride {
  kanji: string;
  reading: string;
  note?: string;
}

export interface VerbEntry {
  id: string;
  kanji: string;
  reading: string;
  meaning: string;
  meaningPassive?: string;
  group: VerbGroup;
  level: VerbLevel;
  irregular?: VerbIrregularType;
  transitivity?: VerbTransitivity;
  godanRuLikeIchidan?: boolean;
  keigoOverride?: {
    sonkeigo?: KeigoFormOverride;
    kenjougo?: KeigoFormOverride;
  };
  isCustom?: boolean;
}

export interface MorphemePart {
  kanji: string;
  reading: string;
  role: 'stem' | 'suffix';
  ruleId?: RuleId;
  label: string;
  resultClass?: MorphClass;
}

export interface ConjugatedForm {
  key: string;
  verbId: string;
  kanji: string;
  reading: string;
  meaning: string;
  altKanji?: string;
  altReading?: string;
  ruleIds: RuleId[];
  ruleLabels: string[];
  primaryCategory: FormCategory;
  categories: FormCategory[];
  layers: number;
  resultClass: MorphClass;
  breakdown: MorphemePart[];
  breakdownText: string;
  searchKey: string;
}

export interface RubyToken {
  text: string;
  reading?: string;
}

export interface VerbCardStat {
  hits: number;
  misses: number;
  streak: number;
  weight: number;
  lastSeenAt: number;
}

export interface VerbPracticeFilter {
  verbId: string | 'ALL';
  group: 'ALL' | VerbGroup | 'exception' | 'godan-ru-like';
  category: 'ALL' | FormCategory;
  layers: number[];
  level: 'ALL' | VerbLevel;
}

export type ListeningChoiceMode = 'form' | 'meaning';

export type VerbFlashcardMode = 'kotoba-to-meaning' | 'meaning-to-kotoba';

export interface VerbUserStore {
  version: 1;
  customVerbs: VerbEntry[];
  stats: Record<string, VerbCardStat>;
}
