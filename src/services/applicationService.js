import { LayoutGrid, Phone, UserCheck, Users } from 'lucide-react';
import { apiUrl } from './apiUrl.js';

const APPLICATIONS_ENDPOINT = '/api/integrations/applications/';
const CSRF_ENDPOINT = '/api/csrf/';

export const APP_COLORS = {
  crm: { base: 'var(--app-crm)', light: 'var(--app-crm-light)', tint: 'var(--app-crm-tint)', deep: 'var(--app-crm-deep)' },
  hrm: { base: 'var(--app-hrm)', light: 'var(--app-hrm-light)', tint: 'var(--app-hrm-tint)', deep: 'var(--app-hrm-deep)' },
  dialer: { base: 'var(--app-dialer)', light: 'var(--app-dialer-light)', tint: 'var(--app-dialer-tint)', deep: 'var(--app-dialer-deep)' },
  pm: { base: 'var(--app-pm)', light: 'var(--app-pm-light)', tint: 'var(--app-pm-tint)', deep: 'var(--app-pm-deep)' },
  custom: { base: 'var(--app-crm)', light: 'var(--app-crm-light)', tint: 'var(--app-crm-tint)', deep: 'var(--app-crm-deep)' },
};

export const getAppColor = (appId) => APP_COLORS[appId] || APP_COLORS.crm;

const APPLICATION_PRESENTATION = {
  HRM: {
    id: 'hrm',
    name: 'HRM',
    source: 'HRM',
    colorKey: 'hrm',
    icon: UserCheck,
    color: 'var(--app-hrm)',
    tint: 'var(--app-hrm-tint)',
  },
  CRM: {
    id: 'crm',
    name: 'CRM',
    source: 'CRM',
    colorKey: 'crm',
    icon: Users,
    color: 'var(--app-crm)',
    tint: 'var(--app-crm-tint)',
  },
  PROJECT: {
    id: 'pm',
    name: 'Project Management',
    source: 'PM',
    colorKey: 'pm',
    icon: LayoutGrid,
    color: 'var(--app-pm)',
    tint: 'var(--app-pm-tint)',
  },
  DIALER: {
    id: 'dialer',
    name: 'Dialer',
    source: 'Dialer',
    colorKey: 'dialer',
    icon: Phone,
    color: 'var(--app-dialer)',
    tint: 'var(--app-dialer-tint)',
  },
};

const APPLICATION_ORDER = ['crm', 'hrm', 'dialer', 'pm'];
const APPLICATION_ORDER_INDEX = Object.fromEntries(APPLICATION_ORDER.map((id, index) => [id, index]));

const STATUS_PRESENTATION = {
  CONNECTED: { key: 'connected', label: 'Connected', tone: 'green' },
  PENDING: { key: 'pending', label: 'Pending / Not configured', tone: 'amber' },
  DISCONNECTED: { key: 'disconnected', label: 'Disconnected', tone: 'slate' },
  ERROR: { key: 'error', label: 'Error', tone: 'red' },
};

const AUTH_TYPE_LABELS = {
  NONE: 'No Authentication',
  API_KEY: 'API Key',
  BASIC: 'Basic Authentication',
  BEARER: 'Bearer Token',
  OAUTH2: 'OAuth 2.0',
};

export const APPLICATION_STATUS_META = {
  ...Object.fromEntries(Object.values(STATUS_PRESENTATION).map((status) => [status.key, status])),
  unavailable: { key: 'unavailable', label: 'Unavailable', tone: 'slate' },
};

export function getApplicationStatus(app) {
  return APPLICATION_STATUS_META[STATUS_PRESENTATION[app.backendStatus]?.key] || APPLICATION_STATUS_META.unavailable;
}

