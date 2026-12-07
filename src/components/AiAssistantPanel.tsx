import { Bot, Send } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { erpApi } from '../services/api';
import type { AuthUser } from '../types/erp';

interface AiAssistantPanelProps {
  user: AuthUser;
}

interface ChatEntry {
  role: 'user' | 'assistant' | 'error';
  text: string;
}

const ADMIN_PROMPTS = [
  'Which students have outstanding fees this semester?',
  'Show male and female enrolment statistics.',
  'List staff members on leave.',
  'Show the current residence occupancy.',
];

const STUDENT_PROMPTS = [
  'What is my current fee balance and invoice status?',
  'List my approved examination results.',
  'What upcoming college events are scheduled?',
];

export function AiAssistantPanel({ user }: AiAssistantPanelProps) {
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatEntry[]>([
    {
      role: 'assistant',
      text: `Hello ${user.fullName.split(' ')[0]}. Ask any operational question authorized for your ${user.role} account—answers are computed directly from live Morgan Zintec College records.`,
    },
  ]);

  const suggestions = user.role === 'Student' ? STUDENT_PROMPTS : ADMIN_PROMPTS;

  async function submitQuestion(q: string) {
    const trimmed = q.trim();
    if (!trimmed || loading) return;
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setPrompt('');
    setLoading(true);
    try {
      const res = await erpApi.askAiAssistant(trimmed);
      setMessages((prev) => [...prev, { role: 'assistant', text: res.answer }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'error',
          text: err instanceof Error ? err.message : 'Unable to reach AI College Assistant.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    submitQuestion(prompt);
  }

  return (
    <section
      aria-label="AI College Assistant"
      className="bg-white rounded-xl border border-slate-200 shadow-xs flex flex-col h-full min-h-[480px]"
    >
      <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-[#0B192C] rounded-t-xl text-white">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#15803D] flex items-center justify-center">
            <Bot className="w-4 h-4 text-white" />
          </div>
          <div>
            <h2 className="text-sm font-bold">AI College Assistant</h2>
            <p className="text-[11px] text-[#D4AF37]">Role-Scoped Live Intelligence</p>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-[380px]">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`rounded-lg px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
              m.role === 'user'
                ? 'bg-[#0B192C] text-white ml-6'
                : m.role === 'error'
                ? 'bg-red-50 border border-red-200 text-red-800'
                : 'bg-[#F1F5F2] text-slate-800 mr-4 border border-slate-200/70'
            }`}
          >
            {m.text}
          </div>
        ))}
        {loading && (
          <div className="rounded-lg px-3.5 py-2.5 text-xs bg-[#F1F5F2] text-slate-500 mr-4 border border-slate-200/70">
            Querying authorized college records...
          </div>
        )}
      </div>

      <div className="px-4 py-2.5 border-t border-slate-100 space-y-2">
        <p className="text-[11px] font-medium text-slate-500">Suggested Queries</p>
        <div className="flex flex-wrap gap-1.5">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              disabled={loading}
              onClick={() => submitQuestion(s)}
              className="text-left text-[11px] px-2.5 py-1 rounded-md border border-slate-200 text-slate-700 hover:border-emerald-600 hover:bg-emerald-50/50 transition-colors"
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="p-3 border-t border-slate-200 flex items-center gap-2">
        <input
          type="text"
          aria-label="Ask AI College Assistant"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Ask about fees, attendance, enrolment..."
          className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-600"
        />
        <button
          type="submit"
          disabled={loading || !prompt.trim()}
          aria-label="Send question"
          className="p-2 rounded-lg bg-[#15803D] text-white hover:bg-[#166534] disabled:opacity-50 transition-colors"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </section>
  );
}
