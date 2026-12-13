import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { OHLCVBar } from '../shared/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CACHE_ROOT = process.env.VERCEL
  ? path.join('/tmp', 'smart-stock-cache')
  : path.resolve(process.cwd(), 'server', 'cache');
const NSE_CACHE_DIR = path.join(CACHE_ROOT, 'nse-daily');
const BOOTSTRAP_CANDIDATES = [
  path.resolve(process.cwd(), 'server', 'data', 'nse-bootstrap.json.gz'),
  path.resolve(__dirname, '..', 'server', 'data', 'nse-bootstrap.json.gz'),
  path.resolve(__dirname, 'data', 'nse-bootstrap.json.gz'),
];

const NSE_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: '*/*',
  'Accept-Language': 'en-US,en;q=0.9',
  Referer: 'https://www.nseindia.com/',
};

export interface NseEquityRow {
  symbol: string;
  series: string;
  bar: OHLCVBar;
}

export interface NseIndexRow {
  indexName: string;
  bar: OHLCVBar;
  pe?: number;
}

export interface NseDayBundle {
  date: string; // YYYY-MM-DD
  equities: Record<string, NseEquityRow>;
  indices: Record<string, NseIndexRow>;
}

const INDEX_NAME_TO_SYMBOL: Record<string, string> = {
  'nifty 50': 'NIFTY50',
  'nifty next 50': 'NEXT50',
  'nifty 500': 'NIFTY500',
  'nifty midcap 100': 'MIDCAP100',
  'nifty smallcap 100': 'SMALLCAP100',
  'nifty microcap 250': 'MICROCAP250',
};

