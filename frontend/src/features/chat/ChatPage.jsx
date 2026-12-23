import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Loader2, Sparkles, UploadCloud, X } from 'lucide-react';
import { CubeLogo } from '@/components/brand/CubeLogo';
import { ROUTES } from '@/constants/routes';
import { ChatComposer } from '@/features/chat/components/ChatComposer';
import { ChatMessageBubble } from '@/features/chat/components/ChatMessageBubble';
import { ChatOptionsBar } from '@/features/chat/components/ChatOptionsBar';
import { ChatRightPanel } from '@/features/chat/components/ChatRightPanel';
import { ConversationSidebar } from '@/features/chat/components/ConversationSidebar';
import { useAgentsQuery } from '@/hooks/useAgentQueries';
import {
  CHAT_QUERY_KEYS,
  useActivateBranchMutation,
  useChatSkillsQuery,
  useCompactConversationMutation,
  useConversationMessagesQuery,
  useConversationsQuery,
  useDeleteConversationMutation,
  useEditMessageMutation,
  useMessageFeedbackMutation,
  useRegenerateMessageMutation,
  useSendMessageMutation,
  useUpdateConversationMutation,
} from '@/hooks/useChatQueries';
import { useUploadDocumentMutation } from '@/hooks/useDocumentQueries';
import { useIntegrationsQuery } from '@/hooks/useCustomizeQueries';
import { useKnowledgeBasesQuery } from '@/hooks/useKnowledgeBaseQueries';
import { useLlmModelsQuery, usePublicWorkspaceConfigQuery } from '@/hooks/useLlmQueries';
import { PROJECTS_QUERY_KEYS, useProjectsQuery } from '@/hooks/useProjectQueries';
import { chatService } from '@/services/chatService';
import { useAppStore } from '@/store/useAppStore';

const QUICK_PROMPTS = [
  'Summarize the key points from my uploaded documents',
  'What policies or onboarding guidelines are in the knowledge base?',
  'Explain how our RAG workspace handles sources and citations',
];

const FOLLOW_UP_CHIPS = [
  'Summarize this in 3 concise bullet points',
  'What are the key action items or policy deadlines?',
  'Which source document gives the most detail?',
];

