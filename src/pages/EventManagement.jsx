import { useState } from 'react';
import { ArrowRight, Pencil, Pause, Play, Plus } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Pagination from '../components/Pagination.jsx';
import { Button, Card, DataTable, EntityFormModal, RowActions, SearchInput, Select, SourceTag, StatusBadge } from '../components/ui.jsx';
import { useHub } from '../context/HubContext.jsx';
import usePagination from '../hooks/usePagination.js';

export default function EventManagement() {
  const { toast, apps, hubLoading, hubError, refreshHubData, recent, eventDefinitions: events, addEventDefinition, updateEventDefinition } = useHub();
  const [q, setQ] = useState(''); const [source, setSource] = useState('All sources'); const [status, setStatus] = useState('All statuses');
  const [editing, setEditing] = useState(null);
  const [adding, setAdding] = useState(false);
  const rows = events.filter((e) => (source === 'All sources' || e.source === source) && (status === 'All statuses' || e.status === status) && `${e.type} ${e.destination}`.toLowerCase().includes(q.toLowerCase()));
  const definitionPagination = usePagination(rows, { key: 'definitionsPage', resetKey: `${q}|${source}|${status}` });
  const processedPagination = usePagination(recent, { key: 'processedPage' });
  const flip = async (event) => {
    const nextStatus = event.status === 'Active' ? 'Paused' : 'Active';
    if (await updateEventDefinition(event.id, { status: nextStatus })) toast(`${event.type} ${nextStatus === 'Paused' ? 'paused' : 'resumed'}`, 'info');
  };
  const saveEdit = async ({ enabled, ...values }) => updateEventDefinition(editing.id, {
    type: values.type,
    source: values.source,
    destination: values.destination,
    status: enabled ? 'Active' : 'Paused',
  });
  const saveNew = async ({ enabled, ...values }) => {
    const saved = await addEventDefinition({ ...values, status: enabled ? 'Active' : 'Paused' });
    if (saved) setAdding(false);
    return saved;
  };
  const applicationSources = apps.map((app) => app.source);
  const applicationNames = apps.map((app) => app.name);
  const appCode = (name) => name === 'PM' || name === 'Project Management' ? 'PROJECT' : name;
  const editFields = [
    { key: 'type', label: 'Event type', required: true, fullWidth: true },
    { key: 'source', label: 'Source', type: 'select', options: applicationSources },
    { key: 'destination', label: 'Destination', type: 'select', options: applicationNames },
    { key: 'enabled', label: 'Enabled', type: 'toggle' },
  ];
  const newFields = [...editFields, { key: 'description', label: 'Description', fullWidth: true }];
  const columns = [
    { key: 'type', label: 'Event Type', primary: true, className: 'font-medium text-ink' },
    { key: 'source', label: 'Source', render: (r) => <SourceTag source={r.source} /> },
    { key: 'destination', label: 'Destination', render: (r) => <span className="flex items-center gap-1.5 text-slate-600"><ArrowRight size={13} className="text-icon-default" />{r.destination}</span> },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'last', label: 'Last triggered', priority: 'low', className: 'tabular-nums text-slate-500' },
    { key: 'count', label: 'Events', priority: 'low', className: 'tabular-nums' },
    { key: 'a', label: 'Action', render: (r) => (
      <RowActions actions={[
        { label: 'Edit', icon: Pencil, onClick: () => setEditing(r) },
        { label: r.status === 'Active' ? 'Pause' : 'Resume', icon: r.status === 'Active' ? Pause : Play, onClick: () => flip(r) },
      ]} />) },
  ];
  return (
    <>
      <PageHeader title="Event Management" description="Configure internal event routes between applications." crumbs={[{ label: 'Event Management' }]}
        actions={<Button variant="primary" icon={Plus} onClick={() => setAdding(true)}>Add event route</Button>} />
      {hubError && <Card className="mb-4 card-pad"><p role="alert" className="text-sm text-rose-700">{hubError}</p><Button className="mt-2" onClick={refreshHubData}>Retry loading</Button></Card>}
      <Card className="mb-5 card-pad">
        <div className="grid gap-3 sm:grid-cols-[1fr_180px_180px]">
          <SearchInput value={q} onChange={setQ} placeholder="Search event types or destinations" />
          <Select label="Source" value={source} onChange={setSource} options={['All sources', ...applicationSources]} />
          <Select label="Status" value={status} onChange={setStatus} options={['All statuses', 'Active', 'Paused']} />
        </div>
      </Card>
      <Card>
        <div data-no-reveal>
          <div className="p-2">{hubLoading ? <p className="p-6 text-center text-sm text-slate-500">Loading event routes…</p> : <DataTable key={definitionPagination.page} className="pagination-rows-enter" columns={columns} rows={definitionPagination.pageItems} empty="No event routes configured." />}</div>
          <Pagination pagination={definitionPagination} />
        </div>
      </Card>
      <h2 className="mb-3 mt-7 text-base font-semibold text-ink">Latest events</h2>
      <Card>
        <div data-no-reveal>
          <div className="p-2">{hubLoading ? <p className="p-6 text-center text-sm text-slate-500">Loading event history…</p> : <DataTable key={processedPagination.page} className="pagination-rows-enter" rows={processedPagination.pageItems} empty="No events have been received." columns={[
            { key: 'time', label: 'Time', priority: 'low', className: 'tabular-nums text-slate-500' }, { key: 'type', label: 'Event Type', primary: true, className: 'font-medium text-ink' },
            { key: 'source', label: 'Source', render: (r) => <SourceTag source={r.source} /> }, { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> }]} />}</div>
          <Pagination pagination={processedPagination} />
        </div>
      </Card>
        {editing && (
          <EntityFormModal
            title={`Edit ${editing.type}`}
            fields={editFields}
            initialValues={{ type: editing.type, source: editing.source, destination: editing.destination, enabled: editing.status === 'Active' }}
            validator={(values) => events.some((event) => event.id !== editing.id && event.source === values.source && event.type.toLowerCase() === values.type.trim().toLowerCase()) ? { type: 'This source already has a route for that event type' } : {}}
            onClose={() => setEditing(null)}
            onSave={saveEdit}
            successMessage="Event type updated"
          />
        )}
        {adding && (
          <EntityFormModal
            title="Add event route"
            fields={newFields}
            initialValues={{ type: '', source: applicationSources[0] || '', destination: applicationNames.find((name) => appCode(name) !== appCode(applicationSources[0])) || '', enabled: true, description: '' }}
            validator={(values) => appCode(values.source) === appCode(values.destination) ? { destination: 'Choose a different destination application' } : events.some((event) => event.source === values.source && event.type.toLowerCase() === values.type.trim().toLowerCase()) ? { type: 'This source already has a route for that event type' } : {}}
            onClose={() => setAdding(false)}
            onSave={saveNew}
            successMessage="Event route created"
          />
        )}
    </>
  );
}
