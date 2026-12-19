import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  History,
  KeyRound,
  Loader2,
  Lock,
  Plus,
  Shield,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { formatRelativeTime } from '@/features/chat/components/sourceFormatters';
import {
  useAdminGroupsQuery,
  useAdminRolesQuery,
  useAdminUsersQuery,
  useCreateAdminRoleMutation,
  useUpdateAdminRoleMutation,
} from '@/hooks/useAuthQueries';
import { useAuditLogsQuery, useAuditStreamStatusQuery } from '@/hooks/useSecurityAuditQueries';

const PERMISSION_CATALOG = [
  'admin:all',
  'users:manage',
  'groups:manage',
  'keys:manage',
  'providers:manage',
  'connectors:manage',
  'documents:write',
  'documents:read',
  'agents:manage',
  'chat:use',
  'audit:read',
];

const QUICK_LINKS = [
  {
    label: 'Users & Requests',
    to: ROUTES.ADMIN_USERS,
    icon: Users,
    description: 'Invite members, update role assignments, and activate/deactivate accounts.',
  },
  {
    label: 'User Groups',
    to: ROUTES.ADMIN_GROUPS,
    icon: Users,
    description: 'Bundle members into groups for scoped Knowledge Base and rate-limit policies.',
  },
  {
    label: 'Service Accounts',
    to: ROUTES.ADMIN_SERVICE_ACCOUNTS,
    icon: KeyRound,
    description: 'Issue and revoke organization-level machine API keys (cube_sk_...).',
  },
  {
    label: 'Security & Hardening',
    to: ROUTES.ADMIN_SECURITY,
    icon: Shield,
    description: 'Configure password policy, domain allowlists, incognito rules, and SSRF protection.',
  },
  {
    label: 'Audit Logs',
    to: ROUTES.ADMIN_AUDIT_LOGS,
    icon: History,
    description: 'Inspect immutable authentication, RBAC, configuration, and export telemetry.',
  },
];

