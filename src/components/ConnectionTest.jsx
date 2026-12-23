import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from './ui.jsx';

const UNAVAILABLE_MESSAGE = 'Connection testing is unavailable until a real authentication provider and documented test endpoint are implemented.';

export default function ConnectionTest({ app, size = 'sm', className = '', buttonClassName = '' }) {
  return (
    <div className={`inline-flex flex-col items-start ${className}`}>
      <Button size={size} variant="primary" icon={RefreshCw} disabled title={UNAVAILABLE_MESSAGE} aria-label={`Test connection for ${app.name}`} className={buttonClassName}>
        <span className="action-button-label">Test Connection</span>
      </Button>
      <div aria-live="polite" className="mt-2 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
        <AlertCircle size={14} />{UNAVAILABLE_MESSAGE}
      </div>
    </div>
  );
}
