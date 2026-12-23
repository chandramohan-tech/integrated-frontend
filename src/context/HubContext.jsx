import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import useNow from '../hooks/useNow.js';
import { fetchApplications } from '../services/applicationService.js';
import {
  createEventDefinition,
  createMapping,
  createWebhook as createWebhookRequest,
  deleteMapping as deleteMappingRequest,
  deleteWebhook as deleteWebhookRequest,
  getApiCatalog,
  getEvents,
  getEventDefinitions,
  getLogs,
  getMappings,
  getMonitoringSummary,
  getWebhooks,
  listFrom,
  retryEvent as retryEventRequest,
  testWebhook as testWebhookRequest,
  updateEventDefinition as updateEventDefinitionRequest,
  updateMapping as updateMappingRequest,
  updateWebhook as updateWebhookRequest,
} from '../services/hubService.js';
import { useAuth } from './AuthContext.jsx';
import { APPLICATION_PERMISSIONS as PERM } from '../constants/permissions.js';

const HubContext = createContext(null);
export const useHub = () => useContext(HubContext);

const APP_NAMES = {
  HRM: 'HRM',
  CRM: 'CRM',
  PROJECT: 'Project Management',
  DIALER: 'Dialer',
};
const APP_CODES = {
  HRM: 'HRM',
  CRM: 'CRM',
  PM: 'PROJECT',
  'Project Management': 'PROJECT',
  Dialer: 'DIALER',
};
const displayApp = (name) => APP_NAMES[name] || name || 'Unavailable';
const displaySource = (name) => name === 'PROJECT' ? 'PM' : name;
const displayTime = (value) => value ? new Date(value).toLocaleTimeString('en-GB') : '—';

function adaptDefinition(record) {
  return {
    id: record.id,
    type: record.event_type,
    source: displaySource(record.source),
    destination: displayApp(record.destination),
    description: record.description,
    requiredFields: record.required_fields,
    status: record.status === 'ACTIVE' ? 'Active' : 'Paused',
    last: displayTime(record.last_triggered),
    count: record.event_count ?? 0,
  };
}

function adaptEvent(record) {
  const statusLabels = {
    PENDING: 'Pending',
    PROCESSING: 'Processing',
    PROCESSED: 'Processed',
    FAILED: 'Failed',
  };
  const states = {
    PENDING: 'pending',
    PROCESSING: 'processing',
    PROCESSED: 'resolved',
    FAILED: 'failed',
  };
  return {
    id: record.id,
    time: displayTime(record.created_at),
    type: record.event_type,
    source: displaySource(record.source),
    destination: displayApp(record.destination),
    status: statusLabels[record.status] || 'Unavailable',
    state: states[record.status] || 'unavailable',
    attempts: record.delivery_attempts ?? record.attempts,
    max: record.max,
    error: record.error || 'No error details were recorded.',
    payload: record.payload,
  };
}

function adaptWebhook(record) {
  return {
    id: record.id,
    name: record.name,
    source: displaySource(record.source),
    url: record.url,
    method: record.method,
    events: record.events || [],
    enabled: record.enabled,
    secretConfigured: record.secret_configured,
    token: record.token,
    inboundUrl: record.inbound_url,
    last: displayTime(record.last_delivery),
  };
}

function adaptMapping(record) {
  const key = String(record.id);
  return [key, {
    id: record.id,
    recordId: record.id,
    label: record.name,
    source: record.source,
    destination: record.destination,
    active: record.is_active,
    rows: (record.field_mappings || []).map((field, index) => ({
      id: `${record.id}-${index}`,
      src: field.src || field.source_field,
      dst: field.dst || field.destination_field,
      transform: field.transform || 'None',
      required: Boolean(field.required),
    })),
  }];
}

function adaptLog(record) {
  const statusLabels = { SUCCESS: 'Success', WARNING: 'Warning', FAILED: 'Failed' };
  return {
    id: record.id,
    time: record.time ? new Date(record.time).toLocaleString() : 'Unavailable',
    source: displaySource(record.source),
    type: record.type || 'Integration activity',
    destination: displayApp(record.destination),
    status: statusLabels[record.status] || 'Unavailable',
    message: record.message,
    latency: Number.isFinite(record.latency) ? record.latency : null,
    httpStatus: record.http_status,
  };
}

