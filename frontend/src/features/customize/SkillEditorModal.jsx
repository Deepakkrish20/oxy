import { useEffect, useState } from 'react';
import { FileCode2, Loader2, Slash, X } from 'lucide-react';
import {
  useCreateSkillMutation,
  useImportSkillMarkdownMutation,
  useUpdateSkillMutation,
} from '@/hooks/useCustomizeQueries';

const SAMPLE_SKILL_MD = `---
name: Incident Postmortem
slug: postmortem
description: Summarize impact, timeline, root cause, and remediation actions.
---
Analyze the retrieved context and conversation to produce:
1. **Customer Impact**
2. **Root Cause**
3. **Timeline**
4. **Preventive Action Items**`;

export function SkillEditorModal({
  open = false,
  mode = 'form',
  editingSkill = null,
  onClose,
  onSaved,
}) {
  const createMutation = useCreateSkillMutation();
  const updateMutation = useUpdateSkillMutation();
  const importMutation = useImportSkillMarkdownMutation();

  const [tab, setTab] = useState(mode);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [markdownDoc, setMarkdownDoc] = useState(SAMPLE_SKILL_MD);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    setTab(editingSkill ? 'form' : mode);
    if (editingSkill) {
      setName(editingSkill.name || '');
      setSlug(editingSkill.slug || '');
      setDescription(editingSkill.description || '');
      setInstructions(editingSkill.instructions_markdown || '');
      setIsPublic(editingSkill.is_public ?? true);
    } else {
      setName('');
      setSlug('');
      setDescription('');
      setInstructions('');
      setIsPublic(true);
      setMarkdownDoc(SAMPLE_SKILL_MD);
    }
  }, [open, mode, editingSkill]);

  if (!open) return null;

  const isBusy =
    createMutation.isPending || updateMutation.isPending || importMutation.isPending;

  const handleSlugAuto = (nextName) => {
    setName(nextName);
    if (!editingSkill && !slug) {
      const derived = nextName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 40);
      if (derived) setSlug(derived);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      if (tab === 'markdown' && !editingSkill) {
        await importMutation.mutateAsync({
          markdown_content: markdownDoc,
          is_public: isPublic,
        });
        onSaved?.('Imported SKILL.md into workspace.');
        onClose?.();
        return;
      }

      const payload = {
        name: name.trim(),
        slug: slug.trim().replace(/^\/+/, ''),
        description: description.trim(),
        instructions_markdown: instructions.trim(),
        is_public: isPublic,
      };
      if (editingSkill) {
        await updateMutation.mutateAsync({ id: editingSkill.id, payload });
        onSaved?.(`Updated skill "/${payload.slug}".`);
      } else {
        await createMutation.mutateAsync(payload);
        onSaved?.(`Created skill "/${payload.slug}".`);
      }
      onClose?.();
    } catch (err) {
      setErrorMsg(
        err?.response?.data?.message ||
          err?.response?.data?.detail ||
          err?.message ||
          'Failed to save skill.'
      );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editingSkill ? 'Edit Slash Skill' : 'Create Slash Skill'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--border-02)] bg-[var(--background-neutral-00)] shadow-2xl">
        <div className="flex items-start justify-between border-b border-[var(--border-01)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)]">
              <Slash className="h-4 w-4 text-amber-400" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[var(--text-05)]">
                {editingSkill ? `Edit /${editingSkill.slug}` : 'New Slash Skill'}
              </h2>
              <p className="text-xs text-[var(--text-03)]">
                Invoke via /{slug || 'command'} directly inside AI Chat or bind to any Agent.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[var(--text-02)] hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!editingSkill && (
          <div className="flex gap-1 border-b border-[var(--border-01)] px-5 py-2 text-xs">
            <button
              type="button"
              onClick={() => setTab('form')}
              className={`rounded-lg px-3 py-1 font-medium ${
                tab === 'form'
                  ? 'bg-[var(--theme-primary-05)]/15 text-[var(--theme-primary-04)]'
                  : 'text-[var(--text-03)] hover:text-[var(--text-05)]'
              }`}
            >
              Skill Builder
            </button>
            <button
              type="button"
              onClick={() => setTab('markdown')}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1 font-medium ${
                tab === 'markdown'
                  ? 'bg-[var(--theme-primary-05)]/15 text-[var(--theme-primary-04)]'
                  : 'text-[var(--text-03)] hover:text-[var(--text-05)]'
              }`}
            >
              <FileCode2 className="h-3.5 w-3.5" />
              <span>SKILL.md Import</span>
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto px-5 py-4">
          {tab === 'markdown' && !editingSkill ? (
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
                SKILL.md Bundle (Frontmatter + Markdown Instructions)
              </label>
              <textarea
                rows={11}
                required
                value={markdownDoc}
                onChange={(e) => setMarkdownDoc(e.target.value)}
                className="cube-input font-mono text-xs"
              />
            </div>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
                    Display Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => handleSlugAuto(e.target.value)}
                    placeholder="e.g. Executive Brief"
                    className="cube-input text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
                    Slash Command
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute top-2 left-3 font-mono text-xs text-[var(--text-02)]">
                      /
                    </span>
                    <input
                      type="text"
                      required
                      value={slug}
                      onChange={(e) => setSlug(e.target.value)}
                      placeholder="exec-brief"
                      className="cube-input !pl-6 font-mono text-xs"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
                  Description
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Shown in the /command menu inside AI Chat"
                  className="cube-input text-xs"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
                  Instructions Markdown
                </label>
                <textarea
                  rows={7}
                  required
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="Specify step-by-step reasoning rules, output template, or formatting..."
                  className="cube-input font-mono text-xs"
                />
              </div>
            </>
          )}

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--text-04)]">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="h-3.5 w-3.5 accent-[var(--theme-primary-05)]"
            />
            <span>Share this skill across all workspace members</span>
          </label>

          {errorMsg && (
            <p className="rounded-lg border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200">
              {errorMsg}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-[var(--border-01)] pt-3">
            <button type="button" onClick={onClose} className="cube-btn-secondary text-xs">
              Cancel
            </button>
            <button type="submit" disabled={isBusy} className="cube-btn-primary text-xs">
              {isBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>
                {tab === 'markdown' && !editingSkill
                  ? 'Import Skill'
                  : editingSkill
                    ? 'Save Changes'
                    : 'Create Skill'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
