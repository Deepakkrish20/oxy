import { useState } from 'react';
import {
  Bot,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Download,
  FileCode2,
  Minimize2,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  User,
  Wrench,
} from 'lucide-react';
import { MarkdownRenderer } from '@/features/chat/components/MarkdownRenderer';
import { RunCard } from '@/features/chat/components/RunCard';
import {
  extractMarkdownArtifacts,
  formatSourceTitle,
} from '@/features/chat/components/sourceFormatters';
import { SourceTypeIcon } from '@/features/chat/components/sourceUtils';

function exportMessageAsMarkdown(message, citations) {
  const lines = [message.content || ''];
  if (citations.length > 0) {
    lines.push('', '---', '## Cited Sources', '');
    citations.forEach((cite, idx) => {
      const label = cite.document_title || cite.title || `Source ${idx + 1}`;
      lines.push(`- **[Source ${idx + 1}] ${label}** (Chunk ${cite.chunk_index}): ${cite.snippet}`);
    });
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `cube-response-${(message.id || 'message').toString().slice(0, 8)}.md`;
  link.click();
  URL.revokeObjectURL(url);
}

function VersionSwitcher({
  versionIndex = 1,
  versionCount = 1,
  siblingIds = [],
  onSwitchBranch,
  disabled = false,
}) {
  if (versionCount <= 1 || siblingIds.length <= 1 || !onSwitchBranch) return null;

  const prevId = siblingIds[versionIndex - 2];
  const nextId = siblingIds[versionIndex];

  return (
    <div className="inline-flex items-center gap-0.5 rounded-lg border border-[var(--border-01)] bg-[var(--background-tint-01)] px-1 py-0.5 text-[11px] font-medium text-[var(--text-03)]">
      <button
        type="button"
        disabled={disabled || !prevId}
        onClick={() => prevId && onSwitchBranch(prevId)}
        aria-label="Previous version"
        className="rounded p-0.5 hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)] disabled:opacity-35"
      >
        <ChevronLeft className="h-3.5 w-3.5" />
      </button>
      <span className="px-1 font-mono text-[10px] text-[var(--text-04)]">
        {versionIndex}/{versionCount}
      </span>
      <button
        type="button"
        disabled={disabled || !nextId}
        onClick={() => nextId && onSwitchBranch(nextId)}
        aria-label="Next version"
        className="rounded p-0.5 hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)] disabled:opacity-35"
      >
        <ChevronRight className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function ChatMessageBubble({
  message,
  isStreaming = false,
  canRegenerate = false,
  isRegenerating = false,
  isSourcesActive = false,
  onRegenerate,
  onFeedback,
  onEditMessage,
  onSwitchBranch,
  onOpenSources,
  onOpenCitation,
  onOpenArtifacts,
}) {
  const [showCitations, setShowCitations] = useState(false);
  const [showTools, setShowTools] = useState(false);
  const [copied, setCopied] = useState(false);
  const [highlightedCitation, setHighlightedCitation] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editDraft, setEditDraft] = useState(message.content || '');

  // System compaction checkpoint banner
  if (message.role === 'system') {
    return (
      <div className="my-2 flex flex-col items-center">
        <div className="max-w-2xl rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] px-4 py-2.5 text-xs text-[var(--text-03)] shadow-[var(--shadow-box-00)]">
          <div className="mb-1 flex items-center gap-1.5 font-semibold text-[var(--theme-primary-05)]">
            <Minimize2 className="h-3.5 w-3.5" />
            <span>
              Compacted Earlier Context
              {message.metadata?.compacted_count
                ? ` (${message.metadata.compacted_count} messages)`
                : ''}
            </span>
          </div>
          <div className="whitespace-pre-wrap text-[var(--text-04)]">{message.content}</div>
        </div>
      </div>
    );
  }

  const isUser = message.role === 'user';
  const isTemp = Boolean(message.id?.toString().startsWith('temp-'));
  const citations = Array.isArray(message.citations) ? message.citations : [];
  const toolCalls = Array.isArray(message.metadata?.tool_calls) ? message.metadata.tool_calls : [];
  const runSteps = Array.isArray(message.metadata?.run_steps) ? message.metadata.run_steps : [];
  const userAttachments = Array.isArray(message.metadata?.attachments)
    ? message.metadata.attachments
    : [];
  const activeFeedback = message.feedback || null;

  const handleCopy = async () => {
    if (!message.content) return;
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted environments.
    }
  };

  const handleCitationClick = (citationIndex, citation) => {
    setHighlightedCitation(citationIndex);
    setTimeout(() => setHighlightedCitation(null), 2200);
    if (onOpenCitation) {
      onOpenCitation(message, citationIndex, citation);
    } else {
      setShowCitations(true);
    }
  };

  const handleToggleFeedback = (target) => {
    if (!onFeedback || isTemp) return;
    const nextValue = activeFeedback === target ? null : target;
    onFeedback(message.id, nextValue);
  };

  const handleSubmitEdit = async (event) => {
    event.preventDefault();
    const trimmed = editDraft.trim();
    if (!trimmed || !onEditMessage) return;
    setIsEditing(false);
    if (trimmed === message.content) return;
    await onEditMessage(message.id, trimmed);
  };

  return (
    <div
      className={`group animate-fade-slide-up flex items-start gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
    >
      {!isUser && (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--theme-primary-05)] shadow-[var(--shadow-box-00)]">
          <Bot className="h-4 w-4" />
        </div>
      )}

      <div
        className={`flex max-w-[90%] flex-col sm:max-w-[82%] ${isUser ? 'items-end' : 'items-start'}`}
      >
        <div
          className={`w-full rounded-2xl px-4 py-3 text-sm leading-relaxed ${
            isUser
              ? 'border border-[var(--border-02)] bg-[var(--background-neutral-00)] text-[var(--text-05)] shadow-[var(--shadow-box-00)] dark:bg-[var(--background-tint-03)]'
              : 'border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--text-04)] shadow-[var(--shadow-box-00)]'
          }`}
        >
          {isUser ? (
            isEditing ? (
              <form
                onSubmit={handleSubmitEdit}
                className="min-w-[260px] space-y-2 sm:min-w-[380px]"
              >
                <textarea
                  rows={3}
                  autoFocus
                  value={editDraft}
                  onChange={(e) => setEditDraft(e.target.value)}
                  className="cube-input w-full text-xs leading-relaxed"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditDraft(message.content || '');
                      setIsEditing(false);
                    }}
                    className="cube-btn-secondary px-2.5 py-1 text-xs"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="cube-btn-primary px-3 py-1 text-xs">
                    Save &amp; Branch
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-1.5">
                {(message.metadata?.skill_slug || userAttachments.length > 0) && (
                  <div className="flex flex-wrap items-center gap-1.5 pb-1">
                    {message.metadata?.skill_slug && (
                      <span className="inline-flex items-center gap-1 rounded bg-[var(--theme-primary-01)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--theme-primary-05)]">
                        <Sparkles className="h-2.5 w-2.5" />/{message.metadata.skill_slug}
                      </span>
                    )}
                    {userAttachments.map((att, idx) => (
                      <span
                        key={`${att.title}-${idx}`}
                        className="inline-flex items-center gap-1 rounded border border-[var(--border-01)] bg-[var(--background-tint-01)] px-1.5 py-0.5 text-[10px] text-[var(--text-03)]"
                      >
                        <FileCode2 className="h-2.5 w-2.5" />
                        {att.title}
                      </span>
                    ))}
                  </div>
                )}
                <div className="whitespace-pre-wrap break-words">{message.content}</div>
              </div>
            )
          ) : (
            <div>
              <RunCard
                steps={runSteps}
                isStreaming={isStreaming}
                modelLabel={
                  message.metadata?.model && message.metadata.model !== 'none'
                    ? message.metadata.model
                    : ''
                }
              />

              {message.content ? (
                <MarkdownRenderer
                  content={message.content}
                  citations={citations}
                  onCitationClick={handleCitationClick}
                />
              ) : isStreaming ? (
                <span className="text-xs italic text-[var(--text-03)]">
                  Searching enterprise knowledge &amp; generating answer...
                </span>
              ) : null}

              {isStreaming && (
                <span className="mt-1 inline-block h-4 w-1.5 animate-pulse rounded-xs bg-[var(--theme-primary-05)] align-middle" />
              )}
            </div>
          )}

          {!isUser && !isStreaming && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-01)] pt-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {message.grounded ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-300">
                    <ShieldCheck className="h-3 w-3" />
                    Grounded in {citations.length} {citations.length === 1 ? 'source' : 'sources'}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--background-tint-02)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-03)]">
                    <Sparkles className="h-3 w-3" />
                    {message.metadata?.model && message.metadata.model !== 'none'
                      ? message.metadata.model
                      : 'General AI Response'}
                  </span>
                )}

                {citations.length > 0 &&
                  (() => {
                    const uniqueTypes = Array.from(
                      new Set(citations.map((c) => c.source_type || 'file'))
                    ).slice(0, 3);
                    return (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            onOpenSources
                              ? onOpenSources(message)
                              : setShowCitations((prev) => !prev)
                          }
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                            isSourcesActive
                              ? 'border-[var(--theme-primary-05)] bg-[var(--theme-primary-05)] text-white'
                              : 'border-[var(--border-02)] bg-[var(--background-tint-01)] text-[var(--theme-primary-05)] hover:bg-[var(--theme-primary-01)] dark:text-[var(--theme-primary-04)]'
                          }`}
                        >
                          <span className="flex items-center -space-x-1.5">
                            {uniqueTypes.map((st) => (
                              <span
                                key={st}
                                className="flex h-4 w-4 items-center justify-center rounded-full border border-[var(--border-01)] bg-[var(--background-neutral-00)]"
                              >
                                <SourceTypeIcon sourceType={st} className="h-2.5 w-2.5" />
                              </span>
                            ))}
                          </span>
                          <span>
                            {citations.length} {citations.length === 1 ? 'Source' : 'Sources'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setShowCitations((prev) => !prev)}
                          title={
                            showCitations ? 'Collapse inline excerpts' : 'Expand inline excerpts'
                          }
                          aria-label={
                            showCitations ? 'Hide inline excerpts' : 'Show inline excerpts'
                          }
                          className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-[var(--border-01)] bg-[var(--background-tint-01)] text-[var(--text-03)] hover:text-[var(--text-05)]"
                        >
                          {showCitations ? (
                            <ChevronUp className="h-3 w-3" />
                          ) : (
                            <ChevronDown className="h-3 w-3" />
                          )}
                        </button>
                      </div>
                    );
                  })()}

                {toolCalls.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowTools((prev) => !prev)}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--border-02)] bg-[var(--theme-primary-01)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--theme-primary-05)]"
                  >
                    <Wrench className="h-3 w-3" />
                    <span>
                      {toolCalls.length} {toolCalls.length === 1 ? 'Tool' : 'Tools'} Used
                    </span>
                    {showTools ? (
                      <ChevronUp className="h-3 w-3" />
                    ) : (
                      <ChevronDown className="h-3 w-3" />
                    )}
                  </button>
                )}

                {onOpenArtifacts && extractMarkdownArtifacts([message]).length > 0 && (
                  <button
                    type="button"
                    onClick={() => onOpenArtifacts(message)}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--border-01)] bg-[var(--background-tint-01)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-04)] hover:border-[var(--theme-primary-05)] hover:text-[var(--theme-primary-04)]"
                  >
                    <FileCode2 className="h-3 w-3 text-sky-400" />
                    <span>
                      {extractMarkdownArtifacts([message]).length}{' '}
                      {extractMarkdownArtifacts([message]).length === 1 ? 'Artifact' : 'Artifacts'}
                    </span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1">
                <VersionSwitcher
                  versionIndex={message.version_index}
                  versionCount={message.version_count}
                  siblingIds={message.sibling_ids}
                  onSwitchBranch={onSwitchBranch}
                  disabled={isStreaming}
                />

                <button
                  type="button"
                  onClick={handleCopy}
                  title="Copy response"
                  aria-label="Copy response"
                  className="inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-[11px] font-medium text-[var(--text-03)] transition-colors hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                      <span className="text-emerald-500">Copied</span>
                    </>
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>

                {onFeedback && !isTemp && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleToggleFeedback('up')}
                      title="Helpful answer"
                      aria-label="Thumbs up"
                      aria-pressed={activeFeedback === 'up'}
                      className={`rounded-lg p-1 transition-colors ${
                        activeFeedback === 'up'
                          ? 'bg-emerald-500/20 text-emerald-500'
                          : 'text-[var(--text-03)] hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]'
                      }`}
                    >
                      <ThumbsUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleFeedback('down')}
                      title="Needs improvement"
                      aria-label="Thumbs down"
                      aria-pressed={activeFeedback === 'down'}
                      className={`rounded-lg p-1 transition-colors ${
                        activeFeedback === 'down'
                          ? 'bg-rose-500/20 text-rose-500'
                          : 'text-[var(--text-03)] hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]'
                      }`}
                    >
                      <ThumbsDown className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}

                {canRegenerate && onRegenerate && (
                  <button
                    type="button"
                    disabled={isRegenerating}
                    onClick={onRegenerate}
                    title="Regenerate response"
                    aria-label="Regenerate response"
                    className="inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-[11px] font-medium text-[var(--text-03)] transition-colors hover:bg-[var(--theme-primary-01)] hover:text-[var(--theme-primary-05)] disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${isRegenerating ? 'animate-spin' : ''}`} />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => exportMessageAsMarkdown(message, citations)}
                  title="Export response as Markdown"
                  aria-label="Export response as Markdown"
                  className="rounded-lg p-1 text-[var(--text-03)] transition-colors hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]"
                >
                  <Download className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {!isUser && showTools && toolCalls.length > 0 && (
            <div className="mt-2.5 space-y-1.5">
              {toolCalls.map((trace, idx) => (
                <div
                  key={`${trace.tool}-${idx}`}
                  className="rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)] p-2.5 text-[11px]"
                >
                  <div className="flex items-center justify-between gap-2 font-semibold text-[var(--theme-primary-05)]">
                    <span>{trace.tool}</span>
                    <span>{trace.success ? 'Success' : 'Failed'}</span>
                  </div>
                  {trace.summary && (
                    <p className="mt-1 line-clamp-2 text-[var(--text-03)]">{trace.summary}</p>
                  )}
                </div>
              ))}
            </div>
          )}

          {!isUser && showCitations && citations.length > 0 && (
            <div className="mt-2.5 space-y-2">
              {citations.map((cite, idx) => {
                const isHighlighted = highlightedCitation === idx;
                return (
                  <div
                    key={`${cite.document_id}-${cite.chunk_index}-${idx}`}
                    className={`rounded-xl border p-2.5 text-xs transition-all ${
                      isHighlighted
                        ? 'border-[var(--theme-primary-05)] bg-[var(--theme-primary-01)] ring-2 ring-[var(--theme-primary-05)]/30'
                        : 'border-[var(--border-01)] bg-[var(--background-tint-01)]'
                    }`}
                  >
                    <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[var(--theme-primary-05)] dark:text-[var(--theme-primary-04)]">
                      <button
                        type="button"
                        onClick={() => onOpenCitation?.(message, idx, cite)}
                        className="inline-flex items-center gap-1.5 text-left hover:underline"
                      >
                        <SourceTypeIcon sourceType={cite.source_type} className="h-3.5 w-3.5" />
                        <span>
                          [{idx + 1}] {formatSourceTitle(cite, idx)} • Chunk {cite.chunk_index}
                        </span>
                      </button>
                      {typeof cite.score === 'number' && (
                        <span className="rounded bg-[var(--theme-primary-01)] px-1.5 py-0.5 text-[10px]">
                          Match {(cite.score * 100).toFixed(0)}%
                        </span>
                      )}
                    </div>
                    <p className="line-clamp-4 text-[11px] leading-relaxed text-[var(--text-03)]">
                      {cite.snippet}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* User Message Actions: Inline Edit + Version Branch Switcher */}
        {isUser && !isEditing && !isTemp && (
          <div className="mt-1 flex items-center gap-1.5 px-1">
            <VersionSwitcher
              versionIndex={message.version_index}
              versionCount={message.version_count}
              siblingIds={message.sibling_ids}
              onSwitchBranch={onSwitchBranch}
              disabled={isStreaming}
            />
            {onEditMessage && (
              <button
                type="button"
                disabled={isStreaming}
                onClick={() => {
                  setEditDraft(message.content || '');
                  setIsEditing(true);
                }}
                title="Edit prompt and branch conversation"
                aria-label="Edit message"
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-[var(--text-02)] opacity-0 transition-opacity group-hover:opacity-100 hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)] focus:opacity-100"
              >
                <Pencil className="h-3 w-3" />
                <span>Edit</span>
              </button>
            )}
          </div>
        )}
      </div>

      {isUser && (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-02)] text-[var(--text-04)]">
          <User className="h-4 w-4" />
        </div>
      )}
    </div>
  );
}
