import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, CircleHelp, Eye, MoreHorizontal, Plug, Plus, RefreshCw, Settings2, Trash2, Unplug, XCircle, X } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import ConfigurationModal from '../components/ConfigurationModal.jsx';
import ApplicationRegistrationModal from '../components/ApplicationRegistrationModal.jsx';
import ConnectionTest from '../components/ConnectionTest.jsx';
import DisconnectControl from '../components/DisconnectControl.jsx';
import SyncNowButton from '../components/SyncNowButton.jsx';
import { Badge, Button, Card, CopyButton, Menu, MenuItem, Modal, SearchInput, SegmentedControl } from '../components/ui.jsx';
import { useHub } from '../context/HubContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { APPLICATION_PERMISSIONS as PERM } from '../constants/permissions.js';
import { deleteApplication, getApplicationStatus } from '../services/applicationService.js';

const FILTERS = ['All', 'Connected', 'Pending / Not configured', 'Disconnected', 'Error'];
const normalize = (value) => String(value || '').trim().replace(/\s+/g, ' ').toLowerCase();
const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function Highlight({ text, query }) {
  const term = normalize(query);
  if (!term) return text;
  const parts = text.split(new RegExp(`(${escapeRegExp(term)})`, 'gi'));
  return parts.map((part, index) => part.toLowerCase() === term ? <mark key={`${part}-${index}`} className="rounded bg-amber-100 text-inherit">{part}</mark> : part);
}

function HealthIndicator({ label, value, latency, tone }) {
  const Icon = tone === 'green' ? CheckCircle2 : tone === 'amber' ? AlertTriangle : tone === 'slate' ? CircleHelp : XCircle;
  const color = tone === 'green' ? 'text-emerald-600' : tone === 'amber' ? 'text-amber-600' : tone === 'slate' ? 'text-slate-500' : 'text-rose-600';
  return (
    <span className={`flex items-center gap-1.5 ${color}`} title={`${label}: ${value}${latency == null ? '' : ` · ${latency}ms`}`}>
      <Icon size={14} />{label}: {value}
    </span>
  );
}

function ApplicationCardActions({ app, onView, onEdit, onEditDetails, onDelete }) {
  const syncAction = useRef(null);
  const disconnectAction = useRef(null);
  const connected = app.connection === 'connected';
  return (
    <div className="application-card-actions mt-4 flex flex-wrap items-center gap-2">
      <Button variant="primary" size="sm" icon={Eye} className="app-card-icon-action" aria-label={`View Details for ${app.name}`} onClick={onView}>
        <span className="app-card-action-label">View Details</span>
      </Button>
      <ConnectionTest app={app} className="app-card-test" buttonClassName="app-card-icon-action" />
      <div className="app-card-secondary-actions flex flex-wrap gap-2">
        <SyncNowButton app={app} actionRef={syncAction} />
        <Button size="sm" icon={Settings2} title="Edit application API configuration" aria-label={`Edit Configuration for ${app.name}`} onClick={onEdit}>
          <span className="hidden sm:inline">Edit Configuration</span>
        </Button>
        <DisconnectControl app={app} actionRef={disconnectAction} />
      </div>
      <div className="app-card-more">
        <Menu trigger={<button type="button" className="app-card-more-trigger" aria-label={`More actions for ${app.name}`}><MoreHorizontal size={17} /><span>More</span></button>}>
          {(close) => (
            <div className="row-actions-menu">
              <MenuItem icon={RefreshCw} disabled={!connected || app.readOnly} onClick={() => { close(); syncAction.current?.(); }}>Sync now</MenuItem>
              <MenuItem icon={Settings2} onClick={() => { close(); onEdit(); }}>Edit Configuration</MenuItem>
              {onEditDetails && <MenuItem icon={Settings2} onClick={() => { close(); onEditDetails(); }}>Edit Application Details</MenuItem>}
              {onDelete && <MenuItem icon={Trash2} danger onClick={() => { close(); onDelete(); }}>Delete Application</MenuItem>}
              <MenuItem icon={connected ? Unplug : Plug} danger={connected} disabled={app.readOnly} onClick={() => { close(); disconnectAction.current?.(); }}>
                {connected ? 'Disconnect' : 'Reconnect'}
              </MenuItem>
            </div>
          )}
        </Menu>
      </div>
    </div>
  );
}

