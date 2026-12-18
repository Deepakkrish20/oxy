import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, Loader2, MessageCircle, Send, Sparkles, Square, X } from 'lucide-react';
import chatbotDark from '@/assets/chatbot-dark.jpg';
import chatbotLight from '@/assets/chatbot-light.jpg';
import { ChatMessageBubble } from '@/features/chat/components/ChatMessageBubble';
import { ChatOptionsBar } from '@/features/chat/components/ChatOptionsBar';
import { ConversationSidebar } from '@/features/chat/components/ConversationSidebar';
import { useAgentsQuery } from '@/hooks/useAgentQueries';
import {
  CHAT_QUERY_KEYS,
  useConversationMessagesQuery,
  useConversationsQuery,
  useDeleteConversationMutation,
  useSendMessageMutation,
} from '@/hooks/useChatQueries';
import { useKnowledgeBasesQuery } from '@/hooks/useKnowledgeBaseQueries';
import { chatService } from '@/services/chatService';

const QUICK_PROMPTS = [
  'Summarize the key points from my uploaded documents',
  'What policies or onboarding guidelines are in the knowledge base?',
  'Explain how our RAG workspace handles sources and citations',
];

export function ChatPage() {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [selectedAgentId, setSelectedAgentId] = useState(() => searchParams.get('agentId') || '');
  const [draft, setDraft] = useState('');
  const [selectedKbIds, setSelectedKbIds] = useState([]);
  const [streamEnabled, setStreamEnabled] = useState(true);
  const [allowGeneralFallback, setAllowGeneralFallback] = useState(true);
  const [localMessages, setLocalMessages] = useState([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [chatError, setChatError] = useState(null);

  const abortRef = useRef(null);
  const messagesEndRef = useRef(null);

  const agentsQuery = useAgentsQuery();
  const conversationsQuery = useConversationsQuery();
  const messagesQuery = useConversationMessagesQuery(activeConversationId);
  const knowledgeBasesQuery = useKnowledgeBasesQuery();
  const sendMessageMutation = useSendMessageMutation();
  const deleteConversationMutation = useDeleteConversationMutation();

  const agents = agentsQuery.data?.data?.items || [];
  const conversations = conversationsQuery.data?.data?.items || [];
  const knowledgeBases = knowledgeBasesQuery.data?.data?.items || [];
  const serverMessages = useMemo(() => messagesQuery.data?.data?.items || [], [messagesQuery.data]);

  const displayedMessages =
    isStreaming || sendMessageMutation.isPending || !activeConversationId
      ? localMessages
      : localMessages.length > 0 && localMessages[0]?.conversation_id === activeConversationId
        ? localMessages
        : serverMessages;

  useEffect(() => {
    if (activeConversationId && !isStreaming && serverMessages.length > 0) {
      setLocalMessages(serverMessages);
    }
  }, [activeConversationId, isStreaming, serverMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [displayedMessages.length, isStreaming]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleToggleKb = (kbId) => {
    setSelectedKbIds((prev) =>
      prev.includes(kbId) ? prev.filter((id) => id !== kbId) : [...prev, kbId]
    );
  };

  const handleNewChat = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setActiveConversationId(null);
    setLocalMessages([]);
    setChatError(null);
  };

  const handleSelectConversation = (conversationId) => {
    if (isStreaming) {
      abortRef.current?.abort();
      setIsStreaming(false);
    }
    setChatError(null);
    setLocalMessages([]);
    setActiveConversationId(conversationId);
  };

  const handleDeleteConversation = async (conversationId) => {
    try {
      await deleteConversationMutation.mutateAsync(conversationId);
      if (activeConversationId === conversationId) {
        setActiveConversationId(null);
        setLocalMessages([]);
      }
    } catch (error) {
      setChatError(error.message || 'Failed to delete conversation.');
    }
  };

  const handleStopStreaming = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
  };

  const handleSend = async (promptText) => {
    const trimmed = (promptText ?? draft).trim();
    if (!trimmed || isStreaming || sendMessageMutation.isPending) {
      return;
    }

    setChatError(null);
    setDraft('');

    const optimisticUserMsg = {
      id: `temp-user-${Date.now()}`,
      conversation_id: activeConversationId,
      role: 'user',
      content: trimmed,
      citations: [],
      grounded: false,
    };

    const baseMessages = displayedMessages;
    const payload = {
      conversation_id: activeConversationId,
      agent_id: selectedAgentId || null,
      knowledge_base_ids: selectedKbIds,
      message: trimmed,
      stream: streamEnabled,
      allow_general_fallback: allowGeneralFallback,
    };

    if (!streamEnabled) {
      setLocalMessages([...baseMessages, optimisticUserMsg]);
      try {
        const response = await sendMessageMutation.mutateAsync(payload);
        const assistantMsg = response?.data;
        if (assistantMsg?.conversation_id) {
          setActiveConversationId(assistantMsg.conversation_id);
        }
        setLocalMessages([...baseMessages, optimisticUserMsg, assistantMsg]);
      } catch (error) {
        setLocalMessages(baseMessages);
        setDraft(trimmed);
        setChatError(error.message || 'Failed to send message.');
      }
      return;
    }

    const tempAssistantId = `temp-assistant-${Date.now()}`;
    const optimisticAssistant = {
      id: tempAssistantId,
      conversation_id: activeConversationId,
      role: 'assistant',
      content: '',
      citations: [],
      grounded: false,
    };

    setLocalMessages([...baseMessages, optimisticUserMsg, optimisticAssistant]);
    setIsStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    let receivedToken = false;

    try {
      let resolvedConversationId = activeConversationId;

      await chatService.streamChatCompletion(payload, {
        signal: controller.signal,
        onMetadata: (meta) => {
          if (meta?.conversation_id) {
            resolvedConversationId = meta.conversation_id;
            setActiveConversationId(meta.conversation_id);
          }
          setLocalMessages((prev) =>
            prev.map((msg) =>
              msg.id === tempAssistantId
                ? {
                    ...msg,
                    conversation_id: meta?.conversation_id || msg.conversation_id,
                    grounded: Boolean(meta?.grounded),
                    citations: Array.isArray(meta?.citations) ? meta.citations : [],
                  }
                : msg
            )
          );
        },
        onToken: (chunk) => {
          const tokenText = chunk?.token ?? '';
          if (!tokenText) return;
          receivedToken = true;
          setLocalMessages((prev) =>
            prev.map((msg) =>
              msg.id === tempAssistantId ? { ...msg, content: `${msg.content}${tokenText}` } : msg
            )
          );
        },
        onDone: (donePayload) => {
          receivedToken = true;
          const finalMsg = donePayload?.message;
          if (finalMsg) {
            resolvedConversationId = finalMsg.conversation_id || resolvedConversationId;
            if (resolvedConversationId) {
              setActiveConversationId(resolvedConversationId);
            }
            setLocalMessages((prev) =>
              prev.map((msg) => (msg.id === tempAssistantId ? finalMsg : msg))
            );
          }
        },
      });

      queryClient.invalidateQueries({ queryKey: CHAT_QUERY_KEYS.conversations });
      if (resolvedConversationId) {
        queryClient.invalidateQueries({
          queryKey: CHAT_QUERY_KEYS.messages(resolvedConversationId),
        });
      }
    } catch (error) {
      if (error.name !== 'AbortError') {
        if (!receivedToken) {
          setLocalMessages(baseMessages);
          setDraft(trimmed);
        }
        setChatError(error.message || 'Streaming chat failed.');
      }
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  return (
    <div className="space-y-4 pb-6">
      {/* Banner Header matching Rakshana Light/Dark Wave Aesthetic */}
      <section className="theme-transition relative overflow-hidden rounded-2xl border border-blue-200/80 bg-gradient-to-r from-[#eef5ff] via-[#e4eeff] to-[#dbe9ff] px-5 py-4 shadow-xs sm:px-6 dark:border-sky-400/20 dark:bg-gradient-to-r dark:from-[#081533] dark:via-[#0b1d45] dark:to-[#112a63]">
        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-md shadow-blue-500/30">
              <MessageCircle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl dark:text-white">
                Enterprise AI Chat
              </h2>
              <p className="text-xs text-slate-600 sm:text-sm dark:text-slate-300">
                Ask grounded questions across your indexed knowledge bases with live citations.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Main Split Chat Workspace */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-stretch">
        <ConversationSidebar
          conversations={conversations}
          isLoading={conversationsQuery.isLoading}
          activeConversationId={activeConversationId}
          deletingId={
            deleteConversationMutation.isPending ? deleteConversationMutation.variables : null
          }
          onSelectConversation={handleSelectConversation}
          onNewChat={handleNewChat}
          onDeleteConversation={handleDeleteConversation}
        />

        {/* Chat Thread & Composer */}
        <section className="theme-transition flex min-h-[560px] flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200/85 bg-white/90 shadow-sm backdrop-blur-xl dark:border-sky-400/18 dark:bg-[#081533]/88 dark:shadow-xl dark:shadow-black/35">
          <ChatOptionsBar
            agents={agents}
            selectedAgentId={selectedAgentId}
            onSelectAgent={setSelectedAgentId}
            knowledgeBases={knowledgeBases}
            selectedKbIds={selectedKbIds}
            onToggleKb={handleToggleKb}
            onClearKbs={() => setSelectedKbIds([])}
            streamEnabled={streamEnabled}
            onToggleStream={setStreamEnabled}
            allowGeneralFallback={allowGeneralFallback}
            onToggleFallback={setAllowGeneralFallback}
          />

          {/* Messages Viewport */}
          <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
            {messagesQuery.isLoading && activeConversationId ? (
              <div className="flex h-64 items-center justify-center text-sm text-slate-500 dark:text-slate-400">
                <Loader2 className="mr-2 h-5 w-5 animate-spin text-blue-500" />
                Loading conversation history...
              </div>
            ) : displayedMessages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center py-8 text-center">
                <div className="mb-4 h-28 w-28 overflow-hidden rounded-2xl border border-blue-200/80 shadow-md dark:border-sky-400/30">
                  <img
                    src={chatbotLight}
                    alt="Enterprise AI Assistant"
                    className="h-full w-full object-cover dark:hidden"
                  />
                  <img
                    src={chatbotDark}
                    alt="Enterprise AI Assistant"
                    className="hidden h-full w-full object-cover dark:block"
                  />
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  How can I help your team today?
                </h3>
                <p className="mt-1 max-w-md text-xs text-slate-600 sm:text-sm dark:text-slate-300">
                  Select specific knowledge bases above or ask across all accessible documents.
                </p>

                <div className="mt-6 grid w-full max-w-2xl gap-2.5 sm:grid-cols-3">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => handleSend(prompt)}
                      className="theme-transition rounded-xl border border-slate-200/90 bg-slate-50/85 p-3 text-left text-xs font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50/70 dark:border-sky-400/20 dark:bg-[#0d1d42]/80 dark:text-slate-200 dark:hover:border-sky-400/50 dark:hover:bg-[#13295c]"
                    >
                      <Sparkles className="mb-1.5 h-3.5 w-3.5 text-blue-500 dark:text-sky-400" />
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              displayedMessages.map((msg, idx) => (
                <ChatMessageBubble
                  key={msg.id || idx}
                  message={msg}
                  isStreaming={isStreaming && idx === displayedMessages.length - 1}
                />
              ))
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Error Notice */}
          {chatError && (
            <div
              role="alert"
              className="mx-4 mb-2 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-800 dark:border-rose-500/35 dark:bg-[#381227]/85 dark:text-rose-200"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{chatError}</span>
              </div>
              <button
                type="button"
                onClick={() => setChatError(null)}
                aria-label="Dismiss error"
                className="rounded p-0.5 hover:bg-black/5 dark:hover:bg-white/10"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Composer */}
          <form
            onSubmit={(event) => {
              event.preventDefault();
              handleSend();
            }}
            className="border-t border-slate-200/80 bg-slate-50/75 p-3 sm:p-4 dark:border-sky-400/15 dark:bg-[#071128]/75"
          >
            <div className="flex items-end gap-2.5">
              <textarea
                rows={2}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="Ask a question about your documents..."
                className="theme-transition flex-1 resize-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-sky-400/25 dark:bg-[#0d1d42] dark:text-slate-100 dark:placeholder:text-slate-400"
              />

              {isStreaming ? (
                <button
                  type="button"
                  onClick={handleStopStreaming}
                  className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-rose-600 px-4 text-xs font-semibold text-white shadow-sm hover:bg-rose-700"
                >
                  <Square className="h-3.5 w-3.5" />
                  <span>Stop</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!draft.trim() || sendMessageMutation.isPending}
                  className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 text-xs font-semibold text-white shadow-sm shadow-blue-500/25 hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50"
                >
                  {sendMessageMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  <span>Send</span>
                </button>
              )}
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
