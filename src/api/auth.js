// Sign-in / sign-up / password reset.
// Used by: LandingPage (login), CreateAccount, ForgotPassword.
// Backed by the Users + Passwords tables.
// NOTE: these endpoints are not in the backend yet.
import { post } from './client';

// -> the signed-in user { userId, firstName, lastName, username, email }
export const login = (email, password, options) =>
  post('/auth/login', { email, password }, options);

// { firstName, lastName, username, email, password } -> the new user
export const register = (details, options) => post('/auth/register', details, options);

export const requestPasswordReset = (email, options) =>
  post('/auth/forgot-password', { email }, options);
