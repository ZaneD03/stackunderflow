// AI assistant (backend: /api/ai/...). The browser only talks to the
// ASP.NET backend; the AI model server is never contacted directly.

import { get, post, del, ApiError } from './client';
import { API_BASE_URL } from './config';
import { getToken } from './token';

// -> { enabled, available, provider, model, modelAvailable, isMock, message, suggestedQuestions }
export const getAiStatus = (options) => get('/ai/status', options);

// -> [{ name, description, page, readOnly, requiresConfirmation, availableInChat }]
export const getAiCapabilities = (options) => get('/ai/capabilities', options);

// -> [{ conversationId, title, createdAt, updatedAt }] newest first
export const getConversations = (options) => get('/ai/conversations', options);

// -> { conversationId, title, createdAt, updatedAt, messages: [{ messageId, role, content, createdAt }] }
export const getConversation = (conversationId, options) =>
  get(`/ai/conversations/${encodeURIComponent(conversationId)}`, options);

export const deleteConversation = (conversationId, options) =>
  del(`/ai/conversations/${encodeURIComponent(conversationId)}`, options);

// Confirm or cancel a change the assistant proposed.
// -> { status: 'completed' | 'rejected', message, conversationMessage }
export const confirmAiAction = (actionId, options) =>
  post(`/ai/actions/${encodeURIComponent(actionId)}/confirm`, undefined, options);

export const cancelAiAction = (actionId, options) =>
  post(`/ai/actions/${encodeURIComponent(actionId)}/cancel`, undefined, options);

// How long to wait for a whole answer. A CPU-only model can be slow,
// so this is much longer than the normal request timeout.
const CHAT_TIMEOUT_MS = 4 * 60 * 1000;

// Sends a message and streams the answer (Server-Sent Events over fetch,
// since EventSource can't send the Authorization header).
//
// onEvent(name, data) is called for each event:
//   'conversation' { conversationId, title, isNew }
//   'tool'         { tool }                 the assistant is looking something up
//   'delta'        { text }                 next piece of the answer
//   'action'       { actionId, description, ... }   a change waiting for confirmation
//   'done'         { conversationId, message, pendingActions, toolsUsed }
//   'error'        { code, message }        friendly message, safe to show
//
// Throws ApiError if the request itself is refused (signed out, rate
// limited, conversation not found, ...).
export async function streamChatMessage({ message, conversationId, onEvent, signal }) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CHAT_TIMEOUT_MS);
  const abort = () => controller.abort();
  signal?.addEventListener('abort', abort, { once: true });

  const headers = { 'Content-Type': 'application/json', Accept: 'text/event-stream' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    let response;
    try {
      response = await fetch(`${API_BASE_URL}/ai/chat/stream`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ message, conversationId: conversationId ?? null }),
        signal: controller.signal,
      });
    } catch (err) {
      if (err.name === 'AbortError') {
        throw new ApiError(signal?.aborted ? 'Request cancelled' : 'The assistant took too long to answer.', 0);
      }
      throw new ApiError('Could not reach the server', 0);
    }

    if (!response.ok) {
      let data = null;
      try { data = await response.json(); } catch { /* not JSON */ }
      const message = response.status === 429
        ? 'You are sending messages too quickly. Please wait a moment.'
        : data?.message || data?.title || `Request failed (${response.status})`;
      throw new ApiError(message, response.status, data);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    for (;;) {
      let chunk;
      try {
        chunk = await reader.read();
      } catch (err) {
        throw new ApiError(
          err.name === 'AbortError' && !signal?.aborted
            ? 'The assistant took too long to answer.'
            : 'The connection was interrupted.',
          0);
      }

      if (chunk.done) break;
      buffer += decoder.decode(chunk.value, { stream: true });

      let boundary;
      while ((boundary = buffer.indexOf('\n\n')) !== -1) {
        const block = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        dispatchEvent(block, onEvent);
      }
    }

    if (buffer.trim()) dispatchEvent(buffer, onEvent);
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abort);
  }
}

function dispatchEvent(block, onEvent) {
  let name = 'message';
  const data = [];
  for (const line of block.split('\n')) {
    if (line.startsWith('event:')) name = line.slice(6).trim();
    else if (line.startsWith('data:')) data.push(line.slice(5).trimStart());
  }
  if (!data.length) return;
  try {
    onEvent(name, JSON.parse(data.join('\n')));
  } catch {
    // Ignore a malformed event rather than breaking the whole answer.
  }
}