export function adaptApplication(record) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    throw new Error('The applications API returned an invalid application record.');
  }

  const backendId = Number(record.id);
  if (!Number.isInteger(backendId) || backendId < 1) {
    throw new Error(`The applications API returned an invalid ID for ${record.name}.`);
  }

  const isDefaultApplication = Boolean(APPLICATION_PRESENTATION[record.name]);
  const presentation = APPLICATION_PRESENTATION[record.name]
    || APPLICATION_PRESENTATION[record.application_type]
    || {
      id: `application-${backendId}`,
      name: record.name,
      source: record.name,
      colorKey: 'custom',
      icon: LayoutGrid,
      color: APP_COLORS.custom.base,
      tint: APP_COLORS.custom.tint,
    };

  if (typeof record.status !== 'string' || !STATUS_PRESENTATION[record.status]) {
    throw new Error(`The applications API returned an unsupported status for ${record.name}.`);
  }

  if (record.base_url !== null && record.base_url !== undefined && typeof record.base_url !== 'string') {
    throw new Error(`The applications API returned an invalid base URL for ${record.name}.`);
  }

  const status = STATUS_PRESENTATION[record.status];
  const baseUrl = record.base_url || '';
  const authType = typeof record.auth_type === 'string' ? record.auth_type : '';
  const requestTimeoutMs = Number.isInteger(record.request_timeout_ms) ? record.request_timeout_ms : null;
  const credentialPresence = record.credential_presence && typeof record.credential_presence === 'object'
    ? record.credential_presence
    : {};

  return {
    ...presentation,
    id: isDefaultApplication ? presentation.id : `application-${backendId}`,
    name: isDefaultApplication ? presentation.name : record.name,
    source: isDefaultApplication ? presentation.source : record.name,
    backendId,
    applicationType: record.application_type || record.name,
    applicationTypeLabel: record.application_type
      ? (APPLICATION_PRESENTATION[record.application_type]?.name || 'Custom')
      : 'Custom',
    readOnly: true,
    backendStatus: record.status,
    status: status.label,
    statusLabel: status.label,
    connection: status.key,
    baseUrl,
    authType,
    authTypeLabel: AUTH_TYPE_LABELS[authType] || 'Unavailable',
    requestTimeoutMs,
    credentialPresence,
    description: typeof record.description === 'string' ? record.description : '',
    createdAt: record.created_at ?? null,
    updatedAt: record.updated_at ?? null,
    uptime: null,
    version: null,
    eventsToday: null,
    api: null,
    db: null,
    apiStatus: null,
    dbStatus: null,
    apiLatencyMs: null,
    dbLatencyMs: null,
    latency: null,
    lastSyncAt: null,
    config: {
      baseUrl,
      apiKeyMasked: '',
      authType,
      requestTimeoutMs,
      syncInterval: null,
      timeoutMs: requestTimeoutMs,
      webhookEnabled: null,
    },
  };
}

export async function fetchApplications({ signal } = {}) {
  let response;
  try {
    response = await fetch(apiUrl(APPLICATIONS_ENDPOINT), {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
      signal,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error(`Unable to reach the applications API: ${error.message}`);
  }

  if (!response.ok) {
    throw new Error(`Unable to load applications (HTTP ${response.status}).`);
  }

  let records;
  try {
    records = await response.json();
  } catch {
    throw new Error('The applications API returned invalid JSON.');
  }

  if (!Array.isArray(records)) {
    throw new Error('The applications API response must be a list.');
  }

  return records
    .map(adaptApplication)
    .sort((left, right) => {
      const leftOrder = APPLICATION_ORDER_INDEX[left.id] ?? APPLICATION_ORDER.length;
      const rightOrder = APPLICATION_ORDER_INDEX[right.id] ?? APPLICATION_ORDER.length;
      return leftOrder - rightOrder || left.name.localeCompare(right.name);
    });
}

async function getCsrfToken() {
  let response;
  try {
    response = await fetch(apiUrl(CSRF_ENDPOINT), {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
  } catch (error) {
    throw new Error(`Unable to obtain a CSRF token from Django: ${error.message}`);
  }

  if (!response.ok) {
    throw new Error(`Unable to obtain a CSRF token from Django (HTTP ${response.status}).`);
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error('The Django CSRF endpoint returned invalid JSON.');
  }
  if (!payload || typeof payload.csrfToken !== 'string' || !payload.csrfToken) {
    throw new Error('The Django CSRF endpoint did not return a token.');
  }
  return payload.csrfToken;
}

function getErrorMessage(payload, status) {
  if (status === 403) {
    const detail = typeof payload?.detail === 'string' ? ` ${payload.detail}` : '';
    return `Django denied this application change. Check that your account has the required application permission.${detail}`;
  }
  if (typeof payload?.detail === 'string') return payload.detail;
  if (payload && typeof payload === 'object') {
    const messages = Object.values(payload).flatMap((value) => Array.isArray(value) ? value : [value]);
    const message = messages.find((value) => typeof value === 'string');
    if (message) return message;
  }
  return `Unable to complete the application request (HTTP ${status}).`;
}

async function writeApplication(method, path, body) {
  const csrfToken = await getCsrfToken();

  let response;
  try {
    response = await fetch(apiUrl(path), {
      method,
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        'X-CSRFToken': csrfToken,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch (error) {
    throw new Error(`Unable to reach the Django applications API: ${error.message}`);
  }

  let payload = null;
  if (response.status !== 204) {
    try {
      payload = await response.json();
    } catch {
      if (response.ok) throw new Error('The applications API returned invalid JSON.');
    }
  }

  if (!response.ok) {
    throw new Error(getErrorMessage(payload, response.status));
  }
  return payload;
}

export function saveApplicationConfiguration(backendId, configuration) {
  return writeApplication('PATCH', `${APPLICATIONS_ENDPOINT}${backendId}/`, configuration);
}

export function createApplication(application) {
  return writeApplication('POST', APPLICATIONS_ENDPOINT, application);
}

export function updateApplication(backendId, application) {
  return writeApplication('PATCH', `${APPLICATIONS_ENDPOINT}${backendId}/`, application);
}

export function deleteApplication(backendId) {
  return writeApplication('DELETE', `${APPLICATIONS_ENDPOINT}${backendId}/`);
}
