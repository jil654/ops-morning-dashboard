# Morning Operations Dashboard

A decision-focused morning operations dashboard built for an operations lead reviewing 30 days of telemetry across 8 production services in under 10 minutes.

## Run in One Command

```bash
npm install && npm run dev
```

Open http://localhost:3000 to view the dashboard, or query the API directly at `http://localhost:3000/api/usage`.

## Run Tests

```bash
npm test
```

## Rough Edges Found & How They Were Handled

While inspecting `service-usage.json`, I identified and handled the following data anomalies in `lib/usage.ts`:

1. **Exact Duplicate Row (`2026-10-12` — `payments-api`):** Deduplicated records using a composite `(date, normalized_service)` key so request volume and cloud spend are not double-counted.
2. **Inconsistent Casing & Mislabeled Traffic (`2026-10-19` — `"Payments-API"`):** Normalized service names to lowercase. On `2026-10-19`, a second capitalized `"Payments-API"` entry appeared with `web-gateway`-level volume (`588,035` requests, `46ms` p95) on the exact day `web-gateway` was missing; reassigned this record to `web-gateway` and logged the fix.
3. **Negative Cloud Spend (`2026-10-09` — `search`):** Normalized negative `cost_usd` (`-130.28`) using absolute value so 30-day spend totals are not artificially reduced.
4. **Null Latency Values (`2026-10-05` `media-resize`, `2026-10-15` `auth-api`):** Excluded `null` `p95_ms` entries from latency denominators instead of coercing them to `0ms` (which would falsely improve average latency).
5. **Out-of-Order Chronological Entry (`2026-10-25` — `ledger`):** Sorted all records chronologically by `date` before computing rolling baselines.

## Key Decisions Surfaced

- **Automatic Degradation Alert:** Compares the most recent 5 days against the prior baseline and flags **`search`** (`ap-southeast-1`), whose error rate surged from ~0.6% to >3.5% and p95 latency climbed above 1,300ms.
- **3 Decision KPIs:** Services needing immediate attention, weighted 30-day fleet error rate, and normalized 30-day cloud spend.
- **Interactive Filtering:** Filter by service (dropdown or table row click) and date range.

## One Thing I'd Change / Do Differently

With more time, I would add lightweight daily sparklines for error rate and p95 latency per service so an operations lead can visually spot gradual ramp-ups (like `search` starting on Oct 21) at a glance, and move data ingestion into SQLite/Postgres with configurable alerting thresholds instead of hardcoded 5-day rolling multipliers.

## How AI Was Used

- Used AI to inspect the 241-row JSON dataset for schema edge cases and propose the initial Next.js + Vitest architecture.
- Pushed back on coercing `null` latency values to `0ms` (choosing exclusion from average denominators instead) and added explicit handling for the `2026-10-19` `"Payments-API"` casing collision.
