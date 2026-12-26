import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  Check,
  Type,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { loadExerciseBank, loadLevelEntries, mediaUrl } from '../lib/data';
import { segmentTokensWithVocab } from '../lib/vocab';
import type {
  ExerciseBankData,
  ExerciseClozeSegment,
  GrammarEntry,
  ImmersionScene,
  PathLessonNode,
  RichSegment,
  SentenceToken,
  UserProgressStore,
  VerifiedClozeQuestion,
  VerifiedMeaningQuestion,
} from '../types/bunpou';
import { ConfirmDialog } from './ConfirmDialog';
import { JapaneseSentence } from './JapaneseSentence';
import { RichText } from './RichText';
import { useVocab } from './VocabPopoverProvider';

interface LessonSessionProps {
  node: PathLessonNode;
  progress: UserProgressStore;
  showFurigana: boolean;
  onToggleFurigana?: () => void;
  onComplete: (result: {
    lessonId: string;
    xpEarned: number;
    graded: { id: string; quality: 1 | 2 | 3 | 4 }[];
  }) => void;
  onClose: () => void;
}

type ExerciseStep =
  | {
      kind: 'intro';
      uid: string;
      entry: GrammarEntry;
      scene: ImmersionScene | null;
    }
  | {
      kind: 'cloze';
      uid: string;
      entry: GrammarEntry;
      question: VerifiedClozeQuestion;
      options: string[];
    }
  | {
      kind: 'meaning';
      uid: string;
      entry: GrammarEntry;
      question: VerifiedMeaningQuestion;
      options: string[];
    }
  | {
      kind: 'match';
      uid: string;
      pairs: { id: string; label: string; meaningShort: string }[];
      leftOrder: { id: string; label: string }[];
      rightOrder: { id: string; meaningShort: string }[];
    };

function shuffle<T>(list: T[]): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function shortMeaning(text: string): string {
  const clean = text.split('—')[0].trim();
  return clean.length > 56 ? `${clean.slice(0, 53)}...` : clean;
}

function stripSpoilerGloss(segments: RichSegment[]): RichSegment[] {
  return segments.filter((s) => !s.italic);
}

function renderRuby(text: string, reading: string | undefined, showFurigana: boolean) {
  return showFurigana && reading ? (
    <ruby>
      {text}
      <rt>{reading}</rt>
    </ruby>
  ) : (
    text
  );
}

function VerifiedClozeSentence({
  segments,
  showFurigana,
  previewText,
  revealed,
  isCorrectAnswer,
}: {
  segments: ExerciseClozeSegment[];
  showFurigana: boolean;
  previewText?: string;
  revealed: boolean;
  isCorrectAnswer?: boolean;
}) {
  const { dict, openVocab } = useVocab();

  const renderNonBlankChunk = (chunk: SentenceToken[], keyPrefix: string) => {
    const runs = segmentTokensWithVocab(chunk, dict);
    return runs.map((run, rIdx) => {
      const inner = run.tokens.map((tok, tIdx) => (
        <span key={`${keyPrefix}-${rIdx}-${tIdx}`}>
          {renderRuby(tok.text, tok.reading, showFurigana)}
        </span>
      ));
      if (!run.vocab) {
        return <span key={`${keyPrefix}-p-${rIdx}`}>{inner}</span>;
      }
      const vocabHit = run.vocab;
      return (
        <span
          key={`${keyPrefix}-v-${rIdx}`}
          role="button"
          tabIndex={0}
          className="vocab-word"
          aria-label={`Lihat arti ${vocabHit.lemma}`}
          onClick={(e) => {
            e.stopPropagation();
            openVocab(vocabHit, e.currentTarget);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              e.stopPropagation();
              openVocab(vocabHit, e.currentTarget);
            }
          }}
        >
          {inner}
        </span>
      );
    });
  };

  const nodes: React.ReactNode[] = [];
  let plainBuf: SentenceToken[] = [];
  let chunkSeq = 0;

  const flushPlain = () => {
    if (plainBuf.length === 0) return;
    nodes.push(
      <span key={`chk-${chunkSeq++}`}>
        {renderNonBlankChunk(plainBuf, `vc${chunkSeq}`)}
      </span>,
    );
    plainBuf = [];
  };

  let i = 0;
  while (i < segments.length) {
    if (segments[i].blank) {
      flushPlain();
      const blankGroup: ExerciseClozeSegment[] = [];
      while (i < segments.length && segments[i].blank) {
        blankGroup.push(segments[i]);
        i++;
      }

      if (revealed) {
        const cls = isCorrectAnswer
          ? 'cloze-blank is-correct'
          : 'cloze-blank is-revealed';
        nodes.push(
          <span key={`blank-${i}`} className={cls}>
            {blankGroup.map((g, gIdx) => (
              <span key={gIdx}>{renderRuby(g.text, g.reading, showFurigana)}</span>
            ))}
          </span>,
        );
      } else {
        nodes.push(
          <span
            key={`blank-${i}`}
            className={`cloze-blank${previewText ? ' is-preview' : ''}`}
          >
            {previewText ?? '＿＿＿'}
          </span>,
        );
      }
      continue;
    }

    plainBuf.push({
      text: segments[i].text,
      reading: segments[i].reading,
    });
    i++;
  }

  flushPlain();

  return <span lang="ja">{nodes}</span>;
}

