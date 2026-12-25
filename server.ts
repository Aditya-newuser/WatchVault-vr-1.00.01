import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

type WatchStatus = 'watching' | 'watch_later' | 'watched' | 'on_hold' | 'upcoming';
type ContentCategory = 'movie' | 'series' | 'anime' | 'live' | 'podcast' | 'youtube';
type ProviderSource = 'Local' | 'TMDB' | 'AniList' | 'TVmaze' | 'YouTube' | 'IMDb' | 'Wikipedia';
type FallbackTone = 'indigo' | 'amber' | 'emerald' | 'slate' | 'violet';

interface AggregatedItem {
  id: string;
  title: string;
  altTitle?: string;
  category: ContentCategory;
  subCategory?: string;
  source: ProviderSource;
  platform: string;
  country: string;
  language: string;
  year: number;
  runtimeMinutes: number;
  rating?: number;
  status: WatchStatus;
  posterUrl?: string;
  fallbackTone: FallbackTone;
  seasonNumber?: number;
  totalSeasons?: number;
  currentEpisode?: number;
  totalEpisodes?: number;
  watchedEpisodes?: number[];
  isUpcoming?: boolean;
  tags?: string[];
  notes?: string;
  externalUrl?: string;
  externalId?: string;
  cast?: string;
  addedAt: string;
}

interface ImdbEntry {
  id?: string;
  l?: string;
  q?: string;
  qid?: string;
  rank?: number;
  s?: string;
  y?: number;
  i?: { imageUrl?: string; width?: number; height?: number };
}

interface WikiSearchHit {
  pageid: number;
  title: string;
  snippet?: string;
}

interface WikiPageDetail {
  pageid: number;
  title: string;
  extract?: string;
  thumbnail?: { source?: string };
}

interface TvMazeEntry {
  score: number;
  show: {
    id: number;
    name: string;
    language?: string;
    premiered?: string;
    averageRuntime?: number;
    runtime?: number;
    genres?: string[];
    rating?: { average?: number | null };
    network?: { name?: string; country?: { name?: string } };
    webChannel?: { name?: string; country?: { name?: string } };
    image?: { medium?: string; original?: string };
    summary?: string;
    url?: string;
    externals?: { imdb?: string | null };
  };
}

interface AniListEntry {
  id: number;
  title: { romaji?: string; english?: string | null };
  format?: string;
  startDate?: { year?: number | null };
  episodes?: number | null;
  duration?: number | null;
  averageScore?: number | null;
  genres?: string[];
  description?: string | null;
  coverImage?: { large?: string | null };
  siteUrl?: string | null;
}

interface CacheEntry<T> {
  expiresAt: number;
  data: T;
}

const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;
const searchCache = new Map<string, CacheEntry<unknown>>();

function getCached<T>(key: string): T | null {
  const hit = searchCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    searchCache.delete(key);
    return null;
  }
  return hit.data as T;
}

function setCached<T>(key: string, data: T): void {
  if (searchCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = searchCache.keys().next().value;
    if (firstKey) searchCache.delete(firstKey);
  }
  searchCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, data });
}

const USER_AGENT = 'WatchVault/1.0 (https://github.com/watchvault; media-catalog-lookup)';

