import { useMemo } from 'react';
import {
  CheckCircle2,
  Clock,
  Film,
  Globe2,
  Star,
} from 'lucide-react';
import { CATEGORY_LABELS } from '../data/seedData';
import type { ActivityEntry, MediaItem } from '../types/vault';
import { WatchVaultLogo } from './AppShell';

interface StatsViewProps {
  items: MediaItem[];
  activities: ActivityEntry[];
  stats: {
    totalSaved: number;
    watchingItems: MediaItem[];
    watchLaterItems: MediaItem[];
    watchedItems: MediaItem[];
    totalHours: number;
    totalEpisodesTicked: number;
    avgRating: number;
    formatCounts: Record<string, number>;
    countryCounts: Record<string, number>;
  };
  onOpenDetail: (item: MediaItem) => void;
}

const BAR_COLORS: Record<string, string> = {
  movie: 'bg-electric-purple',
  series: 'bg-cyan-accent',
  anime: 'bg-completed-green',
  youtube: 'bg-[#7A8FFF]',
  podcast: 'bg-[#D8A84E]',
  live: 'bg-[#68D391]',
};

export function StatsView({ items, activities, stats, onOpenDetail }: StatsViewProps) {
  const formatEntries = useMemo(() => {
    const entries = Object.entries(stats.formatCounts)
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1]);
    return entries;
  }, [stats.formatCounts]);

  const maxFormat = Math.max(1, ...formatEntries.map(([, c]) => c));

  const countryEntries = useMemo(() => {
    return Object.entries(stats.countryCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [stats.countryCounts]);

  const maxCountry = Math.max(1, ...countryEntries.map(([, c]) => c));

  const topRated = useMemo(() => {
    return items
      .filter((i) => !i.isUpcoming && (i.personalRating ?? i.rating))
      .sort((a, b) => (b.personalRating ?? b.rating ?? 0) - (a.personalRating ?? a.rating ?? 0))
      .slice(0, 4);
  }, [items]);

  const handleOpenActivity = (itemId: string) => {
    const found = items.find((i) => i.id === itemId);
    if (found) onOpenDetail(found);
  };

  return (
    <div className="flex flex-col gap-6">
      <header className="px-4 md:px-8 pt-5 md:pt-7 flex flex-col gap-3">
        <div className="flex items-center gap-2.5 md:hidden">
          <WatchVaultLogo />
          <div className="flex flex-col">
            <span className="font-display text-lg font-bold leading-none text-light-on-surface dark:text-dark-on-surface">
              WatchVault
            </span>
            <span className="mt-0.5 font-mono text-[11px] text-completed-green-light dark:text-completed-green">
              Local Vault · Insights
            </span>
          </div>
        </div>

        <div>
          <h1 className="font-display text-[28px] md:text-3xl font-bold text-light-on-surface dark:text-dark-on-surface">
            Vault Stats
          </h1>
          <p className="mt-1 text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Computed locally from your watch history, ticked episodes, and personal ratings.
          </p>
        </div>
      </header>

      <main className="px-4 md:px-8 flex flex-col gap-6">
        {/* KPI Row */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
          <article className="p-4 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Total Watch Time
              </span>
              <Clock className="w-4 h-4 text-cyan-accent-light dark:text-cyan-accent" aria-hidden="true" />
            </div>
            <div>
              <p className="font-display text-3xl font-bold leading-none tabular-nums">
                {stats.totalHours}h
              </p>
              <p className="mt-1 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                ~{Math.round(stats.totalHours / 24 * 10) / 10} days logged
              </p>
            </div>
          </article>

          <article className="p-4 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Episodes Ticked
              </span>
              <CheckCircle2 className="w-4 h-4 text-completed-green-light dark:text-completed-green" aria-hidden="true" />
            </div>
            <div>
              <p className="font-display text-3xl font-bold leading-none tabular-nums">
                {stats.totalEpisodesTicked}
              </p>
              <p className="mt-1 text-xs text-completed-green-light dark:text-completed-green tabular-nums">
                {stats.watchingItems.length} active right now
              </p>
            </div>
          </article>

          <article className="p-4 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Titles Completed
              </span>
              <Film className="w-4 h-4 text-light-primary dark:text-dark-primary" aria-hidden="true" />
            </div>
            <div>
              <p className="font-display text-3xl font-bold leading-none tabular-nums">
                {stats.watchedItems.length}
              </p>
              <p className="mt-1 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                of {stats.totalSaved} saved
              </p>
            </div>
          </article>

          <article className="p-4 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Average Rating
              </span>
              <Star className="w-4 h-4 text-cyan-accent-light dark:text-cyan-accent" aria-hidden="true" />
            </div>
            <div>
              <p className="font-display text-3xl font-bold leading-none tabular-nums">
                {stats.avgRating > 0 ? stats.avgRating.toFixed(1) : '—'}
              </p>
              <p className="mt-1 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Out of 10
              </p>
            </div>
          </article>
        </section>

        {/* Breakdown Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
          {/* Format Breakdown */}
          <section className="p-5 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-4">
            <h2 className="font-display text-lg font-semibold text-light-on-surface dark:text-dark-on-surface">
              By Format
            </h2>
            <div className="flex flex-col gap-3">
              {formatEntries.length === 0 ? (
                <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Add titles to your library to see your format breakdown.
                </p>
              ) : (
              formatEntries.map(([key, count]) => (
                <div key={key} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-light-on-surface dark:text-dark-on-surface">
                      {CATEGORY_LABELS[key] || key}
                    </span>
                    <span className="font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      {count} title{count === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-light-surface-container-highest dark:bg-dark-surface-container-highest overflow-hidden">
                    <div
                      className={`h-full rounded-full ${BAR_COLORS[key] || 'bg-electric-purple'} transition-all duration-300`}
                      style={{ width: `${Math.round((count / maxFormat) * 100)}%` }}
                    />
                  </div>
                </div>
              ))
              )}
            </div>
          </section>

          {/* Origin Breakdown */}
          <section className="p-5 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-light-on-surface dark:text-dark-on-surface">
                By Country &amp; Origin
              </h2>
              <Globe2 className="w-4 h-4 text-cyan-accent-light dark:text-cyan-accent" aria-hidden="true" />
            </div>
            <div className="flex flex-col gap-3">
              {countryEntries.length === 0 ? (
                <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Your country and regional cinema breakdown will appear here once you save titles.
                </p>
              ) : (
              countryEntries.map(([country, count]) => (
                <div key={country} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-light-on-surface dark:text-dark-on-surface">
                      {country}
                    </span>
                    <span className="font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      {count}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-light-surface-container-highest dark:bg-dark-surface-container-highest overflow-hidden">
                    <div
                      className="h-full rounded-full bg-cyan-accent transition-all duration-300"
                      style={{ width: `${Math.round((count / maxCountry) * 100)}%` }}
                    />
                  </div>
                </div>
              ))
              )}
            </div>
          </section>
        </div>

        {/* Top Rated & Activity Timeline */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
          <section className="p-5 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-3">
            <h2 className="font-display text-lg font-semibold text-light-on-surface dark:text-dark-on-surface">
              Highest Rated in Vault
            </h2>
            {topRated.length === 0 ? (
              <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Rate or save titles in your library to highlight your favorites here.
              </p>
            ) : (
            <div className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
              {topRated.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenDetail(item)}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left hover:opacity-85 transition-opacity cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums w-5">
                      0{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                        {item.title}
                      </p>
                      <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {CATEGORY_LABELS[item.category]} · {item.year} · {item.country}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-sm font-semibold text-cyan-accent-light dark:text-cyan-accent tabular-nums shrink-0">
                    {(item.personalRating ?? item.rating ?? 0).toFixed(1)}★
                  </span>
                </button>
              ))}
            </div>
            )}
          </section>

          <section className="p-5 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-3">
            <h2 className="font-display text-lg font-semibold text-light-on-surface dark:text-dark-on-surface">
              Activity Timeline
            </h2>
            {activities.length === 0 ? (
              <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Your ticks, completions, and imports will appear here.
              </p>
            ) : (
              <div className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant max-h-72 overflow-y-auto pr-1">
                {activities.slice(0, 10).map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => handleOpenActivity(act.itemId)}
                    className="w-full py-2.5 flex items-start justify-between gap-3 text-left hover:opacity-85 transition-opacity cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                        {act.itemTitle}
                      </p>
                      <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {act.detail}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0 mt-0.5">
                      {act.dateLabel}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
