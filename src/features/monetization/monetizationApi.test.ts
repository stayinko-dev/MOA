import { describe, expect, it } from 'vitest';
import { formatPriceKrw, isPaidMeetup, summarizeRevenue } from './monetizationApi';

describe('monetization helpers', () => {
  it('formats KRW prices', () => {
    expect(formatPriceKrw(10000, 'ko-KR')).toContain('10,000');
    expect(formatPriceKrw(0, 'en-US')).toContain('0');
  });

  it('treats only positive prices as paid', () => {
    expect(isPaidMeetup(5000)).toBe(true);
    expect(isPaidMeetup(0)).toBe(false);
    expect(isPaidMeetup(null)).toBe(false);
    expect(isPaidMeetup(undefined)).toBe(false);
  });

  it('summarizes revenue net of refunds, ignoring unpaid rows', () => {
    const summary = summarizeRevenue({
      payments: [
        { amount_krw: 10000, refunded_krw: 0, status: 'paid' },
        { amount_krw: 20000, refunded_krw: 5000, status: 'partially_refunded' },
        { amount_krw: 7000, refunded_krw: 7000, status: 'refunded' },
        { amount_krw: 99999, refunded_krw: 0, status: 'pending' },
        { amount_krw: 99999, refunded_krw: 0, status: 'failed' },
      ],
      activeSubscriptions: 3,
      pendingSponsored: 2,
    });
    expect(summary.available).toBe(true);
    expect(summary.paidTotalKrw).toBe(25000);
    expect(summary.paidCount).toBe(3);
    expect(summary.refundedTotalKrw).toBe(12000);
    expect(summary.activeSubscriptions).toBe(3);
    expect(summary.pendingSponsored).toBe(2);
  });
});
