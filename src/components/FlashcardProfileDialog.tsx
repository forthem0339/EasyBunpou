import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckSquare,
  ChevronRight,
  Search,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { attachClosedByFallback } from '../lib/dialog';
import { getEffectiveMark } from '../lib/storage';
import type {
  FlashcardFrontMode,
  FlashcardProfile,
  GrammarIndexItem,
  LevelId,
  UserProgressStore,
} from '../types/bunpou';
import { ConfirmDialog } from './ConfirmDialog';
import { MarkBadge, MarkIcon } from './MarkControl';

interface FlashcardProfileDialogProps {
  open: boolean;
  editingProfile: FlashcardProfile | null;
  indexItems: GrammarIndexItem[];
  progress: UserProgressStore;
  onClose: () => void;
  onSaveProfile: (profile: FlashcardProfile) => void;
  onDeleteProfile?: (profileId: string) => void;
  onResetProfileProgress?: (profileId: string) => void;
}

const LEVELS: LevelId[] = ['N5', 'N4', 'N3', 'N2', 'N1'];

function createProfileId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `prof-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `prof-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function FlashcardProfileDialog({
  open,
  editingProfile,
  indexItems,
  progress,
  onClose,
  onSaveProfile,
  onDeleteProfile,
  onResetProfileProgress,
}: FlashcardProfileDialogProps) {
  const formDialogRef = useRef<HTMLDialogElement>(null);
  const checklistDialogRef = useRef<HTMLDialogElement>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [touchedLevels, setTouchedLevels] = useState<Set<LevelId>>(new Set());
  const [frontMode, setFrontMode] = useState<FlashcardFrontMode>('sentence');
  const [showPicture, setShowPicture] = useState(true);
  const [shuffle, setShuffle] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<'delete' | 'reset' | null>(null);

  // Nested Checklist Modal state for selecting a level's bunpou
  const [pickerLevel, setPickerLevel] = useState<LevelId | null>(null);
  const [pickerQuery, setPickerQuery] = useState('');
  const [pickerStatusFilter, setPickerStatusFilter] = useState<
    'all' | 'unmarked' | 'learn' | 'learned' | 'hard'
  >('all');
  const [pickerN3Filter, setPickerN3Filter] = useState<
    'all' | 'merged' | 'soumatome-only' | 'mori-only'
  >('all');

  const itemsByLevel = useMemo(() => {
    const map: Record<LevelId, GrammarIndexItem[]> = {
      N5: [],
      N4: [],
      N3: [],
      N2: [],
      N1: [],
    };
    for (const item of indexItems) {
      map[item.level].push(item);
    }
    return map;
  }, [indexItems]);

  useEffect(() => {
    const c: Array<() => void> = [];
    if (formDialogRef.current) c.push(attachClosedByFallback(formDialogRef.current));
    if (checklistDialogRef.current) c.push(attachClosedByFallback(checklistDialogRef.current));
    return () => c.forEach((fn) => fn());
  }, []);

  // Initialize form whenever opened or switching edited profile
  useEffect(() => {
    const dlg = formDialogRef.current;
    if (!dlg) return;

    if (open) {
      if (editingProfile) {
        setName(editingProfile.name);
        setDescription(editingProfile.description);
        setSelectedIds(new Set(editingProfile.selectedIds));
        setTouchedLevels(new Set(editingProfile.levels));
        setFrontMode(editingProfile.frontMode);
        setShowPicture(editingProfile.showPicture);
        setShuffle(editingProfile.shuffle);
      } else {
        setName('');
        setDescription('');
        setSelectedIds(new Set());
        setTouchedLevels(new Set());
        setFrontMode('sentence');
        setShowPicture(true);
        setShuffle(false);
      }
      setErrorMsg(null);
      setConfirmAction(null);
      setPickerLevel(null);
      if (!dlg.open) dlg.showModal();
    } else if (dlg.open) {
      dlg.close();
    }
  }, [open, editingProfile]);

  useEffect(() => {
    const dlg = checklistDialogRef.current;
    if (!dlg) return;
    if (pickerLevel && !dlg.open) {
      setPickerQuery('');
      setPickerStatusFilter('all');
      setPickerN3Filter('all');
      dlg.showModal();
    } else if (!pickerLevel && dlg.open) {
      dlg.close();
    }
  }, [pickerLevel]);

  function openLevelPicker(lvl: LevelId) {
    // Default ALL bunpou checked the first time a level is tapped during creation
    if (!touchedLevels.has(lvl)) {
      const lvlItems = itemsByLevel[lvl];
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const it of lvlItems) next.add(it.id);
        return next;
      });
      setTouchedLevels((prev) => {
        const next = new Set(prev);
        next.add(lvl);
        return next;
      });
    }
    setPickerLevel(lvl);
  }

  const pickerLevelItems = useMemo(
    () => (pickerLevel ? itemsByLevel[pickerLevel] : []),
    [pickerLevel, itemsByLevel],
  );

  const visiblePickerItems = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    return pickerLevelItems.filter((it) => {
      if (pickerLevel === 'N3' && pickerN3Filter !== 'all') {
        if (it.reconciliationStatus !== pickerN3Filter) return false;
      }
      if (pickerStatusFilter !== 'all') {
        if (getEffectiveMark(progress, it.id) !== pickerStatusFilter) return false;
      }
      if (q && !it.searchKey.includes(q)) return false;
      return true;
    });
  }, [pickerLevelItems, pickerLevel, pickerN3Filter, pickerStatusFilter, pickerQuery, progress]);

  const countByLevel = useMemo(() => {
    const counts: Record<LevelId, number> = { N5: 0, N4: 0, N3: 0, N2: 0, N1: 0 };
    for (const lvl of LEVELS) {
      for (const it of itemsByLevel[lvl]) {
        if (selectedIds.has(it.id)) counts[lvl]++;
      }
    }
    return counts;
  }, [itemsByLevel, selectedIds]);

  function checkAllInLevel(lvl: LevelId) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const it of itemsByLevel[lvl]) next.add(it.id);
      return next;
    });
  }

  function uncheckAllInLevel(lvl: LevelId) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const it of itemsByLevel[lvl]) next.delete(it.id);
      return next;
    });
  }

  function toggleItem(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMsg('Isi judul profil terlebih dahulu.');
      return;
    }
    if (selectedIds.size === 0) {
      setErrorMsg('Pilih minimal 1 level dan 1 bunpou untuk dek ini.');
      return;
    }

    const activeLevels = LEVELS.filter((lvl) => countByLevel[lvl] > 0);
    // Preserve clean curriculum ordering from indexItems
    const orderedIds = indexItems
      .filter((it) => selectedIds.has(it.id))
      .map((it) => it.id);

    const now = Date.now();
    const nextProfile: FlashcardProfile = {
      id: editingProfile ? editingProfile.id : createProfileId(),
      name: trimmedName,
      description: description.trim(),
      levels: activeLevels,
      selectedIds: orderedIds,
      frontMode,
      showPicture,
      shuffle,
      currentCardId:
        editingProfile?.currentCardId && orderedIds.includes(editingProfile.currentCardId)
          ? editingProfile.currentCardId
          : orderedIds[0] ?? null,
      reviewedIds: editingProfile
        ? editingProfile.reviewedIds.filter((id) => orderedIds.includes(id))
        : [],
      createdAt: editingProfile?.createdAt ?? now,
      updatedAt: now,
    };

    onSaveProfile(nextProfile);
    onClose();
  }

  return (
    <>
      <dialog
        ref={formDialogRef}
        className="modal-dialog profile-dialog"
        {...({ closedby: 'any' } as Record<string, string>)}
        aria-labelledby="profile-dialog-title"
        onClose={() => {
          if (formDialogRef.current) formDialogRef.current.returnValue = '';
          onClose();
        }}
      >
        <div className="modal-header">
          <h2 id="profile-dialog-title" className="modal-title">
            {editingProfile ? 'Pengaturan profil flashcard' : 'Buat profil flashcard'}
          </h2>
          <form method="dialog">
            <button
              type="submit"
              className="btn btn-icon"
              aria-label="Tutup pengaturan profil"
            >
              <X size={16} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </form>
        </div>

        <form className="profile-form-shell" onSubmit={handleSave}>
          <div className="modal-body modal-body-scroll">
            <div className="form-field">
              <label htmlFor="prof-name-input" className="setting-label">
                Judul profil
              </label>
              <input
                id="prof-name-input"
                type="text"
                className="text-input"
                maxLength={48}
                placeholder="Mis. Latihan N3 Harian"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setErrorMsg(null);
                }}
              />
            </div>

            <div className="form-field">
              <label htmlFor="prof-desc-input" className="setting-label">
                Penjelasan profil (opsional)
              </label>
              <textarea
                id="prof-desc-input"
                className="note-textarea"
                rows={2}
                style={{ minHeight: 56 }}
                placeholder="Catatan tujuan atau fokus latihan dek ini..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div>
              <div className="hud-row" style={{ marginBottom: 6 }}>
                <span className="setting-label">Pilih level &amp; bunpou</span>
                <span className="mono tabular" style={{ fontSize: 12, color: 'var(--blue)' }}>
                  {selectedIds.size} dipilih
                </span>
              </div>
              <p className="setting-desc" style={{ marginBottom: 8 }}>
                Ketuk level untuk membuka daftar bunpou. Secara bawaan semua pola tercentang dan dapat di-uncentang sekaligus.
              </p>
              <div className="profile-level-grid">
                {LEVELS.map((lvl) => {
                  const total = itemsByLevel[lvl].length;
                  const chosen = countByLevel[lvl];
                  const isChosen = chosen > 0;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      className={`profile-level-btn${isChosen ? ' is-selected' : ''}`}
                      onClick={() => openLevelPicker(lvl)}
                    >
                      <div className="hud-row">
                        <span className="mono" style={{ fontWeight: 600, fontSize: 14 }}>
                          {lvl}
                        </span>
                        <ChevronRight size={14} strokeWidth={1.75} aria-hidden="true" />
                      </div>
                      <div className="mono tabular" style={{ fontSize: 11, color: isChosen ? 'var(--blue)' : 'var(--text-muted)' }}>
                        {chosen > 0 ? `${chosen}/${total}` : `${total} pola`}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="profile-form-options">
              <div className="setting-row">
                <div>
                  <div className="setting-label">Sisi depan kartu</div>
                  <div className="setting-desc">
                    Kalimat anime atau pola bunpou dulu
                  </div>
                </div>
                <div className="segmented" role="group" aria-label="Pilih sisi depan kartu">
                  <button
                    type="button"
                    className="segmented-btn"
                    aria-pressed={frontMode === 'sentence'}
                    onClick={() => setFrontMode('sentence')}
                  >
                    Kalimat anime
                  </button>
                  <button
                    type="button"
                    className="segmented-btn"
                    aria-pressed={frontMode === 'grammar'}
                    onClick={() => setFrontMode('grammar')}
                  >
                    Pola bunpou
                  </button>
                </div>
              </div>

              <label className="setting-row" style={{ cursor: 'pointer' }}>
                <div>
                  <div className="setting-label">Tampilkan gambar anime</div>
                  <div className="setting-desc">
                    Cuplikan frame anime pada sisi depan
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={showPicture}
                  onChange={(e) => setShowPicture(e.target.checked)}
                />
              </label>

              <label className="setting-row" style={{ cursor: 'pointer' }}>
                <div>
                  <div className="setting-label">Acak urutan kartu</div>
                  <div className="setting-desc">
                    Kocok kartu saat mempelajari profil ini
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={shuffle}
                  onChange={(e) => setShuffle(e.target.checked)}
                />
              </label>
            </div>

            {errorMsg && (
              <div style={{ fontSize: 13, color: 'var(--danger)' }} role="alert">
                {errorMsg}
              </div>
            )}
          </div>

          <div className="modal-footer profile-form-footer">
            {editingProfile && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {onResetProfileProgress && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setConfirmAction('reset')}
                  >
                    Ulangi progres
                  </button>
                )}
                {onDeleteProfile && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setConfirmAction('delete')}
                  >
                    <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                    <span>Hapus</span>
                  </button>
                )}
              </div>
            )}

            <div style={{ display: 'flex', gap: 8, marginInlineStart: 'auto' }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={onClose}
              >
                Batal
              </button>
              <button type="submit" className="btn btn-primary btn-sm">
                <Check size={15} strokeWidth={2} aria-hidden="true" />
                <span>{editingProfile ? 'Simpan profil' : 'Buat profil'}</span>
              </button>
            </div>
          </div>
        </form>
      </dialog>

      {/* Nested Pop-up: Bunpou Checklist per Level */}
      <dialog
        ref={checklistDialogRef}
        className="modal-dialog checklist-dialog"
        {...({ closedby: 'any' } as Record<string, string>)}
        aria-labelledby="checklist-dialog-title"
        onClose={() => {
          if (checklistDialogRef.current) checklistDialogRef.current.returnValue = '';
          setPickerLevel(null);
        }}
      >
        {pickerLevel && (
          <>
            <div className="modal-header">
              <div>
                <h3 id="checklist-dialog-title" className="modal-title">
                  Pilih bunpou {pickerLevel}
                </h3>
                <div className="mono tabular" style={{ fontSize: 12, color: 'var(--blue)' }}>
                  {countByLevel[pickerLevel]} / {pickerLevelItems.length} pola tercentang
                </div>
              </div>
              <form method="dialog">
                <button
                  type="submit"
                  className="btn btn-icon"
                  aria-label="Tutup daftar centang"
                >
                  <X size={16} strokeWidth={1.75} aria-hidden="true" />
                </button>
              </form>
            </div>

            <div className="modal-body checklist-modal-body">
              <div className="checklist-controls">
                <div className="checklist-top-bar">
                  <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => checkAllInLevel(pickerLevel)}
                    >
                      <CheckSquare size={14} strokeWidth={1.75} aria-hidden="true" />
                      <span>Centang semua</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => uncheckAllInLevel(pickerLevel)}
                    >
                      <Square size={14} strokeWidth={1.75} aria-hidden="true" />
                      <span>Uncentang semua</span>
                    </button>
                  </div>

                  <div className="search-box checklist-search-box">
                    <span className="search-icon" aria-hidden="true">
                      <Search size={15} strokeWidth={1.5} />
                    </span>
                    <input
                      type="search"
                      className="search-input"
                      placeholder={`Cari pola ${pickerLevel}`}
                      aria-label={`Cari pola ${pickerLevel}`}
                      value={pickerQuery}
                      onChange={(e) => setPickerQuery(e.target.value)}
                    />
                  </div>
                </div>

                <div className="filter-scroll">
                  {(
                    [
                      ['all', 'Semua'],
                      ['unmarked', 'Belum'],
                      ['learn', 'Learn'],
                      ['learned', 'Learned'],
                      ['hard', 'Hard'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      className="chip-btn"
                      aria-pressed={pickerStatusFilter === val}
                      onClick={() => setPickerStatusFilter(val)}
                    >
                      {val !== 'all' && <MarkIcon mark={val} size={13} />}
                      <span>{label}</span>
                    </button>
                  ))}
                  {pickerLevel === 'N3' &&
                    (
                      [
                        ['merged', 'Gabungan'],
                        ['soumatome-only', 'Soumatome'],
                        ['mori-only', '日本語の森'],
                      ] as const
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        className="chip-btn"
                        aria-pressed={pickerN3Filter === val}
                        onClick={() =>
                          setPickerN3Filter((prev) => (prev === val ? 'all' : val))
                        }
                      >
                        {label}
                      </button>
                    ))}
                </div>
              </div>

              <div className="checklist-scroll" role="group" aria-label={`Daftar bunpou ${pickerLevel}`}>
                {visiblePickerItems.length === 0 ? (
                  <div className="empty-state" style={{ padding: 24 }}>
                    <p>Tidak ada pola yang cocok dengan pencarian.</p>
                  </div>
                ) : (
                  visiblePickerItems.map((it) => {
                    const checked = selectedIds.has(it.id);
                    const mark = getEffectiveMark(progress, it.id);
                    return (
                      <label
                        key={it.id}
                        className={`checklist-row${checked ? ' is-checked' : ''}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleItem(it.id)}
                        />
                        <MarkBadge mark={mark} size="sm" />
                        <div className="checklist-row-copy">
                          <div className="jp checklist-row-title">{it.grammar}</div>
                          <div className="checklist-row-sub">{it.meaningPlain}</div>
                        </div>
                      </label>
                    );
                  })
                )}
              </div>

              <div className="checklist-footer">
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ width: '100%' }}
                  onClick={() => setPickerLevel(null)}
                >
                  <Check size={16} strokeWidth={2} aria-hidden="true" />
                  <span>Simpan pilihan ({countByLevel[pickerLevel]} pola)</span>
                </button>
              </div>
            </div>
          </>
        )}
      </dialog>

      <ConfirmDialog
        open={confirmAction !== null && Boolean(editingProfile)}
        title={
          confirmAction === 'delete'
            ? `Hapus profil "${editingProfile?.name ?? ''}"?`
            : `Ulangi progres "${editingProfile?.name ?? ''}"?`
        }
        description={
          confirmAction === 'delete'
            ? 'Profil dek ini akan dihapus dari daftar. Status mark bunpou di katalog tetap tersimpan.'
            : 'Hitungan kartu yang sudah diulas pada profil ini akan kembali ke awal.'
        }
        confirmLabel={confirmAction === 'delete' ? 'Hapus profil' : 'Ulangi progres'}
        cancelLabel="Batal"
        tone={confirmAction === 'delete' ? 'danger' : 'primary'}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          if (!editingProfile) return;
          if (confirmAction === 'delete' && onDeleteProfile) {
            setConfirmAction(null);
            onDeleteProfile(editingProfile.id);
            onClose();
          } else if (confirmAction === 'reset' && onResetProfileProgress) {
            setConfirmAction(null);
            onResetProfileProgress(editingProfile.id);
          }
        }}
      />
    </>
  );
}
