import { type ChangeEvent, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ListChecks,
  ListVideo,
  RefreshCw,
  Upload,
} from 'lucide-react';
import type { ContentCategory, MediaItem, WatchStatus } from '../types/vault';

interface ImportPlaylistViewProps {
  existingItems: MediaItem[];
  onBack: () => void;
  onImport: (
    incoming: Array<Omit<MediaItem, 'id' | 'addedAt'>>,
    targetStatus: WatchStatus
  ) => { addedCount: number; skippedCount: number };
  onGoToLibrary: () => void;
}

const IMPORT_PLATFORMS = [
  'YouTube',
  'Netflix',
  'Prime Video',
  'ZEE5',
  'JioHotstar',
  'HBO',
  'Apple TV',
  'Other',
];

interface DetectedCandidate {
  id: string;
  title: string;
  platform: string;
  category: ContentCategory;
  runtimeMinutes: number;
  year: number;
  country: string;
  language: string;
  checked: boolean;
}

const DEFAULT_CANDIDATES: Record<string, Omit<DetectedCandidate, 'checked' | 'id'>[]> = {
  YouTube: [
    {
      title: 'How Blade Runner 2049 Mastered Lighting',
      platform: 'YouTube',
      category: 'youtube',
      runtimeMinutes: 22,
      year: 2025,
      country: 'USA',
      language: 'English',
    },
    {
      title: 'Severance Season 2 Breakdown',
      platform: 'YouTube',
      category: 'youtube',
      runtimeMinutes: 18,
      year: 2026,
      country: 'USA',
      language: 'English',
    },
    {
      title: 'Interstellar',
      platform: 'YouTube',
      category: 'movie',
      runtimeMinutes: 169,
      year: 2014,
      country: 'USA',
      language: 'English',
    },
  ],
  Netflix: [
    {
      title: 'Dark',
      platform: 'Netflix',
      category: 'series',
      runtimeMinutes: 55,
      year: 2017,
      country: 'Germany',
      language: 'German',
    },
    {
      title: 'Signal',
      platform: 'Netflix',
      category: 'series',
      runtimeMinutes: 65,
      year: 2016,
      country: 'South Korea',
      language: 'Korean',
    },
    {
      title: 'Crash Landing on You',
      platform: 'Netflix',
      category: 'series',
      runtimeMinutes: 70,
      year: 2019,
      country: 'South Korea',
      language: 'Korean',
    },
  ],
  Default: [
    {
      title: 'Past Lives',
      platform: 'Prime Video',
      category: 'movie',
      runtimeMinutes: 106,
      year: 2023,
      country: 'USA',
      language: 'English',
    },
    {
      title: 'Panchayat',
      platform: 'Prime Video',
      category: 'series',
      runtimeMinutes: 35,
      year: 2020,
      country: 'India',
      language: 'Hindi',
    },
    {
      title: 'Dune: Part Two',
      platform: 'Max',
      category: 'movie',
      runtimeMinutes: 166,
      year: 2024,
      country: 'USA',
      language: 'English',
    },
  ],
};

