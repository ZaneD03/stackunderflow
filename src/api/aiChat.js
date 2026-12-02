// AI_Chats table: message_id, user_id, message, date_created.
// Used by: the AI assistant chat widget on FinancialSummary.
// NOTE: these endpoints are not in the backend yet.
import { get, post, del } from './client';

export const getChatMessages = (userId, options) => get(`/users/${userId}/ai-chats`, options);

// -> the assistant's reply message
export const sendChatMessage = (userId, message, options) =>
  post(`/users/${userId}/ai-chats`, { message }, options);

export const clearChat = (userId, options) => del(`/users/${userId}/ai-chats`, options);
