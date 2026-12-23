import { useEffect, useMemo, useState } from 'react';
import { useHub } from '../context/HubContext.jsx';
import { saveApplicationConfiguration } from '../services/applicationService.js';
import { Button, Modal } from './ui.jsx';

const CREDENTIAL_FIELDS = [
  { key: 'apiKey', apiKey: 'api_key', label: 'API key' },
  { key: 'clientId', apiKey: 'client_id', label: 'Client ID' },
  { key: 'clientSecret', apiKey: 'client_secret', label: 'Client secret' },
  { key: 'accessToken', apiKey: 'access_token', label: 'Access token' },
  { key: 'refreshToken', apiKey: 'refresh_token', label: 'Refresh token' },
];

const AUTH_TYPES = [
  ['NONE', 'No Authentication'],
  ['API_KEY', 'API Key'],
  ['BASIC', 'Basic Authentication'],
  ['BEARER', 'Bearer Token'],
  ['OAUTH2', 'OAuth 2.0'],
];

function createForm(app) {
  return {
    baseUrl: app.baseUrl || '',
    authType: app.authType || 'NONE',
    requestTimeoutMs: String(app.requestTimeoutMs ?? 5000),
    apiKey: '',
    clientId: '',
    clientSecret: '',
    accessToken: '',
    refreshToken: '',
  };
}

function validateForm(form) {
  const errors = {};
  if (!form.baseUrl.trim()) {
    errors.baseUrl = 'API base URL is required.';
  } else {
    try {
      const url = new URL(form.baseUrl);
      if (!['http:', 'https:'].includes(url.protocol) || !url.hostname || url.username || url.password) {
        errors.baseUrl = 'Enter an absolute HTTP or HTTPS URL without embedded credentials.';
      }
    } catch {
      errors.baseUrl = 'Enter an absolute HTTP or HTTPS URL.';
    }
  }

  const timeout = Number(form.requestTimeoutMs);
  if (!Number.isInteger(timeout) || timeout < 500 || timeout > 30000) {
    errors.requestTimeoutMs = 'Timeout must be between 500 and 30000 milliseconds.';
  }
  return errors;
}

export default function ConfigurationModal({ app, onClose }) {
  const { toast, refreshApplications } = useHub();
  const [form, setForm] = useState(() => createForm(app));
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [confirmClose, setConfirmClose] = useState(false);

  useEffect(() => {
    setForm(createForm(app));
    setSubmitError('');
  }, [app.id, app.backendId, app.baseUrl, app.authType, app.requestTimeoutMs, app.credentialPresence]);

  const errors = useMemo(() => validateForm(form), [form]);
  const invalid = Object.keys(errors).length > 0;
  const dirty = JSON.stringify(form) !== JSON.stringify(createForm(app));

  const requestClose = () => {
    if (dirty) setConfirmClose(true);
    else onClose();
  };

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setSubmitError('');
  };

  const save = async () => {
    if (invalid || !dirty || saving) return;
    setSaving(true);
    setSubmitError('');

    const configuration = {
      base_url: form.baseUrl.trim(),
      auth_type: form.authType,
      request_timeout_ms: Number(form.requestTimeoutMs),
    };
    CREDENTIAL_FIELDS.forEach(({ key, apiKey }) => {
      if (form[key]) configuration[apiKey] = form[key];
    });

    try {
      await saveApplicationConfiguration(app.backendId, configuration);
      const refreshed = await refreshApplications();
      if (!refreshed) {
        toast('Configuration was saved, but the application list could not be refreshed.', 'error');
        onClose();
        return;
      }
      toast(`${app.name} configuration saved securely on the backend.`, 'success');
      onClose();
    } catch (error) {
      setSubmitError(error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Modal
        title={`Edit ${app.name} API configuration`}
        onClose={requestClose}
        footer={(
          <>
            <Button onClick={requestClose}>Cancel</Button>
            <Button variant="primary" loading={saving} disabled={invalid || !dirty || saving} onClick={save}>Save configuration</Button>
          </>
        )}
      >
        <div className="space-y-4">
          <div>
            <label className="label" htmlFor={`base-url-${app.id}`}>API base URL</label>
            <input id={`base-url-${app.id}`} className="input" type="url" autoComplete="url" value={form.baseUrl} onChange={(e) => update('baseUrl', e.target.value)} aria-invalid={Boolean(errors.baseUrl)} />
            {errors.baseUrl && <p className="mt-1 text-xs text-rose-600">{errors.baseUrl}</p>}
          </div>

          <div>
            <label className="label" htmlFor={`auth-type-${app.id}`}>Authentication type</label>
            <select id={`auth-type-${app.id}`} className="input" value={form.authType} onChange={(e) => update('authType', e.target.value)}>
              {AUTH_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            <p className="mt-1 text-xs text-slate-500">Provider-specific credential requirements will be set after the API documentation is available.</p>
          </div>

          {CREDENTIAL_FIELDS.map(({ key, apiKey, label }) => (
            <div key={key}>
              <label className="label" htmlFor={`${key}-${app.id}`}>{label}</label>
              <input
                id={`${key}-${app.id}`}
                className="input"
                type="password"
                autoComplete="new-password"
                value={form[key]}
                placeholder={app.credentialPresence?.[apiKey] ? 'Stored securely; leave blank to keep current' : 'Not configured'}
                onChange={(e) => update(key, e.target.value)}
              />
            </div>
          ))}

          <div>
            <label className="label" htmlFor={`request-timeout-${app.id}`}>Request timeout (milliseconds)</label>
            <input
              id={`request-timeout-${app.id}`}
              className="input"
              type="number"
              min="500"
              max="30000"
              step="1"
              value={form.requestTimeoutMs}
              onChange={(e) => update('requestTimeoutMs', e.target.value)}
              aria-invalid={Boolean(errors.requestTimeoutMs)}
            />
            {errors.requestTimeoutMs && <p className="mt-1 text-xs text-rose-600">{errors.requestTimeoutMs}</p>}
          </div>

          <p className="text-xs text-slate-500">Saving updates Django configuration only. No external application API is called.</p>
          {submitError && <p className="text-sm text-rose-700" role="alert">{submitError}</p>}
        </div>
      </Modal>

      {confirmClose && (
        <Modal
          title="Discard unsaved changes?"
          onClose={() => setConfirmClose(false)}
          footer={(
            <>
              <Button onClick={() => setConfirmClose(false)}>Keep editing</Button>
              <Button variant="danger" onClick={() => { setConfirmClose(false); onClose(); }}>Discard</Button>
            </>
          )}
        >
          <p className="text-sm text-slate-600">Your configuration changes have not been saved.</p>
        </Modal>
      )}
    </>
  );
}