export function ImportPlaylistView({
  existingItems,
  onBack,
  onImport,
  onGoToLibrary,
}: ImportPlaylistViewProps) {
  const [platform, setPlatform] = useState('YouTube');
  const [playlistUrl, setPlaylistUrl] = useState('https://www.youtube.com/playlist?list=PL8dPuuaLjXtM');
  const [targetStatus, setTargetStatus] = useState<WatchStatus>('watch_later');
  const [importSummary, setImportSummary] = useState<{ added: number; skipped: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const existingTitleSet = useMemo(
    () => new Set(existingItems.map((i) => i.title.trim().toLowerCase())),
    [existingItems]
  );

  const buildCandidates = (plat: string): DetectedCandidate[] => {
    const raw = DEFAULT_CANDIDATES[plat] || DEFAULT_CANDIDATES.Default;
    return raw.map((entry, idx) => ({
      ...entry,
      id: `${plat}-${idx}-${entry.title}`,
      platform: plat === 'Other' ? entry.platform : plat,
      checked: !existingTitleSet.has(entry.title.trim().toLowerCase()),
    }));
  };

  const [candidates, setCandidates] = useState<DetectedCandidate[]>(() => buildCandidates('YouTube'));

  const handlePlatformSelect = (plat: string) => {
    setPlatform(plat);
    setImportSummary(null);
    setCandidates(buildCandidates(plat));
  };

  const handleLoadItems = () => {
    setImportSummary(null);
    setCandidates(buildCandidates(platform));
  };

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      if (!text.trim()) return;
      try {
        if (file.name.toLowerCase().endsWith('.json')) {
          const parsed = JSON.parse(text);
          const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed.items) ? parsed.items : [];
          const next: DetectedCandidate[] = list
            .filter((item: { title?: string }) => typeof item?.title === 'string' && item.title.trim())
            .slice(0, 30)
            .map((item: Partial<MediaItem>, idx: number) => ({
              id: `file-json-${idx}`,
              title: item.title!.trim(),
              platform: item.platform || platform,
              category: item.category || 'movie',
              runtimeMinutes: item.runtimeMinutes || 90,
              year: item.year || new Date().getFullYear(),
              country: item.country || 'USA',
              language: item.language || 'English',
              checked: !existingTitleSet.has(item.title!.trim().toLowerCase()),
            }));
          if (next.length > 0) setCandidates(next);
          return;
        }
        // Simple CSV parser (first column or "Title" column)
        const lines = text
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        const startIdx = lines[0]?.toLowerCase().includes('title') ? 1 : 0;
        const parsedRows: DetectedCandidate[] = lines.slice(startIdx, startIdx + 30).map((line, idx) => {
          const cols = line.split(',').map((c) => c.replace(/^"|"$/g, '').trim());
          const t = cols[0] || `Imported Title ${idx + 1}`;
          return {
            id: `file-csv-${idx}`,
            title: t,
            platform: cols[6] || platform,
            category: 'movie',
            runtimeMinutes: 100,
            year: parseInt(cols[3], 10) || new Date().getFullYear(),
            country: cols[4] || 'Global',
            language: cols[5] || 'English',
            checked: !existingTitleSet.has(t.toLowerCase()),
          };
        });
        if (parsedRows.length > 0) setCandidates(parsedRows);
      } catch {
        // Ignore malformed files gracefully
      }
    };
    reader.readAsText(file);
  };

  const toggleCandidate = (id: string) => {
    setCandidates((prev) =>
      prev.map((c) => (c.id === id ? { ...c, checked: !c.checked } : c))
    );
  };

  const selectedCandidates = candidates.filter(
    (c) => c.checked && !existingTitleSet.has(c.title.trim().toLowerCase())
  );

  const handleImportSubmit = () => {
    if (selectedCandidates.length === 0) return;
    const incoming: Array<Omit<MediaItem, 'id' | 'addedAt'>> = selectedCandidates.map((c) => ({
      title: c.title,
      category: c.category,
      source: c.platform === 'YouTube' ? 'YouTube' : 'Local',
      platform: c.platform,
      country: c.country,
      language: c.language,
      year: c.year,
      runtimeMinutes: c.runtimeMinutes,
      status: targetStatus,
      fallbackTone: c.category === 'youtube' ? 'slate' : 'indigo',
      isWideThumb: c.category === 'youtube',
      externalUrl: playlistUrl.trim() || undefined,
      tags: ['Imported'],
    }));
    const skippedDuplicates = candidates.filter((c) =>
      existingTitleSet.has(c.title.trim().toLowerCase())
    ).length;
    const res = onImport(incoming, targetStatus);
    setImportSummary({ added: res.addedCount, skipped: res.skippedCount + skippedDuplicates });
  };

  return (
    <div className="flex flex-col min-h-screen">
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
              Import Playlist
            </h1>
            <p className="font-mono text-[11px] text-cyan-accent-light dark:text-cyan-accent truncate">
              No account login required
            </p>
          </div>
        </div>
        <span className="shrink-0 px-2.5 py-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-[11px] font-semibold text-completed-green-light dark:text-completed-green">
          Local Only
        </span>
      </header>

      <main className="px-4 md:px-6 pt-5 flex flex-col gap-6 pb-28">
        {/* Confirmation Banner */}
        {importSummary && (
          <div
            role="status"
            className="p-4 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-completed-green flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <CheckCircle2 className="w-5 h-5 text-completed-green-light dark:text-completed-green shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-sm font-semibold">Playlist Imported</p>
                <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {importSummary.added} title{importSummary.added === 1 ? '' : 's'} added ·{' '}
                  {importSummary.skipped} duplicate{importSummary.skipped === 1 ? '' : 's'} skipped.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onGoToLibrary}
              className="shrink-0 text-xs font-semibold text-cyan-accent-light dark:text-cyan-accent hover:underline cursor-pointer"
            >
              Open Library
            </button>
          </div>
        )}

        {/* Step 1: Choose Platform */}
        <section className="flex flex-col gap-2.5">
          <h2 className="text-sm font-semibold">1. Choose Platform</h2>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Source streaming platform">
            {IMPORT_PLATFORMS.map((plat) => {
              const active = platform === plat;
              return (
                <button
                  key={plat}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => handlePlatformSelect(plat)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-electric-purple text-white border-electric-purple'
                      : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant'
                  }`}
                >
                  {plat}
                </button>
              );
            })}
          </div>
        </section>

        {/* Step 2: URL or File */}
        <section className="p-4 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-4">
          <div>
            <h2 className="text-base font-semibold">2. Playlist URL or Watchlist File</h2>
            <p className="mt-1 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Paste a {platform} playlist/watchlist link or upload a CSV/JSON export file.
            </p>
          </div>

          <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant focus-within:border-electric-purple">
            <ListVideo className="w-4 h-4 text-cyan-accent-light dark:text-cyan-accent shrink-0" aria-hidden="true" />
            <input
              type="url"
              value={playlistUrl}
              onChange={(e) => setPlaylistUrl(e.target.value)}
              aria-label="Playlist or watchlist URL"
              placeholder="Paste playlist or watchlist URL..."
              className="w-full bg-transparent text-sm focus:outline-none"
            />
          </div>

          <input
            ref={fileRef}
            type="file"
            accept=".json,.csv,application/json,text/csv"
            onChange={handleFileUpload}
            className="hidden"
          />

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant text-xs font-semibold cursor-pointer hover:border-electric-purple"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Upload CSV/JSON</span>
            </button>
            <button
              type="button"
              onClick={handleLoadItems}
              className="inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-electric-purple text-white text-xs font-semibold hover:bg-electric-purple-hover cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Load Items</span>
            </button>
          </div>
        </section>

        {/* Step 3: Detected Titles Preview */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="text-base font-semibold">
              3. Detected Titles ({candidates.length})
            </h2>
            <select
              value={targetStatus}
              onChange={(e) => setTargetStatus(e.target.value as WatchStatus)}
              aria-label="Target collection"
              className="px-2.5 py-1 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-xs text-cyan-accent-light dark:text-cyan-accent focus:outline-none"
            >
              <option value="watch_later">Target: Watch Later</option>
              <option value="watching">Target: Watching</option>
              <option value="watched">Target: Watched</option>
            </select>
          </div>

          <div className="rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant divide-y divide-light-outline-variant dark:divide-dark-outline-variant overflow-hidden">
            {candidates.map((cand) => {
              const isDuplicate = existingTitleSet.has(cand.title.trim().toLowerCase());
              return (
                <label
                  key={cand.id}
                  className={`px-4 py-3.5 flex items-center gap-3.5 ${
                    isDuplicate ? 'opacity-70 cursor-default' : 'cursor-pointer hover:bg-light-surface-container-high/50 dark:hover:bg-dark-surface-container-high/50'
                  }`}
                >
                  <input
                    type="checkbox"
                    disabled={isDuplicate}
                    checked={!isDuplicate && cand.checked}
                    onChange={() => toggleCandidate(cand.id)}
                    className="w-4 h-4 rounded accent-electric-purple"
                  />
                  <div className="flex-1 min-w-0">
                    <p
                      className={`text-sm font-semibold truncate ${
                        isDuplicate ? 'text-light-on-surface-variant dark:text-dark-on-surface-variant' : ''
                      }`}
                    >
                      {cand.title}
                    </p>
                    <p
                      className={`font-mono text-xs truncate tabular-nums ${
                        isDuplicate
                          ? 'text-completed-green-light dark:text-completed-green'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {isDuplicate
                        ? 'Already in Vault · Skipped'
                        : `${cand.platform} · ${cand.runtimeMinutes}m · New`}
                    </p>
                  </div>
                </label>
              );
            })}
          </div>
        </section>
      </main>

      {/* Sticky Bottom Import CTA */}
      <div className="fixed bottom-0 left-0 right-0 z-20 p-4 bg-light-surface-container-low/95 dark:bg-dark-surface-container-low/95 backdrop-blur-md border-t border-light-outline-variant dark:border-dark-outline-variant flex justify-center">
        <button
          type="button"
          disabled={selectedCandidates.length === 0}
          onClick={handleImportSubmit}
          className="w-full max-w-2xl inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-electric-purple text-white text-sm font-semibold hover:bg-electric-purple-hover disabled:opacity-45 active:scale-[0.99] transition-all cursor-pointer"
        >
          <ListChecks className="w-4 h-4" aria-hidden="true" />
          <span>
            Import Selected ({selectedCandidates.length}) to Vault
          </span>
        </button>
      </div>
    </div>
  );
}