function extractSingleZipCsv(buf: Buffer): string {
  const eocdSig = Buffer.from([0x50, 0x4b, 0x05, 0x06]);
  const eocdOff = buf.lastIndexOf(eocdSig);
  if (eocdOff === -1) {
    throw new Error('Invalid ZIP buffer: EOCD not found');
  }
  const cdOff = buf.readUInt32LE(eocdOff + 16);
  const compMethod = buf.readUInt16LE(cdOff + 10);
  const compSize = buf.readUInt32LE(cdOff + 20);
  const localHdrOff = buf.readUInt32LE(cdOff + 42);

  const fnLen = buf.readUInt16LE(localHdrOff + 26);
  const exLen = buf.readUInt16LE(localHdrOff + 28);
  const dataOffset = localHdrOff + 30 + fnLen + exLen;
  const slice = buf.subarray(dataOffset, dataOffset + compSize);

  const raw = compMethod === 8 ? zlib.inflateRawSync(slice) : slice;
  return raw.toString('utf8');
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function parseNseBhavcopyCsv(csvText: string, fallbackDate: string): Record<string, NseEquityRow> {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return {};

  const headers = splitCsvLine(lines[0]);
  const colIdx = (name: string) => headers.indexOf(name);

  const iSym = colIdx('TckrSymb');
  const iSrs = colIdx('SctySrs');
  const iDt = colIdx('TradDt');
  const iOpen = colIdx('OpnPric');
  const iHigh = colIdx('HghPric');
  const iLow = colIdx('LwPric');
  const iClose = colIdx('ClsPric');
  const iVol = colIdx('TtlTradgVol');

  if (iSym === -1 || iOpen === -1 || iClose === -1) return {};

  const map: Record<string, NseEquityRow> = {};
  const seriesPriority: Record<string, number> = { EQ: 5, BE: 4, SM: 3, ST: 2, BZ: 1 };

  for (let r = 1; r < lines.length; r++) {
    const cols = splitCsvLine(lines[r]);
    const symbol = (cols[iSym] || '').toUpperCase();
    const series = (cols[iSrs] || '').toUpperCase();
    if (!symbol || !(series in seriesPriority)) continue;

    const existing = map[symbol];
    if (existing && (seriesPriority[existing.series] ?? 0) >= (seriesPriority[series] ?? 0)) {
      continue;
    }

    const open = parseFloat(cols[iOpen]);
    const high = parseFloat(cols[iHigh]);
    const low = parseFloat(cols[iLow]);
    const close = parseFloat(cols[iClose]);
    const volume = Math.round(parseFloat(cols[iVol]) || 0);
    const time = (cols[iDt] || fallbackDate).slice(0, 10);

    if (!Number.isFinite(open) || !Number.isFinite(close) || close <= 0) continue;

    map[symbol] = {
      symbol,
      series,
      bar: {
        time,
        open: Number(open.toFixed(2)),
        high: Number((Number.isFinite(high) ? high : Math.max(open, close)).toFixed(2)),
        low: Number((Number.isFinite(low) ? low : Math.min(open, close)).toFixed(2)),
        close: Number(close.toFixed(2)),
        volume: Math.max(0, volume),
      },
    };
  }

  return map;
}

function parseNseIndexCsv(csvText: string, dateStr: string): Record<string, NseIndexRow> {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return {};

  const map: Record<string, NseIndexRow> = {};
  for (let r = 1; r < lines.length; r++) {
    const cols = splitCsvLine(lines[r]);
    const indexName = cols[0];
    const mappedSymbol = INDEX_NAME_TO_SYMBOL[indexName.trim().toLowerCase()];
    if (!mappedSymbol) continue;

    const open = parseFloat(cols[2]);
    const high = parseFloat(cols[3]);
    const low = parseFloat(cols[4]);
    const close = parseFloat(cols[5]);
    const volume = Math.round(parseFloat(cols[8]) || 0);
    const pe = parseFloat(cols[10]);

    if (!Number.isFinite(close) || close <= 0) continue;

    map[mappedSymbol] = {
      indexName,
      pe: Number.isFinite(pe) ? Number(pe.toFixed(1)) : undefined,
      bar: {
        time: dateStr,
        open: Number((Number.isFinite(open) ? open : close).toFixed(2)),
        high: Number((Number.isFinite(high) ? high : close).toFixed(2)),
        low: Number((Number.isFinite(low) ? low : close).toFixed(2)),
        close: Number(close.toFixed(2)),
        volume: Math.max(0, volume),
      },
    };
  }

  return map;
}

export async function fetchNseMarketTradeDate(): Promise<{
  tradeDate: string | null;
  marketStatus: string;
}> {
  try {
    const res = await fetch('https://www.nseindia.com/api/marketStatus', {
      headers: { ...NSE_HEADERS, Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return { tradeDate: null, marketStatus: 'Unknown' };
    const json = (await res.json()) as {
      marketState?: Array<{ market?: string; marketStatus?: string; tradeDate?: string }>;
    };
    const cm = json.marketState?.find((m) => m.market === 'Capital Market') ?? json.marketState?.[0];
    const rawDate = cm?.tradeDate || '';
    const match = rawDate.match(/(\d{2})-([A-Za-z]{3})-(\d{4})/);
    if (!match) return { tradeDate: null, marketStatus: cm?.marketStatus || 'Unknown' };

    const months: Record<string, string> = {
      Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06',
      Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12',
    };
    const iso = `${match[3]}-${months[match[2]] ?? '01'}-${match[1]}`;
    return { tradeDate: iso, marketStatus: cm?.marketStatus || 'Closed' };
  } catch {
    return { tradeDate: null, marketStatus: 'Offline' };
  }
}

async function readDayBundleCache(dateStr: string): Promise<NseDayBundle | null> {
  try {
    const raw = await fs.readFile(path.join(NSE_CACHE_DIR, `${dateStr}.json`), 'utf8');
    const parsed = JSON.parse(raw) as NseDayBundle;
    if (
      parsed &&
      Object.keys(parsed.equities).length > 100 &&
      Object.keys(parsed.indices || {}).length >= 6
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

async function writeDayBundleCache(bundle: NseDayBundle): Promise<void> {
  await fs.mkdir(NSE_CACHE_DIR, { recursive: true });
  await fs.writeFile(path.join(NSE_CACHE_DIR, `${bundle.date}.json`), JSON.stringify(bundle), 'utf8');
}

export async function fetchNseDayBundle(dateStr: string): Promise<NseDayBundle | null> {
  const cached = await readDayBundleCache(dateStr);
  if (cached) return cached;

  const [yyyy, mm, dd] = dateStr.split('-');
  const yyyymmdd = `${yyyy}${mm}${dd}`;
  const ddmmyyyy = `${dd}${mm}${yyyy}`;

  const bhavUrl = `https://nsearchives.nseindia.com/content/cm/BhavCopy_NSE_CM_0_0_0_${yyyymmdd}_F_0000.csv.zip`;
  const idxUrl = `https://nsearchives.nseindia.com/content/indices/ind_close_all_${ddmmyyyy}.csv`;

  try {
    const [bhavRes, idxRes] = await Promise.all([
      fetch(bhavUrl, { headers: NSE_HEADERS, signal: AbortSignal.timeout(12000) }),
      fetch(idxUrl, { headers: NSE_HEADERS, signal: AbortSignal.timeout(10000) }).catch(() => null),
    ]);

    if (!bhavRes.ok) return null;
    const zipBuf = Buffer.from(await bhavRes.arrayBuffer());
    const csvText = extractSingleZipCsv(zipBuf);
    const equities = parseNseBhavcopyCsv(csvText, dateStr);
    if (Object.keys(equities).length < 100) return null;

    let indices: Record<string, NseIndexRow> = {};
    if (idxRes && idxRes.ok) {
      const idxText = await idxRes.text();
      indices = parseNseIndexCsv(idxText, dateStr);
    }

    const bundle: NseDayBundle = { date: dateStr, equities, indices };
    await writeDayBundleCache(bundle);
    return bundle;
  } catch {
    return null;
  }
}

interface BootstrapPayload {
  dates: string[];
  equities: Record<string, Array<[number, number, number, number, number] | null>>;
  indices: Record<
    string,
    { pe?: number; rows: Array<[number, number, number, number, number] | null> }
  >;
}

async function loadBootstrapNseBundles(): Promise<NseDayBundle[]> {
  try {
    let gz: Buffer | null = null;
    for (const candidate of BOOTSTRAP_CANDIDATES) {
      try {
        gz = await fs.readFile(candidate);
        break;
      } catch {
        // try next path
      }
    }
    if (!gz) return [];
    const json = JSON.parse(zlib.gunzipSync(gz).toString('utf8')) as BootstrapPayload;
    const bundles: NseDayBundle[] = json.dates.map((date) => ({
      date,
      equities: {},
      indices: {},
    }));

    for (const [sym, rows] of Object.entries(json.equities)) {
      for (let i = 0; i < rows.length; i++) {
        const tuple = rows[i];
        if (!tuple || !bundles[i]) continue;
        bundles[i].equities[sym] = {
          symbol: sym,
          series: 'EQ',
          bar: {
            time: bundles[i].date,
            open: tuple[0],
            high: tuple[1],
            low: tuple[2],
            close: tuple[3],
            volume: tuple[4],
          },
        };
      }
    }

    for (const [sym, info] of Object.entries(json.indices)) {
      for (let i = 0; i < info.rows.length; i++) {
        const tuple = info.rows[i];
        if (!tuple || !bundles[i]) continue;
        bundles[i].indices[sym] = {
          indexName: sym,
          pe: i === info.rows.length - 1 ? info.pe : undefined,
          bar: {
            time: bundles[i].date,
            open: tuple[0],
            high: tuple[1],
            low: tuple[2],
            close: tuple[3],
            volume: tuple[4],
          },
        };
      }
    }

    return bundles;
  } catch {
    return [];
  }
}

export async function loadAllCachedNseBundles(): Promise<NseDayBundle[]> {
  const byDate = new Map<string, NseDayBundle>();
  const bootstrap = await loadBootstrapNseBundles();
  for (const b of bootstrap) byDate.set(b.date, b);

  try {
    const files = await fs.readdir(NSE_CACHE_DIR);
    const jsonFiles = files.filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
    for (const file of jsonFiles) {
      try {
        const raw = await fs.readFile(path.join(NSE_CACHE_DIR, file), 'utf8');
        const parsed = JSON.parse(raw) as NseDayBundle;
        byDate.set(parsed.date, parsed);
      } catch {
        // skip corrupted cache file
      }
    }
  } catch {
    // ignore missing local dir (e.g. cold Vercel /tmp)
  }

  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
}

export function getIstDateString(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function getIstClockParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    weekday: 'short',
    hour12: false,
  }).formatToParts(date);

  const get = (type: string) => parts.find((p) => p.type === type)?.value || '';
  return {
    dateStr: `${get('year')}-${get('month')}-${get('day')}`,
    hour: Number(get('hour')),
    minute: Number(get('minute')),
    second: Number(get('second')),
    weekday: get('weekday'),
  };
}

function listRecentWeekdays(anchorDateStr: string, calendarDaysBack: number): string[] {
  const anchor = new Date(`${anchorDateStr}T00:00:00Z`);
  const out: string[] = [];
  for (let i = 0; i <= calendarDaysBack; i++) {
    const d = new Date(anchor.getTime() - i * 86400000);
    const dow = d.getUTCDay();
    if (dow !== 0 && dow !== 6) {
      out.push(d.toISOString().slice(0, 10));
    }
  }
  return out;
}

export async function syncRecentNseDays(calendarDaysBack = 45): Promise<{
  fetchedDates: string[];
  totalCachedDates: number;
  latestNseDate: string | null;
  marketStatus: string;
}> {
  const { tradeDate, marketStatus } = await fetchNseMarketTradeDate();
  const anchor = tradeDate ?? getIstDateString();
  const candidates = listRecentWeekdays(anchor, calendarDaysBack);

  const fetchedDates: string[] = [];
  const BATCH = 5;
  for (let i = 0; i < candidates.length; i += BATCH) {
    const slice = candidates.slice(i, i + BATCH);
    const results = await Promise.all(slice.map((d) => fetchNseDayBundle(d)));
    for (let j = 0; j < results.length; j++) {
      if (results[j]) fetchedDates.push(slice[j]);
    }
  }

  const allBundles = await loadAllCachedNseBundles();
  const latestNseDate =
    allBundles.length > 0 ? allBundles[allBundles.length - 1].date : null;

  return {
    fetchedDates: fetchedDates.sort(),
    totalCachedDates: allBundles.length,
    latestNseDate,
    marketStatus,
  };
}
