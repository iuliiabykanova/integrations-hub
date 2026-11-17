import type en from '../i18n/locales/en/catalog.json';

// Static mock data until apps/mock-api exists. Names and descriptions live in the
// locales under services.<id>, so every id must have a translation (checked by `tsc`).
export const serviceCategories = ['logistics', 'payments', 'analytics'] as const;
export type ServiceCategory = (typeof serviceCategories)[number];

export type ServiceId = keyof typeof en.services;

export interface Service {
  id: ServiceId;
  category: ServiceCategory;
}

export const services: readonly Service[] = [
  { id: 'expressDelivery', category: 'logistics' },
  { id: 'pickupPoints', category: 'logistics' },
  { id: 'cardPayments', category: 'payments' },
  { id: 'instalments', category: 'payments' },
  { id: 'salesAnalytics', category: 'analytics' },
  { id: 'reviewMonitoring', category: 'analytics' },
];
