import { useRef, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  FileText,
  Lightbulb,
  Loader2,
  MessageSquare,
  Paperclip,
  Send,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import chatbotDark from '@/assets/chatbot-dark.jpg';
import chatbotLight from '@/assets/chatbot-light.jpg';
import { apiClient } from '@/services/apiClient';
import { useAppStore } from '@/store/useAppStore';

const SUGGESTION_PROMPTS = [
  {
    label: 'Summarize a document',
    prompt: 'Summarize a document',
    icon: Sparkles,
  },
  {
    label: 'Explain a concept',
    prompt: 'Explain a concept',
    icon: FileText,
  },
  {
    label: 'Generate ideas',
    prompt: 'Generate ideas',
    icon: Lightbulb,
  },
  {
    label: 'Analyze data',
    prompt: 'Analyze data',
    icon: BarChart3,
  },
];

export function ChatPage() {
  const { theme } = useAppStore();
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState([]);
  const [conversationId, setConversationId] = useState(null);
  const [selectedFileName, setSelectedFileName] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [apiError, setApiError] = useState('');
  const inputRef = useRef(null);
  const fileInputRef = useRef(null);

  const handleSelectSuggestion = (promptText) => {
    setMessage(promptText);
    setApiError('');
    inputRef.current?.focus();
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (file) {
      setSelectedFileName(file.name);
      inputRef.current?.focus();
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const trimmed = message.trim();
    if (!trimmed || isSending) return;

    setApiError('');
    setIsSending(true);

    try {
      const response = await apiClient.post('/chat/completions', {
        conversation_id: conversationId,
        message: trimmed,
        stream: false,
      });

      const assistantReply = response?.data;
      if (assistantReply) {
        if (assistantReply.conversation_id) {
          setConversationId(assistantReply.conversation_id);
        }
        setMessages((prev) => [
          ...prev,
          { id: `user-${Date.now()}`, role: 'user', content: trimmed },
          assistantReply,
        ]);
        setMessage('');
        setSelectedFileName('');
      }
    } catch (err) {
      setApiError(
        err?.message ||
          'Unable to connect to /api/v1/chat/completions. Please verify backend API and authentication.'
      );
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* AI Chat Top Header Card */}
      <section className="theme-transition relative overflow-hidden rounded-2xl border border-blue-200/75 bg-gradient-to-r from-[#f8fbff] via-[#f0f6ff] to-[#e1eeff] px-5 py-5 shadow-sm sm:px-7 sm:py-6 dark:border-sky-400/20 dark:bg-gradient-to-r dark:from-[#07122a] dark:via-[#0a1a3d] dark:to-[#0f2759] dark:shadow-xl dark:shadow-black/35">
        {/* Decorative Header Waves */}
        <svg
          viewBox="0 0 900 140"
          className="pointer-events-none absolute inset-y-0 right-0 h-full w-2/3 opacity-80 transition-opacity duration-500 dark:opacity-0"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="chatHeaderWaveLight" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#dbeafe" stopOpacity="0.15" />
              <stop offset="100%" stopColor="#93c5fd" stopOpacity="0.5" />
            </linearGradient>
          </defs>
          <path
            d="M160,140 C340,95 520,25 710,50 C805,62 860,25 900,10 L900,140 Z"
            fill="url(#chatHeaderWaveLight)"
          />
          <path
            d="M320,140 C480,105 620,65 780,82 C840,88 875,70 900,58 L900,140 Z"
            fill="#bfdbfe"
            fillOpacity="0.35"
          />
        </svg>

        <svg
          viewBox="0 0 900 140"
          className="pointer-events-none absolute inset-y-0 right-0 h-full w-2/3 opacity-0 transition-opacity duration-500 dark:opacity-100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="chatHeaderWaveDark" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#1d4ed8" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#2563eb" stopOpacity="0.4" />
            </linearGradient>
          </defs>
          <path
            d="M160,140 C340,95 520,25 710,50 C805,62 860,25 900,10 L900,140 Z"
            fill="url(#chatHeaderWaveDark)"
          />
          <path
            d="M320,140 C480,105 620,65 780,82 C840,88 875,70 900,58 L900,140 Z"
            fill="#3b82f6"
            fillOpacity="0.18"
          />
        </svg>

        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="theme-transition flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-blue-200/80 bg-blue-50/95 text-blue-600 shadow-xs dark:border-blue-400/30 dark:bg-gradient-to-br dark:from-blue-500 dark:to-indigo-600 dark:text-white dark:shadow-lg dark:shadow-blue-500/30">
              <MessageSquare className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
                AI Chat
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 sm:text-sm dark:text-slate-300">
                Ask anything, get instant answers from your knowledge base and AI assistant.
              </p>
            </div>
          </div>

          <div className="theme-transition inline-flex shrink-0 items-center gap-2 self-start rounded-full border border-blue-200/85 bg-white/85 px-3.5 py-1.5 text-xs font-medium text-slate-700 shadow-xs backdrop-blur-md sm:self-center dark:border-sky-400/25 dark:bg-[#0c1d44]/85 dark:text-slate-200">
            <Users className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-sky-400" />
            <span>Module Owner: Member 2 (UI) + Member 1 (RAG &amp; LLM)</span>
          </div>
        </div>
      </section>

      {/* Main AI Chat Workspace Card */}
      <section className="theme-transition relative flex min-h-[540px] flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/85 bg-white/90 p-4 shadow-sm backdrop-blur-xl sm:min-h-[570px] sm:p-6 dark:border-sky-400/20 dark:bg-gradient-to-b dark:from-[#071128]/92 dark:via-[#091636]/92 dark:to-[#061026]/95 dark:shadow-2xl dark:shadow-black/45">
        {/* Subtle ambient wave & glow inside chat container */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <div className="absolute left-1/2 top-1/3 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-200/25 blur-3xl transition-opacity duration-500 dark:bg-blue-600/18" />
          <svg
            viewBox="0 0 1100 500"
            className="absolute inset-0 h-full w-full opacity-45 transition-opacity duration-500 dark:opacity-0"
            preserveAspectRatio="none"
          >
            <path
              d="M0,380 C280,310 560,440 1100,260 L1100,500 L0,500 Z"
              fill="#eff6ff"
              fillOpacity="0.8"
            />
          </svg>
          <svg
            viewBox="0 0 1100 500"
            className="absolute inset-0 h-full w-full opacity-0 transition-opacity duration-500 dark:opacity-75"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="chatBodyWaveDark" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#1e3a8a" stopOpacity="0.06" />
                <stop offset="60%" stopColor="#1d4ed8" stopOpacity="0.2" />
                <stop offset="100%" stopColor="#2563eb" stopOpacity="0.12" />
              </linearGradient>
            </defs>
            <path
              d="M0,350 C320,250 640,420 1100,190 L1100,500 L0,500 Z"
              fill="url(#chatBodyWaveDark)"
            />
          </svg>
        </div>

        {/* Conversation Area / Empty Welcome State */}
        <div className="relative z-10 flex flex-1 flex-col items-center justify-center py-4 sm:py-6">
          {messages.length === 0 ? (
            <div className="flex w-full max-w-3xl flex-col items-center text-center">
              {/* Animated AI Chatbot Illustration */}
              <div className="relative mb-3 flex h-52 w-64 items-center justify-center sm:h-60 sm:w-72">
                {/* Ambient Halo behind Mascot */}
                <div
                  className="absolute h-40 w-40 rounded-full bg-sky-300/20 blur-2xl dark:bg-blue-500/25"
                  aria-hidden="true"
                />

                {/* Twinkling subtle sparkle stars */}
                <svg
                  viewBox="0 0 24 24"
                  className="animate-twinkle absolute left-4 top-6 h-4 w-4 text-sky-400/80 dark:text-sky-300"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M12 2L14.2 9.8L22 12L14.2 14.2L12 22L9.8 14.2L2 12L9.8 9.8L12 2Z" />
                </svg>
                <svg
                  viewBox="0 0 24 24"
                  className="animate-twinkle absolute bottom-10 right-3 h-3.5 w-3.5 text-blue-400/80 dark:text-cyan-300"
                  style={{ animationDelay: '1.2s' }}
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M12 2L14.2 9.8L22 12L14.2 14.2L12 22L9.8 14.2L2 12L9.8 9.8L12 2Z" />
                </svg>

                {/* Floating Mascot Image Cross-fade */}
                <div className="animate-float-slow relative h-full w-full">
                  <img
                    src={chatbotLight}
                    alt="AI Assistant Mascot"
                    className={`absolute inset-0 h-full w-full object-contain mix-blend-multiply transition-opacity duration-500 ${
                      theme === 'light' ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                  <img
                    src={chatbotDark}
                    alt="AI Assistant Mascot"
                    className={`absolute inset-0 h-full w-full object-contain mix-blend-screen transition-opacity duration-500 ${
                      theme === 'dark' ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                </div>
              </div>

              {/* Welcome Message */}
              <h3 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px] dark:text-white">
                Start a Conversation
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                Ask questions, get insights, and explore the power of AI.
              </p>

              {/* 4 Suggestion Buttons */}
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
                {SUGGESTION_PROMPTS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => handleSelectSuggestion(item.prompt)}
                      className="theme-transition inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-[#f4f8ff] px-4 py-2 text-xs font-medium text-slate-700 shadow-xs hover:border-blue-300 hover:bg-blue-50/95 hover:text-blue-700 sm:text-[13px] dark:border-sky-400/25 dark:bg-[#0c1d44]/75 dark:text-slate-200 dark:hover:border-sky-400/50 dark:hover:bg-[#13295c] dark:hover:text-white"
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-sky-400" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex w-full flex-1 flex-col gap-3 overflow-y-auto px-1 pb-4">
              {messages.map((item) => {
                const isUser = item.role === 'user';
                return (
                  <div key={item.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[75%] ${
                        isUser
                          ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm'
                          : 'border border-slate-200/85 bg-white/95 text-slate-800 shadow-xs dark:border-sky-400/20 dark:bg-[#0d1c40]/90 dark:text-slate-100'
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{item.content}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Real API Status Notice (shown only when backend/auth returns an error on send) */}
        {apiError && (
          <div
            role="alert"
            className="theme-transition relative z-10 mb-3 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/95 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-500/35 dark:bg-[#381227]/85 dark:text-rose-200"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <span>{apiError}</span>
            </div>
            <button
              type="button"
              onClick={() => setApiError('')}
              aria-label="Dismiss error"
              className="rounded-md p-1 hover:bg-rose-100 dark:hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Selected attachment indicator if user picks a file */}
        {selectedFileName && (
          <div className="relative z-10 mb-2 flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700 dark:border-sky-400/30 dark:bg-[#0d1f47] dark:text-sky-300">
              <Paperclip className="h-3 w-3" />
              <span className="max-w-xs truncate">{selectedFileName}</span>
              <button
                type="button"
                onClick={() => setSelectedFileName('')}
                aria-label="Remove selected file"
                className="ml-1 rounded-full p-0.5 hover:bg-blue-100 dark:hover:bg-white/10"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          </div>
        )}

        {/* Bottom Message Input Bar */}
        <form onSubmit={handleSubmit} className="relative z-10">
          <input
            ref={fileInputRef}
            type="file"
            onChange={handleFileChange}
            className="hidden"
            aria-hidden="true"
          />
          <div className="theme-transition flex items-center gap-2.5 rounded-2xl border border-slate-200/90 bg-white/95 p-2 pl-2.5 shadow-xs focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-500/15 dark:border-sky-400/20 dark:bg-[#0b1838]/85 dark:shadow-lg dark:shadow-black/25 dark:focus-within:border-sky-400/45 dark:focus-within:ring-sky-500/20">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Attach file"
              title="Attach file"
              className="theme-transition flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100/90 text-slate-500 hover:bg-slate-200/80 hover:text-slate-700 dark:bg-white/6 dark:text-slate-300 dark:hover:bg-white/12 dark:hover:text-white"
            >
              <Paperclip className="h-4 w-4" />
            </button>

            <input
              ref={inputRef}
              type="text"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="Type your message..."
              aria-label="Type your message"
              className="min-w-0 flex-1 bg-transparent px-1 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-400"
            />

            <button
              type="submit"
              disabled={isSending || !message.trim()}
              aria-label="Send message"
              title="Send message"
              className="theme-transition flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-blue-600 text-white shadow-md shadow-blue-500/30 hover:from-blue-600 hover:to-indigo-600 disabled:cursor-not-allowed disabled:opacity-65"
            >
              {isSending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4 translate-x-[-0.5px]" />
              )}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
