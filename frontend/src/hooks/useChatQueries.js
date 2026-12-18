import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { chatService } from '@/services/chatService';

export const CHAT_QUERY_KEYS = {
  conversations: ['chat', 'conversations'],
  messages: (conversationId) => ['chat', 'messages', conversationId],
};

export function useConversationsQuery(options = {}) {
  return useQuery({
    queryKey: CHAT_QUERY_KEYS.conversations,
    queryFn: () => chatService.listConversations({ limit: 50, offset: 0 }),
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
      queryClient.invalidateQueries({ queryKey: CHAT_QUERY_KEYS.conversations });
      if (targetConversationId) {
        queryClient.invalidateQueries({
          queryKey: CHAT_QUERY_KEYS.messages(targetConversationId),
        });
      }
    },
  });
}

export function useDeleteConversationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (conversationId) => chatService.deleteConversation(conversationId),
    onSuccess: (_, conversationId) => {
      queryClient.invalidateQueries({ queryKey: CHAT_QUERY_KEYS.conversations });
      queryClient.removeQueries({ queryKey: CHAT_QUERY_KEYS.messages(conversationId) });
    },
  });
}
