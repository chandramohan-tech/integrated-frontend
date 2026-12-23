import { apiUrl } from './apiUrl.js';

const CSRF_ENDPOINT = '/api/csrf/';

async function readJson(response, label) {
  if (response.status === 204) return null;
  let payload;
  try {
    payload = await response.json();
  } catch {
    if (response.ok) throw new Error(`${label} returned invalid JSON.`);
  }
  if (!response.ok) {
    const detail = payload?.detail || Object.values(payload || {}).flat().find((value) => typeof value === 'string');
    throw new Error(detail || `${label} failed (HTTP ${response.status}).`);
  }
  return payload;
}

async function csrfToken() {
  const response = await fetch(apiUrl(CSRF_ENDPOINT), {
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  const payload = await readJson(response, 'Django CSRF endpoint');
  if (typeof payload?.csrfToken !== 'string' || !payload.csrfToken) {
    throw new Error('Django did not return a CSRF token.');
  }
  return payload.csrfToken;
}

export async function apiRequest(path, { method = 'GET', body, signal } = {}) {
  const headers = { Accept: 'application/json' };
  const options = { method, credentials: 'include', headers, signal };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }
  if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
    headers['X-CSRFToken'] = await csrfToken();
  }
  let response;
  try {
    response = await fetch(apiUrl(path), options);
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error(`Unable to reach the Integration Hub API: ${error.message}`);
  }
  return readJson(response, path);
}

export function listFrom(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.results)) return payload.results;
  throw new Error('The Integration Hub API returned an invalid list.');
}

export const getEventDefinitions = () => apiRequest('/api/events/definitions/');
export const createEventDefinition = (data) => apiRequest('/api/events/definitions/', { method: 'POST', body: data });
export const updateEventDefinition = (id, data) => apiRequest(`/api/events/definitions/${id}/`, { method: 'PATCH', body: data });
export const getEvents = () => apiRequest('/api/events/events/');
export const retryEvent = (id) => apiRequest(`/api/events/events/${id}/retry/`, { method: 'POST', body: {} });

export const getWebhooks = () => apiRequest('/api/webhooks/endpoints/');
export const createWebhook = (data) => apiRequest('/api/webhooks/endpoints/', { method: 'POST', body: data });
export const updateWebhook = (id, data) => apiRequest(`/api/webhooks/endpoints/${id}/`, { method: 'PATCH', body: data });
export const deleteWebhook = (id) => apiRequest(`/api/webhooks/endpoints/${id}/`, { method: 'DELETE' });
export const testWebhook = (id) => apiRequest(`/api/webhooks/endpoints/${id}/test/`, { method: 'POST', body: {} });

export const getMappings = () => apiRequest('/api/events/mappings/');
export const createMapping = (data) => apiRequest('/api/events/mappings/', { method: 'POST', body: data });
export const updateMapping = (id, data) => apiRequest(`/api/events/mappings/${id}/`, { method: 'PATCH', body: data });
export const deleteMapping = (id) => apiRequest(`/api/events/mappings/${id}/`, { method: 'DELETE' });

export const getLogs = () => apiRequest('/api/monitoring/logs/');
export const getMonitoringSummary = () => apiRequest('/api/monitoring/summary/');
export const getApiCatalog = () => apiRequest('/api/monitoring/api-catalog/');
export const getUsers = () => apiRequest('/api/auth/users/');
export const createUser = (data) => apiRequest('/api/auth/users/', { method: 'POST', body: data });
export const updateUserAccess = (id, data) => apiRequest(`/api/auth/users/${id}/`, { method: 'PATCH', body: data });
export const activateUser = (id) => apiRequest(`/api/auth/users/${id}/activate/`, { method: 'POST', body: {} });
export const deactivateUser = (id) => apiRequest(`/api/auth/users/${id}/deactivate/`, { method: 'POST', body: {} });
export const getRoles = () => apiRequest('/api/auth/roles/');
export const getPermissionCatalog = () => apiRequest('/api/auth/permissions/');
export const getRoleActivity = () => apiRequest('/api/auth/activity/');
