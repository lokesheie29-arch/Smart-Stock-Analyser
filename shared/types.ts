export type Timeframe = 'D' | 'W' | 'M';

export type MarketCapCategory = 'Large Cap' | 'Mid Cap' | 'Small Cap';

export interface OHLCVBar {
  time: string; // YYYY-MM-DD
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface StrategyParams {
  adxLen: number;
  adxThresh: number;
  rsiLen: number;
  fastEMALen: number;
  slowEMALen: number;
  donLen: number;
  showDon: boolean;
  showDonTag: boolean;
  bbLen: number;
  bbMult: number;
  kcLen: number;
  kcMult: number;
  useTrueRng: boolean;
  show52High: boolean;
  show52Low: boolean;
  showRS: boolean;
  rsSymbol: string;
  rsPeriod: number;
  sarStart: number;
  sarInc: number;
  sarMax: number;
  showLabels: boolean;
  hlState: boolean;
  onlyNewSig: boolean;
  volLen: number;
  volMult: number;
  showEMA: boolean;
}

export const DEFAULT_STRATEGY_PARAMS: StrategyParams = {
  adxLen: 14,
  adxThresh: 14,
  rsiLen: 14,
  fastEMALen: 20,
  slowEMALen: 50,
  donLen: 20,
  showDon: true,
  showDonTag: true,
  bbLen: 20,
  bbMult: 2.0,
  kcLen: 20,
  kcMult: 1.5,
  useTrueRng: true,
  show52High: true,
  show52Low: true,
  showRS: true,
  rsSymbol: 'NSE:NIFTY',
  rsPeriod: 52,
  sarStart: 0.02,
  sarInc: 0.02,
  sarMax: 0.2,
  showLabels: true,
  hlState: true,
  onlyNewSig: false,
  volLen: 20,
  volMult: 1.5,
  showEMA: true,
};

export type SignalTier = 0 | 1 | 2 | 3;

export interface SignalBarResult {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  buyTier: SignalTier;
  sellTier: SignalTier;
  newBuyTier: SignalTier;
  newSellTier: SignalTier;
  rsiVal: number;
  adxVal: number;
  diPlus: number;
  diMinus: number;
  ema21: number;
  emaFast: number;
  emaSlow: number;
  dcUpper: number;
  dcLower: number;
  dcMid: number;
  dcBreakUp: boolean;
  dcBreakDown: boolean;
  psarVal: number;
  psarDir: 1 | -1;
  psarFlip: boolean;
  sqzVal: number;
  sqzOn: boolean;
  sqzOff: boolean;
  sqzBullStrong: boolean;
  sqzBearStrong: boolean;
  avgVol: number;
  volRatio: number;
  rsScore: number;
  isOutperforming: boolean;
  bullState: boolean;
  bearState: boolean;
}

export interface TrendReversalInfo {
  fromSellTier: SignalTier;
  toBuyTier: SignalTier;
  fromDate: string;
  toDate: string;
  barsAgo: number;
  transitionLabel: string; // e.g., "S2 → B1"
}

export interface TimeframeSnapshot {
  timeframe: Timeframe;
  latest: SignalBarResult;
  prevClose: number;
  chgPct: number;
  tierLabel: string; // e.g., "B3 (MAX)", "S1 (EARLY)", "NEUTRAL"
  shortSignal: string; // "B3", "B2", "B1", "S1", "S2", "S3", "-"
  reversal: TrendReversalInfo | null;
  bars: SignalBarResult[];
}

export interface StockMetadata {
  symbol: string;
  yahooSymbol: string;
  name: string;
  sector: string;
  subSector: string;
  mc: MarketCapCategory;
  isIndex?: boolean;
  pe?: number;
}

export interface AnalyzedStock extends StockMetadata {
  cmp: number;
  chg1D: number;
  chg1W: number;
  chg1M: number;
  chg3M: number;
  chg6M: number;
  chg1Y: number;
  high52W: number;
  low52W: number;
  distFrom52H: number; // negative % from 52W High
  percentile: number; // 0-100 technical strength rank
  mtf: {
    D: TimeframeSnapshot;
    W: TimeframeSnapshot;
    M: TimeframeSnapshot;
  };
  mtfAlignment: 'ALL_BULL' | 'ALL_BEAR' | 'BULL_BIAS' | 'BEAR_BIAS' | 'MIXED';
  bullScore: number; // composite score for sorting/ranking
  dataSource: 'live' | 'seeded';
  lastUpdated: string;
}

export interface StockAlertItem {
  id: string;
  alertName: string;
  symbol: string;
  sector: string;
  subSector: string;
  mc: MarketCapCategory;
  cmpAtCreate: number;
  currentCmp: number;
  expiryDate: string; // YYYY-MM-DD
  stopLossPct: number;
  profitTargetPct: number;
  exitPrice: number;
  slPrice: number;
  ptPrice: number;
  strategy: string;
  timeframe: Timeframe;
  status: 'Active' | 'Triggered' | 'Expired';
  triggeredReason?: string;
  createdAt: string;
}