function adaptCatalog(record) {
  return {
    id: record.id,
    path: record.path,
    method: record.method,
    status: record.status,
    description: record.description,
    latency: record.latency,
    rate: record.rate,
    timeout: record.timeout,
    authentication: record.authentication,
    enabled: record.enabled,
  };
}

export function HubProvider({ children }) {
  const now = useNow();
  const { isAuthenticated, user } = useAuth();
  const [apps, setApps] = useState([]);
  const [appsLoading, setAppsLoading] = useState(true);
  const [appsError, setAppsError] = useState(null);
  const [hubLoading, setHubLoading] = useState(false);
  const [hubError, setHubError] = useState(null);
  const [failed, setFailed] = useState([]);
  const [recent, setRecent] = useState([]);
  const [logs, setLogs] = useState([]);
  const [notifications] = useState([]);
  const [webhooks, setWebhooks] = useState([]);
  const [apiEndpoints, setApiEndpoints] = useState([]);
  const [eventDefinitions, setEventDefinitions] = useState([]);
  const [mappingSets, setMappingSets] = useState({});
  const [mappingDirty, setMappingDirty] = useState({});
  const [monitoring, setMonitoring] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [lastUpdated, setLastUpdated] = useState('Unavailable');

  const toast = useCallback((message, type = 'success', options = {}) => {
    const id = Date.now() + Math.random();
    setToasts((current) => [...current, { id, message, type, action: options.action }]);
    setTimeout(() => setToasts((current) => current.filter((item) => item.id !== id)), options.duration || 3200);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);

  const refreshApplications = useCallback(async () => {
    setAppsLoading(true);
    setAppsError(null);
    try {
      setApps(await fetchApplications());
      return true;
    } catch (error) {
      setApps([]);
      setAppsError(error.message);
      return false;
    } finally {
      setAppsLoading(false);
    }
  }, []);

  const refreshHubData = useCallback(async () => {
    setHubLoading(true);
    setAppsLoading(true);
    setHubError(null);
    const requests = [
        fetchApplications(),
        getEventDefinitions(),
        getEvents(),
        getWebhooks(),
        getMappings(),
        getLogs(),
        getApiCatalog(),
        getMonitoringSummary(),
    ];
    const results = await Promise.allSettled(requests);
    const [
      applicationResult,
      definitionResult,
      eventResult,
      webhookResult,
      mappingResult,
      logResult,
      catalogResult,
      monitoringResult,
    ] = results;
    const errors = results
      .filter((result) => result.status === 'rejected')
      .map((result) => result.reason?.message || String(result.reason));

    if (applicationResult.status === 'fulfilled') {
      setApps(applicationResult.value);
      setAppsError(null);
    } else {
      setApps([]);
      setAppsError(applicationResult.reason?.message || String(applicationResult.reason));
    }
    if (definitionResult.status === 'fulfilled') {
      setEventDefinitions(listFrom(definitionResult.value).map(adaptDefinition));
    }
    if (eventResult.status === 'fulfilled') {
      const events = listFrom(eventResult.value).map(adaptEvent);
      setRecent(events);
      setFailed(events.filter((event) => event.state === 'failed'));
    }
    if (webhookResult.status === 'fulfilled') {
      setWebhooks(listFrom(webhookResult.value).map(adaptWebhook));
    }
    if (mappingResult.status === 'fulfilled') {
      setMappingSets(Object.fromEntries(listFrom(mappingResult.value).map(adaptMapping)));
    }
    if (logResult.status === 'fulfilled') {
      setLogs(listFrom(logResult.value).map(adaptLog));
    }
    if (catalogResult.status === 'fulfilled') {
      setApiEndpoints(listFrom(catalogResult.value).map(adaptCatalog));
    }
    if (monitoringResult.status === 'fulfilled') {
      setMonitoring(monitoringResult.value);
    }
    if (errors.length) {
      setHubError(`Some hub data failed to load: ${errors.join('; ')}`);
    } else {
      setLastUpdated(new Date().toLocaleTimeString('en-GB'));
    }
    setAppsLoading(false);
    setHubLoading(false);
    return errors.length === 0;
  }, []);

  useEffect(() => {
    if (isAuthenticated && user?.permissions?.includes(PERM.DASHBOARD_VIEW)) refreshHubData();
  }, [isAuthenticated, user?.permissions, refreshHubData]);

  const refresh = useCallback(async () => {
    const ok = await refreshHubData();
    if (ok) toast('Dashboard data refreshed');
  }, [refreshHubData, toast]);

  const retry = useCallback(async (event) => {
    if (event.state !== 'failed') return;
    setFailed((current) => current.map((item) => item.id === event.id ? { ...item, state: 'retrying' } : item));
    try {
      await retryEventRequest(event.id);
      await refreshHubData();
      toast('Retry queued. External destination processing is not configured.', 'info');
    } catch (error) {
      setFailed((current) => current.map((item) => item.id === event.id ? { ...item, state: 'failed' } : item));
      toast(error.message, 'error');
    }
  }, [refreshHubData, toast]);

  const retryAll = useCallback(async () => {
    const results = await Promise.allSettled(
      failed.filter((event) => event.state === 'failed').map((event) => retryEventRequest(event.id)),
    );
    const queued = results.filter((result) => result.status === 'fulfilled').length;
    await refreshHubData();
    if (queued) toast(`${queued} retry${queued === 1 ? '' : 'ies'} queued; external processing is not configured.`, 'info');
    if (queued < results.length) toast('One or more retries could not be queued.', 'error');
    if (!results.length) toast('No failed events to retry.', 'info');
  }, [failed, refreshHubData, toast]);

  const updateEventDefinition = useCallback(async (id, patch) => {
    const data = {};
    if ('type' in patch) data.event_type = patch.type;
    if ('source' in patch) data.source = APP_CODES[patch.source] || patch.source;
    if ('destination' in patch) data.destination = APP_CODES[patch.destination] || patch.destination;
    if ('status' in patch) data.status = patch.status === 'Active' ? 'ACTIVE' : 'PAUSED';
    if ('description' in patch) data.description = patch.description;
    if ('requiredFields' in patch) data.required_fields = patch.requiredFields;
    try {
      const updated = adaptDefinition(await updateEventDefinitionRequest(id, data));
      setEventDefinitions((items) => items.map((item) => item.id === id ? updated : item));
      return true;
    } catch (error) {
      toast(error.message, 'error');
      return false;
    }
  }, [toast]);

  const addEventDefinition = useCallback(async (definition) => {
    try {
      const created = await createEventDefinition({
        event_type: definition.type,
        source: APP_CODES[definition.source] || definition.source,
        destination: APP_CODES[definition.destination] || definition.destination,
        status: definition.status === 'Paused' ? 'PAUSED' : 'ACTIVE',
        description: definition.description || '',
        required_fields: definition.requiredFields || [],
      });
      setEventDefinitions((items) => [...items, adaptDefinition(created)]);
      return true;
    } catch (error) {
      toast(error.message, 'error');
      return false;
    }
  }, [toast]);

  const addWebhook = useCallback(async (webhook) => {
    try {
      const created = await createWebhookRequest({
        name: webhook.name,
        source: APP_CODES[webhook.source] || webhook.source,
        url: webhook.url,
        method: webhook.method,
        events: webhook.events,
        enabled: webhook.enabled,
        ...(webhook.signingSecret ? { signing_secret: webhook.signingSecret } : {}),
      });
      const record = adaptWebhook(created);
      setWebhooks((items) => [record, ...items]);
      return { ...record, signingSecretOnce: created.signing_secret_once };
    } catch (error) {
      toast(error.message, 'error');
      return null;
    }
  }, [toast]);

  const updateWebhook = useCallback(async (id, patch) => {
    const data = {};
    if ('name' in patch) data.name = patch.name;
    if ('url' in patch) data.url = patch.url;
    if ('method' in patch) data.method = patch.method;
    if ('events' in patch) data.events = patch.events;
    if ('enabled' in patch) data.enabled = patch.enabled;
    try {
      const updated = adaptWebhook(await updateWebhookRequest(id, data));
      setWebhooks((items) => items.map((item) => item.id === id ? updated : item));
      return updated;
    } catch (error) {
      toast(error.message, 'error');
      return null;
    }
  }, [toast]);

  const deleteWebhook = useCallback(async (id) => {
    try {
      await deleteWebhookRequest(id);
      setWebhooks((items) => items.filter((item) => item.id !== id));
    } catch (error) {
      toast(error.message, 'error');
    }
  }, [toast]);

  const simulateWebhook = useCallback(async (id) => {
    try {
      const result = await testWebhookRequest(id);
      await refreshHubData();
      toast(result.detail, 'info');
    } catch (error) {
      toast(error.message, 'error');
    }
  }, [refreshHubData, toast]);

  const updateApiEndpoint = useCallback(() => {
    toast('API routes are a read-only catalog; runtime rate limits and latency are unavailable.', 'info');
  }, [toast]);
  const deleteApiEndpoint = updateApiEndpoint;

  const updateMappingRows = useCallback((key, rows) => {
    setMappingSets((sets) => ({ ...sets, [key]: { ...sets[key], rows } }));
  }, []);
  const markMappingDirty = useCallback((key) => {
    setMappingDirty((dirty) => ({ ...dirty, [key]: true }));
  }, []);
  const saveMapping = useCallback(async (key) => {
    const mapping = mappingSets[key];
    if (!mapping) return false;
    const data = {
      name: mapping.label,
      source: APP_CODES[mapping.source] || mapping.source,
      destination: APP_CODES[mapping.destination] || mapping.destination,
      is_active: mapping.active !== false,
      field_mappings: mapping.rows.map(({ src, dst, transform, required }) => ({
        src,
        dst,
        transform,
        ...(required ? { required: true } : {}),
      })),
    };
    try {
      const saved = mapping.recordId
        ? await updateMappingRequest(mapping.recordId, data)
        : await createMapping(data);
      const [savedKey, adapted] = adaptMapping(saved);
      setMappingSets((sets) => {
        const next = { ...sets };
        if (key !== savedKey) delete next[key];
        next[savedKey] = adapted;
        return next;
      });
      setMappingDirty((dirty) => {
        const next = { ...dirty, [savedKey]: false };
        if (key !== savedKey) delete next[key];
        return next;
      });
      return true;
    } catch (error) {
      toast(error.message, 'error');
      return false;
    }
  }, [mappingSets, toast]);

  const createMappingSet = useCallback(async ({ name, source, destination }) => {
    try {
      const created = await createMapping({
        name,
        source: APP_CODES[source] || source,
        destination: APP_CODES[destination] || destination,
        field_mappings: [],
        is_active: true,
      });
      const [key, mapping] = adaptMapping(created);
      setMappingSets((sets) => ({ ...sets, [key]: mapping }));
      return key;
    } catch (error) {
      toast(error.message, 'error');
      return null;
    }
  }, [toast]);

  const deleteMapping = useCallback(async (key) => {
    const mapping = mappingSets[key];
    if (!mapping?.recordId) return;
    try {
      await deleteMappingRequest(mapping.recordId);
      setMappingSets((sets) => {
        const next = { ...sets };
        delete next[key];
        return next;
      });
      setMappingDirty((dirty) => {
        const next = { ...dirty };
        delete next[key];
        return next;
      });
    } catch (error) {
      toast(error.message, 'error');
    }
  }, [mappingSets, toast]);

  const unavailableAction = useCallback(() => {
    toast('External connection, disconnect, and synchronization actions are not configured.', 'info');
  }, [toast]);
  const setNotifications = useCallback(() => {}, []);
  const setLiveFeed = useCallback(() => {}, []);

  const value = useMemo(() => ({
    apps, appsLoading, appsError, hubLoading, hubError, refreshApplications, refreshHubData, now,
    failed, recent, logs, notifications, setNotifications, webhooks, addWebhook, updateWebhook, deleteWebhook, simulateWebhook,
    apiEndpoints, updateApiEndpoint, deleteApiEndpoint, eventDefinitions, addEventDefinition, updateEventDefinition,
    mappingSets, mappingDirty, updateMappingRows, markMappingDirty, saveMapping, createMappingSet, deleteMapping,
    monitoring, toasts, toast, dismissToast, retry, retryAll, lastUpdated, refresh,
    disconnectApp: unavailableAction, reconnectApp: unavailableAction,
    updateAppConfig: unavailableAction, syncNow: unavailableAction, liveFeed: false, setLiveFeed,
  }), [
    apps, appsLoading, appsError, hubLoading, hubError, refreshApplications, refreshHubData, now, failed, recent, logs,
    notifications, setNotifications, webhooks, addWebhook, updateWebhook, deleteWebhook, simulateWebhook,
    apiEndpoints, updateApiEndpoint, deleteApiEndpoint, eventDefinitions, addEventDefinition, updateEventDefinition,
    mappingSets, mappingDirty, updateMappingRows,
    markMappingDirty, saveMapping, createMappingSet, deleteMapping, monitoring, toasts, toast, dismissToast,
    retry, retryAll, lastUpdated, refresh, unavailableAction, setLiveFeed,
  ]);

  return <HubContext.Provider value={value}>{children}</HubContext.Provider>;
}
