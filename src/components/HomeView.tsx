import { type FormEvent, useMemo, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Circle,
  Clock,
  Compass,
  Dices,
  Play,
  RefreshCw,
  Search,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CATALOG_ITEMS,
  CATEGORY_LABELS,
  COUNTRIES,
  getGreeting,
} from '../data/seedData';
import type {
  AppRoute,
  HomeSectionsConfig,
  MediaItem,
  MoodType,
  TimeBudgetType,
  VaultPreferences,
} from '../types/vault';
import { WatchVaultLogo } from './AppShell';
import { PosterImage } from './PosterImage';
import { UserAvatar } from './UserAvatar';

interface HomeViewProps {
  items: MediaItem[];
  preferences: VaultPreferences;
  stats: {
    totalSaved: number;
    watchingItems: MediaItem[];
    watchLaterItems: MediaItem[];
    watchedItems: MediaItem[];
    upcomingItems: MediaItem[];
    reminderItems: MediaItem[];
    totalHours: number;
    totalEpisodesTicked: number;
  };
  onNavigate: (route: AppRoute) => void;
  onSearchSubmit: (query: string) => void;
  onAdvanceEpisode: (id: string) => void;
  onToggleWatched: (id: string) => void;
  onToggleReminder: (id: string) => void;
  onStartWatching: (id: string) => void;
  onOpenDetail: (item: MediaItem) => void;
  onToggleSection: (section: keyof HomeSectionsConfig) => void;
  onOpenLibraryTab: (tab: 'watched' | 'watch_later' | 'watching') => void;
}

const DISCOVER_TABS = [
  { id: 'all', label: 'All' },
  { id: 'movie', label: 'Movies' },
  { id: 'series', label: 'Scripted' },
  { id: 'anime', label: 'Animated' },
  { id: 'live', label: 'Live' },
  { id: 'podcast', label: 'Podcasts' },
  { id: 'youtube', label: 'YouTube' },
];

const SECTION_LABELS: Array<{ key: keyof HomeSectionsConfig; label: string; desc: string }> = [
  { key: 'continueWatching', label: 'Continue Watching', desc: 'Active series & one-tap Next Ep' },
  { key: 'tonightsPick', label: "Tonight's Pick", desc: 'Mood & time-budget matcher' },
  { key: 'randomWheel', label: 'Random Find Wheel', desc: 'Spin to pick something from your vault' },
  { key: 'vaultStats', label: 'Your Vault Stats', desc: 'Watch time and episode totals' },
  { key: 'recentlyWatched', label: 'Recently Watched', desc: 'Quick-tick completed posters' },
  { key: 'discover', label: 'Discover', desc: 'Browse catalog · Preview & add to library' },
  { key: 'upcoming', label: 'Upcoming Releases', desc: 'Release radar with reminders' },
];

