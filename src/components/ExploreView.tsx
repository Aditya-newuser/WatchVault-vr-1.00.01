import { type FormEvent, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Bell,
  BookmarkPlus,
  Check,
  CheckCircle2,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { CATEGORY_LABELS, COUNTRIES } from '../data/seedData';
import type { MediaItem, ProviderSource, WatchStatus } from '../types/vault';
import { WatchVaultLogo } from './AppShell';
import { PosterImage } from './PosterImage';

interface ExploreViewProps {
  items: MediaItem[];
  initialQuery: string;
  onQueryChange: (q: string) => void;
  onToggleWatched: (id: string) => void;
  onSaveExternal: (item: MediaItem, status: WatchStatus) => void;
  onToggleReminder: (id: string) => void;
  onOpenDetail: (item: MediaItem) => void;
  onAddCustom: (prefillTitle: string) => void;
}

const TYPE_TABS = [
  { id: 'all', label: 'All' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'movie', label: 'Movies' },
  { id: 'series', label: 'Scripted' },
  { id: 'anime', label: 'Animated' },
  { id: 'live', label: 'Live' },
  { id: 'podcast', label: 'Podcasts' },
  { id: 'youtube', label: 'YouTube' },
];

const PROVIDERS: ProviderSource[] = ['Local', 'TMDB', 'AniList', 'TVmaze', 'YouTube'];

type SortMode = 'relevance' | 'rating' | 'newest' | 'title';

const SORT_LABELS: Record<SortMode, string> = {
  relevance: 'Most Relevant',
  rating: 'Highest Rated',
  newest: 'Newest First',
  title: 'Title A–Z',
};

interface TvMazeShowResult {
  show: {
    id: number;
    name: string;
    language?: string;
    premiered?: string;
    averageRuntime?: number;
    runtime?: number;
    rating?: { average?: number | null };
    network?: { name?: string; country?: { name?: string } };
    webChannel?: { name?: string; country?: { name?: string } };
    image?: { medium?: string; original?: string };
    summary?: string;
    url?: string;
  };
}

export function ExploreView({
  items,
  initialQuery,
  onQueryChange,
  onToggleWatched,
  onSaveExternal,
  onToggleReminder,
  onOpenDetail,
  onAddCustom,
}: ExploreViewProps) {
  const [query, setQuery] = useState(initialQuery);
  const [activeType, setActiveType] = useState('all');
  const [activeCountry, setActiveCountry] = useState('All Countries');
  const [activeProviders, setActiveProviders] = useState<Set<ProviderSource>>(new Set());
  const [sortMode, setSortMode] = useState<SortMode>('relevance');
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [tvmazeResults, setTvmazeResults] = useState<MediaItem[]>([]);
  const [tvmazeStatus, setTvmazeStatus] = useState<'idle' | 'loading' | 'done'>('idle');

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  // Optional live TVmaze merge (zero API key required, offline-safe graceful fallback)
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 3) {
      setTvmazeResults([]);
      setTvmazeStatus('idle');
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setTvmazeStatus('loading');
      try {
        const res = await fetch(
          `https://api.tvmaze.com/search/shows?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        if (!res.ok) throw new Error('network');
        const data = (await res.json()) as TvMazeShowResult[];
        const mapped: MediaItem[] = data.slice(0, 6).map(({ show }) => {
          const year = show.premiered ? parseInt(show.premiered.slice(0, 4), 10) : 2025;
          const countryRaw = show.network?.country?.name || show.webChannel?.country?.name || 'USA';
          const normalizedCountry =
            countryRaw === 'United States'
              ? 'USA'
              : countryRaw === 'United Kingdom'
              ? 'UK'
              : countryRaw === 'Korea, Republic of'
              ? 'South Korea'
              : countryRaw;
          const cleanSummary = show.summary ? show.summary.replace(/<[^>]+>/g, '').trim() : '';
          return {
            id: `tvmaze-${show.id}`,
            title: show.name,
            category: 'series',
            subCategory: 'Scripted',
            source: 'TVmaze',
            platform: show.webChannel?.name || show.network?.name || 'TVmaze',
            country: normalizedCountry,
            language: show.language || 'English',
            year: Number.isFinite(year) ? year : 2025,
            runtimeMinutes: show.averageRuntime || show.runtime || 45,
            rating: typeof show.rating?.average === 'number' ? show.rating.average : undefined,
            status: 'watch_later',
            posterUrl: show.image?.medium || show.image?.original,
            fallbackTone: 'slate',
            externalUrl: show.url,
            externalId: String(show.id),
            notes: cleanSummary,
            addedAt: new Date().toISOString(),
          };
        });
        setTvmazeResults(mapped);
        setTvmazeStatus('done');
      } catch {
        // Offline or blocked — quietly fall back to local catalog
        setTvmazeResults([]);
        setTvmazeStatus('done');
      }
    }, 350);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query]);

  const toggleProvider = (provider: ProviderSource) => {
    setActiveProviders((prev) => {
      const next = new Set(prev);
      if (next.has(provider)) next.delete(provider);
      else next.add(provider);
      return next;
    });
  };

  const mergedCatalog = useMemo(() => {
    const existingTitles = new Set(items.map((i) => i.title.trim().toLowerCase()));
    const freshExternal = tvmazeResults.filter((ext) => !existingTitles.has(ext.title.trim().toLowerCase()));
    return [...items, ...freshExternal];
  }, [items, tvmazeResults]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = mergedCatalog.filter((item) => {
      const typeOk =
        activeType === 'all' ||
        (activeType === 'upcoming' ? Boolean(item.isUpcoming || item.status === 'upcoming') : item.category === activeType);
      const countryOk =
        activeCountry === 'All Countries' || item.country.toLowerCase() === activeCountry.toLowerCase();
      const providerOk = activeProviders.size === 0 || activeProviders.has(item.source);
      const textOk =
        !q ||
        item.title.toLowerCase().includes(q) ||
        (item.altTitle || '').toLowerCase().includes(q) ||
        (item.subCategory || '').toLowerCase().includes(q) ||
        item.country.toLowerCase().includes(q) ||
        item.platform.toLowerCase().includes(q) ||
        item.source.toLowerCase().includes(q);
      return typeOk && countryOk && providerOk && textOk;
    });

    const sorted = [...list];
    if (sortMode === 'rating') {
      sorted.sort((a, b) => (b.personalRating ?? b.rating ?? 0) - (a.personalRating ?? a.rating ?? 0));
    } else if (sortMode === 'newest') {
      sorted.sort((a, b) => b.year - a.year);
    } else if (sortMode === 'title') {
      sorted.sort((a, b) => a.title.localeCompare(b.title));
    }
    return sorted;
  }, [mergedCatalog, query, activeType, activeCountry, activeProviders, sortMode]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onQueryChange(query);
  };

  const localItemIds = useMemo(() => new Set(items.map((i) => i.id)), [items]);

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <header className="px-4 md:px-8 pt-5 md:pt-7 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2 md:hidden">
          <div className="flex items-center gap-2.5">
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
        </div>

        <div className="hidden md:flex items-baseline justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold text-light-on-surface dark:text-dark-on-surface">
              Universal Search
            </h1>
            <p className="mt-1 text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Search across your Local Vault and merged provider indexes in one place.
            </p>
          </div>
        </div>

        {/* Universal Search Bar */}
        <form
          onSubmit={handleSubmit}
          role="search"
          className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-electric-purple transition-colors"
        >
          <Search className="w-[18px] h-[18px] text-cyan-accent-light dark:text-cyan-accent shrink-0" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              onQueryChange(e.target.value);
            }}
            aria-label="Search across Local Vault, TMDB, AniList, TVmaze, and YouTube"
            placeholder="Search movies, anime, dramas, YouTube..."
            className="w-full bg-transparent border-none p-0 text-sm text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:outline-none focus:ring-0"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                onQueryChange('');
              }}
              aria-label="Clear search query"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </form>

        {/* Provider Filter Strip */}
        <div
          aria-label="Provider search filter"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar"
        >
          {PROVIDERS.map((provider) => {
            const selected = activeProviders.has(provider);
            const isSyncing = provider === 'TVmaze' && tvmazeStatus === 'loading';
            return (
              <button
                key={provider}
                type="button"
                aria-pressed={selected}
                onClick={() => toggleProvider(provider)}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-mono text-xs border transition-colors cursor-pointer whitespace-nowrap ${
                  selected
                    ? 'bg-electric-purple text-white border-electric-purple'
                    : isSyncing
                    ? 'bg-light-surface-container dark:bg-dark-surface-container text-cyan-accent-light dark:text-cyan-accent border-cyan-accent/50'
                    : 'bg-light-surface-container dark:bg-dark-surface-container text-completed-green-light dark:text-completed-green border-light-outline-variant dark:border-dark-outline-variant hover:border-completed-green'
                }`}
              >
                {isSyncing ? (
                  <RefreshCw className="w-3 h-3 animate-spin" aria-hidden="true" />
                ) : (
                  <Check className="w-3 h-3" aria-hidden="true" />
                )}
                <span>{provider}</span>
              </button>
            );
          })}
          {activeProviders.size > 0 && (
            <button
              type="button"
              onClick={() => setActiveProviders(new Set())}
              className="shrink-0 text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface px-2 cursor-pointer whitespace-nowrap"
            >
              Clear providers
            </button>
          )}
        </div>
      </header>

      <main className="px-4 md:px-8 flex flex-col gap-5">
        {/* Type Tabs + Country + Sort */}
        <div className="flex flex-col gap-3">
          <div className="overflow-x-auto no-scrollbar">
            <div
              role="tablist"
              aria-label="Filter results by content type"
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant"
            >
              {TYPE_TABS.map((tab) => {
                const active = activeType === tab.id;
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    onClick={() => setActiveType(tab.id)}
                    className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-electric-purple text-white'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`}
                  >
                    {tab.label}
                    {tab.id === 'all' ? ` (${filtered.length})` : ''}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar"
            role="group"
            aria-label="Filter by country"
          >
            {COUNTRIES.map((country) => {
              const active = activeCountry === country;
              return (
                <button
                  key={country}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setActiveCountry(country)}
                  className={`shrink-0 px-3 py-1 rounded-full font-mono text-xs border transition-colors cursor-pointer whitespace-nowrap ${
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

          <div className="flex items-center justify-between gap-3 relative">
            <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              Showing {filtered.length} merged result{filtered.length === 1 ? '' : 's'} · Synced every 2d
            </p>
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowSortMenu((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-accent-light dark:text-cyan-accent cursor-pointer whitespace-nowrap"
              >
                <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{SORT_LABELS[sortMode]}</span>
              </button>
              {showSortMenu && (
                <div className="absolute right-0 mt-2 w-40 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant shadow-lg z-20 py-1">
                  {(Object.keys(SORT_LABELS) as SortMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        setSortMode(mode);
                        setShowSortMenu(false);
                      }}
                      className={`w-full px-3.5 py-2 text-left text-xs font-medium cursor-pointer hover:bg-light-surface-container dark:hover:bg-dark-surface-container ${
                        sortMode === mode
                          ? 'text-cyan-accent-light dark:text-cyan-accent font-semibold'
                          : 'text-light-on-surface dark:text-dark-on-surface'
                      }`}
                    >
                      {SORT_LABELS[mode]}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Results List */}
        {filtered.length === 0 ? (
          <div className="p-8 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-center flex flex-col items-center gap-3">
            <p className="text-base font-semibold text-light-on-surface dark:text-dark-on-surface">
              No matches found for &ldquo;{query || activeType}&rdquo;
            </p>
            <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-sm">
              Try clearing your filters or add this title directly to your Local Vault so you can track it offline.
            </p>
            <div className="flex items-center gap-2 mt-1">
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  onQueryChange('');
                  setActiveType('all');
                  setActiveCountry('All Countries');
                  setActiveProviders(new Set());
                }}
                className="px-4 py-2 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant text-xs font-semibold cursor-pointer"
              >
                Reset Filters
              </button>
              <button
                type="button"
                onClick={() => onAddCustom(query.trim())}
                className="px-4 py-2 rounded-lg bg-electric-purple text-white text-xs font-semibold cursor-pointer"
              >
                Add Custom Title
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 md:gap-4">
            {filtered.map((item) => {
              const isLocal = localItemIds.has(item.id);
              const isWatched = isLocal && item.status === 'watched';
              const isUpcoming = Boolean(item.isUpcoming || item.status === 'upcoming');
              const rating = item.personalRating ?? item.rating;

              return (
                <article
                  key={item.id}
                  className="p-3.5 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex gap-3.5 hover:border-electric-purple/60 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => (isLocal ? onOpenDetail(item) : onSaveExternal(item, 'watch_later'))}
                    className={`shrink-0 rounded-lg overflow-hidden cursor-pointer ${
                      item.isWideThumb ? 'w-28 h-20 self-start' : 'w-20 h-28'
                    }`}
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

                  <div className="flex-1 min-w-0 flex flex-col justify-between gap-2.5">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-cyan-accent-light dark:text-cyan-accent truncate">
                          {isUpcoming ? 'Upcoming' : CATEGORY_LABELS[item.category]} · {item.source}
                        </span>
                        <span className="font-mono text-light-on-surface dark:text-dark-on-surface tabular-nums shrink-0">
                          {isUpcoming
                            ? item.releaseDateLabel
                            : rating
                            ? `${rating.toFixed(1)}★`
                            : 'Rating N/A'}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => (isLocal ? onOpenDetail(item) : onSaveExternal(item, 'watch_later'))}
                        className="text-left cursor-pointer"
                      >
                        <h2
                          className={`text-base font-semibold text-light-on-surface dark:text-dark-on-surface leading-snug truncate ${
                            isWatched ? 'line-through opacity-75' : ''
                          }`}
                        >
                          {item.title}
                        </h2>
                      </button>

                      <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant truncate tabular-nums">
                        {item.altTitle ? `${item.altTitle} · ` : ''}
                        {item.year} · {item.country} ·{' '}
                        {item.totalEpisodes ? `${item.totalEpisodes} Eps` : `${item.runtimeMinutes}m`}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      {isUpcoming ? (
                        <>
                          <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {item.platform}
                          </span>
                          <button
                            type="button"
                            onClick={() => onToggleReminder(item.id)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap border ${
                              item.reminderEnabled
                                ? 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-completed-green-light dark:text-completed-green border-completed-green'
                                : 'bg-electric-purple text-white border-electric-purple hover:bg-electric-purple-hover'
                            }`}
                          >
                            <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{item.reminderEnabled ? 'Reminded' : 'Remind Me'}</span>
                          </button>
                        </>
                      ) : !isLocal ? (
                        <>
                          <button
                            type="button"
                            onClick={() => onSaveExternal(item, 'watch_later')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant text-xs font-semibold cursor-pointer whitespace-nowrap hover:border-electric-purple"
                          >
                            <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Watch Later</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onSaveExternal(item, 'watched')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-electric-purple text-white text-xs font-semibold cursor-pointer whitespace-nowrap hover:bg-electric-purple-hover"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Mark Watched</span>
                          </button>
                        </>
                      ) : (
                        <>
                          <span
                            className={`font-mono text-[11px] tabular-nums ${
                              item.status === 'watched'
                                ? 'text-completed-green-light dark:text-completed-green'
                                : item.status === 'watching'
                                ? 'text-cyan-accent-light dark:text-cyan-accent'
                                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                            }`}
                          >
                            {item.status === 'watched'
                              ? 'Watched'
                              : item.status === 'watching'
                              ? `Watching · E${String(item.currentEpisode || 0).padStart(2, '0')}/${item.totalEpisodes || 1}`
                              : 'Plan to Watch'}
                          </span>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onOpenDetail(item)}
                              className="px-2.5 py-1.5 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant text-xs font-semibold cursor-pointer whitespace-nowrap hover:border-electric-purple"
                            >
                              {item.totalEpisodes ? 'Episodes' : 'Details'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onToggleWatched(item.id)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap border ${
                                isWatched
                                  ? 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-completed-green-light dark:text-completed-green border-completed-green'
                                  : 'bg-electric-purple text-white border-electric-purple hover:bg-electric-purple-hover'
                              }`}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{isWatched ? 'Watched' : 'Tick'}</span>
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Custom Content Fallback Card */}
        <section className="p-5 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h3 className="text-base font-semibold text-light-on-surface dark:text-dark-on-surface">
              Missing from all providers?
            </h3>
            <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Add any regional film, fan edit, or indie series directly to your local vault.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onAddCustom(query.trim())}
            className="shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-electric-purple text-white text-xs font-semibold hover:bg-electric-purple-hover transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add Custom</span>
          </button>
        </section>
      </main>
    </div>
  );
}
