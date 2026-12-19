import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { chatService } from '@/services/chatService';

export const CHAT_QUERY_KEYS = {
  conversationsRoot: ['chat', 'conversations'],
  conversations: ({ includeArchived = false, q = '' } = {}) => [
    'chat',
    'conversations',
    { includeArchived: Boolean(includeArchived), q: (q || '').trim() },
  ],
  messages: (conversationId) => ['chat', 'messages', conversationId],
  skills: ['chat', 'skills'],
};

export function useConversationsQuery({ includeArchived = false, q = '', ...options } = {}) {
  return useQuery({
    queryKey: CHAT_QUERY_KEYS.conversations({ includeArchived, q }),
    queryFn: () => chatService.listConversations({ includeArchived, q, limit: 100, offset: 0 }),
    ...options,
  });
}

export function useConversationMessagesQuery(conversationId, options = {}) {
  return useQuery({
    queryKey: CHAT_QUERY_KEYS.messages(conversationId),
    queryFn: () => chatService.listConversationMessages(conversationId, { limit: 100, offset: 0 }),
    enabled: Boolean(conversationId),
    ...options,
  });
}

export function useSendMessageMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload) => chatService.sendChatMessage(payload),
    onSuccess: (response) => {
      const targetConversationId = response?.data?.conversation_id;
      queryClient.invalidateQueries({ queryKey: CHAT_QUERY_KEYS.conversationsRoot });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      if (targetConversationId) {
        queryClient.invalidateQueries({
          queryKey: CHAT_QUERY_KEYS.messages(targetConversationId),
        });
      }
    },
  });
}

export function useUpdateConversationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ conversationId, payload }) =>
      chatService.updateConversation(conversationId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CHAT_QUERY_KEYS.conversationsRoot });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
  });
}

export function useRegenerateMessageMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ conversationId, payload }) =>
      chatService.regenerateLastResponse(conversationId, payload),
    onSuccess: (response, { conversationId }) => {
      const targetId = response?.data?.conversation_id || conversationId;
      queryClient.invalidateQueries({ queryKey: CHAT_QUERY_KEYS.conversationsRoot });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      if (targetId) {
        queryClient.invalidateQueries({ queryKey: CHAT_QUERY_KEYS.messages(targetId) });
      }
    },
  });
}

export function useMessageFeedbackMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ messageId, payload }) => chatService.submitMessageFeedback(messageId, payload),
    onSuccess: (response) => {
      const conversationId = response?.data?.conversation_id;
      if (conversationId) {
        queryClient.invalidateQueries({ queryKey: CHAT_QUERY_KEYS.messages(conversationId) });
      }
    },
  });
}

export function useDeleteConversationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (conversationId) => chatService.deleteConversation(conversationId),
    onSuccess: (_, conversationId) => {
      queryClient.invalidateQueries({ queryKey: CHAT_QUERY_KEYS.conversationsRoot });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      queryClient.removeQueries({ queryKey: CHAT_QUERY_KEYS.messages(conversationId) });
    },
  });
}

export function useChatSkillsQuery(options = {}) {
  return useQuery({
    queryKey: CHAT_QUERY_KEYS.skills,
    queryFn: () => chatService.listSkills(),
    staleTime: 60000,
    ...options,
  });
}

export function useEditMessageMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ conversationId, messageId, payload }) =>
      chatService.editMessage(conversationId, messageId, payload),
    onSuccess: (_, { conversationId }) => {
      queryClient.invalidateQueries({ queryKey: CHAT_QUERY_KEYS.conversationsRoot });
      queryClient.invalidateQueries({ queryKey: CHAT_QUERY_KEYS.messages(conversationId) });
    },
  });
}

export function useActivateBranchMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ conversationId, messageId }) =>
      chatService.activateBranch(conversationId, messageId),
    onSuccess: (_, { conversationId }) => {
      queryClient.invalidateQueries({ queryKey: CHAT_QUERY_KEYS.messages(conversationId) });
    },
  });
}

export function useCompactConversationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (conversationId) => chatService.compactConversation(conversationId),
    onSuccess: (_, conversationId) => {
      queryClient.invalidateQueries({ queryKey: CHAT_QUERY_KEYS.messages(conversationId) });
    },
  });
}
