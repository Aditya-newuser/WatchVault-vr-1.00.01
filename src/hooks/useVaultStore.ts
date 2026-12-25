import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CATALOG_SEED_VERSION,
  DEFAULT_PREFERENCES,
  formatShortDate,
  INITIAL_VAULT_STATE,
  SEED_ACTIVITY_IDS,
  SEED_ITEM_MAP,
} from '../data/seedData';
import type {
  ActivityEntry,
  HomeSectionsConfig,
  MediaItem,
  ToastNotice,
  VaultPreferences,
  VaultState,
  WatchStatus,
} from '../types/vault';

const STORAGE_KEY = 'watchvault_local_state_v1';
const CATALOG_VERSION_KEY = 'watchvault_catalog_seed_version';

function loadInitialState(): VaultState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      window.localStorage.setItem(CATALOG_VERSION_KEY, String(CATALOG_SEED_VERSION));
      return INITIAL_VAULT_STATE;
    }
    const parsed = JSON.parse(raw) as Partial<VaultState>;
    if (!parsed || !Array.isArray(parsed.items)) return INITIAL_VAULT_STATE;

    let mergedItems = parsed.items;
    let mergedActivities = Array.isArray(parsed.activities) ? parsed.activities : [];
    const savedVersion = Number(window.localStorage.getItem(CATALOG_VERSION_KEY) || '1');
    if (savedVersion < CATALOG_SEED_VERSION) {
      // One-time cleanup: purge ALL previously auto-added seed items from the personal library.
      // Preserves custom, imported, external search, and explicitly user-saved items.
      mergedItems = parsed.items.filter(
        (item) =>
          !SEED_ITEM_MAP.has(item.id) ||
          Boolean(item.userAdded) ||
          Boolean(item.isCustom && item.id.startsWith('custom-'))
      );
      const retainedIds = new Set(mergedItems.map((i) => i.id));
      mergedActivities = mergedActivities.filter(
        (act) =>
          !SEED_ACTIVITY_IDS.has(act.id) &&
          (retainedIds.has(act.itemId) || !SEED_ITEM_MAP.has(act.itemId))
      );
      window.localStorage.setItem(CATALOG_VERSION_KEY, String(CATALOG_SEED_VERSION));
      // Immediately persist cleaned state so old auto-seeded records are removed from disk right away
      try {
        window.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            ...parsed,
            items: mergedItems,
            activities: mergedActivities,
          })
        );
      } catch {
        // Ignore storage quota errors gracefully
      }
    }

    const savedAvatar = parsed.preferences?.avatarUrl ?? '';
    const isOldStockAvatar =
      savedAvatar === '' || savedAvatar.includes('avatar_user_1798198118375');

    return {
      items: mergedItems,
      activities: mergedActivities,
      preferences: {
        ...DEFAULT_PREFERENCES,
        ...(parsed.preferences || {}),
        avatarUrl: isOldStockAvatar ? '' : savedAvatar,
        homeSections: {
          ...DEFAULT_PREFERENCES.homeSections,
          ...(parsed.preferences?.homeSections || {}),
        },
      },
    };
  } catch {
    return INITIAL_VAULT_STATE;
  }
}

