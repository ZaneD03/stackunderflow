// Users table: user_id, first_name, last_name, username, email, date_created.
// Used by: MyAccount (profile), Dashboard ("Good morning, {firstName}").
import { get, put, del } from './client';

// GET /api/users (exists) -> [{ userId, firstName, lastName, username }]
export const getUsers = (options) => get('/users', options);

// The rest are not in the backend yet.
export const getUser = (userId, options) => get(`/users/${userId}`, options);

// { firstName, lastName, username, email }
export const updateUser = (userId, changes, options) => put(`/users/${userId}`, changes, options);

export const deleteUser = (userId, options) => del(`/users/${userId}`, options);
