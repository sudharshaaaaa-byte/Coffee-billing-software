import { useEffect, useRef, useState } from 'react';
import { Send, Sparkles, ShieldCheck, ShieldAlert, RotateCcw, Trash2, AlertCircle } from 'lucide-react';
import { api } from '../lib/api';

const SUGGESTIONS = [
  "What are today's total sales?",
  'How many orders are pending?',
  'Which products are low in stock?',
  'What is the price of Cappuccino?',
  'Which product generated the highest revenue this week?',
  'How is GST calculated?',
];

const STORAGE_KEY = 'coffeeshop-pos.ai-chat';
const MAX_SENT = 10;

function loadChat() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) ? saved.filter((m) => m && typeof m.content === 'string') : [];
  } catch {
    return [];
  }
}

export default function Assistant() {
  const [messages, setMessages] = useState(loadChat);
  const [input, setInput] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null); // { message, question }
  const endRef = useRef(null);
  const inFlight = useRef(false);

  useEffect(() => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-40)));
  }, [messages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, pending, error]);

  const ask = async (question, history) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setError(null);
    try {
      const payload = [...history, { role: 'user', content: question }].slice(-MAX_SENT).map(({ role, content }) => ({ role, content }));
      const data = await api('/ai/chat', { method: 'POST', body: { messages: payload } });
      setMessages((m) => [...m, { role: 'assistant', content: data.reply, type: data.type }]);
    } catch (err) {
      setError({ message: err.message || 'Something went wrong', question });
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  };

  const send = (text) => {
    const q = text.trim();
    if (!q || inFlight.current) return;
    setInput('');
    const history = messages;
    setMessages((m) => [...m, { role: 'user', content: q }]);
    ask(q, history);
  };

  const retry = () => {
    if (!error) return;
    // The failed question is already the last user message; resend it with the history before it.
    const history = messages.slice(0, -1);
    ask(error.question, history);
  };

  const clear = () => {
    setMessages([]);
    setError(null);
  };

  const empty = messages.length === 0 && !pending;

  return (
    <div className="mx-auto flex h-full max-w-3xl flex-col p-4 lg:p-6">
      {!empty && (
        <div className="mb-3 flex justify-end">
          <button onClick={clear} disabled={pending} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-roast-500 hover:bg-cream-100 hover:text-roast-900 disabled:opacity-40">
            <Trash2 size={14} /> Clear chat
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto" aria-live="polite">
        {empty ? (
          <div className="flex h-full flex-col items-center justify-center py-8 text-center">
            <span className="mb-4 grid size-12 place-items-center rounded-xl bg-brand-50 text-brand-600"><Sparkles size={22} /></span>
            <h2 className="text-lg font-semibold">CoffeeShop AI</h2>
            <p className="mt-1 max-w-md text-sm text-roast-500">Ask about the menu, bills, orders, sales or inventory. Answers come from your shop's live data.</p>
            <div className="mt-6 grid w-full gap-2 sm:grid-cols-2">
              {SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => send(s)} className="rounded-lg border border-cream-200 bg-white px-3.5 py-2.5 text-left text-sm text-roast-700 hover:border-brand-500 hover:text-roast-900">
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4 pb-4">
            {messages.map((m, i) => (
              <Bubble key={i} message={m} />
            ))}
            {pending && (
              <div className="flex justify-start">
                <Avatar />
                <div className="flex items-center gap-1 rounded-2xl rounded-bl-md border border-cream-200 bg-white px-4 py-3" aria-label="CoffeeShop AI is thinking">
                  {[0, 150, 300].map((d) => (
                    <span key={d} className="size-1.5 animate-bounce rounded-full bg-roast-400" style={{ animationDelay: `${d}ms` }} />
                  ))}
                </div>
              </div>
            )}
            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800" role="alert">
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <span className="flex-1">{error.message}</span>
                <button onClick={retry} className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 font-medium hover:bg-red-100">
                  <RotateCcw size={13} /> Retry
                </button>
              </div>
            )}
            <div ref={endRef} />
          </div>
        )}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="mt-3 flex gap-2 rounded-xl border border-cream-300 bg-white p-1.5 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100">
        <input value={input} onChange={(e) => setInput(e.target.value)} maxLength={500} placeholder="Ask about sales, orders, menu or stock…" className="min-w-0 flex-1 bg-transparent px-2.5 text-sm focus:outline-none" aria-label="Message" />
        <button type="submit" disabled={!input.trim() || pending} className="grid size-9 place-items-center rounded-lg bg-brand-600 text-white disabled:opacity-40" aria-label="Send">
          <Send size={16} />
        </button>
      </form>
      <p className="mt-2 flex items-center justify-center gap-1.5 text-xs text-roast-400">
        <ShieldCheck size={13} /> Read-only. Answers coffee shop questions only.
      </p>
    </div>
  );
}

function Avatar() {
  return <span className="mt-1 mr-2 grid size-7 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600"><Sparkles size={14} /></span>;
}

function Bubble({ message: m }) {
  if (m.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-roast-700 px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap text-white">{m.content}</div>
      </div>
    );
  }
  const limited = m.type === 'rejected' || m.type === 'unverified';
  return (
    <div className="flex justify-start">
      <Avatar />
      <div className={`max-w-[85%] rounded-2xl rounded-bl-md border px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${limited ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-cream-200 bg-white text-roast-900'}`}>
        {limited && (
          <span className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-amber-700">
            <ShieldAlert size={13} /> {m.type === 'rejected' ? 'Outside what I can help with' : 'Not verified'}
          </span>
        )}
        {m.content}
      </div>
    </div>
  );
}
