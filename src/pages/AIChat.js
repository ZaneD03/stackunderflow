// AI assistant chat page (/ai-chat), opened from the Dashboard.
// Talks to the backend's /api/ai endpoints (see src/api/aiChat.js).
// Answers stream in as they are written; changes the assistant proposes
// are only saved when the user presses Confirm.

import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Alert, Badge, Button, Dropdown, Spinner } from 'react-bootstrap';

import AppHeader from '../components/header';
import { useAuth } from '../context/AuthContext';
import {
  cancelAiAction,
  confirmAiAction,
  deleteConversation,
  getAiStatus,
  getConversation,
  getConversations,
  streamChatMessage,
} from '../api/aiChat';

import './AIChat.css';

const FALLBACK_SUGGESTIONS = [
  'How is my budget looking this month?',
  'How close am I to my emergency savings goal?',
  'What are my biggest recurring expenses?',
  'What can I do on this website?',
];

// Shown while the assistant looks something up.
const TOOL_LABELS = {
  get_financial_summary: 'Reviewing your finances',
  get_budget_status: 'Checking your budget',
  get_recurring_expenses: 'Looking at your expenses',
  get_savings_goals: 'Looking at your savings goals',
  get_transaction_history: 'Reading your transactions',
  compare_monthly_activity: 'Comparing months',
  get_available_website_features: 'Checking website features',
  create_monthly_goal: 'Preparing a change',
  create_wishlist: 'Preparing a change',
};

const MAX_LENGTH = 2000;

let nextId = 1;
const localId = () => `local-${nextId++}`;