export default function Applications() {
  const nav = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { apps, appsLoading, appsError, refreshApplications, toast } = useHub();
  const { hasPermission } = useAuth();
  const [q, setQ] = useState(searchParams.get('q') || '');
  const [debouncedQ, setDebouncedQ] = useState(q);
  const [statusFilter, setStatusFilter] = useState('All');
  const [configAppId, setConfigAppId] = useState(null);
  const [registrationOpen, setRegistrationOpen] = useState(false);
  const [registrationAppId, setRegistrationAppId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const configApp = apps.find((app) => app.id === configAppId);
  const registrationApp = apps.find((app) => app.id === registrationAppId);
  const canManageApplications = hasPermission(PERM.SETTINGS_MANAGE);
  const canEditApplicationDetails = hasPermission(PERM.APPLICATIONS_MANAGE);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQ(q), 150);
    return () => clearTimeout(timer);
  }, [q]);

  useEffect(() => {
    const paramQ = searchParams.get('q') || '';
    if (debouncedQ === paramQ) return;
    const next = new URLSearchParams(searchParams);
    if (debouncedQ) next.set('q', debouncedQ);
    else next.delete('q');
    setSearchParams(next);
  }, [debouncedQ, searchParams, setSearchParams]);

  const term = normalize(debouncedQ);
  const list = apps.filter((app) => {
    const status = getApplicationStatus(app);
    const haystack = normalize([
      app.name,
      status.label,
      app.connection,
      app.baseUrl,
    ].join(' '));
    return (!term || haystack.includes(term)) && (statusFilter === 'All' || status.label === statusFilter);
  });

  const clearSearch = () => {
    setQ('');
    setStatusFilter('All');
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteApplication(deleteTarget.backendId);
      const refreshed = await refreshApplications();
      toast(
        refreshed
          ? `${deleteTarget.name} was deleted.`
          : `${deleteTarget.name} was deleted, but the application list could not be refreshed.`,
        refreshed ? 'success' : 'error',
      );
      setDeleteTarget(null);
    } catch (error) {
      setDeleteError(error.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <PageHeader title="Applications" description="Applications registered in the AMINOID ecosystem." crumbs={[{ label: 'Applications' }]}
        actions={
          <>
            <div className="relative w-full sm:w-64">
              <SearchInput value={q} onChange={setQ} placeholder="Search applications" className="w-full"
                onKeyDown={(e) => e.key === 'Escape' && setQ('')} />
              {q && <button type="button" onClick={() => setQ('')} aria-label="Clear search" className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-icon-default hover:bg-slate-100"><X size={15} /></button>}
            </div>
            {canManageApplications && (
              <Button variant="primary" icon={Plus} onClick={() => { setRegistrationAppId(null); setRegistrationOpen(true); }}>
                Add Application
              </Button>
            )}
          </>
        } />

      {appsLoading ? (
        <Card className="card-pad text-center text-sm text-slate-600" role="status">Loading applications…</Card>
      ) : appsError ? (
        <Card className="card-pad text-center" role="alert">
          <p className="text-sm text-rose-700">{appsError}</p>
          <Button size="sm" className="mt-3" onClick={refreshApplications}>Try again</Button>
        </Card>
      ) : (
        <>
          <SegmentedControl
            label="Application status"
            options={FILTERS}
            value={statusFilter}
            onChange={setStatusFilter}
            className="mb-4 flex flex-wrap items-center gap-2"
            trailing={<span className="ml-auto text-xs text-slate-500" aria-live="polite">{list.length} of {apps.length} applications</span>}
          />

          <div className="grid gap-5 md:grid-cols-2">
        {list.map((app) => {
          const Icon = app.icon;
          const meta = getApplicationStatus(app);
          const connected = app.connection === 'connected';
          return (
            <Card key={app.id} className={`hub-row card-pad ${!connected ? 'opacity-70' : ''}`}>
              <div className="flex items-start gap-4">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-white" style={{ background: app.color }}><Icon size={26} /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button onClick={() => nav(`/applications/${app.id}`)} className="text-left text-base font-semibold text-ink hover:text-blue-600">
                      <Highlight text={app.name} query={debouncedQ} />
                    </button>
                    <Badge tone={meta.tone} dot>{meta.label}</Badge>
                  </div>
                  <div className="app-base-url-row mt-0.5 flex min-w-0 items-center gap-1">
                    <p className="min-w-0 flex-1 truncate text-xs text-slate-500" title={app.baseUrl || 'Not configured'}>{app.baseUrl || 'Not configured'}</p>
                    {app.baseUrl && <CopyButton value={app.baseUrl} label={`${app.name} base URL`} />}
                  </div>
                </div>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-3 rounded-2xl p-3 text-sm sm:grid-cols-4" style={{ background: app.tint }}>
                {[['Uptime', 'Unavailable'], ['Version', 'Unavailable'], ['Latency', 'Unavailable'], ['Last sync', 'Unavailable']].map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-xs text-slate-500">{k}</dt>
                    <dd className="font-semibold text-ink tabular-nums">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
                <HealthIndicator label="API" value="Unavailable" latency={null} tone="slate" />
                <HealthIndicator label="DB" value="Unavailable" latency={null} tone="slate" />
              </div>
              <ApplicationCardActions
                app={app}
                onView={() => nav(`/applications/${app.id}`)}
                onEdit={() => setConfigAppId(app.id)}
                onEditDetails={canEditApplicationDetails ? () => { setRegistrationAppId(app.id); setRegistrationOpen(true); } : null}
                onDelete={canManageApplications ? () => { setDeleteTarget(app); setDeleteError(''); } : null}
              />
            </Card>
          );
        })}
        {list.length === 0 && (
          <div className="col-span-full py-12 text-center">
            <p className="text-sm text-text-secondary">No applications match “{q}”.</p>
            <Button size="sm" className="mt-3" onClick={clearSearch}>Clear search</Button>
          </div>
        )}
      </div>
        </>
      )}
      {configApp && <ConfigurationModal app={configApp} onClose={() => setConfigAppId(null)} />}
      {registrationOpen && (
        <ApplicationRegistrationModal
          app={registrationApp || null}
          onClose={() => { setRegistrationOpen(false); setRegistrationAppId(null); }}
        />
      )}
      {deleteTarget && (
        <Modal
          title={`Delete ${deleteTarget.name}?`}
          onClose={() => { if (!deleting) { setDeleteTarget(null); setDeleteError(''); } }}
          footer={(
            <>
              <Button onClick={() => { setDeleteTarget(null); setDeleteError(''); }} disabled={deleting}>Cancel</Button>
              <Button variant="danger" loading={deleting} disabled={deleting} onClick={confirmDelete}>
                Delete Application
              </Button>
            </>
          )}
        >
          <p className="text-sm text-slate-600">This permanently removes the application record. Applications referenced by integration configurations or events cannot be deleted.</p>
          {deleteError && <p className="mt-3 text-sm text-rose-700" role="alert">{deleteError}</p>}
        </Modal>
      )}
    </>
  );
}