export function HomeView({
  items,
  preferences,
  stats,
  onNavigate,
  onSearchSubmit,
  onAdvanceEpisode,
  onToggleWatched,
  onToggleReminder,
  onStartWatching,
  onOpenDetail,
  onToggleSection,
  onOpenLibraryTab,
}: HomeViewProps) {
  const [searchInput, setSearchInput] = useState('');
  const [pickTime, setPickTime] = useState<TimeBudgetType>('25m');
  const [pickMood, setPickMood] = useState<MoodType>('thrilling');
  const [wheelCat, setWheelCat] = useState<string>('all');
  const [wheelDeg, setWheelDeg] = useState(0);
  const [pickedWheelId, setPickedWheelId] = useState<string>('dune-part-two');
  const [discoverCat, setDiscoverCat] = useState('all');
  const [discoverCountry, setDiscoverCountry] = useState('All Countries');
  const [upcomingFmt, setUpcomingFmt] = useState('all');
  const [showCustomize, setShowCustomize] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  const libraryItems = useMemo(() => items.filter((i) => !i.isUpcoming), [items]);

  // Tonight's Pick matcher pulling dynamically from actual vault items
  const tonightsPick = useMemo(() => {
    const candidates = libraryItems.filter((item) => {
      const timeOk =
        pickTime === '25m'
          ? item.runtimeMinutes <= 35
          : pickTime === '45m'
          ? item.runtimeMinutes > 30 && item.runtimeMinutes <= 75
          : item.runtimeMinutes > 75;
      const moodOk = !item.moods || item.moods.includes(pickMood);
      return timeOk && moodOk;
    });

    if (candidates.length > 0) {
      // Prefer watching or watch_later first
      const prioritized = [...candidates].sort((a, b) => {
        const rank = (s: string) => (s === 'watching' ? 0 : s === 'watch_later' ? 1 : 2);
        return rank(a.status) - rank(b.status);
      });
      return prioritized[0];
    }

    const byTime = libraryItems.find((i) =>
      pickTime === '25m' ? i.runtimeMinutes <= 35 : pickTime === '45m' ? i.runtimeMinutes <= 75 : i.runtimeMinutes > 75
    );
    return byTime || libraryItems[0];
  }, [libraryItems, pickTime, pickMood]);

  // Random Find Wheel pool
  const wheelPool = useMemo(() => {
    if (wheelCat === 'all') return libraryItems;
    return libraryItems.filter((i) => i.category === wheelCat);
  }, [libraryItems, wheelCat]);

  const activeWheelItem = useMemo(() => {
    return (
      wheelPool.find((i) => i.id === pickedWheelId) ||
      libraryItems.find((i) => i.id === pickedWheelId) ||
      wheelPool[0] ||
      libraryItems[0]
    );
  }, [wheelPool, libraryItems, pickedWheelId]);

  const handleSpinWheel = (categoryOverride?: string) => {
    const cat = categoryOverride ?? wheelCat;
    const pool = cat === 'all' ? libraryItems : libraryItems.filter((i) => i.category === cat);
    if (pool.length === 0) return;
    let chosen = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1 && chosen.id === pickedWheelId) {
      chosen = pool[(pool.findIndex((x) => x.id === chosen.id) + 1) % pool.length];
    }
    setWheelDeg((prev) => prev + 360 + 60 + Math.floor(Math.random() * 240));
    setPickedWheelId(chosen.id);
  };

  // Recently Watched strip (mix of watched + top unwatched like Stitch Home)
  const recentlyWatchedStrip = useMemo(() => {
    const watched = stats.watchedItems.slice(0, 4);
    const extra = stats.watchLaterItems.slice(0, 2);
    return [...watched, ...extra];
  }, [stats.watchedItems, stats.watchLaterItems]);

  // Discover reads from read-only CATALOG_ITEMS so browsing never adds items to the user's library
  const savedById = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

  const discoverList = useMemo(() => {
    const browsePool = CATALOG_ITEMS.filter((i) => !i.isUpcoming && i.status !== 'upcoming');
    return browsePool
      .filter((item) => {
        const catOk = discoverCat === 'all' || item.category === discoverCat;
        const countryOk = discoverCountry === 'All Countries' || item.country === discoverCountry;
        return catOk && countryOk;
      })
      .map((item) => savedById.get(item.id) || item);
  }, [discoverCat, discoverCountry, savedById]);

  // Upcoming Releases reads from read-only CATALOG_ITEMS overlaid with user reminder state
  const upcomingList = useMemo(() => {
    const catalogUpcoming = CATALOG_ITEMS.filter((i) => i.isUpcoming || i.status === 'upcoming').map(
      (item) => {
        const saved = savedById.get(item.id);
        return saved ? { ...item, reminderEnabled: Boolean(saved.reminderEnabled) } : item;
      }
    );
    const catalogIds = new Set(catalogUpcoming.map((i) => i.id));
    const userUpcoming = stats.upcomingItems.filter((i) => !catalogIds.has(i.id));
    return [...userUpcoming, ...catalogUpcoming].filter(
      (item) => upcomingFmt === 'all' || item.category === upcomingFmt
    );
  }, [stats.upcomingItems, upcomingFmt, savedById]);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    onSearchSubmit(searchInput.trim());
  };

  const sec = preferences.homeSections;

  return (
    <div className="flex flex-col gap-7 md:gap-8">
      {/* Top App Header */}
      <header className="px-4 md:px-8 pt-5 md:pt-7 pb-1 flex flex-col gap-4">
        {/* Mobile Brand Bar */}
        <div className="flex items-center justify-between gap-2 md:hidden">
          <div className="flex items-center gap-2.5 min-w-0">
            <WatchVaultLogo />
            <div className="flex flex-col min-w-0">
              <span className="font-display text-lg font-bold leading-none text-light-on-surface dark:text-dark-on-surface truncate">
                WatchVault
              </span>
              <span className="mt-0.5 font-mono text-[11px] text-completed-green-light dark:text-completed-green truncate">
                Local Vault · Synced (48h auto)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setShowCustomize(true);
                setShowNotifications(false);
              }}
              aria-label="Customize home sections"
              className="w-10 h-10 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center hover:border-electric-purple transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                setShowNotifications((v) => !v);
                setShowCustomize(false);
              }}
              aria-label="Release alerts"
              className="relative w-10 h-10 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center hover:border-electric-purple transition-colors cursor-pointer"
            >
              <Bell className="w-[18px] h-[18px]" aria-hidden="true" />
              {stats.reminderItems.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-cyan-accent text-[#402D00] text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {stats.reminderItems.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              aria-label="Open profile"
              className="w-10 h-10 rounded-full overflow-hidden border border-light-outline dark:border-dark-outline shrink-0 cursor-pointer"
            >
              <UserAvatar
                src={preferences.avatarUrl}
                alt={`${preferences.vaultOwnerName} profile photo`}
                className="w-full h-full rounded-full"
              />
            </button>
          </div>
        </div>

        {/* Greeting + Desktop Utility Controls */}
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="font-display text-[28px] md:text-[34px] font-bold leading-tight tracking-tight text-light-on-surface dark:text-dark-on-surface text-balance">
              {getGreeting(preferences.vaultOwnerName)}
            </h1>
            <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Search it. Add it. Watch it. Tick it. Remember it.
            </p>
          </div>

          <div className="hidden md:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setShowCustomize(true);
                setShowNotifications(false);
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant text-xs font-semibold hover:border-electric-purple transition-colors cursor-pointer whitespace-nowrap"
            >
              <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              <span>Customize</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowNotifications((v) => !v);
                setShowCustomize(false);
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant text-xs font-semibold hover:border-electric-purple transition-colors cursor-pointer whitespace-nowrap"
            >
              <Bell className="w-4 h-4 text-cyan-accent-light dark:text-cyan-accent" aria-hidden="true" />
              <span>Alerts ({stats.reminderItems.length})</span>
            </button>
          </div>
        </div>

        {/* Universal Search Bar */}
        <form
          onSubmit={handleSearch}
          role="search"
          className="w-full max-w-3xl flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant focus-within:border-electric-purple transition-colors"
        >
          <Search className="w-[18px] h-[18px] text-cyan-accent-light dark:text-cyan-accent shrink-0" aria-hidden="true" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            aria-label="Search movies, anime, series, dramas, or YouTube"
            placeholder="Search movies, anime, dramas, YouTube..."
            className="w-full bg-transparent border-none p-0 text-sm text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:outline-none focus:ring-0"
          />
          <button
            type="submit"
            aria-label="Search all providers"
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-electric-purple text-white hover:bg-electric-purple-hover shrink-0 transition-colors cursor-pointer"
          >
            <Compass className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>
      </header>

      {/* Notifications Popover */}
      {showNotifications && (
        <div className="mx-4 md:mx-8 p-4 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-cyan-accent/60 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-light-on-surface dark:text-dark-on-surface">
              Upcoming Release Alerts
            </h2>
            <button
              type="button"
              onClick={() => setShowNotifications(false)}
              aria-label="Close alerts"
              className="p-1 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {stats.reminderItems.length === 0 ? (
            <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              No reminders enabled yet. Tap &ldquo;Remind Me&rdquo; on any upcoming release below to track it here.
            </p>
          ) : (
            <div className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
              {stats.reminderItems.map((rem) => (
                <div key={rem.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                      {rem.title}
                    </p>
                    <p className="font-mono text-xs text-cyan-accent-light dark:text-cyan-accent tabular-nums">
                      Drops {rem.releaseDateLabel} · {rem.platform}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleReminder(rem.id)}
                    className="text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer shrink-0"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Main Sections */}
      <main className="flex flex-col gap-7 md:gap-9">
        {/* Section 1: Continue Watching */}
        {sec.continueWatching && (
          <section aria-labelledby="heading-continue-watching" className="flex flex-col gap-3">
            <div className="px-4 md:px-8 flex items-center justify-between gap-3">
              <h2
                id="heading-continue-watching"
                className="font-display text-xl font-semibold text-light-on-surface dark:text-dark-on-surface"
              >
                Continue Watching
              </h2>
              <button
                type="button"
                onClick={() => onOpenLibraryTab('watching')}
                className="text-xs font-semibold text-cyan-accent-light dark:text-cyan-accent hover:underline cursor-pointer whitespace-nowrap"
              >
                See all ({stats.watchingItems.length})
              </button>
            </div>

            {stats.watchingItems.length === 0 ? (
              <div className="mx-4 md:mx-8 p-5 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Nothing currently active. Add a title from Discover, Explore, or Add Custom to track progress.
              </div>
            ) : (
              <div className="flex md:grid md:grid-cols-2 xl:grid-cols-3 gap-3 md:gap-4 overflow-x-auto md:overflow-visible no-scrollbar px-4 md:px-8">
                {stats.watchingItems.map((item) => {
                  const total = item.totalEpisodes || 1;
                  const current = item.currentEpisode || 0;
                  const pct = Math.min(100, Math.round((current / total) * 100));
                  const seasonPad = String(item.seasonNumber || 1).padStart(2, '0');
                  const epPad = String(current).padStart(2, '0');

                  return (
                    <article
                      key={item.id}
                      className="w-[288px] md:w-auto shrink-0 p-3.5 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-3 hover:border-electric-purple/60 transition-colors"
                    >
                      <div
                        className="flex items-start gap-3 cursor-pointer"
                        onClick={() => onOpenDetail(item)}
                      >
                        <PosterImage
                          src={item.posterUrl}
                          alt={`${item.title} poster`}
                          title={item.title}
                          category={item.category}
                          fallbackTone={item.fallbackTone}
                          className="w-16 h-24 rounded-lg shrink-0"
                          loading="eager"
                        />
                        <div className="flex-1 min-w-0 flex flex-col gap-1">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-cyan-accent-light dark:text-cyan-accent truncate">
                              {item.source}
                            </span>
                            <span className="font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                              {pct}%
                            </span>
                          </div>
                          <h3 className="text-base font-semibold text-light-on-surface dark:text-dark-on-surface leading-snug truncate">
                            {item.title}
                          </h3>
                          <p className="font-mono text-xs text-cyan-accent-light dark:text-cyan-accent tabular-nums">
                            S{seasonPad} · E{epPad}/{total}
                          </p>
                          <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                            {item.platform} · {item.lastWatchedLabel || 'Active'}
                          </p>
                        </div>
                      </div>

                      <div className="w-full h-1.5 rounded-full bg-light-surface-container-highest dark:bg-dark-surface-container-highest overflow-hidden">
                        <div
                          className="h-full rounded-full bg-cyan-accent transition-all duration-200"
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenDetail(item)}
                          className="text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer whitespace-nowrap"
                        >
                          Episodes
                        </button>
                        <button
                          type="button"
                          onClick={() => onAdvanceEpisode(item.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-electric-purple text-white text-xs font-semibold hover:bg-electric-purple-hover active:scale-95 transition-all cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Next Ep</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Section 2 & 3: Tonight's Pick + Random Find Wheel (side-by-side on lg+) */}
        {(sec.tonightsPick || sec.randomWheel) && (
          <div className="px-4 md:px-8 grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            {sec.tonightsPick && tonightsPick && (
              <section aria-labelledby="heading-tonights-pick" className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-[18px] h-[18px] text-cyan-accent-light dark:text-cyan-accent" aria-hidden="true" />
                    <h2
                      id="heading-tonights-pick"
                      className="font-display text-xl font-semibold text-light-on-surface dark:text-dark-on-surface"
                    >
                      Tonight&apos;s Pick
                    </h2>
                  </div>
                  <span className="font-mono text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    From your vault
                  </span>
                </div>

                <div className="flex-1 p-4 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Time budget and mood">
                    {(['25m', '45m', '2h+'] as TimeBudgetType[]).map((t) => {
                      const active = pickTime === t;
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setPickTime(t)}
                          aria-pressed={active}
                          className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-electric-purple text-white'
                              : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                          }`}
                        >
                          {t}
                        </button>
                      );
                    })}
                    <span className="text-light-outline-variant dark:text-dark-outline-variant px-1" aria-hidden="true">
                      ·
                    </span>
                    {(['thrilling', 'chill'] as MoodType[]).map((m) => {
                      const active = pickMood === m;
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setPickMood(m)}
                          aria-pressed={active}
                          className={`px-3 py-1 rounded-full text-xs font-semibold capitalize transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-cyan-accent-light dark:text-cyan-accent border border-cyan-accent'
                              : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant border border-transparent hover:text-light-on-surface dark:hover:text-dark-on-surface'
                          }`}
                        >
                          {m}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-3.5">
                    <button
                      type="button"
                      onClick={() => onOpenDetail(tonightsPick)}
                      className="shrink-0 rounded-lg overflow-hidden cursor-pointer"
                    >
                      <PosterImage
                        src={tonightsPick.posterUrl}
                        alt={`${tonightsPick.title} poster`}
                        title={tonightsPick.title}
                        category={tonightsPick.category}
                        fallbackTone={tonightsPick.fallbackTone}
                        className="w-16 h-24 rounded-lg"
                      />
                    </button>
                    <div className="flex-1 min-w-0 flex flex-col gap-1">
                      <span className="font-mono text-xs text-cyan-accent-light dark:text-cyan-accent truncate">
                        Fits {pickTime} · {tonightsPick.status === 'watching' ? 'Next unwatched ep' : 'Top match in vault'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenDetail(tonightsPick)}
                        className="text-left text-base font-semibold text-light-on-surface dark:text-dark-on-surface hover:underline truncate cursor-pointer"
                      >
                        {tonightsPick.title}
                        {tonightsPick.totalEpisodes && tonightsPick.status === 'watching'
                          ? ` · S${String(tonightsPick.seasonNumber || 1).padStart(2, '0')} E${String(
                              Math.min(tonightsPick.totalEpisodes, (tonightsPick.currentEpisode || 0) + 1)
                            ).padStart(2, '0')}`
                          : ''}
                      </button>
                      <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums truncate">
                        {tonightsPick.runtimeMinutes}m · {tonightsPick.platform} ·{' '}
                        {tonightsPick.status === 'watching'
                          ? 'In Watching'
                          : tonightsPick.status === 'watched'
                          ? 'Rewatch'
                          : 'Watch Later'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        tonightsPick.status === 'watching'
                          ? onOpenDetail(tonightsPick)
                          : onStartWatching(tonightsPick.id)
                      }
                      className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-electric-purple text-white text-xs font-semibold hover:bg-electric-purple-hover active:scale-95 transition-all cursor-pointer whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      <span>{tonightsPick.status === 'watching' ? 'Open' : 'Queue'}</span>
                    </button>
                  </div>
                </div>
              </section>
            )}

            {sec.randomWheel && activeWheelItem && (
              <section aria-labelledby="heading-random-wheel" className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Dices className="w-[18px] h-[18px] text-cyan-accent-light dark:text-cyan-accent" aria-hidden="true" />
                    <h2
                      id="heading-random-wheel"
                      className="font-display text-xl font-semibold text-light-on-surface dark:text-dark-on-surface"
                    >
                      Random Find Wheel
                    </h2>
                  </div>
                  <span className="font-mono text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Spin to decide
                  </span>
                </div>

                <div className="flex-1 p-4 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Wheel categories">
                    {DISCOVER_TABS.map((tab) => {
                      const active = wheelCat === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => {
                            setWheelCat(tab.id);
                            handleSpinWheel(tab.id);
                          }}
                          aria-pressed={active}
                          className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-electric-purple text-white'
                              : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
                      <div
                        className="absolute -top-1.5 left-1/2 -translate-x-1/2 z-10 w-3 h-3 rotate-45 bg-cyan-accent border border-dark-surface"
                        aria-hidden="true"
                      />
                      <svg
                        viewBox="0 0 100 100"
                        className="w-28 h-28 transition-transform duration-700 ease-out"
                        style={{ transform: `rotate(${wheelDeg}deg)` }}
                        aria-hidden="true"
                      >
                        <path d="M50,50 L50,4 A46,46 0 0,1 89.8,27 Z" fill="#3653C7" stroke="#10131C" strokeWidth="1.5" />
                        <path d="M50,50 L89.8,27 A46,46 0 0,1 89.8,73 Z" fill="#303340" stroke="#10131C" strokeWidth="1.5" />
                        <path d="M50,50 L89.8,73 A46,46 0 0,1 50,96 Z" fill="#EEC063" stroke="#10131C" strokeWidth="1.5" />
                        <path d="M50,50 L50,96 A46,46 0 0,1 10.2,73 Z" fill="#252834" stroke="#10131C" strokeWidth="1.5" />
                        <path d="M50,50 L10.2,73 A46,46 0 0,1 10.2,27 Z" fill="#45DFA4" stroke="#10131C" strokeWidth="1.5" />
                        <path d="M50,50 L10.2,27 A46,46 0 0,1 50,4 Z" fill="#303340" stroke="#10131C" strokeWidth="1.5" />
                        <circle cx="50" cy="50" r="14" fill="#10131C" stroke="#EEC063" strokeWidth="2" />
                      </svg>
                      <button
                        type="button"
                        onClick={() => handleSpinWheel()}
                        aria-label="Spin random find wheel"
                        className="absolute w-7 h-7 rounded-full flex items-center justify-center text-cyan-accent cursor-pointer hover:scale-110 transition-transform"
                      >
                        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="flex-1 min-w-0 flex flex-col gap-2.5">
                      <button
                        type="button"
                        onClick={() => onOpenDetail(activeWheelItem)}
                        className="flex items-center gap-3 text-left group cursor-pointer"
                      >
                        <PosterImage
                          src={activeWheelItem.posterUrl}
                          alt={`${activeWheelItem.title} poster`}
                          title={activeWheelItem.title}
                          category={activeWheelItem.category}
                          fallbackTone={activeWheelItem.fallbackTone}
                          className="w-12 h-16 rounded-md shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <span className="font-mono text-xs text-cyan-accent-light dark:text-cyan-accent truncate block">
                            {CATEGORY_LABELS[activeWheelItem.category]} · {activeWheelItem.source}
                          </span>
                          <h3 className="text-base font-semibold text-light-on-surface dark:text-dark-on-surface group-hover:underline truncate">
                            {activeWheelItem.title}
                          </h3>
                          <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                            {activeWheelItem.runtimeMinutes}m
                            {activeWheelItem.rating ? ` · ${activeWheelItem.rating.toFixed(1)}★` : ''}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSpinWheel()}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-electric-purple text-white text-xs font-semibold hover:bg-electric-purple-hover active:scale-[0.98] transition-all cursor-pointer"
                      >
                        <Dices className="w-4 h-4" aria-hidden="true" />
                        <span>Spin Wheel</span>
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            )}
          </div>
        )}

        {/* Section 4: Your Vault Stats */}
        {sec.vaultStats && (
          <section aria-labelledby="heading-stats" className="px-4 md:px-8 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2
                id="heading-stats"
                className="font-display text-xl font-semibold text-light-on-surface dark:text-dark-on-surface"
              >
                Your Vault Stats
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('stats')}
                className="text-xs font-semibold text-cyan-accent-light dark:text-cyan-accent hover:underline cursor-pointer"
              >
                Full insights
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
              <article className="p-4 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Total Watch Time
                  </span>
                  <Clock className="w-4 h-4 text-cyan-accent-light dark:text-cyan-accent" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-display text-[28px] font-bold leading-none text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {stats.totalHours}h
                  </p>
                  <p className="mt-1 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {stats.totalSaved} titles in vault
                  </p>
                </div>
              </article>

              <article className="p-4 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Episodes Ticked
                  </span>
                  <CheckCircle2 className="w-4 h-4 text-completed-green-light dark:text-completed-green" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-display text-[28px] font-bold leading-none text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {stats.totalEpisodesTicked}
                  </p>
                  <p className="mt-1 text-xs text-completed-green-light dark:text-completed-green tabular-nums">
                    {stats.watchingItems.length} series active
                  </p>
                </div>
              </article>

              <article className="hidden lg:flex p-4 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex-col justify-between gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Completed Titles
                  </span>
                </div>
                <div>
                  <p className="font-display text-[28px] font-bold leading-none text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {stats.watchedItems.length}
                  </p>
                  <p className="mt-1 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    Permanent log
                  </p>
                </div>
              </article>

              <article className="hidden lg:flex p-4 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex-col justify-between gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Watch Later Queue
                  </span>
                </div>
                <div>
                  <p className="font-display text-[28px] font-bold leading-none text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {stats.watchLaterItems.length}
                  </p>
                  <p className="mt-1 text-xs text-cyan-accent-light dark:text-cyan-accent tabular-nums">
                    {stats.upcomingItems.length} upcoming tracked
                  </p>
                </div>
              </article>
            </div>
          </section>
        )}

        {/* Section 5: Recently Watched */}
        {sec.recentlyWatched && (
          <section aria-labelledby="heading-recently-watched" className="flex flex-col gap-3">
            <div className="px-4 md:px-8 flex items-center justify-between gap-2">
              <h2
                id="heading-recently-watched"
                className="font-display text-xl font-semibold text-light-on-surface dark:text-dark-on-surface"
              >
                Recently Watched
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('stats')}
                className="text-xs font-semibold text-cyan-accent-light dark:text-cyan-accent hover:underline cursor-pointer"
              >
                Timeline
              </button>
            </div>

            {recentlyWatchedStrip.length === 0 ? (
              <div className="mx-4 md:mx-8 p-5 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Your library is empty. Save or mark any title watched from Discover or Explore and it will appear here.
              </div>
            ) : (
            <div className="flex md:grid md:grid-cols-4 lg:grid-cols-6 gap-3 md:gap-4 overflow-x-auto md:overflow-visible no-scrollbar px-4 md:px-8">
              {recentlyWatchedStrip.map((item) => {
                const isWatched = item.status === 'watched';
                return (
                  <article
                    key={item.id}
                    className="w-36 md:w-auto shrink-0 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant overflow-hidden flex flex-col hover:border-electric-purple/60 transition-colors"
                  >
                    <div className="relative w-full aspect-[3/4]">
                      <button
                        type="button"
                        onClick={() => onOpenDetail(item)}
                        className="w-full h-full block cursor-pointer"
                      >
                        <PosterImage
                          src={item.posterUrl}
                          alt={`${item.title} poster`}
                          title={item.title}
                          category={item.category}
                          fallbackTone={item.fallbackTone}
                          className="w-full h-full"
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleWatched(item.id)}
                        aria-label={`Toggle watched status for ${item.title}`}
                        className={`absolute top-2 right-2 w-8 h-8 rounded-full bg-dark-surface/85 flex items-center justify-center border transition-colors cursor-pointer ${
                          isWatched
                            ? 'text-completed-green border-completed-green'
                            : 'text-white border-white/30 hover:border-completed-green'
                        }`}
                      >
                        {isWatched ? (
                          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Circle className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenDetail(item)}
                      className="p-2.5 flex flex-col gap-0.5 text-left cursor-pointer"
                    >
                      <h3
                        className={`text-sm font-semibold text-light-on-surface dark:text-dark-on-surface truncate ${
                          isWatched ? 'line-through opacity-75' : ''
                        }`}
                      >
                        {item.title}
                      </h3>
                      <p
                        className={`font-mono text-[11px] tabular-nums truncate ${
                          isWatched
                            ? 'text-completed-green-light dark:text-completed-green'
                            : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                        }`}
                      >
                        {isWatched
                          ? `Watched · ${(item.personalRating ?? item.rating ?? 0).toFixed(1)}★`
                          : `${item.year} · ${item.source}`}
                      </p>
                    </button>
                  </article>
                );
              })}
            </div>
            )}
          </section>
        )}

        {/* Section 6: Discover & Watch Later */}
        {sec.discover && (
          <section aria-labelledby="heading-discover" className="flex flex-col gap-3">
            <div className="px-4 md:px-8 flex items-center justify-between gap-2">
              <h2
                id="heading-discover"
                className="font-display text-xl font-semibold text-light-on-surface dark:text-dark-on-surface"
              >
                Discover
              </h2>
              <button
                type="button"
                onClick={() => {
                  const pool = discoverList.length > 0 ? discoverList : CATALOG_ITEMS.filter((i) => !i.isUpcoming);
                  if (pool.length > 0) {
                    const pick = pool[Math.floor(Math.random() * pool.length)];
                    onOpenDetail(pick);
                  }
                }}
                className="text-xs font-semibold text-cyan-accent-light dark:text-cyan-accent hover:underline cursor-pointer"
              >
                Surprise Me
              </button>
            </div>

            {/* Category Tabs */}
            <div className="px-4 md:px-8 overflow-x-auto no-scrollbar">
              <div
                role="tablist"
                aria-label="Discovery categories"
                className="inline-flex items-center gap-1 p-1 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant"
              >
                {DISCOVER_TABS.map((tab) => {
                  const active = discoverCat === tab.id;
                  return (
                    <button
                      key={tab.id}
                      role="tab"
                      type="button"
                      aria-selected={active}
                      onClick={() => setDiscoverCat(tab.id)}
                      className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-electric-purple text-white'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Country Filter Strip */}
            <div
              className="px-4 md:px-8 flex items-center gap-1.5 overflow-x-auto no-scrollbar"
              role="group"
              aria-label="Filter discovery by country"
            >
              {COUNTRIES.map((country) => {
                const active = discoverCountry === country;
                return (
                  <button
                    key={country}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDiscoverCountry(country)}
                    className={`shrink-0 px-3 py-1 rounded-full font-mono text-xs transition-colors cursor-pointer whitespace-nowrap border ${
                      active
                        ? 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-cyan-accent-light dark:text-cyan-accent border-cyan-accent'
                        : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`}
                  >
                    {country}
                  </button>
                );
              })}
            </div>

            {discoverList.length === 0 ? (
              <div className="mx-4 md:mx-8 p-5 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant flex items-center justify-between gap-3">
                <span>No titles match that category and country filter yet.</span>
                <button
                  type="button"
                  onClick={() => {
                    setDiscoverCat('all');
                    setDiscoverCountry('All Countries');
                  }}
                  className="text-xs font-semibold text-cyan-accent-light dark:text-cyan-accent hover:underline cursor-pointer shrink-0"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <div className="flex md:grid md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 md:gap-4 overflow-x-auto md:overflow-visible no-scrollbar px-4 md:px-8">
                {discoverList.slice(0, 12).map((item) => (
                  <article
                    key={item.id}
                    onClick={() => onOpenDetail(item)}
                    className="w-36 md:w-auto shrink-0 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant overflow-hidden flex flex-col cursor-pointer hover:border-electric-purple/70 transition-colors"
                  >
                    <div className="relative w-full aspect-[3/4]">
                      <PosterImage
                        src={item.posterUrl}
                        alt={`${item.title} poster`}
                        title={item.title}
                        category={item.category}
                        fallbackTone={item.fallbackTone}
                        className="w-full h-full"
                      />
                      <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/75 to-transparent" />
                      <span className="absolute bottom-2 left-2 font-mono text-[11px] font-medium text-[#EEC063]">
                        {item.subCategory || CATEGORY_LABELS[item.category]}
                      </span>
                    </div>
                    <div className="p-2.5 flex flex-col gap-0.5">
                      <h3 className="text-sm font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                        {item.title}
                      </h3>
                      <p className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums truncate">
                        {item.year} · {item.language}
                        {item.rating ? ` · ${item.rating.toFixed(1)}` : ''}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Section 7: Upcoming Releases */}
        {sec.upcoming && (
          <section aria-labelledby="heading-upcoming" className="flex flex-col gap-3 pb-2">
            <div className="px-4 md:px-8 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2
                  id="heading-upcoming"
                  className="font-display text-xl font-semibold text-light-on-surface dark:text-dark-on-surface truncate"
                >
                  Upcoming Releases
                </h2>
                <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  New &amp; upcoming across all formats · Updates every 2d
                </p>
              </div>
            </div>

            <div
              className="px-4 md:px-8 flex items-center gap-1.5 overflow-x-auto no-scrollbar"
              role="group"
              aria-label="Filter upcoming releases by format"
            >
              {DISCOVER_TABS.map((tab) => {
                const active = upcomingFmt === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setUpcomingFmt(tab.id)}
                    className={`shrink-0 px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap border ${
                      active
                        ? 'bg-electric-purple text-white border-electric-purple'
                        : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {upcomingList.length === 0 ? (
              <div className="mx-4 md:mx-8 p-5 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant flex items-center justify-between gap-3">
                <span>No upcoming releases in this format yet.</span>
                <button
                  type="button"
                  onClick={() => setUpcomingFmt('all')}
                  className="text-xs font-semibold text-cyan-accent-light dark:text-cyan-accent hover:underline cursor-pointer shrink-0"
                >
                  Show all
                </button>
              </div>
            ) : (
            <div className="flex md:grid md:grid-cols-3 lg:grid-cols-5 gap-3 md:gap-4 overflow-x-auto md:overflow-visible no-scrollbar px-4 md:px-8">
              {upcomingList.map((item) => {
                const reminded = Boolean(item.reminderEnabled);
                return (
                  <article
                    key={item.id}
                    className="w-44 md:w-auto shrink-0 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant overflow-hidden flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenDetail(item)}
                      className="relative w-full h-36 block cursor-pointer"
                    >
                      <PosterImage
                        src={item.posterUrl}
                        alt={`${item.title} poster`}
                        title={item.title}
                        category={item.category}
                        fallbackTone={item.fallbackTone}
                        className="w-full h-full"
                      />
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-dark-surface/90 font-mono text-[11px] text-[#EEC063] tabular-nums">
                        {item.releaseDateLabel}
                      </span>
                    </button>
                    <div className="p-3 flex-1 flex flex-col justify-between gap-2.5">
                      <div>
                        <h3 className="text-sm font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                          {item.title}
                        </h3>
                        <p className="mt-0.5 font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                          {CATEGORY_LABELS[item.category]} · {item.country}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleReminder(item.id)}
                        aria-pressed={reminded}
                        className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap border ${
                          reminded
                            ? 'bg-electric-purple text-white border-electric-purple'
                            : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-outline-variant hover:border-electric-purple'
                        }`}
                      >
                        <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{reminded ? 'Reminded' : 'Remind Me'}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
            )}
          </section>
        )}
      </main>

      {/* Customize Home Sections Modal */}
      {showCustomize && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/60 backdrop-blur-sm p-0 md:p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Customize home sections"
            className="w-full max-w-md rounded-t-3xl md:rounded-2xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-semibold text-light-on-surface dark:text-dark-on-surface">
                  Customize Home
                </h2>
                <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Choose which sections appear on your dashboard
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCustomize(false)}
                aria-label="Close customize sheet"
                className="w-9 h-9 rounded-full flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant max-h-[65vh] overflow-y-auto">
              {SECTION_LABELS.map((entry) => {
                const enabled = preferences.homeSections[entry.key];
                return (
                  <button
                    key={entry.key}
                    type="button"
                    onClick={() => onToggleSection(entry.key)}
                    className="w-full px-5 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors cursor-pointer"
                  >
                    <div>
                      <p className="text-sm font-semibold text-light-on-surface dark:text-dark-on-surface">
                        {entry.label}
                      </p>
                      <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {entry.desc}
                      </p>
                    </div>
                    <span
                      className={`w-11 h-6 rounded-full p-0.5 flex items-center transition-colors shrink-0 ${
                        enabled
                          ? 'bg-electric-purple justify-end'
                          : 'bg-light-outline dark:bg-dark-outline justify-start'
                      }`}
                    >
                      <span className="w-5 h-5 rounded-full bg-white" />
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="p-4 border-t border-light-outline-variant dark:border-dark-outline-variant">
              <button
                type="button"
                onClick={() => setShowCustomize(false)}
                className="w-full py-2.5 rounded-lg bg-electric-purple text-white text-sm font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
