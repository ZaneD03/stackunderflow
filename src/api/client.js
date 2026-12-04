
// Centralized API client for StackUnderflow.
// Handles HTTP requests, JWT authorization, JSON bodies,
// query parameters, timeouts, and API errors.

import { API_BASE_URL, REQUEST_TIMEOUT_MS } from './config';
import { getToken } from './token';

// Standard API error object.
export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

// Construct the complete API URL.
function buildUrl(path, query) {
  const url = new URL(
    API_BASE_URL + path,
    window.location.origin
  );

  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      if (
        value !== undefined &&
        value !== null &&
        value !== ''
      ) {
        url.searchParams.set(key, value);
      }
    });
  }

  return url.toString();
}

// Parse the response body.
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

// Centralized HTTP request function.
export async function request(
  path,
  {
    method = 'GET',
    body,
    query,
    signal,
    auth = true,
  } = {}
) {
  const controller = new AbortController();

  const timeout = setTimeout(
    () => controller.abort(),
    REQUEST_TIMEOUT_MS
  );

  const abortRequest = () => controller.abort();

  if (signal) {
    if (signal.aborted) {
      controller.abort();
    } else {
      signal.addEventListener('abort', abortRequest, {
        once: true,
      });
    }
  }

  // Configure HTTP request headers.
  const headers = {
    Accept: 'application/json',
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  // Automatically attach the JWT when available.
  if (auth) {
    const token = getToken();

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let response;
  let data;

  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      body:
        body !== undefined
          ? JSON.stringify(body)
          : undefined,
      signal: controller.signal,
    });

    data = await parseBody(response);
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new ApiError(
        signal?.aborted
          ? 'Request cancelled'
          : 'Request timed out',
        0
      );
    }

    throw new ApiError('Could not reach the server', 0);
  } finally {
    clearTimeout(timeout);

    if (signal) {
      signal.removeEventListener('abort', abortRequest);
    }
  }

  // Handle unsuccessful HTTP responses.
  if (!response.ok) {
  let message;

  if (response.status === 429) {
    message =
      'Too many requests. Please wait before trying again.';

    const retryAfter =
      response.headers.get('Retry-After');

    if (retryAfter) {
      const seconds = Number(retryAfter);

      if (Number.isFinite(seconds) && seconds > 0) {
        message =
          `Too many requests. Try again in ` +
          `${Math.ceil(seconds)} seconds.`;
      }
    }
  } else if (response.status >= 500) {
    message =
      'The server encountered an error. Please try again later.';
  } else {
    message =
      data?.message ||
      data?.detail ||
      data?.title ||
      `Request failed (${response.status})`;
  }

  throw new ApiError(
    message,
    response.status,
    data
  );
}

  return data;
}

// HTTP method helpers.
export const get = (path, options) =>
  request(path, {
    ...options,
    method: 'GET',
  });

export const post = (path, body, options) =>
  request(path, {
    ...options,
    method: 'POST',
    body,
  });

export const put = (path, body, options) =>
  request(path, {
    ...options,
    method: 'PUT',
    body,
  });

export const del = (path, options) =>
  request(path, {
    ...options,
    method: 'DELETE',
  });
