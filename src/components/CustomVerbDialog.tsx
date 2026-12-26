import { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Save, Sparkles, X } from 'lucide-react';
import { attachClosedByFallback } from '../lib/dialog';
import { applyRuleChain, detectVerbHints } from '../lib/verbConjugator';
import type {
  VerbEntry,
  VerbGroup,
  VerbIrregularType,
  VerbTransitivity,
} from '../types/verbs';

interface CustomVerbDialogProps {
  open: boolean;
  editingVerb: VerbEntry | null;
  onSave: (data: Omit<VerbEntry, 'id' | 'isCustom'>, existingId?: string) => void;
  onClose: () => void;
}

export function CustomVerbDialog({
  open,
  editingVerb,
  onSave,
  onClose,
}: CustomVerbDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const kanjiInputRef = useRef<HTMLInputElement>(null);

  const [kanji, setKanji] = useState('');
  const [reading, setReading] = useState('');
  const [meaning, setMeaning] = useState('');
  const [meaningPassive, setMeaningPassive] = useState('');
  const [group, setGroup] = useState<VerbGroup>('godan');
  const [transitivity, setTransitivity] = useState<VerbTransitivity>('transitive');
  const [irregular, setIrregular] = useState<VerbIrregularType>('none');
  const [godanRuLikeIchidan, setGodanRuLikeIchidan] = useState(false);
  const [groupTouched, setGroupTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    return attachClosedByFallback(dlg);
  }, []);

  useEffect(() => {
    if (open) {
      if (editingVerb) {
        setKanji(editingVerb.kanji);
        setReading(editingVerb.reading);
        setMeaning(editingVerb.meaning);
        setMeaningPassive(editingVerb.meaningPassive ?? '');
        setGroup(editingVerb.group);
        setTransitivity(editingVerb.transitivity ?? 'both');
        setIrregular(editingVerb.irregular ?? 'none');
        setGodanRuLikeIchidan(Boolean(editingVerb.godanRuLikeIchidan));
        setGroupTouched(true);
      } else {
        setKanji('');
        setReading('');
        setMeaning('');
        setMeaningPassive('');
        setGroup('godan');
        setTransitivity('transitive');
        setIrregular('none');
        setGodanRuLikeIchidan(false);
        setGroupTouched(false);
      }
      setError(null);
    }
  }, [open, editingVerb]);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      dlg.showModal();
      requestAnimationFrame(() => kanjiInputRef.current?.focus());
    } else if (!open && dlg.open) {
      dlg.close();
    }
  }, [open]);

  function handleAutoDetect(nextKanji: string, nextReading: string) {
    if (groupTouched) return;
    const hints = detectVerbHints(nextKanji, nextReading || nextKanji);
    setGroup(hints.group);
    setIrregular(hints.irregular);
    setGodanRuLikeIchidan(hints.godanRuLikeIchidan);
  }

  const previewVerb: VerbEntry | null = useMemo(() => {
    const k = kanji.trim();
    const r = (reading || kanji).trim();
    if (!k || !r) return null;
    return {
      id: 'preview',
      kanji: k,
      reading: r,
      meaning: meaning.trim() || 'melakukan',
      meaningPassive: meaningPassive.trim() || undefined,
      group,
      level: 'custom',
      irregular,
      transitivity,
      godanRuLikeIchidan,
      isCustom: true,
    };
  }, [kanji, reading, meaning, meaningPassive, group, irregular, transitivity, godanRuLikeIchidan]);

  const previewForms = useMemo(() => {
    if (!previewVerb) return null;
    const masu = applyRuleChain(previewVerb, ['masu']);
    const nai = applyRuleChain(previewVerb, ['nai']);
    const te = applyRuleChain(previewVerb, ['te']);
    const stacked = applyRuleChain(previewVerb, ['causative', 'tai', 'nai', 'te']);
    return { masu, nai, te, stacked };
  }, [previewVerb]);

  function handleDialogClose() {
    if (dialogRef.current) dialogRef.current.returnValue = '';
    if (open) onClose();
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const k = kanji.trim();
    const r = reading.trim();
    const m = meaning.trim();

    if (!k) {
      setError('Bentuk kamus (kanji/kana) wajib diisi.');
      return;
    }
    if (!r) {
      setError('Furigana (hiragana) wajib diisi.');
      return;
    }
    if (!m) {
      setError('Arti bahasa Indonesia wajib diisi.');
      return;
    }
    if (group === 'suru' && !k.endsWith('する')) {
      setError('Kata kerja kelompok する harus berakhiran する.');
      return;
    }
    if (group === 'kuru' && !k.endsWith('来る') && !k.endsWith('くる')) {
      setError('Kata kerja kelompok 来る harus berakhiran 来る atau くる.');
      return;
    }
    if (group === 'ichidan' && !k.endsWith('る')) {
      setError('Kata kerja kelompok Ichidan harus berakhiran る.');
      return;
    }

    onSave(
      {
        kanji: k,
        reading: r,
        meaning: m,
        meaningPassive: meaningPassive.trim() || undefined,
        group,
        level: 'custom',
        irregular,
        transitivity,
        godanRuLikeIchidan: group === 'godan' ? godanRuLikeIchidan : false,
      },
      editingVerb?.id,
    );
  }

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog verb-custom-dialog"
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby="custom-verb-dialog-title"
      onClose={handleDialogClose}
    >
      <div className="modal-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="note-dialog-icon" aria-hidden="true">
            <Plus size={17} strokeWidth={2} />
          </span>
          <div>
            <h2 id="custom-verb-dialog-title" className="modal-title">
              {editingVerb ? 'Edit Kata Kerja Kustom' : 'Tambah Kata Kerja Sendiri'}
            </h2>
            <p className="verb-dialog-sub">
              Mesin konjugasi akan otomatis membuat semua bentuk hingga 4 lapis
            </p>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-icon"
          aria-label="Tutup dialog kata kerja"
          onClick={onClose}
        >
          <X size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      <form className="modal-body verb-custom-form" onSubmit={handleSubmit}>
        <div className="verb-form-grid">
          <label className="verb-field">
            <span className="verb-field-label">Bentuk Kamus (Kanji/Kana) *</span>
            <input
              ref={kanjiInputRef}
              type="text"
              className="verb-input jp"
              placeholder="Contoh: 運ぶ / 食べる / 練習する"
              value={kanji}
              onChange={(e) => {
                const v = e.target.value;
                setKanji(v);
                handleAutoDetect(v, reading);
              }}
            />
          </label>

          <label className="verb-field">
            <span className="verb-field-label">Furigana (Hiragana) *</span>
            <input
              type="text"
              className="verb-input jp"
              placeholder="Contoh: はこぶ / たべる / れんしゅうする"
              value={reading}
              onChange={(e) => {
                const v = e.target.value;
                setReading(v);
                handleAutoDetect(kanji, v);
              }}
            />
          </label>

          <label className="verb-field">
            <span className="verb-field-label">Arti Bahasa Indonesia *</span>
            <input
              type="text"
              className="verb-input"
              placeholder="Contoh: membawa / makan"
              value={meaning}
              onChange={(e) => setMeaning(e.target.value)}
            />
          </label>

          <label className="verb-field">
            <span className="verb-field-label">Arti Pasif (Opsional)</span>
            <input
              type="text"
              className="verb-input"
              placeholder="Contoh: dibawa / dimakan"
              value={meaningPassive}
              onChange={(e) => setMeaningPassive(e.target.value)}
            />
          </label>

          <label className="verb-field">
            <span className="verb-field-label">Kelompok Kata Kerja</span>
            <select
              className="verb-input"
              value={group}
              onChange={(e) => {
                setGroupTouched(true);
                setGroup(e.target.value as VerbGroup);
              }}
            >
              <option value="godan">Godan (Kelompok 1 / 五段)</option>
              <option value="ichidan">Ichidan (Kelompok 2 / 一段)</option>
              <option value="suru">Suru (〜する)</option>
              <option value="kuru">Kuru (来る)</option>
            </select>
          </label>

          <label className="verb-field">
            <span className="verb-field-label">Transitivitas</span>
            <select
              className="verb-input"
              value={transitivity}
              onChange={(e) => setTransitivity(e.target.value as VerbTransitivity)}
            >
              <option value="transitive">Transitif (他動詞 · bisa 〜てある)</option>
              <option value="intransitive">Intransitif (自動詞)</option>
              <option value="both">Keduanya</option>
            </select>
          </label>
        </div>

        {group === 'godan' && (
          <div className="verb-form-options">
            <label className="verb-checkbox-row">
              <input
                type="checkbox"
                checked={godanRuLikeIchidan}
                onChange={(e) => setGodanRuLikeIchidan(e.target.checked)}
              />
              <span>Tandai sebagai Godan mirip Ichidan (akhiran -いる/-える seperti 帰る/走る)</span>
            </label>
          </div>
        )}

        {previewForms && (previewForms.masu || previewForms.te) && (
          <div className="verb-preview-box">
            <div className="verb-preview-title">
              <Sparkles size={14} strokeWidth={1.9} aria-hidden="true" />
              <span>Pratinjau Konjugasi Otomatis</span>
            </div>
            <div className="verb-preview-grid">
              {previewForms.masu && (
                <div className="verb-preview-pill">
                  <span className="verb-preview-tag">ます</span>
                  <span className="jp">{previewForms.masu.kanji}</span>
                </div>
              )}
              {previewForms.nai && (
                <div className="verb-preview-pill">
                  <span className="verb-preview-tag">ない</span>
                  <span className="jp">{previewForms.nai.kanji}</span>
                </div>
              )}
              {previewForms.te && (
                <div className="verb-preview-pill">
                  <span className="verb-preview-tag">て</span>
                  <span className="jp">{previewForms.te.kanji}</span>
                </div>
              )}
              {previewForms.stacked && (
                <div className="verb-preview-pill is-wide">
                  <span className="verb-preview-tag">4 Lapis</span>
                  <span className="jp">{previewForms.stacked.kanji}</span>
                  <span className="verb-preview-sub">({previewForms.stacked.breakdownText})</span>
                </div>
              )}
            </div>
          </div>
        )}

        {error && (
          <div className="verb-error-banner" role="alert">
            {error}
          </div>
        )}

        <div className="confirm-actions">
          <button type="button" className="btn btn-sm" onClick={onClose}>
            Batal
          </button>
          <button type="submit" className="btn btn-sm btn-primary">
            <Save size={14} strokeWidth={1.9} aria-hidden="true" />
            <span>{editingVerb ? 'Simpan Perubahan' : 'Tambahkan Kata Kerja'}</span>
          </button>
        </div>
      </form>
    </dialog>
  );
}
