import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Layers,
  Network,
  StickyNote,
  Type,
  Volume2,
} from 'lucide-react';
import { mediaUrl } from '../lib/data';
import type {
  BunpouMark,
  GrammarEntry,
  LevelId,
  MoriSense,
} from '../types/bunpou';
import { ImmersionStage } from './ImmersionStage';
import { JapaneseSentence } from './JapaneseSentence';
import { MarkControl } from './MarkControl';
import { RichText } from './RichText';

interface GrammarDetailProps {
  entry: GrammarEntry;
  mark: BunpouMark;
  hasNote: boolean;
  hasMindMap?: boolean;
  showFurigana: boolean;
  autoPlayAudio: boolean;
  onSelectMark: (id: string, nextMark: BunpouMark) => void;
  onToggleFurigana: () => void;
  onOpenNote: (entry: GrammarEntry) => void;
  onPracticeEntry: (entry: GrammarEntry) => void;
  onOpenMindMap?: (id: string) => void;
  onNavigateRef: (id: string, level: LevelId) => void;
  onMobileBack?: () => void;
}

export function GrammarDetail({
  entry,
  mark,
  hasNote,
  hasMindMap = false,
  showFurigana,
  autoPlayAudio,
  onSelectMark,
  onToggleFurigana,
  onOpenNote,
  onPracticeEntry,
  onOpenMindMap,
  onNavigateRef,
  onMobileBack,
}: GrammarDetailProps) {
  const [activeSenseTab, setActiveSenseTab] = useState<string>(() =>
    entry.moriSenses.length > 1
      ? 'soumatome'
      : entry.moriSenses.length === 1
        ? 'mori-0'
        : 'soumatome',
  );
  const [playingExId, setPlayingExId] = useState<string | null>(null);
  const [stageStopSignal, setStageStopSignal] = useState(0);
  const exAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setActiveSenseTab(
      entry.moriSenses.length > 1
        ? 'soumatome'
        : entry.moriSenses.length === 1
          ? 'mori-0'
          : 'soumatome',
    );
    if (exAudioRef.current) {
      exAudioRef.current.pause();
      exAudioRef.current = null;
    }
    setPlayingExId(null);
  }, [entry.id, entry.moriSenses.length]);

  useEffect(() => {
    return () => {
      if (exAudioRef.current) {
        exAudioRef.current.pause();
        exAudioRef.current = null;
      }
    };
  }, []);

  function playExampleAudio(exId: string, filename: string) {
    if (!filename) return;
    setStageStopSignal((s) => s + 1);
    if (exAudioRef.current) {
      exAudioRef.current.pause();
    }
    if (playingExId === exId) {
      setPlayingExId(null);
      return;
    }
    const audio = new Audio(mediaUrl(filename));
    exAudioRef.current = audio;
    setPlayingExId(exId);
    audio.onended = () => setPlayingExId(null);
    audio.onerror = () => setPlayingExId(null);
    audio.play().catch(() => setPlayingExId(null));
  }

  const isUmbrella = entry.moriSenses.length > 1;
  let activeMoriSense: MoriSense | null = null;
  if (activeSenseTab.startsWith('mori-')) {
    const idx = Number(activeSenseTab.replace('mori-', ''));
    activeMoriSense = entry.moriSenses[idx] ?? null;
  }

  const displayedScenes =
    isUmbrella && activeMoriSense
      ? entry.immersionScenes.filter((s) => activeMoriSense!.sceneIds.includes(s.id))
      : entry.immersionScenes;

  const displayedExamples =
    isUmbrella && activeMoriSense
      ? entry.examples.filter((ex) => activeMoriSense!.exampleIds.includes(ex.id))
      : entry.examples;

  const activeCoreNotes =
    activeSenseTab === 'soumatome' && entry.soumatomeNotes
      ? entry.soumatomeNotes
      : activeMoriSense
        ? {
            meaning: activeMoriSense.meaning,
            formulaLines: activeMoriSense.formulaLines,
            nuancePoints: activeMoriSense.nuancePoints,
            caution: activeMoriSense.caution,
          }
        : {
            meaning: entry.meaning,
            formulaLines: entry.formulaLines,
            nuancePoints: entry.nuancePoints,
            caution: entry.caution,
          };

  const showCleanLokasi = entry.lokasi && entry.lokasi !== '日本語の森';

  return (
    <article className="detail-inner" aria-label={entry.grammar}>
      {onMobileBack && (
        <div className="catalog-mobile-back">
          <button
            type="button"
            className="btn btn-sm"
            onClick={onMobileBack}
          >
            <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Daftar pola</span>
          </button>
        </div>
      )}

      <header className="detail-header">
        <div className="detail-meta-row">
          <span className="mono">JLPT {entry.level}</span>
          <span>·</span>
          <span>{showCleanLokasi ? entry.lokasi : `Pola #${entry.order}`}</span>
          {entry.reconciliationStatus === 'merged' && (
            <>
              <span>·</span>
              <span>Materi gabungan</span>
            </>
          )}
        </div>

        <div className="detail-header-top">
          <div style={{ minWidth: 0 }}>
            <h1 className="detail-title">
              <span className="bunpou-mark">{entry.grammar}</span>
              {entry.senseTag && (
                <span
                  className="sense-tag"
                  style={{ marginInlineStart: 8, verticalAlign: 'middle' }}
                >
                  {entry.senseTag}
                </span>
              )}
            </h1>
            {entry.variants.length > 0 && (
              <div className="detail-variants" aria-label="Variasi pola">
                {entry.variants.map((v, idx) => (
                  <span key={idx} className="variant-chip">
                    {v}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* 4-button action bar: Mark, Furigana, Note, Latih pola ini */}
          <div className="detail-actions">
            <MarkControl
              entryId={entry.id}
              mark={mark}
              onSelectMark={onSelectMark}
            />
            <button
              type="button"
              className={`btn btn-sm${showFurigana ? ' is-active' : ''}`}
              aria-pressed={showFurigana}
              onClick={onToggleFurigana}
            >
              <Type size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Furigana</span>
            </button>
            <button
              type="button"
              className={`btn btn-sm${hasNote ? ' is-note-filled' : ''}`}
              aria-label={hasNote ? 'Buka catatan tersimpan' : 'Tulis catatan pribadi'}
              onClick={() => onOpenNote(entry)}
            >
              <StickyNote size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Note</span>
            </button>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => onPracticeEntry(entry)}
            >
              <Layers size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Latih</span>
            </button>
          </div>
        </div>

        {(entry.crossLevelRefs.length > 0 || (hasMindMap && onOpenMindMap)) && (
          <div className="cross-level-row">
            {hasMindMap && onOpenMindMap && (
              <button
                type="button"
                className="cross-link is-mindmap"
                onClick={() => onOpenMindMap(entry.id)}
              >
                <Network size={14} strokeWidth={1.9} aria-hidden="true" />
                <span>Bandingkan dengan pola mirip</span>
                <ArrowUpRight size={13} strokeWidth={2} aria-hidden="true" />
              </button>
            )}

            {entry.crossLevelRefs.map((ref) => (
              <button
                key={ref.id}
                type="button"
                className="cross-link"
                onClick={() => onNavigateRef(ref.id, ref.level)}
              >
                <span className="mono">{ref.level}</span>
                <span className="jp">{ref.grammar}</span>
              </button>
            ))}
          </div>
        )}
      </header>

      {/* Reconciled N3 sense switcher */}
      {entry.reconciliationStatus === 'merged' && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <div className="segmented" role="tablist" aria-label="Variasi penjelasan">
            {isUmbrella ? (
              <>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeSenseTab === 'soumatome'}
                  className={`segmented-btn${activeSenseTab === 'soumatome' ? ' is-active' : ''}`}
                  onClick={() => setActiveSenseTab('soumatome')}
                >
                  Ringkasan
                </button>
                {entry.moriSenses.map((ms, idx) => {
                  const key = `mori-${idx}`;
                  return (
                    <button
                      key={ms.moriNid}
                      type="button"
                      role="tab"
                      aria-selected={activeSenseTab === key}
                      className={`segmented-btn${activeSenseTab === key ? ' is-active' : ''}`}
                      onClick={() => setActiveSenseTab(key)}
                    >
                      {ms.title}
                    </button>
                  );
                })}
              </>
            ) : (
              <>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeSenseTab === 'mori-0'}
                  className={`segmented-btn${activeSenseTab === 'mori-0' ? ' is-active' : ''}`}
                  onClick={() => setActiveSenseTab('mori-0')}
                >
                  Penjelasan lengkap
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeSenseTab === 'soumatome'}
                  className={`segmented-btn${activeSenseTab === 'soumatome' ? ' is-active' : ''}`}
                  onClick={() => setActiveSenseTab('soumatome')}
                >
                  Catatan ringkas
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Moment 1: Anime Immersion Stage */}
      {displayedScenes.length > 0 && (
        <ImmersionStage
          scenes={displayedScenes}
          showFurigana={showFurigana}
          autoPlayAudio={autoPlayAudio}
          entryId={`${entry.id}-${activeSenseTab}`}
          externalStopSignal={stageStopSignal}
          onAudioPlayStart={() => {
            if (exAudioRef.current) {
              exAudioRef.current.pause();
              setPlayingExId(null);
            }
          }}
        />
      )}

      {/* Core Meaning, Formula & Nuance */}
      <section className="card" aria-label="Inti materi">
        <div className="notes-grid">
          <div>
            <div className="note-block-label">Makna</div>
            <p className="meaning-lead">
              <RichText segments={activeCoreNotes.meaning} />
            </p>
          </div>

          {activeCoreNotes.formulaLines.length > 0 && (
            <div>
              <div className="note-block-label">Pola sambung</div>
              <div className="formula-lines">
                {activeCoreNotes.formulaLines.map((line, i) => (
                  <div key={i}>
                    <RichText segments={line} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeCoreNotes.nuancePoints.length > 0 && (
            <div>
              <div className="note-block-label">Nuansa</div>
              <ol className="nuance-list">
                {activeCoreNotes.nuancePoints.map((pt, i) => (
                  <li key={i}>
                    <RichText segments={pt} />
                  </li>
                ))}
              </ol>
            </div>
          )}

          {activeCoreNotes.caution && activeCoreNotes.caution.length > 0 && (
            <div className="caution-box">
              <AlertTriangle
                size={16}
                strokeWidth={1.5}
                className="caution-icon"
                aria-hidden="true"
              />
              <div>
                <RichText segments={activeCoreNotes.caution} />
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Detailed Pattern Breakdown */}
      {activeMoriSense?.detail && activeSenseTab !== 'soumatome' && (
        <section className="card" aria-label="Bedah mendalam pola tata bahasa">
          <div className="stage-header" style={{ marginBottom: 16 }}>
            <h2 className="section-heading">
              Bedah pola ({activeMoriSense.title})
            </h2>
          </div>

          <div className="mori-tables">
            {activeMoriSense.detail.meaningLead && (
              <div>
                <div className="note-block-label">Penjelasan makna</div>
                <p style={{ fontSize: 14, lineHeight: '22px' }}>
                  <RichText segments={activeMoriSense.detail.meaningLead} />
                </p>
                {activeMoriSense.detail.nuanceNote && (
                  <p
                    style={{
                      marginTop: 8,
                      fontSize: 13,
                      lineHeight: '20px',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <RichText segments={activeMoriSense.detail.nuanceNote} />
                  </p>
                )}
              </div>
            )}

            {activeMoriSense.detail.keyPoints.length > 0 && (
              <div>
                <div className="note-block-label">Poin penting</div>
                <ol className="nuance-list">
                  {activeMoriSense.detail.keyPoints.map((pt, idx) => (
                    <li key={idx}>
                      <RichText segments={pt} />
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {activeMoriSense.detail.connections.length > 0 && (
              <div>
                <div className="note-block-label">Cara pakai</div>
                <div className="conn-table">
                  {activeMoriSense.detail.connections.map((conn, idx) => (
                    <div key={idx} className="conn-row">
                      <span className="conn-tag">{conn.tag}</span>
                      <span className="conn-pat">
                        <RichText segments={conn.pattern} />
                      </span>
                      <span
                        className={`conn-ex${conn.exampleIsNote ? ' is-note' : ''}`}
                      >
                        {conn.example}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeMoriSense.detail.variations.length > 0 && (
              <div>
                <div className="note-block-label">Variasi</div>
                <div className="comp-list">
                  {activeMoriSense.detail.variations.map((v, idx) => (
                    <div
                      key={idx}
                      className={`comp-row${!v.key ? ' is-note' : ''}`}
                    >
                      {v.key && <span className="comp-key">{v.key}</span>}
                      <span>{v.desc}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeMoriSense.detail.comparisons.length > 0 && (
              <div>
                <div className="note-block-label">Perbandingan</div>
                <div className="comp-list">
                  {activeMoriSense.detail.comparisons.map((cmp, idx) => (
                    <div
                      key={idx}
                      className={`comp-row${cmp.isCurrent ? ' is-current' : ''}${
                        cmp.isNote ? ' is-note' : ''
                      }`}
                    >
                      {cmp.key && <span className="comp-key">{cmp.key}</span>}
                      <span>{cmp.desc}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeMoriSense.detail.caution && (
              <div className="caution-box">
                <AlertTriangle
                  size={16}
                  strokeWidth={1.5}
                  className="caution-icon"
                  aria-hidden="true"
                />
                <div>
                  <RichText segments={activeMoriSense.detail.caution} />
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Textbook Examples */}
      {displayedExamples.length > 0 && (
        <section className="card" aria-label="Kalimat contoh">
          <div className="stage-header" style={{ marginBottom: 16 }}>
            <h2 className="section-heading">Kalimat contoh</h2>
            <span className="stage-counter tabular">
              {displayedExamples.length} contoh
            </span>
          </div>

          <div className="examples-list">
            {displayedExamples.map((ex) => (
              <div key={ex.id} className="example-row">
                {ex.audio && (
                  <button
                    type="button"
                    className={`btn btn-icon${playingExId === ex.id ? ' btn-primary' : ''}`}
                    aria-label={`Putar contoh ${ex.plainText}`}
                    onClick={() => playExampleAudio(ex.id, ex.audio)}
                  >
                    <Volume2 size={16} strokeWidth={1.5} aria-hidden="true" />
                  </button>
                )}
                <div className="example-body">
                  <div className="example-jp">
                    <JapaneseSentence
                      tokens={ex.tokens}
                      showFurigana={showFurigana}
                      showHighlight
                    />
                  </div>
                  <div className="example-id">
                    <RichText segments={ex.translation} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
