import { useEffect, useRef, useState } from 'react';
import { BookOpen, Info, Layers, Sparkles, X } from 'lucide-react';
import { attachClosedByFallback } from '../lib/dialog';

interface VerbInfoDialogProps {
  open: boolean;
  onClose: () => void;
}

type InfoTab = 'groups' | 'badges' | 'layers';

export function VerbInfoDialog({ open, onClose }: VerbInfoDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<InfoTab>('groups');

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    return attachClosedByFallback(dlg);
  }, []);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      dlg.showModal();
    } else if (!open && dlg.open) {
      dlg.close();
    }
  }, [open]);

  function handleDialogClose() {
    if (dialogRef.current) dialogRef.current.returnValue = '';
    if (open) onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog verb-info-dialog"
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby="verb-info-dialog-title"
      onClose={handleDialogClose}
    >
      <div className="modal-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="note-dialog-icon" aria-hidden="true">
            <Info size={17} strokeWidth={2} />
          </span>
          <div>
            <h2 id="verb-info-dialog-title" className="modal-title">
              Panduan Kelompok &amp; Perubahan Kata Kerja
            </h2>
            <p className="verb-dialog-sub">
              Ringkasan fungsi kelompok, label khusus, kategori bentuk, dan lapisan konjugasi
            </p>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-icon"
          aria-label="Tutup panduan kata kerja"
          onClick={onClose}
        >
          <X size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      <div className="modal-body verb-info-body">
        <div
          className="verb-mode-tabs verb-info-tabs"
          role="tablist"
          aria-label="Topik panduan kata kerja"
        >
          <button
            type="button"
            role="tab"
            id="info-tab-groups"
            aria-selected={tab === 'groups'}
            className="verb-mode-tab"
            onClick={() => setTab('groups')}
          >
            <BookOpen size={14} aria-hidden="true" />
            <span>Kelompok</span>
          </button>
          <button
            type="button"
            role="tab"
            id="info-tab-badges"
            aria-selected={tab === 'badges'}
            className="verb-mode-tab"
            onClick={() => setTab('badges')}
          >
            <Sparkles size={14} aria-hidden="true" />
            <span>Label &amp; Pengecualian</span>
          </button>
          <button
            type="button"
            role="tab"
            id="info-tab-layers"
            aria-selected={tab === 'layers'}
            className="verb-mode-tab"
            onClick={() => setTab('layers')}
          >
            <Layers size={14} aria-hidden="true" />
            <span>Bentuk &amp; Lapis</span>
          </button>
        </div>

        {tab === 'groups' && (
          <div className="verb-info-list" role="tabpanel" aria-labelledby="info-tab-groups">
            <article className="verb-info-card">
              <div className="verb-info-card-head">
                <strong>Godan (五段 / Kelompok 1)</strong>
                <span className="verb-badge">Akhiran う く ぐ す つ ぬ ぶ む る</span>
              </div>
              <p>
                Berubah di seluruh 5 baris vokal (a–i–u–e–o). Contoh: <span className="jp">待つ → 待たない / 待ちます / 待って / 待てる / 待とう</span>. Akhiran <span className="jp">う</span> menjadi <span className="jp">わ</span> pada bentuk <span className="jp">ない</span> (<span className="jp">買う → 買わない</span>).
              </p>
            </article>

            <article className="verb-info-card">
              <div className="verb-info-card-head">
                <strong>Ichidan (一段 / Kelompok 2)</strong>
                <span className="verb-badge">Akhiran -いる / -える</span>
              </div>
              <p>
                Tinggal membuang <span className="jp">る</span> lalu menempelkan akhiran baru. Contoh: <span className="jp">食べる → 食べない / 食べます / 食べて / 食べられる / 食べさせる</span>.
              </p>
            </article>

            <article className="verb-info-card">
              <div className="verb-info-card-head">
                <strong>Suru (〜する / Kelompok 3)</strong>
                <span className="verb-badge">する &amp; Kango+する</span>
              </div>
              <p>
                Kata kerja tak beraturan <span className="jp">する</span> dan gabungannya (<span className="jp">勉強する, 把握する</span>). Berubah menjadi <span className="jp">しない / します / して / できる</span> (potensial) / <span className="jp">させる</span> (kausatif) / <span className="jp">せず</span> (klasik).
              </p>
            </article>

            <article className="verb-info-card">
              <div className="verb-info-card-head">
                <strong>Kuru (来る / Kelompok 3)</strong>
                <span className="verb-badge">来る &amp; 〜て来る</span>
              </div>
              <p>
                Kanji <span className="jp">来</span> tetap, namun pelafalannya berganti antara <span className="jp">く・き・こ</span>: <span className="jp">来る (くる) → 来ます (きます) → 来ない (こない) → 来られる (こられる)</span>.
              </p>
            </article>
          </div>
        )}

        {tab === 'badges' && (
          <div className="verb-info-list" role="tabpanel" aria-labelledby="info-tab-badges">
            <article className="verb-info-card">
              <div className="verb-info-card-head">
                <span className="verb-badge is-warn">mirip 2 / Godan mirip Ichidan</span>
                <span className="verb-badge">帰る・入る・走る・遮る</span>
              </div>
              <p>
                Berakhiran <span className="jp">-いる / -える</span> seperti Ichidan, tetapi <strong>tetap dikonjugasikan sebagai Godan</strong>: <span className="jp">帰る → 帰らない / 帰って</span> (bukan <span className="jp">帰ない</span>).
              </p>
            </article>

            <article className="verb-info-card">
              <div className="verb-info-card-head">
                <span className="verb-badge is-accent">khusus / Pengecualian</span>
                <span className="verb-badge">行く・ある・問う・請う・Sopan・くれる</span>
              </div>
              <p>
                • <span className="jp">行く</span>: bentuk て/た memakai <span className="jp">っ</span> (<span className="jp">行って / 行った</span>).<br />
                • <span className="jp">ある</span>: bentuk negatif menjadi <span className="jp">ない</span> (bukan <span className="jp">あらない</span>).<br />
                • <span className="jp">問う / 請う</span>: bentuk て/た menjadi <span className="jp">問うて / 請うた</span>.<br />
                • <span className="jp">いらっしゃる・くださる・おっしゃる・なさる・ござる</span>: bentuk ます/perintah menjadi <span className="jp">〜います / 〜い</span>.<br />
                • <span className="jp">くれる</span>: bentuk perintahnya <span className="jp">くれ</span>.
              </p>
            </article>

            <article className="verb-info-card">
              <div className="verb-info-card-head">
                <strong>Transitif vs Intransitif</strong>
                <span className="verb-badge">他動詞 / 自動詞</span>
              </div>
              <p>
                Kata kerja <strong>Transitif</strong> butuh objek (mis. <span className="jp">開ける</span> = membuka) dan dapat memakai bentuk <span className="jp">〜てある</span> (hasil yang sengaja disiapkan). Kata kerja <strong>Intransitif</strong> tidak memakai <span className="jp">〜てある</span>.
              </p>
            </article>
          </div>
        )}

        {tab === 'layers' && (
          <div className="verb-info-list" role="tabpanel" aria-labelledby="info-tab-layers">
            <article className="verb-info-card">
              <div className="verb-info-card-head">
                <strong>Kategori Bentuk</strong>
              </div>
              <p>
                • <strong>Dasar</strong>: kamus, <span className="jp">ます, ない, た, て, ば, たら</span>, volitional, perintah, larangan, <span className="jp">ず</span>.<br />
                • <strong>Diatesis</strong>: potensial (bisa), pasif (di-), kausatif (membuat/menyuruh), kausatif-pasif (dipaksa).<br />
                • <strong>Lanjutan</strong>: aspek (<span className="jp">ている・ておく・てみる</span>), keinginan (<span className="jp">たい</span>), tingkat (<span className="jp">すぎる・やすい</span>), dugaan (<span className="jp">そう・はず・らしい</span>).<br />
                • <strong>Keigo</strong>: <em>Sonkeigo</em> (menghormati lawan bicara) &amp; <em>Kenjougo</em> (merendahkan diri).
              </p>
            </article>

            <article className="verb-info-card">
              <div className="verb-info-card-head">
                <strong>Bentuk Bertumpuk (1–4 Lapis)</strong>
                <span className="verb-layer-pill is-l4">Contoh 4 lapis</span>
              </div>
              <p>
                Setiap imbuhan menghasilkan jenis kata baru (mis. kausatif → Ichidan, <span className="jp">たい</span> → kata sifat-i) yang bisa disambung lagi hingga maksimal 4 lapis:<br />
                <span className="jp">待つ</span> → <span className="jp">待たせる</span> (1: kausatif) → <span className="jp">待たせたい</span> (2: ingin) → <span className="jp">待たせたくない</span> (3: tidak) → <strong><span className="jp">待たせたくなくて</span></strong> (4: karena tidak ingin membuat menunggu).
              </p>
            </article>
          </div>
        )}
      </div>
    </dialog>
  );
}
