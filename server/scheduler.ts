import fs from 'node:fs/promises';
import path from 'node:path';
import { getIstClockParts } from './nseFetcher';

const STATE_PATH = process.env.VERCEL
  ? path.join('/tmp', 'smart-stock-cache', 'nse-scheduler-state.json')
  : path.resolve(process.cwd(), 'server', 'cache', 'nse-scheduler-state.json');

export interface SchedulerState {
  enabled: boolean;
  scheduleLabel: string;
  nextRunAt: string | null;
  lastRunAt: string | null;
  lastSuccessAt: string | null;
  latestNseDate: string | null;
  lastStatus: 'idle' | 'running' | 'success' | 'error';
  lastSummary: string;
  totalSyncedDates: number;
}

const DEFAULT_STATE: SchedulerState = {
  enabled: true,
  scheduleLabel: 'Daily 05:00 PM IST (Mon–Fri)',
  nextRunAt: null,
  lastRunAt: null,
  lastSuccessAt: null,
  latestNseDate: null,
  lastStatus: 'idle',
  lastSummary: 'Waiting for first NSE sync',
  totalSyncedDates: 0,
};

export function computeNext5PmIstMs(from = new Date()): number {
  const ist = getIstClockParts(from);
  let candidate = new Date(`${ist.dateStr}T17:00:00+05:30`);

  for (let step = 0; step < 8; step++) {
    const parts = getIstClockParts(candidate);
    const isWeekend = parts.weekday === 'Sat' || parts.weekday === 'Sun';
    if (!isWeekend && candidate.getTime() > from.getTime() + 1000) {
      return candidate.getTime();
    }
    candidate = new Date(candidate.getTime() + 24 * 60 * 60 * 1000);
  }
  return candidate.getTime();
}

export class NseDailyScheduler {
  private state: SchedulerState = { ...DEFAULT_STATE };
  private timer: NodeJS.Timeout | null = null;
  private onTrigger: () => Promise<{
    latestNseDate: string | null;
    totalCachedDates: number;
    summary: string;
  }>;

  constructor(
    onTrigger: () => Promise<{
      latestNseDate: string | null;
      totalCachedDates: number;
      summary: string;
    }>
  ) {
    this.onTrigger = onTrigger;
  }

  async init(initialLatestNseDate?: string | null, initialDateCount = 0) {
    await this.loadState();

    if (initialLatestNseDate && (!this.state.latestNseDate || initialLatestNseDate > this.state.latestNseDate)) {
      this.state.latestNseDate = initialLatestNseDate;
      this.state.totalSyncedDates = Math.max(this.state.totalSyncedDates, initialDateCount);
      if (this.state.lastStatus === 'idle') {
        this.state.lastStatus = 'success';
        this.state.lastSummary = `NSE EOD loaded up to ${initialLatestNseDate} (${initialDateCount} sessions)`;
      }
    }

    if (process.env.VERCEL) {
      this.state.scheduleLabel = 'Vercel Cron 05:00 PM IST (11:30 UTC)';
      this.state.nextRunAt = this.state.enabled
        ? new Date(computeNext5PmIstMs()).toISOString()
        : null;
      return;
    }

    this.scheduleNext();

    // Catch-up sync on startup if past 5:00 PM IST on a weekday or never synced
    const ist = getIstClockParts();
    const isWeekday = ist.weekday !== 'Sat' && ist.weekday !== 'Sun';
    const past5Pm = ist.hour > 17 || (ist.hour === 17 && ist.minute >= 0);
    const needsTodayCatchUp =
      isWeekday && past5Pm && this.state.latestNseDate !== ist.dateStr;
    const neverSynced = !this.state.latestNseDate;

    if (this.state.enabled && (needsTodayCatchUp || neverSynced)) {
      void this.runNow('Auto catch-up after 5:00 PM IST');
    }
  }

  getState(): SchedulerState {
    return { ...this.state };
  }

  async setEnabled(enabled: boolean) {
    this.state.enabled = enabled;
    if (enabled) {
      this.scheduleNext();
    } else {
      if (this.timer) clearTimeout(this.timer);
      this.timer = null;
      this.state.nextRunAt = null;
    }
    await this.saveState();
    return this.getState();
  }

  private scheduleNext() {
    if (this.timer) clearTimeout(this.timer);
    if (!this.state.enabled) {
      this.state.nextRunAt = null;
      return;
    }

    const nextMs = computeNext5PmIstMs();
    this.state.nextRunAt = new Date(nextMs).toISOString();
    const delay = Math.max(5000, nextMs - Date.now());

    this.timer = setTimeout(async () => {
      await this.runNow('Scheduled 5:00 PM IST EOD sync');
      this.scheduleNext();
    }, delay);
  }

  async runNow(reason = 'Manual NSE sync'): Promise<SchedulerState> {
    if (this.state.lastStatus === 'running') {
      return this.getState();
    }
    this.state.lastStatus = 'running';
    this.state.lastRunAt = new Date().toISOString();
    this.state.lastSummary = `${reason}: fetching NSE Bhavcopy & Indices...`;
    await this.saveState();

    try {
      const res = await this.onTrigger();
      this.state.lastStatus = 'success';
      this.state.lastSuccessAt = new Date().toISOString();
      this.state.latestNseDate = res.latestNseDate ?? this.state.latestNseDate;
      this.state.totalSyncedDates = res.totalCachedDates;
      this.state.lastSummary = res.summary;
    } catch (err) {
      this.state.lastStatus = 'error';
      this.state.lastSummary = `NSE sync error: ${(err as Error).message}`;
    }

    await this.saveState();
    return this.getState();
  }

  private async loadState() {
    try {
      const raw = await fs.readFile(STATE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<SchedulerState>;
      this.state = {
        ...DEFAULT_STATE,
        ...parsed,
        lastStatus: parsed.lastStatus === 'running' ? 'idle' : parsed.lastStatus ?? 'idle',
      };
    } catch {
      this.state = { ...DEFAULT_STATE };
    }
  }

  private async saveState() {
    try {
      await fs.mkdir(path.dirname(STATE_PATH), { recursive: true });
      await fs.writeFile(STATE_PATH, JSON.stringify(this.state, null, 2), 'utf8');
    } catch {
      // ignore disk write issues
    }
  }
}
