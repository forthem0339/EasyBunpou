import { useEffect, useMemo, useRef } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { attachClosedByFallback } from '../lib/dialog';
import {
  explainBaseVerb,
  explainConjugationSteps,
  MORPH_CLASS_LABELS,
} from '../lib/verbExplain';
import type { GrammarIndexItem, LevelId } from '../types/bunpou';
import type { ConjugatedForm, RuleId, VerbEntry } from '../types/verbs';
import { VerbRubyText } from './VerbRubyText';

export type VerbExplainTarget =
  | {
      kind: 'form';
      verb: VerbEntry;
      form: ConjugatedForm;
      focusRuleId?: RuleId;
    }
  | {
      kind: 'verb';
      verb: VerbEntry;
    };

interface VerbFormExplainDialogProps {
  target: VerbExplainTarget | null;
  indexItemMap: Map<string, GrammarIndexItem>;
  showFurigana: boolean;
  onSpeak: (text: string) => void;
  onOpenBunpou: (id: string, level: LevelId) => void;
  onClose: () => void;
}

export function VerbFormExplainDialog({
  target,
  indexItemMap,
  showFurigana,
  onSpeak,
  onOpenBunpou,
  onClose,
}: VerbFormExplainDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    return attachClosedByFallback(dlg);
  }, []);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (target && !dlg.open) {
      dlg.showModal();
    } else if (!target && dlg.open) {
      dlg.close();
    }
  }, [target]);

  const formSteps = useMemo(() => {
    if (!target || target.kind !== 'form') return [];
    return explainConjugationSteps(target.verb, target.form);
  }, [target]);

  const baseInfo = useMemo(() => {
    if (!target || target.kind !== 'verb') return null;
    return explainBaseVerb(target.verb);
  }, [target]);

  function handleDialogClose() {
    if (dialogRef.current) dialogRef.current.returnValue = '';
    if (target) onClose();
  }

  function handleJumpToBunpou(item: GrammarIndexItem) {
    onClose();
    onOpenBunpou(item.id, item.level);
  }

  const resolveBunpouItems = (ids: string[]): GrammarIndexItem[] => {
    const list: GrammarIndexItem[] = [];
    for (const id of ids) {
      const item = indexItemMap.get(id);
      if (item) list.push(item);
    }
    return list;
  };

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog verb-explain-dialog"
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby="verb-explain-dialog-title"
      onClose={handleDialogClose}
    >
      <div className="modal-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <span className="note-dialog-icon" aria-hidden="true">
            <Sparkles size={17} strokeWidth={2} />
          </span>
          <div style={{ minWidth: 0 }}>
            <h2 id="verb-explain-dialog-title" className="modal-title">
              {target?.kind === 'form'
                ? 'Cara Perubahan Bentuk & Bunpou'
                : 'Cara Kerja Kata Dasar'}
            </h2>
            <p className="verb-dialog-sub">
              {target?.kind === 'form'
                ? `Dari ${target.verb.kanji} (${target.verb.reading}) · ${target.form.layers} lapis`
                : target
                  ? `${target.verb.kanji} (${target.verb.reading}) · ${target.verb.meaning}`
                  : ''}
            </p>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-icon"
          aria-label="Tutup penjelasan perubahan kata kerja"
          onClick={onClose}
        >
          <X size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      {target?.kind === 'form' && (
        <div className="modal-body verb-explain-body">
          <div className="verb-explain-hero">
            <div className="verb-explain-hero-top">
              <div>
                <div className="verb-explain-kanji jp">
                  <VerbRubyText
                    kanji={target.form.kanji}
                    reading={target.form.reading}
                    showFurigana={showFurigana}
                  />
                </div>
                <div className="verb-explain-reading jp">{target.form.reading}</div>
                <div className="verb-explain-meaning">{target.form.meaning}</div>
              </div>

              <button
                type="button"
                className="btn btn-icon"
                aria-label={`Putar suara ${target.form.kanji}`}
                onClick={() => onSpeak(target.form.reading)}
              >
                <Volume2 size={17} strokeWidth={1.9} />
              </button>
            </div>

            <div className="verb-breakdown-row">
              {target.form.breakdown.map((part, idx) => (
                <span
                  key={idx}
                  className={`verb-morph-chip${part.role === 'stem' ? ' is-stem' : ''}`}
                >
                  <span className="jp">{part.kanji}</span>
                  <span className="verb-morph-label">{part.label}</span>
                </span>
              ))}
            </div>
          </div>

          <div className="verb-step-list">
            {formSteps.map((step) => {
              const highlighted = target.focusRuleId === step.ruleId;
              const bunpouItems = resolveBunpouItems(step.bunpouIds);

              return (
                <article
                  key={`${step.stepNumber}-${step.ruleId}`}
                  className={`verb-step-card${highlighted ? ' is-highlighted' : ''}`}
                >
                  <div className="verb-step-head">
                    <span className="verb-step-badge">Langkah {step.stepNumber}</span>
                    <span className="verb-step-rule-name">{step.ruleLabel}</span>
                  </div>

                  <div className="verb-step-transition">
                    <span className="verb-step-word">
                      <span className="jp">{step.fromKanji}</span>
                      <span className="verb-step-class">
                        {MORPH_CLASS_LABELS[step.fromClass]}
                      </span>
                    </span>
                    <ArrowRight size={14} className="verb-step-arrow" aria-hidden="true" />
                    <span className="verb-step-word is-result">
                      <span className="jp">{step.toKanji}</span>
                      <span className="verb-step-class">
                        {MORPH_CLASS_LABELS[step.toClass]}
                      </span>
                    </span>
                  </div>

                  <p className="verb-step-formula">{step.formula}</p>

                  <div className="verb-step-meaning">
                    Arti sementara: <strong>{step.meaningAfterStep}</strong>
                  </div>

                  {bunpouItems.length > 0 && (
                    <div className="verb-bunpou-links">
                      {bunpouItems.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className="verb-bunpou-link-btn"
                          onClick={() => handleJumpToBunpou(item)}
                        >
                          <BookOpen size={13} strokeWidth={2} aria-hidden="true" />
                          <span>
                            {item.level} · {item.grammar}
                          </span>
                          <ArrowUpRight size={13} strokeWidth={2.2} aria-hidden="true" />
                        </button>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}

      {target?.kind === 'verb' && baseInfo && (
        <div className="modal-body verb-explain-body">
          <div className="verb-explain-hero">
            <div className="verb-explain-hero-top">
              <div>
                <div className="verb-explain-kanji jp">
                  <VerbRubyText
                    kanji={baseInfo.verb.kanji}
                    reading={baseInfo.verb.reading}
                    showFurigana={showFurigana}
                  />
                </div>
                <div className="verb-explain-reading jp">
                  {baseInfo.verb.reading} · {baseInfo.groupLabel}
                </div>
                <div className="verb-explain-meaning">{baseInfo.verb.meaning}</div>
              </div>

              <button
                type="button"
                className="btn btn-icon"
                aria-label={`Putar suara ${baseInfo.verb.kanji}`}
                onClick={() => onSpeak(baseInfo.verb.reading)}
              >
                <Volume2 size={17} strokeWidth={1.9} />
              </button>
            </div>
          </div>

          <div className="verb-step-card">
            <div className="verb-step-head">
              <span className="verb-step-badge">Aturan Kelompok</span>
              <span className="verb-step-rule-name">{baseInfo.groupLabel}</span>
            </div>
            <p className="verb-step-formula">{baseInfo.summary}</p>
            {baseInfo.exceptionNote && (
              <div className="verb-explain-note">{baseInfo.exceptionNote}</div>
            )}

            <div className="verb-bunpou-links">
              {resolveBunpouItems(baseInfo.bunpouIds).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="verb-bunpou-link-btn"
                  onClick={() => handleJumpToBunpou(item)}
                >
                  <BookOpen size={13} strokeWidth={2} aria-hidden="true" />
                  <span>
                    Buka materi {item.level} · {item.grammar}
                  </span>
                  <ArrowUpRight size={13} strokeWidth={2.2} aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>

          <div className="verb-stem-section">
            <div className="verb-stem-section-title">Pola Dasar dari Kata Ini</div>
            <div className="verb-stem-grid">
              {baseInfo.stems.map(({ ruleId, label, form }) => (
                <div key={ruleId} className="verb-stem-item">
                  <div className="verb-stem-item-top">
                    <span className="verb-stem-label">{label}</span>
                    <button
                      type="button"
                      className="btn btn-icon verb-audio-mini"
                      aria-label={`Putar suara ${form.kanji}`}
                      onClick={() => onSpeak(form.reading)}
                    >
                      <Volume2 size={14} strokeWidth={1.9} />
                    </button>
                  </div>
                  <div className="verb-stem-kanji jp">
                    <VerbRubyText
                      kanji={form.kanji}
                      reading={form.reading}
                      showFurigana={showFurigana}
                    />
                  </div>
                  <div className="verb-stem-meaning">{form.meaning}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