export function ChatPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const chatResetCounter = useAppStore((state) => state.chatResetCounter);
  const [activeConversationId, setActiveConversationId] = useState(
    () => searchParams.get('conversation') || null
  );
  const [selectedAgentId, setSelectedAgentId] = useState(() => searchParams.get('agentId') || '');
  const [selectedProjectId, setSelectedProjectId] = useState(
    () => searchParams.get('projectId') || ''
  );
  const [selectedModelKeys, setSelectedModelKeys] = useState([]);
  const [temperature, setTemperature] = useState(0.2);
  const [reasoningEffort, setReasoningEffort] = useState('medium');
  const [selectedSkill, setSelectedSkill] = useState(null);
  const [pasteTiles, setPasteTiles] = useState([]);
  const [queuedMessages, setQueuedMessages] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const [rightPanelOpen, setRightPanelOpen] = useState(false);
  const [rightPanelTab, setRightPanelTab] = useState('sources');
  const [focusedSourcesMsgId, setFocusedSourcesMsgId] = useState(null);
  const [selectedCitation, setSelectedCitation] = useState(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [draft, setDraft] = useState('');
  const [selectedKbIds, setSelectedKbIds] = useState([]);
  const [streamEnabled, setStreamEnabled] = useState(true);
  const [deepResearchEnabled, setDeepResearchEnabled] = useState(false);
  const [internalSearchEnabled, setInternalSearchEnabled] = useState(true);
  const [webSearchEnabled, setWebSearchEnabled] = useState(false);
  const [codeInterpreterEnabled, setCodeInterpreterEnabled] = useState(false);
  const [imageGenEnabled, setImageGenEnabled] = useState(false);
  const [selectedIntegrationIds, setSelectedIntegrationIds] = useState([]);
  const [allowGeneralFallback, setAllowGeneralFallback] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [localMessages, setLocalMessages] = useState([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [chatError, setChatError] = useState(null);
  const [chatNotice, setChatNotice] = useState(null);

  const abortRef = useRef(null);
  const messagesEndRef = useRef(null);
  const launchedPromptRef = useRef(false);
  const sendLatestRef = useRef(null);
  const prevSearchConvRef = useRef(searchParams.get('conversation'));
  const prevSearchAgentRef = useRef(searchParams.get('agentId'));
  const prevSearchProjectRef = useRef(searchParams.get('projectId'));
  const prevResetCounterRef = useRef(chatResetCounter);

  const agentsQuery = useAgentsQuery();
  const conversationsQuery = useConversationsQuery({
    includeArchived: showArchived,
    q: searchQuery,
  });
  const messagesQuery = useConversationMessagesQuery(activeConversationId, {
    enabled: Boolean(activeConversationId) && !isStreaming,
  });
  const knowledgeBasesQuery = useKnowledgeBasesQuery();
  const projectsQuery = useProjectsQuery();
  const llmModelsQuery = useLlmModelsQuery();
  const publicWorkspaceQuery = usePublicWorkspaceConfigQuery();
  const chatSkillsQuery = useChatSkillsQuery();
  const integrationsQuery = useIntegrationsQuery();
  const sendMessageMutation = useSendMessageMutation();
  const regenerateMutation = useRegenerateMessageMutation();
  const editMessageMutation = useEditMessageMutation();
  const activateBranchMutation = useActivateBranchMutation();
  const compactConversationMutation = useCompactConversationMutation();
  const updateConversationMutation = useUpdateConversationMutation();
  const feedbackMutation = useMessageFeedbackMutation();
  const deleteConversationMutation = useDeleteConversationMutation();
  const uploadDocumentMutation = useUploadDocumentMutation();

  const agents = agentsQuery.data?.data?.items || [];
  const selectedAgent = agents.find((a) => a.id === selectedAgentId) || null;
  const conversations = conversationsQuery.data?.data?.items || [];
  const knowledgeBases = knowledgeBasesQuery.data?.data?.items || [];
  const projects = projectsQuery.data?.data || [];
  const activeProject = projects.find((p) => p.id === selectedProjectId) || null;
  const llmModels = llmModelsQuery.data?.data?.models || [];
  const chatSkills = chatSkillsQuery.data?.data || [];
  const integrations = integrationsQuery.data?.data || [];
  const serverMessages = useMemo(() => messagesQuery.data?.data?.items || [], [messagesQuery.data]);

  const primaryModelKey = selectedModelKeys[0] || '';
  const [selectedProvider, selectedModel] = primaryModelKey
    ? primaryModelKey.split('::')
    : [null, null];

  const isBusy =
    isStreaming ||
    sendMessageMutation.isPending ||
    regenerateMutation.isPending ||
    editMessageMutation.isPending;

  const displayedMessages =
    isBusy || !activeConversationId
      ? localMessages
      : localMessages.length > 0 && localMessages[0]?.conversation_id === activeConversationId
        ? localMessages
        : serverMessages;

  const lastMessage = displayedMessages[displayedMessages.length - 1];
  const lastAssistantId =
    lastMessage &&
    lastMessage.role === 'assistant' &&
    !lastMessage.id?.toString().startsWith('temp-')
      ? lastMessage.id
      : null;

  const targetUploadKb =
    knowledgeBases.find((kb) => selectedKbIds.includes(kb.id)) || knowledgeBases[0] || null;
  const scopeLabel =
    selectedKbIds.length > 0
      ? `${selectedKbIds.length} KB${selectedKbIds.length > 1 ? 's' : ''} selected`
      : targetUploadKb
        ? 'All accessible KBs'
        : '';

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
    prevSearchConvRef.current = null;
    prevSearchProjectRef.current = null;
    setIsStreaming(false);
    setActiveConversationId(null);
    setSelectedProjectId('');
    setLocalMessages([]);
    setChatError(null);
    setChatNotice(null);
    if (searchParams.toString()) {
      setSearchParams({}, { replace: true });
    }
  };

  const handleSelectConversation = (conversationId) => {
    if (isStreaming) {
      abortRef.current?.abort();
      setIsStreaming(false);
    }
    setChatError(null);
    setChatNotice(null);
    setLocalMessages([]);
    setActiveConversationId(conversationId);
  };

  const handleUpdateConversation = async (conversationId, payload) => {
    setChatError(null);
    try {
      await updateConversationMutation.mutateAsync({ conversationId, payload });
      if (payload.is_archived && activeConversationId === conversationId && !showArchived) {
        setActiveConversationId(null);
        setLocalMessages([]);
      }
    } catch (error) {
      setChatError(error.message || 'Failed to update conversation.');
    }
  };

  const handleDeleteConversation = async (conversationId) => {
    setChatError(null);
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

  const runStreamTurn = async ({
    streamFn,
    tempAssistantId,
    rollbackMessages,
    restoreDraft = null,
    initialConversationId = activeConversationId,
  }) => {
    setIsStreaming(true);
    const controller = new AbortController();
    abortRef.current = controller;
    let receivedToken = false;

    try {
      let resolvedConversationId = initialConversationId;

      await streamFn({
        signal: controller.signal,
        onStep: (stepEvt) => {
          setLocalMessages((prev) =>
            prev.map((msg) => {
              if (msg.id !== tempAssistantId) return msg;
              const existingSteps = Array.isArray(msg.metadata?.run_steps)
                ? [...msg.metadata.run_steps]
                : [];
              const idx = existingSteps.findIndex((s) => s.id === stepEvt?.id);
              if (idx >= 0) {
                existingSteps[idx] = stepEvt;
              } else if (stepEvt) {
                existingSteps.push(stepEvt);
              }
              return {
                ...msg,
                metadata: { ...(msg.metadata || {}), run_steps: existingSteps },
              };
            })
          );
        },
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
                    metadata: {
                      ...(msg.metadata || {}),
                      ...(Array.isArray(meta?.tool_calls) ? { tool_calls: meta.tool_calls } : {}),
                    },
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

      queryClient.invalidateQueries({ queryKey: CHAT_QUERY_KEYS.conversationsRoot });
      queryClient.invalidateQueries({ queryKey: PROJECTS_QUERY_KEYS.all });
      if (resolvedConversationId) {
        queryClient.invalidateQueries({
          queryKey: CHAT_QUERY_KEYS.messages(resolvedConversationId),
        });
      }
      return resolvedConversationId;
    } catch (error) {
      if (error.name !== 'AbortError') {
        if (!receivedToken) {
          setLocalMessages(rollbackMessages);
          if (restoreDraft !== null) {
            setDraft(restoreDraft);
          }
        }
        setChatError(error.message || 'Streaming chat failed.');
      }
      return null;
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  const handleQueueMessage = (text) => {
    const trimmed = (text ?? draft).trim();
    if (!trimmed) return;
    setQueuedMessages((prev) => {
      if (prev.length >= 5) return prev;
      return [
        ...prev,
        {
          id: `queue-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          text: trimmed,
          skillSlug: selectedSkill?.slug || null,
          attachments: pasteTiles.map((t) => ({ title: t.title, content: t.content })),
        },
      ];
    });
    setDraft('');
    setPasteTiles([]);
  };

  const handleSend = async (promptText, overrideOptions = {}) => {
    const effectiveDraft = (promptText ?? draft).trim();
    const tilesToSend = overrideOptions.attachments ?? pasteTiles;
    if (!effectiveDraft && tilesToSend.length === 0) return;
    const messageBody =
      effectiveDraft || `Analyze attached context (${tilesToSend.map((t) => t.title).join(', ')})`;

    if (isBusy) {
      handleQueueMessage(messageBody);
      return;
    }

    setChatError(null);
    setChatNotice(null);
    setDraft('');
    const activeSkillSlug = overrideOptions.skillSlug ?? selectedSkill?.slug ?? null;
    const attachmentsPayload = tilesToSend.map((t) => ({ title: t.title, content: t.content }));
    if (!overrideOptions.attachments) {
      setPasteTiles([]);
      setSelectedSkill(null);
    }

    const optimisticUserMsg = {
      id: `temp-user-${Date.now()}`,
      conversation_id: activeConversationId,
      role: 'user',
      content: messageBody,
      citations: [],
      grounded: false,
      metadata: {
        ...(activeSkillSlug ? { skill_slug: activeSkillSlug } : {}),
        ...(attachmentsPayload.length > 0
          ? {
              attachments: attachmentsPayload.map((a) => ({
                title: a.title,
                char_count: a.content.length,
              })),
            }
          : {}),
      },
    };

    const baseMessages = displayedMessages;
    const basePayload = {
      conversation_id: activeConversationId,
      agent_id: selectedAgentId || null,
      project_id: selectedProjectId || null,
      knowledge_base_ids: selectedKbIds,
      message: messageBody,
      provider: selectedProvider || null,
      model: selectedModel || null,
      temperature,
      reasoning_effort: reasoningEffort,
      skill_slug: activeSkillSlug,
      attachments: attachmentsPayload,
      stream: streamEnabled,
      deep_research: deepResearchEnabled,
      internal_search_enabled: internalSearchEnabled,
      web_search_enabled: webSearchEnabled,
      code_interpreter_enabled: codeInterpreterEnabled,
      image_generation_enabled: imageGenEnabled,
      integration_ids: selectedIntegrationIds,
      allow_general_fallback: allowGeneralFallback,
    };

    let resolvedConvId = activeConversationId;

    if (!streamEnabled) {
      setLocalMessages([...baseMessages, optimisticUserMsg]);
      try {
        const response = await sendMessageMutation.mutateAsync(basePayload);
        const assistantMsg = response?.data;
        if (assistantMsg?.conversation_id) {
          resolvedConvId = assistantMsg.conversation_id;
          setActiveConversationId(resolvedConvId);
        }
        setLocalMessages([...baseMessages, optimisticUserMsg, assistantMsg]);
      } catch (error) {
        setLocalMessages(baseMessages);
        setDraft(effectiveDraft);
        setChatError(error.message || 'Failed to send message.');
        return;
      }
    } else {
      const tempAssistantId = `temp-assistant-${Date.now()}`;
      const optimisticAssistant = {
        id: tempAssistantId,
        conversation_id: activeConversationId,
        role: 'assistant',
        content: '',
        citations: [],
        grounded: false,
        metadata: { run_steps: [] },
      };

      setLocalMessages([...baseMessages, optimisticUserMsg, optimisticAssistant]);
      resolvedConvId = await runStreamTurn({
        streamFn: (callbacks) => chatService.streamChatCompletion(basePayload, callbacks),
        tempAssistantId,
        rollbackMessages: baseMessages,
        restoreDraft: effectiveDraft,
      });
    }

    // Multi-model comparison: run additional selected comparison models sequentially
    if (resolvedConvId && selectedModelKeys.length > 1) {
      for (const extraKey of selectedModelKeys.slice(1)) {
        const [extraProvider, extraModel] = extraKey.split('::');
        try {
          const extraRes = await sendMessageMutation.mutateAsync({
            ...basePayload,
            conversation_id: resolvedConvId,
            provider: extraProvider || null,
            model: extraModel || null,
            stream: false,
          });
          if (extraRes?.data) {
            setLocalMessages((prev) => [...prev, extraRes.data]);
          }
        } catch (err) {
          setChatError(err?.message || `Comparison model ${extraModel} failed.`);
        }
      }
      queryClient.invalidateQueries({ queryKey: CHAT_QUERY_KEYS.messages(resolvedConvId) });
    }
  };

  const handleEditMessage = async (messageId, newContent) => {
    if (!activeConversationId || isBusy) return;
    setChatError(null);
    const editIdx = displayedMessages.findIndex((m) => m.id === messageId);
    const basePrefix = editIdx >= 0 ? displayedMessages.slice(0, editIdx) : [];
    const optimisticUser = {
      id: `temp-user-edit-${Date.now()}`,
      conversation_id: activeConversationId,
      role: 'user',
      content: newContent,
      citations: [],
      grounded: false,
    };

    const payload = {
      content: newContent,
      agent_id: selectedAgentId || null,
      knowledge_base_ids: selectedKbIds,
      provider: selectedProvider || null,
      model: selectedModel || null,
      temperature,
      reasoning_effort: reasoningEffort,
      stream: streamEnabled,
      allow_general_fallback: allowGeneralFallback,
    };

    if (!streamEnabled) {
      setLocalMessages([...basePrefix, optimisticUser]);
      try {
        const res = await editMessageMutation.mutateAsync({
          conversationId: activeConversationId,
          messageId,
          payload,
        });
        if (res?.data) {
          setLocalMessages([...basePrefix, optimisticUser, res.data]);
        }
      } catch (err) {
        setChatError(err?.message || 'Failed to edit prompt.');
      }
      return;
    }

    const tempAssistantId = `temp-edit-${Date.now()}`;
    setLocalMessages([
      ...basePrefix,
      optimisticUser,
      {
        id: tempAssistantId,
        conversation_id: activeConversationId,
        role: 'assistant',
        content: '',
        citations: [],
        grounded: false,
        metadata: { run_steps: [] },
      },
    ]);
    await runStreamTurn({
      streamFn: (callbacks) =>
        chatService.streamEditMessage(activeConversationId, messageId, payload, callbacks),
      tempAssistantId,
      rollbackMessages: displayedMessages,
    });
  };

  const handleSwitchBranch = async (siblingMessageId) => {
    if (!activeConversationId || isBusy) return;
    setChatError(null);
    try {
      const res = await activateBranchMutation.mutateAsync({
        conversationId: activeConversationId,
        messageId: siblingMessageId,
      });
      if (Array.isArray(res?.data)) {
        setLocalMessages(res.data);
      }
    } catch (err) {
      setChatError(err?.message || 'Failed to switch branch version.');
    }
  };

  const handleCompactConversation = async () => {
    if (!activeConversationId || isBusy) return;
    setChatError(null);
    try {
      const res = await compactConversationMutation.mutateAsync(activeConversationId);
      const saved = res?.data?.saved_tokens_estimate || 0;
      const compacted = res?.data?.compacted_messages || 0;
      setChatNotice(
        compacted > 0
          ? `Compacted ${compacted} earlier messages (~${saved} tokens saved).`
          : 'Conversation already fits cleanly inside active context.'
      );
      setTimeout(() => setChatNotice(null), 5000);
    } catch (err) {
      setChatError(err?.message || 'Failed to compact conversation.');
    }
  };

  const handleRegenerate = async () => {
    if (!activeConversationId || isStreaming || regenerateMutation.isPending) return;
    setChatError(null);

    const baseMessages = displayedMessages;
    const trimmedHistory =
      baseMessages[baseMessages.length - 1]?.role === 'assistant'
        ? baseMessages.slice(0, -1)
        : baseMessages;

    const payload = {
      agent_id: selectedAgentId || null,
      knowledge_base_ids: selectedKbIds,
      provider: selectedProvider || null,
      model: selectedModel || null,
      temperature,
      reasoning_effort: reasoningEffort,
      stream: streamEnabled,
      allow_general_fallback: allowGeneralFallback,
    };

    if (!streamEnabled) {
      setLocalMessages(trimmedHistory);
      try {
        const response = await regenerateMutation.mutateAsync({
          conversationId: activeConversationId,
          payload,
        });
        setLocalMessages([...trimmedHistory, response?.data]);
      } catch (error) {
        setLocalMessages(baseMessages);
        setChatError(error.message || 'Failed to regenerate response.');
      }
      return;
    }

    const tempAssistantId = `temp-regen-${Date.now()}`;
    const optimisticAssistant = {
      id: tempAssistantId,
      conversation_id: activeConversationId,
      role: 'assistant',
      content: '',
      citations: [],
      grounded: false,
    };

    setLocalMessages([...trimmedHistory, optimisticAssistant]);
    await runStreamTurn({
      streamFn: (callbacks) =>
        chatService.streamRegenerateResponse(activeConversationId, payload, callbacks),
      tempAssistantId,
      rollbackMessages: baseMessages,
    });
  };

  const handleFeedback = async (messageId, nextFeedback) => {
    setChatError(null);
    setLocalMessages((prev) =>
      prev.map((msg) => (msg.id === messageId ? { ...msg, feedback: nextFeedback } : msg))
    );
    try {
      await feedbackMutation.mutateAsync({
        messageId,
        payload: { feedback: nextFeedback },
      });
    } catch (error) {
      setChatError(error.message || 'Failed to save feedback.');
    }
  };

  const handleQuickUpload = async (file) => {
    if (!targetUploadKb) {
      setChatError('Create a Knowledge Base before uploading documents.');
      return;
    }
    setChatError(null);
    try {
      await uploadDocumentMutation.mutateAsync({
        knowledgeBaseId: targetUploadKb.id,
        file,
      });
      setChatNotice(
        `Uploaded "${file.name}" into "${targetUploadKb.name}". Background indexing has started.`
      );
      setTimeout(() => setChatNotice(null), 5000);
    } catch (error) {
      setChatError(error.message || 'Quick upload failed.');
    }
  };

  sendLatestRef.current = handleSend;

  useEffect(() => {
    if (!isBusy && queuedMessages.length > 0) {
      const [nextItem, ...rest] = queuedMessages;
      setQueuedMessages(rest);
      sendLatestRef.current?.(nextItem.text, {
        skillSlug: nextItem.skillSlug,
        attachments: nextItem.attachments,
      });
    }
  }, [isBusy, queuedMessages]);

  const handleSendQueuedNow = (idx) => {
    if (isBusy) return;
    const target = queuedMessages[idx];
    if (!target) return;
    setQueuedMessages((prev) => prev.filter((_, i) => i !== idx));
    handleSend(target.text, {
      skillSlug: target.skillSlug,
      attachments: target.attachments,
    });
  };

  const handleEditQueued = (idx) => {
    const target = queuedMessages[idx];
    if (!target) return;
    setQueuedMessages((prev) => prev.filter((_, i) => i !== idx));
    setDraft(target.text);
  };

  const handleDiscardQueued = (idx) => {
    setQueuedMessages((prev) => prev.filter((_, i) => i !== idx));
  };

  useEffect(() => {
    const convParam = searchParams.get('conversation');
    if (convParam !== prevSearchConvRef.current) {
      prevSearchConvRef.current = convParam;
      if (convParam) {
        setLocalMessages([]);
        setChatError(null);
        setActiveConversationId(convParam);
      }
    }
    const agentParam = searchParams.get('agentId');
    if (agentParam !== prevSearchAgentRef.current) {
      prevSearchAgentRef.current = agentParam;
      if (agentParam !== null) {
        setSelectedAgentId(agentParam);
      }
    }
    const projectParam = searchParams.get('projectId');
    if (projectParam !== prevSearchProjectRef.current) {
      prevSearchProjectRef.current = projectParam;
      if (projectParam !== null) {
        setSelectedProjectId(projectParam);
      }
    }
  }, [searchParams]);

  useEffect(() => {
    if (chatResetCounter !== prevResetCounterRef.current) {
      prevResetCounterRef.current = chatResetCounter;
      prevSearchConvRef.current = null;
      prevSearchAgentRef.current = null;
      prevSearchProjectRef.current = null;
      abortRef.current?.abort();
      setIsStreaming(false);
      setActiveConversationId(null);
      setSelectedProjectId('');
      setLocalMessages([]);
      setChatError(null);
      setChatNotice(null);
      setRightPanelOpen(false);
      setFocusedSourcesMsgId(null);
      setSelectedCitation(null);
      if (searchParams.get('conversation') || searchParams.get('projectId')) {
        setSearchParams({}, { replace: true });
      }
    }
  }, [chatResetCounter, searchParams, setSearchParams]);

  const focusedSourcesMessage = useMemo(() => {
    if (focusedSourcesMsgId) {
      const found = displayedMessages.find((m) => m.id === focusedSourcesMsgId);
      if (found) return found;
    }
    const withCitations = [...displayedMessages]
      .reverse()
      .find((m) => m.role === 'assistant' && Array.isArray(m.citations) && m.citations.length > 0);
    return withCitations || null;
  }, [displayedMessages, focusedSourcesMsgId]);

  const totalThreadSources = useMemo(() => {
    const keys = new Set();
    displayedMessages.forEach((m) => {
      if (m.role !== 'assistant' || !Array.isArray(m.citations)) return;
      m.citations.forEach((c) => keys.add(`${c.document_id}:${c.chunk_index}`));
    });
    return keys.size;
  }, [displayedMessages]);

  const handleOpenSourcesForMessage = (msg) => {
    if (rightPanelOpen && rightPanelTab === 'sources' && focusedSourcesMsgId === msg.id) {
      setRightPanelOpen(false);
      return;
    }
    setFocusedSourcesMsgId(msg.id);
    setRightPanelTab('sources');
    setRightPanelOpen(true);
  };

  const handleOpenCitation = (msg, _citIdx, citation) => {
    setFocusedSourcesMsgId(msg.id);
    setSelectedCitation(citation);
    setRightPanelTab('preview');
    setRightPanelOpen(true);
  };

  useEffect(() => {
    const heroPrompt = searchParams.get('prompt');
    if (heroPrompt && !launchedPromptRef.current) {
      launchedPromptRef.current = true;
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('prompt');
      setSearchParams(nextParams, { replace: true });
      sendLatestRef.current?.(heroPrompt);
    }
  }, [searchParams, setSearchParams]);

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 lg:flex-row lg:items-stretch">
      {showHistory && (
        <ConversationSidebar
          conversations={conversations}
          isLoading={conversationsQuery.isLoading}
          activeConversationId={activeConversationId}
          deletingId={
            deleteConversationMutation.isPending ? deleteConversationMutation.variables : null
          }
          updatingId={
            updateConversationMutation.isPending
              ? updateConversationMutation.variables?.conversationId
              : null
          }
          searchQuery={searchQuery}
          showArchived={showArchived}
          onSearchChange={setSearchQuery}
          onToggleArchived={setShowArchived}
          onSelectConversation={handleSelectConversation}
          onNewChat={handleNewChat}
          onRenameConversation={(id, title) => handleUpdateConversation(id, { title })}
          onTogglePinConversation={(id, isPinned) =>
            handleUpdateConversation(id, { is_pinned: isPinned })
          }
          onToggleArchiveConversation={(id, isArchived) =>
            handleUpdateConversation(id, { is_archived: isArchived })
          }
          onDeleteConversation={handleDeleteConversation}
        />
      )}

      {/* Full-Height CUBE Chat Canvas */}
      <section
        onDragOver={(event) => {
          event.preventDefault();
          if (!isDraggingFile) setIsDraggingFile(true);
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            setIsDraggingFile(false);
          }
        }}
        onDrop={async (event) => {
          event.preventDefault();
          setIsDraggingFile(false);
          const dropped = event.dataTransfer?.files?.[0];
          if (dropped) {
            await handleQuickUpload(dropped);
          }
        }}
        className="theme-transition relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--background-neutral-00)]"
      >
        {isDraggingFile && (
          <div className="pointer-events-none absolute inset-4 z-30 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--theme-primary-05)] bg-[var(--background-neutral-00)]/90 text-[var(--text-05)] backdrop-blur-sm">
            <UploadCloud className="mb-2 h-8 w-8 animate-bounce text-[var(--theme-primary-05)]" />
            <p className="text-sm font-semibold">Drop document to attach &amp; index</p>
            <p className="text-xs text-[var(--text-03)]">
              {targetUploadKb ? `Target KB: ${targetUploadKb.name}` : 'Create a KB first'}
            </p>
          </div>
        )}

        <ChatOptionsBar
          showHistory={showHistory}
          onToggleHistory={() => setShowHistory((prev) => !prev)}
          activeProject={activeProject}
          onClearProject={() => setSelectedProjectId('')}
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
          canCompact={Boolean(activeConversationId && displayedMessages.length >= 3)}
          isCompacting={compactConversationMutation.isPending}
          onCompact={handleCompactConversation}
          rightPanelOpen={rightPanelOpen}
          sourcesCount={totalThreadSources}
          onToggleRightPanel={() => {
            setRightPanelTab('sources');
            setRightPanelOpen((prev) => !prev);
          }}
          onSwitchToSearch={() => {
            const q = draft.trim();
            navigate(q ? `${ROUTES.SEARCH}?q=${encodeURIComponent(q)}` : ROUTES.SEARCH);
          }}
        />

        {/* Scrollable Centered Thread */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
          <div className="mx-auto max-w-3xl space-y-4">
            {displayedMessages.length === 0 && messagesQuery.isLoading && activeConversationId && !isBusy ? (
              <div className="flex h-48 items-center justify-center">
                <Loader2 className="h-5 w-5 animate-spin text-[var(--theme-primary-05)]" />
              </div>
            ) : displayedMessages.length === 0 ? (
              <div className="flex min-h-[360px] flex-col items-center justify-center py-8 text-center">
                <div className="mb-4">
                  <CubeLogo size="lg" />
                </div>
                <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-05)]">
                  How can I help?
                </h2>
                <p className="mt-1.5 max-w-md text-xs text-[var(--text-03)] sm:text-sm">
                  Grounded answers with live citations across your enterprise knowledge bases.
                </p>

                <div className="mt-7 grid w-full max-w-2xl gap-2.5 sm:grid-cols-3">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => handleSend(prompt)}
                      className="theme-transition rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-3.5 text-left text-xs font-medium text-[var(--text-04)] shadow-[var(--shadow-box-00)] hover:border-[var(--border-02)] hover:text-[var(--text-05)]"
                    >
                      <Sparkles className="mb-1.5 h-3.5 w-3.5 text-[var(--theme-primary-05)]" />
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {displayedMessages.map((msg, idx) => (
                  <ChatMessageBubble
                    key={msg.id || idx}
                    message={msg}
                    isStreaming={isStreaming && idx === displayedMessages.length - 1}
                    canRegenerate={Boolean(lastAssistantId && msg.id === lastAssistantId)}
                    isRegenerating={regenerateMutation.isPending}
                    isSourcesActive={
                      rightPanelOpen &&
                      rightPanelTab === 'sources' &&
                      focusedSourcesMessage?.id === msg.id
                    }
                    onRegenerate={handleRegenerate}
                    onFeedback={handleFeedback}
                    onEditMessage={handleEditMessage}
                    onSwitchBranch={handleSwitchBranch}
                    onOpenSources={handleOpenSourcesForMessage}
                    onOpenCitation={handleOpenCitation}
                    onOpenArtifacts={(msg) => {
                      setFocusedSourcesMsgId(msg.id);
                      setRightPanelTab('artifacts');
                      setRightPanelOpen(true);
                    }}
                  />
                ))}

                {!isStreaming && !sendMessageMutation.isPending && lastAssistantId && (
                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    {FOLLOW_UP_CHIPS.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => handleSend(chip)}
                        className="theme-transition inline-flex items-center gap-1 rounded-full border border-[var(--border-01)] bg-[var(--background-neutral-00)] px-3 py-1 text-[11px] font-medium text-[var(--text-03)] hover:border-[var(--border-02)] hover:text-[var(--text-05)]"
                      >
                        <Sparkles className="h-3 w-3 text-[var(--theme-primary-05)]" />
                        <span>{chip}</span>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Upload Notice */}
        {chatNotice && (
          <div className="mx-auto mb-2 flex w-full max-w-3xl items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-950/70 dark:text-emerald-200">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{chatNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setChatNotice(null)}
              aria-label="Dismiss notice"
              className="rounded p-0.5 hover:bg-black/5 dark:hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Error Notice */}
        {chatError && (
          <div
            role="alert"
            className="mx-auto mb-2 flex w-full max-w-3xl items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-800 dark:border-rose-500/35 dark:bg-[#381227]/85 dark:text-rose-200"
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

        <ChatComposer
          draft={draft}
          onDraftChange={setDraft}
          onSend={() => handleSend()}
          onQueueMessage={handleQueueMessage}
          queuedMessages={queuedMessages}
          onSendQueuedNow={handleSendQueuedNow}
          onEditQueued={handleEditQueued}
          onDiscardQueued={handleDiscardQueued}
          onStopStreaming={handleStopStreaming}
          isStreaming={isStreaming}
          isPending={
            sendMessageMutation.isPending ||
            regenerateMutation.isPending ||
            editMessageMutation.isPending
          }
          isUploading={uploadDocumentMutation.isPending}
          canUpload={Boolean(targetUploadKb)}
          targetKbName={targetUploadKb?.name || scopeLabel}
          onQuickUpload={handleQuickUpload}
          skills={chatSkills}
          selectedSkill={selectedSkill}
          onSelectSkill={setSelectedSkill}
          agents={agents}
          selectedAgent={selectedAgent}
          onSelectAgent={setSelectedAgentId}
          models={llmModels}
          selectedModelKeys={selectedModelKeys}
          onChangeSelectedModels={setSelectedModelKeys}
          temperature={temperature}
          onChangeTemperature={setTemperature}
          reasoningEffort={reasoningEffort}
          onChangeReasoningEffort={setReasoningEffort}
          allowTemperatureControl={
            publicWorkspaceQuery.data?.data?.temperature_override_enabled ?? true
          }
          allowReasoningControl={
            publicWorkspaceQuery.data?.data?.reasoning_override_enabled ?? true
          }
          autoModeEnabled={Boolean(publicWorkspaceQuery.data?.data?.auto_mode)}
          pasteTiles={pasteTiles}
          onAddPasteTile={(tile) => setPasteTiles((prev) => [...prev.slice(-3), tile])}
          onRemovePasteTile={(tileId) =>
            setPasteTiles((prev) => prev.filter((t) => t.id !== tileId))
          }
          deepResearchEnabled={deepResearchEnabled}
          onToggleDeepResearch={setDeepResearchEnabled}
          knowledgeBases={knowledgeBases}
          selectedKbIds={selectedKbIds}
          onChangeSelectedKbs={setSelectedKbIds}
          internalSearchEnabled={internalSearchEnabled}
          onToggleInternalSearch={setInternalSearchEnabled}
          webSearchEnabled={webSearchEnabled}
          onToggleWebSearch={setWebSearchEnabled}
          codeInterpreterEnabled={codeInterpreterEnabled}
          onToggleCodeInterpreter={setCodeInterpreterEnabled}
          imageGenConfigured={Boolean(publicWorkspaceQuery.data?.data?.image_generation_enabled)}
          imageGenEnabled={imageGenEnabled}
          onToggleImageGen={setImageGenEnabled}
          integrations={integrations}
          selectedIntegrationIds={selectedIntegrationIds}
          onToggleIntegration={(id) =>
            setSelectedIntegrationIds((prev) =>
              prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
            )
          }
        />
      </section>

      <ChatRightPanel
        open={rightPanelOpen}
        activeTab={rightPanelTab}
        onTabChange={setRightPanelTab}
        onClose={() => setRightPanelOpen(false)}
        messages={displayedMessages}
        focusedMessage={focusedSourcesMessage}
        selectedCitation={selectedCitation}
        onSelectCitation={setSelectedCitation}
      />
    </div>
  );
}
