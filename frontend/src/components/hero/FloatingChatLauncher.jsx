import { useState } from 'react';
import { ArrowRight, MessageSquare, Sparkles, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { CubeLogo } from '@/components/brand/CubeLogo';
import { ROUTES } from '@/constants/routes';

export function FloatingChatLauncher() {
  const [open, setOpen] = useState(false);
  const [quickPrompt, setQuickPrompt] = useState('');
  const navigate = useNavigate();

  const handleAsk = (event) => {
    event.preventDefault();
    const cleaned = quickPrompt.trim();
    if (cleaned) {
      navigate(`${ROUTES.CHAT}?prompt=${encodeURIComponent(cleaned)}`);
    } else {
      navigate(ROUTES.CHAT);
    }
  };

  return (
    <div className="fixed right-5 bottom-5 z-40">
      {open && (
        <div className="animate-fade-slide-up mb-3 w-80 rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-4 shadow-[var(--shadow-box-02)] dark:bg-[var(--background-tint-02)]">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CubeLogo size="xs" />
              <span className="text-xs font-bold text-[var(--text-05)]">CUBE Assistant</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close assistant launcher"
              className="rounded-lg p-1 text-[var(--text-02)] hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <p className="mb-3 text-[11px] text-[var(--text-03)]">
            Ask a question across your connected documents or jump straight into full chat.
          </p>

          <form onSubmit={handleAsk} className="space-y-2.5">
            <input
              type="text"
              value={quickPrompt}
              onChange={(event) => setQuickPrompt(event.target.value)}
              placeholder="Ask anything about your workspace..."
              className="cube-input text-xs"
            />
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => navigate(ROUTES.CHAT)}
                className="cube-btn-secondary px-3 py-1.5 text-[11px]"
              >
                Open Chat
              </button>
              <button type="submit" className="cube-btn-primary px-3 py-1.5 text-[11px]">
                <Sparkles className="h-3 w-3" />
                <span>Ask CUBE</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Open CUBE Quick Chat"
        title="Quick AI Chat"
        className="theme-transition flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border-02)] bg-[var(--theme-primary-05)] text-white shadow-[var(--shadow-box-01)] hover:scale-105"
      >
        {open ? <X className="h-5 w-5" /> : <MessageSquare className="h-5 w-5" />}
      </button>
    </div>
  );
}
