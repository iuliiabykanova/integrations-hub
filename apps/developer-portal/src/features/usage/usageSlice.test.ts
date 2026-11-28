import { describe, expect, it } from 'vitest';
import { makeStore } from '../../store';
import { selectDailyChart, selectQuota, type UsageState } from './usageSlice';

function usage(overrides: Partial<UsageState>): UsageState {
  return { monthlyLimit: 1000, monthToDate: 0, daily: [], ...overrides };
}

const quotaFor = (state: Partial<UsageState>) =>
  selectQuota(makeStore({ usage: usage(state) }).getState());

describe('selectQuota', () => {
  it.each([
    { used: 0, percent: 0, level: 'ok' },
    { used: 799, percent: 80, level: 'ok' },
    { used: 800, percent: 80, level: 'warning' },
    { used: 999, percent: 100, level: 'warning' },
    { used: 1000, percent: 100, level: 'exceeded' },
  ] as const)('$used of 1000 is $percent% and $level', ({ used, percent, level }) => {
    expect(quotaFor({ monthToDate: used })).toMatchObject({ percent, level });
  });

  it('caps an exceeded quota at a full bar and nothing remaining', () => {
    expect(quotaFor({ monthToDate: 1500 })).toEqual({
      used: 1500,
      limit: 1000,
      remaining: 0,
      percent: 100,
      level: 'exceeded',
    });
  });

  it('treats a zero limit as exceeded', () => {
    expect(quotaFor({ monthlyLimit: 0 }).level).toBe('exceeded');
  });

  it('is memoized: the same state gives the same object', () => {
    const state = makeStore().getState();

    expect(selectQuota(state)).toBe(selectQuota(state));
  });
});

describe('selectDailyChart', () => {
  it('scales every day against the busiest one', () => {
    const daily = [
      { date: '2026-11-26', requests: 50 },
      { date: '2026-11-27', requests: 200 },
    ];

    const chart = selectDailyChart(makeStore({ usage: usage({ daily }) }).getState());

    expect(chart.map((d) => d.share)).toEqual([0.25, 1]);
  });

  it('draws empty bars for a week without requests', () => {
    const daily = [{ date: '2026-11-27', requests: 0 }];

    const chart = selectDailyChart(makeStore({ usage: usage({ daily }) }).getState());

    expect(chart[0]?.share).toBe(0);
  });
});
