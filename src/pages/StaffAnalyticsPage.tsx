import { useMemo, useState } from 'react';
import { BarChart3, Clock, Lock, Users } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { StaffPinGate } from '../components/StaffPinGate';
import { StaffSubNav } from '../components/StaffSubNav';
import { useQueue } from '../context/QueueContext';
import type { Ticket } from '../types';

const SAMPLE_THRESHOLD = 10;

interface HourlyBucket {
  hour: number;
  label: string;
  arrivals: number;
  avgWaitMin: number | null;
  waitSamples: number;
}

function formatHourLabel(hour: number): string {
  const period = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12} ${period}`;
}

function buildSampleHistory(): Ticket[] {
  const base = new Date();
  base.setHours(9, 0, 0, 0);
  const startOfDay = base.getTime();
  const MIN = 60 * 1000;
  const HOUR = 60 * MIN;

  const plan: Array<{ hourOffset: number; waits: number[] }> = [
    { hourOffset: 0, waits: [6, 9, 11] },
    { hourOffset: 1, waits: [10, 14, 16, 18, 12] },
    { hourOffset: 2, waits: [15, 22, 19, 17] },
    { hourOffset: 3, waits: [11, 8, 13] },
    { hourOffset: 4, waits: [12, 18, 21, 16] },
    { hourOffset: 5, waits: [9, 12, 14, 10] },
    { hourOffset: 6, waits: [7, 11, 9] },
  ];

  const out: Ticket[] = [];
  let seq = 1;

  for (const group of plan) {
    group.waits.forEach((waitMin, idx) => {
      const queueAt = startOfDay + group.hourOffset * HOUR + idx * 10 * MIN;
      const startedAt = queueAt + waitMin * MIN;
      const endedAt = startedAt + 8 * MIN;
      out.push({
        id: `sample-${seq}`,
        token: `A-${String(seq).padStart(3, '0')}`,
        doctorId: seq % 2 === 0 ? 'dr-khan' : 'dr-rao',
        name: 'Sample Patient',
        phone: '0000000000',
        priority: 'NORMAL',
        status: 'done',
        queueAt,
        calledAt: Math.max(queueAt, startedAt - 2 * MIN),
        startedAt,
        endedAt,
        rejoinCount: 0,
      });
      seq += 1;
    });
  }

  return out;
}

function computeHourlyBuckets(tickets: Ticket[]): HourlyBucket[] {
  const byHour = new Map<
    number,
    { arrivals: number; waitSum: number; waitCount: number }
  >();

  for (const t of tickets) {
    const hour = new Date(t.queueAt).getHours();
    const bucket = byHour.get(hour) ?? { arrivals: 0, waitSum: 0, waitCount: 0 };
    bucket.arrivals += 1;

    if (t.startedAt !== null && t.startedAt >= t.queueAt) {
      bucket.waitSum += (t.startedAt - t.queueAt) / 60000;
      bucket.waitCount += 1;
    }

    byHour.set(hour, bucket);
  }

  const hours = Array.from(byHour.keys()).sort((a, b) => a - b);
  return hours.map((hour) => {
    const bucket = byHour.get(hour)!;
    return {
      hour,
      label: formatHourLabel(hour),
      arrivals: bucket.arrivals,
      avgWaitMin:
        bucket.waitCount > 0
          ? Number((bucket.waitSum / bucket.waitCount).toFixed(1))
          : null,
      waitSamples: bucket.waitCount,
    };
  });
}

function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ dataKey?: string; value?: number | null }>;
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;

  const arrivalsItem = payload.find((p) => p.dataKey === 'arrivals');
  const waitItem = payload.find((p) => p.dataKey === 'avgWaitMin');

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-lg">
      <p className="font-semibold text-slate-900">{label}</p>
      <div className="mt-1.5 space-y-1 tabular-nums">
        <p className="flex items-center justify-between gap-4 text-[#0F766E]">
          <span>Arrivals</span>
          <span className="font-mono font-semibold">
            {arrivalsItem?.value ?? 0}
          </span>
        </p>
        <p className="flex items-center justify-between gap-4 text-amber-700">
          <span>Avg actual wait</span>
          <span className="font-mono font-semibold">
            {waitItem?.value != null ? `${waitItem.value} min` : '—'}
          </span>
        </p>
      </div>
    </div>
  );
}

export function StaffAnalyticsPage() {
  const { tickets, isStaffUnlocked, setStaffUnlocked } = useQueue();
  const [useSampleData, setUseSampleData] = useState(false);

  const sampleTickets = useMemo(() => buildSampleHistory(), []);
  const showSampleToggle = tickets.length < SAMPLE_THRESHOLD;
  const showingSample = showSampleToggle && useSampleData;
  const activeTickets = showingSample ? sampleTickets : tickets;

  const hourlyData = useMemo(
    () => computeHourlyBuckets(activeTickets),
    [activeTickets]
  );

  const waitDurations = useMemo(
    () =>
      activeTickets
        .filter((t) => t.startedAt !== null && t.startedAt >= t.queueAt)
        .map((t) => (t.startedAt! - t.queueAt) / 60000),
    [activeTickets]
  );

  const overallAvgWait =
    waitDurations.length > 0
      ? (
          waitDurations.reduce((sum, val) => sum + val, 0) /
          waitDurations.length
        ).toFixed(1)
      : null;

  if (!isStaffUnlocked) {
    return <StaffPinGate onUnlock={() => setStaffUnlocked(true)} />;
  }

  return (
    <main className="mx-auto max-w-[1100px] px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <StaffSubNav />
        <button
          type="button"
          onClick={() => setStaffUnlocked(false)}
          className="mb-6 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-500 transition-colors hover:bg-slate-200/60 hover:text-slate-800"
        >
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          Lock console
        </button>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Queue analytics
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Hourly arrivals and average actual wait time from check-in to consultation start.
          </p>
        </div>

        {showSampleToggle && (
          <button
            type="button"
            role="switch"
            aria-checked={showingSample}
            onClick={() => setUseSampleData((prev) => !prev)}
            className={`inline-flex min-h-[44px] w-fit items-center gap-2.5 rounded-xl border px-4 py-2 text-sm font-semibold whitespace-nowrap shadow-sm transition-all active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] ${
              showingSample
                ? 'border-amber-300 bg-amber-50 text-amber-900'
                : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
            }`}
          >
            <span
              className={`h-4 w-7 rounded-full p-0.5 transition-colors ${
                showingSample ? 'bg-[#F59E0B]' : 'bg-slate-300'
              }`}
              aria-hidden="true"
            >
              <span
                className={`block h-3 w-3 rounded-full bg-white transition-transform ${
                  showingSample ? 'translate-x-3' : 'translate-x-0'
                }`}
              />
            </span>
            Sample data
          </button>
        )}
      </div>

      {showingSample && (
        <div
          role="status"
          className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900"
        >
          Showing sample data (demo history). Switch off Sample data to view your live tickets.
        </div>
      )}

      {!showingSample && showSampleToggle && (
        <p className="mt-4 text-xs text-slate-500">
          Fewer than {SAMPLE_THRESHOLD} live tickets exist ({tickets.length} recorded). Toggle Sample data above to preview with demo history.
        </p>
      )}

      {/* Summary metrics */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="card-fade-in rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">
              {showingSample ? 'Sample tickets' : 'Total tickets'}
            </p>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#CCFBF1] text-[#0F766E]">
              <Users className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
            {activeTickets.length}
          </p>
        </div>

        <div className="card-fade-in rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Active hours</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
              <BarChart3 className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
            {hourlyData.length}
          </p>
        </div>

        <div className="card-fade-in rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Avg actual wait</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Clock className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
            {overallAvgWait !== null ? (
              <>
                {overallAvgWait}
                <span className="ml-1 text-sm font-medium text-slate-500">
                  min
                </span>
              </>
            ) : (
              '—'
            )}
          </p>
        </div>
      </div>

      {/* Bar chart */}
      <section className="card-fade-in mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            Arrivals and average actual wait per hour
          </h2>
          {showingSample && (
            <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
              Sample data
            </span>
          )}
        </div>

        {hourlyData.length === 0 ? (
          <div className="py-16 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <BarChart3 className="h-6 w-6" aria-hidden="true" />
            </div>
            <p className="mt-4 text-base font-semibold text-slate-900">
              No tickets recorded yet
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Turn on Sample data to preview the chart with demo history.
            </p>
          </div>
        ) : (
          <div className="h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={hourlyData}
                margin={{ top: 10, right: 16, left: 0, bottom: 8 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#E2E8F0"
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="left"
                  allowDecimals={false}
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  label={{
                    value: 'Arrivals',
                    angle: -90,
                    position: 'insideLeft',
                    style: { fill: '#64748B', fontSize: 11 },
                  }}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  label={{
                    value: 'Avg wait (min)',
                    angle: 90,
                    position: 'insideRight',
                    style: { fill: '#64748B', fontSize: 11 },
                  }}
                />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: 12, paddingTop: 12 }} />
                <Bar
                  yAxisId="left"
                  dataKey="arrivals"
                  name="Arrivals"
                  fill="#0F766E"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={36}
                />
                <Bar
                  yAxisId="right"
                  dataKey="avgWaitMin"
                  name="Avg actual wait (min)"
                  fill="#F59E0B"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={36}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
    </main>
  );
}
