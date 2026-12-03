
import { get, put, request } from './client';

// Retrieve the authenticated user's profile.
export const getUserProfile = (options = {}) =>
    get('/users/me', options);

// Update the authenticated user's profile.
export const updateUserProfile = (profile, options = {}) =>
    put('/users/me', profile, options);

// Change the authenticated user's password.
export const changeUserPassword = (passwords, options = {}) =>
    put('/users/me/password', passwords, options);

// Permanently delete the authenticated user's account.
export const deleteUserAccount = (confirmation, options = {}) =>
    request('/users/me', {
        ...options,
        method: 'DELETE',
        body: confirmation
    });
