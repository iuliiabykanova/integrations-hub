import { createSelector, createSlice } from '@reduxjs/toolkit';
import { seedUsage } from '../../data/seed';
import type { RootState } from '../../store';

export interface DailyUsage {
  /** ISO 8601 date, e.g. 2026-11-27. */
  date: string;
  requests: number;
}

export interface UsageState {
  /** Requests allowed per calendar month on the store's plan. */
  monthlyLimit: number;
  /** Requests made since the start of the month. */
  monthToDate: number;
  /** The last 7 days, oldest first. */
  daily: DailyUsage[];
}

export type QuotaLevel = 'ok' | 'warning' | 'exceeded';

/** From this share of the limit on, the quota is shown as a warning. */
export const QUOTA_WARNING_SHARE = 0.8;

// Read-only for now: the numbers are seed data. With apps/mock-api they will come from the
// API (RTK Query), and this slice will go away.
const usageSlice = createSlice({
  name: 'usage',
  initialState: seedUsage,
  reducers: {},
});

export default usageSlice;

const selectUsage = (state: RootState) => state.usage;

export const selectQuota = createSelector([selectUsage], ({ monthlyLimit, monthToDate }) => {
  const share = monthlyLimit > 0 ? monthToDate / monthlyLimit : 1;
  const level: QuotaLevel =
    share >= 1 ? 'exceeded' : share >= QUOTA_WARNING_SHARE ? 'warning' : 'ok';
  return {
    used: monthToDate,
    limit: monthlyLimit,
    remaining: Math.max(monthlyLimit - monthToDate, 0),
    /** 0–100, capped: an exceeded quota is a full bar. */
    percent: Math.min(Math.round(share * 100), 100),
    level,
  };
});

/** Daily requests with each day's height relative to the busiest day (0–1), for the chart. */
export const selectDailyChart = createSelector([selectUsage], ({ daily }) => {
  const peak = Math.max(...daily.map((d) => d.requests), 0);
  return daily.map((d) => ({ ...d, share: peak > 0 ? d.requests / peak : 0 }));
});