export function useVaultStore() {
  const [state, setState] = useState<VaultState>(() => loadInitialState());
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  // Sync dark mode and low-RAM lite mode classes onto <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', state.preferences.darkMode);
    root.classList.toggle('lite-mode', state.preferences.lowRamLiteMode);
  }, [state.preferences.darkMode, state.preferences.lowRamLiteMode]);

  // Persist to localStorage (batched when Battery-Smart Sync is enabled)
  useEffect(() => {
    const write = () => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        // Ignore storage quota errors gracefully
      }
    };

    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }

    if (state.preferences.batterySmartSync) {
      saveTimerRef.current = window.setTimeout(write, 250);
    } else {
      write();
    }

    return () => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [state]);

  const showToast = useCallback(
    (message: string, tone: ToastNotice['tone'] = 'success', undoAction?: () => void) => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({
        id: `${Date.now()}`,
        message,
        tone,
        undoAction,
      });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 3600);
    },
    []
  );

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast(null);
  }, []);

  const pushActivity = useCallback(
    (
      list: ActivityEntry[],
      itemId: string,
      itemTitle: string,
      action: ActivityEntry['action'],
      detail: string
    ): ActivityEntry[] => {
      const entry: ActivityEntry = {
        id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        itemId,
        itemTitle,
        action,
        detail,
        timestamp: new Date().toISOString(),
        dateLabel: formatShortDate(),
      };
      return [entry, ...list].slice(0, 40);
    },
    []
  );

  const advanceEpisode = useCallback(
    (itemId: string) => {
      let snapshot: MediaItem | null = null;
      setState((prev) => {
        const target = prev.items.find((i) => i.id === itemId);
        if (!target) return prev;
        snapshot = target;
        const total = target.totalEpisodes || 1;
        const current = target.currentEpisode || 0;
        if (current >= total) return prev;
        const nextEp = current + 1;
        const watchedEps = Array.from(new Set([...(target.watchedEpisodes || []), nextEp])).sort((a, b) => a - b);
        const completed = nextEp >= total;
        const today = formatShortDate();
        const seasonPad = String(target.seasonNumber || 1).padStart(2, '0');
        const epPad = String(nextEp).padStart(2, '0');

        const updatedItems = prev.items.map((item) =>
          item.id === itemId
            ? {
                ...item,
                currentEpisode: nextEp,
                watchedEpisodes: watchedEps,
                status: (completed ? 'watched' : 'watching') as WatchStatus,
                lastWatchedLabel: today,
                watchedDateIso: completed ? new Date().toISOString() : item.watchedDateIso,
              }
            : item
        );

        const detail = completed
          ? `Finished S${seasonPad} · All ${total} episodes`
          : `Ticked S${seasonPad} · E${epPad}/${total}`;
        return {
          ...prev,
          items: updatedItems,
          activities: pushActivity(prev.activities, target.id, target.title, completed ? 'watched' : 'episode', detail),
        };
      });

      if (snapshot) {
        const prevItem: MediaItem = snapshot;
        const total = prevItem.totalEpisodes || 1;
        const nextEp = Math.min(total, (prevItem.currentEpisode || 0) + 1);
        const done = nextEp >= total;
        showToast(
          done ? `Completed ${prevItem.title}` : `${prevItem.title} · Episode ${nextEp}/${total}`,
          'success',
          () => {
            setState((p) => ({
              ...p,
              items: p.items.map((it) => (it.id === prevItem.id ? prevItem : it)),
            }));
          }
        );
      }
    },
    [pushActivity, showToast]
  );

  const toggleEpisodeNumber = useCallback(
    (itemId: string, epNumber: number) => {
      setState((prev) => {
        const target = prev.items.find((i) => i.id === itemId);
        if (!target) return prev;
        const total = target.totalEpisodes || 1;
        const existing = new Set(target.watchedEpisodes || []);
        if (existing.has(epNumber)) {
          existing.delete(epNumber);
        } else {
          existing.add(epNumber);
        }
        const sorted = Array.from(existing).sort((a, b) => a - b);
        const count = sorted.length;
        const nextStatus: WatchStatus =
          count >= total ? 'watched' : count > 0 ? 'watching' : 'watch_later';
        const today = formatShortDate();
        return {
          ...prev,
          items: prev.items.map((it) =>
            it.id === itemId
              ? {
                  ...it,
                  watchedEpisodes: sorted,
                  currentEpisode: count,
                  status: nextStatus,
                  lastWatchedLabel: count > 0 ? today : it.lastWatchedLabel,
                  watchedDateIso: count >= total ? new Date().toISOString() : it.watchedDateIso,
                }
              : it
          ),
          activities: pushActivity(
            prev.activities,
            target.id,
            target.title,
            count >= total ? 'watched' : 'episode',
            `Episode ${epNumber} ${existing.has(epNumber) ? 'ticked' : 'unticked'} (${count}/${total})`
          ),
        };
      });
    },
    [pushActivity]
  );

  const toggleWatched = useCallback(
    (itemId: string) => {
      let undoSnap: MediaItem | null = null;
      let becameWatched = false;
      setState((prev) => {
        const target = prev.items.find((i) => i.id === itemId);
        if (!target) return prev;
        undoSnap = target;
        const nextWatched = target.status !== 'watched';
        becameWatched = nextWatched;
        const today = formatShortDate();
        const total = target.totalEpisodes;
        const updated: MediaItem = {
          ...target,
          status: nextWatched ? 'watched' : 'watch_later',
          isUpcoming: nextWatched ? false : target.isUpcoming,
          lastWatchedLabel: nextWatched ? today : target.lastWatchedLabel,
          watchedDateIso: nextWatched ? new Date().toISOString() : undefined,
          currentEpisode: total ? (nextWatched ? total : 0) : target.currentEpisode,
          watchedEpisodes: total
            ? nextWatched
              ? Array.from({ length: total }, (_, idx) => idx + 1)
              : []
            : target.watchedEpisodes,
        };
        return {
          ...prev,
          items: prev.items.map((it) => (it.id === itemId ? updated : it)),
          activities: pushActivity(
            prev.activities,
            target.id,
            target.title,
            nextWatched ? 'watched' : 'started',
            nextWatched ? 'Marked completed' : 'Moved back to Watch Later'
          ),
        };
      });
      if (undoSnap) {
        const snap: MediaItem = undoSnap;
        showToast(
          becameWatched ? `${snap.title} marked watched` : `${snap.title} moved to Watch Later`,
          becameWatched ? 'success' : 'info',
          () => {
            setState((p) => ({
              ...p,
              items: p.items.map((it) => (it.id === snap.id ? snap : it)),
            }));
          }
        );
      }
    },
    [pushActivity, showToast]
  );

  const updateItemStatus = useCallback(
    (itemId: string, status: WatchStatus) => {
      setState((prev) => {
        const target = prev.items.find((i) => i.id === itemId);
        if (!target) return prev;
        const today = formatShortDate();
        const total = target.totalEpisodes;
        const updated: MediaItem = {
          ...target,
          status,
          isUpcoming: status === 'upcoming',
          lastWatchedLabel: status === 'watched' || status === 'watching' ? today : target.lastWatchedLabel,
          watchedDateIso: status === 'watched' ? new Date().toISOString() : target.watchedDateIso,
          currentEpisode:
            status === 'watched' && total
              ? total
              : status === 'watching' && total && (!target.currentEpisode || target.currentEpisode === 0)
              ? 1
              : target.currentEpisode,
          watchedEpisodes:
            status === 'watched' && total
              ? Array.from({ length: total }, (_, idx) => idx + 1)
              : status === 'watching' && total && (!target.watchedEpisodes || target.watchedEpisodes.length === 0)
              ? [1]
              : target.watchedEpisodes,
        };
        const statusText =
          status === 'watched'
            ? 'Marked completed'
            : status === 'watching'
            ? 'Started watching'
            : status === 'watch_later'
            ? 'Saved to Watch Later'
            : status === 'on_hold'
            ? 'Placed On Hold'
            : 'Moved to Upcoming';
        return {
          ...prev,
          items: prev.items.map((it) => (it.id === itemId ? updated : it)),
          activities: pushActivity(
            prev.activities,
            target.id,
            target.title,
            status === 'watched' ? 'watched' : 'started',
            statusText
          ),
        };
      });
      const label =
        status === 'watched'
          ? 'Marked watched'
          : status === 'watching'
          ? 'Moved to Watching'
          : status === 'watch_later'
          ? 'Saved to Watch Later'
          : status === 'on_hold'
          ? 'Set to On Hold'
          : 'Updated status';
      showToast(label, 'success');
    },
    [pushActivity, showToast]
  );

  const updateItemFields = useCallback((itemId: string, patch: Partial<MediaItem>) => {
    setState((prev) => ({
      ...prev,
      items: prev.items.map((it) => (it.id === itemId ? { ...it, ...patch } : it)),
    }));
  }, []);

  const toggleReminder = useCallback(
    (itemId: string) => {
      let msg = '';
      setState((prev) => {
        const target = prev.items.find((i) => i.id === itemId);
        if (!target) {
          const catalogItem = SEED_ITEM_MAP.get(itemId);
          if (!catalogItem || !(catalogItem.isUpcoming || catalogItem.status === 'upcoming')) {
            return prev;
          }
          msg = `Reminder set for ${catalogItem.title}`;
          const reminderEntry: MediaItem = {
            ...catalogItem,
            status: 'upcoming',
            isUpcoming: true,
            userAdded: true,
            reminderEnabled: true,
            addedAt: new Date().toISOString(),
          };
          return {
            ...prev,
            items: [reminderEntry, ...prev.items],
            activities: pushActivity(
              prev.activities,
              catalogItem.id,
              catalogItem.title,
              'reminder',
              `Reminder enabled (${catalogItem.releaseDateLabel || 'Upcoming'})`
            ),
          };
        }
        const next = !target.reminderEnabled;
        msg = next ? `Reminder set for ${target.title}` : `Reminder removed for ${target.title}`;
        return {
          ...prev,
          items: prev.items.map((it) =>
            it.id === itemId ? { ...it, reminderEnabled: next } : it
          ),
          activities: next
            ? pushActivity(prev.activities, target.id, target.title, 'reminder', `Reminder enabled (${target.releaseDateLabel || 'Upcoming'})`)
            : prev.activities,
        };
      });
      if (msg) showToast(msg, 'info');
    },
    [pushActivity, showToast]
  );

  const addItem = useCallback(
    (newItem: Omit<MediaItem, 'id' | 'addedAt'>): MediaItem => {
      const created: MediaItem = {
        ...newItem,
        id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        userAdded: true,
        addedAt: new Date().toISOString(),
        lastWatchedLabel:
          newItem.status === 'watched' || newItem.status === 'watching' ? formatShortDate() : undefined,
        watchedDateIso: newItem.status === 'watched' ? new Date().toISOString() : undefined,
      };
      setState((prev) => {
        const exists = prev.items.some(
          (i) => i.title.trim().toLowerCase() === created.title.trim().toLowerCase()
        );
        if (exists) {
          return prev;
        }
        return {
          ...prev,
          items: [created, ...prev.items],
          activities: pushActivity(prev.activities, created.id, created.title, 'added', `Added to Local Vault (${created.platform})`),
        };
      });
      showToast(`Added "${created.title}" to Local Vault`, 'success');
      return created;
    },
    [pushActivity, showToast]
  );

  const upsertExternalItem = useCallback(
    (item: MediaItem, status: WatchStatus) => {
      setState((prev) => {
        const exists = prev.items.some((i) => i.id === item.id || i.title.toLowerCase() === item.title.toLowerCase());
        const today = formatShortDate();
        const statusLabel =
          status === 'watched'
            ? 'Watched'
            : status === 'watching'
            ? 'Watching'
            : status === 'on_hold'
            ? 'On Hold'
            : status === 'upcoming'
            ? 'Upcoming'
            : 'Watch Later';
        if (exists) {
          return {
            ...prev,
            items: prev.items.map((it) =>
              it.id === item.id || it.title.toLowerCase() === item.title.toLowerCase()
                ? {
                    ...it,
                    status,
                    userAdded: true,
                    isUpcoming: status === 'upcoming',
                    lastWatchedLabel: status === 'watched' || status === 'watching' ? today : it.lastWatchedLabel,
                    watchedDateIso: status === 'watched' ? new Date().toISOString() : it.watchedDateIso,
                  }
                : it
            ),
          };
        }
        const created: MediaItem = {
          ...item,
          status,
          userAdded: true,
          isUpcoming: status === 'upcoming',
          lastWatchedLabel: status === 'watched' || status === 'watching' ? today : undefined,
          watchedDateIso: status === 'watched' ? new Date().toISOString() : undefined,
          addedAt: new Date().toISOString(),
        };
        return {
          ...prev,
          items: [created, ...prev.items],
          activities: pushActivity(
            prev.activities,
            created.id,
            created.title,
            'added',
            `Added from ${created.source} (${statusLabel})`
          ),
        };
      });
      showToast(`Saved "${item.title}"`, 'success');
    },
    [pushActivity, showToast]
  );

  const importItems = useCallback(
    (incoming: Array<Omit<MediaItem, 'id' | 'addedAt'>>, targetStatus: WatchStatus) => {
      let addedCount = 0;
      let skippedCount = 0;
      setState((prev) => {
        const existingTitles = new Set(prev.items.map((i) => i.title.trim().toLowerCase()));
        const toAdd: MediaItem[] = [];
        let activities = prev.activities;
        for (const raw of incoming) {
          const key = raw.title.trim().toLowerCase();
          if (!key || existingTitles.has(key)) {
            skippedCount += 1;
            continue;
          }
          existingTitles.add(key);
          addedCount += 1;
          const created: MediaItem = {
            ...raw,
            id: `imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            status: targetStatus,
            userAdded: true,
            addedAt: new Date().toISOString(),
            lastWatchedLabel: targetStatus === 'watched' || targetStatus === 'watching' ? formatShortDate() : undefined,
            watchedDateIso: targetStatus === 'watched' ? new Date().toISOString() : undefined,
          };
          toAdd.push(created);
        }
        if (toAdd.length > 0) {
          activities = pushActivity(
            activities,
            toAdd[0].id,
            `${toAdd.length} imported title${toAdd.length === 1 ? '' : 's'}`,
            'imported',
            `Imported to ${targetStatus === 'watch_later' ? 'Watch Later' : targetStatus === 'watching' ? 'Watching' : 'Watched'}`
          );
        }
        return {
          ...prev,
          items: [...toAdd, ...prev.items],
          activities,
        };
      });
      return { addedCount, skippedCount };
    },
    [pushActivity]
  );

  const deleteItem = useCallback(
    (itemId: string) => {
      let removed: MediaItem | null = null;
      setState((prev) => {
        const target = prev.items.find((i) => i.id === itemId);
        if (!target) return prev;
        removed = target;
        return {
          ...prev,
          items: prev.items.filter((i) => i.id !== itemId),
        };
      });
      if (removed) {
        const snap: MediaItem = removed;
        showToast(`Removed "${snap.title}"`, 'info', () => {
          setState((p) => ({ ...p, items: [snap, ...p.items] }));
        });
      }
    },
    [showToast]
  );

  const updatePreferences = useCallback((patch: Partial<VaultPreferences>) => {
    setState((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, ...patch },
    }));
  }, []);

  const toggleHomeSection = useCallback((section: keyof HomeSectionsConfig) => {
    setState((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        homeSections: {
          ...prev.preferences.homeSections,
          [section]: !prev.preferences.homeSections[section],
        },
      },
    }));
  }, []);

  const syncCatalogNow = useCallback(() => {
    setState((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        lastSyncedAt: new Date().toISOString(),
      },
    }));
    showToast('Local Vault catalog synced · Next auto-sync in 48h', 'success');
  }, [showToast]);

  const resetVault = useCallback(() => {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.setItem(CATALOG_VERSION_KEY, String(CATALOG_SEED_VERSION));
    setState(INITIAL_VAULT_STATE);
    showToast('Vault cleared — your library is now empty', 'info');
  }, [showToast]);

  const exportVaultAsJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `watchvault-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Downloaded JSON backup', 'success');
  }, [state, showToast]);

  const exportVaultAsCsv = useCallback(() => {
    const header = ['Title', 'Category', 'Status', 'Year', 'Country', 'Language', 'Platform', 'Rating', 'Personal Rating', 'Episodes Watched', 'Total Episodes', 'Notes'];
    const esc = (val: string | number | undefined) => {
      const str = val === undefined || val === null ? '' : String(val);
      return `"${str.replace(/"/g, '""')}"`;
    };
    const rows = state.items.map((it) => [
      esc(it.title),
      esc(it.category),
      esc(it.status),
      esc(it.year),
      esc(it.country),
      esc(it.language),
      esc(it.platform),
      esc(it.rating),
      esc(it.personalRating),
      esc(it.currentEpisode || (it.status === 'watched' ? 1 : 0)),
      esc(it.totalEpisodes || 1),
      esc(it.notes),
    ].join(','));
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `watchvault-library-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Downloaded CSV export', 'success');
  }, [state.items, showToast]);

  // Derived real-time statistics
  const stats = useMemo(() => {
    const libraryItems = state.items.filter((i) => !i.isUpcoming);
    const watchingItems = libraryItems.filter((i) => i.status === 'watching');
    const watchLaterItems = libraryItems.filter((i) => i.status === 'watch_later');
    const watchedItems = libraryItems.filter((i) => i.status === 'watched');
    const upcomingItems = state.items.filter((i) => i.isUpcoming || i.status === 'upcoming');
    const reminderItems = upcomingItems.filter((i) => i.reminderEnabled);

    let totalMinutes = 0;
    let totalEpisodesTicked = 0;
    const ratingValues: number[] = [];

    for (const item of libraryItems) {
      const isEpisodic = Boolean(item.totalEpisodes && item.totalEpisodes > 1);
      if (isEpisodic) {
        const eps = item.status === 'watched' ? item.totalEpisodes || 0 : item.currentEpisode || 0;
        totalEpisodesTicked += eps;
        totalMinutes += eps * (item.runtimeMinutes || 40);
      } else if (item.status === 'watched') {
        totalEpisodesTicked += 1;
        totalMinutes += item.runtimeMinutes || 110;
      }

      const r = item.personalRating ?? item.rating;
      if (typeof r === 'number' && r > 0 && item.status === 'watched') {
        ratingValues.push(r);
      }
    }

    const totalHours = Math.round((totalMinutes / 60) * 10) / 10;
    const avgRating =
      ratingValues.length > 0
        ? Math.round((ratingValues.reduce((a, b) => a + b, 0) / ratingValues.length) * 10) / 10
        : 0;

    // Format breakdown
    const formatCounts: Record<string, number> = {
      movie: 0,
      series: 0,
      anime: 0,
      youtube: 0,
      podcast: 0,
      live: 0,
    };
    const countryCounts: Record<string, number> = {};
    for (const item of libraryItems) {
      formatCounts[item.category] = (formatCounts[item.category] || 0) + 1;
      const c = item.country || 'Other';
      countryCounts[c] = (countryCounts[c] || 0) + 1;
    }

    return {
      totalSaved: libraryItems.length,
      watchingItems,
      watchLaterItems,
      watchedItems,
      upcomingItems,
      reminderItems,
      totalHours,
      totalEpisodesTicked,
      avgRating,
      formatCounts,
      countryCounts,
      estimatedMemoryMb: (14.2 + state.items.length * 0.22).toFixed(1),
    };
  }, [state.items]);

  return {
    items: state.items,
    activities: state.activities,
    preferences: state.preferences,
    stats,
    toast,
    dismissToast,
    showToast,
    advanceEpisode,
    toggleEpisodeNumber,
    toggleWatched,
    updateItemStatus,
    updateItemFields,
    toggleReminder,
    addItem,
    upsertExternalItem,
    importItems,
    deleteItem,
    updatePreferences,
    toggleHomeSection,
    syncCatalogNow,
    resetVault,
    exportVaultAsJson,
    exportVaultAsCsv,
  };
}
