import { useMemo } from 'react';
import type { ClozePlan } from '../lib/cloze';
import { segmentTokensWithVocab } from '../lib/vocab';
import type { SentenceToken } from '../types/bunpou';
import { useVocab } from './VocabPopoverProvider';

interface JapaneseSentenceProps {
  tokens: SentenceToken[];
  showFurigana: boolean;
  showHighlight?: boolean;
  clozeMode?: boolean;
  revealedClozeText?: string;
  interactiveVocab?: boolean;
  className?: string;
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

function renderTokenGroup(
  tokens: SentenceToken[],
  showFurigana: boolean,
  showHighlight: boolean,
  keyPrefix: string,
) {
  return tokens.map((tok, idx) => {
    const content = renderRuby(tok.text, tok.reading, showFurigana);
    if (showHighlight && tok.highlight) {
      return (
        <span key={`${keyPrefix}-${idx}`} className="bunpou-mark">
          {content}
        </span>
      );
    }
    return <span key={`${keyPrefix}-${idx}`}>{content}</span>;
  });
}

export function JapaneseSentence({
  tokens,
  showFurigana,
  showHighlight = true,
  clozeMode = false,
  revealedClozeText,
  interactiveVocab = true,
  className,
}: JapaneseSentenceProps) {
  const { dict, openVocab } = useVocab();

  const runs = useMemo(() => {
    if (clozeMode || !interactiveVocab) return null;
    return segmentTokensWithVocab(tokens, dict);
  }, [tokens, dict, clozeMode, interactiveVocab]);

  if (clozeMode) {
    const renderedNodes: React.ReactNode[] = [];
    let inBlank = false;

    tokens.forEach((tok, idx) => {
      if (tok.highlight) {
        if (!inBlank) {
          inBlank = true;
          renderedNodes.push(
            <span key={`blank-${idx}`} className="cloze-blank">
              {revealedClozeText ?? '＿＿＿'}
            </span>,
          );
        }
        return;
      }

      inBlank = false;
      const content = renderRuby(tok.text, tok.reading, showFurigana);
      renderedNodes.push(<span key={idx}>{content}</span>);
    });

    return (
      <span className={className} lang="ja">
        {renderedNodes}
      </span>
    );
  }

  if (!runs) {
    return (
      <span className={className} lang="ja">
        {renderTokenGroup(tokens, showFurigana, showHighlight, 't')}
      </span>
    );
  }

  return (
    <span className={className} lang="ja">
      {runs.map((run, rIdx) => {
        const inner = renderTokenGroup(
          run.tokens,
          showFurigana,
          showHighlight,
          `r${rIdx}`,
        );
        if (!run.vocab) {
          return <span key={`plain-${rIdx}`}>{inner}</span>;
        }
        const vocabHit = run.vocab;
        return (
          <span
            key={`v-${rIdx}`}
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
      })}
    </span>
  );
}

interface ClozeSentenceProps {
  plan: ClozePlan;
  showFurigana: boolean;
  previewTexts?: string[];
  revealed: boolean;
  isCorrectAnswer?: boolean;
  className?: string;
}

export function ClozeSentence({
  plan,
  showFurigana,
  previewTexts,
  revealed,
  isCorrectAnswer,
  className,
}: ClozeSentenceProps) {
  const { dict, openVocab } = useVocab();

  const renderVocabChunk = (chunk: SentenceToken[], keyPrefix: string) => {
    const runs = segmentTokensWithVocab(chunk, dict);
    return runs.map((run, rIdx) => {
      const inner = run.tokens.map((tok, tIdx) => {
        const content = renderRuby(tok.text, tok.reading, showFurigana);
        return tok.highlight ? (
          <span key={`${keyPrefix}-${rIdx}-${tIdx}`} className="bunpou-mark">
            {content}
          </span>
        ) : (
          <span key={`${keyPrefix}-${rIdx}-${tIdx}`}>{content}</span>
        );
      });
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

  if (plan.mode === 'identify') {
    const tokens: SentenceToken[] = plan.segments.map((seg) => ({
      text: seg.text,
      reading: seg.reading,
      highlight: Boolean(seg.inPhrase),
    }));
    return (
      <span className={className} lang="ja">
        {renderVocabChunk(tokens, 'id')}
      </span>
    );
  }

  const nodes: React.ReactNode[] = [];
  let plainChunk: SentenceToken[] = [];
  let chunkSeq = 0;

  const flushPlain = () => {
    if (plainChunk.length === 0) return;
    nodes.push(
      <span key={`chk-${chunkSeq++}`}>
        {renderVocabChunk(plainChunk, `c${chunkSeq}`)}
      </span>,
    );
    plainChunk = [];
  };

  let i = 0;
  while (i < plan.segments.length) {
    const seg = plan.segments[i];

    if (seg.blankIndex !== undefined) {
      flushPlain();
      const bIdx = seg.blankIndex;
      const group: typeof plan.segments = [];
      while (
        i < plan.segments.length &&
        plan.segments[i].blankIndex === bIdx
      ) {
        group.push(plan.segments[i]);
        i++;
      }

      if (revealed) {
        const cls = isCorrectAnswer
          ? 'cloze-blank is-correct'
          : 'cloze-blank is-revealed';
        nodes.push(
          <span key={`b-${bIdx}-${i}`} className={cls}>
            {group.map((g, gIdx) => (
              <span key={gIdx}>{renderRuby(g.text, g.reading, showFurigana)}</span>
            ))}
          </span>,
        );
      } else {
        const preview = previewTexts?.[bIdx];
        nodes.push(
          <span
            key={`b-${bIdx}-${i}`}
            className={`cloze-blank${preview ? ' is-preview' : ''}`}
          >
            {preview ?? '＿＿＿'}
          </span>,
        );
      }
      continue;
    }

    if (seg.inPhrase) {
      flushPlain();
      nodes.push(
        <span
          key={`stem-${i}`}
          className={revealed ? 'bunpou-mark' : 'cloze-stem'}
        >
          {renderRuby(seg.text, seg.reading, showFurigana)}
        </span>,
      );
      i++;
      continue;
    }

    plainChunk.push({
      text: seg.text,
      reading: seg.reading,
    });
    i++;
  }

  flushPlain();

  return (
    <span className={className} lang="ja">
      {nodes}
    </span>
  );
}
