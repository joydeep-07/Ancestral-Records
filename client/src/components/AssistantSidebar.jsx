import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  PanelLeftClose,
  X,
  SendHorizontal,
  RotateCcw,
  AlertCircle,
  User,
  GitFork,
} from 'lucide-react';
import { api } from '../lib/api.js';

const SUGGESTED_PROMPTS = [
  'Who is my grandfather?',
  "Who are my father's siblings?",
  'How many generations are recorded in my family tree?',
  'Who are my great-grandparents?',
  'List all members on my paternal branch.',
];

function renderInlineMarkdown(text) {
  const parts = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={key++} className="font-semibold text-[#1f4037]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <em key={key++} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={key++}
          className="px-1 py-0.5 rounded bg-[#f2ece1] text-[#1f4037] text-[11px] font-mono"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function parseTableRow(line) {
  return line
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

function isTableSeparator(line) {
  return /^\|?[\s:-]+\|[\s|:-]*$/.test(line);
}

function FormattedReply({ content }) {
  const lines = String(content || '').split('\n');
  const blocks = [];
  let listItems = [];
  let listType = null; // 'ul' | 'ol'
  let tableRows = [];

  const flushList = (keyBase) => {
    if (listItems.length === 0) return;
    if (listType === 'ol') {
      blocks.push(
        <ol key={`ol-${keyBase}`} className="list-decimal pl-4 space-y-1 my-1.5">
          {listItems.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInlineMarkdown(item)}
            </li>
          ))}
        </ol>
      );
    } else {
      blocks.push(
        <ul key={`ul-${keyBase}`} className="list-disc pl-4 space-y-1 my-1.5">
          {listItems.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInlineMarkdown(item)}
            </li>
          ))}
        </ul>
      );
    }
    listItems = [];
    listType = null;
  };

  const flushTable = (keyBase) => {
    if (tableRows.length === 0) return;
    const filtered = tableRows.filter((row) => !isTableSeparator(row));
    if (filtered.length > 0) {
      const headers = parseTableRow(filtered[0]);
      const bodyRows = filtered.slice(1).map(parseTableRow);
      blocks.push(
        <div
          key={`tbl-${keyBase}`}
          className="my-2 overflow-x-auto rounded-lg border border-[#e6ddd0]"
        >
          <table className="w-full text-left border-collapse text-[11px]">
            <thead className="bg-[#f2ece1] text-[#1f4037]">
              <tr>
                {headers.map((h, i) => (
                  <th key={i} className="px-2 py-1.5 font-semibold border-b border-[#e6ddd0]">
                    {renderInlineMarkdown(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bodyRows.map((row, rIdx) => (
                <tr key={rIdx} className="border-b border-[#e6ddd0]/60 last:border-b-0">
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="px-2 py-1.5 align-top">
                      {renderInlineMarkdown(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    tableRows = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(idx);
      flushTable(idx);
      return;
    }

    if (line.includes('|') && (line.startsWith('|') || tableRows.length > 0 || isTableSeparator(line))) {
      flushList(idx);
      tableRows.push(line);
      return;
    }
    flushTable(idx);

    const bulletMatch = line.match(/^[-*•]\s+(.*)$/);
    const numMatch = line.match(/^\d+[.)]\s+(.*)$/);
    const headingMatch = line.match(/^#{1,3}\s+(.*)$/);

    if (bulletMatch) {
      if (listType && listType !== 'ul') flushList(idx);
      listType = 'ul';
      listItems.push(bulletMatch[1]);
    } else if (numMatch) {
      if (listType && listType !== 'ol') flushList(idx);
      listType = 'ol';
      listItems.push(numMatch[1]);
    } else if (headingMatch) {
      flushList(idx);
      blocks.push(
        <p key={`h-${idx}`} className="font-semibold text-[#1f4037] mt-2 mb-0.5">
          {renderInlineMarkdown(headingMatch[1])}
        </p>
      );
    } else {
      flushList(idx);
      blocks.push(
        <p key={`p-${idx}`} className="leading-relaxed my-1 first:mt-0 last:mb-0">
          {renderInlineMarkdown(line)}
        </p>
      );
    }
  });

  flushList('end');
  flushTable('end');
  return <div className="space-y-0.5">{blocks}</div>;
}

function getStorageKey(user) {
  return `family_tree_ai_chat_${user?.id || user?.email || 'guest'}`;
}

function loadSavedMessages(storageKey) {
  try {
    const raw = sessionStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(-40) : [];
  } catch {
    return [];
  }
}

export default function AssistantSidebar({
  open,
  onClose,
  user,
  peopleCount,
  onSelectPersonId,
}) {
  const storageKey = useMemo(() => getStorageKey(user), [user]);
  const [messages, setMessages] = useState(() => loadSavedMessages(storageKey));
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [failedPrompt, setFailedPrompt] = useState('');
  const [status, setStatus] = useState({ loaded: false, configured: true, providerLabel: null });

  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);

  // Sync messages when switching user accounts
  useEffect(() => {
    setMessages(loadSavedMessages(storageKey));
  }, [storageKey]);

  // Persist messages in sessionStorage for seamless tab switching / reload
  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(messages.slice(-40)));
    } catch {
      // Ignore storage quota errors
    }
  }, [messages, storageKey]);

  // Check backend AI configuration status whenever sidebar opens
  useEffect(() => {
    if (!open) return;
    let active = true;
    api
      .getAssistantStatus()
      .then((res) => {
        if (!active) return;
        setStatus({
          loaded: true,
          configured: Boolean(res.configured),
          providerLabel: res.providerLabel || null,
          model: res.model || null,
        });
      })
      .catch(() => {
        if (!active) return;
        setStatus((prev) => ({ ...prev, loaded: true }));
      });
    return () => {
      active = false;
    };
  }, [open]);

  // Auto-scroll to newest message
  useEffect(() => {
    if (open) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages, sending, open]);

  // Focus input on desktop open
  useEffect(() => {
    if (!open) return;
    const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 768;
    if (isDesktop) {
      const id = setTimeout(() => textareaRef.current?.focus(), 220);
      return () => clearTimeout(id);
    }
    return undefined;
  }, [open]);

  // Close with Escape on mobile
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && window.innerWidth < 768) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  async function handleSend(textOverride, isRetry = false) {
    const trimmed = (typeof textOverride === 'string' ? textOverride : input).trim();
    if (!trimmed || sending) return;

    setError('');
    setFailedPrompt('');
    if (!isRetry) {
      setInput('');
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }

    const baseMessages = isRetry ? messages : [...messages];
    const historyForApi = baseMessages
      .filter((m) => m.role === 'user' || m.role === 'assistant')
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));

    if (!isRetry) {
      const userMsg = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: trimmed,
      };
      setMessages((prev) => [...prev, userMsg]);
    }
    setSending(true);

    try {
      const res = await api.askAssistant(trimmed, historyForApi);
      const assistantMsg = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        referencedPeople: res.referencedPeople || [],
        stats: res.stats || null,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setError(err.message || 'Unable to get a response from the Family Assistant.');
      setFailedPrompt(trimmed);
    } finally {
      setSending(false);
    }
  }

  function handleResetChat() {
    setMessages([]);
    setError('');
    setFailedPrompt('');
    setInput('');
    try {
      sessionStorage.removeItem(storageKey);
    } catch {
      // Ignore
    }
    textareaRef.current?.focus();
  }

  function handleInputChange(e) {
    setInput(e.target.value);
    const el = e.target;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#faf7f2] border-r border-[#e6ddd0] select-text">
      {/* Sidebar Header — matches Navbar h-16 for seamless top alignment */}
      <div className="h-16 shrink-0 px-4 bg-[#1f4037] text-[#faf7f2] border-b border-[#9a6b2f]/30 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#9a6b2f]/25 border border-[#9a6b2f]/50 text-[#f6efe4] flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-xl font-semibold leading-none truncate">
              Family Assistant
            </h2>
            <p className="text-[10px] text-[#d6c7a9] mt-0.5 truncate flex items-center gap-1.5">
              <span
                className={`inline-block w-1.5 h-1.5 rounded-full shrink-0 ${
                  status.configured ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              {status.configured
                ? `${peopleCount} ${peopleCount === 1 ? 'record' : 'records'} indexed`
                : 'API key required'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleResetChat}
              title="New conversation"
              aria-label="New conversation"
              className="w-8 h-8 rounded-lg text-[#d6c7a9] hover:text-[#faf7f2] hover:bg-white/10 flex items-center justify-center transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            title="Collapse sidebar"
            aria-label="Collapse Family Assistant sidebar"
            className="w-8 h-8 rounded-lg text-[#d6c7a9] hover:text-[#faf7f2] hover:bg-white/10 flex items-center justify-center transition cursor-pointer"
          >
            <PanelLeftClose className="w-4 h-4 hidden md:block" />
            <X className="w-4 h-4 md:hidden" />
          </button>
        </div>
      </div>

      {/* Unconfigured warning */}
      {status.loaded && !status.configured && (
        <div className="mx-3 mt-3 px-3 py-2.5 rounded-xl bg-[#f6efe4] border border-[#9a6b2f]/35 text-[11px] text-[#6b4a1d] flex items-start gap-2">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#9a6b2f]" />
          <div>
            Add <code className="font-mono font-semibold">XAI_API_KEY</code> (or{' '}
            <code className="font-mono font-semibold">GROQ_API_KEY</code>) to{' '}
            <code className="font-mono">server/.env</code> and restart the server to enable live AI
            answers.
          </div>
        </div>
      )}

      {/* Message Thread */}
      <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-3.5">
        {messages.length === 0 ? (
          <div className="flex flex-col justify-center min-h-full py-2">
            <div className="text-center px-2 mb-5">
              <div className="w-11 h-11 rounded-2xl bg-[#e9f0ed] border border-[#d8cdbc] text-[#1f4037] flex items-center justify-center mx-auto mb-3">
                <GitFork className="w-5 h-5" />
              </div>
              <h3 className="font-display text-2xl font-semibold text-[#1f4037] leading-tight">
                Explore your lineage
              </h3>
              <p className="text-xs text-[#5c6670] mt-1.5 leading-relaxed">
                Ask anything about your recorded family tree — ancestors, descendants, cousins,
                branches, or how two relatives are connected.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#9a6b2f] px-1 mb-1">
                Try asking
              </div>
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => handleSend(prompt)}
                  disabled={sending}
                  className="w-full text-left px-3 py-2.5 rounded-xl bg-white hover:bg-[#e9f0ed]/70 border border-[#e6ddd0] hover:border-[#1f4037]/30 text-xs text-[#1f2933] transition cursor-pointer disabled:opacity-60"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`flex items-center gap-1 text-[10px] font-medium mb-1 px-1 ${
                    isUser ? 'text-[#5c6670]' : 'text-[#9a6b2f]'
                  }`}
                >
                  {isUser ? (
                    <>
                      <span>You</span>
                      <User className="w-2.5 h-2.5" />
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-2.5 h-2.5" />
                      <span>Family Assistant</span>
                    </>
                  )}
                </div>

                <div
                  className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs shadow-2xs ${
                    isUser
                      ? 'bg-[#1f4037] text-[#faf7f2] rounded-tr-sm leading-relaxed whitespace-pre-wrap'
                      : 'bg-white border border-[#e6ddd0] text-[#1f2933] rounded-tl-sm'
                  }`}
                >
                  {isUser ? msg.content : <FormattedReply content={msg.content} />}
                </div>

                {/* Clickable referenced family members to open existing PersonDrawer */}
                {!isUser && Array.isArray(msg.referencedPeople) && msg.referencedPeople.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1.5 max-w-[92%]">
                    {msg.referencedPeople.map((person) => (
                      <button
                        key={person._id}
                        type="button"
                        onClick={() => onSelectPersonId?.(person._id)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#f6efe4] hover:bg-[#e9f0ed] border border-[#e6ddd0] text-[10px] font-medium text-[#1f4037] transition cursor-pointer"
                        title={`View ${person.fullName}'s profile`}
                      >
                        <User className="w-2.5 h-2.5 text-[#9a6b2f]" />
                        {person.fullName}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}

        {sending && (
          <div className="flex flex-col items-start">
            <div className="flex items-center gap-1 text-[10px] font-medium mb-1 px-1 text-[#9a6b2f]">
              <Sparkles className="w-2.5 h-2.5" />
              <span>Family Assistant</span>
            </div>
            <div className="bg-white border border-[#e6ddd0] rounded-2xl rounded-tl-sm px-4 py-3 flex items-center gap-1.5 shadow-2xs">
              <span className="w-1.5 h-1.5 rounded-full bg-[#9a6b2f] animate-bounce [animation-delay:-0.2s]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#9a6b2f] animate-bounce [animation-delay:-0.1s]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#9a6b2f] animate-bounce" />
              <span className="text-[11px] text-[#5c6670] ml-1.5">Checking archive…</span>
            </div>
          </div>
        )}

        {error && (
          <div className="px-3 py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-[11px] flex items-start gap-2">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <div className="flex-1 space-y-1.5">
              <div>{error}</div>
              {failedPrompt && (
                <button
                  type="button"
                  onClick={() => handleSend(failedPrompt, true)}
                  disabled={sending}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-red-200 hover:bg-red-100/60 text-red-800 font-medium cursor-pointer"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                  Retry
                </button>
              )}
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Composer */}
      <div className="shrink-0 p-3 bg-[#f2ece1]/70 border-t border-[#e6ddd0]">
        <div className="flex items-end gap-2 bg-white rounded-2xl border border-[#d8cdbc] focus-within:border-[#1f4037] focus-within:ring-2 focus-within:ring-[#1f4037]/10 px-3 py-2 transition">
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            placeholder="Ask about your family tree…"
            disabled={sending}
            className="flex-1 resize-none bg-transparent text-xs text-[#1f2933] placeholder:text-[#8c949c] focus:outline-none max-h-[120px] py-1 leading-relaxed"
          />
          <button
            type="button"
            onClick={() => handleSend()}
            disabled={sending || !input.trim()}
            aria-label="Send message"
            className="w-8 h-8 rounded-xl bg-[#1f4037] hover:bg-[#2d5a4e] disabled:bg-[#d8cdbc] disabled:text-[#8c949c] text-[#faf7f2] flex items-center justify-center shrink-0 transition cursor-pointer disabled:cursor-not-allowed"
          >
            <SendHorizontal className="w-4 h-4" />
          </button>
        </div>
        <div className="flex items-center justify-between px-1 mt-1.5 text-[10px] text-[#5c6670]">
          <span>Answers strictly from recorded data</span>
          {status.providerLabel && (
            <span className="text-[#9a6b2f] font-medium truncate ml-2">{status.providerLabel}</span>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop: docked collapsible left column — smoothly contracts main page */}
      <aside
        aria-label="AI Family Assistant"
        aria-hidden={!open}
        className={`hidden md:block shrink-0 sticky top-0 h-screen overflow-hidden transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          open ? 'w-[360px] lg:w-[380px]' : 'w-0'
        }`}
      >
        <div
          className={`w-[360px] lg:w-[380px] h-full transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            open ? 'translate-x-0 opacity-100' : '-translate-x-6 opacity-0 pointer-events-none'
          }`}
        >
          {sidebarContent}
        </div>
      </aside>

      {/* Mobile: smooth slide-over drawer */}
      <div
        className={`md:hidden fixed inset-0 z-50 transition-opacity duration-300 ${
          open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!open}
      >
        <div
          className="absolute inset-0 bg-[#1f2933]/35 backdrop-blur-[1px]"
          onClick={onClose}
        />
        <aside
          aria-label="AI Family Assistant"
          className={`relative z-10 w-[min(92vw,360px)] h-full shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            open ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {sidebarContent}
        </aside>
      </div>
    </>
  );
}
