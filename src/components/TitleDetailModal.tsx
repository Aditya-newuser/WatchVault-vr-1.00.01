import { useState } from 'react';
import {
  Bell,
  CheckCircle2,
  SkipForward,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { CATEGORY_LABELS } from '../data/seedData';
import type { MediaItem, WatchStatus } from '../types/vault';
import { PosterImage } from './PosterImage';

interface TitleDetailModalProps {
  item: MediaItem;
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
  onClose,
  onUpdateStatus,
  onUpdateFields,
  onToggleEpisode,
  onAdvanceEpisode,
  onToggleReminder,
  onDelete,
}: TitleDetailModalProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  const isEpisodic = Boolean(item.totalEpisodes && item.totalEpisodes > 1);
  const totalEps = item.totalEpisodes || 1;
  const watchedSet = new Set(item.watchedEpisodes || []);
  const currentEp = item.currentEpisode || watchedSet.size || 0;
  const pct = isEpisodic ? Math.min(100, Math.round((currentEp / totalEps) * 100)) : item.status === 'watched' ? 100 : 0;
  const ratingVal = item.personalRating ?? item.rating ?? 8.0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/65 backdrop-blur-sm p-0 md:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={item.title}
        className="w-full max-w-lg max-h-[90vh] rounded-t-3xl md:rounded-2xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col overflow-hidden"
      >
        {/* Top Handle & Close */}
        <div className="px-5 pt-4 pb-3 border-b border-light-outline-variant dark:border-dark-outline-variant flex items-start gap-4">
          <PosterImage
            src={item.posterUrl}
            alt={`${item.title} poster`}
            title={item.title}
            category={item.category}
            fallbackTone={item.fallbackTone}
            className={`rounded-lg shrink-0 ${item.isWideThumb ? 'w-28 h-20' : 'w-20 h-28'}`}
          />
          <div className="flex-1 min-w-0">
            <span className="font-mono text-xs text-cyan-accent-light dark:text-cyan-accent">
              {item.isUpcoming ? 'Upcoming' : CATEGORY_LABELS[item.category]} · {item.source}
            </span>
            <h2 className="mt-0.5 font-display text-xl font-bold text-light-on-surface dark:text-dark-on-surface leading-tight">
              {item.title}
            </h2>
            {item.altTitle && (
              <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {item.altTitle}
              </p>
            )}
            <p className="mt-1.5 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {item.year} · {item.country} · {item.language} · {item.runtimeMinutes}m
            </p>
            <p className="mt-0.5 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Platform: {item.platform}
              {item.isUpcoming && item.releaseDateLabel ? ` · Drops ${item.releaseDateLabel}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="w-9 h-9 rounded-full bg-light-surface-container dark:bg-dark-surface-container-high flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-5">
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
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-3 bg-light-surface-container-low dark:bg-dark-surface-container-low">
          {confirmDelete ? (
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

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-electric-purple text-white text-xs font-semibold cursor-pointer hover:bg-electric-purple-hover"
          >
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Done</span>
          </button>
        </div>
      </div>
    </div>
  );
}
