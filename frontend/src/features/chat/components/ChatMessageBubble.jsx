import { useState } from 'react';
import { Bot, ChevronDown, ChevronUp, FileText, ShieldCheck, Sparkles, User } from 'lucide-react';

export function ChatMessageBubble({ message, isStreaming = false }) {
  const [showCitations, setShowCitations] = useState(false);
  const isUser = message.role === 'user';
  const citations = Array.isArray(message.citations) ? message.citations : [];

  return (
    <div className={`flex items-start gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}>
      {!isUser && (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-sm shadow-blue-500/30">
          <Bot className="h-4 w-4" />
        </div>
      )}

      <div
        className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[76%] ${
          isUser
            ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/20'
            : 'border border-slate-200/85 bg-white/95 text-slate-800 shadow-xs dark:border-sky-400/20 dark:bg-[#0d1d42]/90 dark:text-slate-100'
        }`}
      >
        <div className="whitespace-pre-wrap break-words">
          {message.content || (isStreaming ? 'Thinking...' : '')}
          {isStreaming && (
            <span className="ml-1 inline-block h-4 w-1.5 animate-pulse rounded-xs bg-blue-500 align-middle dark:bg-sky-400" />
          )}
        </div>

        {!isUser && !isStreaming && (
          <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2 dark:border-sky-400/15">
            {message.grounded ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                <ShieldCheck className="h-3 w-3" />
                Grounded in {citations.length} {citations.length === 1 ? 'source' : 'sources'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-white/10 dark:text-slate-300">
                <Sparkles className="h-3 w-3" />
                General AI Response
              </span>
            )}

            {citations.length > 0 && (
              <button
                type="button"
                onClick={() => setShowCitations((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50/70 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 dark:border-sky-400/30 dark:bg-sky-500/10 dark:text-sky-300 dark:hover:bg-sky-500/20"
              >
                <FileText className="h-3 w-3" />
                <span>{showCitations ? 'Hide Sources' : 'View Sources'}</span>
                {showCitations ? (
                  <ChevronUp className="h-3 w-3" />
                ) : (
                  <ChevronDown className="h-3 w-3" />
                )}
              </button>
            )}
          </div>
        )}

        {!isUser && showCitations && citations.length > 0 && (
          <div className="mt-2.5 space-y-2">
            {citations.map((cite, idx) => (
              <div
                key={`${cite.document_id}-${cite.chunk_index}-${idx}`}
                className="rounded-xl border border-slate-200/80 bg-slate-50/90 p-2.5 text-xs dark:border-sky-400/20 dark:bg-[#071128]/90"
              >
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-slate-600 dark:text-sky-300">
                  <span>
                    Source #{idx + 1} • Chunk {cite.chunk_index}
                  </span>
                  {typeof cite.score === 'number' && (
                    <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] text-blue-700 dark:bg-sky-500/20 dark:text-sky-200">
                      Match {(cite.score * 100).toFixed(0)}%
                    </span>
                  )}
                </div>
                <p className="line-clamp-3 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                  {cite.snippet}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {isUser && (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-slate-700 dark:bg-sky-500/20 dark:text-sky-200">
          <User className="h-4 w-4" />
        </div>
      )}
    </div>
  );
}
