import { processUsageData } from '@/lib/usage';

export const instant = false;

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ service?: string }>;
}) {
  const params = await searchParams;
  const selectedService = params?.service || 'all';
  const data = processUsageData();

  const services = data.services || [];
  const alerts = services.filter((s) => s.isDegrading);
  const records = (data.records || [])
    .filter((r) => selectedService === 'all' || r.service === selectedService)
    .slice()
    .reverse();

  return (
    <main className="min-h-screen bg-slate-50 p-6 font-sans text-slate-900">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Morning Operations Brief</h1>
            <p className="text-sm text-slate-600">30-day telemetry across 8 production services</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href="/"
              className={`rounded border px-3 py-1.5 text-xs font-medium ${
                selectedService === 'all' ? 'bg-slate-900 text-white' : 'bg-white text-slate-700'
              }`}
            >
              All (8)
            </a>
            {services.map((s) => (
              <a
                key={s.service}
                href={`/?service=${s.service}`}
                className={`rounded border px-3 py-1.5 text-xs font-medium ${
                  selectedService === s.service ? 'bg-slate-900 text-white' : 'bg-white text-slate-700'
                }`}
              >
                {s.service}
              </a>
            ))}
          </div>
        </div>

        {alerts.map((s) => (
          <div key={s.service} className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-900">
            <strong>Action Required ({s.service}):</strong> Error rate jumped from{' '}
            {s.baselineErrorRate.toFixed(2)}% to {s.recentErrorRate.toFixed(2)}% and p95 latency rose from{' '}
            {Math.round(s.baselineP95Ms)}ms to {Math.round(s.recentP95Ms)}ms over the last 5 days.
          </div>
        ))}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-lg border bg-white p-4">
            <div className="text-xs uppercase text-slate-500">Needs Attention</div>
            <div className="mt-1 text-2xl font-bold text-red-600">
              {data.kpis.degradingServicesCount} / {services.length} ({data.kpis.worstService})
            </div>
          </div>
          <div className="rounded-lg border bg-white p-4">
            <div className="text-xs uppercase text-slate-500">30d Fleet Error Rate</div>
            <div className="mt-1 text-2xl font-bold">{data.kpis.overallErrorRate.toFixed(2)}%</div>
          </div>
          <div className="rounded-lg border bg-white p-4">
            <div className="text-xs uppercase text-slate-500">30d Cloud Spend</div>
            <div className="mt-1 text-2xl font-bold">${data.kpis.totalSpendUsd.toFixed(2)}</div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-slate-100 text-slate-600">
              <tr>
                <th className="p-3">Service</th>
                <th className="p-3">Requests</th>
                <th className="p-3">Error %</th>
                <th className="p-3">Avg p95</th>
                <th className="p-3">Spend</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {services.map((s) => (
                <tr key={s.service} className="hover:bg-slate-50">
                  <td className="p-3 font-medium">
                    <a href={`/?service=${s.service}`} className="text-blue-600 hover:underline">
                      {s.service}
                    </a>
                  </td>
                  <td className="p-3">{s.totalRequests.toLocaleString()}</td>
                  <td className="p-3">{s.errorRate.toFixed(2)}%</td>
                  <td className="p-3">{Math.round(s.avgP95Ms)} ms</td>
                  <td className="p-3">${s.totalCost.toFixed(2)}</td>
                  <td className={`p-3 font-semibold ${s.isDegrading ? 'text-red-600' : 'text-emerald-600'}`}>
                    {s.isDegrading ? 'Degrading' : 'Healthy'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="max-h-72 overflow-y-auto rounded-lg border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 border-b bg-slate-100 text-slate-600">
              <tr>
                <th className="p-3">Date</th>
                <th className="p-3">Service</th>
                <th className="p-3">Requests</th>
                <th className="p-3">Errors</th>
                <th className="p-3">p95</th>
                <th className="p-3">Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {records.map((r) => (
                <tr key={r.date + r.service}>
                  <td className="p-3">{r.date}</td>
                  <td className="p-3 font-medium">{r.service}</td>
                  <td className="p-3">{r.requests.toLocaleString()}</td>
                  <td className="p-3">{r.errors.toLocaleString()}</td>
                  <td className="p-3">{r.p95_ms === null ? 'N/A' : r.p95_ms + ' ms'}</td>
                  <td className="p-3">${r.cost_usd.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-lg bg-slate-100 p-4 text-xs text-slate-600">
          <strong>Data Hygiene:</strong> {(data.dataQualityNotes || []).join(' • ')}
        </div>
      </div>
    </main>
  );
}