export function AdminPage() {
  const usersQuery = useAdminUsersQuery('');
  const rolesQuery = useAdminRolesQuery();
  const groupsQuery = useAdminGroupsQuery();
  const auditStatusQuery = useAuditStreamStatusQuery();
  const recentAuditQuery = useAuditLogsQuery({ limit: 5, days: 30 });

  const createRoleMutation = useCreateAdminRoleMutation();
  const updateRoleMutation = useUpdateAdminRoleMutation();

  const [editingRoleId, setEditingRoleId] = useState(null);
  const [draftPerms, setDraftPerms] = useState([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleDesc, setNewRoleDesc] = useState('');
  const [newRolePerms, setNewRolePerms] = useState(['documents:read', 'chat:use']);
  const [banner, setBanner] = useState(null);

  const users = useMemo(() => usersQuery.data?.data || [], [usersQuery.data]);
  const roles = useMemo(() => rolesQuery.data?.data || [], [rolesQuery.data]);
  const groups = useMemo(() => groupsQuery.data?.data || [], [groupsQuery.data]);
  const recentLogs = useMemo(() => recentAuditQuery.data?.data?.items || [], [recentAuditQuery.data]);
  const events24h = auditStatusQuery.data?.data?.total_events_24h || 0;

  const activeUsersCount = users.filter((u) => u.is_active).length;

  const startEditingRole = (role) => {
    setEditingRoleId(role.id);
    setDraftPerms(listOrEmpty(role.permissions));
  };

  function listOrEmpty(arr) {
    return Array.isArray(arr) ? [...arr] : [];
  }

  const toggleDraftPerm = (perm) => {
    setDraftPerms((prev) => (prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]));
  };

  const handleSaveRole = async (roleId) => {
    setBanner(null);
    try {
      await updateRoleMutation.mutateAsync({
        roleId,
        payload: { permissions: draftPerms },
      });
      setEditingRoleId(null);
      setBanner({ type: 'success', text: 'Role permissions updated cleanly.' });
      recentAuditQuery.refetch();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.detail || 'Could not update role permissions.',
      });
    }
  };

  const handleCreateRole = async (e) => {
    e.preventDefault();
    setBanner(null);
    try {
      await createRoleMutation.mutateAsync({
        name: newRoleName.trim(),
        description: newRoleDesc.trim() || null,
        permissions: newRolePerms,
      });
      setShowCreateModal(false);
      setNewRoleName('');
      setNewRoleDesc('');
      setNewRolePerms(['documents:read', 'chat:use']);
      setBanner({ type: 'success', text: 'Custom workspace role created.' });
      recentAuditQuery.refetch();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.detail || 'Failed to create role.',
      });
    }
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Hero Banner */}
      <section className="cube-surface bg-dot-grid relative overflow-hidden p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--theme-primary-05)] text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-[var(--text-05)] sm:text-2xl">
                Workspace RBAC &amp; Access Governance
              </h1>
              <p className="mt-1 text-xs text-[var(--text-03)] sm:text-sm">
                Manage organization roles, granular permission claims, groups, and real-time security audit telemetry.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-400">
                  <Check className="h-3 w-3" />
                  Tenant Isolation Enforced
                </span>
                <span className="rounded-full border border-[var(--border-01)] bg-[var(--background-neutral-01)] px-2.5 py-0.5 font-mono text-[11px] text-[var(--text-04)]">
                  RBAC · JWT · API Keys
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--theme-primary-05)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Create Custom Role</span>
          </button>
        </div>
      </section>

      {banner && (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
            banner.type === 'error'
              ? 'border-rose-500/30 bg-rose-500/10 text-rose-400'
              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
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
          <button type="button" onClick={() => setBanner(null)} aria-label="Dismiss banner">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Live KPI Cards */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="cube-surface p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-03)]">
            <span>Workspace Users</span>
            <Users className="h-4 w-4 text-[var(--theme-primary-05)]" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[var(--text-05)]">{users.length}</div>
          <div className="mt-1 text-[11px] text-[var(--text-03)]">
            {activeUsersCount} active accounts
          </div>
        </div>

        <div className="cube-surface p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-03)]">
            <span>RBAC Roles</span>
            <ShieldCheck className="h-4 w-4 text-[var(--theme-primary-05)]" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[var(--text-05)]">{roles.length}</div>
          <div className="mt-1 text-[11px] text-[var(--text-03)]">
            {roles.filter((r) => !r.is_system).length} custom roles
          </div>
        </div>

        <div className="cube-surface p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-03)]">
            <span>User Groups</span>
            <Lock className="h-4 w-4 text-[var(--theme-primary-05)]" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[var(--text-05)]">{groups.length}</div>
          <div className="mt-1 text-[11px] text-[var(--text-03)]">
            Scoped KB &amp; budget pools
          </div>
        </div>

        <div className="cube-surface p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-03)]">
            <span>Audit Events (24h)</span>
            <History className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[var(--text-05)]">{events24h}</div>
          <div className="mt-1 text-[11px] text-[var(--text-03)]">JSON telemetry active</div>
        </div>
      </section>

      {/* Role & Permission Matrix */}
      <section className="cube-surface p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-05)]">
              Role &amp; Permission Matrix
            </h2>
            <p className="text-[11px] text-[var(--text-03)]">
              Review system roles (`admin`, `editor`, `member`) or edit granular permission strings per role.
            </p>
          </div>
        </div>

        {rolesQuery.isLoading ? (
          <div className="flex h-28 items-center justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-[var(--text-03)]" />
          </div>
        ) : (
          <div className="space-y-3">
            {roles.map((role) => {
              const isEditing = editingRoleId === role.id;
              return (
                <div
                  key={role.id}
                  className="rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-01)] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="text-sm font-bold capitalize text-[var(--text-05)]">
                        {role.name}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          role.is_system
                            ? 'border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--text-03)]'
                            : 'border border-[var(--theme-primary-05)]/40 bg-[var(--theme-primary-05)]/10 text-[var(--theme-primary-05)]'
                        }`}
                      >
                        {role.is_system ? 'System' : 'Custom'}
                      </span>
                      <span className="text-[11px] text-[var(--text-03)]">
                        {role.user_count} member{role.user_count === 1 ? '' : 's'}
                      </span>
                    </div>

                    {isEditing ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingRoleId(null)}
                          className="rounded-lg border border-[var(--border-01)] px-2.5 py-1 text-xs text-[var(--text-03)]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveRole(role.id)}
                          disabled={updateRoleMutation.isPending}
                          className="rounded-lg bg-[var(--theme-primary-05)] px-3 py-1 text-xs font-semibold text-white"
                        >
                          Save Permissions
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startEditingRole(role)}
                        className="rounded-lg border border-[var(--border-01)] px-2.5 py-1 text-xs font-medium text-[var(--text-04)] hover:text-[var(--text-05)]"
                      >
                        Edit Permissions
                      </button>
                    )}
                  </div>

                  {role.description && (
                    <p className="text-xs text-[var(--text-03)]">{role.description}</p>
                  )}

                  <div className="flex flex-wrap gap-1.5">
                    {isEditing
                      ? PERMISSION_CATALOG.map((perm) => {
                          const active = draftPerms.includes(perm);
                          return (
                            <button
                              key={perm}
                              type="button"
                              onClick={() => toggleDraftPerm(perm)}
                              className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] transition ${
                                active
                                  ? 'border-[var(--theme-primary-05)] bg-[var(--theme-primary-05)]/15 text-[var(--text-05)]'
                                  : 'border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--text-03)]'
                              }`}
                            >
                              {active ? '✓ ' : '+ '}
                              {perm}
                            </button>
                          );
                        })
                      : (role.permissions || []).map((perm) => (
                          <span
                            key={perm}
                            className="rounded-md border border-[var(--border-01)] bg-[var(--background-neutral-00)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-04)]"
                          >
                            {perm}
                          </span>
                        ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Bottom Two Columns: Governance Navigation + Live Audit Feed */}
      <section className="grid gap-5 lg:grid-cols-12">
        <div className="cube-surface p-5 space-y-3 lg:col-span-6">
          <h2 className="text-sm font-semibold text-[var(--text-05)]">Governance Shortcuts</h2>
          <div className="space-y-2">
            {QUICK_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="group flex items-center justify-between gap-3 rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-01)] p-3 transition hover:border-[var(--theme-primary-05)]"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--background-neutral-00)] text-[var(--theme-primary-05)]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-[var(--text-05)]">{item.label}</div>
                      <div className="text-[11px] text-[var(--text-03)]">{item.description}</div>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[var(--text-03)] transition group-hover:translate-x-0.5" />
                </Link>
              );
            })}
          </div>
        </div>

        <div className="cube-surface p-5 space-y-3 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--text-05)]">Recent Security Events</h2>
            <Link
              to={ROUTES.ADMIN_AUDIT_LOGS}
              className="text-xs font-medium text-[var(--theme-primary-05)] hover:underline"
            >
              View All →
            </Link>
          </div>
          {recentAuditQuery.isLoading ? (
            <div className="flex h-36 items-center justify-center">
              <Loader2 className="h-4 w-4 animate-spin text-[var(--text-03)]" />
            </div>
          ) : recentLogs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-01)] py-10 text-center text-xs text-[var(--text-03)]">
              No security or RBAC events recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-01)]">
              {recentLogs.map((ev) => (
                <div key={ev.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <code className="truncate font-mono text-[11px] font-semibold text-[var(--text-05)]">
                        {ev.action}
                      </code>
                      <span className="rounded-full border border-[var(--border-01)] px-1.5 py-0.5 text-[10px] text-[var(--text-03)]">
                        {ev.category}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-[var(--text-03)]">
                      {ev.actor_email} · {ev.resource_type}
                    </div>
                  </div>
                  <span className="shrink-0 text-[10px] text-[var(--text-03)]">
                    {formatRelativeTime(ev.created_at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Create Role Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[var(--text-05)]">Create Custom RBAC Role</h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                aria-label="Close modal"
                className="text-[var(--text-03)] hover:text-[var(--text-05)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateRole} className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-semibold text-[var(--text-04)]">Role Name</span>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={newRoleName}
                  onChange={(e) => setNewRoleName(e.target.value)}
                  placeholder="e.g. compliance_auditor"
                  className="cube-input text-xs"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-[var(--text-04)]">Description</span>
                <input
                  type="text"
                  value={newRoleDesc}
                  onChange={(e) => setNewRoleDesc(e.target.value)}
                  placeholder="Read-only compliance & audit log reviewer"
                  className="cube-input text-xs"
                />
              </label>

              <div className="space-y-1.5">
                <span className="font-semibold text-[var(--text-04)]">Assign Permissions</span>
                <div className="flex flex-wrap gap-1.5">
                  {PERMISSION_CATALOG.filter((p) => p !== 'admin:all').map((perm) => {
                    const checked = newRolePerms.includes(perm);
                    return (
                      <button
                        key={perm}
                        type="button"
                        onClick={() =>
                          setNewRolePerms((prev) =>
                            prev.includes(perm) ? prev.filter((x) => x !== perm) : [...prev, perm]
                          )
                        }
                        className={`rounded-lg border px-2 py-1 font-mono text-[10px] ${
                          checked
                            ? 'border-[var(--theme-primary-05)] bg-[var(--theme-primary-05)]/15 text-[var(--text-05)]'
                            : 'border-[var(--border-01)] text-[var(--text-03)]'
                        }`}
                      >
                        {checked ? '✓ ' : '+ '}
                        {perm}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-xl border border-[var(--border-01)] px-3.5 py-2 text-xs text-[var(--text-04)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createRoleMutation.isPending}
                  className="rounded-xl bg-[var(--theme-primary-05)] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
                >
                  {createRoleMutation.isPending ? 'Creating...' : 'Create Role'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
