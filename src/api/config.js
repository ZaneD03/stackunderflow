// API configuration.
//
// Change API_MODE to switch which backend every api/* function talks to:
//   'local' -> the ASP.NET backend running on your machine (dotnet run)
//   'web'   -> the hosted web API (placeholder URL for now, not live yet)
//
// You can also override it without editing this file by putting
//   REACT_APP_API_MODE=web
// in a .env file at the project root (restart `npm start` after changing it).

export const API_MODE = process.env.REACT_APP_API_MODE || 'local';

export const API_URLS = {
  // Matches the "http" profile in CS451-Backend/backend/Properties/launchSettings.json
  local: 'http://localhost:5248/api',
  // Dummy URI until the backend is deployed somewhere.
  web: 'https://api.stackunderflow.example.com/api',
};

if (!API_URLS[API_MODE]) {
  throw new Error(
    `Unknown API_MODE "${API_MODE}". Use one of: ${Object.keys(API_URLS).join(', ')}`
  );
}

export const API_BASE_URL = API_URLS[API_MODE];

// How long a request may take before it is aborted (milliseconds).
export const REQUEST_TIMEOUT_MS = 10000;
