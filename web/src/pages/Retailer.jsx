import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';

// DEMO: fallback chat simulator. Sends the exact Meta webhook payload shape to
// POST /webhook, so the whole bot flow works on stage even without WhatsApp.
const DEMO_PHONE = '923001111111';

export default function Retailer() {
  const [phone, setPhone] = useState(DEMO_PHONE);
  const [messages, setMessages] = useState([
    { from: 'bot', text: 'This is the WhatsApp simulator. Say salaam to start! 👋' },
  ]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function send(e) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setDraft('');
    setMessages((m) => [...m, { from: 'me', text }]);
    setSending(true);
    try {
      const data = await api('/webhook', {
        method: 'POST',
        body: JSON.stringify({
          entry: [
            {
              changes: [
                {
                  value: {
                    messages: [{ from: phone, type: 'text', text: { body: text } }],
                  },
                },
              ],
            },
          ],
        }),
      });
      const replies = data.replies || [];
      setMessages((m) => [...m, ...replies.map((text) => ({ from: 'bot', text }))]);
    } catch (err) {
      setMessages((m) => [...m, { from: 'bot', text: `⚠️ Server unreachable: ${err.message}` }]);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-8">
      <div className="mb-3 flex items-center justify-between">
        <h1 className="text-lg font-semibold text-white">WhatsApp Simulator</h1>
        <label className="flex items-center gap-2 text-xs text-slate-400">
          Phone
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value.trim())}
            className="w-36 rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-slate-200"
          />
        </label>
      </div>

      <div className="flex h-[36rem] flex-col overflow-hidden rounded-2xl border border-slate-800 bg-[#0b141a] shadow-xl">
        <div className="flex items-center gap-3 bg-[#1f2c34] px-4 py-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-600 font-bold text-white">Z</div>
          <div>
            <div className="text-sm font-semibold text-white">Zanjeer Bot</div>
            <div className="text-xs text-emerald-400">online</div>
          </div>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto p-4">
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.from === 'me' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[80%] whitespace-pre-wrap rounded-lg px-3 py-2 text-sm leading-relaxed ${
                  m.from === 'me' ? 'bg-[#005c4b] text-white' : 'bg-[#1f2c34] text-slate-100'
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}
          {sending && <div className="text-xs text-slate-500">Zanjeer Bot is typing…</div>}
          <div ref={bottomRef} />
        </div>

        <form onSubmit={send} className="flex gap-2 bg-[#1f2c34] p-3">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Type a message"
            className="flex-1 rounded-full bg-[#2a3942] px-4 py-2 text-sm text-white placeholder-slate-500 outline-none"
          />
          <button
            type="submit"
            disabled={sending}
            className="rounded-full bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            Send
          </button>
        </form>
      </div>

      <p className="mt-3 text-center text-xs text-slate-500">
        Try: <span className="text-slate-300">salaam</span> → <span className="text-slate-300">1</span> →{' '}
        <span className="text-slate-300">confirm</span>
      </p>
    </div>
  );
}
