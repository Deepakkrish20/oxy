import { useState } from 'react';
import { Check, Copy, Loader2, Plus, Trash2, UserCog } from 'lucide-react';
import {
  useCreateServiceKeyMutation,
  useRevokeServiceKeyMutation,
  useServiceKeysQuery,
} from '@/hooks/useAuthQueries';

export function ServiceAccountsPage() {
  const keysQuery = useServiceKeysQuery();
  const createKeyMutation = useCreateServiceKeyMutation();
  const revokeKeyMutation = useRevokeServiceKeyMutation();

  const [name, setName] = useState('');
  const [role, setRole] = useState('member');
  const [createdKey, setCreatedKey] = useState('');
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const keys = keysQuery.data?.data || [];

  const handleCreate = async (event) => {
    event.preventDefault();
    setErrorMsg('');
    setCreatedKey('');
    try {
      const res = await createKeyMutation.mutateAsync({ name: name.trim(), role });
      setCreatedKey(res?.data?.raw_key || '');
      setName('');
    } catch (error) {
      setErrorMsg(error?.message || 'Unable to create service account key.');
    }
  };

  const handleCopy = async () => {
    if (!createdKey) return;
    try {
      await navigator.clipboard.writeText(createdKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures.
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--theme-primary-05)]">
          <UserCog className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-05)]">
            Service Accounts &amp; API Keys
          </h1>
          <p className="text-xs text-[var(--text-03)]">
            Issue organization-scoped service keys (<code>cube_sk_...</code>) for automated bots, CI
            pipelines, and backend integrations.
          </p>
        </div>
      </div>

      {/* Create Key Card */}
      <section className="cube-surface p-6">
        <h2 className="mb-3 text-sm font-semibold text-[var(--text-05)]">Issue Service API Key</h2>
        <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-12">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Service key name (e.g. Ingestion Pipeline Bot)"
            className="cube-input text-xs sm:col-span-6"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            aria-label="Service key permission role"
            className="cube-input text-xs sm:col-span-3"
          >
            <option value="member">Member Scope</option>
            <option value="editor">Editor Scope</option>
            <option value="admin">Admin Scope</option>
          </select>
          <button
            type="submit"
            disabled={createKeyMutation.isPending || !name.trim()}
            className="cube-btn-primary sm:col-span-3"
          >
            {createKeyMutation.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            <span>Create Key</span>
          </button>
        </form>

        {errorMsg && <p className="mt-3 text-xs text-rose-500">{errorMsg}</p>}

        {createdKey && (
          <div className="mt-4 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-xs">
            <p className="font-semibold text-emerald-500">
              Copy your Service Account API Key now — it is displayed only once:
            </p>
            <div className="mt-2 flex items-center gap-2">
              <code className="flex-1 overflow-x-auto rounded-lg border border-[var(--border-01)] bg-[var(--background-neutral-00)] px-3 py-2 font-mono text-[11px] text-[var(--text-05)]">
                {createdKey}
              </code>
              <button type="button" onClick={handleCopy} className="cube-btn-secondary shrink-0">
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Keys Table */}
      <section className="cube-surface overflow-hidden">
        <div className="border-b border-[var(--border-01)] px-5 py-3.5">
          <h3 className="text-sm font-semibold text-[var(--text-05)]">
            Issued Keys ({keys.length})
          </h3>
        </div>

        {keysQuery.isLoading ? (
          <div className="p-8 text-center text-xs text-[var(--text-03)]">Loading keys...</div>
        ) : keys.length === 0 ? (
          <div className="p-8 text-center text-xs text-[var(--text-02)]">
            No service account API keys issued yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-01)] text-[11px] text-[var(--text-02)] uppercase">
                <tr>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">Key</th>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-5 py-3">Last Used</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-01)]">
                {keys.map((k) => (
                  <tr key={k.id}>
                    <td className="px-5 py-3 font-medium text-[var(--text-05)]">{k.name}</td>
                    <td className="px-5 py-3 font-mono text-[11px] text-[var(--text-03)]">
                      {k.key_display}
                    </td>
                    <td className="px-5 py-3 capitalize text-[var(--text-04)]">{k.role}</td>
                    <td className="px-5 py-3 text-[var(--text-03)]">
                      {k.last_used_at ? new Date(k.last_used_at).toLocaleString() : '—'}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => revokeKeyMutation.mutate(k.id)}
                        aria-label={`Revoke ${k.name}`}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-rose-500 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Revoke</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
