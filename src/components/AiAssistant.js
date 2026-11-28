import { useEffect, useRef, useState } from 'react';
import { Send, Sparkles, X } from 'lucide-react';
import { apiFetch } from '../lib/api';

const QUICK_PROMPTS = {
  guest: [
    'Which shop has the shortest wait?',
    'Best quick meals under ₹100?',
    'Which veg dishes are available?',
  ],
  student: [
    'Which shop has the shortest wait?',
    'Track my active order',
    'Best quick meal under ₹100?',
  ],
  faculty: [
    'Which shop has the shortest wait?',
    'Track my active order',
    'Show healthy veg bowls',
  ],
  vendor: [
    'What should I batch right now?',
    'Any low stock or wastage risks?',
    'How is my queue load?',
  ],
  admin: [
    'Summarize campus rush & revenue',
    'Which counter is busiest?',
    'Any wastage hotspots today?',
  ],
};

function getInitialGreeting(role) {
  if (role === 'vendor') return 'Ask about batching, stock alerts, or queue counts.';
  if (role === 'admin') return 'Ask about campus rush, vendor profits, daily economy, or demand forecasts.';
  if (role === 'guest') return 'Ask about open campus shops, dish prices, or wait times.';
  return 'Ask about live shop wait times, meal picks, or your order ETA.';
}

export const AiAssistant = ({ role }) => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    { sender: 'ai', text: getInitialGreeting(role) },
  ]);
  const scrollRef = useRef(null);

  useEffect(() => {
    setMessages([{ sender: 'ai', text: getInitialGreeting(role) }]);
  }, [role]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading, open]);

  async function sendPrompt(text) {
    const clean = text.trim();
    if (!clean || loading) return;
    const nextHistory = [...messages, { sender: 'user', text: clean }];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);
    try {
      const res = await apiFetch('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: clean,
          history: nextHistory.slice(-6),
        }),
      });
      setMessages(prev => [...prev, { sender: 'ai', text: res.reply }]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach QuickCrave AI Assistant.';
      setMessages(prev => [...prev, { sender: 'ai', text: msg }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold shadow-lg transition-colors"
      >
        <Sparkles className="w-4 h-4 text-amber-300" />
        <span>AI Assistant</span>
      </button>

      {open && (
        <div className="fixed bottom-16 right-5 z-50 w-80 sm:w-96 bg-white dark:bg-slate-900 rounded-2xl border border-[#BBF7D0] dark:border-emerald-900 shadow-xl flex flex-col overflow-hidden">
          <div className="px-4 py-3 bg-[#14532D] text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span className="text-xs font-bold">QuickCrave AI Assistant</span>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="text-emerald-100 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div ref={scrollRef} className="p-3.5 h-64 overflow-y-auto space-y-2.5 bg-[#FBF8F1] dark:bg-slate-950">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`max-w-[85%] px-3 py-2 rounded-xl text-xs leading-relaxed ${
                  m.sender === 'user'
                    ? 'ml-auto bg-[#14532D] text-white'
                    : 'bg-white dark:bg-slate-900 border border-[#BBF7D0] dark:border-emerald-900 text-slate-800 dark:text-slate-100'
                }`}
              >
                {m.text}
              </div>
            ))}
            {loading && (
              <div className="max-w-[75%] px-3 py-2 rounded-xl text-xs bg-[#DCFCE7] dark:bg-emerald-950 border border-[#BBF7D0] dark:border-emerald-900 text-[#14532D] dark:text-emerald-300">
                Checking live QuickCrave data...
              </div>
            )}
          </div>

          <div className="px-3 py-2 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-1.5">
            {(QUICK_PROMPTS[role] || QUICK_PROMPTS.guest).map(qp => (
              <button
                key={qp}
                type="button"
                onClick={() => sendPrompt(qp)}
                className="text-[11px] px-2 py-1 rounded-md bg-[#DCFCE7] dark:bg-emerald-950/60 hover:bg-emerald-200/70 text-[#14532D] dark:text-emerald-300 font-medium transition-colors"
              >
                {qp}
              </button>
            ))}
          </div>

          <form
            onSubmit={e => {
              e.preventDefault();
              sendPrompt(input);
            }}
            className="p-2.5 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="Ask QuickCrave AI..."
              className="flex-1 px-3 py-1.5 text-xs border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white rounded-lg focus:outline-none focus:border-[#14532D]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="p-2 rounded-lg bg-[#14532D] hover:bg-[#166534] text-white disabled:opacity-40"
              aria-label="Send message"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
