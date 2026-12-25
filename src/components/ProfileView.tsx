import { useRef, useState, type ChangeEvent } from 'react';
import {
  BatteryCharging,
  Bell,
  ChevronRight,
  Cpu,
  Download,
  Globe,
  ListPlus,
  Moon,
  Pencil,
  RefreshCw,
  RotateCcw,
  Sun,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { REGIONS } from '../data/seedData';
import type { VaultPreferences } from '../types/vault';
import { WatchVaultLogo } from './AppShell';
import { PWAInstallButton } from './PWAInstallButton';
import { UserAvatar } from './UserAvatar';

interface ProfileViewProps {
  preferences: VaultPreferences;
  totalSaved: number;
  totalHours: number;
  reminderCount: number;
  estimatedMemoryMb: string;
  onUpdatePreferences: (patch: Partial<VaultPreferences>) => void;
  onOpenImportPlaylist: () => void;
  onExportJson: () => void;
  onExportCsv: () => void;
  onSyncNow: () => void;
  onResetVault: () => void;
  onShowToast?: (message: string, tone?: 'success' | 'info' | 'warning') => void;
}

export function ProfileView({
  preferences,
  totalSaved,
  totalHours,
  reminderCount,
  estimatedMemoryMb,
  onUpdatePreferences,
  onOpenImportPlaylist,
  onExportJson,
  onExportCsv,
  onSyncNow,
  onResetVault,
  onShowToast,
}: ProfileViewProps) {
  const [showRegionModal, setShowRegionModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [nameDraft, setNameDraft] = useState(preferences.vaultOwnerName);
  const [avatarDraft, setAvatarDraft] = useState(preferences.avatarUrl);
  const [photoError, setPhotoError] = useState('');
  const [justSynced, setJustSynced] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const openEditProfile = () => {
    setNameDraft(preferences.vaultOwnerName);
    setAvatarDraft(preferences.avatarUrl);
    setPhotoError('');
    setShowEditProfile(true);
  };

  const handlePhotoChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPhotoError('Please choose an image file.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setPhotoError('Please choose an image smaller than 2 MB.');
      return;
    }
    setPhotoError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatarDraft(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSaveProfile = () => {
    const clean = nameDraft.trim();
    if (!clean) return;
    onUpdatePreferences({ vaultOwnerName: clean, avatarUrl: avatarDraft });
    setShowEditProfile(false);
    onShowToast?.('Profile updated', 'success');
  };

  const handleSyncClick = () => {
    onSyncNow();
    setJustSynced(true);
    window.setTimeout(() => setJustSynced(false), 3000);
  };

  const hoursSinceSync = Math.max(
    0,
    Math.floor((Date.now() - new Date(preferences.lastSyncedAt).getTime()) / (1000 * 60 * 60))
  );
  const nextInHours = Math.max(1, 48 - hoursSinceSync);

  const displayName = preferences.vaultOwnerName.trim() || 'Vault Owner';

  return (
    <div className="flex flex-col gap-6">
      <header className="px-4 md:px-8 pt-5 md:pt-7 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 md:hidden">
          <WatchVaultLogo />
          <div className="flex flex-col">
            <span className="font-display text-lg font-bold leading-none text-light-on-surface dark:text-dark-on-surface">
              WatchVault
            </span>
            <span className="mt-0.5 font-mono text-[11px] text-completed-green-light dark:text-completed-green">
              Local Vault · Synced
            </span>
          </div>
        </div>

        <div className="hidden md:block">
          <h1 className="font-display text-3xl font-bold text-light-on-surface dark:text-dark-on-surface">
            Profile &amp; Vault Settings
          </h1>
          <p className="mt-1 text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            No login required. Everything stays privately stored on your device.
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-xs font-mono text-light-on-surface dark:text-dark-on-surface tabular-nums">
          <Bell className="w-3.5 h-3.5 text-cyan-accent-light dark:text-cyan-accent" aria-hidden="true" />
          <span>{reminderCount} alert{reminderCount === 1 ? '' : 's'}</span>
        </div>
      </header>

      <main className="px-4 md:px-8 flex flex-col gap-6 max-w-3xl">
        {/* Compact Local Identity Card */}
        <section className="p-5 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex items-center gap-4">
          <button
            type="button"
            onClick={openEditProfile}
            aria-label="Edit profile photo and name"
            className="shrink-0 rounded-full cursor-pointer focus:outline-none focus:ring-2 focus:ring-electric-purple"
          >
            <UserAvatar
              src={preferences.avatarUrl}
              alt={`${displayName} profile photo`}
              className="w-16 h-16 rounded-full border-2 border-light-outline dark:border-dark-outline"
            />
          </button>
          <div className="flex-1 min-w-0 flex flex-col gap-1">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={openEditProfile}
                className="font-display text-xl font-semibold text-light-on-surface dark:text-dark-on-surface truncate text-left hover:underline cursor-pointer"
              >
                {displayName}
              </button>
              <button
                type="button"
                onClick={openEditProfile}
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant text-xs font-semibold text-light-on-surface dark:text-dark-on-surface hover:border-electric-purple transition-colors cursor-pointer whitespace-nowrap"
              >
                <Pencil className="w-3.5 h-3.5 text-cyan-accent-light dark:text-cyan-accent" aria-hidden="true" />
                <span>Edit Profile</span>
              </button>
            </div>
            <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              No login required · Saved on device
            </p>
            <p className="font-mono text-xs text-cyan-accent-light dark:text-cyan-accent tabular-nums">
              {totalSaved} titles · {totalHours}h watched
            </p>
          </div>
        </section>

        {/* Preferences & Vault */}
        <section aria-labelledby="heading-vault-settings" className="flex flex-col gap-2.5">
          <h2
            id="heading-vault-settings"
            className="text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant px-1"
          >
            Preferences &amp; Vault
          </h2>

          <div className="rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant divide-y divide-light-outline-variant dark:divide-dark-outline-variant overflow-hidden">
            {/* Dark / Light Mode Toggle */}
            <div className="px-4 py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                {preferences.darkMode ? (
                  <Moon className="w-5 h-5 text-cyan-accent shrink-0" aria-hidden="true" />
                ) : (
                  <Sun className="w-5 h-5 text-cyan-accent-light shrink-0" aria-hidden="true" />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-light-on-surface dark:text-dark-on-surface">
                    Dark Theme
                  </p>
                  <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {preferences.darkMode ? 'Obsidian dark mode active' : 'Crisp light mode active'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={preferences.darkMode}
                aria-label="Toggle dark theme"
                onClick={() => onUpdatePreferences({ darkMode: !preferences.darkMode })}
                className={`w-12 h-7 rounded-full p-1 flex items-center transition-colors shrink-0 cursor-pointer ${
                  preferences.darkMode
                    ? 'bg-electric-purple justify-end'
                    : 'bg-light-outline dark:bg-dark-outline justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white" />
              </button>
            </div>

            {/* Import Playlist */}
            <button
              type="button"
              onClick={onOpenImportPlaylist}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-light-surface-container-high/60 dark:hover:bg-dark-surface-container-high/60 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <ListPlus className="w-5 h-5 text-cyan-accent-light dark:text-cyan-accent shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-light-on-surface dark:text-dark-on-surface">
                    Import Playlist
                  </p>
                  <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                    Netflix, Prime, ZEE5, JioHotstar, YouTube
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0" aria-hidden="true" />
            </button>

            {/* Streaming Region */}
            <button
              type="button"
              onClick={() => setShowRegionModal(true)}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-light-surface-container-high/60 dark:hover:bg-dark-surface-container-high/60 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <Globe className="w-5 h-5 text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-light-on-surface dark:text-dark-on-surface">
                    Streaming Region
                  </p>
                  <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {preferences.streamingRegion}
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0" aria-hidden="true" />
            </button>

            {/* Export Library */}
            <button
              type="button"
              onClick={() => setShowExportModal(true)}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-light-surface-container-high/60 dark:hover:bg-dark-surface-container-high/60 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <Download className="w-5 h-5 text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-light-on-surface dark:text-dark-on-surface">
                    Export Library
                  </p>
                  <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    JSON or CSV backup
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0" aria-hidden="true" />
            </button>

            {/* Install App (PWA) */}
            <PWAInstallButton variant="row" />
          </div>
        </section>

        {/* Device Memory & Battery Optimization */}
        <section aria-labelledby="heading-device-perf" className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between px-1 gap-2">
            <h2
              id="heading-device-perf"
              className="text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant"
            >
              Device &amp; Battery
            </h2>
            <span className="font-mono text-xs text-completed-green-light dark:text-completed-green tabular-nums">
              {preferences.lowRamLiteMode ? '12.0' : estimatedMemoryMb} MB · 0 idle wakeups
            </span>
          </div>

          <div className="rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant divide-y divide-light-outline-variant dark:divide-dark-outline-variant overflow-hidden">
            {/* Low-RAM Lite Mode */}
            <div className="px-4 py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <Cpu className="w-5 h-5 text-cyan-accent-light dark:text-cyan-accent shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-light-on-surface dark:text-dark-on-surface">
                    Low-RAM Lite Mode
                  </p>
                  <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {preferences.lowRamLiteMode
                      ? 'Active · 12 MB cache cap, zero motion'
                      : 'Caps poster cache & pauses motion'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={preferences.lowRamLiteMode}
                aria-label="Toggle Low-RAM Lite Mode"
                onClick={() => onUpdatePreferences({ lowRamLiteMode: !preferences.lowRamLiteMode })}
                className={`w-12 h-7 rounded-full p-1 flex items-center transition-colors shrink-0 cursor-pointer ${
                  preferences.lowRamLiteMode
                    ? 'bg-electric-purple justify-end'
                    : 'bg-light-outline dark:bg-dark-outline justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white" />
              </button>
            </div>

            {/* Battery-Smart Sync */}
            <div className="px-4 py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <BatteryCharging className="w-5 h-5 text-completed-green-light dark:text-completed-green shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-light-on-surface dark:text-dark-on-surface">
                    Battery-Smart Sync
                  </p>
                  <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {preferences.batterySmartSync
                      ? 'Batched writes · No background polling'
                      : 'Immediate writes on every tick'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={preferences.batterySmartSync}
                aria-label="Toggle Battery-Smart Sync"
                onClick={() => onUpdatePreferences({ batterySmartSync: !preferences.batterySmartSync })}
                className={`w-12 h-7 rounded-full p-1 flex items-center transition-colors shrink-0 cursor-pointer ${
                  preferences.batterySmartSync
                    ? 'bg-electric-purple justify-end'
                    : 'bg-light-outline dark:bg-dark-outline justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white" />
              </button>
            </div>

            {/* Catalog Auto-Update */}
            <div className="px-4 py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <RefreshCw className="w-5 h-5 text-light-primary dark:text-dark-primary shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-light-on-surface dark:text-dark-on-surface">
                    Catalog Auto-Update
                  </p>
                  <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {justSynced
                      ? 'Synced just now · Next in 48h'
                      : `Every 2 days (48h) · Next in ${nextInHours}h`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleSyncClick}
                className="shrink-0 px-3 py-1.5 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary border border-light-outline-variant dark:border-dark-outline-variant text-xs font-semibold hover:border-electric-purple transition-colors cursor-pointer whitespace-nowrap"
              >
                {justSynced ? 'Synced' : 'Sync Now'}
              </button>
            </div>

            {/* Reset Demo Vault */}
            <button
              type="button"
              onClick={() => setShowResetConfirm(true)}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-light-surface-container-high/60 dark:hover:bg-dark-surface-container-high/60 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <RotateCcw className="w-5 h-5 text-red-500 dark:text-red-400 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-red-600 dark:text-red-400">
                    Clear Vault Library
                  </p>
                  <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Remove all saved titles and start empty
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0" aria-hidden="true" />
            </button>
          </div>
        </section>
      </main>

      {/* Region Selector Modal */}
      {showRegionModal && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/60 backdrop-blur-sm p-0 md:p-4">
          <div className="w-full max-w-sm rounded-t-3xl md:rounded-2xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant overflow-hidden">
            <div className="px-5 py-4 border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold">Streaming Region</h2>
              <button
                type="button"
                onClick={() => setShowRegionModal(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container-high cursor-pointer"
                aria-label="Close region picker"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
              {REGIONS.map((region) => (
                <button
                  key={region}
                  type="button"
                  onClick={() => {
                    onUpdatePreferences({ streamingRegion: region });
                    setShowRegionModal(false);
                  }}
                  className={`w-full px-5 py-3 text-left text-sm flex items-center justify-between hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high cursor-pointer ${
                    preferences.streamingRegion === region
                      ? 'font-semibold text-cyan-accent-light dark:text-cyan-accent'
                      : 'text-light-on-surface dark:text-dark-on-surface'
                  }`}
                >
                  <span>{region}</span>
                  {preferences.streamingRegion === region && (
                    <span className="font-mono text-xs">Active</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Export Modal */}
      {showExportModal && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/60 backdrop-blur-sm p-0 md:p-4">
          <div className="w-full max-w-sm rounded-t-3xl md:rounded-2xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-semibold">Export Library</h2>
                <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Save a local backup of all {totalSaved} titles
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container-high cursor-pointer"
                aria-label="Close export dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  onExportJson();
                  setShowExportModal(false);
                }}
                className="px-4 py-3 rounded-xl bg-electric-purple text-white text-sm font-semibold hover:bg-electric-purple-hover cursor-pointer"
              >
                Download JSON
              </button>
              <button
                type="button"
                onClick={() => {
                  onExportCsv();
                  setShowExportModal(false);
                }}
                className="px-4 py-3 rounded-xl bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant text-sm font-semibold cursor-pointer hover:border-electric-purple"
              >
                Download CSV
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Profile Modal */}
      {showEditProfile && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/60 backdrop-blur-sm p-0 md:p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Edit profile"
            className="w-full max-w-sm rounded-t-3xl md:rounded-2xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-5 flex flex-col gap-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-light-on-surface dark:text-dark-on-surface">
                Edit Profile
              </h2>
              <button
                type="button"
                onClick={() => setShowEditProfile(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container-high cursor-pointer"
                aria-label="Close edit profile dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col items-center gap-3">
              <UserAvatar
                src={avatarDraft}
                alt="Profile picture preview"
                className="w-24 h-24 rounded-full border-2 border-light-outline dark:border-dark-outline"
              />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="hidden"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant text-xs font-semibold text-light-on-surface dark:text-dark-on-surface hover:border-electric-purple transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{avatarDraft ? 'Change Photo' : 'Upload Photo'}</span>
                </button>
                {avatarDraft && (
                  <button
                    type="button"
                    onClick={() => {
                      setAvatarDraft('');
                      setPhotoError('');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant text-xs font-semibold text-red-600 dark:text-red-400 hover:border-red-500 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                )}
              </div>
              {photoError && (
                <p className="text-xs text-red-600 dark:text-red-400">{photoError}</p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="profile-username-input"
                className="text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                Display Name / Username
              </label>
              <input
                id="profile-username-input"
                type="text"
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSaveProfile()}
                placeholder="Enter your name"
                maxLength={40}
                className="w-full px-3.5 py-2.5 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant focus:border-electric-purple text-sm font-medium text-light-on-surface dark:text-dark-on-surface focus:outline-none"
                autoFocus
              />
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowEditProfile(false)}
                className="flex-1 py-2.5 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high text-sm font-semibold text-light-on-surface dark:text-dark-on-surface cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveProfile}
                disabled={!nameDraft.trim()}
                className="flex-1 py-2.5 rounded-lg bg-electric-purple text-white text-sm font-semibold hover:bg-electric-purple-hover disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Confirmation Modal */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/60 backdrop-blur-sm p-0 md:p-4">
          <div className="w-full max-w-sm rounded-t-3xl md:rounded-2xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-5 flex flex-col gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold">Clear Vault Library?</h2>
              <p className="mt-1 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                This removes all saved titles, watch history, and activity from your library. Nothing will be added back automatically.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="flex-1 py-2.5 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetVault();
                  setShowResetConfirm(false);
                }}
                className="flex-1 py-2.5 rounded-lg bg-red-600 text-white text-sm font-semibold hover:bg-red-700 cursor-pointer"
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
