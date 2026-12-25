import type { ReactNode } from 'react';
import {
  BarChart3,
  Compass,
  Home,
  Library,
  ListPlus,
  Plus,
  User,
} from 'lucide-react';
import type { AppRoute } from '../types/vault';
import { PWAInstallButton } from './PWAInstallButton';
import { UserAvatar } from './UserAvatar';

interface AppShellProps {
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  totalSaved: number;
  watchingCount: number;
  totalHours: number;
  ownerName: string;
  avatarUrl: string;
  showFab?: boolean;
  hideNav?: boolean;
  children: ReactNode;
}

const NAV_ITEMS: Array<{ id: AppRoute; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'explore', label: 'Explore', icon: Compass },
  { id: 'library', label: 'Library', icon: Library },
  { id: 'stats', label: 'Stats', icon: BarChart3 },
  { id: 'profile', label: 'Profile', icon: User },
];

export function WatchVaultLogo() {
  return (
    <div className="w-9 h-9 rounded-lg bg-electric-purple flex items-center justify-center text-white shrink-0">
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="3" y="4" width="18" height="16" rx="3" stroke="currentColor" strokeWidth="2" />
        <path d="M10 9.5L15 12L10 14.5V9.5Z" fill="currentColor" />
      </svg>
    </div>
  );
}

export function AppShell({
  route,
  onNavigate,
  totalSaved,
  watchingCount,
  totalHours,
  ownerName,
  avatarUrl,
  showFab = true,
  hideNav = false,
  children,
}: AppShellProps) {
  return (
    <div className="min-h-screen w-full bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface flex">
      {/* Desktop Left Sidebar Navigation (md+) */}
      {!hideNav && (
        <aside className="hidden md:flex md:w-60 lg:w-64 shrink-0 flex-col justify-between sticky top-0 h-screen bg-light-surface-container-low dark:bg-dark-surface-container-low border-r border-light-outline-variant dark:border-dark-outline-variant p-4">
          <div className="flex flex-col gap-6">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="flex items-center gap-3 text-left rounded-lg p-1.5 hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer"
            >
              <WatchVaultLogo />
              <div className="flex flex-col min-w-0">
                <span className="font-display text-lg font-bold leading-none text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
                  WatchVault
                </span>
                <span className="mt-1 font-mono text-[11px] font-medium text-completed-green-light dark:text-completed-green whitespace-nowrap">
                  Local Vault · Synced
                </span>
              </div>
            </button>

            <nav aria-label="Sidebar navigation" className="flex flex-col gap-1">
              {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
                const active = route === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onNavigate(id)}
                    aria-current={active ? 'page' : undefined}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-electric-purple text-white'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`}
                  >
                    <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={active ? 2.4 : 1.9} aria-hidden="true" />
                    <span>{label}</span>
                    {id === 'library' && watchingCount > 0 && (
                      <span
                        className={`ml-auto font-mono text-xs tabular-nums ${
                          active ? 'text-white/90' : 'text-cyan-accent-light dark:text-cyan-accent'
                        }`}
                      >
                        {watchingCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="pt-4 border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-2">
              <button
                type="button"
                onClick={() => onNavigate('add-custom')}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-electric-purple text-white text-sm font-semibold hover:bg-electric-purple-hover active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add Custom Title</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('import-playlist')}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant text-sm font-semibold hover:border-electric-purple transition-colors cursor-pointer whitespace-nowrap"
              >
                <ListPlus className="w-4 h-4 text-cyan-accent-light dark:text-cyan-accent" aria-hidden="true" />
                <span>Import Playlist</span>
              </button>
              <PWAInstallButton variant="button" />
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="flex items-center gap-3 p-2.5 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant hover:border-electric-purple transition-colors text-left cursor-pointer"
          >
            <UserAvatar
              src={avatarUrl}
              alt={`${ownerName} profile photo`}
              className="w-9 h-9 rounded-full shrink-0 border border-light-outline dark:border-dark-outline"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                {ownerName}
              </p>
              <p className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums truncate">
                {totalSaved} saved · {totalHours}h
              </p>
            </div>
          </button>
        </aside>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col relative">
        <div
          className={`w-full mx-auto flex-1 ${
            hideNav ? 'max-w-2xl pb-28' : 'max-w-6xl pb-24 md:pb-12'
          }`}
        >
          {children}
        </div>

        {/* Mobile Floating Add Custom Content Button */}
        {showFab && !hideNav && (
          <button
            type="button"
            onClick={() => onNavigate('add-custom')}
            aria-label="Add custom title to library"
            className="md:hidden fixed bottom-20 right-4 z-30 w-14 h-14 rounded-full bg-electric-purple text-white flex items-center justify-center border border-white/15 hover:bg-electric-purple-hover active:scale-95 transition-transform shadow-lg shadow-black/25 cursor-pointer"
          >
            <Plus className="w-6 h-6" strokeWidth={2.4} aria-hidden="true" />
          </button>
        )}

        {/* Mobile 5-Tab Bottom Navigation Bar */}
        {!hideNav && (
          <nav
            aria-label="Primary navigation"
            className="md:hidden fixed bottom-0 left-0 right-0 z-20 bg-light-surface-container-low/95 dark:bg-dark-surface-container-low/95 backdrop-blur-md border-t border-light-outline-variant dark:border-dark-outline-variant px-2 py-2"
          >
            <ul className="grid grid-cols-5 items-center">
              {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
                const active = route === id;
                return (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => onNavigate(id)}
                      aria-current={active ? 'page' : undefined}
                      className={`w-full min-h-[44px] flex flex-col items-center justify-center gap-1 rounded-lg transition-colors cursor-pointer ${
                        active
                          ? 'text-light-primary dark:text-dark-primary'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                      }`}
                    >
                      <Icon className="w-5 h-5" strokeWidth={active ? 2.5 : 1.8} aria-hidden="true" />
                      <span className="text-[11px] font-semibold leading-none whitespace-nowrap">{label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}
      </div>
    </div>
  );
}
