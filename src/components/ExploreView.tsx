import { type FormEvent, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Bell,
  BookmarkPlus,
  Check,
  CheckCircle2,
  ExternalLink,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { CATALOG_ITEMS, CATEGORY_LABELS, CINEMA_INDUSTRIES, COUNTRIES, PLATFORMS } from '../data/seedData';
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

const PROVIDERS: ProviderSource[] = ['Local', 'IMDb', 'Wikipedia', 'TVmaze', 'AniList', 'TMDB', 'YouTube'];

type SortMode = 'relevance' | 'rating' | 'newest' | 'title';

const SORT_LABELS: Record<SortMode, string> = {
  relevance: 'Most Relevant',
  rating: 'Highest Rated',
  newest: 'Newest First',
  title: 'Title A–Z',
};

const INDUSTRY_KEYWORDS: Record<string, string[]> = {
  Hollywood: ['hollywood', 'usa', 'american'],
  Bollywood: ['bollywood', 'hindi'],
  Tollywood: ['tollywood', 'telugu'],
  Kollywood: ['kollywood', 'tamil'],
  Mollywood: ['mollywood', 'malayalam'],
  Sandalwood: ['sandalwood', 'kannada'],
  Bengali: ['bengali', 'bangla'],
  Marathi: ['marathi'],
  Gujarati: ['gujarati'],
  Punjabi: ['punjabi'],
  Bhojpuri: ['bhojpuri'],
  Assamese: ['assamese'],
  Odia: ['odia', 'oriya'],
  'Indian OTT': ['web series', 'indian ott', 'netflix', 'prime video', 'jiohotstar', 'zee5', 'sonyliv', 'aha', 'hoichoi', 'mx player'],
  'K-Drama': ['k-drama', 'korean', 'south korea'],
  Anime: ['anime', 'japanese'],
};

interface SearchApiResponse {
  query: string;
  results: MediaItem[];
  sources: { imdb: number; wikipedia: number; tvmaze: number; anilist: number };
  total: number;
}

interface DiscoverApiResponse {
  industry: string;
  results: MediaItem[];
  total: number;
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
  const [activeIndustry, setActiveIndustry] = useState('All');
  const [activeLanguage, setActiveLanguage] = useState('All Languages');
  const [activePlatform, setActivePlatform] = useState('All Platforms');
  const [activeProviders, setActiveProviders] = useState<Set<ProviderSource>>(new Set());
  const [sortMode, setSortMode] = useState<SortMode>('relevance');
  const [showSortMenu, setShowSortMenu] = useState(false);

  const [remoteResults, setRemoteResults] = useState<MediaItem[]>([]);
  const [remoteSources, setRemoteSources] = useState({ imdb: 0, wikipedia: 0, tvmaze: 0, anilist: 0 });
  const [remoteStatus, setRemoteStatus] = useState<'idle' | 'loading' | 'done' | 'offline'>('idle');

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  // Live multi-source search via backend proxy (/api/search: IMDb + Wikipedia + TVmaze + AniList)
  useEffect(() => {
    const trimmed = query.trim();

    if (trimmed.length >= 2) {
      const controller = new AbortController();
      const timer = window.setTimeout(async () => {
        setRemoteStatus('loading');
        try {
          const params = new URLSearchParams({ q: trimmed });
          if (activeCountry !== 'All Countries') params.set('country', activeCountry);
          if (activeLanguage !== 'All Languages') params.set('language', activeLanguage);
          if (activeIndustry !== 'All') params.set('industry', activeIndustry);

          const res = await fetch(`/api/search?${params.toString()}`, { signal: controller.signal });
          if (!res.ok) throw new Error('search_failed');
          const data = (await res.json()) as SearchApiResponse;
          setRemoteResults(Array.isArray(data.results) ? data.results : []);
          setRemoteSources(data.sources || { imdb: 0, wikipedia: 0, tvmaze: 0, anilist: 0 });
          setRemoteStatus('done');
        } catch (err) {
          if ((err as Error).name === 'AbortError') return;
          setRemoteResults([]);
          setRemoteStatus('offline');
        }
      }, 280);

      return () => {
        controller.abort();
        window.clearTimeout(timer);
      };
    }

    // When query is empty and user picks an industry chip, dynamically discover live titles for that industry
    if (activeIndustry !== 'All') {
      const controller = new AbortController();
      setRemoteStatus('loading');
      fetch(`/api/discover?industry=${encodeURIComponent(activeIndustry)}`, { signal: controller.signal })
        .then((res) => {
          if (!res.ok) throw new Error('discover_failed');
          return res.json() as Promise<DiscoverApiResponse>;
        })
        .then((data) => {
          setRemoteResults(Array.isArray(data.results) ? data.results : []);
          setRemoteSources({
            imdb: (data.results || []).filter((r) => r.source === 'IMDb').length,
            wikipedia: (data.results || []).filter((r) => r.source === 'Wikipedia').length,
            tvmaze: (data.results || []).filter((r) => r.source === 'TVmaze').length,
            anilist: (data.results || []).filter((r) => r.source === 'AniList').length,
          });
          setRemoteStatus('done');
        })
        .catch((err) => {
          if ((err as Error).name === 'AbortError') return;
          setRemoteResults([]);
          setRemoteStatus('offline');
        });
      return () => controller.abort();
    }

    setRemoteResults([]);
    setRemoteSources({ imdb: 0, wikipedia: 0, tvmaze: 0, anilist: 0 });
    setRemoteStatus('idle');
  }, [query, activeCountry, activeLanguage, activeIndustry]);

  const toggleProvider = (provider: ProviderSource) => {
    setActiveProviders((prev) => {
      const next = new Set(prev);
      if (next.has(provider)) next.delete(provider);
      else next.add(provider);
      return next;
    });
  };

  const mergedCatalog = useMemo(() => {
    const existingIds = new Set(items.map((i) => i.id));
    const existingKeys = new Set(
      items.map((i) => `${i.title.trim().toLowerCase()}:${i.year || ''}`)
    );
    const existingImdbIds = new Set(
      items.map((i) => i.externalId).filter((id): id is string => Boolean(id))
    );

    const unsavedCatalog = CATALOG_ITEMS.filter((cat) => {
      if (existingIds.has(cat.id)) return false;
      const key = `${cat.title.trim().toLowerCase()}:${cat.year || ''}`;
      if (existingKeys.has(key)) return false;
      existingKeys.add(key);
      if (cat.externalId) existingImdbIds.add(cat.externalId);
      return true;
    });

    const freshExternal = remoteResults.filter((ext) => {
      if (ext.externalId && existingImdbIds.has(ext.externalId)) return false;
      const key = `${ext.title.trim().toLowerCase()}:${ext.year || ''}`;
      return !existingKeys.has(key);
    });
    return [...items, ...unsavedCatalog, ...freshExternal];
  }, [items, remoteResults]);

  const availableLanguages = useMemo(() => {
    if (activeCountry === 'All Countries' && activeIndustry === 'All') return [];
    const set = new Set<string>();
    for (const item of mergedCatalog) {
      const countryMatch =
        activeCountry === 'All Countries' ||
        item.country.toLowerCase() === activeCountry.toLowerCase();
      if (countryMatch && item.language && item.language !== 'Unknown') {
        set.add(item.language);
      }
    }
    const list = Array.from(set).sort((a, b) => a.localeCompare(b));
    return list.length > 1 ? ['All Languages', ...list] : [];
  }, [mergedCatalog, activeCountry, activeIndustry]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const indKeys = activeIndustry !== 'All' ? INDUSTRY_KEYWORDS[activeIndustry] || [activeIndustry.toLowerCase()] : [];

    const list = mergedCatalog.filter((item) => {
      const typeOk =
        activeType === 'all' ||
        (activeType === 'upcoming'
          ? Boolean(item.isUpcoming || item.status === 'upcoming')
          : item.category === activeType);

      const countryOk =
        activeCountry === 'All Countries' ||
        item.country.toLowerCase() === activeCountry.toLowerCase() ||
        // Keep exact remote title matches visible when searching across all sites so unknown-country IMDb hits are never silently dropped
        (q.length >= 2 && item.country === 'Global' && item.title.toLowerCase().includes(q));

      const langOk =
        activeLanguage === 'All Languages' ||
        item.language.toLowerCase() === activeLanguage.toLowerCase() ||
        (item.tags || []).some((t) => t.toLowerCase() === activeLanguage.toLowerCase());

      const industryOk =
        activeIndustry === 'All' ||
        (activeIndustry === 'Indian OTT'
          ? item.country === 'India' && item.category === 'series'
          : activeIndustry === 'Hollywood'
          ? (item.country === 'USA' || item.country === 'UK' || item.country === 'Canada') && item.category === 'movie'
          : activeIndustry === 'Anime'
          ? item.category === 'anime'
          : (() => {
              const hay = `${item.language} ${item.subCategory || ''} ${(item.tags || []).join(' ')} ${item.country}`.toLowerCase();
              return indKeys.some((kw) => hay.includes(kw));
            })());

      const platformOk =
        activePlatform === 'All Platforms' ||
        item.platform.toLowerCase().includes(activePlatform.toLowerCase());

      const providerOk =
        activeProviders.size === 0 ||
        (activeProviders.has('Local') && items.some((saved) => saved.id === item.id)) ||
        activeProviders.has(item.source);

      const textOk =
        !q ||
        item.title.toLowerCase().includes(q) ||
        (item.altTitle || '').toLowerCase().includes(q) ||
        (item.subCategory || '').toLowerCase().includes(q) ||
        item.country.toLowerCase().includes(q) ||
        item.language.toLowerCase().includes(q) ||
        item.platform.toLowerCase().includes(q) ||
        item.source.toLowerCase().includes(q) ||
        (item.cast || '').toLowerCase().includes(q) ||
        (item.tags || []).some((tag) => tag.toLowerCase().includes(q)) ||
        (item.notes || '').toLowerCase().includes(q);

      return typeOk && countryOk && langOk && industryOk && platformOk && providerOk && textOk;
    });

    const sorted = [...list];
    if (sortMode === 'rating') {
      sorted.sort((a, b) => (b.personalRating ?? b.rating ?? 0) - (a.personalRating ?? a.rating ?? 0));
    } else if (sortMode === 'newest') {
      sorted.sort((a, b) => b.year - a.year);
    } else if (sortMode === 'title') {
      sorted.sort((a, b) => a.title.localeCompare(b.title));
    } else if (q.length >= 2) {
      // Preserve relevance: exact title match first, then local/IMDb with posters, then newest
      sorted.sort((a, b) => {
        const aExact = a.title.trim().toLowerCase() === q ? 1 : 0;
        const bExact = b.title.trim().toLowerCase() === q ? 1 : 0;
        if (aExact !== bExact) return bExact - aExact;
        const aPoster = a.posterUrl ? 1 : 0;
        const bPoster = b.posterUrl ? 1 : 0;
        if (aPoster !== bPoster) return bPoster - aPoster;
        return b.year - a.year;
      });
    }
    return sorted;
  }, [
    mergedCatalog,
    query,
    activeType,
    activeCountry,
    activeIndustry,
    activeLanguage,
    activePlatform,
    activeProviders,
    sortMode,
  ]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onQueryChange(query);
  };

  const localItemIds = useMemo(() => new Set(items.map((i) => i.id)), [items]);

  const getProviderCount = (provider: ProviderSource): number | null => {
    if (provider === 'IMDb' && remoteSources.imdb > 0) return remoteSources.imdb;
    if (provider === 'Wikipedia' && remoteSources.wikipedia > 0) return remoteSources.wikipedia;
    if (provider === 'TVmaze' && remoteSources.tvmaze > 0) return remoteSources.tvmaze;
    if (provider === 'AniList' && remoteSources.anilist > 0) return remoteSources.anilist;
    return null;
  };

  const handleIndustryClick = (industry: string) => {
    setActiveIndustry(industry);
    setActiveLanguage('All Languages');
    if (['Bollywood', 'Tollywood', 'Kollywood', 'Mollywood', 'Sandalwood', 'Bengali', 'Marathi', 'Gujarati', 'Punjabi', 'Bhojpuri', 'Assamese', 'Odia', 'Indian OTT'].includes(industry)) {
      setActiveCountry('India');
    } else if (industry === 'Hollywood') {
      setActiveCountry('USA');
    } else if (industry === 'K-Drama') {
      setActiveCountry('South Korea');
    } else if (industry === 'Anime') {
      setActiveCountry('Japan');
    } else if (industry === 'All') {
      setActiveCountry('All Countries');
    }
  };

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
                IMDb · Wiki · OTT · Live Search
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
              Search any movie, web series, indie, or regional title live across IMDb, Wikipedia, TVmaze, AniList &amp; your Local Vault.
            </p>
          </div>
        </div>

        {/* Universal Search Bar */}
        <form
          onSubmit={handleSubmit}
          role="search"
          className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-electric-purple transition-colors"
        >
          {remoteStatus === 'loading' ? (
            <RefreshCw className="w-[18px] h-[18px] text-cyan-accent-light dark:text-cyan-accent shrink-0 animate-spin" aria-hidden="true" />
          ) : (
            <Search className="w-[18px] h-[18px] text-cyan-accent-light dark:text-cyan-accent shrink-0" aria-hidden="true" />
          )}
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              onQueryChange(e.target.value);
            }}
            aria-label="Search across Local Vault, IMDb, Wikipedia, TVmaze, and AniList"
            placeholder="Search any movie or show (e.g. Immortal, Kantara, Panchayat, Dune)..."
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
            const isSyncing =
              remoteStatus === 'loading' &&
              (provider === 'IMDb' || provider === 'Wikipedia' || provider === 'TVmaze' || provider === 'AniList');
            const liveCount = getProviderCount(provider);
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
                <span>
                  {provider}
                  {liveCount !== null ? ` (${liveCount})` : ''}
                </span>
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
        {/* Type Tabs + Cinema Industry + Country + Language + OTT Platform + Sort */}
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

          {/* Cinema Industry Strip (Hollywood, Bollywood, Tollywood, Kollywood, Mollywood, Sandalwood, Regional East/West/North/South) */}
          <div
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar"
            role="group"
            aria-label="Filter by cinema industry"
          >
            {CINEMA_INDUSTRIES.map((industry) => {
              const active = activeIndustry === industry;
              return (
                <button
                  key={industry}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleIndustryClick(industry)}
                  className={`shrink-0 px-3 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-electric-purple text-white border-electric-purple'
                      : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant hover:border-electric-purple'
                  }`}
                >
                  {industry}
                </button>
              );
            })}
          </div>

          {/* Country Filter Strip */}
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
                  onClick={() => {
                    setActiveCountry(country);
                    setActiveLanguage('All Languages');
                    if (country === 'All Countries') setActiveIndustry('All');
                  }}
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

          {/* Language Filter Strip (auto-populated for selected country/industry) */}
          {availableLanguages.length > 0 && (
            <div
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar"
              role="group"
              aria-label="Filter by language"
            >
              {availableLanguages.map((lang) => {
                const active = activeLanguage === lang;
                return (
                  <button
                    key={lang}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setActiveLanguage(lang)}
                    className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-cyan-accent text-[#402D00] border-cyan-accent font-semibold'
                        : 'bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`}
                  >
                    {lang}
                  </button>
                );
              })}
            </div>
          )}

          {/* Count + OTT Platform Select + Sort */}
          <div className="flex flex-wrap items-center justify-between gap-3 relative">
            <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {remoteStatus === 'loading'
                ? 'Searching IMDb, Wikipedia, TVmaze & AniList...'
                : remoteStatus === 'offline'
                ? `Showing ${filtered.length} local result${filtered.length === 1 ? '' : 's'} · Live lookup offline`
                : `Showing ${filtered.length} merged result${filtered.length === 1 ? '' : 's'}${
                    remoteResults.length > 0 ? ' · Live from IMDb, Wiki, TVmaze & AniList' : ''
                  }`}
            </p>

            <div className="flex items-center gap-3">
              <label className="sr-only" htmlFor="ott-platform-filter">
                Filter by OTT platform
              </label>
              <select
                id="ott-platform-filter"
                value={activePlatform}
                onChange={(e) => setActivePlatform(e.target.value)}
                className="px-2.5 py-1 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-electric-purple cursor-pointer"
              >
                <option value="All Platforms">All OTT Platforms</option>
                {PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>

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
        </div>

        {/* Results List */}
        {filtered.length === 0 && remoteStatus !== 'loading' ? (
          <div className="p-8 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-center flex flex-col items-center gap-3">
            <p className="text-base font-semibold text-light-on-surface dark:text-dark-on-surface">
              No matches found for &ldquo;{query || activeIndustry || activeType}&rdquo;
            </p>
            <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-sm">
              Try resetting the industry/country filter to search globally across IMDb, Wikipedia, TVmaze &amp; AniList, or add it manually.
            </p>
            <div className="flex items-center gap-2 mt-1 flex-wrap justify-center">
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  onQueryChange('');
                  setActiveType('all');
                  setActiveCountry('All Countries');
                  setActiveIndustry('All');
                  setActiveLanguage('All Languages');
                  setActivePlatform('All Platforms');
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
                    onClick={() => onOpenDetail(item)}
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
                          {item.subCategory || (isUpcoming ? 'Upcoming' : CATEGORY_LABELS[item.category])} · {item.source}
                        </span>
                        <span className="font-mono text-light-on-surface dark:text-dark-on-surface tabular-nums shrink-0">
                          {isUpcoming
                            ? item.releaseDateLabel || String(item.year)
                            : rating
                            ? `${rating.toFixed(1)}★`
                            : String(item.year)}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenDetail(item)}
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
                        {item.year} · {item.country}
                        {item.language && item.language !== 'Unknown' ? ` · ${item.language}` : ''} ·{' '}
                        {item.platform}
                      </p>

                      {(item.cast || item.notes) && (
                        <p className="text-[11px] text-light-on-surface-variant/90 dark:text-dark-on-surface-variant/90 line-clamp-1">
                          {item.cast ? `Cast: ${item.cast}` : item.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      {isUpcoming && isLocal ? (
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
                        <div className="flex items-center gap-1.5 flex-wrap w-full">
                          <button
                            type="button"
                            onClick={() => onSaveExternal(item, 'watch_later')}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant text-xs font-semibold cursor-pointer whitespace-nowrap hover:border-electric-purple"
                          >
                            <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Save</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onSaveExternal(item, 'watched')}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-electric-purple text-white text-xs font-semibold cursor-pointer whitespace-nowrap hover:bg-electric-purple-hover"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Watched</span>
                          </button>
                          {item.externalUrl && /^https?:\/\//i.test(item.externalUrl) && (
                            <a
                              href={item.externalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Open ${item.title} on ${item.source}`}
                              className="ml-auto inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold text-cyan-accent-light dark:text-cyan-accent hover:underline whitespace-nowrap"
                            >
                              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{item.source}</span>
                            </a>
                          )}
                        </div>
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