function buildLessonSteps(
  lessonEntries: GrammarEntry[],
  bank: ExerciseBankData,
  progress: UserProgressStore,
): ExerciseStep[] {
  const steps: ExerciseStep[] = [];
  let seq = 0;

  // Introduce up to 2 unstudied patterns first
  const unstudied = lessonEntries.filter((e) => !progress.cards[e.id]).slice(0, 2);
  for (const entry of unstudied) {
    steps.push({
      kind: 'intro',
      uid: `intro-${seq++}-${entry.id}`,
      entry,
      scene: entry.immersionScenes[0] ?? null,
    });
  }

  // Tailored verified exercises for each grammar entry in this lesson
  for (let i = 0; i < lessonEntries.length; i++) {
    const entry = lessonEntries[i];
    const bundle = bank.byId[entry.id];
    if (!bundle) continue;

    if (bundle.primary) {
      steps.push({
        kind: 'cloze',
        uid: `cloze-${seq++}-${entry.id}`,
        entry,
        question: bundle.primary,
        options: shuffle(bundle.primary.options),
      });
    }

    if (!bundle.primary || i % 2 === 0) {
      steps.push({
        kind: 'meaning',
        uid: `meaning-${seq++}-${entry.id}`,
        entry,
        question: bundle.meaning,
        options: shuffle(bundle.meaning.options),
      });
    }
  }

  // Disambiguated Pair Matching board (guarantees unique labels even for duplicate grammar titles like 受身形 or 〜ように)
  if (lessonEntries.length >= 3) {
    const pairEntries = lessonEntries.slice(0, 4);
    const nameCounts = new Map<string, number>();
    for (const e of pairEntries) {
      nameCounts.set(e.grammar, (nameCounts.get(e.grammar) ?? 0) + 1);
    }

    const pairs = pairEntries.map((e) => {
      const hasDupName = (nameCounts.get(e.grammar) ?? 0) > 1;
      const sampleHint = bank.byId[e.id]?.primary?.answer;
      const label = hasDupName
        ? e.senseTag
          ? `${e.grammar} (${e.senseTag})`
          : sampleHint
            ? `${e.grammar} · ${sampleHint}`
            : `${e.grammar} #${e.order}`
        : e.grammar;
      return {
        id: e.id,
        label,
        meaningShort: shortMeaning(e.meaningPlain),
      };
    });

    steps.push({
      kind: 'match',
      uid: `match-${seq++}`,
      pairs,
      leftOrder: shuffle(pairs.map((p) => ({ id: p.id, label: p.label }))),
      rightOrder: shuffle(
        pairs.map((p) => ({ id: p.id, meaningShort: p.meaningShort })),
      ),
    });
  }

  return steps;
}

