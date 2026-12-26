import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { loadN3Reconciliation } from '../lib/data';
import type { LevelId, N3MapTabId, N3ReconciliationData } from '../types/bunpou';

interface N3MapViewProps {
  activeTab: N3MapTabId;
  onChangeTab: (tab: N3MapTabId) => void;
  onOpenEntry: (id: string, level: LevelId) => void;
}

export function N3MapView({ activeTab, onChangeTab, onOpenEntry }: N3MapViewProps) {
  const [data, setData] = useState<N3ReconciliationData | null>(null);
  const tab = activeTab;
  const setTab = onChangeTab;

  useEffect(() => {
    loadN3Reconciliation().then(setData).catch(() => {});
  }, []);

  if (!data) {
    return (
      <div className="page-container">
        <div className="card empty-state">
          <p>Memuat peta penyelarasan N3...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Peta penyelarasan N3</h1>
          <p className="page-subtitle">
            {data.summary.soumatomeOriginal} pola Soumatome +{' '}
            {data.summary.moriOriginal} pola 日本語の森 diselaraskan menjadi{' '}
            {data.summary.unifiedTotal} pola N3 unik tanpa duplikat
          </p>
        </div>

        <div className="segmented" role="tablist" aria-label="Kelompok N3">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'merged'}
            className={`segmented-btn${tab === 'merged' ? ' is-active' : ''}`}
            onClick={() => setTab('merged')}
          >
            Gabungan ({data.merged.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'soumatome'}
            className={`segmented-btn${tab === 'soumatome' ? ' is-active' : ''}`}
            onClick={() => setTab('soumatome')}
          >
            Soumatome ({data.soumatomeOnly.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'mori'}
            className={`segmented-btn${tab === 'mori' ? ' is-active' : ''}`}
            onClick={() => setTab('mori')}
          >
            日本語の森 ({data.moriOnly.length})
          </button>
        </div>
      </div>

      {tab === 'merged' && (
        <div
          className="map-table-wrap"
          role="region"
          aria-label="Tabel pola N3 gabungan"
          tabIndex={0}
        >
          <table className="map-table">
            <thead>
              <tr>
                <th>Pola terpadu</th>
                <th>Bab Soumatome</th>
                <th>Entri 日本語の森 yang diserap</th>
                <th style={{ textAlign: 'end' }}>Adegan / Contoh</th>
                <th aria-label="Buka" />
              </tr>
            </thead>
            <tbody>
              {data.merged.map((row) => (
                <tr
                  key={row.id}
                  className="map-row-btn"
                  onClick={() => onOpenEntry(row.id, 'N3')}
                >
                  <td>
                    <div className="jp" style={{ fontSize: 15, fontWeight: 500 }}>
                      {row.grammar}
                    </div>
                    {row.senseTag && (
                      <span className="sense-tag" style={{ marginTop: 4, display: 'inline-block' }}>
                        {row.senseTag}
                      </span>
                    )}
                  </td>
                  <td className="jp" style={{ color: 'var(--text-secondary)' }}>
                    {row.lokasi}
                  </td>
                  <td>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      {row.moriEntries.map((me) => (
                        <div key={me.nid}>
                          <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)', marginInlineEnd: 8 }}>
                            #{me.moriIdx + 1}
                          </span>
                          <span className="jp" style={{ fontWeight: 500 }}>
                            {me.title}
                          </span>
                          <span style={{ color: 'var(--text-secondary)', marginInlineStart: 8 }}>
                            — {me.meaningPlain}
                          </span>
                        </div>
                      ))}
                    </div>
                  </td>
                  <td className="mono tabular" style={{ textAlign: 'end', color: 'var(--text-secondary)' }}>
                    {row.sceneCount} / {row.exampleCount}
                  </td>
                  <td style={{ textAlign: 'end' }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      aria-label={`Buka ${row.grammar}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenEntry(row.id, 'N3');
                      }}
                    >
                      <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'soumatome' && (
        <div
          className="map-table-wrap"
          role="region"
          aria-label="Tabel pola N3 khusus Soumatome"
          tabIndex={0}
        >
          <table className="map-table">
            <thead>
              <tr>
                <th>Pola bunpou</th>
                <th>Bab Soumatome</th>
                <th>Makna ringkas</th>
                <th style={{ textAlign: 'end' }}>Adegan / Contoh</th>
                <th aria-label="Buka" />
              </tr>
            </thead>
            <tbody>
              {data.soumatomeOnly.map((row) => (
                <tr
                  key={row.id}
                  className="map-row-btn"
                  onClick={() => onOpenEntry(row.id, 'N3')}
                >
                  <td>
                    <span className="jp" style={{ fontSize: 15, fontWeight: 500 }}>
                      {row.grammar}
                    </span>
                    {row.senseTag && (
                      <span className="sense-tag" style={{ marginInlineStart: 8 }}>
                        {row.senseTag}
                      </span>
                    )}
                  </td>
                  <td className="jp" style={{ color: 'var(--text-secondary)' }}>
                    {row.lokasi}
                  </td>
                  <td style={{ color: 'var(--text-secondary)' }}>{row.meaningPlain}</td>
                  <td className="mono tabular" style={{ textAlign: 'end', color: 'var(--text-secondary)' }}>
                    {row.sceneCount} / {row.exampleCount}
                  </td>
                  <td style={{ textAlign: 'end' }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      aria-label={`Buka ${row.grammar}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenEntry(row.id, 'N3');
                      }}
                    >
                      <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'mori' && (
        <div
          className="map-table-wrap"
          role="region"
          aria-label="Tabel pola N3 khusus 日本語の森"
          tabIndex={0}
        >
          <table className="map-table">
            <thead>
              <tr>
                <th>Urutan</th>
                <th>Pola bunpou</th>
                <th>Makna ringkas</th>
                <th style={{ textAlign: 'end' }}>Adegan / Contoh</th>
                <th aria-label="Buka" />
              </tr>
            </thead>
            <tbody>
              {data.moriOnly.map((row) => (
                <tr
                  key={row.id}
                  className="map-row-btn"
                  onClick={() => onOpenEntry(row.id, 'N3')}
                >
                  <td className="mono tabular" style={{ color: 'var(--text-muted)' }}>
                    #{(row.moriIdx ?? 0) + 1}
                  </td>
                  <td>
                    <span className="jp" style={{ fontSize: 15, fontWeight: 500 }}>
                      {row.grammar}
                    </span>
                    {row.senseTag && (
                      <span className="sense-tag" style={{ marginInlineStart: 8 }}>
                        {row.senseTag}
                      </span>
                    )}
                  </td>
                  <td style={{ color: 'var(--text-secondary)' }}>{row.meaningPlain}</td>
                  <td className="mono tabular" style={{ textAlign: 'end', color: 'var(--text-secondary)' }}>
                    {row.sceneCount} / {row.exampleCount}
                  </td>
                  <td style={{ textAlign: 'end' }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      aria-label={`Buka ${row.grammar}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenEntry(row.id, 'N3');
                      }}
                    >
                      <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
