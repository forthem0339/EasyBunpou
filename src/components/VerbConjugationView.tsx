import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  Edit3,
  Eye,
  EyeOff,
  Flame,
  Headphones,
  HelpCircle,
  Info,
  Layers,
  ListChecks,
  Plus,
  RotateCcw,
  RotateCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { BUILT_IN_VERBS } from '../data/verbs';
import { isSpeechSupported, speakJapanese, stopSpeech } from '../lib/speech';
import {
  applyRuleChain,
  CONJUGATION_RULES,
  generateVerbForms,
  getAvailableNextRules,
  MAX_CONJUGATION_LAYERS,
} from '../lib/verbConjugator';
import {
  addCustomVerb,
  deleteCustomVerb,
  loadVerbStore,
  pickWeightedCard,
  recordVerbCardResult,
  updateCustomVerb,
} from '../lib/verbStorage';
import type { GrammarIndexItem, LevelId } from '../types/bunpou';
import type {
  ConjugatedForm,
  FormCategory,
  ListeningChoiceMode,
  RuleId,
  VerbEntry,
  VerbFlashcardMode,
  VerbGroup,
  VerbLevel,
  VerbPracticeFilter,
  VerbUserStore,
} from '../types/verbs';
import { ConfirmDialog } from './ConfirmDialog';
import { CustomVerbDialog } from './CustomVerbDialog';
import {
  VerbFormExplainDialog,
  type VerbExplainTarget,
} from './VerbFormExplainDialog';
import { VerbInfoDialog } from './VerbInfoDialog';
import { VerbRubyText } from './VerbRubyText';

interface VerbConjugationViewProps {
  indexItems: GrammarIndexItem[];
  showFurigana: boolean;
  onToggleFurigana: () => void;
  onOpenEntry: (id: string, level: LevelId) => void;
  onNotify?: (message: string) => void;
}

type VerbSubTab = 'catalog' | 'flashcard' | 'listening';

interface ListeningQuestion {
  target: ConjugatedForm;
  verb: VerbEntry;
  options: ConjugatedForm[];
}

const GROUP_LABELS: Record<VerbGroup, string> = {
  godan: 'Godan (五段)',
  ichidan: 'Ichidan (一段)',
  suru: 'Suru (〜する)',
  kuru: 'Kuru (来る)',
};

const CATEGORY_LABELS: Record<'ALL' | FormCategory, string> = {
  ALL: 'Semua',
  basic: 'Dasar',
  voice: 'Diatesis',
  advanced: 'Lanjutan',
  keigo: 'Keigo',
};

const IRREGULAR_LABELS: Record<string, string> = {
  iku: 'Pengecualian 行く',
  aru: 'Pengecualian ある',
  tou: 'Pengecualian 問う・請う',
  'honorific-ru': 'Sopan (-る → -い)',
  kureru: 'Pengecualian くれる',
};

