import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Pause,
  Play,
  Volume2,
  X,
} from 'lucide-react';
import { mediaUrl } from '../lib/data';
import { attachClosedByFallback } from '../lib/dialog';
import type { ImmersionScene } from '../types/bunpou';
import { JapaneseSentence } from './JapaneseSentence';
import { RichText } from './RichText';

interface ImmersionStageProps {
  scenes: ImmersionScene[];
  showFurigana: boolean;
  autoPlayAudio: boolean;
  entryId: string;
  onAudioPlayStart?: () => void;
  externalStopSignal?: number;
}

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function ImmersionStage({
  scenes,
  showFurigana,
  autoPlayAudio,
  entryId,
  onAudioPlayStart,
  externalStopSignal = 0,
}: ImmersionStageProps) {
  const [index, setIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [rate, setRate] = useState<1 | 0.8>(1);

  const audioRef = useRef<HTMLAudioElement>(null);
  const lightboxRef = useRef<HTMLDialogElement>(null);

  const safeIndex = index < scenes.length ? index : 0;
  const scene = scenes[safeIndex];

  useEffect(() => {
    setIndex(0);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  }, [entryId, scenes.length]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || externalStopSignal === 0) return;
    audio.pause();
    setIsPlaying(false);
  }, [externalStopSignal]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !scene?.audio) return;
    audio.playbackRate = rate;
    setCurrentTime(0);
    setIsPlaying(false);
    if (autoPlayAudio) {
      onAudioPlayStart?.();
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  }, [safeIndex, scene?.audio, entryId]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  }, [rate]);

  useEffect(() => {
    const dialog = lightboxRef.current;
    if (!dialog) return;
    return attachClosedByFallback(dialog);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key.toLowerCase() === 'a') {
        e.preventDefault();
        togglePlay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!scene) return null;

  function togglePlay() {
    const audio = audioRef.current;
    if (!audio || !scene.audio) return;
    if (audio.paused) {
      onAudioPlayStart?.();
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }

  function handleSeek(e: React.MouseEvent<HTMLDivElement>) {
    const audio = audioRef.current;
    if (!audio || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    audio.currentTime = pct * duration;
    setCurrentTime(audio.currentTime);
  }

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <section className="stage-card" aria-label="Adegan anime">
      <div className="stage-header">
        <span className="stage-heading">Adegan anime</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="stage-counter tabular">
            {safeIndex + 1} / {scenes.length}
          </span>
          {scenes.length > 1 && (
            <>
              <button
                type="button"
                className="btn btn-icon"
                aria-label="Adegan sebelumnya"
                onClick={() =>
                  setIndex((i) => (i - 1 + scenes.length) % scenes.length)
                }
              >
                <ChevronLeft size={16} strokeWidth={1.5} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="btn btn-icon"
                aria-label="Adegan berikutnya"
                onClick={() => setIndex((i) => (i + 1) % scenes.length)}
              >
                <ChevronRight size={16} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      </div>

      <div className="stage-media-grid">
        {scene.picture && (
          <button
            type="button"
            className="stage-frame-btn"
            aria-label="Perbesar gambar adegan anime"
            onClick={() => lightboxRef.current?.showModal()}
          >
            <img
              className="stage-frame-img"
              src={mediaUrl(scene.picture)}
              alt={`Adegan ${scene.sourceAnime || 'anime'} untuk ${scene.plainText}`}
              loading="eager"
            />
            <span className="stage-expand-hint" aria-hidden="true">
              <Maximize2 size={14} strokeWidth={1.5} />
            </span>
          </button>
        )}

        <div className="stage-dialogue-col">
          <p className="jp-sentence">
            <JapaneseSentence
              tokens={scene.tokens}
              showFurigana={showFurigana}
              showHighlight
            />
          </p>

          <p className="stage-translation">
            <RichText segments={scene.translation} />
          </p>

          {scene.audio && (
            <div className="audio-bar">
              <button
                type="button"
                className="btn btn-icon"
                aria-label={isPlaying ? 'Jeda audio' : 'Putar audio'}
                onClick={togglePlay}
              >
                {isPlaying ? (
                  <Pause size={16} strokeWidth={1.5} aria-hidden="true" />
                ) : (
                  <Play size={16} strokeWidth={1.5} aria-hidden="true" />
                )}
              </button>
              <div
                className="audio-progress"
                role="presentation"
                onClick={handleSeek}
              >
                <div
                  className="audio-progress-fill"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <span className="audio-time">
                {formatClock(currentTime)}
              </span>
              <button
                type="button"
                className="btn btn-sm"
                aria-label={`Kecepatan audio ${rate}x`}
                onClick={() => setRate((r) => (r === 1 ? 0.8 : 1))}
              >
                {rate === 1 ? '1x' : '0.8x'}
              </button>
              <span className="keycap" aria-hidden="true">
                A
              </span>
              <audio
                ref={audioRef}
                src={mediaUrl(scene.audio)}
                preload="metadata"
                onLoadedMetadata={(e) =>
                  setDuration(e.currentTarget.duration || 0)
                }
                onTimeUpdate={(e) =>
                  setCurrentTime(e.currentTarget.currentTime || 0)
                }
                onEnded={() => {
                  setIsPlaying(false);
                  setCurrentTime(0);
                }}
              />
            </div>
          )}

          {scene.sourceAnime && (
            <div className="stage-source-line">
              <Volume2
                size={12}
                strokeWidth={1.5}
                style={{ display: 'inline', verticalAlign: '-2px', marginInlineEnd: 6 }}
                aria-hidden="true"
              />
              {scene.sourceAnime}
            </div>
          )}
        </div>
      </div>

      {scenes.length > 1 && (
        <div className="stage-thumbs" role="list" aria-label="Pilih adegan">
          {scenes.map((sc, idx) => (
            <button
              key={sc.id}
              type="button"
              className="thumb-btn"
              aria-label={`Adegan ${idx + 1}: ${sc.sourceAnime || sc.plainText}`}
              aria-current={idx === safeIndex ? 'true' : undefined}
              onClick={() => setIndex(idx)}
            >
              {sc.picture ? (
                <img src={mediaUrl(sc.picture)} alt="" loading="lazy" />
              ) : (
                <span className="mono">{idx + 1}</span>
              )}
            </button>
          ))}
        </div>
      )}

      <dialog
        ref={lightboxRef}
        className="lightbox-dialog"
        {...({ closedby: 'any' } as Record<string, string>)}
        aria-labelledby="lightbox-caption"
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            marginBottom: 12,
          }}
        >
          <span id="lightbox-caption" className="stage-source-line">
            {scene.sourceAnime || 'Adegan anime'}
          </span>
          <form method="dialog">
            <button
              type="submit"
              className="btn btn-icon"
              aria-label="Tutup pratinjau gambar"
              autoFocus
            >
              <X size={16} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </form>
        </div>
        {scene.picture && (
          <img
            src={mediaUrl(scene.picture)}
            alt={scene.plainText}
            style={{
              width: '100%',
              height: 'auto',
              borderRadius: 'var(--radius-card)',
              display: 'block',
            }}
          />
        )}
        <p className="jp-sentence" style={{ marginTop: 16 }}>
          <JapaneseSentence
            tokens={scene.tokens}
            showFurigana={showFurigana}
            showHighlight
          />
        </p>
        <p className="stage-translation" style={{ marginTop: 4 }}>
          <RichText segments={scene.translation} />
        </p>
      </dialog>
    </section>
  );
}
