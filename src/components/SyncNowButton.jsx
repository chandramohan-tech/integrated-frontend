import { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useHub } from '../context/HubContext.jsx';
import { Button } from './ui.jsx';

export default function SyncNowButton({ app, size = 'sm', showLabel = false, className = '', variant = 'ghost', actionRef }) {
  const { syncNow, toast } = useHub();
  const [busy, setBusy] = useState(false);
  const timerRef = useRef(null);
  const disconnected = app.connection === 'disconnected';
  const readOnly = app.readOnly;

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const run = () => {
    if (busy || disconnected || readOnly) return;
    setBusy(true);
    timerRef.current = setTimeout(() => {
      syncNow(app.id);
      setBusy(false);
      if (!readOnly) toast(`${app.name} synced`, 'success');
    }, 1000);
  };

  useEffect(() => {
    if (!actionRef) return undefined;
    actionRef.current = run;
    return () => { if (actionRef.current === run) actionRef.current = null; };
  }, [actionRef, run]);

  return (
    <Button size={size} variant={variant} loading={busy} icon={RefreshCw} disabled={busy || disconnected || readOnly} title={readOnly ? 'Synchronization is unavailable in read-only mode' : disconnected ? 'Reconnect to sync' : 'Sync now'} aria-label={`Sync now for ${app.name}`} onClick={run}
      className={className}>
      {showLabel ? (busy ? 'Syncing...' : 'Sync now') : null}
    </Button>
  );
}
