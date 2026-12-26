import { useEffect, useRef, useState } from 'react';
import { Bell, Download, Upload, X } from 'lucide-react';
import { attachClosedByFallback } from '../lib/dialog';
import { sendTestReminder, syncDailyReminder } from '../lib/notifications';
import type { ThemePreference, UserSettings } from '../types/bunpou';
import { ConfirmDialog } from './ConfirmDialog';

interface SettingsDialogProps {
  open: boolean;
  settings: UserSettings;
  onClose: () => void;
  onUpdateSettings: (next: UserSettings) => void;
  onExportProgress: () => void;
  onImportProgress: (jsonText: string) => boolean;
  onResetProgress: () => void;
}

export function SettingsDialog({
  open,
  settings,
  onClose,
  onUpdateSettings,
  onExportProgress,
  onImportProgress,
  onResetProgress,
}: SettingsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    window.matchMedia('(prefers-color-scheme: dark)').matches,
  );
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [reminderStatus, setReminderStatus] = useState<string | null>(null);
  const [testingReminder, setTestingReminder] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    return attachClosedByFallback(dialog);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setConfirmResetOpen(false);
      setImportStatus(null);
      setReminderStatus(null);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  function handleDialogClose() {
    const dialog = dialogRef.current;
    if (dialog) dialog.returnValue = '';
    setConfirmResetOpen(false);
    onClose();
  }

  async function handleToggleReminder(enabled: boolean) {
    const next = { ...settings, dailyReminderEnabled: enabled };
    onUpdateSettings(next);
    const res = await syncDailyReminder(next, enabled);
    setReminderStatus(res.message);
    if (!res.ok && enabled) {
      onUpdateSettings({ ...next, dailyReminderEnabled: false });
    }
  }

  async function handleChangeReminderTime(timeVal: string) {
    if (!/^\d{2}:\d{2}$/.test(timeVal)) return;
    const next = { ...settings, dailyReminderTime: timeVal };
    onUpdateSettings(next);
    if (next.dailyReminderEnabled) {
      const res = await syncDailyReminder(next, false);
      setReminderStatus(res.message);
    }
  }

  async function handleSendTestReminder() {
    setTestingReminder(true);
    try {
      const res = await sendTestReminder();
      setReminderStatus(res.message);
    } finally {
      setTestingReminder(false);
    }
  }

  function handleThemeSelect(theme: ThemePreference) {
    onUpdateSettings({ ...settings, theme });
  }

  function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onImportProgress(String(reader.result ?? ''));
      setImportStatus(
        ok ? 'Progres berhasil dipulihkan.' : 'Berkas JSON tidak valid.',
      );
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  return (
    <>
      <dialog
        ref={dialogRef}
        className="modal-dialog"
        {...({ closedby: 'any' } as Record<string, string>)}
        aria-labelledby="settings-title"
        onClose={handleDialogClose}
      >
      <div className="modal-header">
        <h2 id="settings-title" className="modal-title">
          Pengaturan
        </h2>
        <form method="dialog">
          <button
            type="submit"
            className="btn btn-icon"
            aria-label="Tutup pengaturan"
            autoFocus
          >
            <X size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </form>
      </div>

      <div className="modal-body">
        <div className="setting-row">
          <div>
            <div className="setting-label">Tampilan tema</div>
            <div className="setting-desc">
              Saat ini mengikuti {systemDark ? 'gelap' : 'terang'} sistem
            </div>
          </div>
          <div className="segmented" role="group" aria-label="Pilih tema warna">
            {(
              [
                ['system', `Sistem (${systemDark ? 'Gelap' : 'Terang'})`],
                ['light', 'Terang'],
                ['dark', 'Gelap'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                aria-pressed={settings.theme === val}
                className="segmented-btn"
                onClick={() => handleThemeSelect(val)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="setting-row">
          <div>
            <div className="setting-label">Target XP harian</div>
            <div className="setting-desc">
              Sasaran belajar per hari di jalur belajar dan profil
            </div>
          </div>
          <div className="segmented" role="group" aria-label="Pilih target XP harian">
            {[30, 50, 100].map((goal) => (
              <button
                key={goal}
                type="button"
                aria-pressed={settings.dailyGoalXp === goal}
                className="segmented-btn"
                onClick={() =>
                  onUpdateSettings({ ...settings, dailyGoalXp: goal })
                }
              >
                {goal} XP
              </button>
            ))}
          </div>
        </div>

        <label className="setting-row" style={{ cursor: 'pointer' }}>
          <div>
            <div className="setting-label">Tampilkan furigana</div>
            <div className="setting-desc">
              Cara baca hiragana di atas kanji pada kalimat Jepang
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.showFurigana}
            onChange={(e) =>
              onUpdateSettings({ ...settings, showFurigana: e.target.checked })
            }
          />
        </label>

        <label className="setting-row" style={{ cursor: 'pointer' }}>
          <div>
            <div className="setting-label">Putar audio otomatis</div>
            <div className="setting-desc">
              Langsung memutar klip suara saat membuka materi bunpou
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.autoPlayAudio}
            onChange={(e) =>
              onUpdateSettings({ ...settings, autoPlayAudio: e.target.checked })
            }
          />
        </label>

        <div className="setting-section-block">
          <label className="setting-row" style={{ cursor: 'pointer' }}>
            <div>
              <div className="setting-label">Pemberitahuan belajar harian</div>
              <div className="setting-desc">
                Pengingat rutin setiap hari untuk mengulas Daily Flashcard
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.dailyReminderEnabled}
              onChange={(e) => void handleToggleReminder(e.target.checked)}
            />
          </label>

          <div className="reminder-controls-row">
            <label className="reminder-time-field">
              <span className="setting-desc">Jam pengingat</span>
              <input
                type="time"
                className="time-input mono tabular"
                value={settings.dailyReminderTime}
                aria-label="Jam pengingat belajar harian"
                onChange={(e) => void handleChangeReminderTime(e.target.value)}
              />
            </label>

            <button
              type="button"
              className="btn btn-sm"
              disabled={testingReminder}
              onClick={() => void handleSendTestReminder()}
            >
              <Bell size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>{testingReminder ? 'Mengirim...' : 'Uji notifikasi'}</span>
            </button>
          </div>

          {reminderStatus && (
            <div className="setting-status-note" role="status">
              {reminderStatus}
            </div>
          )}
        </div>

        <div className="setting-section-block">
          <div className="setting-row">
            <div>
              <div className="setting-label">Cadangan progres</div>
              <div className="setting-desc">
                Ekspor atau impor riwayat XP, pelajaran, dan SRS
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={onExportProgress}
              >
                <Download size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Ekspor</span>
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Impor</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                hidden
                onChange={handleImportFile}
              />
            </div>
          </div>
          {importStatus && (
            <div className="setting-status-note" role="status">
              {importStatus}
            </div>
          )}
        </div>

        <div className="setting-section-block">
          <div className="setting-row">
            <div>
              <div className="setting-label">Hapus progres belajar</div>
              <div className="setting-desc">
                Mengatur ulang seluruh status penguasaan, XP, dan SRS
              </div>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setConfirmResetOpen(true)}
            >
              Reset progres
            </button>
          </div>
        </div>
      </div>
    </dialog>

    <ConfirmDialog
      open={confirmResetOpen}
      title="Hapus semua progres belajar?"
      description="Semua status mark, XP, catatan pribadi, riwayat Daily Flashcard, dan profil flashcard di perangkat ini akan dihapus permanen."
      confirmLabel="Hapus permanen"
      cancelLabel="Batal"
      tone="danger"
      onCancel={() => setConfirmResetOpen(false)}
      onConfirm={() => {
        setConfirmResetOpen(false);
        onResetProgress();
      }}
    />
    </>
  );
}
