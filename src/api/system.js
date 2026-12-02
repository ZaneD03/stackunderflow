// Diagnostic endpoints that already exist in the backend (Program.cs).
import { get } from './client';

// GET /api/health -> { status, message }
export const getHealth = (options) => get('/health', options);

// GET /api/database-status -> { status, database, message }
export const getDatabaseStatus = (options) => get('/database-status', options);

// GET /api/database-tables -> ["AI_Chats", "Emergency_Funds", ...]
export const getDatabaseTables = (options) => get('/database-tables', options);

// GET /api/database-schema -> { TableName: [{ name, type, notNull, primaryKey }] }
export const getDatabaseSchema = (options) => get('/database-schema', options);
