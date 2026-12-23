import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  AtSign,
  BookOpen,
  Bot,
  Cpu,
  FileCode2,
  GitBranch,
  Globe,
  Image as ImageIcon,
  ListPlus,
  Loader2,
  Paperclip,
  Slash,
  Sparkles,
  Square,
  Terminal,
  X,
} from 'lucide-react';
import { ActionsPopover } from '@/features/chat/components/ActionsPopover';
import { EntryPickerPopover } from '@/features/chat/components/EntryPickerPopover';
import { MultiModelSelector } from '@/features/chat/components/MultiModelSelector';
import { QueuedMessageBar } from '@/features/chat/components/QueuedMessageBar';

const PASTE_TILE_CHAR_THRESHOLD = 450;
const PASTE_TILE_LINE_THRESHOLD = 10;

function detectTriggerToken(text, caretPos) {
  const beforeCaret = text.slice(0, caretPos);
  const match = beforeCaret.match(/(^|\s)([/@])([^\s/@]*)$/);
  if (!match) return null;
  return {
    trigger: match[2],
    query: match[3] || '',
    startIndex: beforeCaret.length - match[3].length - 1,
    endIndex: caretPos,
  };
}

export function ChatComposer({
  draft,
  onDraftChange,
  onSend,
  onQueueMessage,
  queuedMessages = [],
  onSendQueuedNow,
  onEditQueued,
  onDiscardQueued,
  onStopStreaming,
  isStreaming = false,
  isPending = false,
  isUploading = false,
  canUpload = false,
  targetKbName = '',
  onQuickUpload,
  skills = [],
  selectedSkill = null,
  onSelectSkill,
  agents = [],
  selectedAgent = null,
  onSelectAgent,
  models = [],
  selectedModelKeys = [],
  onChangeSelectedModels,
  temperature = 0.2,
  onChangeTemperature,
  reasoningEffort = 'medium',
  onChangeReasoningEffort,
  allowTemperatureControl = true,
  allowReasoningControl = true,
  autoModeEnabled = false,
  pasteTiles = [],
  onAddPasteTile,
  onRemovePasteTile,
  deepResearchEnabled = false,
  onToggleDeepResearch,
  knowledgeBases = [],
  selectedKbIds = [],
  onChangeSelectedKbs,
  internalSearchEnabled = true,
  onToggleInternalSearch,
  webSearchEnabled = false,
  onToggleWebSearch,
  codeInterpreterEnabled = false,
  onToggleCodeInterpreter,
  imageGenConfigured = false,
  imageGenEnabled = false,
  onToggleImageGen,
  integrations = [],
  selectedIntegrationIds = [],
  onToggleIntegration,
}) {
  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);

  const [pickerState, setPickerState] = useState(null); // { trigger, query, startIndex, endIndex }
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [previewTile, setPreviewTile] = useState(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`;
  }, [draft]);

  const pickerEntries = useMemo(() => {
    if (!pickerState) return [];
    const q = pickerState.query.toLowerCase();
    if (pickerState.trigger === '/') {
      return skills.filter(
        (s) => s.slug.toLowerCase().includes(q) || s.name.toLowerCase().includes(q)
      );
    }
    return agents.filter((a) => a.name.toLowerCase().includes(q));
  }, [pickerState, skills, agents]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [pickerState?.trigger, pickerState?.query]);

  const handleSelectPickerEntry = (entry) => {
    if (!pickerState) return;
    const before = draft.slice(0, pickerState.startIndex);
    const after = draft.slice(pickerState.endIndex);
    const nextDraft = `${before}${after}`.replace(/^\s+/, '');
    onDraftChange(nextDraft);

    if (pickerState.trigger === '/') {
      onSelectSkill?.(entry);
    } else {
      onSelectAgent?.(entry.id);
    }
    setPickerState(null);
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const handleTextChange = (event) => {
    const val = event.target.value;
    onDraftChange(val);
    const caret = event.target.selectionStart ?? val.length;
    const detected = detectTriggerToken(val, caret);
    setPickerState(detected);
  };

  const handlePaste = (event) => {
    const pastedText = event.clipboardData?.getData('text/plain') || '';
    const lineCount = pastedText ? pastedText.split(/\r?\n/).length : 0;
    if (
      onAddPasteTile &&
      (pastedText.length >= PASTE_TILE_CHAR_THRESHOLD || lineCount >= PASTE_TILE_LINE_THRESHOLD)
    ) {
      event.preventDefault();
      const firstMeaningful =
        pastedText
          .split(/\r?\n/)
          .map((l) => l.trim())
          .find(Boolean) || 'Pasted Snippet';
      const title =
        firstMeaningful.length > 36 ? `${firstMeaningful.slice(0, 36)}...` : firstMeaningful;
      onAddPasteTile({
        id: `paste-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        content: pastedText,
        charCount: pastedText.length,
        lineCount,
      });
    }
  };

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file && onQuickUpload) {
      await onQuickUpload(file);
    }
  };

  const triggerManualPicker = (char) => {
    const prefix = draft && !draft.endsWith(' ') ? `${draft} ${char}` : `${draft}${char}`;
    onDraftChange(prefix);
    setPickerState({
      trigger: char,
      query: '',
      startIndex: prefix.length - 1,
      endIndex: prefix.length,
    });
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const submitOrQueue = () => {
    if (!draft.trim() && pasteTiles.length === 0) return;
    if (isStreaming || isPending) {
      onQueueMessage?.(draft.trim());
      return;
    }
    onSend();
  };

  const selectedIntegrations = integrations.filter((i) => selectedIntegrationIds.includes(i.id));
  const hasContextChips = Boolean(
    selectedSkill ||
      selectedAgent ||
      pasteTiles.length > 0 ||
      webSearchEnabled ||
      codeInterpreterEnabled ||
      imageGenEnabled ||
      !internalSearchEnabled ||
      selectedIntegrations.length > 0
  );
  const canSubmit = Boolean(draft.trim() || pasteTiles.length > 0);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submitOrQueue();
      }}
      className="theme-transition shrink-0 bg-transparent px-4 pt-2 pb-3 sm:px-6"
    >
      <div className="mx-auto max-w-3xl">
        <QueuedMessageBar
          queuedMessages={queuedMessages}
          onSendNow={onSendQueuedNow}
          onEdit={onEditQueued}
          onDiscard={onDiscardQueued}
          disabled={isStreaming || isPending}
        />

        {previewTile && (
          <div className="mb-2 rounded-2xl border border-[var(--border-02)] bg-[var(--background-neutral-00)] p-3 text-xs shadow-[var(--shadow-box-00)]">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="font-semibold text-[var(--text-05)]">{previewTile.title}</span>
              <button
                type="button"
                onClick={() => setPreviewTile(null)}
                className="rounded p-1 text-[var(--text-02)] hover:text-[var(--text-05)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <pre className="max-h-40 overflow-auto rounded-lg bg-[var(--background-tint-01)] p-2 font-mono text-[11px] whitespace-pre-wrap text-[var(--text-04)]">
              {previewTile.content}
            </pre>
          </div>
        )}

        <div className="cube-composer-accent theme-transition relative rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] px-3 pt-3 pb-2 shadow-[var(--shadow-box-01)] focus-within:border-[var(--border-02)]">
          <EntryPickerPopover
            open={Boolean(pickerState && pickerEntries.length > 0)}
            trigger={pickerState?.trigger || '/'}
            entries={pickerEntries}
            selectedIndex={selectedIndex}
            onHoverIndex={setSelectedIndex}
            onSelect={handleSelectPickerEntry}
          />

          {/* Row 1: Attached Paste Tiles, /Skill Chip, @Agent Chip */}
          {hasContextChips && (
            <div className="mb-2 flex flex-wrap items-center gap-1.5 border-b border-[var(--border-01)] pb-2">
              {selectedSkill && (
                <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--theme-primary-05)] bg-[var(--theme-primary-01)] px-2 py-1 text-[11px] font-semibold text-[var(--theme-primary-05)] dark:text-[var(--theme-primary-04)]">
                  <Sparkles className="h-3 w-3" />
                  <span>/{selectedSkill.slug}</span>
                  <button
                    type="button"
                    onClick={() => onSelectSkill?.(null)}
                    aria-label="Remove skill"
                    className="rounded p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}

              {selectedAgent && (
                <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-02)] bg-[var(--background-tint-02)] px-2 py-1 text-[11px] font-semibold text-[var(--text-05)]">
                  <Bot className="h-3 w-3 text-[var(--theme-primary-05)]" />
                  <span>@{selectedAgent.name}</span>
                  <button
                    type="button"
                    onClick={() => onSelectAgent?.('')}
                    aria-label="Clear mentioned agent"
                    className="rounded p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}

              {!internalSearchEnabled && (
                <span className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[11px] font-medium text-amber-400">
                  <span>Internal Search Off</span>
                  <button
                    type="button"
                    onClick={() => onToggleInternalSearch?.(true)}
                    aria-label="Re-enable internal search"
                    className="rounded p-0.5 hover:bg-black/10"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}

              {webSearchEnabled && (
                <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--theme-primary-05)]/50 bg-[var(--theme-primary-01)] px-2 py-1 text-[11px] font-semibold text-[var(--theme-primary-05)]">
                  <Globe className="h-3 w-3" />
                  <span>Web Search</span>
                  <button
                    type="button"
                    onClick={() => onToggleWebSearch?.(false)}
                    aria-label="Disable web search"
                    className="rounded p-0.5 hover:bg-black/10"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}

              {codeInterpreterEnabled && (
                <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-[11px] font-semibold text-emerald-400">
                  <Terminal className="h-3 w-3" />
                  <span>Code Interpreter</span>
                  <button
                    type="button"
                    onClick={() => onToggleCodeInterpreter?.(false)}
                    aria-label="Disable code interpreter"
                    className="rounded p-0.5 hover:bg-black/10"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}

              {imageGenEnabled && (
                <span className="inline-flex items-center gap-1 rounded-lg border border-violet-500/40 bg-violet-500/10 px-2 py-1 text-[11px] font-semibold text-violet-300">
                  <ImageIcon className="h-3 w-3" />
                  <span>Image Generation</span>
                  <button
                    type="button"
                    onClick={() => onToggleImageGen?.(false)}
                    aria-label="Disable image generation"
                    className="rounded p-0.5 hover:bg-black/10"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}

              {selectedIntegrations.map((item) => (
                <span
                  key={item.id}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-02)] bg-[var(--background-tint-02)] px-2 py-1 text-[11px] font-medium text-[var(--text-05)]"
                >
                  <Cpu className="h-3 w-3 text-[var(--theme-primary-05)]" />
                  <span>{item.name}</span>
                  <button
                    type="button"
                    onClick={() => onToggleIntegration?.(item.id)}
                    aria-label={`Remove ${item.name}`}
                    className="rounded p-0.5 hover:bg-black/10"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}

              {pasteTiles.map((tile) => (
                <div
                  key={tile.id}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-01)] bg-[var(--background-tint-01)] px-2 py-1 text-[11px] text-[var(--text-04)]"
                >
                  <button
                    type="button"
                    onClick={() => setPreviewTile((prev) => (prev?.id === tile.id ? null : tile))}
                    className="inline-flex items-center gap-1.5 hover:text-[var(--text-05)]"
                  >
                    <FileCode2 className="h-3 w-3 text-[var(--theme-primary-05)]" />
                    <span className="max-w-[140px] truncate font-medium">{tile.title}</span>
                    <span className="text-[10px] text-[var(--text-02)]">
                      ({tile.lineCount}L • {tile.charCount}c)
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemovePasteTile?.(tile.id)}
                    aria-label="Remove pasted snippet"
                    className="rounded p-0.5 text-[var(--text-02)] hover:text-rose-500"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Row 2: Rich Multiline Prompt Textarea */}
          <textarea
            ref={textareaRef}
            rows={1}
            value={draft}
            onChange={handleTextChange}
            onPaste={handlePaste}
            onKeyDown={(event) => {
              if (pickerState && pickerEntries.length > 0) {
                if (event.key === 'ArrowDown') {
                  event.preventDefault();
                  setSelectedIndex((prev) => (prev + 1) % pickerEntries.length);
                  return;
                }
                if (event.key === 'ArrowUp') {
                  event.preventDefault();
                  setSelectedIndex(
                    (prev) => (prev - 1 + pickerEntries.length) % pickerEntries.length
                  );
                  return;
                }
                if (event.key === 'Enter' || event.key === 'Tab') {
                  event.preventDefault();
                  handleSelectPickerEntry(pickerEntries[selectedIndex]);
                  return;
                }
                if (event.key === 'Escape') {
                  event.preventDefault();
                  setPickerState(null);
                  return;
                }
              }
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                submitOrQueue();
              }
            }}
            placeholder="Ask anything, @ to mention agents, / for skills..."
            className="max-h-42 min-h-[42px] w-full resize-none bg-transparent px-2 py-1.5 text-sm text-[var(--text-05)] placeholder:text-[var(--text-02)] focus:outline-none"
          />

          {/* Row 3: Rich Control Toolbar */}
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-01)]/70 pt-2">
            <div className="flex flex-wrap items-center gap-1">
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.doc,.docx,.ppt,.pptx,.csv,.xlsx,.xls,.txt,.md"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                disabled={!canUpload || isUploading}
                onClick={() => fileInputRef.current?.click()}
                title={
                  canUpload
                    ? `Attach & index document into ${targetKbName || 'knowledge base'}`
                    : 'Create a Knowledge Base first to attach documents'
                }
                aria-label="Quick upload document"
                className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-medium text-[var(--text-03)] transition-colors hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isUploading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--theme-primary-05)]" />
                ) : (
                  <Paperclip className="h-3.5 w-3.5" />
                )}
                <span>{isUploading ? 'Uploading...' : 'Attach'}</span>
              </button>

              <ActionsPopover
                disabled={isStreaming}
                knowledgeBases={knowledgeBases}
                selectedKbIds={selectedKbIds}
                onChangeSelectedKbs={onChangeSelectedKbs}
                internalSearchEnabled={internalSearchEnabled}
                onToggleInternalSearch={onToggleInternalSearch}
                webSearchEnabled={webSearchEnabled}
                onToggleWebSearch={onToggleWebSearch}
                codeInterpreterEnabled={codeInterpreterEnabled}
                onToggleCodeInterpreter={onToggleCodeInterpreter}
                imageGenConfigured={imageGenConfigured}
                imageGenEnabled={imageGenEnabled}
                onToggleImageGen={onToggleImageGen}
                integrations={integrations}
                selectedIntegrationIds={selectedIntegrationIds}
                onToggleIntegration={onToggleIntegration}
              />

              {skills.length > 0 && (
                <button
                  type="button"
                  onClick={() => triggerManualPicker('/')}
                  title="Insert a /skill directive"
                  aria-label="Open skills menu"
                  className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-medium text-[var(--text-03)] transition-colors hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]"
                >
                  <Slash className="h-3 w-3" />
                  <span className="hidden sm:inline">Skills</span>
                </button>
              )}

              {agents.length > 0 && (
                <button
                  type="button"
                  onClick={() => triggerManualPicker('@')}
                  title="Mention an @Agent"
                  aria-label="Open agents menu"
                  className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-medium text-[var(--text-03)] transition-colors hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]"
                >
                  <AtSign className="h-3 w-3" />
                  <span className="hidden sm:inline">Agent</span>
                </button>
              )}

              {targetKbName && (
                <span className="hidden items-center gap-1 px-1.5 text-[11px] text-[var(--text-02)] md:inline-flex">
                  <BookOpen className="h-3 w-3 text-[var(--text-03)]" />
                  <span className="max-w-[130px] truncate">{targetKbName}</span>
                </span>
              )}

              {onToggleDeepResearch && (
                <button
                  type="button"
                  disabled={isStreaming}
                  aria-pressed={deepResearchEnabled}
                  onClick={() => onToggleDeepResearch((prev) => !prev)}
                  title="Enable multi-subagent Deep Research planner and cited report synthesis"
                  className={`inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-xs font-medium transition-colors disabled:opacity-50 ${
                    deepResearchEnabled
                      ? 'border-sky-500/50 bg-sky-500/15 text-sky-300'
                      : 'border-transparent text-[var(--text-03)] hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]'
                  }`}
                >
                  <GitBranch className="h-3.5 w-3.5" />
                  <span>Deep Research</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <MultiModelSelector
                models={models}
                selectedModelKeys={selectedModelKeys}
                onChangeSelectedModels={onChangeSelectedModels}
                temperature={temperature}
                onChangeTemperature={onChangeTemperature}
                reasoningEffort={reasoningEffort}
                onChangeReasoningEffort={onChangeReasoningEffort}
                allowTemperatureControl={allowTemperatureControl}
                allowReasoningControl={allowReasoningControl}
                autoModeEnabled={autoModeEnabled}
                disabled={isStreaming}
              />

              {isStreaming ? (
                <div className="flex items-center gap-1.5">
                  {canSubmit && onQueueMessage && (
                    <button
                      type="button"
                      onClick={() => onQueueMessage(draft.trim())}
                      title="Queue follow-up message"
                      aria-label="Queue follow-up message"
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-02)] bg-[var(--background-tint-01)] px-2.5 text-xs font-semibold text-[var(--text-05)] hover:border-[var(--theme-primary-05)]"
                    >
                      <ListPlus className="h-3.5 w-3.5 text-[var(--theme-primary-05)]" />
                      <span>Queue</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onStopStreaming}
                    aria-label="Stop streaming"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-rose-600 text-white transition-colors hover:bg-rose-700"
                  >
                    <Square className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="submit"
                  disabled={!canSubmit || isPending}
                  aria-label="Send message"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--theme-primary-05)] text-white transition-colors hover:bg-[var(--theme-primary-04)] disabled:bg-[var(--background-tint-03)] disabled:text-[var(--text-02)]"
                >
                  {isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ArrowUp className="h-4 w-4" />
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
