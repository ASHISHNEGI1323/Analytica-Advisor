import React, { useMemo, useState } from 'react';
import { Send } from 'lucide-react';
import type { AdvisorAnalysis, AdvisorChatMessage, DatasetProfile } from '../types/analytics';

interface AdvisorChatViewProps {
  profile: DatasetProfile;
  analysis: AdvisorAnalysis | null;
  messages: AdvisorChatMessage[];
  isSending: boolean;
  chatError: string | null;
  onSendQuestion: (question: string) => void;
}

export function AdvisorChatView({
  profile,
  analysis,
  messages,
  isSending,
  chatError,
  onSendQuestion,
}: AdvisorChatViewProps) {
  const [draft, setDraft] = useState('');

  const suggestedQuestions = useMemo(() => {
    const firstObj = analysis?.analyticalObjectives[0];
    const firstMissing = profile.columns.find((c) => c.missingCount > 0);
    const items: string[] = [];

    if (firstObj) {
      items.push(
        `Why is ${firstObj.bestAlgorithm.algorithmName} preferable over the runner-up models for predicting ${firstObj.targetVariable}?`
      );
      items.push(
        `Write a clean Python scikit-learn preprocessing and training outline for ${firstObj.objectiveTitle}.`
      );
    }
    if (firstMissing) {
      items.push(
        `What is the safest imputation strategy for ${firstMissing.name} (${firstMissing.missingPercent.toFixed(1)}% missing) without introducing bias?`
      );
    }
    items.push(
      `Which feature engineering transformations would unlock the highest predictive lift on ${profile.fileName}?`
    );

    return items.slice(0, 3);
  }, [profile, analysis]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || isSending) return;
    onSendQuestion(trimmed);
    setDraft('');
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg flex flex-col min-h-[540px]">
      <div className="p-5 border-b border-slate-200">
        <h2 className="text-lg font-semibold text-slate-900">
          Dataset Methodology Q&A
        </h2>
        <p className="text-xs text-slate-500">
          Ask follow-up questions about feature engineering, algorithm trade-offs, validation splits, or statistical tests for {profile.fileName}
        </p>
      </div>

      {/* Messages Viewport */}
      <div className="flex-1 p-6 space-y-5 overflow-y-auto max-h-[520px]">
        {messages.length === 0 ? (
          <div className="space-y-4 py-4">
            <p className="text-sm text-slate-600">
              Your full dataset profile ({profile.rowCount.toLocaleString()} rows × {profile.columnCount} columns) is loaded into context. Try one of these dataset-specific questions:
            </p>
            <div className="grid grid-cols-1 gap-2.5">
              {suggestedQuestions.map((q, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={isSending}
                  onClick={() => onSendQuestion(q)}
                  className="text-left p-3.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-white hover:border-blue-500 transition-colors text-sm text-slate-800"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${
                msg.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div className="text-[11px] text-slate-400 mb-1 font-mono">
                {msg.role === 'user' ? 'You' : 'Analytics Advisor'} · {msg.timestamp}
              </div>
              <div
                className={`max-w-3xl rounded-lg px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-50 border border-slate-200 text-slate-800'
                }`}
              >
                {msg.content}
              </div>
            </div>
          ))
        )}

        {isSending && (
          <div className="text-xs text-slate-500">
            Generating response grounded in {profile.fileName}...
          </div>
        )}

        {chatError && (
          <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800">
            {chatError}
          </div>
        )}
      </div>

      {/* Input Form */}
      <form
        onSubmit={handleSubmit}
        className="p-4 border-t border-slate-200 bg-slate-50/70 flex items-center gap-3"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Ask about feature selection, validation strategy, hyperparameters, or business KPIs..."
          disabled={isSending}
          className="flex-1 px-3.5 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-600 disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={isSending || !draft.trim()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 text-white text-sm font-medium hover:bg-blue-800 transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
        >
          <Send className="w-4 h-4" />
          Ask
        </button>
      </form>
    </div>
  );
}
