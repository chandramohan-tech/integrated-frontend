import { useEffect, useRef } from 'react';
import { Activity, Check, CircleAlert } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import ApplicationCard from '../components/ApplicationCard.jsx';
import SystemOverview from '../components/SystemOverview.jsx';
import EventFlow from '../components/EventFlow.jsx';
import RecentEvents from '../components/RecentEvents.jsx';
import FailedEvents from '../components/FailedEvents.jsx';
import ApiEndpoints from '../components/ApiEndpoints.jsx';
import { Card, PortalTooltip } from '../components/ui.jsx';
import { useHub } from '../context/HubContext.jsx';

const UPTIME_COLORS = ['var(--deep-navy)', 'var(--navy)', 'var(--blue)', 'var(--gold)'];

function UptimeDistribution() {
  const { apps } = useHub();
  const chartRef = useRef(null);
  const data = apps.filter((app) => Number.isFinite(app.uptime)).map((app) => ({ name: app.source, value: app.uptime, color: app.color }));
  const averageUptime = data.length ? data.reduce((total, app) => total + app.value, 0) / data.length : null;
  return (
    <Card className="flex flex-1 flex-col p-4 lg:p-5">
      <h2 className="pb-3 text-[15px] font-semibold text-deepnavy">Uptime Distribution</h2>
      <div className="flex flex-1 flex-col items-center gap-4 sm:flex-row">
        <div ref={chartRef} className="relative h-[120px] w-[120px] shrink-0" role="img" aria-label="Uptime distribution donut chart">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={data} dataKey="value" innerRadius={38} outerRadius={54} paddingAngle={2} stroke="#FFFFFF" strokeWidth={2}>
                {data.map((d) => <Cell key={d.name} fill={d.color} />)}
              </Pie>
              <Tooltip content={<PortalTooltip containerRef={chartRef} />} formatter={(v) => `${v}%`} contentStyle={{ borderRadius: 10, border: '1px solid var(--border-strong)', fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-base font-bold leading-none text-ink">{averageUptime == null ? 'Unavailable' : `${averageUptime.toFixed(1)}%`}</span>
            <span className="mt-0.5 text-[10px] text-slate-500">Uptime</span>
          </div>
        </div>
        <ul className="flex-1 space-y-1.5 text-xs">
          {apps.map((app) => (
            <li key={app.id} className="hub-row flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-slate-600">
                <span className="h-2 w-2 rounded-full" style={{ background: app.color }} />
                {app.source}
              </span>
              <span className="font-semibold tabular-nums text-ink">{Number.isFinite(app.uptime) ? `${app.uptime}%` : 'Unavailable'}</span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

export default function Dashboard() {
  useEffect(() => { document.title = 'Dashboard · AMINOID Integration Hub'; }, []);
  const { apps, monitoring, hubLoading, appsError, hubError, refreshHubData } = useHub();
  const stats = monitoring?.events_24h;
  const connectedCount = apps.filter((app) => app.backendStatus === 'CONNECTED').length;
  const statusLabel = apps.length ? (apps.length > 0 && connectedCount === apps.length ? 'All applications connected' : `${connectedCount} of ${apps.length} applications connected`) : 'Application status unavailable';
  const successRate = stats?.received > 0 ? `${((stats.processed / stats.received) * 100).toFixed(1)}%` : 'Unavailable';

  return (
    <div className="space-y-3 sm:space-y-4">
      {(appsError || hubError) && (
        <Card className="card-pad" role="alert">
          <p className="text-sm text-rose-700">{appsError || hubError}</p>
          <button type="button" className="mt-2 text-sm font-medium text-blue-700" onClick={refreshHubData}>Retry loading dashboard data</button>
        </Card>
      )}
      {/* Hero section */}
      <section className="flex flex-col justify-between gap-3 sm:gap-4 lg:flex-row lg:items-end">
        <div>
          <h1 className="text-[clamp(1.5rem,4vw+0.5rem,2.75rem)] font-bold leading-[1.1] tracking-tight text-deepnavy">AMINOID Integration Hub</h1>
          <p className="mt-1 text-sm text-slate-500">Current configuration and persisted integration activity</p>
          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            <div>
              <div className="mb-1 text-[11px] font-medium text-slate-500">Operational Status</div>
              <span className="glossy-btn inline-flex items-center rounded-full px-3.5 py-1 text-xs font-semibold">
                Application status from Django
              </span>
            </div>
            <div>
              <div className="mb-1 text-[11px] font-medium text-slate-500">Uptime</div>
              <span className="inline-flex items-center rounded-full border border-gold bg-white px-3.5 py-1 text-xs font-semibold text-gold-deep">
                Unavailable
              </span>
            </div>
            <div>
              <div className="mb-1 text-[11px] font-medium text-slate-500">{statusLabel}</div>
              <span className="glossy-btn-navy inline-flex items-center rounded-full px-3.5 py-1 text-xs font-semibold">
                {stats?.received ?? 'Unavailable'} Events
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-3">
          <div className="glass-card border-t-[3px] border-t-brand p-3.5 transition hover:-translate-y-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-600">Events Received</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-brand"><Activity size={14} /></span>
            </div>
            <div className="stat-value mt-1 text-2xl font-bold tracking-tight text-deepnavy tabular-nums">{stats?.received ?? (hubLoading ? 'Loading…' : 'Unavailable')}</div>
            <span className="mt-1 inline-block rounded-full bg-gold-soft px-2 py-0.5 text-xs font-medium text-gold-deep">Last 24 hours</span>
          </div>
          <div className="glass-card border-t-[3px] border-t-emerald-500 p-3.5 transition hover:-translate-y-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-600">Events Processed</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600"><Check size={14} /></span>
            </div>
            <div className="stat-value mt-1 text-2xl font-bold tracking-tight text-deepnavy tabular-nums">{stats?.processed ?? (hubLoading ? 'Loading…' : 'Unavailable')}</div>
            <span className="mt-1 inline-block rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">{successRate} success rate</span>
          </div>
          <div className="glass-card border-t-[3px] border-t-rose-500 p-3.5 transition hover:-translate-y-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-600">Failed Events</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 text-rose-600"><CircleAlert size={14} /></span>
            </div>
            <div className="stat-value mt-1 text-2xl font-bold tracking-tight text-deepnavy tabular-nums">{stats?.failed ?? (hubLoading ? 'Loading…' : 'Unavailable')}</div>
            <span className="mt-1 inline-block rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700">Last 24 hours</span>
          </div>
        </div>
      </section>

      {/* Compact 4 Application Summary Cards */}
      <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        {apps.map((a) => <ApplicationCard key={a.id} app={a} />)}
      </div>

      {/* Row A: Event Flow (5) | System Overview (4) | Integration Stream & Health (3) */}
      <div className="grid items-stretch gap-3 sm:gap-4 md:grid-cols-2 xl:grid-cols-12">
        <div className="flex flex-col md:col-span-2 xl:col-span-5"><EventFlow /></div>
        <div className="flex flex-col xl:col-span-4"><SystemOverview /></div>
        <div className="flex flex-col xl:col-span-3"><ApiEndpoints /></div>
      </div>

      {/* Row B: Recent Events (4) | Failed Events & Recovery (5) | Uptime Distribution (3) */}
      <div className="grid items-stretch gap-3 sm:gap-4 md:grid-cols-2 xl:grid-cols-12">
        <div className="flex flex-col xl:col-span-4"><RecentEvents /></div>
        <div className="flex flex-col md:col-span-2 xl:col-span-5"><FailedEvents /></div>
        <div className="flex flex-col md:col-span-2 xl:col-span-3"><UptimeDistribution /></div>
      </div>
    </div>
  );
}