function matchesGroupFilter(
  verb: VerbEntry,
  groupFilter: VerbPracticeFilter['group'],
): boolean {
  if (groupFilter === 'ALL') return true;
  if (groupFilter === 'exception') {
    return Boolean(verb.irregular && verb.irregular !== 'none');
  }
  if (groupFilter === 'godan-ru-like') {
    return Boolean(verb.godanRuLikeIchidan);
  }
  return verb.group === groupFilter;
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function VerbConjugationView({
  indexItems,
  showFurigana,
  onToggleFurigana,
  onOpenEntry,
  onNotify,
}: VerbConjugationViewProps) {
  const [store, setStore] = useState<VerbUserStore>(() => loadVerbStore());
  const [subTab, setSubTab] = useState<VerbSubTab>('catalog');

  const indexItemMap = useMemo(() => {
    const map = new Map<string, GrammarIndexItem>();
    for (const item of indexItems) {
      map.set(item.id, item);
    }
    return map;
  }, [indexItems]);

  // Catalog state
  const [verbQuery, setVerbQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<'ALL' | VerbLevel>('ALL');
  const [catalogGroupFilter, setCatalogGroupFilter] =
    useState<VerbPracticeFilter['group']>('ALL');
  const [selectedVerbId, setSelectedVerbId] = useState<string>(
    BUILT_IN_VERBS[42]?.id ?? BUILT_IN_VERBS[0].id,
  );
  const [mobileShowDetail, setMobileShowDetail] = useState(false);

  // Form search & filter inside selected verb
  const [formQuery, setFormQuery] = useState('');
  const [formCategory, setFormCategory] = useState<'ALL' | FormCategory>('ALL');
  const [formLayerFilter, setFormLayerFilter] = useState<number | 'ALL'>('ALL');

  // Interactive 4-layer rule builder
  const [builderOpen, setBuilderOpen] = useState(false);
  const [builderRules, setBuilderRules] = useState<RuleId[]>([
    'causative',
    'tai',
    'nai',
    'te',
  ]);

  // Dialogs
  const [infoOpen, setInfoOpen] = useState(false);
  const [explainTarget, setExplainTarget] = useState<VerbExplainTarget | null>(null);
  const [customDialogOpen, setCustomDialogOpen] = useState(false);
  const [editingVerb, setEditingVerb] = useState<VerbEntry | null>(null);
  const [deletingVerb, setDeletingVerb] = useState<VerbEntry | null>(null);

  // Toggleable settings & filters drawer (collapsed by default for clean UI)
  const [practiceSettingsOpen, setPracticeSettingsOpen] = useState(false);
  const [practiceFilter, setPracticeFilter] = useState<VerbPracticeFilter>({
    verbId: 'ALL',
    group: 'ALL',
    category: 'ALL',
    layers: [1, 2, 3, 4],
    level: 'ALL',
  });

  // Flashcard state
  const [flashcardMode, setFlashcardMode] =
    useState<VerbFlashcardMode>('kotoba-to-meaning');
  const [currentCard, setCurrentCard] = useState<ConjugatedForm | null>(null);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [cardSerial, setCardSerial] = useState(0);
  const [recentKeys, setRecentKeys] = useState<string[]>([]);
  const [requeueQueue, setRequeueQueue] = useState<ConjugatedForm[]>([]);
  const [sessionBoost, setSessionBoost] = useState<Record<string, number>>({});
  const [flashStats, setFlashStats] = useState({ hits: 0, misses: 0 });

  // Listening state
  const [listeningChoiceMode, setListeningChoiceMode] =
    useState<ListeningChoiceMode>('form');
  const [speechRate, setSpeechRate] = useState<number>(1);
  const [autoPlayListening, setAutoPlayListening] = useState(true);
  const [showBaseHint, setShowBaseHint] = useState(false);
  const [listeningQuestion, setListeningQuestion] =
    useState<ListeningQuestion | null>(null);
  const [questionSerial, setQuestionSerial] = useState(0);
  const [selectedOptionKey, setSelectedOptionKey] = useState<string | null>(null);
  const [listeningStats, setListeningStats] = useState({
    correct: 0,
    wrong: 0,
    streak: 0,
  });
  const [isSpeaking, setIsSpeaking] = useState(false);
  const speakingTimerRef = useRef<number | null>(null);
  const [speechWarning, setSpeechWarning] = useState<string | null>(() =>
    isSpeechSupported()
      ? null
      : 'Audio TTS tidak tersedia di perangkat ini. Anda tetap bisa melihat petunjuk kata dasar.',
  );

  useEffect(() => {
    return () => {
      if (speakingTimerRef.current !== null) {
        window.clearTimeout(speakingTimerRef.current);
      }
      stopSpeech();
    };
  }, []);

  const allVerbs = useMemo(
    () => [...store.customVerbs, ...BUILT_IN_VERBS],
    [store.customVerbs],
  );

  const verbMap = useMemo(() => {
    const map = new Map<string, VerbEntry>();
    for (const v of allVerbs) {
      map.set(v.id, v);
    }
    return map;
  }, [allVerbs]);

  const filteredCatalogVerbs = useMemo(() => {
    const q = verbQuery.trim().toLowerCase();
    return allVerbs.filter((v) => {
      if (levelFilter !== 'ALL' && v.level !== levelFilter) return false;
      if (!matchesGroupFilter(v, catalogGroupFilter)) return false;
      if (!q) return true;
      return (
        v.kanji.toLowerCase().includes(q) ||
        v.reading.toLowerCase().includes(q) ||
        v.meaning.toLowerCase().includes(q)
      );
    });
  }, [allVerbs, verbQuery, levelFilter, catalogGroupFilter]);

  const selectedVerb = useMemo(
    () => verbMap.get(selectedVerbId) ?? filteredCatalogVerbs[0] ?? allVerbs[0],
    [verbMap, selectedVerbId, filteredCatalogVerbs, allVerbs],
  );

  const selectedVerbForms = useMemo(
    () => (selectedVerb ? generateVerbForms(selectedVerb) : []),
    [selectedVerb],
  );

  const filteredVerbForms = useMemo(() => {
    const q = formQuery.trim().toLowerCase();
    return selectedVerbForms.filter((f) => {
      if (formCategory !== 'ALL' && !f.categories.includes(formCategory)) return false;
      if (formLayerFilter !== 'ALL' && f.layers !== formLayerFilter) return false;
      if (q && !f.searchKey.includes(q)) return false;
      return true;
    });
  }, [selectedVerbForms, formQuery, formCategory, formLayerFilter]);

  const builderResult = useMemo(() => {
    if (!selectedVerb || builderRules.length === 0) return null;
    return applyRuleChain(selectedVerb, builderRules);
  }, [selectedVerb, builderRules]);

  const builderNextRules = useMemo(() => {
    if (!selectedVerb) return [];
    return getAvailableNextRules(selectedVerb, builderRules);
  }, [selectedVerb, builderRules]);

  // Pre-build practice pool matching filters
  const practicePool = useMemo(() => {
    const allowedLayers = new Set(practiceFilter.layers);
    const verbs = allVerbs.filter((v) => {
      if (practiceFilter.verbId !== 'ALL' && v.id !== practiceFilter.verbId) return false;
      if (practiceFilter.level !== 'ALL' && v.level !== practiceFilter.level) return false;
      if (!matchesGroupFilter(v, practiceFilter.group)) return false;
      return true;
    });

    const out: ConjugatedForm[] = [];
    for (const v of verbs) {
      const forms = generateVerbForms(v);
      for (const f of forms) {
        if (allowedLayers.size > 0 && !allowedLayers.has(f.layers)) continue;
        if (
          practiceFilter.category !== 'ALL' &&
          !f.categories.includes(practiceFilter.category)
        ) {
          continue;
        }
        out.push(f);
      }
    }
    return out;
  }, [allVerbs, practiceFilter]);

  const speakForm = useCallback(
    async (text: string, rate = speechRate) => {
      setIsSpeaking(true);
      if (speakingTimerRef.current !== null) {
        window.clearTimeout(speakingTimerRef.current);
      }
      speakingTimerRef.current = window.setTimeout(() => {
        setIsSpeaking(false);
      }, 1200);

      const res = await speakJapanese(text, rate);
      if (!res.ok) {
        setIsSpeaking(false);
        const msg = res.reason ?? 'Gagal memutar audio.';
        setSpeechWarning(msg);
        onNotify?.(msg);
      } else {
        setSpeechWarning(null);
      }
    },
    [speechRate, onNotify],
  );

  // Pick next flashcard
  const pickNextFlashcard = useCallback(
    (
      nextStats = store.stats,
      nextRecent = recentKeys,
      nextRequeue = requeueQueue,
      nextBoost = sessionBoost,
    ) => {
      const poolKeys = new Set(practicePool.map((c) => c.key));
      const validRequeue = nextRequeue.filter((c) => poolKeys.has(c.key));

      if (validRequeue.length > 0 && Math.random() < 0.55) {
        const [front, ...rest] = validRequeue;
        setRequeueQueue(rest);
        setCurrentCard(front);
        setCardFlipped(false);
        setCardSerial((s) => s + 1);
        setRecentKeys([...nextRecent.slice(-5), front.key]);
        return;
      }

      const chosen = pickWeightedCard(practicePool, nextStats, nextRecent, nextBoost);
      setCurrentCard(chosen);
      setCardFlipped(false);
      setCardSerial((s) => s + 1);
      if (chosen) {
        setRecentKeys([...nextRecent.slice(-5), chosen.key]);
      }
    },
    [practicePool, store.stats, recentKeys, requeueQueue, sessionBoost],
  );

  useEffect(() => {
    if (subTab !== 'flashcard') return;
    if (!currentCard || !practicePool.some((c) => c.key === currentCard.key)) {
      pickNextFlashcard();
    }
  }, [subTab, practicePool, currentCard, pickNextFlashcard]);

  // Build listening question
  const buildListeningQuestion = useCallback(
    (nextStats = store.stats, nextRecent = recentKeys): ListeningQuestion | null => {
      const eligibleTarget = pickWeightedCard(practicePool, nextStats, nextRecent);
      if (!eligibleTarget) return null;

      const verb = verbMap.get(eligibleTarget.verbId);
      if (!verb) return null;

      const allFormsOfVerb = generateVerbForms(verb);
      const seenSurface = new Set<string>([eligibleTarget.kanji]);
      const seenMeaning = new Set<string>([eligibleTarget.meaning]);

      const sortedCandidates = shuffleArray(allFormsOfVerb).sort(
        (a, b) =>
          Math.abs(a.layers - eligibleTarget.layers) -
          Math.abs(b.layers - eligibleTarget.layers),
      );

      const distractors: ConjugatedForm[] = [];
      for (const cand of sortedCandidates) {
        if (cand.key === eligibleTarget.key) continue;
        if (seenSurface.has(cand.kanji)) continue;
        if (listeningChoiceMode === 'meaning' && seenMeaning.has(cand.meaning)) continue;
        seenSurface.add(cand.kanji);
        seenMeaning.add(cand.meaning);
        distractors.push(cand);
        if (distractors.length === 3) break;
      }

      if (distractors.length < 3) {
        for (const cand of sortedCandidates) {
          if (cand.key === eligibleTarget.key) continue;
          if (distractors.some((d) => d.key === cand.key)) continue;
          distractors.push(cand);
          if (distractors.length === 3) break;
        }
      }

      if (distractors.length === 0) return null;

      return {
        target: eligibleTarget,
        verb,
        options: shuffleArray([eligibleTarget, ...distractors]),
      };
    },
    [practicePool, store.stats, recentKeys, verbMap, listeningChoiceMode],
  );

  const loadNextListeningQuestion = useCallback(
    (shouldPlay = autoPlayListening) => {
      const q = buildListeningQuestion();
      setListeningQuestion(q);
      setQuestionSerial((s) => s + 1);
      setSelectedOptionKey(null);
      if (q) {
        setRecentKeys((prev) => [...prev.slice(-5), q.target.key]);
        if (shouldPlay && isSpeechSupported()) {
          void speakForm(q.target.reading || q.target.kanji);
        }
      }
    },
    [buildListeningQuestion, autoPlayListening, speakForm],
  );

  useEffect(() => {
    if (subTab !== 'listening') return;
    if (
      !listeningQuestion ||
      !practicePool.some((c) => c.key === listeningQuestion.target.key)
    ) {
      loadNextListeningQuestion(autoPlayListening);
    }
  }, [subTab, practicePool, listeningQuestion, loadNextListeningQuestion, autoPlayListening]);

  function handleSaveCustomVerb(
    data: Omit<VerbEntry, 'id' | 'isCustom'>,
    existingId?: string,
  ) {
    if (existingId) {
      const existing = store.customVerbs.find((v) => v.id === existingId);
      if (existing) {
        const nextStore = updateCustomVerb(store, { ...existing, ...data });
        setStore(nextStore);
        setSelectedVerbId(existingId);
        onNotify?.(`Kata kerja ${data.kanji} diperbarui.`);
      }
    } else {
      const { store: nextStore, verb } = addCustomVerb(store, data);
      setStore(nextStore);
      setSelectedVerbId(verb.id);
      setMobileShowDetail(true);
      onNotify?.(`Kata kerja ${verb.kanji} ditambahkan.`);
    }
    setEditingVerb(null);
    setCustomDialogOpen(false);
  }

  function handleConfirmDeleteVerb() {
    if (!deletingVerb) return;
    const nextStore = deleteCustomVerb(store, deletingVerb.id);
    setStore(nextStore);
    if (selectedVerbId === deletingVerb.id) {
      setSelectedVerbId(BUILT_IN_VERBS[0].id);
      setMobileShowDetail(false);
    }
    onNotify?.(`Kata kerja ${deletingVerb.kanji} dihapus.`);
    setDeletingVerb(null);
  }

  function handleGradeFlashcard(remembered: boolean) {
    if (!currentCard) return;
    const nextStore = recordVerbCardResult(store, currentCard.key, remembered);
    setStore(nextStore);
    setFlashStats((prev) => ({
      hits: prev.hits + (remembered ? 1 : 0),
      misses: prev.misses + (remembered ? 0 : 1),
    }));

    const nextBoost = { ...sessionBoost };
    if (remembered) {
      delete nextBoost[currentCard.key];
    } else {
      nextBoost[currentCard.key] = (nextBoost[currentCard.key] ?? 0) + 4;
    }
    setSessionBoost(nextBoost);

    const nextRequeue = remembered
      ? requeueQueue
      : [...requeueQueue, currentCard];
    setRequeueQueue(nextRequeue);

    pickNextFlashcard(
      nextStore.stats,
      [...recentKeys, currentCard.key],
      nextRequeue,
      nextBoost,
    );
  }

  function handleSelectListeningOption(option: ConjugatedForm) {
    if (!listeningQuestion || selectedOptionKey !== null) return;
    setSelectedOptionKey(option.key);
    const isCorrect = option.key === listeningQuestion.target.key;
    const nextStore = recordVerbCardResult(
      store,
      listeningQuestion.target.key,
      isCorrect,
    );
    setStore(nextStore);
    setListeningStats((prev) => ({
      correct: prev.correct + (isCorrect ? 1 : 0),
      wrong: prev.wrong + (isCorrect ? 0 : 1),
      streak: isCorrect ? prev.streak + 1 : 0,
    }));
  }

  function toggleLayerFilter(layer: number) {
    setPracticeFilter((prev) => {
      const exists = prev.layers.includes(layer);
      const next = exists
        ? prev.layers.filter((l) => l !== layer)
        : [...prev.layers, layer].sort((a, b) => a - b);
      return { ...prev, layers: next.length > 0 ? next : [layer] };
    });
  }

  function jumpToPracticeForVerb(verbId: string, targetTab: 'flashcard' | 'listening') {
    setPracticeFilter({
      verbId,
      group: 'ALL',
      category: 'ALL',
      layers: [1, 2, 3, 4],
      level: 'ALL',
    });
    setPracticeSettingsOpen(false);
    setSubTab(targetTab);
  }

  // Keyboard shortcuts for Flashcard & Listening
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (customDialogOpen || deletingVerb || infoOpen || explainTarget) return;

      if (subTab === 'flashcard' && currentCard) {
        if (e.code === 'Space') {
          e.preventDefault();
          setCardFlipped((f) => !f);
        } else if (e.key === '1' && cardFlipped) {
          e.preventDefault();
          handleGradeFlashcard(false);
        } else if (e.key === '2' && cardFlipped) {
          e.preventDefault();
          handleGradeFlashcard(true);
        } else if (e.key.toLowerCase() === 'r') {
          e.preventDefault();
          void speakForm(currentCard.reading || currentCard.kanji);
        }
      } else if (subTab === 'listening' && listeningQuestion) {
        if (e.key.toLowerCase() === 'r') {
          e.preventDefault();
          void speakForm(
            listeningQuestion.target.reading || listeningQuestion.target.kanji,
          );
        } else if (selectedOptionKey === null && ['1', '2', '3', '4'].includes(e.key)) {
          const idx = Number(e.key) - 1;
          const opt = listeningQuestion.options[idx];
          if (opt) {
            e.preventDefault();
            handleSelectListeningOption(opt);
          }
        } else if (selectedOptionKey !== null && e.key === 'Enter') {
          e.preventDefault();
          loadNextListeningQuestion();
        }
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const currentFlashVerb = currentCard ? verbMap.get(currentCard.verbId) ?? null : null;

  const activeFilterSummary = useMemo(() => {
    const parts: string[] = [];
    if (practiceFilter.verbId !== 'ALL') {
      const v = verbMap.get(practiceFilter.verbId);
      parts.push(v ? v.kanji : '1 kata');
    } else if (practiceFilter.level !== 'ALL') {
      parts.push(practiceFilter.level === 'custom' ? 'Kustom' : practiceFilter.level);
    } else {
      parts.push('N5–N1');
    }
    if (practiceFilter.group !== 'ALL') {
      parts.push(
        practiceFilter.group === 'exception'
          ? 'Pengecualian'
          : practiceFilter.group === 'godan-ru-like'
            ? 'Mirip Ichidan'
            : practiceFilter.group,
      );
    }
    if (practiceFilter.category !== 'ALL') {
      parts.push(CATEGORY_LABELS[practiceFilter.category]);
    }
    parts.push(`${practiceFilter.layers.map((l) => (l === 0 ? 'K' : `${l}L`)).join('·')}`);
    return parts.join(' · ');
  }, [practiceFilter, verbMap]);

  function renderInteractiveBreakdown(
    verb: VerbEntry,
    form: ConjugatedForm,
    centered = false,
  ) {
    return (
      <div className={`verb-breakdown-row${centered ? ' is-centered' : ''}`}>
        {form.breakdown.map((part, idx) => (
          <button
            key={idx}
            type="button"
            className={`verb-morph-chip is-clickable${part.role === 'stem' ? ' is-stem' : ''}`}
            title={
              part.role === 'stem'
                ? `Lihat cara kerja kata dasar ${verb.kanji}`
                : `Lihat cara perubahan ${part.label} & bunpou terkait`
            }
            onClick={(e) => {
              e.stopPropagation();
              if (part.role === 'stem') {
                setExplainTarget({ kind: 'verb', verb });
              } else {
                setExplainTarget({
                  kind: 'form',
                  verb,
                  form,
                  focusRuleId: part.ruleId,
                });
              }
            }}
          >
            <span className="jp">{part.kanji}</span>
            {part.role === 'suffix' && (
              <span className="verb-morph-label">{part.label}</span>
            )}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="verb-shell">
      {/* Topbar */}
      <header className="verb-topbar">
        <div
          className="verb-mode-tabs"
          role="tablist"
          aria-label="Mode belajar perubahan kata kerja"
        >
          <button
            type="button"
            role="tab"
            id="verb-tab-catalog"
            aria-selected={subTab === 'catalog'}
            className="verb-mode-tab"
            onClick={() => setSubTab('catalog')}
          >
            <ListChecks size={15} strokeWidth={1.9} aria-hidden="true" />
            <span>Daftar &amp; Bentuk</span>
          </button>
          <button
            type="button"
            role="tab"
            id="verb-tab-flashcard"
            aria-selected={subTab === 'flashcard'}
            className="verb-mode-tab"
            onClick={() => setSubTab('flashcard')}
          >
            <Layers size={15} strokeWidth={1.9} aria-hidden="true" />
            <span>Flashcard</span>
          </button>
          <button
            type="button"
            role="tab"
            id="verb-tab-listening"
            aria-selected={subTab === 'listening'}
            className="verb-mode-tab"
            onClick={() => setSubTab('listening')}
          >
            <Headphones size={15} strokeWidth={1.9} aria-hidden="true" />
            <span>Dengar &amp; Jawab</span>
          </button>
        </div>

        <div className="verb-topbar-actions">
          <button
            type="button"
            className={`btn btn-sm${showFurigana ? ' is-active-toggle' : ''}`}
            aria-pressed={showFurigana}
            title="Tampilkan atau sembunyikan furigana"
            onClick={onToggleFurigana}
          >
            <span className="jp" style={{ fontWeight: 600 }}>あ</span>
            <span>Furigana</span>
          </button>

          <button
            type="button"
            className="btn btn-icon verb-info-trigger"
            title="Panduan kelompok, label khusus, dan bentuk"
            aria-label="Buka panduan kelompok dan perubahan kata kerja"
            onClick={() => setInfoOpen(true)}
          >
            <Info size={16} strokeWidth={2} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => {
              setEditingVerb(null);
              setCustomDialogOpen(true);
            }}
          >
            <Plus size={15} strokeWidth={2.2} aria-hidden="true" />
            <span>Tambah Kata</span>
          </button>
        </div>
      </header>

      {/* SUB-TAB 1: DAFTAR & BENTUK */}
      {subTab === 'catalog' && (
        <div
          key="panel-catalog"
          role="tabpanel"
          aria-labelledby="verb-tab-catalog"
          className={`verb-catalog-layout verb-panel-enter${mobileShowDetail ? ' is-detail-mobile' : ''}`}
        >
          {/* Left Pane: Verb List */}
          <aside className="verb-list-pane" aria-label="Daftar kata kerja">
            <div className="verb-list-controls">
              <div className="search-box">
                <span className="search-icon" aria-hidden="true">
                  <Search size={15} strokeWidth={1.75} />
                </span>
                <input
                  type="search"
                  className="search-input"
                  placeholder="Cari kata kerja (kanji, kana, arti)..."
                  aria-label="Cari kata kerja"
                  value={verbQuery}
                  onChange={(e) => setVerbQuery(e.target.value)}
                />
                {verbQuery && (
                  <button
                    type="button"
                    className="search-clear"
                    aria-label="Hapus pencarian kata kerja"
                    onClick={() => setVerbQuery('')}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              <div className="verb-filter-row">
                {(['ALL', 'N5', 'N4', 'N3', 'N2', 'N1', 'custom'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    className="chip-btn verb-chip-sm"
                    aria-pressed={levelFilter === lvl}
                    onClick={() => setLevelFilter(lvl)}
                  >
                    {lvl === 'ALL' ? 'Semua' : lvl === 'custom' ? 'Kustom' : lvl}
                  </button>
                ))}
              </div>

              <select
                className="verb-select-sm"
                aria-label="Filter kelompok kata kerja"
                value={catalogGroupFilter}
                onChange={(e) =>
                  setCatalogGroupFilter(e.target.value as VerbPracticeFilter['group'])
                }
              >
                <option value="ALL">Semua Kelompok ({allVerbs.length})</option>
                <option value="godan">Godan (五段)</option>
                <option value="ichidan">Ichidan (一段)</option>
                <option value="suru">Suru (〜する)</option>
                <option value="kuru">Kuru (来る)</option>
                <option value="exception">Pengecualian (行く・ある・問う・請う・Sopan・くれる)</option>
                <option value="godan-ru-like">Godan Mirip Ichidan (帰る・入る・走る・遮る...)</option>
              </select>
            </div>

            <div className="verb-list-scroll">
              {filteredCatalogVerbs.length === 0 ? (
                <div className="verb-empty-mini">
                  Tidak ada kata kerja yang cocok dengan filter.
                </div>
              ) : (
                filteredCatalogVerbs.map((v) => {
                  const active = selectedVerb?.id === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      className={`verb-list-item${active ? ' is-selected' : ''}`}
                      onClick={() => {
                        setSelectedVerbId(v.id);
                        setMobileShowDetail(true);
                      }}
                    >
                      <div className="verb-list-item-main">
                        <span className="verb-item-kanji jp">
                          <VerbRubyText
                            kanji={v.kanji}
                            reading={v.reading}
                            showFurigana={showFurigana}
                          />
                        </span>
                        <span className="verb-item-meaning">{v.meaning}</span>
                      </div>
                      <div className="verb-list-item-meta">
                        <span className="verb-badge is-level">
                          {v.level === 'custom' ? 'Kustom' : v.level}
                        </span>
                        <span className="verb-badge">{v.group}</span>
                        {v.godanRuLikeIchidan && (
                          <span className="verb-badge is-warn">mirip 2</span>
                        )}
                        {v.irregular && v.irregular !== 'none' && (
                          <span className="verb-badge is-accent">khusus</span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Right Pane: Verb Detail & Conjugation Table */}
          <section className="verb-detail-pane" aria-label="Detail konjugasi kata kerja">
            {selectedVerb && (
              <div key={selectedVerb.id} className="verb-detail-inner verb-detail-enter">
                <button
                  type="button"
                  className="btn btn-sm verb-mobile-back"
                  onClick={() => setMobileShowDetail(false)}
                >
                  <ArrowLeft size={15} strokeWidth={2} aria-hidden="true" />
                  <span>Kembali ke daftar ({filteredCatalogVerbs.length})</span>
                </button>

                {/* Verb Header Card */}
                <div className="card verb-hero-card">
                  <div className="verb-hero-top">
                    <div className="verb-hero-word">
                      <button
                        type="button"
                        className="verb-hero-trigger"
                        title="Ketuk untuk melihat cara kerja kata dasar ini"
                        onClick={() =>
                          setExplainTarget({ kind: 'verb', verb: selectedVerb })
                        }
                      >
                        <h2 className="verb-hero-kanji jp">
                          <VerbRubyText
                            kanji={selectedVerb.kanji}
                            reading={selectedVerb.reading}
                            showFurigana={showFurigana}
                          />
                        </h2>
                      </button>
                      <div className="verb-hero-reading">
                        <span className="jp">{selectedVerb.reading}</span>
                        <span aria-hidden="true">·</span>
                        <span>{selectedVerb.meaning}</span>
                      </div>
                    </div>

                    <div className="verb-hero-btns">
                      <button
                        type="button"
                        className="btn btn-icon"
                        title="Cara kerja kata dasar & pola dasar"
                        aria-label={`Lihat cara kerja kata dasar ${selectedVerb.kanji}`}
                        onClick={() =>
                          setExplainTarget({ kind: 'verb', verb: selectedVerb })
                        }
                      >
                        <HelpCircle size={17} strokeWidth={1.9} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className={`btn btn-icon${isSpeaking ? ' is-speaking' : ''}`}
                        aria-label={`Dengarkan ${selectedVerb.kanji}`}
                        onClick={() => void speakForm(selectedVerb.reading)}
                      >
                        <Volume2 size={17} strokeWidth={1.9} aria-hidden="true" />
                      </button>
                      {selectedVerb.isCustom && (
                        <>
                          <button
                            type="button"
                            className="btn btn-icon"
                            aria-label={`Edit ${selectedVerb.kanji}`}
                            onClick={() => {
                              setEditingVerb(selectedVerb);
                              setCustomDialogOpen(true);
                            }}
                          >
                            <Edit3 size={16} strokeWidth={1.9} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="btn btn-icon"
                            aria-label={`Hapus ${selectedVerb.kanji}`}
                            onClick={() => setDeletingVerb(selectedVerb)}
                          >
                            <Trash2 size={16} strokeWidth={1.9} aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="verb-hero-badges">
                    <span className="verb-badge is-level">
                      {selectedVerb.level === 'custom' ? 'Kustom' : selectedVerb.level}
                    </span>
                    <span className="verb-badge">{GROUP_LABELS[selectedVerb.group]}</span>
                    {selectedVerb.transitivity && (
                      <span className="verb-badge">
                        {selectedVerb.transitivity === 'transitive'
                          ? 'Transitif'
                          : selectedVerb.transitivity === 'intransitive'
                            ? 'Intransitif'
                            : 'Transitif/Intransitif'}
                      </span>
                    )}
                    {selectedVerb.godanRuLikeIchidan && (
                      <span className="verb-badge is-warn">Godan mirip Ichidan</span>
                    )}
                    {selectedVerb.irregular && selectedVerb.irregular !== 'none' && (
                      <span className="verb-badge is-accent">
                        {IRREGULAR_LABELS[selectedVerb.irregular] ?? 'Pengecualian'}
                      </span>
                    )}
                  </div>

                  <div className="verb-hero-actions">
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => jumpToPracticeForVerb(selectedVerb.id, 'flashcard')}
                    >
                      <Layers size={14} strokeWidth={1.9} aria-hidden="true" />
                      <span>Flashcard kata ini</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => jumpToPracticeForVerb(selectedVerb.id, 'listening')}
                    >
                      <Headphones size={14} strokeWidth={1.9} aria-hidden="true" />
                      <span>Dengar &amp; Jawab kata ini</span>
                    </button>
                  </div>
                </div>

                {/* Interactive Stack Builder */}
                <div className="card verb-builder-card">
                  <button
                    type="button"
                    className="verb-builder-toggle"
                    aria-expanded={builderOpen}
                    onClick={() => setBuilderOpen((o) => !o)}
                  >
                    <div className="verb-builder-title">
                      <Sparkles size={15} strokeWidth={2} aria-hidden="true" />
                      <span>
                        Rangkai Bentuk Bertumpuk Sendiri (maks. {MAX_CONJUGATION_LAYERS} lapis)
                      </span>
                    </div>
                    <ChevronDown
                      size={16}
                      className={`verb-chevron${builderOpen ? ' is-open' : ''}`}
                      aria-hidden="true"
                    />
                  </button>

                  <div className="verb-collapsible" data-open={builderOpen}>
                    <div className="verb-collapsible-inner">
                      <div className="verb-builder-body">
                        <div className="verb-builder-chain">
                          <span className="verb-chain-chip is-base jp">
                            {selectedVerb.kanji}
                          </span>
                          {builderRules.map((rId, idx) => (
                            <button
                              key={`${rId}-${idx}`}
                              type="button"
                              className="verb-chain-chip"
                              title="Klik untuk memotong mulai dari lapis ini"
                              onClick={() => setBuilderRules((prev) => prev.slice(0, idx))}
                            >
                              <span>+ {CONJUGATION_RULES[rId].shortTag}</span>
                              <X size={12} aria-hidden="true" />
                            </button>
                          ))}
                          {builderRules.length > 0 && (
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => setBuilderRules([])}
                            >
                              Reset
                            </button>
                          )}
                        </div>

                        {builderResult ? (
                          <div className="verb-builder-output">
                            <div className="verb-builder-output-top">
                              <button
                                type="button"
                                className="verb-surface-trigger"
                                title="Lihat langkah perubahan & bunpou terkait"
                                onClick={() =>
                                  setExplainTarget({
                                    kind: 'form',
                                    verb: selectedVerb,
                                    form: builderResult,
                                  })
                                }
                              >
                                <span className="verb-builder-kanji jp">
                                  <VerbRubyText
                                    kanji={builderResult.kanji}
                                    reading={builderResult.reading}
                                    showFurigana={showFurigana}
                                  />
                                </span>
                              </button>
                              <div className="verb-form-card-meta">
                                <button
                                  type="button"
                                  className="btn btn-icon verb-audio-mini"
                                  title="Cara perubahan & bunpou"
                                  aria-label="Lihat cara perubahan hasil rangkai"
                                  onClick={() =>
                                    setExplainTarget({
                                      kind: 'form',
                                      verb: selectedVerb,
                                      form: builderResult,
                                    })
                                  }
                                >
                                  <HelpCircle size={15} strokeWidth={1.9} aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-icon verb-audio-mini"
                                  aria-label="Putar suara hasil rangkai"
                                  onClick={() => void speakForm(builderResult.reading)}
                                >
                                  <Volume2 size={16} strokeWidth={1.9} />
                                </button>
                              </div>
                            </div>
                            <div className="verb-builder-meaning">{builderResult.meaning}</div>
                            {renderInteractiveBreakdown(selectedVerb, builderResult)}
                          </div>
                        ) : (
                          <div className="verb-builder-hint">
                            {builderRules.length === 0
                              ? 'Pilih lapis imbuhan di bawah untuk mulai merangkai.'
                              : 'Kombinasi ini tidak gramatikal untuk kata kerja ini (coba reset).'}
                          </div>
                        )}

                        {builderRules.length < MAX_CONJUGATION_LAYERS && (
                          <div className="verb-next-rules">
                            <div className="verb-next-rules-label">
                              Pilih imbuhan berikutnya ({builderRules.length}/{MAX_CONJUGATION_LAYERS} lapis):
                            </div>
                            <div className="verb-next-rules-grid">
                              {builderNextRules.map((r) => (
                                <button
                                  key={r.id}
                                  type="button"
                                  className="chip-btn verb-chip-sm"
                                  onClick={() => setBuilderRules((prev) => [...prev, r.id])}
                                >
                                  + {r.shortTag}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Form Search & Filter Bar */}
                <div className="verb-forms-toolbar">
                  <div className="search-box">
                    <span className="search-icon" aria-hidden="true">
                      <Search size={15} strokeWidth={1.75} />
                    </span>
                    <input
                      type="search"
                      className="search-input"
                      placeholder="Cari bentuk (mis. たくなくて, pasif, mencoba, 4 lapis)..."
                      aria-label="Cari bentuk konjugasi"
                      value={formQuery}
                      onChange={(e) => setFormQuery(e.target.value)}
                    />
                    {formQuery && (
                      <button
                        type="button"
                        className="search-clear"
                        aria-label="Hapus pencarian bentuk"
                        onClick={() => setFormQuery('')}
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>

                  <div className="verb-forms-filters">
                    <div className="verb-filter-row">
                      {(['ALL', 'basic', 'voice', 'advanced', 'keigo'] as const).map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          className="chip-btn verb-chip-sm"
                          aria-pressed={formCategory === cat}
                          onClick={() => setFormCategory(cat)}
                        >
                          {CATEGORY_LABELS[cat]}
                        </button>
                      ))}
                    </div>

                    <div className="verb-filter-row">
                      {(['ALL', 0, 1, 2, 3, 4] as const).map((layer) => (
                        <button
                          key={String(layer)}
                          type="button"
                          className="chip-btn verb-chip-sm"
                          aria-pressed={formLayerFilter === layer}
                          onClick={() => setFormLayerFilter(layer)}
                        >
                          {layer === 'ALL' ? 'Semua Lapis' : `${layer} Lapis`}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="verb-forms-count">
                  Menampilkan {filteredVerbForms.length} dari {selectedVerbForms.length} bentuk otomatis
                </div>

                {/* Conjugated Forms List */}
                <div className="verb-forms-grid">
                  {filteredVerbForms.map((form) => (
                    <article key={form.key} className="card verb-form-card">
                      <div className="verb-form-card-head">
                        <div className="verb-form-surface">
                          <button
                            type="button"
                            className="verb-surface-trigger"
                            title="Ketuk untuk melihat cara perubahan bentuk & bunpou terkait"
                            onClick={() =>
                              setExplainTarget({
                                kind: 'form',
                                verb: selectedVerb,
                                form,
                              })
                            }
                          >
                            <span className="verb-form-kanji jp">
                              <VerbRubyText
                                kanji={form.kanji}
                                reading={form.reading}
                                showFurigana={showFurigana}
                              />
                            </span>
                          </button>
                          {form.altKanji && (
                            <span className="verb-form-alt jp">
                              (atau {form.altKanji})
                            </span>
                          )}
                        </div>

                        <div className="verb-form-card-meta">
                          <span className={`verb-layer-pill is-l${form.layers}`}>
                            {form.layers} lapis
                          </span>
                          <button
                            type="button"
                            className="btn btn-icon verb-audio-mini"
                            title="Cara perubahan & bunpou"
                            aria-label={`Lihat cara perubahan ${form.kanji}`}
                            onClick={() =>
                              setExplainTarget({
                                kind: 'form',
                                verb: selectedVerb,
                                form,
                              })
                            }
                          >
                            <HelpCircle size={15} strokeWidth={1.9} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="btn btn-icon verb-audio-mini"
                            aria-label={`Putar suara ${form.kanji}`}
                            onClick={() => void speakForm(form.reading)}
                          >
                            <Volume2 size={15} strokeWidth={1.9} aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div className="verb-form-reading jp">{form.reading}</div>
                      <div className="verb-form-meaning">{form.meaning}</div>

                      {renderInteractiveBreakdown(selectedVerb, form)}
                    </article>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* SUB-TAB 2 & 3 SHARED TOGGLEABLE SETTINGS BAR + MODE STAGE */}
      {subTab !== 'catalog' && (
        <div
          key={`panel-${subTab}`}
          className="verb-practice-scroll verb-panel-enter"
        >
          <div className="verb-practice-canvas">
            {/* Compact Summary & Toggleable Settings Drawer */}
            <section className="card verb-settings-card" aria-label="Pengaturan latihan">
              <div className="verb-summary-bar">
                <div className="verb-summary-info">
                  <span className="verb-summary-chip">
                    <strong>{practicePool.length}</strong> bentuk
                  </span>
                  <span className="verb-summary-chip is-muted">
                    {activeFilterSummary}
                  </span>
                  {subTab === 'listening' && (
                    <span className="verb-summary-chip is-mode">
                      {listeningChoiceMode === 'form'
                        ? 'Pilihan: Perubahan Kosakata'
                        : 'Pilihan: Arti Fullnya'}
                    </span>
                  )}
                  <span className="verb-summary-score">
                    {subTab === 'flashcard' ? (
                      <>
                        <strong className="is-good">{flashStats.hits}</strong> hafal ·{' '}
                        <strong className="is-warn">{flashStats.misses}</strong> ulangi
                      </>
                    ) : (
                      <>
                        <strong className="is-good">{listeningStats.correct}</strong> benar ·{' '}
                        <strong className="is-warn">{listeningStats.wrong}</strong> salah ·{' '}
                        <Flame size={13} style={{ verticalAlign: '-2px' }} /> {listeningStats.streak}
                      </>
                    )}
                  </span>
                </div>

                <button
                  type="button"
                  className={`btn btn-sm${practiceSettingsOpen ? ' is-active-toggle' : ''}`}
                  aria-expanded={practiceSettingsOpen}
                  onClick={() => setPracticeSettingsOpen((o) => !o)}
                >
                  <SlidersHorizontal size={14} strokeWidth={2} aria-hidden="true" />
                  <span>Pengaturan &amp; Filter</span>
                  <ChevronDown
                    size={14}
                    className={`verb-chevron${practiceSettingsOpen ? ' is-open' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              </div>

              <div className="verb-collapsible" data-open={practiceSettingsOpen}>
                <div className="verb-collapsible-inner">
                  <div className="verb-settings-drawer">
                    <div className="verb-practice-filter-grid">
                      <label className="verb-filter-field">
                        <span className="verb-field-label">Kata Kerja</span>
                        <select
                          className="verb-select-sm"
                          value={practiceFilter.verbId}
                          onChange={(e) =>
                            setPracticeFilter((p) => ({ ...p, verbId: e.target.value }))
                          }
                        >
                          <option value="ALL">Semua Kata Kerja ({allVerbs.length})</option>
                          {allVerbs.map((v) => (
                            <option key={v.id} value={v.id}>
                              [{v.level === 'custom' ? 'Kustom' : v.level}] {v.kanji} ({v.reading}) — {v.meaning}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="verb-filter-field">
                        <span className="verb-field-label">Level JLPT</span>
                        <select
                          className="verb-select-sm"
                          value={practiceFilter.level}
                          onChange={(e) =>
                            setPracticeFilter((p) => ({
                              ...p,
                              level: e.target.value as VerbPracticeFilter['level'],
                            }))
                          }
                        >
                          <option value="ALL">Semua Level (N5–N1 + Kustom)</option>
                          <option value="N5">N5</option>
                          <option value="N4">N4</option>
                          <option value="N3">N3</option>
                          <option value="N2">N2</option>
                          <option value="N1">N1</option>
                          <option value="custom">Kustom</option>
                        </select>
                      </label>

                      <label className="verb-filter-field">
                        <span className="verb-field-label">Kelompok</span>
                        <select
                          className="verb-select-sm"
                          value={practiceFilter.group}
                          onChange={(e) =>
                            setPracticeFilter((p) => ({
                              ...p,
                              group: e.target.value as VerbPracticeFilter['group'],
                            }))
                          }
                        >
                          <option value="ALL">Semua Kelompok</option>
                          <option value="godan">Godan (五段)</option>
                          <option value="ichidan">Ichidan (一段)</option>
                          <option value="suru">Suru (〜する)</option>
                          <option value="kuru">Kuru (来る)</option>
                          <option value="exception">Pengecualian</option>
                          <option value="godan-ru-like">Godan Mirip Ichidan</option>
                        </select>
                      </label>

                      <label className="verb-filter-field">
                        <span className="verb-field-label">Jenis Bentuk</span>
                        <select
                          className="verb-select-sm"
                          value={practiceFilter.category}
                          onChange={(e) =>
                            setPracticeFilter((p) => ({
                              ...p,
                              category: e.target.value as VerbPracticeFilter['category'],
                            }))
                          }
                        >
                          <option value="ALL">Semua Jenis</option>
                          <option value="basic">Bentuk Dasar</option>
                          <option value="voice">Diatesis (Potensial/Pasif/Kausatif)</option>
                          <option value="advanced">Lanjutan (ている・たい・dll)</option>
                          <option value="keigo">Keigo (Hormat/Rendah hati)</option>
                        </select>
                      </label>
                    </div>

                    <div className="verb-filter-field">
                      <span className="verb-field-label">Jumlah Lapis</span>
                      <div className="verb-layer-toggles">
                        {[0, 1, 2, 3, 4].map((layer) => {
                          const active = practiceFilter.layers.includes(layer);
                          return (
                            <button
                              key={layer}
                              type="button"
                              className="chip-btn verb-chip-sm"
                              aria-pressed={active}
                              onClick={() => toggleLayerFilter(layer)}
                            >
                              {layer === 0 ? 'Kamus' : `${layer}L`}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {subTab === 'listening' && (
                      <div className="verb-listening-setting-row">
                        <div className="verb-setting-group">
                          <span className="verb-field-label">Format Pilihan Jawaban:</span>
                          <div
                            className="segmented"
                            role="group"
                            aria-label="Format pilihan dengar dan jawab"
                          >
                            <button
                              type="button"
                              className="segmented-btn"
                              aria-pressed={listeningChoiceMode === 'form'}
                              onClick={() => {
                                setListeningChoiceMode('form');
                                setListeningQuestion(null);
                                setSelectedOptionKey(null);
                              }}
                            >
                              Perubahan Kosakata
                            </button>
                            <button
                              type="button"
                              className="segmented-btn"
                              aria-pressed={listeningChoiceMode === 'meaning'}
                              onClick={() => {
                                setListeningChoiceMode('meaning');
                                setListeningQuestion(null);
                                setSelectedOptionKey(null);
                              }}
                            >
                              Arti Fullnya
                            </button>
                          </div>
                        </div>

                        <div className="verb-setting-group">
                          <span className="verb-field-label">Kecepatan &amp; Kontrol Audio:</span>
                          <div className="verb-listening-toggles">
                            {[0.75, 1, 1.2].map((rate) => (
                              <button
                                key={rate}
                                type="button"
                                className="chip-btn verb-chip-sm"
                                aria-pressed={speechRate === rate}
                                onClick={() => setSpeechRate(rate)}
                              >
                                {rate}x
                              </button>
                            ))}
                            <button
                              type="button"
                              className="chip-btn verb-chip-sm"
                              aria-pressed={autoPlayListening}
                              onClick={() => setAutoPlayListening((a) => !a)}
                            >
                              Auto-putar
                            </button>
                            <button
                              type="button"
                              className="chip-btn verb-chip-sm"
                              aria-pressed={showBaseHint}
                              onClick={() => setShowBaseHint((h) => !h)}
                            >
                              {showBaseHint ? <Eye size={13} /> : <EyeOff size={13} />}
                              <span>Petunjuk Kata</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* SUB-TAB 2: FLASHCARD */}
            {subTab === 'flashcard' && (
              <section
                role="tabpanel"
                aria-labelledby="verb-tab-flashcard"
                className="verb-flashcard-stage"
              >
                <div className="verb-flash-controls">
                  <div className="segmented" role="group" aria-label="Arah flashcard">
                    <button
                      type="button"
                      className="segmented-btn"
                      aria-pressed={flashcardMode === 'kotoba-to-meaning'}
                      onClick={() => {
                        setFlashcardMode('kotoba-to-meaning');
                        setCardFlipped(false);
                      }}
                    >
                      Kotoba → Arti
                    </button>
                    <button
                      type="button"
                      className="segmented-btn"
                      aria-pressed={flashcardMode === 'meaning-to-kotoba'}
                      onClick={() => {
                        setFlashcardMode('meaning-to-kotoba');
                        setCardFlipped(false);
                      }}
                    >
                      Arti → Kotoba
                    </button>
                  </div>

                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => pickNextFlashcard()}
                  >
                    <RotateCw size={14} strokeWidth={2} aria-hidden="true" />
                    <span>Acak Kartu</span>
                  </button>
                </div>

                {!currentCard ? (
                  <div className="card verb-empty-stage">
                    <p>
                      Tidak ada kartu yang sesuai filter saat ini. Buka Pengaturan &amp; Filter untuk mengaktifkan lebih banyak lapis atau kelompok.
                    </p>
                  </div>
                ) : (
                  <>
                    <div key={`${currentCard.key}-${cardSerial}`} className="verb-flip-scene">
                      <div
                        className={`verb-flip-card${cardFlipped ? ' is-flipped' : ''}`}
                        role="button"
                        tabIndex={0}
                        aria-label={
                          cardFlipped
                            ? 'Kartu terbuka, ketuk untuk balik'
                            : 'Ketuk untuk membuka jawaban kartu'
                        }
                        onClick={(e) => {
                          if ((e.target as HTMLElement).closest('button')) return;
                          setCardFlipped((f) => !f);
                        }}
                        onKeyDown={(e) => {
                          if ((e.target as HTMLElement).closest('button')) return;
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setCardFlipped((f) => !f);
                          }
                        }}
                      >
                        {/* Front Face */}
                        <div className="card verb-flip-face is-front">
                          <div className="verb-card-head">
                            <span className={`verb-layer-pill is-l${currentCard.layers}`}>
                              {currentCard.layers} lapis · {CATEGORY_LABELS[currentCard.primaryCategory]}
                            </span>
                            <div className="verb-form-card-meta">
                              {currentFlashVerb && (
                                <button
                                  type="button"
                                  className="btn btn-icon"
                                  title="Cara perubahan & bunpou terkait"
                                  aria-label={`Lihat cara perubahan ${currentCard.kanji}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setExplainTarget({
                                      kind: 'form',
                                      verb: currentFlashVerb,
                                      form: currentCard,
                                    });
                                  }}
                                >
                                  <HelpCircle size={17} strokeWidth={1.9} aria-hidden="true" />
                                </button>
                              )}
                              <button
                                type="button"
                                className={`btn btn-icon${isSpeaking ? ' is-speaking' : ''}`}
                                aria-label="Putar audio kata kerja"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void speakForm(currentCard.reading);
                                }}
                              >
                                <Volume2 size={17} strokeWidth={1.9} />
                              </button>
                            </div>
                          </div>

                          <div className="verb-card-front">
                            {flashcardMode === 'kotoba-to-meaning' ? (
                              <>
                                <div className="verb-card-prompt-main jp">
                                  <VerbRubyText
                                    kanji={currentCard.kanji}
                                    reading={currentCard.reading}
                                    showFurigana={showFurigana}
                                  />
                                </div>
                                {currentCard.altKanji && (
                                  <div className="verb-card-alt jp">atau {currentCard.altKanji}</div>
                                )}
                              </>
                            ) : (
                              <>
                                <div className="verb-card-meaning-prompt">
                                  {currentCard.meaning}
                                </div>
                                {currentFlashVerb && (
                                  <button
                                    type="button"
                                    className="verb-surface-trigger verb-card-base-cue"
                                    title="Ketuk untuk melihat cara kerja kata dasar ini"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setExplainTarget({
                                        kind: 'verb',
                                        verb: currentFlashVerb,
                                      });
                                    }}
                                  >
                                    Kata dasar:{' '}
                                    <span className="jp">
                                      <VerbRubyText
                                        kanji={currentFlashVerb.kanji}
                                        reading={currentFlashVerb.reading}
                                        showFurigana={showFurigana}
                                      />
                                    </span>{' '}
                                    ({currentFlashVerb.meaning})
                                  </button>
                                )}
                              </>
                            )}
                            <div className="verb-card-tap-hint">
                              Ketuk kartu atau tekan Spasi untuk melihat jawaban &amp; uraian
                            </div>
                          </div>
                        </div>

                        {/* Back Face */}
                        <div className="card verb-flip-face is-back">
                          <div className="verb-card-head">
                            <span className={`verb-layer-pill is-l${currentCard.layers}`}>
                              Jawaban · {currentCard.layers} lapis
                            </span>
                            <div className="verb-form-card-meta">
                              {currentFlashVerb && (
                                <button
                                  type="button"
                                  className="btn btn-icon"
                                  title="Cara perubahan & bunpou terkait"
                                  aria-label={`Lihat cara perubahan ${currentCard.kanji}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setExplainTarget({
                                      kind: 'form',
                                      verb: currentFlashVerb,
                                      form: currentCard,
                                    });
                                  }}
                                >
                                  <HelpCircle size={17} strokeWidth={1.9} aria-hidden="true" />
                                </button>
                              )}
                              <button
                                type="button"
                                className={`btn btn-icon${isSpeaking ? ' is-speaking' : ''}`}
                                aria-label="Putar audio kata kerja"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void speakForm(currentCard.reading);
                                }}
                              >
                                <Volume2 size={17} strokeWidth={1.9} />
                              </button>
                            </div>
                          </div>

                          <div className="verb-card-back">
                            <div className="verb-card-answer-jp jp">
                              <VerbRubyText
                                kanji={currentCard.kanji}
                                reading={currentCard.reading}
                                showFurigana={true}
                              />
                            </div>
                            <div className="verb-card-answer-reading jp">
                              {currentCard.reading}
                            </div>
                            <div className="verb-card-answer-meaning">
                              {currentCard.meaning}
                            </div>

                            <div className="verb-breakdown-box">
                              <div className="verb-breakdown-title">
                                Uraian Susunan (ketuk tiap bagian untuk cara ubah &amp; bunpou):
                              </div>
                              {currentFlashVerb ? (
                                renderInteractiveBreakdown(currentFlashVerb, currentCard, true)
                              ) : (
                                <div className="verb-breakdown-row is-centered">
                                  {currentCard.breakdown.map((part, idx) => (
                                    <span
                                      key={idx}
                                      className={`verb-morph-chip${part.role === 'stem' ? ' is-stem' : ''}`}
                                    >
                                      <span className="jp">{part.kanji}</span>
                                      <span className="verb-morph-label">{part.label}</span>
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>

                            {currentFlashVerb && (
                              <div className="verb-card-back-actions">
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setExplainTarget({
                                      kind: 'verb',
                                      verb: currentFlashVerb,
                                    });
                                  }}
                                >
                                  <BookOpen size={13} strokeWidth={2} aria-hidden="true" />
                                  <span>
                                    Kata dasar: <span className="jp">{currentFlashVerb.kanji}</span>
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setExplainTarget({
                                      kind: 'form',
                                      verb: currentFlashVerb,
                                      form: currentCard,
                                    });
                                  }}
                                >
                                  <HelpCircle size={13} strokeWidth={2} aria-hidden="true" />
                                  <span>Cara ubah &amp; Bunpou</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="verb-grade-bar">
                      {!cardFlipped ? (
                        <button
                          type="button"
                          className="btn btn-primary verb-reveal-btn"
                          onClick={() => setCardFlipped(true)}
                        >
                          Buka Jawaban (Spasi)
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="btn verb-grade-btn is-repeat"
                            onClick={() => handleGradeFlashcard(false)}
                          >
                            <RotateCcw size={16} strokeWidth={2.1} aria-hidden="true" />
                            <span>Ulangi (1)</span>
                          </button>
                          <button
                            type="button"
                            className="btn verb-grade-btn is-memorized"
                            onClick={() => handleGradeFlashcard(true)}
                          >
                            <Check size={16} strokeWidth={2.3} aria-hidden="true" />
                            <span>Hafal (2)</span>
                          </button>
                        </>
                      )}
                    </div>
                  </>
                )}
              </section>
            )}

            {/* SUB-TAB 3: DENGAR & JAWAB */}
            {subTab === 'listening' && (
              <section
                role="tabpanel"
                aria-labelledby="verb-tab-listening"
                className="verb-listening-stage"
              >
                {speechWarning && (
                  <div className="verb-warning-banner" role="status">
                    {speechWarning}
                  </div>
                )}

                {!listeningQuestion ? (
                  <div className="card verb-empty-stage">
                    <p>
                      Tidak cukup variasi bentuk untuk membuat soal pilihan ganda pada filter ini.
                    </p>
                  </div>
                ) : (
                  <div
                    key={`${listeningQuestion.target.key}-${questionSerial}`}
                    className="card verb-quiz-card verb-card-enter"
                  >
                    <div className="verb-quiz-speaker-area">
                      <button
                        type="button"
                        className={`btn btn-primary verb-speaker-hero${isSpeaking ? ' is-speaking' : ''}`}
                        onClick={() =>
                          void speakForm(
                            listeningQuestion.target.reading ||
                              listeningQuestion.target.kanji,
                          )
                        }
                      >
                        <Volume2 size={24} strokeWidth={2.1} aria-hidden="true" />
                        <span>Putar Audio (R)</span>
                      </button>

                      <p className="verb-quiz-instruction">
                        {listeningChoiceMode === 'form'
                          ? 'Dengarkan pelafalan lalu pilih perubahan kosakata yang tepat:'
                          : 'Dengarkan pelafalan lalu pilih arti bahasa Indonesia yang tepat:'}
                      </p>

                      {showBaseHint && (
                        <div className="verb-quiz-hint">
                          Kata dasar:{' '}
                          <span className="jp">
                            <VerbRubyText
                              kanji={listeningQuestion.verb.kanji}
                              reading={listeningQuestion.verb.reading}
                              showFurigana={showFurigana}
                            />
                          </span>{' '}
                          ({listeningQuestion.verb.meaning})
                        </div>
                      )}
                    </div>

                    <div className="verb-quiz-options">
                      {listeningQuestion.options.map((opt, idx) => {
                        const isSelected = selectedOptionKey === opt.key;
                        const isCorrect = opt.key === listeningQuestion.target.key;
                        const revealed = selectedOptionKey !== null;

                        let stateClass = '';
                        if (revealed) {
                          if (isCorrect) stateClass = ' is-correct';
                          else if (isSelected) stateClass = ' is-wrong';
                          else stateClass = ' is-dimmed';
                        }

                        return (
                          <button
                            key={opt.key}
                            type="button"
                            disabled={revealed}
                            className={`verb-option-btn${stateClass}`}
                            onClick={() => handleSelectListeningOption(opt)}
                          >
                            <span className="verb-option-num">{idx + 1}</span>
                            <span className="verb-option-text">
                              {listeningChoiceMode === 'form' ? (
                                <span className="jp verb-option-jp">
                                  <VerbRubyText
                                    kanji={opt.kanji}
                                    reading={opt.reading}
                                    showFurigana={showFurigana}
                                  />
                                </span>
                              ) : (
                                <span className="verb-option-id">{opt.meaning}</span>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {selectedOptionKey !== null && (
                      <div className="verb-quiz-feedback">
                        <div className="verb-quiz-feedback-head">
                          <div>
                            <div className="verb-quiz-answer-jp jp">
                              <VerbRubyText
                                kanji={listeningQuestion.target.kanji}
                                reading={listeningQuestion.target.reading}
                                showFurigana={true}
                              />
                            </div>
                            <div className="verb-quiz-answer-reading jp">
                              {listeningQuestion.target.reading}
                            </div>
                            <div className="verb-quiz-answer-meaning">
                              {listeningQuestion.target.meaning}
                            </div>
                          </div>

                          <div className="verb-form-card-meta">
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() =>
                                setExplainTarget({
                                  kind: 'form',
                                  verb: listeningQuestion.verb,
                                  form: listeningQuestion.target,
                                })
                              }
                            >
                              <HelpCircle size={14} strokeWidth={2} aria-hidden="true" />
                              <span>Cara ubah &amp; Bunpou</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-primary"
                              onClick={() => loadNextListeningQuestion(autoPlayListening)}
                            >
                              <span>Soal Berikutnya (Enter)</span>
                            </button>
                          </div>
                        </div>

                        {renderInteractiveBreakdown(
                          listeningQuestion.verb,
                          listeningQuestion.target,
                        )}
                      </div>
                    )}
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      )}

      {/* Verb Guide / Info Dialog */}
      <VerbInfoDialog open={infoOpen} onClose={() => setInfoOpen(false)} />

      {/* Step-by-Step Conjugation & Bunpou Link Dialog */}
      <VerbFormExplainDialog
        target={explainTarget}
        indexItemMap={indexItemMap}
        showFurigana={showFurigana}
        onSpeak={(text) => void speakForm(text)}
        onOpenBunpou={onOpenEntry}
        onClose={() => setExplainTarget(null)}
      />

      {/* Custom Verb Add/Edit Dialog */}
      <CustomVerbDialog
        open={customDialogOpen}
        editingVerb={editingVerb}
        onSave={handleSaveCustomVerb}
        onClose={() => {
          setCustomDialogOpen(false);
          setEditingVerb(null);
        }}
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deletingVerb)}
        title="Hapus kata kerja kustom?"
        description={
          deletingVerb
            ? `Kata kerja "${deletingVerb.kanji}" (${deletingVerb.meaning}) dan riwayat latihannya akan dihapus.`
            : ''
        }
        confirmLabel="Hapus"
        tone="danger"
        onConfirm={handleConfirmDeleteVerb}
        onCancel={() => setDeletingVerb(null)}
      />
    </div>
  );
}
