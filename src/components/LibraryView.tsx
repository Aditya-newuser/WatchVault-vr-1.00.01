import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Dices,
  Play,
  Plus,
  Search,
  SkipForward,
  SlidersHorizontal,
} from 'lucide-react';
import { CATEGORY_LABELS } from '../data/seedData';
import type { LibraryTab, MediaItem } from '../types/vault';
import { WatchVaultLogo } from './AppShell';
import { PosterImage } from './PosterImage';

interface LibraryViewProps {
  items: MediaItem[];
  activeTab: LibraryTab;
  onTabChange: (tab: LibraryTab) => void;
  onToggleWatched: (id: string) => void;
  onAdvanceEpisode: (id: string) => void;
  onStartWatching: (id: string) => void;
  onOpenDetail: (item: MediaItem) => void;
  onAddCustom: () => void;
  onImportPlaylist: () => void;
}

const WATCH_LATER_TAGS = ['All', 'Must Watch', 'K-Dramas', 'High Priority'];

export function LibraryView({
  items,
  activeTab,
  onTabChange,
  onToggleWatched,
  onAdvanceEpisode,
  onStartWatching,
  onOpenDetail,
  onAddCustom,
  onImportPlaylist,
}: LibraryViewProps) {
  const [filterText, setFilterText] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [showFilters, setShowFilters] = useState(false);
  const [laterTag, setLaterTag] = useState('All');

  const libraryItems = useMemo(() => items.filter((i) => !i.isUpcoming), [items]);

  const matchesSearchAndCat = (item: MediaItem) => {
    const q = filterText.trim().toLowerCase();
    const qOk =
      !q ||
      item.title.toLowerCase().includes(q) ||
      (item.altTitle || '').toLowerCase().includes(q) ||
      item.platform.toLowerCase().includes(q) ||
      item.country.toLowerCase().includes(q);
    const catOk = categoryFilter === 'all' || item.category === categoryFilter;
    return qOk && catOk;
  };

  const watchedList = useMemo(
    () => libraryItems.filter((i) => i.status === 'watched' && matchesSearchAndCat(i)),
    [libraryItems, filterText, categoryFilter]
  );

  const watchLaterAll = useMemo(
    () => libraryItems.filter((i) => (i.status === 'watch_later' || i.status === 'on_hold') && matchesSearchAndCat(i)),
    [libraryItems, filterText, categoryFilter]
  );

  const watchLaterFiltered = useMemo(() => {
    if (laterTag === 'All') return watchLaterAll;
    return watchLaterAll.filter(
      (i) =>
        (i.tags && i.tags.includes(laterTag)) ||
        (laterTag === 'K-Dramas' && (i.subCategory === 'K-Drama' || i.country === 'South Korea'))
    );
  }, [watchLaterAll, laterTag]);

  const watchingList = useMemo(
    () => libraryItems.filter((i) => i.status === 'watching' && matchesSearchAndCat(i)),
    [libraryItems, filterText, categoryFilter]
  );

  const handleSurprise = () => {
    const pool = watchLaterFiltered.length > 0 ? watchLaterFiltered : watchLaterAll;
    if (pool.length === 0) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    onOpenDetail(pick);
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
                Local Vault · Synced
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            aria-label="Sort and filter library"
            className={`w-10 h-10 rounded-full flex items-center justify-center border transition-colors cursor-pointer ${
              showFilters
                ? 'bg-electric-purple text-white border-electric-purple'
                : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-outline-variant'
            }`}
          >
            <SlidersHorizontal className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-baseline justify-between gap-3">
          <div>
            <h1 className="font-display text-[28px] md:text-3xl font-bold text-light-on-surface dark:text-dark-on-surface">
              My Library
            </h1>
            <p className="hidden md:block mt-1 text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Your personal permanent log, active watchlist, and episode progress tracker.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-xs font-semibold cursor-pointer hover:border-electric-purple"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Filter</span>
            </button>
            <span className="font-mono text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {libraryItems.length} saved
            </span>
          </div>
        </div>

        {/* Search Input */}
        <div className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant focus-within:border-electric-purple transition-colors">
          <Search className="w-[18px] h-[18px] text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0" aria-hidden="true" />
          <input
            type="search"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            aria-label="Filter your saved library"
            placeholder="Filter your saved titles..."
            className="w-full bg-transparent border-none p-0 text-sm text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:outline-none focus:ring-0"
          />
        </div>

        {showFilters && (
          <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
            <span className="text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant mr-1">
              Format:
            </span>
            {['all', 'movie', 'series', 'anime', 'youtube', 'podcast', 'live'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-2.5 py-1 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                  categoryFilter === cat
                    ? 'bg-electric-purple text-white'
                    : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant'
                }`}
              >
                {cat === 'all' ? 'All Formats' : CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>
        )}
      </header>

      <main className="px-4 md:px-8 flex flex-col gap-5">
        {/* 3-Tab Switcher */}
        <div
          role="tablist"
          aria-label="Library collections"
          className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant max-w-xl"
        >
          {(
            [
              { id: 'watched', label: 'Watched', count: watchedList.length },
              { id: 'watch_later', label: 'Watch Later', count: watchLaterAll.length },
              { id: 'watching', label: 'Watching', count: watchingList.length },
            ] as Array<{ id: LibraryTab; label: string; count: number }>
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => onTabChange(tab.id)}
                className={`px-2 py-2.5 rounded-lg text-xs font-semibold text-center transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-electric-purple text-white'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                {tab.label} <span className="font-mono opacity-85 tabular-nums">({tab.count})</span>
              </button>
            );
          })}
        </div>

        {/* PANEL 1: Watched */}
        {activeTab === 'watched' && (
          <div role="tabpanel" className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {watchedList.length} completed · Sorted by recent
              </span>
              <span className="font-mono text-completed-green-light dark:text-completed-green">
                Permanent Log
              </span>
            </div>

            {watchedList.length === 0 ? (
              <EmptyState
                title="No watched titles yet"
                subtitle="Tick any movie, episode, or essay to keep it logged here forever."
                actionLabel="Add Custom Title"
                onAction={onAddCustom}
              />
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {watchedList.map((item) => (
                  <article
                    key={item.id}
                    className="p-3.5 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex items-center gap-3.5 hover:border-electric-purple/60 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenDetail(item)}
                      className="shrink-0 rounded-lg overflow-hidden cursor-pointer"
                    >
                      <PosterImage
                        src={item.posterUrl}
                        alt={`${item.title} poster`}
                        title={item.title}
                        category={item.category}
                        fallbackTone={item.fallbackTone}
                        className="w-16 h-24 rounded-lg"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenDetail(item)}
                      className="flex-1 min-w-0 flex flex-col gap-1 text-left cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-completed-green-light dark:text-completed-green">
                          {CATEGORY_LABELS[item.category]} · Completed
                        </span>
                        <span className="font-mono text-light-on-surface dark:text-dark-on-surface tabular-nums">
                          {(item.personalRating ?? item.rating ?? 0).toFixed(1)}★
                        </span>
                      </div>
                      <h2 className="text-base font-semibold text-light-on-surface dark:text-dark-on-surface line-through opacity-75 truncate">
                        {item.title}
                      </h2>
                      <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums truncate">
                        Watched {item.lastWatchedLabel || 'Recently'} · {item.platform}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleWatched(item.id)}
                      aria-label={`Undo watched status for ${item.title}`}
                      className="w-10 h-10 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-completed-green-light dark:text-completed-green border border-completed-green flex items-center justify-center shrink-0 hover:scale-105 transition-transform cursor-pointer"
                    >
                      <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                    </button>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* PANEL 2: Watch Later */}
        {activeTab === 'watch_later' && (
          <div role="tabpanel" className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {WATCH_LATER_TAGS.map((tag) => {
                  const active = laterTag === tag;
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setLaterTag(tag)}
                      className={`shrink-0 px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap border ${
                        active
                          ? 'bg-electric-purple text-white border-electric-purple'
                          : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant'
                      }`}
                    >
                      {tag === 'All' ? `All (${watchLaterAll.length})` : tag}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={handleSurprise}
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high text-cyan-accent-light dark:text-cyan-accent border border-light-outline-variant dark:border-dark-outline-variant text-xs font-semibold cursor-pointer hover:border-cyan-accent whitespace-nowrap"
              >
                <Dices className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Surprise</span>
              </button>
            </div>

            {watchLaterFiltered.length === 0 ? (
              <EmptyState
                title="Watch Later queue is empty"
                subtitle="Import a playlist from YouTube or streaming apps, or save titles from Explore."
                actionLabel="Import Playlist"
                onAction={onImportPlaylist}
              />
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {watchLaterFiltered.map((item) => (
                  <article
                    key={item.id}
                    className="p-3.5 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex gap-3.5 hover:border-electric-purple/60 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenDetail(item)}
                      className="shrink-0 rounded-lg overflow-hidden cursor-pointer"
                    >
                      <PosterImage
                        src={item.posterUrl}
                        alt={`${item.title} poster`}
                        title={item.title}
                        category={item.category}
                        fallbackTone={item.fallbackTone}
                        className="w-16 h-24 rounded-lg"
                      />
                    </button>
                    <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenDetail(item)}
                        className="flex flex-col gap-0.5 text-left cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-cyan-accent-light dark:text-cyan-accent truncate">
                            {item.status === 'on_hold'
                              ? 'On Hold'
                              : item.tags?.[0] || item.subCategory || CATEGORY_LABELS[item.category]}
                            {' · '}
                            {CATEGORY_LABELS[item.category]}
                          </span>
                          <span className="font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
                            {item.totalEpisodes ? `${item.totalEpisodes} Eps` : `${item.runtimeMinutes}m`}
                          </span>
                        </div>
                        <h2 className="text-base font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                          {item.title}
                        </h2>
                        <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-1">
                          {item.notes || `${item.year} · ${item.country} · ${item.platform}`}
                        </p>
                      </button>

                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => onToggleWatched(item.id)}
                          aria-label={`Mark ${item.title} watched`}
                          className="w-8 h-8 rounded-full flex items-center justify-center border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-completed-green hover:border-completed-green transition-colors cursor-pointer"
                        >
                          <Circle className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onStartWatching(item.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-electric-purple text-white text-xs font-semibold hover:bg-electric-purple-hover active:scale-95 transition-all cursor-pointer whitespace-nowrap"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                          <span>Start Watching</span>
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* PANEL 3: Watching */}
        {activeTab === 'watching' && (
          <div role="tabpanel" className="flex flex-col gap-3">
            <div className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {watchingList.length} active title{watchingList.length === 1 ? '' : 's'} · Episode progress saved locally
            </div>

            {watchingList.length === 0 ? (
              <EmptyState
                title="No active shows right now"
                subtitle="Start something from your Watch Later queue to track episode-by-episode progress."
                actionLabel="Browse Watch Later"
                onAction={() => onTabChange('watch_later')}
              />
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                {watchingList.map((item) => {
                  const total = item.totalEpisodes || 1;
                  const current = item.currentEpisode || 0;
                  const left = Math.max(0, total - current);
                  const pct = Math.min(100, Math.round((current / total) * 100));
                  const seasonPad = String(item.seasonNumber || 1).padStart(2, '0');
                  const epPad = String(current).padStart(2, '0');

                  return (
                    <article
                      key={item.id}
                      className="p-4 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-3.5 hover:border-electric-purple/60 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenDetail(item)}
                        className="flex items-start gap-3.5 text-left cursor-pointer"
                      >
                        <PosterImage
                          src={item.posterUrl}
                          alt={`${item.title} poster`}
                          title={item.title}
                          category={item.category}
                          fallbackTone={item.fallbackTone}
                          className="w-16 h-24 rounded-lg shrink-0"
                        />
                        <div className="flex-1 min-w-0 flex flex-col gap-1">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-cyan-accent-light dark:text-cyan-accent truncate">
                              {CATEGORY_LABELS[item.category]} · {item.platform}
                            </span>
                            <span className="font-mono text-light-on-surface dark:text-dark-on-surface tabular-nums">
                              {pct}%
                            </span>
                          </div>
                          <h2 className="text-base font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                            {item.title}
                          </h2>
                          <p className="font-mono text-xs text-cyan-accent-light dark:text-cyan-accent tabular-nums">
                            {item.totalEpisodes
                              ? `S${seasonPad} · E${epPad}/${total} · ${left} left`
                              : `${item.runtimeMinutes}m · In progress`}
                          </p>
                        </div>
                      </button>

                      <div className="w-full h-1.5 rounded-full bg-light-surface-container-highest dark:bg-dark-surface-container-highest overflow-hidden">
                        <div
                          className="h-full rounded-full bg-cyan-accent transition-all duration-200"
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Last watched {item.lastWatchedLabel || 'Today'}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            item.totalEpisodes ? onAdvanceEpisode(item.id) : onToggleWatched(item.id)
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-electric-purple text-white text-xs font-semibold hover:bg-electric-purple-hover active:scale-95 transition-all cursor-pointer whitespace-nowrap"
                        >
                          {item.totalEpisodes ? (
                            <>
                              <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Next Episode</span>
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Mark Watched</span>
                            </>
                          )}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

function EmptyState({
  title,
  subtitle,
  actionLabel,
  onAction,
}: {
  title: string;
  subtitle: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <div className="p-8 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-center flex flex-col items-center gap-2.5">
      <p className="text-base font-semibold text-light-on-surface dark:text-dark-on-surface">{title}</p>
      <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-xs">
        {subtitle}
      </p>
      <button
        type="button"
        onClick={onAction}
        className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-electric-purple text-white text-xs font-semibold cursor-pointer hover:bg-electric-purple-hover"
      >
        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{actionLabel}</span>
      </button>
    </div>
  );
}
