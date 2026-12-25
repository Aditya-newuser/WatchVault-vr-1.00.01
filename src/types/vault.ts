export type WatchStatus = 'watching' | 'watch_later' | 'watched' | 'on_hold' | 'upcoming';

export type ContentCategory = 'movie' | 'series' | 'anime' | 'live' | 'podcast' | 'youtube';

export type ProviderSource = 'Local' | 'TMDB' | 'AniList' | 'TVmaze' | 'YouTube' | 'IMDb' | 'Wikipedia';

export type AppRoute = 'home' | 'explore' | 'library' | 'stats' | 'profile' | 'add-custom' | 'import-playlist';

export type LibraryTab = 'watched' | 'watch_later' | 'watching';

export type MoodType = 'thrilling' | 'chill';
export type TimeBudgetType = '25m' | '45m' | '2h+';

export interface MediaItem {
  id: string;
  title: string;
  altTitle?: string;
  category: ContentCategory;
  subCategory?: string; // e.g., "K-Drama", "Sci-Fi", "Indie YouTube", "Miniseries"
  source: ProviderSource;
  platform: string;
  country: string;
  language: string;
  year: number;
  runtimeMinutes: number; // per episode for series/anime/podcast, total for movie/youtube
  rating?: number; // 0-10 global/source rating
  personalRating?: number; // 0-10 user rating
  status: WatchStatus;
  posterUrl?: string;
  fallbackTone: 'indigo' | 'amber' | 'emerald' | 'slate' | 'violet';
  isWideThumb?: boolean;
  // Episodic fields
  seasonNumber?: number;
  totalSeasons?: number;
  currentEpisode?: number;
  totalEpisodes?: number;
  watchedEpisodes?: number[]; // 1-indexed episode numbers
  // Dates & notes
  lastWatchedLabel?: string; // e.g. "Dec 22"
  watchedDateIso?: string;
  releaseDateLabel?: string; // e.g. "Jan 14" for upcoming
  reminderEnabled?: boolean;
  isUpcoming?: boolean;
  isCustom?: boolean;
  userAdded?: boolean;
  tags?: string[]; // e.g. ["Must Watch", "K-Dramas", "High Priority", "Weekend List"]
  moods?: MoodType[];
  notes?: string;
  externalUrl?: string;
  externalId?: string;
  cast?: string;
  addedAt: string;
}

export interface ActivityEntry {
  id: string;
  itemId: string;
  itemTitle: string;
  action: 'watched' | 'episode' | 'started' | 'added' | 'imported' | 'rated' | 'reminder';
  detail: string;
  timestamp: string;
  dateLabel: string;
}

export interface HomeSectionsConfig {
  continueWatching: boolean;
  tonightsPick: boolean;
  randomWheel: boolean;
  vaultStats: boolean;
  recentlyWatched: boolean;
  discover: boolean;
  upcoming: boolean;
}

export interface VaultPreferences {
  vaultOwnerName: string;
  avatarUrl: string;
  darkMode: boolean;
  lowRamLiteMode: boolean;
  batterySmartSync: boolean;
  streamingRegion: string;
  lastSyncedAt: string;
  homeSections: HomeSectionsConfig;
}

export interface ToastNotice {
  id: string;
  message: string;
  tone: 'success' | 'info' | 'warning';
  undoAction?: () => void;
}

export interface VaultState {
  items: MediaItem[];
  activities: ActivityEntry[];
  preferences: VaultPreferences;
}
