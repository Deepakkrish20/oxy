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
      className="theme-transition mt-5 rounded-2xl border border-teal-200/85 bg-teal-50/40 p-4 dark:border-teal-400/25 dark:bg-[#141920]"
    >
      <div className="mb-3 flex items-center justify-between">
        <h5 className="text-sm font-semibold text-zinc-900 dark:text-white">
          {initialKb ? `Edit "${initialKb.name}"` : 'New Knowledge Base'}
        </h5>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close form"
          className="rounded-md p-1 text-zinc-500 hover:bg-zinc-200/60 dark:text-zinc-300 dark:hover:bg-white/10"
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
          className="onyx-input text-xs sm:text-sm"
        />
        <input
          type="text"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Optional description"
          className="onyx-input text-xs sm:text-sm"
        />
      </div>

      <div className="mt-3 flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="onyx-btn-secondary">
          Cancel
        </button>
        <button type="submit" disabled={isSubmitting || !name.trim()} className="onyx-btn-primary">
          {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          <span>{initialKb ? 'Save Changes' : 'Create'}</span>
        </button>
      </div>
    </form>
  );
}
