import { type ChangeEvent, type FormEvent, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Compass,
  Edit3,
  ImagePlus,
  Link2,
  PenLine,
  PlusSquare,
  Save,
} from 'lucide-react';
import { ARTWORK, PLATFORMS } from '../data/seedData';
import type { ContentCategory, MediaItem, ProviderSource, WatchStatus } from '../types/vault';
import { PosterImage } from './PosterImage';

interface AddCustomViewProps {
  prefillTitle?: string;
  onBack: () => void;
  onAdd: (item: Omit<MediaItem, 'id' | 'addedAt'>) => void;
  onGoToLibrary: () => void;
}

const SINGLE_CATEGORIES = new Set(['movie', 'intl-cinema', 'documentary', 'short-film']);

function mapSubToCategory(subVal: string): ContentCategory {
  if (['anime', 'cgi', 'stop-motion', '2d-animation', 'motion-comic'].includes(subVal)) {
    return 'anime';
  }
  if (['movie', 'intl-cinema', 'documentary', 'short-film'].includes(subVal)) {
    return 'movie';
  }
  if (subVal === 'live') return 'live';
  if (subVal === 'podcast') return 'podcast';
  if (subVal === 'indie-youtube') return 'youtube';
  return 'series';
}

interface ParsedLinkPreview {
  title: string;
  source: ProviderSource;
  externalId: string;
  category: ContentCategory;
  year: number;
  country: string;
  language: string;
  seasons?: number;
  episodes?: number;
  rating?: number;
  posterUrl?: string;
  runtimeMinutes: number;
  platform: string;
}

function parseTrustedUrl(rawUrl: string): ParsedLinkPreview {
  const url = rawUrl.trim();
  const lower = url.toLowerCase();

  if (lower.includes('imdb.com/title/')) {
    const match = url.match(/tt\d{6,10}/i);
    const id = match ? match[0] : 'tt0903747';
    if (id === 'tt0903747') {
      return {
        title: 'Breaking Bad',
        source: 'IMDb',
        externalId: id,
        category: 'series',
        year: 2008,
        country: 'USA',
        language: 'English',
        seasons: 5,
        episodes: 62,
        rating: 9.5,
        posterUrl: ARTWORK.breakingBad,
        runtimeMinutes: 47,
        platform: 'Netflix',
      };
    }
    return {
      title: `IMDb Title (${id})`,
      source: 'IMDb',
      externalId: id,
      category: 'movie',
      year: 2025,
      country: 'USA',
      language: 'English',
      runtimeMinutes: 120,
      platform: 'Other / Local',
    };
  }

  if (lower.includes('themoviedb.org/')) {
    const isTv = lower.includes('/tv/');
    const idMatch = url.match(/\/(\d+)/);
    const id = idMatch ? idMatch[1] : '693134';
    return {
      title: id === '693134' ? 'Dune: Part Two' : `TMDB ${isTv ? 'Series' : 'Movie'} #${id}`,
      source: 'TMDB',
      externalId: id,
      category: isTv ? 'series' : 'movie',
      year: 2024,
      country: 'USA',
      language: 'English',
      seasons: isTv ? 1 : undefined,
      episodes: isTv ? 8 : undefined,
      rating: id === '693134' ? 8.5 : undefined,
      posterUrl: id === '693134' ? ARTWORK.dune : undefined,
      runtimeMinutes: isTv ? 50 : 166,
      platform: 'Max',
    };
  }

  if (lower.includes('anilist.co/')) {
    const idMatch = url.match(/\/anime\/(\d+)/);
    const id = idMatch ? idMatch[1] : '16498';
    return {
      title: id === '16498' ? 'Attack on Titan' : `AniList Entry #${id}`,
      source: 'AniList',
      externalId: id,
      category: 'anime',
      year: 2013,
      country: 'Japan',
      language: 'Japanese',
      seasons: 4,
      episodes: 12,
      rating: 8.9,
      posterUrl: ARTWORK.aot,
      runtimeMinutes: 24,
      platform: 'Crunchyroll',
    };
  }

  if (lower.includes('youtube.com') || lower.includes('youtu.be')) {
    const vMatch = url.match(/[?&]v=([^&]+)/) || url.match(/youtu\.be\/([^?&]+)/);
    const id = vMatch ? vMatch[1] : 'video';
    return {
      title: `YouTube Video (${id.slice(0, 8)})`,
      source: 'YouTube',
      externalId: id,
      category: 'youtube',
      year: 2026,
      country: 'USA',
      language: 'English',
      posterUrl: ARTWORK.youtubeEssay,
      runtimeMinutes: 24,
      platform: 'YouTube',
    };
  }

  return {
    title: 'Imported Web Title',
    source: 'Local',
    externalId: 'web',
    category: 'series',
    year: new Date().getFullYear(),
    country: 'USA',
    language: 'English',
    seasons: 1,
    episodes: 10,
    runtimeMinutes: 45,
    platform: 'Other / Local',
  };
}

