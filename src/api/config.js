// API configuration for StackUnderflow.
//
// Development:
//   http://localhost:5248/api
//
// Production:
//   /api (same-origin through Nginx and Cloudflare)
//
// Optional override:
//   REACT_APP_API_MODE=local
//   REACT_APP_API_MODE=web

export const API_MODE =
  process.env.REACT_APP_API_MODE ||
  (process.env.NODE_ENV === 'production'
    ? 'web'
    : 'local');

export const API_URLS = {
  local: 'http://localhost:5248/api',
  web: '/api',
};

if (!API_URLS[API_MODE]) {
  throw new Error(
    `Unknown API_MODE "${API_MODE}". Use one of: ${Object.keys(API_URLS).join(', ')}`
  );
}

export const API_BASE_URL = API_URLS[API_MODE];

// Maximum request duration in milliseconds.
export const REQUEST_TIMEOUT_MS = 10000;
