import { OHLCVBar, StockMetadata } from '../shared/types';

/**
 * Deterministic PRNG so every stock has consistent, reproducible OHLCV history
 * across restarts unless live Yahoo Finance data is synced.
 */
function createRng(seedStr: string) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateTradingDays(count: number): string[] {
  const days: string[] = [];
  const istToday = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  const d = new Date(`${istToday}T00:00:00Z`);
  while (days.length < count) {
    const dow = d.getUTCDay();
    if (dow !== 0 && dow !== 6) {
      days.push(d.toISOString().slice(0, 10));
    }
    d.setUTCDate(d.getUTCDate() - 1);
  }
  return days.reverse();
}

const TRADING_DAYS = generateTradingDays(820); // ~3.2 years of trading days for 52W & Monthly EMA50

type RegimeProfile =
  | 'B3_BREAKOUT'
  | 'B2_STRONG'
  | 'B1_EARLY'
  | 'SQUEEZE_COIL'
  | 'VOL_SHOCKER'
  | 'S2_BEAR'
  | 'S3_BREAKDOWN'
  | 'STEADY_BULL';

const PROFILE_OVERRIDES: Record<string, { price: number; profile: RegimeProfile }> = {
  NIFTY50: { price: 25935, profile: 'STEADY_BULL' },
  NEXT50: { price: 73773, profile: 'STEADY_BULL' },
  NIFTY500: { price: 24287, profile: 'STEADY_BULL' },
  MIDCAP100: { price: 62913, profile: 'B2_STRONG' },
  SMALLCAP100: { price: 19950, profile: 'B2_STRONG' },
  MICROCAP250: { price: 25258, profile: 'B1_EARLY' },
  AURIONPRO: { price: 680.15, profile: 'VOL_SHOCKER' },
  CENTUM: { price: 4698.3, profile: 'B3_BREAKOUT' },
  DATAPATTNS: { price: 4812.0, profile: 'B3_BREAKOUT' },
  ROSSTECH: { price: 1709.8, profile: 'B3_BREAKOUT' },
  ROLEXRINGS: { price: 201.51, profile: 'B2_STRONG' },
  FORCEMOT: { price: 24190.0, profile: 'B3_BREAKOUT' },
  ATHERENERG: { price: 2032.9, profile: 'B2_STRONG' },
  SHARDAMOTR: { price: 1166.4, profile: 'B2_STRONG' },
  AARTIDRUGS: { price: 541.8, profile: 'B1_EARLY' },
  CHEMPLASTS: { price: 316.55, profile: 'B3_BREAKOUT' },
  VIKRAMSOLR: { price: 165.96, profile: 'VOL_SHOCKER' },
  SOLARWORLD: { price: 122.0, profile: 'VOL_SHOCKER' },
  ACI: { price: 536.25, profile: 'VOL_SHOCKER' },
  HSCL: { price: 614.1, profile: 'B3_BREAKOUT' },
  BHARATFORG: { price: 1967.2, profile: 'B2_STRONG' },
  CUPID: { price: 453.75, profile: 'B3_BREAKOUT' },
  RATNAVEER: { price: 475.1, profile: 'B2_STRONG' },
  RAYMOND: { price: 1383.4, profile: 'B3_BREAKOUT' },
  C2C: { price: 194.6, profile: 'B3_BREAKOUT' },
  CARRARO: { price: 678.4, profile: 'B3_BREAKOUT' },
  GREAVESCOT: { price: 345.25, profile: 'B3_BREAKOUT' },
  RELIANCE: { price: 1324.5, profile: 'B1_EARLY' },
  TCS: { price: 4185.0, profile: 'B2_STRONG' },
  INFY: { price: 1945.0, profile: 'B2_STRONG' },
  HDFCBANK: { price: 1842.0, profile: 'B1_EARLY' },
  ICICIBANK: { price: 1335.0, profile: 'STEADY_BULL' },
  SBIN: { price: 862.0, profile: 'B2_STRONG' },
  BEL: { price: 318.5, profile: 'B3_BREAKOUT' },
  HAL: { price: 4520.0, profile: 'B2_STRONG' },
  MAZDOCK: { price: 2490.0, profile: 'SQUEEZE_COIL' },
  TATAMOTORS: { price: 798.0, profile: 'S2_BEAR' },
  MARUTI: { price: 11420.0, profile: 'SQUEEZE_COIL' },
  SUNPHARMA: { price: 1865.0, profile: 'B2_STRONG' },
  CIPLA: { price: 1510.0, profile: 'SQUEEZE_COIL' },
  DRREDDY: { price: 1275.0, profile: 'B1_EARLY' },
  DLF: { price: 855.0, profile: 'B1_EARLY' },
  TATASTEEL: { price: 148.5, profile: 'S3_BREAKDOWN' },
  BAJFINANCE: { price: 7180.0, profile: 'SQUEEZE_COIL' },
  TRENT: { price: 6940.0, profile: 'B2_STRONG' },
  TITAN: { price: 3410.0, profile: 'B1_EARLY' },
  DIXON: { price: 16420.0, profile: 'B3_BREAKOUT' },
  POLYCAB: { price: 7210.0, profile: 'B2_STRONG' },
  PERSISTENT: { price: 6150.0, profile: 'B3_BREAKOUT' },
  COFORGE: { price: 8820.0, profile: 'B2_STRONG' },
  KPITTECH: { price: 1410.0, profile: 'S2_BEAR' },
  LT: { price: 3890.0, profile: 'B1_EARLY' },
  NTPC: { price: 368.0, profile: 'S2_BEAR' },
  POWERGRID: { price: 326.0, profile: 'S3_BREAKDOWN' },
  HINDOILEXP: { price: 222.05, profile: 'B2_STRONG' },
  THOMASCOOK: { price: 138.28, profile: 'B2_STRONG' },
  STYLEBAAZA: { price: 583.2, profile: 'B3_BREAKOUT' },
  DEEPAKFERT: { price: 1509.6, profile: 'B2_STRONG' },
  RACLGEAR: { price: 1972.9, profile: 'B2_STRONG' },
  SAKSOFT: { price: 149.3, profile: 'B2_STRONG' },
  RATEGAIN: { price: 680.0, profile: 'VOL_SHOCKER' },
  APCOTEXIND: { price: 568.8, profile: 'VOL_SHOCKER' },
  ADVAIT: { price: 1930.5, profile: 'VOL_SHOCKER' },
  STALLION: { price: 190.88, profile: 'VOL_SHOCKER' },
  BBOX: { price: 1073.8, profile: 'B2_STRONG' },
  TFCILTD: { price: 175.82, profile: 'B3_BREAKOUT' },
  INDIGO: { price: 4480.0, profile: 'B2_STRONG' },
};

