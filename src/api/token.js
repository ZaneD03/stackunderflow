const TOKEN_KEY = 'stackunderflow_auth_token';

export function getToken() {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (typeof token !== 'string' || !token.trim()) {
    throw new Error('Invalid authentication token');
  }

  sessionStorage.setItem(TOKEN_KEY, token);
}

export function removeToken() {
  sessionStorage.removeItem(TOKEN_KEY);
}