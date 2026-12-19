import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Globe, Loader2, Lock, Plug, Users, X } from 'lucide-react';
import { getConnectorCatalogMeta } from '@/features/admin/connectors/connectorCatalog';
import { useAdminGroupsQuery, useAdminUsersQuery } from '@/hooks/useAuthQueries';
import {
  useCreateDocumentSetMutation,
  useUpdateDocumentSetMutation,
} from '@/hooks/useDocumentAdminQueries';
import {
  useConnectorConfigsQuery,
  useKnowledgeBasesQuery,
} from '@/hooks/useKnowledgeBaseQueries';

function toggleId(list, targetId) {
  return list.includes(targetId) ? list.filter((id) => id !== targetId) : [...list, targetId];
}

export function DocumentSetModal({ open = false, editingSet = null, onClose, onSaved }) {
  const kbsQuery = useKnowledgeBasesQuery({ enabled: open });
  const connectorsQuery = useConnectorConfigsQuery({ enabled: open });
  const groupsQuery = useAdminGroupsQuery({ enabled: open });
  const usersQuery = useAdminUsersQuery({ enabled: open });

  const createMutation = useCreateDocumentSetMutation();
  const updateMutation = useUpdateDocumentSetMutation();

  const kbs = useMemo(() => kbsQuery.data?.data?.items || [], [kbsQuery.data]);
  const connectors = useMemo(
    () => connectorsQuery.data?.data?.items || [],
    [connectorsQuery.data]
  );
  const groups = useMemo(() => groupsQuery.data?.data || [], [groupsQuery.data]);
  const users = useMemo(() => usersQuery.data?.data || [], [usersQuery.data]);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedKbIds, setSelectedKbIds] = useState([]);
  const [selectedConnectorIds, setSelectedConnectorIds] = useState([]);
  const [isPublic, setIsPublic] = useState(true);
  const [selectedGroupIds, setSelectedGroupIds] = useState([]);
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    if (editingSet) {
      setName(editingSet.name || '');
      setDescription(editingSet.description || '');
      setSelectedKbIds((editingSet.knowledge_bases || []).map((k) => k.id));
      setSelectedConnectorIds((editingSet.connectors || []).map((c) => c.id));
      setIsPublic(editingSet.is_public ?? true);
      setSelectedGroupIds(editingSet.group_ids || []);
      setSelectedUserIds(editingSet.user_ids || []);
    } else {
      setName('');
      setDescription('');
      setSelectedKbIds([]);
      setSelectedConnectorIds([]);
      setIsPublic(true);
      setSelectedGroupIds([]);
      setSelectedUserIds([]);
    }
  }, [open, editingSet]);

  if (!open) return null;

  const isBusy = createMutation.isPending || updateMutation.isPending;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!name.trim()) {
      setErrorMsg('Document set name is required.');
      return;
    }
    if (selectedKbIds.length === 0 && selectedConnectorIds.length === 0) {
      setErrorMsg('Select at least one Knowledge Base or Connector.');
      return;
    }

    const payload = {
      name: name.trim(),
      description: description.trim() || null,
      knowledge_base_ids: selectedKbIds,
      connector_config_ids: selectedConnectorIds,
      is_public: isPublic,
      group_ids: isPublic ? [] : selectedGroupIds,
      user_ids: isPublic ? [] : selectedUserIds,
    };

    try {
      if (editingSet) {
        await updateMutation.mutateAsync({ id: editingSet.id, payload });
        onSaved?.(`Updated document set "${payload.name}".`);
      } else {
        await createMutation.mutateAsync(payload);
        onSaved?.(`Created document set "${payload.name}".`);
      }
      onClose?.();
    } catch (err) {
      setErrorMsg(
        err?.response?.data?.message ||
          err?.response?.data?.detail ||
          err?.message ||
          'Failed to save document set.'
      );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editingSet ? 'Edit Document Set' : 'Create Document Set'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--border-02)] bg-[var(--background-neutral-00)] shadow-2xl">
        <div className="flex items-start justify-between border-b border-[var(--border-01)] px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-[var(--text-05)]">
              {editingSet ? `Edit "${editingSet.name}"` : 'New Document Set'}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-03)]">
              Group Knowledge Bases and Connectors into an access-controlled set for AI Agents and Search.
            </p>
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

        <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto px-5 py-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
                Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Engineering Handbook"
                className="cube-input text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
                Description
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What agents or teams should use this set?"
                className="cube-input text-xs"
              />
            </div>
          </div>

          {/* Knowledge Bases Selector */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-04)]">
              <BookOpen className="h-3.5 w-3.5 text-[var(--theme-primary-04)]" />
              <span>Knowledge Bases</span>
              <span className="text-[11px] font-normal text-[var(--text-02)]">
                ({selectedKbIds.length} selected)
              </span>
            </div>
            {kbs.length === 0 ? (
              <p className="rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)] px-3 py-2 text-xs text-[var(--text-03)]">
                No Knowledge Bases created yet.
              </p>
            ) : (
              <div className="grid max-h-36 gap-2 overflow-y-auto rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)]/50 p-2.5 sm:grid-cols-2">
                {kbs.map((kb) => {
                  const checked = selectedKbIds.includes(kb.id);
                  return (
                    <label
                      key={kb.id}
                      className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs transition-colors ${
                        checked
                          ? 'border-[var(--theme-primary-05)] bg-[var(--theme-primary-05)]/12 text-[var(--text-05)]'
                          : 'border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--text-03)] hover:text-[var(--text-05)]'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => setSelectedKbIds((prev) => toggleId(prev, kb.id))}
                          className="accent-[var(--theme-primary-05)]"
                        />
                        <span className="truncate font-medium">{kb.name}</span>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* Connectors Selector */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-04)]">
              <Plug className="h-3.5 w-3.5 text-sky-400" />
              <span>Connectors</span>
              <span className="text-[11px] font-normal text-[var(--text-02)]">
                ({selectedConnectorIds.length} selected)
              </span>
            </div>
            {connectors.length === 0 ? (
              <p className="rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)] px-3 py-2 text-xs text-[var(--text-03)]">
                No Connectors configured yet.
              </p>
            ) : (
              <div className="grid max-h-36 gap-2 overflow-y-auto rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)]/50 p-2.5 sm:grid-cols-2">
                {connectors.map((cfg) => {
                  const checked = selectedConnectorIds.includes(cfg.id);
                  const meta = getConnectorCatalogMeta(cfg.connector_type);
                  const Icon = meta.icon;
                  return (
                    <label
                      key={cfg.id}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-xs transition-colors ${
                        checked
                          ? 'border-[var(--theme-primary-05)] bg-[var(--theme-primary-05)]/12 text-[var(--text-05)]'
                          : 'border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--text-03)] hover:text-[var(--text-05)]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedConnectorIds((prev) => toggleId(prev, cfg.id))
                        }
                        className="accent-[var(--theme-primary-05)]"
                      />
                      <Icon className={`h-3.5 w-3.5 shrink-0 ${meta.iconColor}`} />
                      <span className="truncate font-medium">{cfg.name}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* Public vs Group/User Access Control (Onyx IsPublicGroupSelector pattern) */}
          <div className="space-y-2.5 rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)]/40 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {isPublic ? (
                  <Globe className="h-4 w-4 text-emerald-400" />
                ) : (
                  <Lock className="h-4 w-4 text-amber-400" />
                )}
                <div>
                  <div className="text-xs font-semibold text-[var(--text-05)]">
                    {isPublic ? 'Workspace Public' : 'Restricted Access'}
                  </div>
                  <div className="text-[11px] text-[var(--text-03)]">
                    {isPublic
                      ? 'Available to all members across this workspace.'
                      : 'Restricted to selected User Groups and team members.'}
                  </div>
                </div>
              </div>

              <div className="inline-flex rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setIsPublic(true)}
                  className={`rounded-lg px-2.5 py-1 font-medium ${
                    isPublic
                      ? 'bg-[var(--theme-primary-05)] text-white'
                      : 'text-[var(--text-03)] hover:text-[var(--text-05)]'
                  }`}
                >
                  Public
                </button>
                <button
                  type="button"
                  onClick={() => setIsPublic(false)}
                  className={`rounded-lg px-2.5 py-1 font-medium ${
                    !isPublic
                      ? 'bg-[var(--theme-primary-05)] text-white'
                      : 'text-[var(--text-03)] hover:text-[var(--text-05)]'
                  }`}
                >
                  Restricted
                </button>
              </div>
            </div>

            {!isPublic && (
              <div className="grid gap-3 border-t border-[var(--border-01)] pt-3 sm:grid-cols-2">
                <div>
                  <div className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold text-[var(--text-04)]">
                    <Users className="h-3 w-3" />
                    <span>Groups ({selectedGroupIds.length})</span>
                  </div>
                  <div className="max-h-28 space-y-1 overflow-y-auto rounded-lg border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-2">
                    {groups.length === 0 ? (
                      <p className="text-[11px] text-[var(--text-02)]">No groups defined.</p>
                    ) : (
                      groups.map((grp) => (
                        <label
                          key={grp.id}
                          className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text-04)]"
                        >
                          <input
                            type="checkbox"
                            checked={selectedGroupIds.includes(grp.id)}
                            onChange={() =>
                              setSelectedGroupIds((prev) => toggleId(prev, grp.id))
                            }
                            className="accent-[var(--theme-primary-05)]"
                          />
                          <span className="truncate">{grp.name}</span>
                        </label>
                      ))
                    )}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 text-[11px] font-semibold text-[var(--text-04)]">
                    Users ({selectedUserIds.length})
                  </div>
                  <div className="max-h-28 space-y-1 overflow-y-auto rounded-lg border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-2">
                    {users.length === 0 ? (
                      <p className="text-[11px] text-[var(--text-02)]">No users listed.</p>
                    ) : (
                      users.map((u) => (
                        <label
                          key={u.id}
                          className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text-04)]"
                        >
                          <input
                            type="checkbox"
                            checked={selectedUserIds.includes(u.id)}
                            onChange={() =>
                              setSelectedUserIds((prev) => toggleId(prev, u.id))
                            }
                            className="accent-[var(--theme-primary-05)]"
                          />
                          <span className="truncate">{u.full_name || u.email}</span>
                        </label>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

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
              <span>{editingSet ? 'Save Changes' : 'Create Document Set'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
