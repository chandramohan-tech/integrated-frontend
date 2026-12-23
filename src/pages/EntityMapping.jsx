import { useEffect, useState } from 'react';
import { ArrowDown, ArrowRight, Pencil, Plus, Trash2 } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Pagination from '../components/Pagination.jsx';
import { Button, Card, ConfirmDialog, Modal, RowActions, Select, Tabs } from '../components/ui.jsx';
import { useHub } from '../context/HubContext.jsx';
import usePagination from '../hooks/usePagination.js';

const TRANSFORMS = ['None', 'Trim', 'Lowercase', 'Uppercase', 'Number', 'ISO Date'];

export default function EntityMapping() {
  const { toast, apps, hubLoading, hubError, refreshHubData, mappingSets: sets, mappingDirty, updateMappingRows, markMappingDirty, saveMapping, createMappingSet, deleteMapping } = useHub();
  const [key, setKey] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [creating, setCreating] = useState(false);
  const [newSet, setNewSet] = useState({ name: '', source: '', destination: '' });
  const cur = sets[key];
  const rows = cur?.rows || [];
  const pagination = usePagination(rows, { key: 'mappingPage', resetKey: key });
  const dirty = Boolean(mappingDirty[key]);
  const update = (fn) => { updateMappingRows(key, fn(rows)); markMappingDirty(key); };
  const setKeys = Object.keys(sets);

  useEffect(() => {
    if (!key || !sets[key]) setKey(setKeys[0] || '');
  }, [key, setKeys.join('|')]);

  const switchMapping = (nextKey) => { setKey(nextKey); setEditingId(null); setDraft(null); };
  const startEdit = (row) => { setEditingId(row.id); setDraft({ src: row.src, dst: row.dst, transform: row.transform }); };
  const saveEdit = (row) => { update((rows) => rows.map((item) => item.id === row.id ? { ...item, ...draft } : item)); setEditingId(null); setDraft(null); toast('Mapping updated'); };
  const addSet = async (event) => {
    event.preventDefault();
    const createdKey = await createMappingSet(newSet);
    if (!createdKey) return;
    setKey(createdKey);
    setCreating(false);
    setNewSet({ name: '', source: '', destination: '' });
  };
  const save = async () => {
    if (await saveMapping(key)) toast(`${cur.label} mapping saved`);
  };
  const sourceCode = (name) => name === 'PM' || name === 'Project Management' ? 'PROJECT' : name;

  return (
    <>
      <PageHeader title="Entity Mapping" description="Map source fields to destination fields for each integration flow." crumbs={[{ label: 'Entity Mapping' }]}
        actions={<><Button icon={Plus} onClick={() => {
          setNewSet({ name: '', source: apps[0]?.source || '', destination: apps.find((app) => sourceCode(app.source) !== sourceCode(apps[0]?.source))?.name || '' });
          setCreating(true);
        }}>Create mapping set</Button><Button variant="primary" disabled={!dirty} onClick={save}>Save mapping</Button></>} />
      {hubError && <Card className="mb-4 card-pad"><p role="alert" className="text-sm text-rose-700">{hubError}</p><Button className="mt-2" onClick={refreshHubData}>Retry loading</Button></Card>}
      {hubLoading ? <Card className="card-pad text-sm text-slate-500">Loading mappings…</Card> : null}
      {setKeys.length > 0 && <div className="mb-5"><Tabs id="entity-mapping" label="Entity mapping" value={key} onChange={switchMapping} tabs={Object.entries(sets).map(([value, v]) => ({ value, label: v.label }))} /></div>}
      {!hubLoading && !cur && <Card className="card-pad text-sm text-slate-500">No mappings configured. Create a mapping set to define the source and destination fields.</Card>}
      {cur && <div key={key} id="entity-mapping-panel" role="tabpanel" aria-labelledby={`entity-mapping-tab-${key}`} tabIndex={0} data-no-reveal className="tab-panel">
      <Card className="card-pad">
        <div className="mb-3 hidden grid-cols-[1fr_24px_1fr_150px_40px] gap-3 px-1 text-xs font-medium text-slate-500 md:grid"><span>Source field</span><span /><span>Destination field</span><span>Transform</span><span /></div>
        <ul key={pagination.page} className="space-y-2.5 pagination-rows-enter" data-no-reveal>
          {pagination.pageItems.map((r) => (
            <li key={r.id} className="hub-row grid items-center gap-2 rounded-2xl bg-slate-50/70 p-3 md:grid-cols-[1fr_24px_1fr_150px_40px] md:gap-3">
              {editingId === r.id ? (
                <input aria-label={`Source for ${r.src || 'new mapping'}`} className="input" value={draft.src} onChange={(event) => setDraft((current) => ({ ...current, src: event.target.value }))} placeholder="source.field" />
              ) : <code className="truncate rounded-lg border border-strong bg-white px-3 py-2 text-[13px] font-medium text-ink" title={r.src}>{r.src}</code>}
              <ArrowDown size={16} className="mx-auto text-icon-default md:hidden" />
              <ArrowRight size={16} className="hidden text-icon-default md:block" />
              {editingId === r.id ? (
                <input aria-label={`Destination for ${draft.src || 'new mapping'}`} className="input" value={draft.dst} onChange={(event) => setDraft((current) => ({ ...current, dst: event.target.value }))} placeholder="destination.field" />
              ) : <code className="truncate rounded-lg border border-strong bg-white px-3 py-2 text-[13px] font-medium text-ink" title={r.dst}>{r.dst}</code>}
              {editingId === r.id ? (
                <Select label={`Transform for ${draft.src}`} value={draft.transform} onChange={(value) => setDraft((current) => ({ ...current, transform: value }))} options={TRANSFORMS} />
              ) : <Select label={`Transform for ${r.src}`} value={r.transform} onChange={(value) => update((rows) => rows.map((x) => (x.id === r.id ? { ...x, transform: value } : x)))} options={TRANSFORMS} />}
              {editingId === r.id ? (
                <div className="mapping-inline-actions">
                  <Button variant="primary" size="sm" className="mapping-inline-button" onClick={() => saveEdit(r)}>Save</Button>
                  <Button size="sm" className="mapping-inline-button" onClick={() => { setEditingId(null); setDraft(null); }}>Cancel</Button>
                </div>
              ) : (
                <RowActions actions={[
                  { label: 'Edit', icon: Pencil, onClick: () => startEdit(r) },
                  { label: 'Delete', icon: Trash2, danger: true, onClick: () => setDeleteTarget(r) },
                ]} />
              )}
            </li>
          ))}
          {rows.length === 0 && <li className="py-8 text-center text-sm text-text-secondary">No field mappings yet.</li>}
        </ul>
        <Button variant="primary" className="mt-4" icon={Plus} onClick={() => {
          const row = { id: `new-${Date.now()}`, src: '', dst: '', transform: 'None' };
          update((current) => [...current, row]);
          setEditingId(row.id);
          setDraft({ src: '', dst: '', transform: 'None' });
        }}>Add mapping</Button>
        <Button variant="danger" className="ml-2 mt-4" icon={Trash2} onClick={() => setDeleteTarget({ set: true })}>Delete mapping set</Button>
        <Pagination pagination={pagination} />
      </Card>
      </div>}
      {deleteTarget && (
        <ConfirmDialog
          title={deleteTarget.set ? 'Delete mapping set?' : 'Delete mapping?'}
          message={deleteTarget.set ? `Delete ${cur?.label}? This cannot be undone.` : `Delete the mapping from ${deleteTarget.src} to ${deleteTarget.dst}?`}
          confirmLabel={deleteTarget.set ? 'Delete mapping set' : 'Delete mapping'}
          onClose={() => setDeleteTarget(null)}
          onConfirm={() => {
            if (deleteTarget.set) {
              deleteMapping(key);
              setKey('');
            } else {
              update((current) => current.filter((row) => row.id !== deleteTarget.id));
              toast('Mapping removed', 'info');
            }
            setDeleteTarget(null);
          }}
        />
      )}
      {creating && (
        <Modal title="Create mapping set" onClose={() => setCreating(false)} footer={(
          <><Button type="button" onClick={() => setCreating(false)}>Cancel</Button><Button type="submit" form="mapping-set-form" variant="primary">Create set</Button></>
        )}>
          <form id="mapping-set-form" onSubmit={addSet} className="space-y-3">
            <div><label className="label" htmlFor="mapping-name">Name</label><input id="mapping-name" required className="input" value={newSet.name} onChange={(event) => setNewSet({ ...newSet, name: event.target.value })} /></div>
            <div><label className="label">Source application</label><Select label="Source application" value={newSet.source} onChange={(source) => setNewSet({ ...newSet, source })} options={apps.map((app) => app.source)} /></div>
            <div><label className="label">Destination application</label><Select label="Destination application" value={newSet.destination} onChange={(destination) => setNewSet({ ...newSet, destination })} options={apps.filter((app) => sourceCode(app.source) !== sourceCode(newSet.source)).map((app) => app.name)} /></div>
            <p className="text-xs text-slate-500">Field schemas are not available yet. Define field paths from the vendor documentation once provided.</p>
          </form>
        </Modal>
      )}
    </>
  );
}
