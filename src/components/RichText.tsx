import type { RichSegment } from '../types/bunpou';

interface RichTextProps {
  segments: RichSegment[];
  className?: string;
}

export function RichText({ segments, className }: RichTextProps) {
  return (
    <span className={className}>
      {segments.map((seg, idx) => {
        if (seg.strike) {
          return (
            <s key={idx} className="rich-strike">
              {seg.text}
            </s>
          );
        }
        if (seg.bold) {
          return (
            <strong key={idx} className="rich-strong">
              {seg.text}
            </strong>
          );
        }
        if (seg.italic) {
          return (
            <span key={idx} className="rich-gloss">
              {seg.text}
            </span>
          );
        }
        return <span key={idx}>{seg.text}</span>;
      })}
    </span>
  );
}
