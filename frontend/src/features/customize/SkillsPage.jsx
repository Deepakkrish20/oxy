import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  FileCode2,
  Pencil,
  Plus,
  Search,
  Slash,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { SkillEditorModal } from '@/features/customize/SkillEditorModal';
import {
  useDeleteSkillMutation,
  useSkillsQuery,
  useUpdateSkillMutation,
} from '@/hooks/useCustomizeQueries';

const FILTER_TABS = [
  { id: 'all', label: 'All Skills' },
  { id: 'custom', label: 'Workspace Custom' },
  { id: 'builtin', label: 'Built-in' },
];

export function SkillsPage({ isAdminView = false }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [tab, setTab] = useState('all');
  const [modalState, setModalState] = useState({ open: false, mode: 'form', skill: null });
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [banner, setBanner] = useState(null);

  const skillsQuery = useSkillsQuery();
  const updateMutation = useUpdateSkillMutation();
  const deleteMutation = useDeleteSkillMutation();

  const skills = useMemo(() => skillsQuery.data?.data || [], [skillsQuery.data]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return skills.filter((sk) => {
      if (tab === 'custom' && sk.is_builtin) return false;
      if (tab === 'builtin' && !sk.is_builtin) return false;
      if (!q) return true;
      return (
        sk.name.toLowerCase().includes(q) ||
        sk.slug.toLowerCase().includes(q) ||
        (sk.description || '').toLowerCase().includes(q)
      );
    });
  }, [skills, searchTerm, tab]);

  const handleToggleEnabled = async (sk) => {
    if (sk.is_builtin) return;
    try {
      await updateMutation.mutateAsync({
        id: sk.id,
        payload: { is_enabled: !sk.is_enabled },
      });
      setBanner({
        type: 'success',
        text: sk.is_enabled ? `Disabled /${sk.slug}.` : `Enabled /${sk.slug}.`,
      });
    } catch (err) {
      setBanner({ type: 'error', text: err?.message || 'Failed to update skill status.' });
    }
  };

  const handleCopyMarkdown = async (sk) => {
    const md = `---\nname: ${sk.name}\nslug: ${sk.slug}\ndescription: ${sk.description}\n---\n${sk.instructions_markdown}`;
    try {
      await navigator.clipboard.writeText(md);
      setBanner({ type: 'success', text: `Copied SKILL.md for "/${sk.slug}".` });
    } catch {
      setBanner({ type: 'error', text: 'Clipboard access was denied.' });
    }
  };

  const handleDelete = async (sk) => {
    if (confirmDeleteId !== sk.id) {
      setConfirmDeleteId(sk.id);
      return;
    }
    try {
      await deleteMutation.mutateAsync(sk.id);
      setConfirmDeleteId(null);
      setBanner({ type: 'success', text: `Deleted skill "/${sk.slug}".` });
    } catch (err) {
      setBanner({ type: 'error', text: err?.message || 'Failed to delete skill.' });
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-amber-400">
            <Slash className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-05)]">
              {isAdminView ? 'Workspace Skills' : 'Slash Skills'}
            </h1>
            <p className="text-xs text-[var(--text-03)]">
              Create reusable /command instruction skills available instantly inside AI Chat and Agents.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setModalState({ open: true, mode: 'markdown', skill: null })}
            className="cube-btn-secondary text-xs"
          >
            <FileCode2 className="h-3.5 w-3.5" />
            <span>Import SKILL.md</span>
          </button>
          <button
            type="button"
            onClick={() => setModalState({ open: true, mode: 'form', skill: null })}
            className="cube-btn-primary text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Skill</span>
          </button>
        </div>
      </div>

      {banner && (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
            banner.type === 'error'
              ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.type === 'error' ? (
              <AlertCircle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            aria-label="Dismiss notification"
            className="opacity-70 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-64 flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--text-02)]" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search skills by name or /command..."
            aria-label="Search slash skills"
            className="cube-input py-2 !pl-9 text-xs"
          />
        </div>

        <div className="flex items-center gap-1.5">
          {FILTER_TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === item.id
                  ? 'border-[var(--theme-primary-05)] bg-[var(--theme-primary-05)]/15 text-[var(--theme-primary-04)]'
                  : 'border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--text-03)] hover:text-[var(--text-05)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {skillsQuery.isLoading ? (
        <div className="cube-surface p-10 text-center text-xs text-[var(--text-03)]">
          Loading skills...
        </div>
      ) : filtered.length === 0 ? (
        <div className="cube-surface p-10 text-center text-xs text-[var(--text-03)]">
          No skills match your search filter.
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((sk) => (
            <article
              key={sk.id}
              className="flex flex-col justify-between rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-4 shadow-[var(--shadow-box-01)]"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-xs font-bold text-amber-300">
                        /{sk.slug}
                      </span>
                      <span className="rounded-full bg-[var(--background-tint-02)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-03)]">
                        {sk.is_builtin ? 'Built-in' : 'Custom'}
                      </span>
                    </div>
                    <h3 className="mt-2 text-sm font-bold text-[var(--text-05)]">{sk.name}</h3>
                  </div>

                  {!sk.is_builtin && (
                    <input
                      type="checkbox"
                      checked={Boolean(sk.is_enabled)}
                      onChange={() => handleToggleEnabled(sk)}
                      title={sk.is_enabled ? 'Enabled in composer' : 'Disabled in composer'}
                      className="mt-1 h-4 w-4 accent-[var(--theme-primary-05)]"
                    />
                  )}
                </div>

                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-03)]">
                  {sk.description || 'Reusable workspace instruction template.'}
                </p>

                <pre className="mt-3 max-h-24 overflow-hidden rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)]/60 p-2.5 font-mono text-[11px] whitespace-pre-wrap text-[var(--text-04)]">
                  {sk.instructions_markdown}
                </pre>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-[var(--border-01)] pt-2.5 text-xs">
                <button
                  type="button"
                  onClick={() => handleCopyMarkdown(sk)}
                  className="inline-flex items-center gap-1 text-[11px] text-[var(--text-03)] hover:text-[var(--text-05)]"
                >
                  <Copy className="h-3 w-3" />
                  <span>Copy SKILL.md</span>
                </button>

                {sk.is_builtin ? (
                  <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-02)]">
                    <Sparkles className="h-3 w-3" />
                    <span>{sk.category}</span>
                  </span>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setModalState({ open: true, mode: 'form', skill: sk })}
                      className="rounded-lg p-1 text-[var(--text-03)] hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]"
                      title="Edit Skill"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(sk)}
                      onBlur={() => {
                        if (confirmDeleteId === sk.id) setConfirmDeleteId(null);
                      }}
                      className={`rounded-lg px-2 py-1 text-[11px] ${
                        confirmDeleteId === sk.id
                          ? 'bg-rose-500/20 font-semibold text-rose-300'
                          : 'text-[var(--text-03)] hover:text-rose-400'
                      }`}
                    >
                      {confirmDeleteId === sk.id ? (
                        'Confirm?'
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <SkillEditorModal
        open={modalState.open}
        mode={modalState.mode}
        editingSkill={modalState.skill}
        onClose={() => setModalState({ open: false, mode: 'form', skill: null })}
        onSaved={(msg) => setBanner({ type: 'success', text: msg })}
      />
    </div>
  );
}