function formatTime(date) {
  return new Date(date).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

function formatDay(date) {
  return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// Renders **bold** from the model's replies; everything else stays plain text.
function RichText({ text }) {
  return text.split(/(\*\*[^*\n]+\*\*)/g).map((part, index) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4
      ? <strong key={index}>{part.slice(2, -2)}</strong>
      : <Fragment key={index}>{part}</Fragment>);
}

const fromServer = (message) => ({
  id: `m-${message.messageId}`,
  role: message.role,
  text: message.content,
  time: message.createdAt,
  actions: [],
});

export default function AIChat() {
  const { user, loading } = useAuth();
  const { pathname } = useLocation();
  if (loading || !user) return null;
  return <PersistentChat key={user.userId} pathname={pathname} />;
}

function PersistentChat({ pathname }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const full = pathname === '/ai-chat';
  const allowed = full || ['/dashboard', '/accounts', '/budget', '/financial-summary', '/my-account', '/settings', '/contact-us'].includes(pathname) || pathname.startsWith('/account/');
  const visible = allowed && (full || open);

  const [status, setStatus] = useState(null);
  const [statusError, setStatusError] = useState(false);
  const [conversations, setConversations] = useState([]);
  const [conversationId, setConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [waiting, setWaiting] = useState(false);
  const [toolLabel, setToolLabel] = useState('');
  const [loadingConversation, setLoadingConversation] = useState(false);

  const listEnd = useRef(null);
  const input = useRef(null);
  const abortRef = useRef(null);

  // ---------- Loading ----------

  const loadStatus = useCallback(async () => {
    setStatusError(false);
    try {
      setStatus(await getAiStatus());
    } catch {
      setStatusError(true);
    }
  }, []);

  const loadConversations = useCallback(async () => {
    try {
      setConversations(await getConversations());
    } catch {
      // The list is a convenience; chatting still works without it.
    }
  }, []);

  useEffect(() => {
    loadStatus();
    loadConversations();
    return () => abortRef.current?.abort();
  }, [loadStatus, loadConversations]);

  useEffect(() => {
    if (visible) {
      const container = listEnd.current?.parentElement;
      if (container) container.scrollTop = container.scrollHeight;
    }
  }, [messages, waiting, toolLabel, visible]);

  const updateMessage = (id, change) =>
    setMessages((previous) => previous.map((m) => (m.id === id ? { ...m, ...change(m) } : m)));

  // ---------- Sending ----------

  async function handleSend(text) {
    const message = text.trim();
    if (!message || waiting || abortRef.current || !canChat) return;

    const assistantId = localId();
    setMessages((previous) => [
      ...previous,
      { id: localId(), role: 'user', text: message, time: new Date(), actions: [] },
    ]);
    setDraft('');
    setWaiting(true);
    setToolLabel('');

    const controller = new AbortController();
    abortRef.current = controller;
    let started = false;
    let finished = false;

    const ensureAssistantBubble = () => {
      if (started) return;
      started = true;
      setMessages((previous) => [
        ...previous,
        { id: assistantId, role: 'assistant', text: '', time: new Date(), actions: [], streaming: true },
      ]);
    };

    const showError = (text) => {
      setMessages((previous) => [
        ...previous.filter((m) => !(m.id === assistantId && !m.text)),
        { id: localId(), role: 'error', text, time: new Date(), actions: [] },
      ]);
    };

    try {
      await streamChatMessage({
        message,
        conversationId,
        signal: controller.signal,
        onEvent: (name, data) => {
          if (controller.signal.aborted) return;
          switch (name) {
            case 'conversation':
              setConversationId(data.conversationId);
              break;
            case 'tool':
              setToolLabel(TOOL_LABELS[data.tool] || 'Looking that up');
              break;
            case 'delta':
              ensureAssistantBubble();
              setToolLabel('');
              updateMessage(assistantId, (m) => ({ text: m.text + data.text }));
              break;
            case 'done':
              finished = true;
              ensureAssistantBubble();
              updateMessage(assistantId, () => ({
                text: data.message.content,
                time: data.message.createdAt,
                streaming: false,
                actions: (data.pendingActions || []).map((a) => ({ ...a, state: 'pending' })),
              }));
              break;
            case 'error':
              finished = true;
              showError(data.message);
              break;
            default:
              break;
          }
        },
      });

      if (!finished && !controller.signal.aborted) {
        showError('The answer was cut off. Please try again.');
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        showError(err.message || 'Something went wrong. Please try again.');
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      if (!controller.signal.aborted) {
        setWaiting(false);
        setToolLabel('');
        input.current?.focus();
        loadConversations();
      }
    }
  }

  function handleKeyDown(event) {
    // Enter sends; Shift+Enter adds a new line.
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      handleSend(draft);
    }
  }

  // ---------- Proposed changes ----------

  async function handleAction(messageId, action, confirm) {
    const setState = (state, result) => updateMessage(messageId, (m) => ({
      actions: m.actions.map((a) => (a.actionId === action.actionId ? { ...a, state, result } : a)),
    }));

    setState('busy');
    try {
      const response = confirm
        ? await confirmAiAction(action.actionId)
        : await cancelAiAction(action.actionId);
      setState(confirm ? 'done' : 'cancelled', response.message);
    } catch (err) {
      setState('failed', err.data?.message || err.message || 'That change could not be made.');
    }
  }

  // ---------- Conversations ----------

  function startNewChat() {
    abortRef.current?.abort();
    abortRef.current = null;
    setWaiting(false);
    setToolLabel('');
    setConversationId(null);
    setMessages([]);
    setDraft('');
    input.current?.focus();
  }

  async function openConversation(id) {
    if (id === conversationId) return;
    abortRef.current?.abort();
    abortRef.current = null;
    setWaiting(false);
    setLoadingConversation(true);
    try {
      const conversation = await getConversation(id);
      setConversationId(conversation.conversationId);
      setMessages(conversation.messages.map(fromServer));
    } catch (err) {
      setMessages([{ id: localId(), role: 'error', text: err.message || 'Could not open that chat.', time: new Date(), actions: [] }]);
      loadConversations();
    } finally {
      setLoadingConversation(false);
    }
  }

  async function removeConversation() {
    if (!conversationId || !window.confirm('Delete this chat? This cannot be undone.')) return;
    try {
      await deleteConversation(conversationId);
    } catch {
      // Already gone; carry on.
    }
    startNewChat();
    loadConversations();
  }

  // ---------- Render ----------

  const firstName = user?.firstName || '';
  const available = status?.available === true;
  const canChat = available && !loadingConversation;
  const suggestions = status?.suggestedQuestions?.length ? status.suggestedQuestions.slice(0, 4) : FALLBACK_SUGGESTIONS;
  const showTyping = waiting && !messages.some((m) => m.streaming && m.text);

  return (
    <div className={full ? 'ai-chat-page' : 'ai-chat-page ai-chat-floating'} hidden={!allowed}>
      {full && <AppHeader />}
      {!full && <button type="button" className="ai-chat-launcher" aria-expanded={open} aria-controls="persistent-ai-chat" onClick={() => setOpen(value => !value)}>{open ? 'Minimize chat' : '✦ AI Chat'}</button>}
      <main id="persistent-ai-chat" className="ai-chat-main" hidden={!visible}>
        <div className="ai-chat-topbar">
          {full ? <Link to="/dashboard" className="ai-chat-back" onClick={() => setOpen(true)}>← Back to Dashboard</Link> : <Link to="/ai-chat" className="ai-chat-back">Full chat ↗</Link>}
          <div className="d-flex gap-2">
            {conversations.length > 0 && (
              <Dropdown align="end">
                <Dropdown.Toggle variant="outline-secondary" size="sm" id="ai-chat-history">
                  Past chats
                </Dropdown.Toggle>
                <Dropdown.Menu className="ai-chat-history-menu">
                  {conversations.map((c) => (
                    <Dropdown.Item
                      key={c.conversationId}
                      active={c.conversationId === conversationId}
                      disabled={waiting || loadingConversation}
                      onClick={() => openConversation(c.conversationId)}
                    >
                      <span className="ai-chat-history-title">{c.title}</span>
                      <small className="text-body-secondary">{formatDay(c.updatedAt)}</small>
                    </Dropdown.Item>
                  ))}
                </Dropdown.Menu>
              </Dropdown>
            )}
            {conversationId && (
              <Button variant="outline-danger" size="sm" onClick={removeConversation} disabled={waiting || loadingConversation}>
                Delete chat
              </Button>
            )}
            {messages.length > 0 && (
              <Button variant="outline-secondary" size="sm" onClick={startNewChat} disabled={waiting || loadingConversation}>
                New chat
              </Button>
            )}
          </div>
        </div>

        <section className="ai-chat-panel" aria-labelledby="ai-chat-title">
          <header className="ai-chat-header">
            <span className="ai-chat-avatar" aria-hidden="true">✦</span>
            <div className="flex-grow-1">
              <h1 id="ai-chat-title">
                AI Assistant
                {status?.isMock && <Badge bg="secondary" className="ms-2 align-middle ai-chat-demo-badge">Demo mode</Badge>}
              </h1>
              <p>Ask about your budget, savings, wishlists, and transactions.</p>
            </div>
          </header>

          {(statusError || (status && !available)) && (
            <Alert variant="warning" className="ai-chat-alert mb-0 d-flex justify-content-between align-items-center gap-2">
              <span>{statusError ? 'Could not check the AI assistant. Is the server running?' : status.message}</span>
              <Button size="sm" variant="outline-dark" onClick={loadStatus}>Check again</Button>
            </Alert>
          )}

          <div className="ai-chat-messages" role="log" aria-live="polite" aria-label="Conversation">
            {loadingConversation ? (
              <div className="m-auto"><Spinner animation="border" role="status"><span className="visually-hidden">Loading chat…</span></Spinner></div>
            ) : messages.length === 0 ? (
              <div className="ai-chat-empty">
                <h2>{firstName ? `Hi ${firstName}, how can I help?` : 'How can I help?'}</h2>
                <p>Try one of these to get started:</p>
                <div className="ai-chat-suggestions">
                  {suggestions.map((suggestion) => (
                    <button key={suggestion} type="button" onClick={() => handleSend(suggestion)} disabled={!canChat}>
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((message) => (
                (message.role !== 'assistant' || message.text || message.actions.length > 0) && (
                  <div key={message.id} className={`ai-chat-message ai-chat-${message.role}`}>
                    <span className="visually-hidden">
                      {message.role === 'user' ? 'You said:' : 'Assistant said:'}
                    </span>
                    <div className="ai-chat-bubble"><RichText text={message.text} /></div>

                    {message.actions.map((action) => (
                      <div key={action.actionId} className="ai-chat-action">
                        <div className="ai-chat-action-title">Proposed change</div>
                        <div>{action.description}</div>
                        {action.state === 'pending' || action.state === 'busy' ? (
                          <div className="d-flex gap-2 mt-2">
                            <Button size="sm" onClick={() => handleAction(message.id, action, true)} disabled={action.state === 'busy'}>
                              {action.state === 'busy' ? 'Saving…' : 'Confirm'}
                            </Button>
                            <Button size="sm" variant="outline-secondary" onClick={() => handleAction(message.id, action, false)} disabled={action.state === 'busy'}>
                              Cancel
                            </Button>
                          </div>
                        ) : (
                          <div className={`ai-chat-action-result ai-chat-action-${action.state}`}>{action.result}</div>
                        )}
                      </div>
                    ))}

                    {!message.streaming && <time dateTime={new Date(message.time).toISOString()}>{formatTime(message.time)}</time>}
                  </div>
                )
              ))
            )}

            {showTyping && (
              <div className="ai-chat-message ai-chat-assistant">
                <div className="ai-chat-bubble ai-chat-typing" aria-label={toolLabel || 'Assistant is typing'}>
                  <span /><span /><span />
                  {toolLabel && <em className="ai-chat-tool-label">{toolLabel}…</em>}
                </div>
              </div>
            )}
            <div ref={listEnd} />
          </div>

          <form
            className="ai-chat-composer"
            onSubmit={(event) => { event.preventDefault(); handleSend(draft); }}
          >
            <label htmlFor="ai-chat-input" className="visually-hidden">Message the AI assistant</label>
            <textarea
              id="ai-chat-input"
              ref={input}
              rows={1}
              value={draft}
              maxLength={MAX_LENGTH}
              placeholder={available || !status ? 'Ask a question…' : 'The assistant is unavailable right now'}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={handleKeyDown}
              disabled={status !== null && !available}
            />
            <Button type="submit" disabled={!draft.trim() || waiting || !canChat} aria-label="Send message">
              Send
            </Button>
          </form>
          <p className="ai-chat-footnote">
            AI answers may be inaccurate. Check important figures on your Dashboard. Not financial, legal or tax advice.
          </p>
        </section>
      </main>
    </div>
  );
}
