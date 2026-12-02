// Small wrapper around fetch() that every api/* file uses.
// It handles the base URL, JSON bodies, query strings, timeouts and errors,
// so the resource files only have to say *what* they want.

import { API_BASE_URL, REQUEST_TIMEOUT_MS } from './config';

// Thrown for any failed request. `status` is the HTTP status code
// (0 when the server could not be reached at all).
export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

function buildUrl(path, query) {
  const url = new URL(API_BASE_URL + path);
  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, value);
      }
    });
  }
  return url.toString();
}

async function parseBody(response) {
  if (response.status === 204) return null;
  const text = await response.text();
  if (!text) return null;
  const type = response.headers.get('content-type') || '';
  if (type.includes('json')) {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }
  return text;
}

// request('/users', { method: 'POST', body: {...}, query: {...} })
export async function request(path, { method = 'GET', body, query, signal } = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  // Let a caller's signal (e.g. a useEffect cleanup) cancel the request too.
  if (signal) signal.addEventListener('abort', () => controller.abort());

  let response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new ApiError(signal?.aborted ? 'Request cancelled' : 'Request timed out', 0);
    }
    throw new ApiError('Could not reach the server', 0);
  } finally {
    clearTimeout(timeout);
  }

  const data = await parseBody(response);
  if (!response.ok) {
    // ASP.NET's Results.Problem() returns { title, detail }.
    const message = data?.detail || data?.title || data?.message || `Request failed (${response.status})`;
    throw new ApiError(message, response.status, data);
  }
  return data;
}

export const get = (path, options) => request(path, { ...options, method: 'GET' });
export const post = (path, body, options) => request(path, { ...options, method: 'POST', body });
export const put = (path, body, options) => request(path, { ...options, method: 'PUT', body });
export const del = (path, options) => request(path, { ...options, method: 'DELETE' });
