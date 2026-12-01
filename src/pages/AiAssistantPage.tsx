import { useState } from 'react';
import { Bot, Send } from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';
import { apiFetch } from '../lib/api.ts';

interface ChatMsg {
  role: 'user' | 'model';
  text: string;
}

export function AiAssistantPage() {
  const { t } = useApp();
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendMessage = async (textToSend?: string) => {
    const query = (textToSend ?? input).trim();
    if (!query || loading) return;

    const nextHistory = [...messages, { role: 'user' as const, text: query }];
    setMessages(nextHistory);
    if (!textToSend) setInput('');
    setLoading(true);
    setError(null);

    try {
      const data = await apiFetch<{ reply: string }>('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: query,
          history: messages,
        }),
      });
      setMessages([...nextHistory, { role: 'model', text: data.reply }]);
    } catch (err: any) {
      setError(err?.message || 'Unable to reach CivicConnect AI Assistant.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="flex items-start gap-3">
        <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-emerald-600 to-sky-600 text-white flex items-center justify-center shrink-0">
          <Bot className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t.assistant.title}</h1>
          <p className="text-sm text-slate-600 mt-1">{t.assistant.subtitle}</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col h-[580px]">
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-slate-50">
          <div className="p-3.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-600">
            {t.assistant.disclaimer}
          </div>

          {messages.length === 0 && (
            <div className="space-y-2.5 pt-2">
              <div className="text-xs font-semibold text-slate-500">{t.assistant.examplesLabel}</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {t.assistant.examples.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendMessage(q)}
                    className="text-left text-xs sm:text-sm p-3 rounded-xl bg-white border border-slate-200 hover:border-emerald-500 text-slate-800 transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m, idx) => (
            <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white border border-slate-200 text-slate-800'
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}

          {loading && <div className="text-xs text-slate-500">{t.assistant.thinking}</div>}
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t.assistant.inputPh}
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-600"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            <span>{t.assistant.send}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
