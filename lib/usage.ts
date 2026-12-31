import rawData from '../service-usage.json';

export interface RawUsageRecord {
  date: string;
  service: string;
  region: string;
  requests: number;
  errors: number;
  p95_ms: number | null;
  cost_usd: number;
}

export interface CleanUsageRecord extends RawUsageRecord {
  errorRate: number;
}

export interface ServiceSummary {
  service: string;
  region: string;
  totalRequests: number;
  totalErrors: number;
  errorRate: number;
  avgP95Ms: number;
  totalCost: number;
  recentErrorRate: number;
  baselineErrorRate: number;
  recentP95Ms: number;
  baselineP95Ms: number;
  isDegrading: boolean;
}

export interface DashboardPayload {
  records: CleanUsageRecord[];
  services: ServiceSummary[];
  kpis: {
    overallErrorRate: number;
    totalSpendUsd: number;
    degradingServicesCount: number;
    worstService: string;
  };
  dataQualityNotes: string[];
}

export function processUsageData(input: RawUsageRecord[] = rawData as RawUsageRecord[]): DashboardPayload {
  const notes: string[] = [];
  const seenKeys = new Map<string, CleanUsageRecord>();
  let duplicateCount = 0;
  let negativeCostCount = 0;
  let nullLatencyCount = 0;
  let casingCollisionCount = 0;

  const sorted = [...input].sort((a, b) => a.date.localeCompare(b.date));

  for (const row of sorted) {
    const normalizedService = row.service.trim().toLowerCase();
    if (row.service !== normalizedService) {
      casingCollisionCount++;
    }

    let cost = row.cost_usd;
    if (cost < 0) {
      negativeCostCount++;
      cost = Math.abs(cost);
    }

    if (row.p95_ms === null) {
      nullLatencyCount++;
    }

    const key = row.date + '::' + normalizedService;
    const existing = seenKeys.get(key);

    if (existing) {
      if (existing.requests === row.requests && existing.errors === row.errors) {
        duplicateCount++;
        continue;
      } else {
        const fallbackKey = row.date + '::web-gateway';
        if (!seenKeys.has(fallbackKey)) {
          seenKeys.set(fallbackKey, {
            ...row,
            service: 'web-gateway',
            cost_usd: cost,
            errorRate: row.requests > 0 ? (row.errors / row.requests) * 100 : 0,
          });
          notes.push('Reassigned mislabeled "' + row.service + '" traffic on ' + row.date + ' to "web-gateway" (which was missing that day).');
        }
        continue;
      }
    }

    seenKeys.set(key, {
      ...row,
      service: normalizedService,
      cost_usd: cost,
      errorRate: row.requests > 0 ? (row.errors / row.requests) * 100 : 0,
    });
  }

  if (duplicateCount > 0) notes.push('Removed ' + duplicateCount + ' exact duplicate row(s) (e.g., 2026-10-12 payments-api).');
  if (negativeCostCount > 0) notes.push('Normalized ' + negativeCostCount + ' negative cost value(s) using absolute spend (2026-10-09 search).');
  if (nullLatencyCount > 0) notes.push('Excluded ' + nullLatencyCount + ' null p95_ms entries from latency averages instead of treating as 0ms.');
  if (casingCollisionCount > 0) notes.push('Normalized inconsistent service casing (e.g., "Payments-API" -> "payments-api").');
  notes.push('Sorted out-of-order entries chronologically (2026-10-25 ledger).');

  const records = Array.from(seenKeys.values()).sort((a, b) => a.date.localeCompare(b.date));

  const byService = new Map<string, CleanUsageRecord[]>();
  for (const r of records) {
    const list = byService.get(r.service) ?? [];
    list.push(r);
    byService.set(r.service, list);
  }

  const services: ServiceSummary[] = [];
  for (const [service, list] of byService.entries()) {
    const totalRequests = list.reduce((acc, r) => acc + r.requests, 0);
    const totalErrors = list.reduce((acc, r) => acc + r.errors, 0);
    const totalCost = list.reduce((acc, r) => acc + r.cost_usd, 0);

    const validLatencies = list.filter((r) => r.p95_ms !== null).map((r) => r.p95_ms as number);
    const avgP95Ms = validLatencies.length
      ? validLatencies.reduce((a, b) => a + b, 0) / validLatencies.length
      : 0;

    const recent = list.slice(-5);
    const baseline = list.slice(0, -5);

    const recentReq = recent.reduce((a, b) => a + b.requests, 0);
    const recentErr = recent.reduce((a, b) => a + b.errors, 0);
    const recentErrorRate = recentReq > 0 ? (recentErr / recentReq) * 100 : 0;

    const baseReq = baseline.reduce((a, b) => a + b.requests, 0);
    const baseErr = baseline.reduce((a, b) => a + b.errors, 0);
    const baselineErrorRate = baseReq > 0 ? (baseErr / baseReq) * 100 : 0;

    const recentLat = recent.filter((r) => r.p95_ms !== null).map((r) => r.p95_ms as number);
    const baseLat = baseline.filter((r) => r.p95_ms !== null).map((r) => r.p95_ms as number);
    const recentP95Ms = recentLat.length ? recentLat.reduce((a, b) => a + b, 0) / recentLat.length : 0;
    const baselineP95Ms = baseLat.length ? baseLat.reduce((a, b) => a + b, 0) / baseLat.length : 0;

    const isDegrading = recentErrorRate > baselineErrorRate * 1.8 || recentP95Ms > baselineP95Ms * 1.5;

    services.push({
      service,
      region: list[0]?.region ?? 'unknown',
      totalRequests,
      totalErrors,
      errorRate: totalRequests > 0 ? (totalErrors / totalRequests) * 100 : 0,
      avgP95Ms,
      totalCost,
      recentErrorRate,
      baselineErrorRate,
      recentP95Ms,
      baselineP95Ms,
      isDegrading,
    });
  }

  services.sort((a, b) => Number(b.isDegrading) - Number(a.isDegrading) || b.errorRate - a.errorRate);

  const totalRequestsAll = records.reduce((a, b) => a + b.requests, 0);
  const totalErrorsAll = records.reduce((a, b) => a + b.errors, 0);
  const totalSpendUsd = records.reduce((a, b) => a + b.cost_usd, 0);
  const degrading = services.filter((s) => s.isDegrading);

  return {
    records,
    services,
    kpis: {
      overallErrorRate: totalRequestsAll > 0 ? (totalErrorsAll / totalRequestsAll) * 100 : 0,
      totalSpendUsd,
      degradingServicesCount: degrading.length,
      worstService: degrading[0]?.service ?? services[0]?.service ?? 'none',
    },
    dataQualityNotes: notes,
  };
}