export function AddCustomView({
  prefillTitle = '',
  onBack,
  onAdd,
  onGoToLibrary,
}: AddCustomViewProps) {
  const [mode, setMode] = useState<'manual' | 'link'>('manual');
  const [savedBanner, setSavedBanner] = useState(false);

  // Manual Entry state
  const [title, setTitle] = useState(prefillTitle);
  const [altTitle, setAltTitle] = useState('');
  const [subCategory, setSubCategory] = useState('multi-episode');
  const [year, setYear] = useState('2025');
  const [country, setCountry] = useState('');
  const [language, setLanguage] = useState('');
  const [seasons, setSeasons] = useState('1');
  const [episodes, setEpisodes] = useState('12');
  const [status, setStatus] = useState<WatchStatus>('watch_later');
  const [platform, setPlatform] = useState('YouTube');
  const [rating, setRating] = useState('');
  const [notes, setNotes] = useState('');
  const [posterUrl, setPosterUrl] = useState('');
  const [showUrlField, setShowUrlField] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Import Link state
  const [linkUrl, setLinkUrl] = useState('https://www.imdb.com/title/tt0903747/');
  const [preview, setPreview] = useState<ParsedLinkPreview>(() =>
    parseTrustedUrl('https://www.imdb.com/title/tt0903747/')
  );

  const isSingleWatch = SINGLE_CATEGORIES.has(subCategory);

  const handlePosterFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPosterUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const category = mapSubToCategory(subCategory);
    const totalEps = isSingleWatch ? undefined : Math.max(1, parseInt(episodes, 10) || 1);
    const totalSeasons = isSingleWatch ? undefined : Math.max(1, parseInt(seasons, 10) || 1);
    const parsedRating = rating ? Math.min(10, Math.max(0, parseFloat(rating))) : undefined;

    onAdd({
      title: title.trim(),
      altTitle: altTitle.trim() || undefined,
      category,
      subCategory: subCategory.replace(/-/g, ' '),
      source: 'Local',
      platform,
      country: country.trim() || 'Global',
      language: language.trim() || 'English',
      year: parseInt(year, 10) || new Date().getFullYear(),
      runtimeMinutes: isSingleWatch ? 115 : category === 'anime' ? 24 : 45,
      personalRating: parsedRating,
      rating: parsedRating,
      status,
      posterUrl: posterUrl.trim() || undefined,
      fallbackTone: category === 'anime' ? 'amber' : category === 'movie' ? 'indigo' : 'emerald',
      seasonNumber: totalSeasons ? 1 : undefined,
      totalSeasons,
      totalEpisodes: totalEps,
      currentEpisode: totalEps ? (status === 'watched' ? totalEps : 0) : undefined,
      watchedEpisodes: totalEps && status === 'watched' ? Array.from({ length: totalEps }, (_, i) => i + 1) : [],
      notes: notes.trim() || undefined,
      isCustom: true,
      tags: ['Custom'],
    });
    setSavedBanner(true);
    setTitle('');
    setAltTitle('');
    setNotes('');
    setPosterUrl('');
  };

  const handleFetchLink = () => {
    setPreview(parseTrustedUrl(linkUrl));
    setSavedBanner(false);
  };

  const handleEditFetched = () => {
    setTitle(preview.title);
    setYear(String(preview.year));
    setCountry(preview.country);
    setLanguage(preview.language);
    setSubCategory(preview.category === 'anime' ? 'anime' : preview.category === 'movie' ? 'movie' : 'multi-episode');
    if (preview.seasons) setSeasons(String(preview.seasons));
    if (preview.episodes) setEpisodes(String(preview.episodes));
    setPlatform(preview.platform);
    if (preview.rating) setRating(String(preview.rating));
    if (preview.posterUrl) setPosterUrl(preview.posterUrl);
    setMode('manual');
    setSavedBanner(false);
  };

  const handleSaveFetched = () => {
    onAdd({
      title: preview.title,
      category: preview.category,
      source: preview.source,
      externalId: preview.externalId,
      externalUrl: linkUrl.trim(),
      platform: preview.platform,
      country: preview.country,
      language: preview.language,
      year: preview.year,
      runtimeMinutes: preview.runtimeMinutes,
      rating: preview.rating,
      status: 'watch_later',
      posterUrl: preview.posterUrl,
      fallbackTone: 'emerald',
      seasonNumber: preview.seasons ? 1 : undefined,
      totalSeasons: preview.seasons,
      totalEpisodes: preview.episodes,
      currentEpisode: preview.episodes ? 0 : undefined,
      watchedEpisodes: [],
      isCustom: true,
      tags: ['Imported Link'],
    });
    setSavedBanner(true);
  };

  return (
    <div className="flex flex-col min-h-screen">
      {/* Contextual Header */}
      <header className="px-4 md:px-6 pt-5 pb-4 flex items-center justify-between gap-3 border-b border-light-outline-variant dark:border-dark-outline-variant sticky top-0 z-10 bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur-md">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back"
            className="w-10 h-10 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center shrink-0 hover:border-electric-purple cursor-pointer"
          >
            <ArrowLeft className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-xl font-semibold leading-tight truncate">
              Add Custom Title
            </h1>
            <p className="font-mono text-[11px] text-cyan-accent-light dark:text-cyan-accent truncate">
              Saved directly to Local Vault
            </p>
          </div>
        </div>
        <span className="shrink-0 px-2.5 py-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-[11px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Offline Ready
        </span>
      </header>

      <main className="px-4 md:px-6 pt-5 flex flex-col gap-5 pb-28">
        {/* Two-Option Mode Switcher */}
        <div
          role="tablist"
          aria-label="Add custom title method"
          className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant"
        >
          <button
            role="tab"
            type="button"
            aria-selected={mode === 'manual'}
            onClick={() => {
              setMode('manual');
              setSavedBanner(false);
            }}
            className={`inline-flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'manual'
                ? 'bg-electric-purple text-white'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            <PenLine className="w-4 h-4" aria-hidden="true" />
            <span>Manual Entry</span>
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={mode === 'link'}
            onClick={() => {
              setMode('link');
              setSavedBanner(false);
            }}
            className={`inline-flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'link'
                ? 'bg-electric-purple text-white'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            <Link2 className="w-4 h-4" aria-hidden="true" />
            <span>Import Link</span>
          </button>
        </div>

        {/* Saved Confirmation Banner */}
        {savedBanner && (
          <div
            role="status"
            className="p-4 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-completed-green flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <CheckCircle2 className="w-5 h-5 text-completed-green-light dark:text-completed-green shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-sm font-semibold">Saved to your Vault</p>
                <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Available offline in My Library with full episode tracking.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onGoToLibrary}
              className="shrink-0 text-xs font-semibold text-cyan-accent-light dark:text-cyan-accent hover:underline cursor-pointer"
            >
              View Library
            </button>
          </div>
        )}

        {/* OPTION 2: Import Link */}
        {mode === 'link' && (
          <section className="flex flex-col gap-4">
            <div className="p-4 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-4">
              <div>
                <h2 className="text-base font-semibold">Paste a Trusted Site Link</h2>
                <p className="mt-1 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Copy a show or movie URL from IMDb, TMDB, AniList, TVmaze, or YouTube to extract its ID and metadata automatically.
                </p>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="trusted-link-input" className="text-xs font-semibold">
                  Show or Movie URL
                </label>
                <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant focus-within:border-electric-purple">
                  <Link2 className="w-4 h-4 text-cyan-accent-light dark:text-cyan-accent shrink-0" aria-hidden="true" />
                  <input
                    id="trusted-link-input"
                    type="url"
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    placeholder="https://www.imdb.com/title/tt..."
                    className="w-full bg-transparent text-sm focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {['IMDb', 'TMDB', 'AniList', 'TVmaze', 'YouTube'].map((p) => (
                  <span
                    key={p}
                    className={`px-2.5 py-0.5 rounded-full font-mono text-[11px] bg-light-surface-container-high dark:bg-dark-surface-container-high ${
                      preview.source === p
                        ? 'text-cyan-accent-light dark:text-cyan-accent font-semibold'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {p}
                  </span>
                ))}
              </div>

              <button
                type="button"
                onClick={handleFetchLink}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-electric-purple text-white text-sm font-semibold hover:bg-electric-purple-hover cursor-pointer"
              >
                <Compass className="w-4 h-4" aria-hidden="true" />
                <span>Fetch Show Details</span>
              </button>
            </div>

            <article className="p-4 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-cyan-accent/70 flex flex-col gap-4">
              <div className="flex items-start gap-3.5">
                <PosterImage
                  src={preview.posterUrl}
                  alt={preview.title}
                  title={preview.title}
                  category={preview.category}
                  className="w-16 h-24 rounded-lg shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono text-completed-green-light dark:text-completed-green truncate">
                      {preview.source} · {preview.externalId}
                    </span>
                    {preview.rating && (
                      <span className="font-mono tabular-nums">{preview.rating.toFixed(1)}★</span>
                    )}
                  </div>
                  <h3 className="mt-1 text-base font-semibold truncate">{preview.title}</h3>
                  <p className="mt-0.5 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {preview.year} · {preview.country}
                    {preview.seasons ? ` · ${preview.seasons} Seasons` : ''}
                    {preview.episodes ? ` · ${preview.episodes} Eps` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleEditFetched}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant text-xs font-semibold cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Edit Fields</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveFetched}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-electric-purple text-white text-xs font-semibold hover:bg-electric-purple-hover cursor-pointer"
                >
                  <PlusSquare className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add to Vault</span>
                </button>
              </div>
            </article>
          </section>
        )}

        {/* OPTION 1: Manual Entry */}
        {mode === 'manual' && (
          <form id="custom-content-form" onSubmit={handleManualSubmit} className="flex flex-col gap-5">
            {/* Poster Picker */}
            <section className="p-4 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex items-center gap-4">
              {posterUrl ? (
                <img
                  src={posterUrl}
                  alt="Custom poster preview"
                  referrerPolicy="no-referrer"
                  className="w-20 h-28 rounded-lg object-cover shrink-0 border border-light-outline-variant dark:border-dark-outline-variant"
                />
              ) : (
                <div className="w-20 h-28 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant flex flex-col items-center justify-center gap-1 shrink-0 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <ImagePlus className="w-6 h-6" aria-hidden="true" />
                  <span className="text-[11px] font-semibold">Poster</span>
                </div>
              )}

              <div className="flex-1 min-w-0 flex flex-col gap-2.5">
                <h2 className="text-base font-semibold">Poster Artwork</h2>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePosterFile}
                  className="hidden"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-electric-purple text-white text-xs font-semibold cursor-pointer hover:bg-electric-purple-hover"
                  >
                    <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Gallery</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowUrlField((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant text-xs font-semibold cursor-pointer"
                  >
                    <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Poster URL</span>
                  </button>
                </div>
                {showUrlField && (
                  <input
                    type="url"
                    value={posterUrl}
                    onChange={(e) => setPosterUrl(e.target.value)}
                    placeholder="https://example.com/poster.jpg"
                    className="w-full px-3 py-1.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-xs focus:outline-none focus:border-electric-purple"
                  />
                )}
              </div>
            </section>

            {/* Title fields */}
            <section className="flex flex-col gap-3.5">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="custom-title" className="text-xs font-semibold">
                  Title
                </label>
                <input
                  id="custom-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Monsoon Wedding Anthology"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-sm focus:outline-none focus:border-electric-purple"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="custom-alt-title" className="text-xs font-semibold">
                  Original or Alternative Title (Optional)
                </label>
                <input
                  id="custom-alt-title"
                  type="text"
                  value={altTitle}
                  onChange={(e) => setAltTitle(e.target.value)}
                  placeholder="Native script or regional title"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-sm focus:outline-none focus:border-electric-purple"
                />
              </div>
            </section>

            {/* Category & Meta grid */}
            <section className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="custom-category" className="text-xs font-semibold">
                  Category
                </label>
                <select
                  id="custom-category"
                  value={subCategory}
                  onChange={(e) => setSubCategory(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-sm focus:outline-none focus:border-electric-purple"
                >
                  <optgroup label="Scripted & Web Series">
                    <option value="multi-episode">Multi-Episode Fiction</option>
                    <option value="miniseries">Miniseries</option>
                    <option value="anthology">Anthology Series</option>
                    <option value="indie-youtube">Indie YouTube Show</option>
                    <option value="regional-drama">Regional / K-Drama</option>
                    <option value="docuseries">Docuseries &amp; Reality</option>
                  </optgroup>
                  <optgroup label="Animated & Hybrid Shows">
                    <option value="anime">Anime</option>
                    <option value="cgi">CGI / 3D Animation</option>
                    <option value="stop-motion">Stop-Motion</option>
                    <option value="2d-animation">2D Animation</option>
                    <option value="motion-comic">Motion-Comic Series</option>
                  </optgroup>
                  <optgroup label="Movies (All Countries)">
                    <option value="movie">Feature Film</option>
                    <option value="intl-cinema">International / Regional Cinema</option>
                    <option value="documentary">Documentary Film</option>
                    <option value="short-film">Short Film</option>
                  </optgroup>
                  <optgroup label="Live & Audio">
                    <option value="live">Live Stream &amp; Broadcast</option>
                    <option value="podcast">Audio Show &amp; Podcast</option>
                  </optgroup>
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="custom-year" className="text-xs font-semibold">
                  Release Year
                </label>
                <input
                  id="custom-year"
                  type="number"
                  min="1888"
                  max="2035"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  placeholder="2024"
                  className="w-full px-3 py-2.5 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-sm tabular-nums focus:outline-none focus:border-electric-purple"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="custom-country" className="text-xs font-semibold">
                  Country
                </label>
                <input
                  id="custom-country"
                  type="text"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder="e.g., India, Japan"
                  className="w-full px-3 py-2.5 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-sm focus:outline-none focus:border-electric-purple"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="custom-language" className="text-xs font-semibold">
                  Language
                </label>
                <input
                  id="custom-language"
                  type="text"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  placeholder="e.g., Malayalam"
                  className="w-full px-3 py-2.5 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-sm focus:outline-none focus:border-electric-purple"
                />
              </div>
            </section>

            {/* Episodic fields */}
            {!isSingleWatch && (
              <section className="p-3.5 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="custom-seasons" className="text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Seasons
                  </label>
                  <input
                    id="custom-seasons"
                    type="number"
                    min="1"
                    value={seasons}
                    onChange={(e) => setSeasons(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-sm tabular-nums focus:outline-none focus:border-electric-purple"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="custom-episodes" className="text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Total Episodes
                  </label>
                  <input
                    id="custom-episodes"
                    type="number"
                    min="1"
                    value={episodes}
                    onChange={(e) => setEpisodes(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-sm tabular-nums focus:outline-none focus:border-electric-purple"
                  />
                </div>
              </section>
            )}

            {/* Watch Status Picker */}
            <section className="flex flex-col gap-2">
              <span className="text-xs font-semibold">Watch Status</span>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Watch status">
                {(
                  [
                    { id: 'watch_later', label: 'Plan to Watch' },
                    { id: 'watching', label: 'Watching' },
                    { id: 'watched', label: 'Watched' },
                    { id: 'on_hold', label: 'On Hold' },
                  ] as Array<{ id: WatchStatus; label: string }>
                ).map((opt) => {
                  const active = status === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setStatus(opt.id)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-electric-purple text-white border-electric-purple'
                          : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Platform & Rating */}
            <section className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="custom-platform" className="text-xs font-semibold">
                  Platform
                </label>
                <select
                  id="custom-platform"
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-sm focus:outline-none focus:border-electric-purple"
                >
                  {PLATFORMS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="custom-rating" className="text-xs font-semibold">
                  Personal Rating
                </label>
                <input
                  id="custom-rating"
                  type="number"
                  step="0.5"
                  min="0"
                  max="10"
                  value={rating}
                  onChange={(e) => setRating(e.target.value)}
                  placeholder="8.5 / 10"
                  className="w-full px-3 py-2.5 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-sm tabular-nums focus:outline-none focus:border-electric-purple"
                />
              </div>
            </section>

            {/* Notes */}
            <section className="flex flex-col gap-1.5">
              <label htmlFor="custom-notes" className="text-xs font-semibold">
                Description &amp; Notes
              </label>
              <textarea
                id="custom-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Where you found it, who recommended it, or personal thoughts..."
                className="w-full px-3.5 py-2.5 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-sm focus:outline-none focus:border-electric-purple"
              />
            </section>

            {/* Sticky Submit Bar */}
            <div className="fixed bottom-0 left-0 right-0 z-20 p-4 bg-light-surface-container-low/95 dark:bg-dark-surface-container-low/95 backdrop-blur-md border-t border-light-outline-variant dark:border-dark-outline-variant flex justify-center">
              <button
                type="submit"
                className="w-full max-w-2xl inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-electric-purple text-white text-sm font-semibold hover:bg-electric-purple-hover active:scale-[0.99] transition-all cursor-pointer"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>Save to Local Vault</span>
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
