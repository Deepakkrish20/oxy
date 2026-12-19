import { useState } from 'react';
import { Check, Copy, KeyRound, Loader2, Plus, Trash2 } from 'lucide-react';
import { useCreatePatMutation, usePatsQuery, useRevokePatMutation } from '@/hooks/useAuthQueries';

export function ThirdPartyAccessPage() {
  const patsQuery = usePatsQuery();
  const createPatMutation = useCreatePatMutation();
  const revokePatMutation = useRevokePatMutation();

  const [name, setName] = useState('');
  const [expiresInDays, setExpiresInDays] = useState('90');
  const [createdToken, setCreatedToken] = useState('');
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const pats = patsQuery.data?.data || [];

  const handleCreate = async (event) => {
    event.preventDefault();
    setErrorMsg('');
    setCreatedToken('');
    if (!name.trim()) return;
    try {
      const days = expiresInDays === 'never' ? null : Number(expiresInDays);
      const res = await createPatMutation.mutateAsync({
        name: name.trim(),
        expires_in_days: days,
      });
      setCreatedToken(res?.data?.raw_token || '');
      setName('');
    } catch (error) {
      setErrorMsg(error?.message || 'Failed to create personal access token.');
    }
  };

  const handleCopy = async () => {
    if (!createdToken) return;
    try {
      await navigator.clipboard.writeText(createdToken);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted environments.
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--theme-primary-05)]">
          <KeyRound className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-05)]">
            Personal Access Tokens
          </h1>
          <p className="text-xs text-[var(--text-03)]">
            Generate bearer tokens (<code>cube_pat_...</code>) to authenticate scripts, CLI tools,
            or external integrations as your account.
          </p>
        </div>
      </div>

      {/* Create PAT Card */}
      <section className="cube-surface p-6">
        <h2 className="mb-3 text-sm font-semibold text-[var(--text-05)]">Create New Token</h2>
        <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-12">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Token label (e.g. Python SDK Client)"
            className="cube-input text-xs sm:col-span-6"
          />
          <select
            value={expiresInDays}
            onChange={(e) => setExpiresInDays(e.target.value)}
            aria-label="Token expiration"
            className="cube-input text-xs sm:col-span-3"
          >
            <option value="30">Expires in 30 days</option>
            <option value="90">Expires in 90 days</option>
            <option value="365">Expires in 1 year</option>
            <option value="never">No expiration</option>
          </select>
          <button
            type="submit"
            disabled={createPatMutation.isPending || !name.trim()}
            className="cube-btn-primary sm:col-span-3"
          >
            {createPatMutation.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            <span>Generate Token</span>
          </button>
        </form>

        {errorMsg && <p className="mt-3 text-xs text-rose-500">{errorMsg}</p>}

        {createdToken && (
          <div className="mt-4 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-xs">
            <p className="font-semibold text-emerald-500">
              Copy your Personal Access Token now — it will not be shown again:
            </p>
            <div className="mt-2 flex items-center gap-2">
              <code className="flex-1 overflow-x-auto rounded-lg border border-[var(--border-01)] bg-[var(--background-neutral-00)] px-3 py-2 font-mono text-[11px] text-[var(--text-05)]">
                {createdToken}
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

      {/* Active PATs Table */}
      <section className="cube-surface overflow-hidden">
        <div className="border-b border-[var(--border-01)] px-5 py-3.5">
          <h3 className="text-sm font-semibold text-[var(--text-05)]">
            Active Tokens ({pats.length})
          </h3>
        </div>

        {patsQuery.isLoading ? (
          <div className="p-8 text-center text-xs text-[var(--text-03)]">
            <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-[var(--theme-primary-05)]" />
            Loading tokens...
          </div>
        ) : pats.length === 0 ? (
          <div className="p-8 text-center text-xs text-[var(--text-02)]">
            No personal access tokens created yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-01)] text-[11px] text-[var(--text-02)] uppercase">
                <tr>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">Token</th>
                  <th className="px-5 py-3">Expires</th>
                  <th className="px-5 py-3">Last Used</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-01)]">
                {pats.map((pat) => (
                  <tr key={pat.id}>
                    <td className="px-5 py-3 font-medium text-[var(--text-05)]">{pat.name}</td>
                    <td className="px-5 py-3 font-mono text-[11px] text-[var(--text-03)]">
                      {pat.token_display}
                    </td>
                    <td className="px-5 py-3 text-[var(--text-03)]">
                      {pat.expires_at ? new Date(pat.expires_at).toLocaleDateString() : 'Never'}
                    </td>
                    <td className="px-5 py-3 text-[var(--text-03)]">
                      {pat.last_used_at ? new Date(pat.last_used_at).toLocaleString() : '—'}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => revokePatMutation.mutate(pat.id)}
                        aria-label={`Revoke ${pat.name}`}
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
