'use client';

import { useEffect, useState } from 'react';
import type { DashboardPayload } from '@/lib/usage';

export default function MorningDashboard() {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [selectedService, setSelectedService] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>('2026-10-01');
  const [endDate, setEndDate] = useState<string>('2026-10-30');

  useEffect(() => {
    fetch('/api/usage')
      .then((res) => res.json())
      .then((json: DashboardPayload) => setData(json));
  }, []);

  if (!data) {
    return <div className="p-8 text-slate-600">Loading morning operations brief...</div>;
  }

  const servicesList = Array.isArray(data.services) ? data.services : [];
  const recordsList = Array.isArray(data.records) ? data.records : [];
  const notesList = Array.isArray(data.dataQualityNotes) ? data.dataQualityNotes : [];

  const degradingServices = servicesList.filter((s) => s.isDegrading);
  const visibleRecords = recordsList
    .filter((r) => {
      const matchesService = selectedService === 'all' || r.service === selectedService;
      const matchesDate = r.date >= startDate && r.date <= endDate;
      return matchesService && matchesDate;
    })
    .slice()
    .reverse();

  return (
    <main className="min-h-screen bg-slate-50 p-6 md:p-10 text-slate-900">
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Morning Operations Brief</h1>
            <p className="text-sm text-slate-600">30-day service health, latency, and spend across 8 production services</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Filter by service"
              value={selectedService}
              onChange={(e) => setSelectedService(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium shadow-sm"
            >
              <option value="all">All Services (8)</option>
              {servicesList.map((s) => (
                <option key={s.service} value={s.service}>
                  {s.service} ({s.region})
                </option>
              ))}
            </select>
            <input
              type="date"
              aria-label="Start date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
            <input
              type="date"
              aria-label="End date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>
        </header>

        {degradingServices.length > 0 && (
          <section className="rounded-xl border border-red-300 bg-red-50 p-4 text-red-900">
            <h2 className="font-semibold text-sm uppercase tracking-wider text-red-700">
              Action Required: Service Degradation Detected
            </h2>
            {degradingServices.map((s) => (
              <p key={s.service} className="mt-1 text-sm">
                <strong>{s.service}</strong> ({s.region}) error rate surged from{' '}
                <strong>{s.baselineErrorRate.toFixed(2)}%</strong> to{' '}
                <strong>{s.recentErrorRate.toFixed(2)}%</strong> over the last 5 days, while p95 latency climbed from{' '}
                <strong>{Math.round(s.baselineP95Ms)}ms</strong> to <strong>{Math.round(s.recentP95Ms)}ms</strong>.
              </p>
            ))}
          </section>
        )}

        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-200">
            <p className="text-xs font-medium uppercase text-slate-500">Services Needing Attention</p>
            <p className="mt-2 text-3xl font-bold text-red-600">
              {data.kpis?.degradingServicesCount ?? 0} / {servicesList.length}
            </p>
            <p className="mt-1 text-xs text-slate-600">Primary culprit: {data.kpis?.worstService ?? 'search'}</p>
          </div>

          <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-200">
            <p className="text-xs font-medium uppercase text-slate-500">30-Day Fleet Error Rate</p>
            <p className="mt-2 text-3xl font-bold">{(data.kpis?.overallErrorRate ?? 0).toFixed(2)}%</p>
            <p className="mt-1 text-xs text-slate-600">Weighted across all cleaned requests</p>
          </div>

          <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-200">
            <p className="text-xs font-medium uppercase text-slate-500">30-Day Cloud Spend</p>
            <p className="mt-2 text-3xl font-bold">
              ${(data.kpis?.totalSpendUsd ?? 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}
            </p>
            <p className="mt-1 text-xs text-slate-600">Normalized for negative billing anomaly</p>
          </div>
        </section>

        <section className="rounded-xl bg-white shadow-sm border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="font-semibold text-base">Service Health Summary (Click row to filter daily log)</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3">Service</th>
                  <th className="px-5 py-3">Region</th>
                  <th className="px-5 py-3">Requests</th>
                  <th className="px-5 py-3">Error Rate</th>
                  <th className="px-5 py-3">Avg p95</th>
                  <th className="px-5 py-3">30d Spend</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {servicesList.map((s) => (
                  <tr
                    key={s.service}
                    onClick={() => setSelectedService(selectedService === s.service ? 'all' : s.service)}
                    className={`cursor-pointer hover:bg-slate-50 ${selectedService === s.service ? 'bg-blue-50/60' : ''}`}
                  >
                    <td className="px-5 py-3 font-medium">{s.service}</td>
                    <td className="px-5 py-3 text-slate-500">{s.region}</td>
                    <td className="px-5 py-3">{s.totalRequests.toLocaleString()}</td>
                    <td className="px-5 py-3 font-medium">{s.errorRate.toFixed(2)}%</td>
                    <td className="px-5 py-3">{Math.round(s.avgP95Ms)} ms</td>
                    <td className="px-5 py-3">${s.totalCost.toFixed(2)}</td>
                    <td className="px-5 py-3">
                      {s.isDegrading ? (
                        <span className="inline-flex items-center rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-800">
                          Degrading
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                          Healthy
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-xl bg-white shadow-sm border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex justify-between items-center">
            <h2 className="font-semibold text-base">
              Daily Telemetry ({visibleRecords.length} records)
            </h2>
          </div>
          <div className="max-h-80 overflow-y-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600 sticky top-0 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-2.5">Date</th>
                  <th className="px-5 py-2.5">Service</th>
                  <th className="px-5 py-2.5">Requests</th>
                  <th className="px-5 py-2.5">Errors</th>
                  <th className="px-5 py-2.5">Error %</th>
                  <th className="px-5 py-2.5">p95 (ms)</th>
                  <th className="px-5 py-2.5">Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleRecords.map((r) => (
                  <tr key={`${r.date}-${r.service}`}>
                    <td className="px-5 py-2 text-slate-600">{r.date}</td>
                    <td className="px-5 py-2 font-medium">{r.service}</td>
                    <td className="px-5 py-2">{r.requests.toLocaleString()}</td>
                    <td className="px-5 py-2">{r.errors.toLocaleString()}</td>
                    <td className={`px-5 py-2 ${r.errorRate > 1.5 ? 'text-red-600 font-semibold' : ''}`}>
                      {r.errorRate.toFixed(2)}%
                    </td>
                    <td className="px-5 py-2">{r.p95_ms === null ? 'N/A (null)' : `${r.p95_ms} ms`}</td>
                    <td className="px-5 py-2">${r.cost_usd.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <footer className="rounded-xl bg-slate-100 p-4 text-xs text-slate-600 space-y-1">Data Cleaning Applied:
{notesList.map((note, idx) => (• {note}
))}
);
}