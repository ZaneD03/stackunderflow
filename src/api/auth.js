
import { get, post } from './client';

// Authenticate an existing user.
export const login = (email, password, options = {}) =>
  post(
    '/auth/login',
    { email, password },
    {
      ...options,
      auth: false,
    }
  );

// Register a new user.
export const register = (details, options = {}) =>
  post(
    '/auth/register',
    details,
    {
      ...options,
      auth: false,
    }
  );

// Retrieve the authenticated user's profile.
export const getCurrentUser = (options = {}) =>
  get('/auth/me', {
    ...options,
    auth: true,
  });

  // Revoke the current authenticated session.
export const logoutSession = (options = {}) =>
  post('/auth/logout', undefined, {
    ...options,
    auth: true,
  });