import { useEffect, useState } from 'react';
import {
  Bell,
  BookmarkPlus,
  CheckCircle2,
  ExternalLink,
  Film,
  Play,
  SkipForward,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { CATEGORY_LABELS } from '../data/seedData';
import type { MediaItem, WatchStatus } from '../types/vault';
import { PosterImage } from './PosterImage';

interface TrailerData {
  found: boolean;
  videoId?: string;
  title?: string;
  channel?: string;
  duration?: string;
  thumbnailUrl?: string;
  watchUrl?: string;
  embedUrl?: string;
  searchUrl?: string;
}

interface TitleDetailModalProps {
  item: MediaItem;
  isUnsavedPreview?: boolean;
  onSaveExternal?: (item: MediaItem, status: WatchStatus) => void;
  onClose: () => void;
  onUpdateStatus: (id: string, status: WatchStatus) => void;
  onUpdateFields: (id: string, patch: Partial<MediaItem>) => void;
  onToggleEpisode: (id: string, epNumber: number) => void;
  onAdvanceEpisode: (id: string) => void;
  onToggleReminder: (id: string) => void;
  onDelete: (id: string) => void;
}

const STATUS_OPTIONS: Array<{ id: WatchStatus; label: string }> = [
  { id: 'watch_later', label: 'Watch Later' },
  { id: 'watching', label: 'Watching' },
  { id: 'watched', label: 'Watched' },
  { id: 'on_hold', label: 'On Hold' },
];

export function TitleDetailModal({
  item,
  isUnsavedPreview = false,
  onSaveExternal,
  onClose,
  onUpdateStatus,
  onUpdateFields,
  onToggleEpisode,
  onAdvanceEpisode,
  onToggleReminder,
  onDelete,
}: TitleDetailModalProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [trailer, setTrailer] = useState<TrailerData | null>(null);
  const [trailerLoading, setTrailerLoading] = useState(true);
  const [isPlayingTrailer, setIsPlayingTrailer] = useState(false);
  const [thumbFailed, setThumbFailed] = useState(false);

  // Fetch live official YouTube trailer thumbnail + embed URL whenever the selected title changes
  useEffect(() => {
    let active = true;
    setTrailer(null);
    setTrailerLoading(true);
    setIsPlayingTrailer(false);
    setThumbFailed(false);

    const params = new URLSearchParams({
      title: item.title,
      year: String(item.year || ''),
      language: item.language || '',
      category: item.category || '',
    });

    fetch(`/api/trailer?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('fail'))))
      .then((data: TrailerData) => {
        if (!active) return;
        setTrailer(data);
        setTrailerLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setTrailer({
          found: false,
          searchUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(
            `${item.title} ${item.year || ''} official trailer`.trim()
          )}`,
        });
        setTrailerLoading(false);
      });

    return () => {
      active = false;
    };
  }, [item.id, item.title, item.year, item.language, item.category]);

  const isEpisodic = Boolean(item.totalEpisodes && item.totalEpisodes > 1);
  const totalEps = item.totalEpisodes || 1;
  const watchedSet = new Set(item.watchedEpisodes || []);
  const currentEp = item.currentEpisode || watchedSet.size || 0;
  const pct = isEpisodic
    ? Math.min(100, Math.round((currentEp / totalEps) * 100))
    : item.status === 'watched'
    ? 100
    : 0;
  const ratingVal = item.personalRating ?? item.rating ?? 8.0;

  const heroBannerUrl =
    trailer?.found && trailer.thumbnailUrl && !thumbFailed
      ? trailer.thumbnailUrl
      : item.posterUrl;

  const hasYoutubeTrailer = Boolean(trailer?.found && trailer.videoId && trailer.embedUrl);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/70 backdrop-blur-sm p-0 md:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={item.title}
        className="w-full max-w-xl max-h-[92vh] rounded-t-3xl md:rounded-2xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col overflow-hidden"
      >
        {/* Scrollable Body including IMDb-style Backdrop Hero */}
        <div className="flex-1 overflow-y-auto">
          {/* Cinematic Hero Backdrop Thumbnail */}
          <div className="relative w-full h-44 sm:h-52 bg-[#0B0D14] overflow-hidden">
            {heroBannerUrl ? (
              <img
                src={heroBannerUrl}
                alt={`${item.title} backdrop thumbnail`}
                referrerPolicy="no-referrer"
                onError={() => setThumbFailed(true)}
                className="w-full h-full object-cover opacity-80"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#232A4A] via-[#151826] to-[#0B0D14]" />
            )}

            <div className="absolute inset-0 bg-gradient-to-t from-light-surface-container-lowest dark:from-dark-surface-container via-black/35 to-black/25" />

            {/* Top Floating Close Button */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close details"
              className="absolute top-3.5 right-3.5 z-10 w-9 h-9 rounded-full bg-black/65 text-white border border-white/20 flex items-center justify-center hover:bg-black/85 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Center Quick Play Trailer Action on Hero */}
            {hasYoutubeTrailer && !isPlayingTrailer && (
              <button
                type="button"
                onClick={() => {
                  setIsPlayingTrailer(true);
                  document.getElementById('detail-trailer-section')?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'center',
                  });
                }}
                className="absolute inset-0 flex items-center justify-center group cursor-pointer"
                aria-label={`Play ${item.title} official trailer`}
              >
                <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-black/70 text-white border border-white/30 text-xs font-semibold group-hover:bg-electric-purple group-hover:border-electric-purple transition-colors shadow-lg">
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>Play Trailer</span>
                </span>
              </button>
            )}
          </div>

          {/* Overlapping Actual Poster Thumbnail + Title Info */}
          <div className="px-5 -mt-12 relative z-10 flex items-end gap-4 pb-4 border-b border-light-outline-variant dark:border-dark-outline-variant">
            <PosterImage
              src={item.posterUrl}
              alt={`${item.title} poster`}
              title={item.title}
              category={item.category}
              fallbackTone={item.fallbackTone}
              className="w-24 h-36 rounded-xl shrink-0 shadow-2xl border-2 border-light-surface-container-lowest dark:border-dark-surface-container"
            />
            <div className="flex-1 min-w-0 pb-1">
              <span className="font-mono text-xs text-cyan-accent-light dark:text-cyan-accent block truncate">
                {item.subCategory || (item.isUpcoming ? 'Upcoming' : CATEGORY_LABELS[item.category])} · {item.source}
              </span>
              <h2 className="mt-0.5 font-display text-xl sm:text-2xl font-bold text-light-on-surface dark:text-dark-on-surface leading-tight">
                {item.title}
              </h2>
              {item.altTitle && (
                <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                  {item.altTitle}
                </p>
              )}
              <p className="mt-1.5 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {item.year} · {item.country}
                {item.language && item.language !== 'Unknown' ? ` · ${item.language}` : ''} · {item.runtimeMinutes}m
              </p>
              <p className="mt-0.5 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {item.platform}
                {item.isUpcoming && item.releaseDateLabel ? ` · Drops ${item.releaseDateLabel}` : ''}
              </p>
              {item.cast && (
                <p className="mt-0.5 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-1">
                  Cast: {item.cast}
                </p>
              )}
            </div>
          </div>

          <div className="px-5 py-4 flex flex-col gap-5">
            {/* IMDb-style Official YouTube Trailer Section */}
            <section id="detail-trailer-section" className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-light-on-surface dark:text-dark-on-surface inline-flex items-center gap-1.5">
                  <Film className="w-3.5 h-3.5 text-cyan-accent-light dark:text-cyan-accent" aria-hidden="true" />
                  <span>Trailer</span>
                </span>
                {trailer?.watchUrl && (
                  <a
                    href={trailer.watchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-accent-light dark:text-cyan-accent hover:underline whitespace-nowrap"
                  >
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    <span>Open on YouTube</span>
                  </a>
                )}
              </div>

              {trailerLoading ? (
                <div className="w-full aspect-video rounded-xl bg-light-surface-container dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant animate-pulse flex items-center justify-center">
                  <span className="text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Finding trailer on YouTube...
                  </span>
                </div>
              ) : hasYoutubeTrailer && isPlayingTrailer ? (
                <div className="w-full aspect-video rounded-xl overflow-hidden bg-black border border-light-outline-variant dark:border-dark-outline-variant">
                  <iframe
                    src={trailer?.embedUrl}
                    title={trailer?.title || `${item.title} trailer`}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    className="w-full h-full border-0"
                  />
                </div>
              ) : hasYoutubeTrailer && trailer ? (
                <button
                  type="button"
                  onClick={() => setIsPlayingTrailer(true)}
                  className="w-full rounded-xl overflow-hidden bg-light-surface-container dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant hover:border-electric-purple transition-colors flex flex-col sm:flex-row items-stretch text-left group cursor-pointer"
                >
                  <div className="relative w-full sm:w-48 aspect-video shrink-0 bg-black overflow-hidden">
                    <img
                      src={trailer.thumbnailUrl}
                      alt={trailer.title || `${item.title} trailer thumbnail`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-black/25 group-hover:bg-black/10 transition-colors flex items-center justify-center">
                      <span className="w-11 h-11 rounded-full bg-red-600 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                        <Play className="w-5 h-5 fill-current ml-0.5" aria-hidden="true" />
                      </span>
                    </div>
                    {trailer.duration && (
                      <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/80 font-mono text-[10px] font-semibold text-white tabular-nums">
                        {trailer.duration}
                      </span>
                    )}
                  </div>
                  <div className="p-3 flex-1 min-w-0 flex flex-col justify-center gap-1">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-cyan-accent-light dark:text-cyan-accent">
                      YouTube Trailer
                    </span>
                    <p className="text-sm font-semibold text-light-on-surface dark:text-dark-on-surface line-clamp-2 leading-snug">
                      {trailer.title}
                    </p>
                    <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      {trailer.channel} · Tap to play
                    </p>
                  </div>
                </button>
              ) : (
                <div className="p-3.5 rounded-xl bg-light-surface-container dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-3">
                  <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Trailer preview unavailable right now.
                  </span>
                  {trailer?.searchUrl && (
                    <a
                      href={trailer.searchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-electric-purple text-white text-xs font-semibold whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      <span>Search YouTube</span>
                    </a>
                  )}
                </div>
              )}
            </section>

            {/* Unsaved External Preview Actions vs Saved Vault Controls */}
            {isUnsavedPreview && onSaveExternal ? (
              <div className="flex flex-col gap-3">
                {item.notes && (
                  <p className="text-xs leading-relaxed text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {item.notes}
                  </p>
                )}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => onSaveExternal(item, 'watch_later')}
                    className="inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant text-sm font-semibold text-light-on-surface dark:text-dark-on-surface hover:border-electric-purple cursor-pointer"
                  >
                    <BookmarkPlus className="w-4 h-4" aria-hidden="true" />
                    <span>Save to Vault</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSaveExternal(item, 'watched')}
                    className="inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-electric-purple text-white text-sm font-semibold hover:bg-electric-purple-hover cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    <span>Mark Watched</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Status / Reminder */}
                {item.isUpcoming ? (
                  <button
                    type="button"
                    onClick={() => onToggleReminder(item.id)}
                    className={`w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer border ${
                      item.reminderEnabled
                        ? 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-completed-green-light dark:text-completed-green border-completed-green'
                        : 'bg-electric-purple text-white border-electric-purple hover:bg-electric-purple-hover'
                    }`}
                  >
                    <Bell className="w-4 h-4" aria-hidden="true" />
                    <span>{item.reminderEnabled ? 'Reminder Active' : 'Remind Me on Release'}</span>
                  </button>
                ) : (
                  <div className="flex flex-col gap-2">
                    <span className="text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Watch Status
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {STATUS_OPTIONS.map((opt) => {
                        const active = item.status === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => onUpdateStatus(item.id, opt.id)}
                            className={`py-2 px-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                              active
                                ? 'bg-electric-purple text-white border-electric-purple'
                                : 'bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant hover:border-electric-purple'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Episodic Tracker */}
                {isEpisodic && !item.isUpcoming && (
                  <div className="flex flex-col gap-3 p-3.5 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-semibold text-light-on-surface dark:text-dark-on-surface">
                          Episode Progress
                        </span>
                        <p className="font-mono text-xs text-cyan-accent-light dark:text-cyan-accent tabular-nums">
                          S{String(item.seasonNumber || 1).padStart(2, '0')} · {currentEp}/{totalEps} watched ({pct}%)
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={currentEp >= totalEps}
                        onClick={() => onAdvanceEpisode(item.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-electric-purple text-white text-xs font-semibold disabled:opacity-40 cursor-pointer whitespace-nowrap"
                      >
                        <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Next Ep</span>
                      </button>
                    </div>

                    <div className="w-full h-1.5 rounded-full bg-light-surface-container-highest dark:bg-dark-surface-container-highest overflow-hidden">
                      <div className="h-full rounded-full bg-cyan-accent transition-all" style={{ width: `${pct}%` }} />
                    </div>

                    <div className="grid grid-cols-6 sm:grid-cols-8 gap-1.5 max-h-36 overflow-y-auto pt-1">
                      {Array.from({ length: Math.min(totalEps, 64) }, (_, idx) => {
                        const ep = idx + 1;
                        const ticked = watchedSet.has(ep) || item.status === 'watched';
                        return (
                          <button
                            key={ep}
                            type="button"
                            onClick={() => onToggleEpisode(item.id, ep)}
                            className={`h-8 rounded-lg font-mono text-xs font-semibold border transition-colors cursor-pointer tabular-nums flex items-center justify-center ${
                              ticked
                                ? 'bg-completed-green/20 text-completed-green-light dark:text-completed-green border-completed-green/70'
                                : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant hover:border-electric-purple'
                            }`}
                          >
                            {ep}
                          </button>
                        );
                      })}
                    </div>
                    {totalEps > 64 && (
                      <p className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Showing first 64 episodes. Use &ldquo;Next Ep&rdquo; to tick beyond episode 64.
                      </p>
                    )}
                  </div>
                )}

                {/* Personal Rating */}
                {!item.isUpcoming && (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant inline-flex items-center gap-1.5">
                        <Star className="w-3.5 h-3.5 text-cyan-accent-light dark:text-cyan-accent" aria-hidden="true" />
                        Personal Rating
                      </span>
                      <span className="font-mono text-sm font-semibold text-cyan-accent-light dark:text-cyan-accent tabular-nums">
                        {ratingVal.toFixed(1)} / 10
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="10"
                      step="0.5"
                      value={ratingVal}
                      onChange={(e) => onUpdateFields(item.id, { personalRating: parseFloat(e.target.value) })}
                      aria-label="Personal rating"
                      className="vault-slider w-full"
                    />
                  </div>
                )}

                {/* Notes */}
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="detail-notes"
                    className="text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  >
                    Personal Notes
                  </label>
                  <textarea
                    id="detail-notes"
                    rows={3}
                    value={item.notes || ''}
                    onChange={(e) => onUpdateFields(item.id, { notes: e.target.value })}
                    placeholder="Write your thoughts, who recommended it, or where you left off..."
                    className="w-full px-3 py-2 rounded-xl bg-light-surface-container dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-electric-purple"
                  />
                </div>
              </>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-3 bg-light-surface-container-low dark:bg-dark-surface-container-low">
          {isUnsavedPreview ? (
            <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Previewing {item.source} result
            </span>
          ) : confirmDelete ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onDelete(item.id);
                  onClose();
                }}
                className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer"
              >
                Confirm Delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-3 py-1.5 text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Remove</span>
            </button>
          )}

          <div className="flex items-center gap-2">
            {item.externalUrl && /^https?:\/\//i.test(item.externalUrl) && (
              <a
                href={item.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant text-xs font-semibold text-light-on-surface dark:text-dark-on-surface hover:border-electric-purple whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{item.source === 'IMDb' ? 'IMDb' : 'Source'}</span>
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-electric-purple text-white text-xs font-semibold cursor-pointer hover:bg-electric-purple-hover whitespace-nowrap"
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Done</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
