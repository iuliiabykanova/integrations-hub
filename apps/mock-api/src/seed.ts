import type { ApiKey, Service, Usage } from '@integrations-hub/contracts';

// The data every server start (and every test) begins with. Nothing is persisted: restarting
// the server resets it. Key names are user input, so they are not translated.

export const seedServices: Service[] = [
  { id: 'expressDelivery', category: 'logistics' },
  { id: 'pickupPoints', category: 'logistics' },
  { id: 'cardPayments', category: 'payments' },
  { id: 'instalments', category: 'payments' },
  { id: 'salesAnalytics', category: 'analytics' },
  { id: 'reviewMonitoring', category: 'analytics' },
];

export const seedApiKeys: ApiKey[] = [
  {
    id: 'key-warehouse',
    name: 'Warehouse sync',
    hint: '9f3a',
    createdAt: '2026-09-14T08:30:00.000Z',
    lastUsedAt: '2026-11-27T14:04:00.000Z',
    status: 'active',
  },
  {
    id: 'key-crm',
    name: 'CRM export',
    hint: 'c71e',
    createdAt: '2026-10-02T12:10:00.000Z',
    lastUsedAt: '2026-11-26T09:45:00.000Z',
    status: 'active',
  },
  {
    id: 'key-legacy',
    name: 'Old price feed',
    hint: '04bd',
    createdAt: '2026-03-20T16:00:00.000Z',
    lastUsedAt: '2026-08-31T15:20:00.000Z',
    status: 'revoked',
  },
];

export const seedUsage: Usage = {
  monthlyLimit: 100_000,
  monthToDate: 83_420,
  daily: [
    { date: '2026-11-21', requests: 2840 },
    { date: '2026-11-22', requests: 1975 },
    { date: '2026-11-23', requests: 1630 },
    { date: '2026-11-24', requests: 3410 },
    { date: '2026-11-25', requests: 3920 },
    { date: '2026-11-26', requests: 3575 },
    { date: '2026-11-27', requests: 4210 },
  ],
};