export function LessonSession({
  node,
  progress,
  showFurigana,
  onToggleFurigana,
  onComplete,
  onClose,
}: LessonSessionProps) {
  const [loading, setLoading] = useState(true);
  const [steps, setSteps] = useState<ExerciseStep[]>([]);
  const [initialStepCount, setInitialStepCount] = useState(1);
  const [stepIdx, setStepIdx] = useState(0);

  // Per-step interaction state (stores selected option string)
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [checkedState, setCheckedState] = useState<'idle' | 'correct' | 'wrong'>('idle');

  // Pair matching state
  const [pickLeft, setPickLeft] = useState<string | null>(null);
  const [pickRight, setPickRight] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [shakePair, setShakePair] = useState<{ left: string; right: string } | null>(null);

  // Scoring
  const [attempts, setAttempts] = useState(0);
  const [correctAttempts, setCorrectAttempts] = useState(0);
  const [mistakesByEntry, setMistakesByEntry] = useState<Record<string, number>>({});
  const [finished, setFinished] = useState(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  function requestExitLesson() {
    if (finished || loading) {
      onClose();
      return;
    }
    setExitConfirmOpen(true);
  }

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([loadLevelEntries(node.level), loadExerciseBank()])
      .then(([pool, bank]) => {
        if (!active) return;
        const byId = new Map(pool.map((e) => [e.id, e]));
        const lessonEntries = node.items
          .map((i) => byId.get(i.id))
          .filter((e): e is GrammarEntry => Boolean(e));
        const built = buildLessonSteps(lessonEntries, bank, progress);
        setSteps(built);
        setInitialStepCount(Math.max(1, built.length));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (audioRef.current) audioRef.current.pause();
    };
  }, [node]);

  const currentStep = steps[stepIdx] ?? null;

  useEffect(() => {
    setSelectedChoice(null);
    setCheckedState('idle');
    setPickLeft(null);
    setPickRight(null);
    setMatchedIds([]);
    setShakePair(null);
  }, [stepIdx, currentStep?.uid]);

  function playAudio(filename?: string) {
    if (!filename) return;
    if (audioRef.current) audioRef.current.pause();
    const audio = new Audio(mediaUrl(filename));
    audioRef.current = audio;
    audio.play().catch(() => {});
  }

  // Pair matching resolution
  useEffect(() => {
    if (!currentStep || currentStep.kind !== 'match') return;
    if (!pickLeft || !pickRight) return;

    setAttempts((a) => a + 1);
    if (pickLeft === pickRight) {
      setCorrectAttempts((c) => c + 1);
      const nextMatched = [...matchedIds, pickLeft];
      setMatchedIds(nextMatched);
      setPickLeft(null);
      setPickRight(null);
      if (nextMatched.length === currentStep.pairs.length) {
        setCheckedState('correct');
      }
    } else {
      setMistakesByEntry((prev) => ({
        ...prev,
        [pickLeft]: (prev[pickLeft] ?? 0) + 1,
      }));
      const bad = { left: pickLeft, right: pickRight };
      setShakePair(bad);
      const timer = window.setTimeout(() => {
        setShakePair(null);
        setPickLeft(null);
        setPickRight(null);
      }, 360);
      return () => window.clearTimeout(timer);
    }
  }, [pickLeft, pickRight]);

  function handleCheck() {
    if (!currentStep) return;
    if (currentStep.kind === 'intro') {
      handleContinue();
      return;
    }
    if (currentStep.kind === 'match') {
      if (checkedState === 'correct') handleContinue();
      return;
    }
    if (!selectedChoice) return;

    const correctAnswer = currentStep.question.answer;
    const isRight = selectedChoice === correctAnswer;
    setAttempts((a) => a + 1);
    if (isRight) {
      setCorrectAttempts((c) => c + 1);
      setCheckedState('correct');
    } else {
      setCheckedState('wrong');
      setMistakesByEntry((prev) => ({
        ...prev,
        [currentStep.entry.id]: (prev[currentStep.entry.id] ?? 0) + 1,
      }));
      if (!currentStep.uid.endsWith('-retry')) {
        setSteps((prev) => [
          ...prev,
          { ...currentStep, uid: `${currentStep.uid}-retry` },
        ]);
      }
    }

    const audioFile =
      currentStep.kind === 'cloze'
        ? currentStep.question.sentence.audio
        : currentStep.question.sentence?.audio;
    if (audioFile) {
      playAudio(audioFile);
    }
  }

  function handleContinue() {
    if (stepIdx + 1 >= steps.length) {
      const accuracy = attempts > 0 ? Math.round((correctAttempts / attempts) * 100) : 100;
      const xpEarned = accuracy >= 90 ? 25 : accuracy >= 70 ? 20 : 15;
      const graded = node.items.map((item) => {
        const misses = mistakesByEntry[item.id] ?? 0;
        const quality: 1 | 2 | 3 | 4 = misses === 0 ? 3 : misses === 1 ? 2 : 1;
        return { id: item.id, quality };
      });
      onComplete({ lessonId: node.id, xpEarned, graded });
      setFinished(true);
    } else {
      setStepIdx((i) => i + 1);
    }
  }

  // Listen for Android hardware Back button exit request
  useEffect(() => {
    const onReqExit = () => {
      if (finished || loading) {
        onClose();
      } else {
        setExitConfirmOpen(true);
      }
    };
    window.addEventListener('easybunpou:request-lesson-exit', onReqExit);
    return () => window.removeEventListener('easybunpou:request-lesson-exit', onReqExit);
  }, [finished, loading, onClose]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (finished || loading || !currentStep || exitConfirmOpen) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        requestExitLesson();
        return;
      }
      if (
        (currentStep.kind === 'cloze' || currentStep.kind === 'meaning') &&
        checkedState === 'idle' &&
        ['1', '2', '3', '4'].includes(e.key)
      ) {
        const opt = currentStep.options[Number(e.key) - 1];
        if (opt) setSelectedChoice(opt);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (checkedState !== 'idle' || currentStep.kind === 'intro') {
          handleContinue();
        } else if (selectedChoice) {
          handleCheck();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const accuracyPct = useMemo(
    () => (attempts > 0 ? Math.round((correctAttempts / attempts) * 100) : 100),
    [attempts, correctAttempts],
  );
  const xpReward = accuracyPct >= 90 ? 25 : accuracyPct >= 70 ? 20 : 15;
  const completedSteps = Math.min(
    initialStepCount,
    stepIdx + (checkedState === 'correct' ? 1 : 0),
  );

  if (finished) {
    return (
      <div className="lesson-shell" role="region" aria-label="Ringkasan pelajaran">
        <div
          className="lesson-body step-enter"
          style={{ justifyContent: 'center', alignItems: 'center', textAlign: 'center' }}
        >
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: '50%',
              backgroundColor: 'var(--accent)',
              borderBottom: '5px solid var(--accent-lip)',
              color: 'var(--accent-text)',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <Award size={32} strokeWidth={1.75} aria-hidden="true" />
          </div>

          <div>
            <h1 className="page-title">Pelajaran selesai</h1>
            <p className="page-subtitle">
              {node.items.length} pola {node.level} telah dicatat ke jadwal ulasan SRS
            </p>
          </div>

          <div
            className="rail-stat-grid"
            style={{ width: '100%', maxWidth: 420, marginTop: 8 }}
          >
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span className="stat-label">XP diperoleh</span>
              <span
                className="stat-value tabular"
                style={{
                  color: 'var(--amber)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
              >
                <Zap size={22} strokeWidth={2} aria-hidden="true" />+{xpReward}
              </span>
            </div>
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span className="stat-label">Akurasi</span>
              <span className="stat-value tabular" style={{ color: 'var(--accent)' }}>
                {accuracyPct}%
              </span>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            style={{ minWidth: 240, marginTop: 12 }}
            onClick={onClose}
          >
            <span>Kembali ke jalur belajar</span>
            <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  const currentFeedbackAudio =
    currentStep?.kind === 'cloze'
      ? currentStep.question.sentence.audio
      : currentStep?.kind === 'meaning'
        ? currentStep.question.sentence?.audio
        : undefined;

  return (
    <div className="lesson-shell" role="region" aria-label="Sesi latihan bunpou">
      <header className="lesson-header">
        <button
          type="button"
          className="btn btn-icon"
          aria-label="Keluar dari pelajaran"
          onClick={requestExitLesson}
        >
          <X size={18} strokeWidth={1.75} aria-hidden="true" />
        </button>

        <progress
          className="duo-progress"
          value={completedSteps}
          max={initialStepCount}
          aria-label="Progres pelajaran"
        />

        {onToggleFurigana && (
          <button
            type="button"
            className={`btn btn-sm${showFurigana ? ' is-active' : ''}`}
            aria-pressed={showFurigana}
            aria-label={showFurigana ? 'Sembunyikan furigana' : 'Tampilkan furigana'}
            onClick={onToggleFurigana}
          >
            <Type size={14} strokeWidth={1.75} aria-hidden="true" />
            <span className="fc-furi-label">Furigana</span>
          </button>
        )}

        <span
          className="mono tabular"
          style={{ fontSize: 13, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}
        >
          {Math.min(stepIdx + 1, steps.length)} / {steps.length || 1}
        </span>
      </header>

      <main className="lesson-body">
        {loading || !currentStep ? (
          <div className="empty-state">
            <p>Menyiapkan latihan interaktif...</p>
          </div>
        ) : (
          <div
            key={currentStep.uid}
            className="step-enter"
            style={{ display: 'flex', flexDirection: 'column', gap: 18 }}
          >
            {currentStep.kind === 'intro' && (
              <>
                <div className="detail-meta-row" style={{ color: 'var(--blue)' }}>
                  <span>Pola baru</span>
                  <span>·</span>
                  <span>
                    {currentStep.entry.lokasi && currentStep.entry.lokasi !== '日本語の森'
                      ? currentStep.entry.lokasi
                      : `JLPT ${currentStep.entry.level}`}
                  </span>
                </div>

                <h1 className="detail-title">
                  <span className="bunpou-mark">{currentStep.entry.grammar}</span>
                  {currentStep.entry.senseTag && (
                    <span className="sense-tag" style={{ marginInlineStart: 8, verticalAlign: 'middle' }}>
                      {currentStep.entry.senseTag}
                    </span>
                  )}
                </h1>

                {currentStep.scene && (
                  <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {currentStep.scene.picture && (
                      <div className="stage-frame-btn" style={{ cursor: 'default' }}>
                        <img
                          className="stage-frame-img"
                          src={mediaUrl(currentStep.scene.picture)}
                          alt={currentStep.scene.sourceAnime || 'Adegan anime'}
                        />
                      </div>
                    )}
                    <p className="jp-sentence">
                      <JapaneseSentence
                        tokens={currentStep.scene.tokens}
                        showFurigana={showFurigana}
                        showHighlight
                      />
                    </p>
                    <p className="stage-translation">
                      <RichText segments={currentStep.scene.translation} />
                    </p>
                    {currentStep.scene.audio && (
                      <div>
                        <button
                          type="button"
                          className="btn btn-blue btn-sm"
                          onClick={() => playAudio(currentStep.scene?.audio)}
                        >
                          <Volume2 size={16} strokeWidth={1.75} aria-hidden="true" />
                          <span>Dengarkan dialog</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <div className="card notes-grid">
                  <div>
                    <div className="note-block-label">Makna</div>
                    <p className="meaning-lead">
                      <RichText segments={currentStep.entry.meaning} />
                    </p>
                  </div>
                  {currentStep.entry.formulaLines.length > 0 && (
                    <div>
                      <div className="note-block-label">Pola sambung</div>
                      <div className="formula-lines">
                        {currentStep.entry.formulaLines.map((line, i) => (
                          <div key={i}>
                            <RichText segments={line} />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {currentStep.kind === 'cloze' && (() => {
              const { question } = currentStep;
              return (
                <>
                  <div>
                    <h1 className="exercise-prompt">{question.prompt}</h1>
                    <p className="page-subtitle">
                      Ketuk kosakata pada kalimat jika ingin melihat arti dan furigana
                    </p>
                  </div>

                  <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    {question.sentence.picture && (
                      <div className="stage-frame-btn" style={{ cursor: 'default' }}>
                        <img
                          className="stage-frame-img"
                          src={mediaUrl(question.sentence.picture)}
                          alt="Konteks anime"
                        />
                      </div>
                    )}
                    <p className="jp-sentence">
                      <VerifiedClozeSentence
                        segments={question.sentence.segments}
                        showFurigana={showFurigana}
                        previewText={selectedChoice ?? undefined}
                        revealed={checkedState !== 'idle'}
                        isCorrectAnswer={checkedState === 'correct'}
                      />
                    </p>
                    <p className="stage-translation">
                      <RichText
                        segments={
                          checkedState === 'idle'
                            ? stripSpoilerGloss(question.sentence.translation)
                            : question.sentence.translation
                        }
                      />
                    </p>
                  </div>

                  <div className="option-grid" role="radiogroup" aria-label="Pilihan jawaban">
                    {currentStep.options.map((opt, idx) => {
                      const isSelected = selectedChoice === opt;
                      const isCorrect = opt === question.answer;
                      let cls = 'duo-option jp';
                      if (checkedState === 'idle' && isSelected) cls += ' is-selected';
                      else if (checkedState !== 'idle' && isCorrect) cls += ' is-correct';
                      else if (checkedState === 'wrong' && isSelected) cls += ' is-wrong';

                      return (
                        <button
                          key={opt}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          disabled={checkedState !== 'idle'}
                          className={cls}
                          onClick={() => setSelectedChoice(opt)}
                        >
                          <span>{opt}</span>
                          <span className="keycap" aria-hidden="true">
                            {idx + 1}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              );
            })()}

            {currentStep.kind === 'meaning' && (() => {
              const { question } = currentStep;
              return (
                <>
                  <h1 className="exercise-prompt">{question.prompt}</h1>

                  <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                        flexWrap: 'wrap',
                      }}
                    >
                      <span className="detail-title" style={{ fontSize: 24 }}>
                        <span className="bunpou-mark">{question.grammarLabel}</span>
                      </span>
                      {question.sentence?.audio && (
                        <button
                          type="button"
                          className="btn btn-blue btn-sm"
                          onClick={() => playAudio(question.sentence?.audio)}
                        >
                          <Volume2 size={16} strokeWidth={1.75} aria-hidden="true" />
                          <span>Putar suara</span>
                        </button>
                      )}
                    </div>
                    {question.sentence && (
                      <p className="jp-sentence" style={{ fontSize: 18 }}>
                        <JapaneseSentence
                          tokens={question.sentence.tokens}
                          showFurigana={showFurigana}
                          showHighlight
                        />
                      </p>
                    )}
                  </div>

                  <div className="option-grid" role="radiogroup" aria-label="Pilihan makna">
                    {currentStep.options.map((opt, idx) => {
                      const isSelected = selectedChoice === opt;
                      const isCorrect = opt === question.answer;
                      let cls = 'duo-option';
                      if (checkedState === 'idle' && isSelected) cls += ' is-selected';
                      else if (checkedState !== 'idle' && isCorrect) cls += ' is-correct';
                      else if (checkedState === 'wrong' && isSelected) cls += ' is-wrong';

                      return (
                        <button
                          key={opt}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          disabled={checkedState !== 'idle'}
                          className={cls}
                          onClick={() => setSelectedChoice(opt)}
                        >
                          <span>{opt}</span>
                          <span className="keycap" aria-hidden="true">
                            {idx + 1}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              );
            })()}

            {currentStep.kind === 'match' && (
              <>
                <div>
                  <h1 className="exercise-prompt">Cocokkan pasangan yang tepat</h1>
                  <p className="page-subtitle">
                    Ketuk satu pola Jepang di kiri lalu maknanya di kanan
                  </p>
                </div>

                <div className="match-grid">
                  <div className="match-col">
                    {currentStep.leftOrder.map((item) => {
                      const done = matchedIds.includes(item.id);
                      const picked = pickLeft === item.id;
                      const shaking = shakePair?.left === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={done}
                          className={`duo-option jp${
                            done
                              ? ' is-matched'
                              : shaking
                                ? ' is-wrong is-shaking'
                                : picked
                                  ? ' is-selected'
                                  : ''
                          }`}
                          onClick={() => setPickLeft(picked ? null : item.id)}
                        >
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="match-col">
                    {currentStep.rightOrder.map((item) => {
                      const done = matchedIds.includes(item.id);
                      const picked = pickRight === item.id;
                      const shaking = shakePair?.right === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={done}
                          className={`duo-option${
                            done
                              ? ' is-matched'
                              : shaking
                                ? ' is-wrong is-shaking'
                                : picked
                                  ? ' is-selected'
                                  : ''
                          }`}
                          style={{ fontSize: 13, lineHeight: '18px' }}
                          onClick={() => setPickRight(picked ? null : item.id)}
                        >
                          <span>{item.meaningShort}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </main>

      {/* Sticky Bottom Action & Feedback Drawer */}
      {currentStep && (
        <footer
          className={`lesson-footer${
            checkedState === 'correct'
              ? ' is-correct'
              : checkedState === 'wrong'
                ? ' is-wrong'
                : ''
          }`}
        >
          <div className="lesson-footer-inner">
            {checkedState === 'idle' ? (
              <>
                <span className="section-caption" style={{ marginTop: 0 }}>
                  {currentStep.kind === 'intro'
                    ? 'Pahami contoh kalimat lalu lanjutkan'
                    : currentStep.kind === 'match'
                      ? `${matchedIds.length} / ${currentStep.pairs.length} pasangan cocok`
                      : 'Pilih satu jawaban lalu tekan Periksa'}
                </span>

                {currentStep.kind === 'intro' ? (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleCheck}
                  >
                    <span>Paham, lanjut</span>
                    <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
                  </button>
                ) : currentStep.kind === 'match' ? (
                  <button type="button" className="btn btn-primary" disabled>
                    <span>Cocokkan semua</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={!selectedChoice}
                    onClick={handleCheck}
                  >
                    <span>Periksa</span>
                  </button>
                )}
              </>
            ) : (
              <>
                <div className="feedback-copy" role="status" aria-live="polite">
                  <span
                    className={`feedback-badge ${
                      checkedState === 'correct' ? 'is-correct' : 'is-wrong'
                    }`}
                    aria-hidden="true"
                  >
                    {checkedState === 'correct' ? (
                      <Check size={20} strokeWidth={2.25} />
                    ) : (
                      <X size={20} strokeWidth={2.25} />
                    )}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 16,
                        fontWeight: 600,
                        color:
                          checkedState === 'correct'
                            ? 'var(--accent)'
                            : 'var(--danger)',
                      }}
                    >
                      {checkedState === 'correct' ? 'Tepat' : 'Belum tepat'}
                    </div>
                    {(currentStep.kind === 'cloze' || currentStep.kind === 'meaning') && (
                      <div style={{ fontSize: 13, color: 'var(--text-primary)', marginTop: 2 }}>
                        {currentStep.question.explanation}
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {currentFeedbackAudio && (
                    <button
                      type="button"
                      className="btn btn-icon"
                      aria-label="Putar ulang audio kalimat"
                      onClick={() => playAudio(currentFeedbackAudio)}
                    >
                      <Volume2 size={18} strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    className={`btn ${
                      checkedState === 'correct' ? 'btn-primary' : 'btn-danger'
                    }`}
                    onClick={handleContinue}
                  >
                    <span>Lanjutkan</span>
                    <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
                  </button>
                </div>
              </>
            )}
          </div>
        </footer>
      )}

      <ConfirmDialog
        open={exitConfirmOpen}
        title="Keluar dari pelajaran?"
        description="Progres soal pada sesi latihan ini belum tersimpan. Kamu bisa lanjutkan atau keluar sekarang."
        confirmLabel="Keluar"
        cancelLabel="Lanjut belajar"
        tone="danger"
        onCancel={() => setExitConfirmOpen(false)}
        onConfirm={() => {
          setExitConfirmOpen(false);
          onClose();
        }}
      />
    </div>
  );
}
