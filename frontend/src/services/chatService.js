import { ENV } from '@/utils/env';
import { apiClient, getAuthHeaders } from '@/services/apiClient';

export const chatService = {
  async listConversations({ includeArchived = false, limit = 50, offset = 0 } = {}) {
    return apiClient.get('/chat/conversations', {
      params: {
        include_archived: includeArchived,
        limit,
        offset,
      },
    });
  },

  async listConversationMessages(conversationId, { limit = 100, offset = 0 } = {}) {
    return apiClient.get(`/chat/conversations/${conversationId}/messages`, {
      params: { limit, offset },
    });
  },

  async sendChatMessage(payload) {
    return apiClient.post('/chat/completions', {
      ...payload,
      stream: false,
    });
  },

  async deleteConversation(conversationId) {
    return apiClient.delete(`/chat/conversations/${conversationId}`);
  },

  async streamChatCompletion(payload, { onMetadata, onToken, onDone, onError, signal } = {}) {
    const response = await fetch(`${ENV.API_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        ...getAuthHeaders(),
      },
      body: JSON.stringify({
        ...payload,
        stream: true,
      }),
      signal,
    });

    if (!response.ok) {
      let message = `Streaming request failed with status ${response.status}.`;
      try {
        const errorJson = await response.json();
        message = errorJson?.error?.message || message;
      } catch {
        // Ignore non-JSON error payloads.
      }
      throw new Error(message);
    }

    if (!response.body) {
      throw new Error('Streaming response body is unavailable in this browser.');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let currentEvent = 'message';
    let dataLines = [];

    const dispatchEvent = () => {
      if (dataLines.length === 0) {
        currentEvent = 'message';
        return;
      }

      const rawData = dataLines.join('\n');
      dataLines = [];
      let parsed = rawData;
      try {
        parsed = JSON.parse(rawData);
      } catch {
        // Keep raw string if payload is not JSON.
      }

      if (currentEvent === 'metadata') {
        onMetadata?.(parsed);
      } else if (currentEvent === 'token') {
        onToken?.(parsed);
      } else if (currentEvent === 'done') {
        onDone?.(parsed);
      } else if (currentEvent === 'error') {
        const streamErr = new Error(parsed?.message || 'Streaming chat error.');
        streamErr.code = parsed?.code || 'STREAM_ERROR';
        onError?.(streamErr);
        throw streamErr;
      }

      currentEvent = 'message';
    };

    while (true) {
      const { value, done } = await reader.read();
      if (done) {
        if (buffer.length > 0) {
          const line = buffer.replace(/\r$/, '');
          if (line.startsWith('event:')) {
            currentEvent = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            dataLines.push(line.slice(5).trimStart());
          }
        }
        dispatchEvent();
        break;
      }

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const rawLine of lines) {
        const line = rawLine.replace(/\r$/, '');
        if (line === '') {
          dispatchEvent();
        } else if (line.startsWith('event:')) {
          currentEvent = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          dataLines.push(line.slice(5).trimStart());
        }
      }
    }
  },
};
