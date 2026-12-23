import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronLeft, ChevronRight, MoreHorizontal, Plug, RefreshCw, Settings2, Unplug } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Pagination from '../components/Pagination.jsx';
import ConfigurationModal from '../components/ConfigurationModal.jsx';
import ConnectionTest from '../components/ConnectionTest.jsx';
import DisconnectControl from '../components/DisconnectControl.jsx';
import SyncNowButton from '../components/SyncNowButton.jsx';
import { RetryButton } from '../components/FailedEvents.jsx';
import { Badge, Button, Card, CardHeader, CopyButton, DataTable, Menu, MenuItem, StatusBadge } from '../components/ui.jsx';
import { useHub } from '../context/HubContext.jsx';
import { getApplicationStatus } from '../services/applicationService.js';
import usePagination from '../hooks/usePagination.js';

export default function ApplicationDetails() {
  const { appId } = useParams();
  const nav = useNavigate();
  const { apps, appsLoading, hubLoading, appsError, refreshApplications, failed, logs } = useHub();
  const disconnectAction = useRef(null);
  const [configOpen, setConfigOpen] = useState(false);
  const app = apps.find((a) => a.id === appId);
  const applicationLogs = logs.filter((log) => log.source === app?.source);
  const appFailed = failed.filter((event) => event.source === app?.source);
  const logsPagination = usePagination(applicationLogs, { key: 'eventsPage', resetKey: appId });
  const failedPagination = usePagination(appFailed, { key: 'failedPage', resetKey: appId });

  if (appsLoading) {
    return <Card className="card-pad text-center text-sm text-slate-600" role="status">Loading applications…</Card>;
  }

  if (appsError) {
    return (
      <Card className="card-pad text-center" role="alert">
        <p className="text-sm text-rose-700">{appsError}</p>
        <Button size="sm" className="mt-3" onClick={refreshApplications}>Try again</Button>
      </Card>
    );
  }

  if (!app) {
    return (
      <Card className="card-pad text-center">
        <h1 className="text-xl font-semibold text-ink">Application not found</h1>
        <p className="mt-2 text-sm text-slate-500">The application “{appId}” does not exist.</p>
        <Link to="/applications" className="mt-4 inline-flex text-sm font-medium text-blue-600 hover:underline">Back to Applications</Link>
      </Card>
    );
  }

  const Icon = app.icon;
  const meta = getApplicationStatus(app);
  const index = apps.findIndex((a) => a.id === app.id);
  const previous = apps[(index - 1 + apps.length) % apps.length];
  const next = apps[(index + 1) % apps.length];
  const connected = app.connection === 'connected';

  return (
    <>
      <PageHeader title={app.name} description={`Connection details and activity for ${app.name}.`} crumbs={[{ label: 'Applications', to: '/applications' }, { label: app.name }]}
        titleAdornment={<span className="flex h-12 w-12 items-center justify-center rounded-2xl text-white" style={{ background: app.color }}><Icon size={24} /></span>}
        titleExtra={<Badge tone={meta.tone} dot>{meta.label}</Badge>}
        actions={
          <>
            <Button icon={ArrowLeft} onClick={() => nav('/applications')}>All applications</Button>
            <Button icon={ChevronLeft} aria-label={`Previous application: ${previous.name}`} onClick={() => nav(`/applications/${previous.id}`)} />
            <Button icon={ChevronRight} aria-label={`Next application: ${next.name}`} onClick={() => nav(`/applications/${next.id}`)} />
            <ConnectionTest app={app} size="md" className="application-details-test" buttonClassName="application-details-test-button" />
            <div className="application-details-inline-actions">
              <Button icon={Settings2} title="Edit application API configuration" onClick={() => setConfigOpen(true)}>Edit Configuration</Button>
              <DisconnectControl app={app} size="md" actionRef={disconnectAction} className="application-details-disconnect" />
            </div>
            <div className="application-details-more">
              <Menu trigger={<button type="button" className="application-details-more-trigger" aria-label={`More actions for ${app.name}`}><MoreHorizontal size={17} /><span>More</span></button>}>
                {(close) => (
                  <div className="row-actions-menu">
                    <MenuItem icon={RefreshCw} disabled title="Connection testing is unavailable until a real authentication provider and documented test endpoint are implemented.">Test Connection</MenuItem>
                    <MenuItem icon={Settings2} onClick={() => { close(); setConfigOpen(true); }}>Edit Configuration</MenuItem>
                    <MenuItem icon={connected ? Unplug : Plug} danger={connected} disabled={app.readOnly} onClick={() => { close(); disconnectAction.current?.(); }}>
                      {connected ? 'Disconnect' : 'Reconnect'}
                    </MenuItem>
                  </div>
                )}
              </Menu>
            </div>
          </>
        } />

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="card-pad">
          <CardHeader title="Status summary" />
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-2xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">Application status</dt><dd className="mt-1 font-semibold text-ink">{meta.label}</dd></div>
            <div className="rounded-2xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">API status</dt><dd className="mt-1 font-semibold text-ink">Unavailable</dd></div>
            <div className="rounded-2xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">DB status</dt><dd className="mt-1 font-semibold text-ink">Unavailable</dd></div>
            <div className="rounded-2xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">Uptime</dt><dd className="mt-1 font-semibold text-ink">Unavailable</dd></div>
            <div className="rounded-2xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">Latency</dt><dd className="mt-1 font-semibold text-ink">Unavailable</dd></div>
            <div className="col-span-2 rounded-2xl bg-slate-50 p-3">
              <dt className="text-xs text-slate-500">Last sync</dt>
              <dd className="mt-1 font-semibold text-ink">Unavailable</dd>
            </div>
          </dl>
          <SyncNowButton app={app} size="md" showLabel variant="soft" className="mt-4 w-full" />
        </Card>

        <Card className="card-pad">
          <CardHeader title="Connection details" />
          <dl className="mt-3 space-y-3 text-sm">
            {[
              ['Base URL', app.baseUrl || 'Not configured'],
              ['Application type', app.applicationTypeLabel],
              ['Authentication', app.authTypeLabel],
              ['Request timeout', app.requestTimeoutMs == null ? 'Not configured' : `${app.requestTimeoutMs}ms`],
              ['Description', app.description || 'Not provided'],
              ['Backend ID', app.backendId],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 border-b pb-2 last:border-0" style={{ borderColor: 'var(--row-divider)' }}>
                <dt className="shrink-0 text-slate-500">{label}</dt>
                <dd className="min-w-0 flex-1 truncate text-right font-medium text-ink" title={value}>
                  {label === 'Base URL' && app.baseUrl ? (
                    <span className="flex min-w-0 items-center justify-end gap-1">
                      <span className="min-w-0 flex-1 truncate">{value}</span>
                      <CopyButton value={value} label={`${app.name} base URL`} />
                    </span>
                  ) : String(value)}
                </dd>
              </div>
            ))}
          </dl>
        </Card>

        <Card>
          <CardHeader title="Events (last 24 hours)" subtitle={`Traffic originating from or routed to ${app.name}`} />
          <div className="flex h-[260px] items-center justify-center px-4 text-sm text-slate-500">Event metrics are unavailable from the applications API.</div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Recent activity" />
          <div data-no-reveal>
            <div className="px-2 pb-3">{hubLoading ? <p className="p-6 text-center text-sm text-slate-500">Loading activity…</p> : <DataTable key={logsPagination.page} className="pagination-rows-enter" rows={logsPagination.pageItems} empty="No recent activity." columns={[
              { key: 'time', label: 'Time', priority: 'low', className: 'tabular-nums text-slate-500' },
              { key: 'type', label: 'Event Type', primary: true, className: 'font-medium text-ink' },
              { key: 'destination', label: 'Destination' },
              { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            ]} />}</div>
            <Pagination pagination={logsPagination} />
          </div>
        </Card>

        <Card>
          <CardHeader title="Failed events" subtitle={`Failed events originating from ${app.source}`} />
          <div data-no-reveal>
            <div className="px-2 pb-3"><DataTable key={failedPagination.page} className="pagination-rows-enter" rows={failedPagination.pageItems} empty="No failed events for this application." columns={[
              { key: 'time', label: 'Time', priority: 'low', className: 'tabular-nums text-slate-500' },
              { key: 'type', label: 'Event Type', primary: true, className: 'font-medium text-ink' },
              { key: 'attempts', label: 'Attempts', render: (r) => `${r.attempts}/${r.max}` },
              { key: 'action', label: 'Action', render: (r) => <RetryButton event={r} /> },
            ]} /></div>
            <Pagination pagination={failedPagination} />
          </div>
        </Card>
      </div>

      {configOpen && <ConfigurationModal app={app} onClose={() => setConfigOpen(false)} />}
    </>
  );
}
