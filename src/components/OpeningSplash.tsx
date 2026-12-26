import { useEffect, useState } from 'react';
import { KuroLogo, type KuroMood } from './KuroLogo';

interface OpeningSplashProps {
  ready: boolean;
  onDone: () => void;
}

export function OpeningSplash({ ready, onDone }: OpeningSplashProps) {
  const [mood, setMood] = useState<KuroMood>('idle');
  const [exiting, setExiting] = useState(false);

  // Brief natural blink right after mount
  useEffect(() => {
    const t1 = window.setTimeout(() => setMood('blink'), 180);
    const t2 = window.setTimeout(() => setMood('idle'), 360);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  // Fast automatic transition as soon as data is ready
  useEffect(() => {
    if (!ready || exiting) return;
    const autoTimer = window.setTimeout(() => {
      setExiting(true);
    }, 520);
    return () => window.clearTimeout(autoTimer);
  }, [ready, exiting]);

  useEffect(() => {
    if (!exiting) return;
    const finishTimer = window.setTimeout(onDone, 220);
    return () => window.clearTimeout(finishTimer);
  }, [exiting, onDone]);

  return (
    <div
      className={`opening-splash${exiting ? ' is-exiting' : ''}`}
      role="status"
      aria-label="Memuat EasyBunpou"
      onClick={() => setExiting(true)}
    >
      <div className="opening-card">
        <KuroLogo size={88} mood={mood} />
        <div className="opening-brand">EasyBunpou</div>
      </div>
    </div>
  );
}
