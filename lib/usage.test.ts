import { describe, it, expect } from 'vitest';
import { processUsageData } from './usage';

describe('processUsageData', () => {
  it('deduplicates exact rows, normalizes negative costs, and ignores null latencies in averages', () => {
    const result = processUsageData([
      { date: '2026-10-12', service: 'payments-api', region: 'ap-south-1', requests: 1000, errors: 10, p95_ms: 100, cost_usd: 50 },
      { date: '2026-10-12', service: 'payments-api', region: 'ap-south-1', requests: 1000, errors: 10, p95_ms: 100, cost_usd: 50 },
      { date: '2026-10-13', service: 'payments-api', region: 'ap-south-1', requests: 1000, errors: 10, p95_ms: null, cost_usd: -50 },
    ]);

    expect(result.records).toHaveLength(2);
    expect(result.kpis.totalSpendUsd).toBe(100);
    expect(result.services[0].avgP95Ms).toBe(100);
  });

  it('detects degrading services automatically from real dataset', () => {
    const result = processUsageData();
    const search = result.services.find((s) => s.service === 'search');
    expect(search?.isDegrading).toBe(true);
    expect(result.kpis.worstService).toBe('search');
  });
});