import { useEffect, useRef, useState } from 'react';
import { Send, Sparkles, ShieldCheck } from 'lucide-react';

const SUGGESTIONS = [
  'What are today\'s total sales?',
  'How many orders are pending?',
  'Which products are low in stock?',
  'What is the price of Cappuccino?',
  'Which product generated the highest revenue this week?',
  'How is GST calculated?',
];

export default function Assistant() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const send = (text) => {
    const q = text.trim();
    if (!q) return;
    setInput('');
    // Phase 1: UI only. The backend AI service is connected in Phase 5.
    setMessages((m) => [...m, { role: 'user', content: q }, { role: 'assistant', content: 'The AI assistant is not connected yet. It will answer using live shop data once the backend is set up.' }]);
  };

  return (
    <div className="mx-auto flex h-full max-w-3xl flex-col p-4 lg:p-6">
      <div className="flex-1 overflow-y-auto">
        {messages.length === 0 ? (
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
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {m.role === 'assistant' && <span className="mt-1 mr-2 grid size-7 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600"><Sparkles size={14} /></span>}
                <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${m.role === 'user' ? 'rounded-br-md bg-roast-700 text-white' : 'rounded-bl-md border border-cream-200 bg-white text-roast-900'}`}>
                  {m.content}
                </div>
              </div>
            ))}
            <div ref={endRef} />
          </div>
        )}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="mt-3 flex gap-2 rounded-xl border border-cream-300 bg-white p-1.5 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100">
        <input value={input} onChange={(e) => setInput(e.target.value)} maxLength={500} placeholder="Ask about sales, orders, menu or stock…" className="min-w-0 flex-1 bg-transparent px-2.5 text-sm focus:outline-none" aria-label="Message" />
        <button type="submit" disabled={!input.trim()} className="grid size-9 place-items-center rounded-lg bg-brand-600 text-white disabled:opacity-40" aria-label="Send">
          <Send size={16} />
        </button>
      </form>
      <p className="mt-2 flex items-center justify-center gap-1.5 text-xs text-roast-400">
        <ShieldCheck size={13} /> Read-only. Answers coffee shop questions only.
      </p>
    </div>
  );
}
