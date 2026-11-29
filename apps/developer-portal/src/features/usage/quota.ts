import type { Usage } from '@integrations-hub/contracts';

// Derived views of GET /api/usage. Pure functions: components memoize them over the cached
// response, tests call them directly.

export type QuotaLevel = 'ok' | 'warning' | 'exceeded';

/** From this share of the limit on, the quota is shown as a warning. */
export const QUOTA_WARNING_SHARE = 0.8;

export function quotaOf({ monthlyLimit, monthToDate }: Usage) {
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
}

/** Daily requests with each day's height relative to the busiest day (0–1), for the chart. */
export function dailyChartOf({ daily }: Usage) {
  const peak = Math.max(...daily.map((d) => d.requests), 0);
  return daily.map((d) => ({ ...d, share: peak > 0 ? d.requests / peak : 0 }));
}
