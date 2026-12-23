import { useEffect, useState } from 'react';
import { Pencil, Plus, Send, Trash2 } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Pagination from '../components/Pagination.jsx';
import { Badge, Button, Card, ConfirmDialog, DataTable, EntityFormModal, Modal, RowActions, SearchInput, Select, Toggle } from '../components/ui.jsx';
import { useHub } from '../context/HubContext.jsx';
import usePagination from '../hooks/usePagination.js';

const METHOD_TONE = { POST: 'blue', PUT: 'amber', GET: 'green', PATCH: 'violet' };

export default function WebhookConfiguration() {
  const { toast, apps, hubLoading, hubError, refreshHubData, eventDefinitions, webhooks: hooks, addWebhook, updateWebhook, deleteWebhook, simulateWebhook } = useHub();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [savedRowId, setSavedRowId] = useState(null);
  const [secretOnce, setSecretOnce] = useState(null);
  const [form, setForm] = useState({ name: '', source: '', url: 'https://', method: 'POST', event: '' });
  const rows = hooks.filter((h) => `${h.name} ${h.url} ${h.events.join(' ')}`.toLowerCase().includes(q.toLowerCase()));
  const pagination = usePagination(rows, { resetKey: q });
  const eventOptions = eventDefinitions.filter((event) => event.source === form.source).map((event) => event.type);

  useEffect(() => {
    setForm((current) => ({
      ...current,
      source: current.source || apps[0]?.source || '',
      event: current.event || eventDefinitions[0]?.type || '',
    }));
  }, [apps, eventDefinitions]);

  const add = async (e) => {
    e.preventDefault();
    const record = await addWebhook({ name: form.name, source: form.source, url: form.url, method: form.method, events: [form.event], enabled: true });
    if (!record) return;
    setSavedRowId(record.id);
    setTimeout(() => setSavedRowId(null), 800);
    setQ('');
    pagination.setPage(1);
    setOpen(false);
    setForm({ name: '', source: form.source, url: 'https://', method: 'POST', event: '' });
    if (record.signingSecretOnce) setSecretOnce({ name: record.name, value: record.signingSecretOnce });
  };
  const saveEdit = async (values) => {
    const updated = await updateWebhook(editing.id, values);
    if (!updated) return false;
    setSavedRowId(editing.id);
    setTimeout(() => setSavedRowId(null), 800);
    return true;
  };
  const changeEnabled = async (webhook, enabled) => {
    const updated = await updateWebhook(webhook.id, { enabled });
    if (updated) toast(`${webhook.name} ${enabled ? 'enabled' : 'disabled'}`, 'info');
  };
  const editFields = [
    { key: 'name', label: 'Name', required: true },
    { key: 'url', label: 'Endpoint URL', type: 'url', required: true },
    { key: 'method', label: 'HTTP method', type: 'select', options: ['POST', 'PUT', 'PATCH'] },
    { key: 'events', label: 'Event subscriptions', type: 'multiselect', options: eventDefinitions.map((event) => event.type), required: true, fullWidth: true },
    { key: 'enabled', label: 'Enabled', type: 'toggle' },
  ];
  const columns = [
    { key: 'name', label: 'Name', className: 'font-medium text-ink' },
    { key: 'url', label: 'Endpoint URL', primary: true, minWidth: 280, copyable: true, copyLabel: 'endpoint URL', render: (r) => <code className="text-xs text-slate-600">{r.url}</code> },
    { key: 'method', label: 'Method', render: (r) => <Badge tone={METHOD_TONE[r.method]}>{r.method}</Badge> },
    { key: 'events', label: 'Event Subscriptions', mobileFullWidth: true, render: (r) => <div className="flex flex-wrap gap-1">{r.events.map((e) => <Badge key={e} tone="slate">{e}</Badge>)}</div>, className: '!whitespace-normal min-w-[220px]' },
    { key: 'last', label: 'Last delivery', priority: 'low', className: 'text-slate-500' },
    { key: 'enabled', label: 'Enabled', render: (r) => <Toggle label={`Enable ${r.name}`} checked={r.enabled} onChange={(v) => { updateWebhook(r.id, { enabled: v }); toast(`${r.name} ${v ? 'enabled' : 'disabled'}`, 'info'); }} /> },
    { key: 'a', label: 'Actions', render: (r) => (
      <RowActions actions={[
        { label: 'Simulate', icon: Send, disabled: !r.enabled, onClick: () => simulateWebhook(r.id) },
        { label: 'Edit', icon: Pencil, onClick: () => setEditing(r) },
        { label: 'Delete', icon: Trash2, danger: true, onClick: () => setDeleteTarget(r) },
      ]} />) },
  ];
  return (
    <>
      <PageHeader title="Webhook Configuration" description="Manage webhook endpoints and the events they subscribe to." crumbs={[{ label: 'Webhook Configuration' }]}
        actions={<><SearchInput value={q} onChange={setQ} placeholder="Search webhooks" className="w-full sm:w-60" /><Button variant="primary" icon={Plus} onClick={() => setOpen(true)}>Add Webhook</Button></>} />
      {hubError && <Card className="mb-4 card-pad"><p role="alert" className="text-sm text-rose-700">{hubError}</p><Button className="mt-2" onClick={refreshHubData}>Retry loading</Button></Card>}
      <Card>
        <div data-no-reveal>
          <div className="p-2">{hubLoading ? <p className="p-6 text-center text-sm text-slate-500">Loading webhook endpoints…</p> : <DataTable key={pagination.page} className="pagination-rows-enter" columns={columns} rows={pagination.pageItems} highlightRowKey={savedRowId} empty="No webhook endpoints configured." />}</div>
          <Pagination pagination={pagination} />
        </div>
      </Card>
      {open && (
        <Modal
          title="Add webhook"
          onClose={() => setOpen(false)}
          footer={(
            <>
              <Button type="button" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" form="webhook-form" variant="primary">Create webhook</Button>
            </>
          )}
        >
          <form id="webhook-form" onSubmit={add} className="space-y-3">
            <div><label className="label" htmlFor="wn">Name</label><input id="wn" required className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. CRM Lead Sync" /></div>
            <div><label className="label">Source application</label><Select label="Source application" value={form.source} onChange={(source) => setForm({ ...form, source, event: '' })} options={apps.map((app) => app.source)} /></div>
            <div><label className="label" htmlFor="wu">Endpoint URL</label><input id="wu" required type="url" className="input" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">HTTP method</label><Select label="HTTP method" value={form.method} onChange={(v) => setForm({ ...form, method: v })} options={['POST', 'PUT', 'PATCH']} /></div>
              <div><label className="label">Event</label><Select label="Event" value={form.event} onChange={(v) => setForm({ ...form, event: v })} options={eventOptions} /></div>
            </div>
            <p className="text-xs text-slate-500">Outbound delivery is not configured. Creating an endpoint does not send requests.</p>
          </form>
        </Modal>
      )}
      {editing && (
        <EntityFormModal
          title={`Edit ${editing.name}`}
          fields={editFields}
          initialValues={{ name: editing.name, url: editing.url, method: editing.method, events: editing.events, enabled: editing.enabled }}
          onClose={() => setEditing(null)}
          onSave={saveEdit}
          successMessage="Webhook updated"
        />
      )}
      {secretOnce && (
        <Modal title={`Signing secret for ${secretOnce.name}`} onClose={() => setSecretOnce(null)}>
          <p className="mb-3 text-sm text-slate-600">Copy this secret now and configure the sender to sign inbound requests with it. It will not be shown again.</p>
          <code className="block break-all rounded-lg bg-slate-100 p-3 text-xs">{secretOnce.value}</code>
          <Button className="mt-3" onClick={() => {
            if (!navigator.clipboard?.writeText) return toast('Clipboard access is unavailable', 'error');
            navigator.clipboard.writeText(secretOnce.value).then(() => toast('Signing secret copied', 'info')).catch(() => toast('Unable to copy the signing secret', 'error'));
          }}>Copy signing secret</Button>
        </Modal>
      )}
      {deleteTarget && (
        <ConfirmDialog
          title="Delete webhook?"
          message={`Delete ${deleteTarget.name}? This action cannot be undone.`}
          confirmLabel="Delete webhook"
          onClose={() => setDeleteTarget(null)}
          onConfirm={() => { deleteWebhook(deleteTarget.id); toast(`${deleteTarget.name} deleted`, 'info'); setDeleteTarget(null); }}
        />
      )}
    </>
  );
}