const PROFILES: RegimeProfile[] = [
  'B3_BREAKOUT',
  'B2_STRONG',
  'B1_EARLY',
  'SQUEEZE_COIL',
  'VOL_SHOCKER',
  'S2_BEAR',
  'S3_BREAKDOWN',
  'STEADY_BULL',
];

export function generateSeededBars(meta: StockMetadata): OHLCVBar[] {
  const rng = createRng(meta.symbol);
  const override = PROFILE_OVERRIDES[meta.symbol];
  const targetEndPrice = override?.price ?? Math.round((250 + rng() * 2400) * 100) / 100;
  const profile =
    override?.profile ?? PROFILES[Math.floor(rng() * PROFILES.length)];

  const n = TRADING_DAYS.length;
  const rawCloses = new Array<number>(n);
  rawCloses[0] = 100;
  const cyclePeriod = 28 + Math.floor(rng() * 45);
  const cyclePhase = rng() * Math.PI * 2;

  for (let i = 1; i < n; i++) {
    const progress = i / n;
    const noise = (rng() - 0.5) * 0.022;
    const cycleWave = i < n - 30 ? Math.sin(i / cyclePeriod + cyclePhase) * 0.0032 : 0;
    let drift = 0.0001 + cycleWave;

    if (profile === 'STEADY_BULL') {
      drift = i > n - 60 ? 0.0018 : 0.0005;
    } else if (profile === 'B3_BREAKOUT') {
      if (i > n - 8) drift = 0.019;
      else if (i > n - 35) drift = 0.003;
      else if (progress > 0.6) drift = 0.0012;
    } else if (profile === 'B2_STRONG') {
      if (i > n - 18) drift = 0.008;
      else if (progress > 0.5) drift = 0.0009;
    } else if (profile === 'B1_EARLY') {
      if (i > n - 10) drift = 0.006;
      else if (i > n - 45) drift = -0.003;
      else drift = 0.0006;
    } else if (profile === 'VOL_SHOCKER') {
      if (i >= n - 2) drift = 0.055;
      else if (i > n - 25) drift = 0.003;
      else drift = 0.0005;
    } else if (profile === 'SQUEEZE_COIL') {
      if (i > n - 25) {
        drift = 0.0;
        rawCloses[i] = rawCloses[i - 1] * (1 + (rng() - 0.5) * 0.0045);
        continue;
      }
      drift = 0.0006;
    } else if (profile === 'S2_BEAR') {
      if (i > n - 25) drift = -0.009;
      else if (i > n - 90) drift = -0.003;
      else drift = 0.0005;
    } else if (profile === 'S3_BREAKDOWN') {
      if (i > n - 10) drift = -0.017;
      else if (i > n - 60) drift = -0.004;
      else drift = 0.0003;
    }

    const step = drift + (profile === 'SQUEEZE_COIL' ? noise * 0.6 : noise);
    rawCloses[i] = Math.max(5, rawCloses[i - 1] * (1 + step));
  }

  // Scale series so the last close matches targetEndPrice
  const scale = targetEndPrice / rawCloses[n - 1];
  const baseVol = meta.isIndex ? 0 : Math.round(450000 + rng() * 3800000);

  const bars: OHLCVBar[] = [];
  for (let i = 0; i < n; i++) {
    const close = Number((rawCloses[i] * scale).toFixed(2));
    const prevClose = i > 0 ? Number((rawCloses[i - 1] * scale).toFixed(2)) : close;
    const isCoil = profile === 'SQUEEZE_COIL' && i > n - 25;
    const rangePct = isCoil ? 0.005 : 0.012 + rng() * 0.018;
    const openGap = (rng() - 0.5) * 0.008;
    const open = Number((prevClose * (1 + openGap)).toFixed(2));
    const bodyHi = Math.max(open, close);
    const bodyLo = Math.min(open, close);
    const high = Number((bodyHi * (1 + rng() * rangePct * 0.6)).toFixed(2));
    const low = Number(Math.max(0.05, bodyLo * (1 - rng() * rangePct * 0.6)).toFixed(2));

    let volMult = 0.65 + rng() * 0.9;
    if ((profile === 'VOL_SHOCKER' || profile === 'B3_BREAKOUT') && i >= n - 3) {
      volMult = 2.8 + rng() * 2.2;
    } else if (profile === 'B2_STRONG' && i >= n - 5) {
      volMult = 1.45 + rng() * 0.9;
    } else if (profile === 'S3_BREAKDOWN' && i >= n - 4) {
      volMult = 1.8 + rng() * 1.1;
    }

    bars.push({
      time: TRADING_DAYS[i],
      open,
      high,
      low,
      close,
      volume: meta.isIndex ? 0 : Math.round(baseVol * volMult),
    });
  }

  return bars;
}
