// Public backend health endpoint.

import { get } from './client';

// GET /api/health
// Returns: { status, message }

export const getHealth = (options = {}) =>
  get('/health', {
    ...options,
    auth: false,
  });