async function fetchJsonWithTimeout<T>(
  url: string,
  options: RequestInit = {},
  timeoutMs = 6000
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers = new Headers(options.headers);
    if (!headers.has('User-Agent')) headers.set('User-Agent', USER_AGENT);
    if (!headers.has('Accept')) headers.set('Accept', 'application/json');
    const res = await fetch(url, { ...options, headers, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

function stripHtml(text: string | undefined | null): string {
  if (!text) return '';
  return text
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeTitle(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\s*\(\d{4}[^)]*\)\s*/g, '')
    .replace(/\s*\((film|movie|tv series|web series|series|miniseries|franchise|soundtrack)\)\s*/gi, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function stripWikiTitleSuffix(title: string): string {
  return title
    .replace(/\s*\(\d{4}[^)]*\)\s*$/g, '')
    .replace(/\s*\((film|movie|indian film|tamil film|telugu film|hindi film|malayalam film|kannada film|bengali film|marathi film|punjabi film|gujarati film|bhojpuri film|assamese film|odia film|tv series|web series|series|miniseries|anime|documentary)\)\s*$/gi, '')
    .trim();
}

const INDIAN_LANGUAGE_INDUSTRIES: Array<{ regex: RegExp; language: string; industry: string }> = [
  { regex: /\btamil\b/i, language: 'Tamil', industry: 'Kollywood' },
  { regex: /\btelugu\b/i, language: 'Telugu', industry: 'Tollywood' },
  { regex: /\bmalayalam\b/i, language: 'Malayalam', industry: 'Mollywood' },
  { regex: /\bkannada\b/i, language: 'Kannada', industry: 'Sandalwood' },
  { regex: /\bhindi\b|\bbollywood\b/i, language: 'Hindi', industry: 'Bollywood' },
  { regex: /\bbengali\b|\bbangla\b/i, language: 'Bengali', industry: 'Bengali Cinema' },
  { regex: /\bmarathi\b/i, language: 'Marathi', industry: 'Marathi Cinema' },
  { regex: /\bgujarati\b/i, language: 'Gujarati', industry: 'Gujarati Cinema' },
  { regex: /\bpunjabi\b/i, language: 'Punjabi', industry: 'Punjabi Cinema' },
  { regex: /\bbhojpuri\b/i, language: 'Bhojpuri', industry: 'Bhojpuri Cinema' },
  { regex: /\bassamese\b/i, language: 'Assamese', industry: 'Assamese Cinema' },
  { regex: /\bodia\b|\boriya\b/i, language: 'Odia', industry: 'Odia Cinema' },
  { regex: /\btulu\b/i, language: 'Tulu', industry: 'Tulu Cinema' },
  { regex: /\bkonkani\b/i, language: 'Konkani', industry: 'Konkani Cinema' },
  { regex: /\brajasthani\b/i, language: 'Rajasthani', industry: 'Rajasthani Cinema' },
  { regex: /\bmanipuri\b|\bmeitei\b/i, language: 'Manipuri', industry: 'Manipuri Cinema' },
  { regex: /\bharyanvi\b/i, language: 'Haryanvi', industry: 'Haryanvi Cinema' },
  { regex: /\bmaithili\b/i, language: 'Maithili', industry: 'Maithili Cinema' },
  { regex: /\bchhattisgarhi\b/i, language: 'Chhattisgarhi', industry: 'Chhattisgarhi Cinema' },
  { regex: /\bkashmiri\b/i, language: 'Kashmiri', industry: 'Kashmiri Cinema' },
  { regex: /\bsindhi\b/i, language: 'Sindhi', industry: 'Sindhi Cinema' },
  { regex: /\bsanskrit\b/i, language: 'Sanskrit', industry: 'Indian Cinema' },
];

const GLOBAL_LANGUAGES: Array<{ regex: RegExp; language: string; country?: string }> = [
  { regex: /\bkorean\b/i, language: 'Korean', country: 'South Korea' },
  { regex: /\bjapanese\b/i, language: 'Japanese', country: 'Japan' },
  { regex: /\bfrench\b/i, language: 'French', country: 'France' },
  { regex: /\bspanish\b/i, language: 'Spanish', country: 'Spain' },
  { regex: /\bgerman\b/i, language: 'German', country: 'Germany' },
  { regex: /\bitalian\b/i, language: 'Italian', country: 'Italy' },
  { regex: /\bmandarin\b|\bcantonese\b|\bchinese\b/i, language: 'Chinese', country: 'China' },
  { regex: /\bthai\b/i, language: 'Thai', country: 'Thailand' },
  { regex: /\bturkish\b/i, language: 'Turkish', country: 'Turkey' },
  { regex: /\brussian\b/i, language: 'Russian', country: 'Russia' },
  { regex: /\bportuguese\b/i, language: 'Portuguese', country: 'Brazil' },
  { regex: /\barabic\b/i, language: 'Arabic' },
  { regex: /\bpersian\b/i, language: 'Persian', country: 'Iran' },
  { regex: /\benglish\b/i, language: 'English' },
];

const OTT_PATTERNS: Array<{ regex: RegExp; platform: string }> = [
  { regex: /\bnetflix\b/i, platform: 'Netflix' },
  { regex: /\bamazon prime(?:\s+video)?\b|\bprime video\b/i, platform: 'Prime Video' },
  { regex: /\bjiohotstar\b|\bdisney\+\s*hotstar\b|\bhotstar\b/i, platform: 'JioHotstar' },
  { regex: /\bjiocinema\b/i, platform: 'JioHotstar' },
  { regex: /\bzee5\b/i, platform: 'ZEE5' },
  { regex: /\bsonylib?\b|\bsonyliv\b/i, platform: 'SonyLIV' },
  { regex: /\baha\b(?:\s+video)?/i, platform: 'Aha' },
  { regex: /\bsun\s*nxt\b/i, platform: 'Sun NXT' },
  { regex: /\bhoichoi\b/i, platform: 'Hoichoi' },
  { regex: /\bmanoramamax\b/i, platform: 'ManoramaMAX' },
  { regex: /\bmx player\b/i, platform: 'MX Player' },
  { regex: /\betv win\b/i, platform: 'ETV Win' },
  { regex: /\bapple tv\+?\b/i, platform: 'Apple TV' },
  { regex: /\bhbo\s*max\b|\bmax\b/i, platform: 'Max' },
  { regex: /\bhulu\b/i, platform: 'Hulu' },
  { regex: /\bcrunchyroll\b/i, platform: 'Crunchyroll' },
  { regex: /\bmubi\b/i, platform: 'MUBI' },
  { regex: /\blionsgate play\b/i, platform: 'Lionsgate Play' },
  { regex: /\byoutube\b/i, platform: 'YouTube' },
];

function detectOttPlatform(text: string): string | undefined {
  for (const { regex, platform } of OTT_PATTERNS) {
    if (regex.test(text)) return platform;
  }
  return undefined;
}

function detectMetadataFromText(text: string): {
  country?: string;
  language?: string;
  industry?: string;
  platform?: string;
  category?: ContentCategory;
  year?: number;
  tags: string[];
} {
  const tags: string[] = [];
  let country: string | undefined;
  let language: string | undefined;
  let industry: string | undefined;

  const isIndia = /\bindian\b|\bindia\b|\bbollywood\b|\btollywood\b|\bkollywood\b|\bmollywood\b|\bsandalwood\b/i.test(text);
  if (isIndia) {
    country = 'India';
    tags.push('Indian Cinema');
  } else if (/\bamerican\b|\bunited states\b|\bhollywood\b/i.test(text)) {
    country = 'USA';
    tags.push('Hollywood');
  } else if (/\bbritish\b|\bunited kingdom\b|\bengland\b/i.test(text)) {
    country = 'UK';
  } else if (/\bsouth korean\b|\bkorean drama\b|\bk-drama\b/i.test(text)) {
    country = 'South Korea';
    tags.push('K-Drama');
  } else if (/\bjapanese\b|\banime\b/i.test(text)) {
    country = 'Japan';
  } else if (/\bfrench\b|\bfrance\b/i.test(text)) {
    country = 'France';
  } else if (/\bcanadian\b|\bcanada\b/i.test(text)) {
    country = 'Canada';
  } else if (/\baustralian\b|\baustralia\b/i.test(text)) {
    country = 'Australia';
  } else if (/\bchinese\b|\bhong kong\b/i.test(text)) {
    country = 'China';
  } else if (/\bpakistani\b/i.test(text)) {
    country = 'Pakistan';
  } else if (/\bbangladeshi\b/i.test(text)) {
    country = 'Bangladesh';
  } else if (/\bspanish\b|\bmexican\b/i.test(text)) {
    country = 'Spain';
  }

  // First check explicit lead-sentence "<language>-language" phrasing to avoid misclassifying remakes
  const leadLangMatch = text.match(/\b(?:is|was)\s+an?\s+(?:\d{4}\s+)?(?:[\w-]+\s+){0,3}?([a-z]+)-language\b/i);
  if (leadLangMatch) {
    const candidate = leadLangMatch[1];
    const matchedInd = INDIAN_LANGUAGE_INDUSTRIES.find((entry) => entry.regex.test(candidate));
    if (matchedInd) {
      language = matchedInd.language;
      industry = matchedInd.industry;
      country = 'India';
      if (!tags.includes('Indian Cinema')) tags.push('Indian Cinema');
      tags.push(matchedInd.industry);
      if (matchedInd.language !== matchedInd.industry) tags.push(matchedInd.language);
    }
  }

  if (!language) {
    for (const entry of INDIAN_LANGUAGE_INDUSTRIES) {
      if (entry.regex.test(text)) {
        language = entry.language;
        industry = entry.industry;
        if (!country) country = 'India';
        if (!tags.includes('Indian Cinema')) tags.push('Indian Cinema');
        tags.push(entry.industry);
        if (entry.language !== entry.industry) tags.push(entry.language);
        break;
      }
    }
  }

  if (!language) {
    for (const entry of GLOBAL_LANGUAGES) {
      if (entry.regex.test(text)) {
        language = entry.language;
        if (!country && entry.country) country = entry.country;
        break;
      }
    }
  }

  if (!industry && country === 'USA' && language === 'English') {
    industry = 'Hollywood';
    if (!tags.includes('Hollywood')) tags.push('Hollywood');
  } else if (!industry && country === 'South Korea') {
    industry = 'K-Drama';
  } else if (!industry && /\banime\b/i.test(text)) {
    industry = 'Anime';
  }

  let category: ContentCategory | undefined;
  if (/\banime\b|\banimated\b/i.test(text)) {
    category = 'anime';
  } else if (/\bweb series\b|\btelevision series\b|\btv series\b|\bstreaming series\b|\bminiseries\b|\bsoap opera\b|\bsitcom\b/i.test(text)) {
    category = 'series';
  } else if (/\bpodcast\b/i.test(text)) {
    category = 'podcast';
  } else if (/\bfilm\b|\bmovie\b|\bdocumentary\b|\bfeature\b|\bthriller\b|\bdrama\b|\bcomedy\b/i.test(text)) {
    category = 'movie';
  }

  const yearMatch = text.match(/\b(19[1-9]\d|20[0-3]\d)\b/);
  const year = yearMatch ? Number(yearMatch[1]) : undefined;
  const platform = detectOttPlatform(text);

  return { country, language, industry, platform, category, year, tags: Array.from(new Set(tags)) };
}

function isMediaWikiArticle(title: string, snippet: string): boolean {
  const lowerTitle = title.toLowerCase();
  if (
    lowerTitle.startsWith('list of ') ||
    lowerTitle.startsWith('category:') ||
    lowerTitle.startsWith('cinema of ') ||
    /\bcinema$/i.test(lowerTitle) ||
    lowerTitle.includes('filmography') ||
    lowerTitle.includes('discography') ||
    lowerTitle.includes('soundtrack') ||
    lowerTitle.includes('(album)') ||
    lowerTitle.includes('(song)') ||
    lowerTitle.includes('(novel)') ||
    lowerTitle.includes('(book)') ||
    lowerTitle.includes('(video game)') ||
    lowerTitle.includes('(comic') ||
    lowerTitle.includes('(disambiguation)') ||
    lowerTitle.includes('character') ||
    /\b(actor|actress|director|singer|composer)\b/i.test(lowerTitle)
  ) {
    return false;
  }

  // Require strong title suffix OR lead sentence stating it is a film/series/show
  const titleLooksMedia = /\((?:\d{4}\s+)?(?:[\w-]+\s+)?(film|movie|tv series|television series|web series|series|miniseries|anime|documentary|short film)\)$/i.test(
    title.trim()
  );

  // Reject biographies & fictional characters immediately
  if (
    /\(\s*(?:[^)]*\bborn\b|\d{1,2}\s+[a-z]+\s+\d{4}|[a-z]+\s+\d{1,2},\s+\d{4}|\d{4}\s*[–-]\s*\d{4})/i.test(snippet) &&
    !titleLooksMedia
  ) {
    return false;
  }
  if (
    /\b(?:is|was)\s+an?\s+(?:fictional character|(?:indian|american|british|chinese|korean|japanese|tamil|telugu|hindi|bhojpuri|bengali|marathi|punjabi|malayalam|kannada|gujarati|odia|assamese)[\s\w,-]{0,40}\b(?:actor|actress|singer|playback singer|director|producer|screenwriter|cinematographer|composer|politician|cricketer|footballer|writer|author|lyricist|comedian|dancer|model))/i.test(
      snippet
    )
  ) {
    return false;
  }

  if (titleLooksMedia) return true;

  // Must explicitly define the subject as a film, series, show, anime, or documentary
  return /\b(?:is|was)\s+an?\s+(?:\d{4}\s+)?(?:[\w/'-]+\s+){0,6}(?:film|movie|documentary|television series|tv series|web series|streaming series|miniseries|sitcom|animated series|anime|short film|anthology series|soap opera|drama series|comedy series|action series|horror series|thriller series|crime series)\b/i.test(
    snippet
  );
}

function pickTone(seed: string): FallbackTone {
  const tones: FallbackTone[] = ['indigo', 'amber', 'emerald', 'slate', 'violet'];
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return tones[hash % tones.length];
}

function mapImdbCategory(qid?: string, q?: string): ContentCategory | null {
  const t = `${qid || ''} ${q || ''}`.toLowerCase();
  if (t.includes('game') || t.includes('person') || t.includes('name')) return null;
  if (t.includes('tvseries') || t.includes('tvminiseries') || t.includes('tv series') || t.includes('tv mini-series') || t.includes('tvepisode')) {
    return 'series';
  }
  if (t.includes('podcast')) return 'podcast';
  if (t.includes('movie') || t.includes('feature') || t.includes('tvmovie') || t.includes('tv movie') || t.includes('short') || t.includes('video') || t.includes('tvspecial') || t.includes('special')) {
    return 'movie';
  }
  return null;
}

function optimizeImdbPoster(url?: string): string | undefined {
  if (!url) return undefined;
  // Use crisp medium-resolution Amazon CDN thumbnail (~400px wide) for fast loading
  return url.replace(/\._V1_.*\.jpg$/i, '._V1_QL75_UX380_.jpg');
}

async function fetchImdbSuggestions(query: string): Promise<ImdbEntry[]> {
  const cleaned = query.trim().toLowerCase();
  if (cleaned.length < 2) return [];
  const firstChar = /^[a-z0-9]/.test(cleaned[0]) ? cleaned[0] : 'x';
  const url = `https://v3.sg.media-imdb.com/suggestion/${encodeURIComponent(firstChar)}/${encodeURIComponent(cleaned)}.json`;
  const data = await fetchJsonWithTimeout<{ d?: ImdbEntry[] }>(url);
  return Array.isArray(data.d) ? data.d : [];
}

async function fetchWikiSearch(searchQuery: string, limit = 12): Promise<WikiSearchHit[]> {
  const url =
    `https://en.wikipedia.org/w/api.php?action=query&list=search&srnamespace=0&format=json` +
    `&srlimit=${limit}&srsearch=${encodeURIComponent(searchQuery)}`;
  const data = await fetchJsonWithTimeout<{ query?: { search?: WikiSearchHit[] } }>(url);
  return Array.isArray(data.query?.search) ? data.query.search : [];
}

async function fetchWikiDetails(pageIds: number[]): Promise<Map<number, WikiPageDetail>> {
  const map = new Map<number, WikiPageDetail>();
  const uniqueIds = Array.from(new Set(pageIds)).slice(0, 20);
  if (uniqueIds.length === 0) return map;
  const url =
    `https://en.wikipedia.org/w/api.php?action=query&prop=extracts|pageimages&exintro=1&explaintext=1` +
    `&exchars=320&pithumbsize=400&format=json&pageids=${uniqueIds.join('|')}`;
  const data = await fetchJsonWithTimeout<{ query?: { pages?: Record<string, WikiPageDetail> } }>(url);
  const pages = data.query?.pages || {};
  for (const key of Object.keys(pages)) {
    const p = pages[key];
    if (p && p.pageid) map.set(p.pageid, p);
  }
  return map;
}

async function fetchTvMaze(query: string): Promise<TvMazeEntry[]> {
  const url = `https://api.tvmaze.com/search/shows?q=${encodeURIComponent(query)}`;
  const data = await fetchJsonWithTimeout<TvMazeEntry[]>(url);
  return Array.isArray(data) ? data : [];
}

async function fetchAniList(query: string): Promise<AniListEntry[]> {
  const graphql = `
    query ($s: String) {
      Page(perPage: 8) {
        media(search: $s, type: ANIME) {
          id
          title { romaji english }
          format
          startDate { year }
          episodes
          duration
          averageScore
          genres
          description(asHtml: false)
          coverImage { large }
          siteUrl
        }
      }
    }
  `;
  const data = await fetchJsonWithTimeout<{ data?: { Page?: { media?: AniListEntry[] } } }>(
    'https://graphql.anilist.co',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: graphql, variables: { s: query } }),
    }
  );
  return Array.isArray(data.data?.Page?.media) ? data.data.Page.media : [];
}

function normalizeCountry(raw?: string): string {
  if (!raw) return 'Global';
  if (raw === 'United States') return 'USA';
  if (raw === 'United Kingdom') return 'UK';
  if (raw === 'Korea, Republic of') return 'South Korea';
  return raw;
}

function buildWikiItem(hit: WikiSearchHit, detail?: WikiPageDetail): AggregatedItem | null {
  const cleanSnippet = stripHtml(detail?.extract || hit.snippet || '');
  if (!isMediaWikiArticle(hit.title, cleanSnippet)) return null;

  const meta = detectMetadataFromText(`${hit.title} ${cleanSnippet}`);
  const cleanTitle = stripWikiTitleSuffix(hit.title);
  if (!cleanTitle) return null;

  const yearFromTitle = hit.title.match(/\((\d{4})[^)]*\)/);
  const year = yearFromTitle ? Number(yearFromTitle[1]) : meta.year || new Date().getFullYear();
  const isUpcoming = year > new Date().getFullYear();
  const category: ContentCategory = meta.category || 'movie';

  return {
    id: `wiki-${hit.pageid}`,
    title: cleanTitle,
    category,
    subCategory: meta.industry || (category === 'series' ? 'Web Series' : 'Feature Film'),
    source: 'Wikipedia',
    platform: meta.platform || 'Theatrical / OTT',
    country: meta.country || 'Global',
    language: meta.language || 'Unknown',
    year,
    runtimeMinutes: category === 'series' ? 45 : 130,
    status: isUpcoming ? 'upcoming' : 'watch_later',
    isUpcoming,
    posterUrl: detail?.thumbnail?.source,
    fallbackTone: pickTone(cleanTitle),
    tags: meta.tags,
    notes: cleanSnippet.slice(0, 320),
    externalUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(hit.title.replace(/ /g, '_'))}`,
    externalId: String(hit.pageid),
    addedAt: new Date().toISOString(),
  };
}

const INDUSTRY_DISCOVER_QUERIES: Record<string, { query: string; country: string; language: string; industry: string; category?: ContentCategory }> = {
  Hollywood: { query: '2025 American drama thriller film', country: 'USA', language: 'English', industry: 'Hollywood', category: 'movie' },
  Bollywood: { query: '2024 Indian Hindi-language film', country: 'India', language: 'Hindi', industry: 'Bollywood', category: 'movie' },
  Tollywood: { query: '2024 Indian Telugu-language film', country: 'India', language: 'Telugu', industry: 'Tollywood', category: 'movie' },
  Kollywood: { query: '2024 Indian Tamil-language film', country: 'India', language: 'Tamil', industry: 'Kollywood', category: 'movie' },
  Mollywood: { query: '2024 Indian Malayalam-language film', country: 'India', language: 'Malayalam', industry: 'Mollywood', category: 'movie' },
  Sandalwood: { query: '2024 Indian Kannada-language film', country: 'India', language: 'Kannada', industry: 'Sandalwood', category: 'movie' },
  Bengali: { query: '2024 Indian Bengali-language film', country: 'India', language: 'Bengali', industry: 'Bengali Cinema', category: 'movie' },
  Marathi: { query: '2024 Indian Marathi-language film', country: 'India', language: 'Marathi', industry: 'Marathi Cinema', category: 'movie' },
  Gujarati: { query: '2024 Indian Gujarati-language film', country: 'India', language: 'Gujarati', industry: 'Gujarati Cinema', category: 'movie' },
  Punjabi: { query: '2024 Indian Punjabi-language film', country: 'India', language: 'Punjabi', industry: 'Punjabi Cinema', category: 'movie' },
  Bhojpuri: { query: 'Bhojpuri-language film', country: 'India', language: 'Bhojpuri', industry: 'Bhojpuri Cinema', category: 'movie' },
  Assamese: { query: 'Assamese-language film', country: 'India', language: 'Assamese', industry: 'Assamese Cinema', category: 'movie' },
  Odia: { query: 'Odia-language film', country: 'India', language: 'Odia', industry: 'Odia Cinema', category: 'movie' },
  'Indian OTT': { query: '2024 Indian Hindi-language web series', country: 'India', language: 'Hindi', industry: 'Indian OTT', category: 'series' },
  'K-Drama': { query: '2024 South Korean television series', country: 'South Korea', language: 'Korean', industry: 'K-Drama', category: 'series' },
  Anime: { query: 'anime', country: 'Japan', language: 'Japanese', industry: 'Anime', category: 'anime' },
};

async function startServer() {
  const app = express();

  app.get('/api/search', async (req: Request, res: Response) => {
    const rawQ = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
    const countryFilter = typeof req.query.country === 'string' ? req.query.country.trim().slice(0, 40) : '';
    const langFilter = typeof req.query.language === 'string' ? req.query.language.trim().slice(0, 40) : '';
    const industryFilter = typeof req.query.industry === 'string' ? req.query.industry.trim().slice(0, 40) : '';

    if (rawQ.length < 2) {
      res.json({ query: rawQ, results: [], sources: { imdb: 0, wikipedia: 0, tvmaze: 0, anilist: 0 }, total: 0 });
      return;
    }

    const cacheKey = `search:${rawQ.toLowerCase()}|${countryFilter}|${langFilter}|${industryFilter}`;
    const cached = getCached<unknown>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const hintParts = [langFilter, industryFilter === 'Indian OTT' ? 'Indian web series' : industryFilter, countryFilter].filter(
      (x) => x && x !== 'All Countries' && x !== 'All Languages' && x !== 'All'
    );
    const targetedWikiQuery =
      hintParts.length > 0 ? `${rawQ} ${hintParts[0]} film OR series` : '';

    const [imdbRes, wikiGenRes, wikiIndRes, wikiHintRes, tvmazeRes, anilistRes] = await Promise.allSettled([
      fetchImdbSuggestions(rawQ),
      fetchWikiSearch(`${rawQ} film`, 12),
      fetchWikiSearch(`${rawQ} series`, 8),
      targetedWikiQuery ? fetchWikiSearch(targetedWikiQuery, 10) : Promise.resolve([] as WikiSearchHit[]),
      fetchTvMaze(rawQ),
      fetchAniList(rawQ),
    ]);

    const imdbEntries = imdbRes.status === 'fulfilled' ? imdbRes.value : [];
    const tvMazeEntries = tvmazeRes.status === 'fulfilled' ? tvmazeRes.value : [];
    const aniListEntries = anilistRes.status === 'fulfilled' ? anilistRes.value : [];

    // Combine and deduplicate Wikipedia hits
    const wikiMap = new Map<number, WikiSearchHit>();
    const allWikiHits = [
      ...(wikiGenRes.status === 'fulfilled' ? wikiGenRes.value : []),
      ...(wikiHintRes.status === 'fulfilled' ? wikiHintRes.value : []),
      ...(wikiIndRes.status === 'fulfilled' ? wikiIndRes.value : []),
    ];
    for (const hit of allWikiHits) {
      if (!wikiMap.has(hit.pageid)) wikiMap.set(hit.pageid, hit);
    }

    const filteredWikiHits = Array.from(wikiMap.values()).filter((h) =>
      isMediaWikiArticle(h.title, stripHtml(h.snippet || ''))
    );

    // Fetch full extracts & thumbnails for top Wikipedia hits + exact title+year guesses for top IMDb items
    const wikiDetails = await fetchWikiDetails(filteredWikiHits.slice(0, 18).map((h) => h.pageid)).catch(
      () => new Map<number, WikiPageDetail>()
    );

    // Direct exact-title enrichment for top IMDb items (handles "Immortal (2026 film)", "Immortal (2004 film)", etc.)
    const candidateWikiTitles: string[] = [];
    for (const entry of imdbEntries.slice(0, 6)) {
      if (!entry.id?.startsWith('tt') || !entry.l) continue;
      if (entry.y) {
        candidateWikiTitles.push(`${entry.l} (${entry.y} film)`);
        candidateWikiTitles.push(`${entry.l} (${entry.y} TV series)`);
      }
      candidateWikiTitles.push(`${entry.l}`);
    }
    const directWikiPages = new Map<string, WikiPageDetail>();
    if (candidateWikiTitles.length > 0) {
      const uniqueTitles = Array.from(new Set(candidateWikiTitles)).slice(0, 16);
      try {
        const directUrl =
          `https://en.wikipedia.org/w/api.php?action=query&prop=extracts|pageimages&exintro=1&explaintext=1` +
          `&exchars=360&pithumbsize=400&format=json&redirects=1&titles=${uniqueTitles.map(encodeURIComponent).join('|')}`;
        const dData = await fetchJsonWithTimeout<{ query?: { pages?: Record<string, WikiPageDetail & { missing?: string }> } }>(directUrl);
        for (const p of Object.values(dData.query?.pages || {})) {
          if (p && p.pageid && p.title && p.extract && isMediaWikiArticle(p.title, p.extract)) {
            directWikiPages.set(`${normalizeTitle(stripWikiTitleSuffix(p.title))}:${p.title.match(/\((\d{4})/)?.[1] || ''}`, p);
            directWikiPages.set(normalizeTitle(stripWikiTitleSuffix(p.title)), directWikiPages.get(normalizeTitle(stripWikiTitleSuffix(p.title))) || p);
          }
        }
      } catch {
        // Ignore direct Wikipedia lookup failures
      }
    }

    // Index Wikipedia enriched objects by normalized title for cross-enriching IMDb results
    const wikiItems: AggregatedItem[] = [];
    const wikiByNormTitle = new Map<string, AggregatedItem[]>();

    for (const hit of filteredWikiHits) {
      const built = buildWikiItem(hit, wikiDetails.get(hit.pageid));
      if (!built) continue;
      wikiItems.push(built);
      const norm = normalizeTitle(built.title);
      const bucket = wikiByNormTitle.get(norm) || [];
      bucket.push(built);
      wikiByNormTitle.set(norm, bucket);
    }

    for (const p of directWikiPages.values()) {
      const built = buildWikiItem({ pageid: p.pageid, title: p.title, snippet: p.extract }, p);
      if (!built) continue;
      if (!wikiItems.some((w) => w.id === built.id)) {
        wikiItems.push(built);
        const norm = normalizeTitle(built.title);
        const bucket = wikiByNormTitle.get(norm) || [];
        bucket.push(built);
        wikiByNormTitle.set(norm, bucket);
      }
    }

    const tvMazeByImdb = new Map<string, TvMazeEntry['show']>();
    const tvMazeByNorm = new Map<string, TvMazeEntry['show']>();
    for (const entry of tvMazeEntries) {
      if (entry.show.externals?.imdb) tvMazeByImdb.set(entry.show.externals.imdb, entry.show);
      tvMazeByNorm.set(normalizeTitle(entry.show.name), entry.show);
    }

    const results: AggregatedItem[] = [];
    const seenKeys = new Set<string>();
    const usedWikiIds = new Set<string>();

    // 1. IMDb entries (broadest popular + non-popular coverage across all countries)
    for (const entry of imdbEntries) {
      if (!entry.id || !entry.l) continue;
      if (!entry.id.startsWith('tt')) continue;
      const category = mapImdbCategory(entry.qid, entry.q);
      if (!category) continue;

      const norm = normalizeTitle(entry.l);
      const year = entry.y || 0;
      const dedupeKey = `${norm}:${year || 'x'}`;
      const tvShow = tvMazeByImdb.get(entry.id) || tvMazeByNorm.get(norm);

      // Find best matching Wikipedia article by title + year (exact year match wins!)
      const wikiCandidates = wikiByNormTitle.get(norm) || [];
      const matchedWiki =
        wikiCandidates.find((w) => year > 0 && Math.abs(w.year - year) <= 1) ||
        wikiCandidates.find((w) => w.country === 'India') ||
        wikiCandidates[0];

      if (matchedWiki) usedWikiIds.add(matchedWiki.id);

      const detectedFromCast = detectMetadataFromText(entry.s || '');
      const country =
        (matchedWiki?.country && matchedWiki.country !== 'Global' ? matchedWiki.country : undefined) ||
        normalizeCountry(tvShow?.network?.country?.name || tvShow?.webChannel?.country?.name) ||
        detectedFromCast.country ||
        'Global';

      const language =
        (matchedWiki?.language && matchedWiki.language !== 'Unknown' ? matchedWiki.language : undefined) ||
        tvShow?.language ||
        detectedFromCast.language ||
        'Unknown';

      const platform =
        (matchedWiki?.platform && matchedWiki.platform !== 'Theatrical / OTT' ? matchedWiki.platform : undefined) ||
        tvShow?.webChannel?.name ||
        tvShow?.network?.name ||
        'IMDb / Theatrical';

      const isUpcoming = year > new Date().getFullYear();
      const subCategory =
        matchedWiki?.subCategory ||
        (category === 'series' ? 'Web / TV Series' : entry.q === 'short' ? 'Short Film' : 'Feature Film');

      const tags = Array.from(
        new Set([
          ...(matchedWiki?.tags || []),
          ...(country === 'India' ? ['Indian Cinema'] : []),
          ...(language && language !== 'Unknown' ? [language] : []),
          ...(entry.q ? [entry.q] : []),
        ])
      );

      const item: AggregatedItem = {
        id: `imdb-${entry.id}`,
        title: entry.l,
        category: matchedWiki?.category || category,
        subCategory,
        source: 'IMDb',
        platform,
        country,
        language,
        year: year || matchedWiki?.year || new Date().getFullYear(),
        runtimeMinutes: tvShow?.averageRuntime || tvShow?.runtime || matchedWiki?.runtimeMinutes || (category === 'series' ? 45 : 120),
        rating: typeof tvShow?.rating?.average === 'number' ? tvShow.rating.average : undefined,
        status: isUpcoming ? 'upcoming' : 'watch_later',
        isUpcoming,
        posterUrl: optimizeImdbPoster(entry.i?.imageUrl) || matchedWiki?.posterUrl || tvShow?.image?.medium,
        fallbackTone: pickTone(entry.l),
        tags,
        notes: matchedWiki?.notes || (entry.s ? `Cast: ${entry.s}` : ''),
        cast: entry.s || undefined,
        externalUrl: `https://www.imdb.com/title/${entry.id}/`,
        externalId: entry.id,
        addedAt: new Date().toISOString(),
      };

      if (!seenKeys.has(dedupeKey)) {
        seenKeys.add(dedupeKey);
        results.push(item);
      }
    }

    // 2. Append Wikipedia films/series NOT already matched (captures obscure/regional Indian cinema!)
    for (const w of wikiItems) {
      if (usedWikiIds.has(w.id)) continue;
      const dedupeKey = `${normalizeTitle(w.title)}:${w.year || 'x'}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);
      results.push(w);
    }

    // 3. Append TVmaze shows not already matched
    for (const { show } of tvMazeEntries.slice(0, 8)) {
      const year = show.premiered ? Number(show.premiered.slice(0, 4)) : 2025;
      const dedupeKey = `${normalizeTitle(show.name)}:${year || 'x'}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);
      const country = normalizeCountry(show.network?.country?.name || show.webChannel?.country?.name);
      results.push({
        id: `tvmaze-${show.id}`,
        title: show.name,
        category: 'series',
        subCategory: show.genres?.[0] || 'Scripted',
        source: 'TVmaze',
        platform: show.webChannel?.name || show.network?.name || 'TVmaze',
        country,
        language: show.language || 'English',
        year: Number.isFinite(year) ? year : 2025,
        runtimeMinutes: show.averageRuntime || show.runtime || 45,
        rating: typeof show.rating?.average === 'number' ? show.rating.average : undefined,
        status: 'watch_later',
        posterUrl: show.image?.medium || show.image?.original,
        fallbackTone: pickTone(show.name),
        tags: [...(show.genres || []), ...(country === 'India' ? ['Indian Cinema'] : [])],
        notes: stripHtml(show.summary).slice(0, 320),
        externalUrl: show.url,
        externalId: String(show.id),
        addedAt: new Date().toISOString(),
      });
    }

    // 4. Append AniList anime/animated titles
    for (const media of aniListEntries) {
      const title = media.title.english || media.title.romaji || '';
      if (!title) continue;
      const year = media.startDate?.year || 2025;
      const dedupeKey = `${normalizeTitle(title)}:${year || 'x'}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);
      results.push({
        id: `anilist-${media.id}`,
        title,
        altTitle: media.title.english && media.title.romaji !== media.title.english ? media.title.romaji : undefined,
        category: 'anime',
        subCategory: media.format === 'MOVIE' ? 'Anime Film' : 'Anime Series',
        source: 'AniList',
        platform: 'Crunchyroll',
        country: 'Japan',
        language: 'Japanese',
        year,
        runtimeMinutes: media.duration || 24,
        totalEpisodes: media.episodes || undefined,
        rating: typeof media.averageScore === 'number' ? Math.round(media.averageScore) / 10 : undefined,
        status: 'watch_later',
        posterUrl: media.coverImage?.large || undefined,
        fallbackTone: pickTone(title),
        tags: ['Anime', ...(media.genres || []).slice(0, 3)],
        notes: stripHtml(media.description).slice(0, 320),
        externalUrl: media.siteUrl || undefined,
        externalId: String(media.id),
        addedAt: new Date().toISOString(),
      });
    }

    // Rank exact title matches first, keeping both Indian and International exact matches at the top!
    const normQuery = normalizeTitle(rawQ);
    results.sort((a, b) => {
      const aExact = normalizeTitle(a.title) === normQuery ? 1 : 0;
      const bExact = normalizeTitle(b.title) === normQuery ? 1 : 0;
      if (aExact !== bExact) return bExact - aExact;

      const aIndMatch =
        countryFilter === 'India' && a.country === 'India' ? 1 :
        langFilter && langFilter !== 'All Languages' && a.language.toLowerCase() === langFilter.toLowerCase() ? 1 : 0;
      const bIndMatch =
        countryFilter === 'India' && b.country === 'India' ? 1 :
        langFilter && langFilter !== 'All Languages' && b.language.toLowerCase() === langFilter.toLowerCase() ? 1 : 0;
      if (aIndMatch !== bIndMatch) return bIndMatch - aIndMatch;

      const aHasPoster = a.posterUrl ? 1 : 0;
      const bHasPoster = b.posterUrl ? 1 : 0;
      if (aHasPoster !== bHasPoster) return bHasPoster - aHasPoster;

      return b.year - a.year;
    });

    const payload = {
      query: rawQ,
      results,
      sources: {
        imdb: results.filter((r) => r.source === 'IMDb').length,
        wikipedia: results.filter((r) => r.source === 'Wikipedia').length,
        tvmaze: results.filter((r) => r.source === 'TVmaze').length,
        anilist: results.filter((r) => r.source === 'AniList').length,
      },
      total: results.length,
    };

    setCached(cacheKey, payload);
    res.json(payload);
  });

  app.get('/api/discover', async (req: Request, res: Response) => {
    const industry = typeof req.query.industry === 'string' ? req.query.industry.trim() : '';
    const config = INDUSTRY_DISCOVER_QUERIES[industry];
    if (!config) {
      res.json({ industry, results: [], total: 0 });
      return;
    }

    const cacheKey = `discover:${industry}`;
    const cached = getCached<unknown>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    if (industry === 'Anime') {
      try {
        const list = await fetchAniList('2025');
        const results: AggregatedItem[] = list.map((media) => {
          const title = media.title.english || media.title.romaji || 'Untitled';
          return {
            id: `anilist-${media.id}`,
            title,
            category: 'anime',
            subCategory: 'Anime',
            source: 'AniList',
            platform: 'Crunchyroll',
            country: 'Japan',
            language: 'Japanese',
            year: media.startDate?.year || 2025,
            runtimeMinutes: media.duration || 24,
            totalEpisodes: media.episodes || undefined,
            rating: typeof media.averageScore === 'number' ? Math.round(media.averageScore) / 10 : undefined,
            status: 'watch_later',
            posterUrl: media.coverImage?.large || undefined,
            fallbackTone: pickTone(title),
            tags: ['Anime', ...(media.genres || []).slice(0, 3)],
            notes: stripHtml(media.description).slice(0, 320),
            externalUrl: media.siteUrl || undefined,
            externalId: String(media.id),
            addedAt: new Date().toISOString(),
          };
        });
        const payload = { industry, results, total: results.length };
        setCached(cacheKey, payload);
        res.json(payload);
      } catch {
        res.json({ industry, results: [], total: 0 });
      }
      return;
    }

    try {
      const hits = await fetchWikiSearch(config.query, 30);
      const filtered = hits.filter((h) => isMediaWikiArticle(h.title, stripHtml(h.snippet || '')));
      const details = await fetchWikiDetails(filtered.slice(0, 18).map((h) => h.pageid)).catch(
        () => new Map<number, WikiPageDetail>()
      );

      const results: AggregatedItem[] = [];
      for (const hit of filtered.slice(0, 18)) {
        const built = buildWikiItem(hit, details.get(hit.pageid));
        if (!built) continue;
        // Fill defaults from the selected industry config if text extraction didn't specify
        if (built.country === 'Global') built.country = config.country;
        if (built.language === 'Unknown') built.language = config.language;
        if (!built.subCategory || built.subCategory === 'Feature Film') built.subCategory = config.industry;
        if (config.category && built.category === 'movie' && config.category === 'series') {
          built.category = 'series';
        }
        built.tags = Array.from(new Set([...(built.tags || []), config.industry, built.language]));
        results.push(built);
      }

      // Cross-enrich top results with IMDb posters/links in parallel (cap at 8 to stay snappy)
      await Promise.allSettled(
        results.slice(0, 8).map(async (item) => {
          const suggestions = await fetchImdbSuggestions(item.title);
          const match = suggestions.find(
            (s) =>
              s.id?.startsWith('tt') &&
              normalizeTitle(s.l || '') === normalizeTitle(item.title) &&
              (!s.y || Math.abs(s.y - item.year) <= 1)
          );
          if (match) {
            if (!item.posterUrl && match.i?.imageUrl) item.posterUrl = optimizeImdbPoster(match.i.imageUrl);
            item.source = 'IMDb';
            item.id = `imdb-${match.id}`;
            item.externalId = match.id;
            item.externalUrl = `https://www.imdb.com/title/${match.id}/`;
            if (match.s) item.cast = match.s;
          }
        })
      );

      const payload = { industry, results, total: results.length };
      if (results.length > 0) setCached(cacheKey, payload);
      res.json(payload);
    } catch {
      res.json({ industry, results: [], total: 0 });
    }
  });

  // Live YouTube official trailer lookup (powers IMDb-style thumbnail + inline player)
  app.get('/api/trailer', async (req: Request, res: Response) => {
    const title = typeof req.query.title === 'string' ? req.query.title.trim().slice(0, 120) : '';
    const year = typeof req.query.year === 'string' ? req.query.year.trim().slice(0, 10) : '';
    const language = typeof req.query.language === 'string' ? req.query.language.trim().slice(0, 30) : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim().slice(0, 20) : '';

    if (!title) {
      res.status(400).json({ error: 'Missing title' });
      return;
    }

    const langHint =
      language && language !== 'Unknown' && language !== 'English' ? language : '';
    const suffix =
      category === 'podcast'
        ? 'podcast'
        : category === 'youtube'
        ? ''
        : 'official trailer';
    const searchQuery = [title, year, langHint, suffix].filter(Boolean).join(' ').trim();

    const cacheKey = `trailer:${searchQuery.toLowerCase()}`;
    const cached = getCached<unknown>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const ytSearchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(searchQuery)}`;

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      let html = '';
      try {
        const ytRes = await fetch(ytSearchUrl, {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            'Accept-Language': 'en-US,en;q=0.9',
          },
          signal: controller.signal,
        });
        if (!ytRes.ok) throw new Error(`YT HTTP ${ytRes.status}`);
        html = await ytRes.text();
      } finally {
        clearTimeout(timer);
      }

      // Extract videoRenderer blocks from YouTube ytInitialData JSON
      const candidates: Array<{
        videoId: string;
        title: string;
        channel: string;
        duration: string;
      }> = [];

      const pattern =
        /"videoRenderer":\{"videoId":"([a-zA-Z0-9_-]{11})".*?"title":\{"runs":\[\{"text":"((?:\\.|[^"\\])+)"\}\].*?"longBylineText":\{"runs":\[\{"text":"((?:\\.|[^"\\])+)"/gs;
      let match: RegExpExecArray | null;
      while ((match = pattern.exec(html)) !== null && candidates.length < 8) {
        const videoId = match[1];
        const vidTitle = match[2].replace(/\\"/g, '"').replace(/\\u0026/g, '&').replace(/\\\\/g, '\\');
        const channel = match[3].replace(/\\"/g, '"').replace(/\\u0026/g, '&').replace(/\\\\/g, '\\');
        // Best-effort duration lookup near the video block
        const slice = html.slice(match.index, Math.min(html.length, match.index + 3200));
        const durMatch = slice.match(/"lengthText":\{[^}]*"simpleText":"([^"]+)"/);
        const duration = durMatch ? durMatch[1] : '';
        candidates.push({ videoId, title: vidTitle, channel, duration });
      }

      if (candidates.length === 0) {
        res.json({ found: false, searchUrl: ytSearchUrl });
        return;
      }

      // Prefer official trailer / teaser matching the title
      const normTitle = normalizeTitle(title);
      const best =
        candidates.find((c) => {
          const lt = c.title.toLowerCase();
          return (lt.includes('trailer') || lt.includes('teaser')) && normalizeTitle(c.title).includes(normTitle.split(' ')[0] || '');
        }) ||
        candidates.find((c) => /trailer|teaser/i.test(c.title)) ||
        candidates[0];

      const payload = {
        found: true,
        videoId: best.videoId,
        title: best.title,
        channel: best.channel,
        duration: best.duration,
        thumbnailUrl: `https://i.ytimg.com/vi/${best.videoId}/hqdefault.jpg`,
        watchUrl: `https://www.youtube.com/watch?v=${best.videoId}`,
        embedUrl: `https://www.youtube-nocookie.com/embed/${best.videoId}?autoplay=1&rel=0`,
        searchUrl: ytSearchUrl,
      };
      setCached(cacheKey, payload);
      res.json(payload);
    } catch {
      res.json({ found: false, searchUrl: ytSearchUrl });
    }
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`WatchVault server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start WatchVault server:', err);
  process.exit(1);
});
