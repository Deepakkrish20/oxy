import { useEffect, useState } from 'react';
import { Loader2, X } from 'lucide-react';

export function KnowledgeBaseForm({ initialKb = null, isSubmitting, onSubmit, onCancel }) {
  const [name, setName] = useState(initialKb?.name || '');
  const [description, setDescription] = useState(initialKb?.description || '');

  useEffect(() => {
    setName(initialKb?.name || '');
    setDescription(initialKb?.description || '');
  }, [initialKb]);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!name.trim()) return;
    onSubmit({
      name: name.trim(),
      description: description.trim() || null,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="theme-transition mt-5 rounded-xl border border-blue-200/80 bg-blue-50/50 p-4 dark:border-sky-400/25 dark:bg-[#0b193b]/90"
    >
      <div className="mb-3 flex items-center justify-between">
        <h5 className="text-sm font-semibold text-slate-900 dark:text-white">
          {initialKb ? `Edit "${initialKb.name}"` : 'New Knowledge Base'}
        </h5>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close form"
          className="rounded-md p-1 text-slate-500 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-white/10"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <input
          type="text"
          required
          maxLength={255}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Knowledge base name"
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none sm:text-sm dark:border-sky-400/25 dark:bg-[#071128] dark:text-slate-100"
        />
        <input
          type="text"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Optional description"
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none sm:text-sm dark:border-sky-400/25 dark:bg-[#071128] dark:text-slate-100"
        />
      </div>

      <div className="mt-3 flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-sky-400/20 dark:bg-[#0d1d42] dark:text-slate-200"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting || !name.trim()}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          <span>{initialKb ? 'Save Changes' : 'Create'}</span>
        </button>
      </div>
    </form>
  );
}
