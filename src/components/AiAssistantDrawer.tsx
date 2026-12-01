import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Bot, Send, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { AssistantResponse } from '../types';

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  meta?: AssistantResponse;
}

const PRESET_QUESTIONS = [
  'Why are complaints increasing?',
  'Which problems are repeatedly occurring?',
  'What are the most common root causes?',
  'Which department needs improvement?',
  'What preventive action should be implemented?',
  'Have previous preventive actions worked?',
];

export function AiAssistantDrawer({
  open,
  onClose,
  onNavigate,
}: {
  open: boolean;
  onClose: () => void;
  onNavigate: (page: string) => void;
}) {
  const { authFetch } = useAuth();
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [turns, setTurns] = useState<ChatTurn[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Welcome to GRIP Intelligence Assistant. Ask about rising complaint categories, recurring issues, department scorecards, root causes, or preventive action impact using live system records.',
    },
  ]);

  useEffect(() => {
    if (!open) return undefined;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  async function askQuestion(qText: string) {
    const clean = qText.trim();
    if (!clean || loading) return;

    setError(null);
    const userTurn: ChatTurn = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: clean,
    };
    setTurns((prev) => [...prev, userTurn]);
    setQuestion('');
    setLoading(true);

    try {
      const res = await authFetch('/api/assistant/query', {
        method: 'POST',
        body: JSON.stringify({ question: clean }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to query GRIP Intelligence Assistant.');
      }
      const assistantData = data as AssistantResponse;
      setTurns((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: assistantData.answer,
          meta: assistantData,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Assistant request failed.');
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    askQuestion(question);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="assistant-drawer-title"
    >
      <div className="flex h-full w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-slate-900 text-white">
              <Bot className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 id="assistant-drawer-title" className="text-sm font-semibold text-slate-900">
                GRIP Intelligence Assistant
              </h2>
              <p className="text-xs text-slate-600">
                Live data diagnostics, root causes, and prevention outcomes
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Close GRIP Intelligence Assistant"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3">
          <p className="mb-2 text-xs font-medium text-slate-600">
            Diagnostic Questions
          </p>
          <div className="flex flex-wrap gap-1.5">
            {PRESET_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => askQuestion(q)}
                disabled={loading}
                className="rounded border border-slate-200 bg-white px-2.5 py-1 text-left text-xs text-slate-700 transition-colors hover:border-slate-400 hover:text-slate-950 disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4" role="log" aria-live="polite">
          {turns.map((turn) => (
            <div
              key={turn.id}
              className={
                turn.role === 'user'
                  ? 'ml-8 rounded-lg bg-slate-900 px-4 py-3 text-sm text-white'
                  : 'mr-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800'
              }
            >
              <p className="whitespace-pre-line leading-relaxed">{turn.text}</p>

              {turn.meta && (
                <div className="mt-3 border-t border-slate-200 pt-2.5 text-xs text-slate-600">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-slate-700">
                      {turn.meta.source === 'gemini_ai'
                        ? 'Gemini AI Synthesis'
                        : 'Rule-Based Analysis'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate('root-causes');
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 font-medium text-slate-900 hover:underline"
                    >
                      Inspect Root Causes
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <p className="mt-1 text-slate-600">{turn.meta.sourceNote}</p>
                  {(turn.meta.referencedClusterIds.length > 0 ||
                    turn.meta.referencedComplaintIds.length > 0) && (
                    <div className="mt-2 flex flex-wrap gap-1.5 font-mono text-[11px] text-slate-600">
                      {turn.meta.referencedClusterIds.map((id) => (
                        <span
                          key={id}
                          className="rounded border border-slate-200 bg-white px-1.5 py-0.5"
                        >
                          {id}
                        </span>
                      ))}
                      {turn.meta.referencedComplaintIds.map((id) => (
                        <span
                          key={id}
                          className="rounded border border-slate-200 bg-white px-1.5 py-0.5"
                        >
                          {id}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="mr-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
              Synthesizing live grievance metrics and clusters…
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
            >
              {error}
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="border-t border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2">
            <input
              type="text"
              aria-label="Ask GRIP Intelligence Assistant"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask GRIP Intelligence Assistant..."
              className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-slate-900"
            />
            <button
              type="submit"
              disabled={loading || !question.trim()}
              className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              Ask
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
