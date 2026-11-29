import { describe, expect, it } from 'vitest';
import { toCatalogServices } from './services';

describe('toCatalogServices', () => {
  it('keeps services the catalog has texts for', () => {
    const items = [
      { id: 'expressDelivery', category: 'logistics' },
      { id: 'cardPayments', category: 'payments' },
    ];

    expect(toCatalogServices(items)).toEqual(items);
  });

  it('skips what this build cannot show', () => {
    const items = [
      // Deployed in the API before the catalog got its texts.
      { id: 'brandNewService', category: 'logistics' },
      { id: 'pickupPoints', category: 'marketing' },
      { id: 42, category: 'payments' },
      null,
      'salesAnalytics',
      { id: 'salesAnalytics', category: 'analytics' },
    ];

    expect(toCatalogServices(items)).toEqual([{ id: 'salesAnalytics', category: 'analytics' }]);
  });
});
