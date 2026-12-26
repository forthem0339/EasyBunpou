export type KuroMood = 'idle' | 'blink' | 'happy' | 'curious';

interface KuroLogoProps {
  size?: number;
  mood?: KuroMood;
  className?: string;
}

/**
 * Maskot resmi EasyBunpou: kucing hitam bermata emas-kuning (Kuro).
 */
export function KuroLogo({
  size = 36,
  mood = 'idle',
  className = '',
}: KuroLogoProps) {
  const isHappy = mood === 'happy';
  const isCurious = mood === 'curious';
  const isBlink = mood === 'blink';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`kuro-logo kuro-mood-${mood}${className ? ` ${className}` : ''}`}
      aria-hidden="true"
    >
      {/* Badge base */}
      <rect x="2" y="2" width="60" height="60" rx="16" fill="#FFFFFF" />
      <rect
        x="3.5"
        y="3.5"
        width="57"
        height="57"
        rx="14.5"
        stroke="#D8DEE4"
        strokeOpacity="0.95"
        strokeWidth="1.5"
      />

      <g
        transform={isCurious ? 'rotate(-5 32 34)' : undefined}
        style={{ transformOrigin: '32px 34px' }}
      >
        {/* Outer pointed black ears */}
        <path
          d="M15 28L12 10L26 19Z"
          fill="#0B0F13"
          stroke="#2A3A44"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path
          d="M49 28L52 10L38 19Z"
          fill="#0B0F13"
          stroke="#2A3A44"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />

        {/* Inner ear warm slate triangles */}
        <path d="M16 24L14.5 14L23 19.5Z" fill="#324652" />
        <path d="M48 24L49.5 14L41 19.5Z" fill="#324652" />

        {/* Sleek black cat head */}
        <ellipse
          cx="32"
          cy="36"
          rx="20"
          ry="17"
          fill="#0B0F13"
          stroke="#2A3A44"
          strokeWidth="1.2"
        />

        {/* Subtle golden collar bell hint at bottom */}
        <path
          d="M20 49.5C23.5 51.4 27.6 52.3 32 52.3C36.4 52.3 40.5 51.4 44 49.5"
          stroke="#C99D08"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle cx="32" cy="53" r="2.8" fill="#FFD43B" />

        {/* Eyes */}
        {isHappy ? (
          <>
            <path
              d="M18.5 34.5C20.2 31.2 24.3 31.2 26 34.5"
              stroke="#FFD43B"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="M38 34.5C39.7 31.2 43.8 31.2 45.5 34.5"
              stroke="#FFD43B"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </>
        ) : (
          <g className={isBlink ? 'kuro-eyes-blink' : 'kuro-eyes-group'}>
            {/* Left golden yellow eye */}
            <path
              d="M16.5 33.8C18.5 29.3 24.8 29.4 27 33.8C25.2 38.2 18.8 38.3 16.5 33.8Z"
              fill="#FFD43B"
            />
            <ellipse cx="22.1" cy="33.8" rx="1.7" ry="3.3" fill="#0B0F13" />
            <circle cx="20.6" cy="32.2" r="1.05" fill="#FFFFFF" />

            {/* Right golden yellow eye */}
            <path
              d="M47.5 33.8C45.5 29.3 39.2 29.4 37 33.8C38.8 38.2 45.2 38.3 47.5 33.8Z"
              fill="#FFD43B"
            />
            <ellipse cx="41.9" cy="33.8" rx="1.7" ry="3.3" fill="#0B0F13" />
            <circle cx="40.4" cy="32.2" r="1.05" fill="#FFFFFF" />
          </g>
        )}

        {/* Small nose and calm cat mouth */}
        <path d="M30.3 39.2H33.7L32 41.2Z" fill="#E6A800" />
        <path
          d="M28.2 42.6C29.4 43.9 31.2 43.7 32 42.1C32.8 43.7 34.6 43.9 35.8 42.6"
          stroke="#5C717D"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Minimal crisp whiskers */}
        <path
          d="M11 35.5L16.5 36.2M11.5 39.5L16.8 39"
          stroke="#465864"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <path
          d="M53 35.5L47.5 36.2M52.5 39.5L47.2 39"
          stroke="#465864"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}
