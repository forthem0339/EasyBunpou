import { useMemo } from 'react';
import { buildRubyTokens } from '../lib/verbConjugator';

interface VerbRubyTextProps {
  kanji: string;
  reading: string;
  showFurigana: boolean;
  className?: string;
}

export function VerbRubyText({
  kanji,
  reading,
  showFurigana,
  className,
}: VerbRubyTextProps) {
  const tokens = useMemo(
    () => (showFurigana ? buildRubyTokens(kanji, reading) : null),
    [kanji, reading, showFurigana],
  );

  if (!showFurigana || !tokens) {
    return (
      <span className={className} lang="ja">
        {kanji}
      </span>
    );
  }

  return (
    <span className={className} lang="ja">
      {tokens.map((tok, idx) =>
        tok.reading ? (
          <ruby key={idx}>
            {tok.text}
            <rt>{tok.reading}</rt>
          </ruby>
        ) : (
          <span key={idx}>{tok.text}</span>
        ),
      )}
    </span>
  );
}
