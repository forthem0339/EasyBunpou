import {
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Flame,
  GitMerge,
  Layers,
  Map as MapIcon,
  Network,
  Repeat2,
  Settings,
  Target,
  Zap,
} from 'lucide-react';
import type { AppViewId, LevelId } from '../types/bunpou';
import { KuroLogo } from './KuroLogo';

export type AppView = AppViewId;

interface SidebarProps {
  activeView: AppView;
  activeLevel: LevelId;
  dueCount: number;
  streakDays: number;
  xpTotal: number;
  canGoBack: boolean;
  onSelectView: (view: AppView) => void;
  onOpenLevelCatalog: (level: LevelId) => void;
  onBack: () => void;
  onOpenSettings: () => void;
}

const NAV_ITEMS: {
  id: AppView;
  label: string;
  mobileLabel: string;
  icon: typeof MapIcon;
}[] = [
  { id: 'learn', label: 'Belajar', mobileLabel: 'Belajar', icon: MapIcon },
  { id: 'flashcard', label: 'Flashcard', mobileLabel: 'Kartu', icon: Layers },
  { id: 'catalog', label: 'Katalog', mobileLabel: 'Katalog', icon: BookOpen },
  { id: 'mindmap', label: 'Pembeda', mobileLabel: 'Pembeda', icon: Network },
  { id: 'n3-map', label: 'Peta N3', mobileLabel: 'Peta N3', icon: GitMerge },
  { id: 'priority', label: 'JLPT Priority', mobileLabel: 'Prioritas', icon: Target },
  { id: 'verbs', label: 'Kata Kerja', mobileLabel: 'K. Kerja', icon: Repeat2 },
  { id: 'profile', label: 'Profil', mobileLabel: 'Profil', icon: BarChart3 },
];

export function Sidebar({
  activeView,
  activeLevel,
  dueCount,
  streakDays,
  xpTotal,
  canGoBack,
  onSelectView,
  onOpenLevelCatalog,
  onBack,
  onOpenSettings,
}: SidebarProps) {
  return (
    <>
      {/* Desktop & Landscape Tablet Full Sidebar (>= 1024px) */}
      <aside className="sidebar-desktop" aria-label="Navigasi utama">
        <div className="sidebar-brand">
          <button
            type="button"
            className="brand-link"
            onClick={() => onSelectView('learn')}
          >
            <KuroLogo size={30} />
            <span className="brand-name">EasyBunpou</span>
          </button>

          <button
            type="button"
            className="hud-pill is-level header-level-jump"
            title={`Buka katalog bunpou ${activeLevel}`}
            aria-label={`Buka katalog bunpou level ${activeLevel}`}
            onClick={() => onOpenLevelCatalog(activeLevel)}
          >
            <span>{activeLevel}</span>
            <ArrowUpRight size={13} strokeWidth={2.2} aria-hidden="true" />
          </button>
        </div>

        <ul className="nav-list">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <li key={id}>
              <button
                type="button"
                className="nav-btn"
                aria-current={activeView === id ? 'page' : undefined}
                onClick={() => onSelectView(id)}
              >
                <span className="nav-icon-box" aria-hidden="true">
                  <Icon size={18} strokeWidth={1.75} />
                </span>
                <span className="nav-label">{label}</span>
                {id === 'flashcard' && dueCount > 0 && (
                  <span className="nav-count">{dueCount}</span>
                )}
              </button>
            </li>
          ))}
        </ul>

        <div className="sidebar-footer">
          <div className="sidebar-mini-stats" aria-label="Ringkasan aktivitas">
            <span className="hud-pill is-streak">
              <Flame size={14} strokeWidth={1.9} aria-hidden="true" />
              <span>{streakDays}</span>
            </span>
            <span className="hud-pill is-xp">
              <Zap size={14} strokeWidth={1.9} aria-hidden="true" />
              <span>{xpTotal}</span>
            </span>
          </div>
          <button type="button" className="nav-btn" onClick={onOpenSettings}>
            <span className="nav-icon-box" aria-hidden="true">
              <Settings size={18} strokeWidth={1.75} />
            </span>
            <span className="nav-label">Pengaturan</span>
          </button>
        </div>
      </aside>

      {/* Tablet Portrait & Medium-Width Navigation Rail (640px - 1023px) */}
      <aside className="tablet-rail" aria-label="Navigasi tablet">
        <button
          type="button"
          className="brand-icon-btn"
          aria-label="EasyBunpou Beranda"
          onClick={() => onSelectView('learn')}
        >
          <KuroLogo size={40} />
        </button>

        {canGoBack && (
          <button
            type="button"
            className="btn btn-icon"
            aria-label="Kembali ke halaman sebelumnya"
            onClick={onBack}
          >
            <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          className="hud-pill is-level rail-level-btn"
          title={`Buka katalog bunpou ${activeLevel}`}
          aria-label={`Buka katalog bunpou level ${activeLevel}`}
          onClick={() => onOpenLevelCatalog(activeLevel)}
        >
          <span>{activeLevel}</span>
          <ArrowUpRight size={12} strokeWidth={2.2} aria-hidden="true" />
        </button>

        <ul className="rail-nav-list">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <li key={id}>
              <button
                type="button"
                className="rail-tab"
                aria-current={activeView === id ? 'page' : undefined}
                onClick={() => onSelectView(id)}
              >
                <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                <span>{label}</span>
              </button>
            </li>
          ))}
        </ul>

        <div className="rail-footer">
          <span className="rail-stat-pill is-streak" aria-label={`Beruntun ${streakDays} hari`}>
            <Flame size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>{streakDays}</span>
          </span>
          <button
            type="button"
            className="btn btn-icon"
            aria-label="Pengaturan"
            onClick={onOpenSettings}
          >
            <Settings size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </aside>

      {/* Phone Top HUD (< 640px) */}
      <header className="mobile-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {canGoBack ? (
            <button
              type="button"
              className="btn btn-icon mobile-back-btn"
              aria-label="Kembali ke halaman sebelumnya"
              onClick={onBack}
            >
              <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              className="brand-icon-btn"
              aria-label="EasyBunpou"
              onClick={() => onSelectView('learn')}
            >
              <KuroLogo size={32} />
            </button>
          )}

          <button
            type="button"
            className="hud-pill is-level header-level-jump"
            aria-label={`Buka katalog bunpou level ${activeLevel}`}
            onClick={() => onOpenLevelCatalog(activeLevel)}
          >
            <span>{activeLevel}</span>
            <ArrowUpRight size={12} strokeWidth={2.2} aria-hidden="true" />
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span className="hud-pill is-streak" aria-label={`Beruntun ${streakDays} hari`}>
            <Flame size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>{streakDays}</span>
          </span>
          <span className="hud-pill is-xp" aria-label={`Total ${xpTotal} XP`}>
            <Zap size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>{xpTotal}</span>
          </span>
        </div>

        <button
          type="button"
          className="btn btn-icon"
          aria-label="Pengaturan"
          onClick={onOpenSettings}
        >
          <Settings size={18} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </header>

      {/* Phone Bottom Tab Bar (< 640px) */}
      <nav className="mobile-bottom-nav" aria-label="Navigasi bawah">
        {NAV_ITEMS.map(({ id, mobileLabel, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className="bottom-tab"
            aria-current={activeView === id ? 'page' : undefined}
            onClick={() => onSelectView(id)}
          >
            <Icon size={19} strokeWidth={1.75} aria-hidden="true" />
            <span>{mobileLabel}</span>
          </button>
        ))}
      </nav>
    </>
  );
}
