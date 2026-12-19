import { useState } from 'react';
import { Check, Loader2, Search, UserPlus, Users, X } from 'lucide-react';
import {
  useAdminRolesQuery,
  useAdminUsersQuery,
  useInviteAdminUserMutation,
  useUpdateAdminUserMutation,
} from '@/hooks/useAuthQueries';

export function UsersManagementPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [showInvite, setShowInvite] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('member');
  const [notice, setNotice] = useState('');
  const [tempPassword, setTempPassword] = useState('');

  const usersQuery = useAdminUsersQuery(searchTerm);
  const rolesQuery = useAdminRolesQuery();
  const inviteMutation = useInviteAdminUserMutation();
  const updateUserMutation = useUpdateAdminUserMutation();

  const users = usersQuery.data?.data || [];
  const roles = rolesQuery.data?.data || [];
  const activeCount = users.filter((u) => u.is_active).length;

  const handleInvite = async (event) => {
    event.preventDefault();
    setNotice('');
    setTempPassword('');
    try {
      const res = await inviteMutation.mutateAsync({
        full_name: inviteName.trim(),
        email: inviteEmail.trim(),
        role_name: inviteRole,
      });
      setTempPassword(res?.data?.temporary_password || '');
      setNotice(`Added ${res?.data?.user?.email} to workspace.`);
      setInviteName('');
      setInviteEmail('');
      setShowInvite(false);
    } catch (error) {
      setNotice(error?.message || 'Failed to invite user.');
    }
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header matching Onyx Users & Requests frame */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--text-05)]">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--text-05)]">
              Users &amp; Requests
            </h1>
            <p className="text-xs text-[var(--text-03)]">
              Manage workspace members, assign RBAC roles, and control account status.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowInvite((prev) => !prev)}
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--text-05)] px-4 py-2 text-xs font-semibold text-[var(--background-neutral-00)] transition hover:opacity-90"
        >
          <UserPlus className="h-3.5 w-3.5" />
          <span>Invite Users</span>
        </button>
      </div>

      {/* Pitch-Black Summary Strip */}
      <section className="cube-surface grid grid-cols-2 gap-4 p-5 sm:grid-cols-3">
        <div>
          <p className="text-lg font-bold text-[var(--text-05)]">{activeCount}</p>
          <p className="text-xs text-[var(--text-03)]">active users</p>
        </div>
        <div>
          <p className="text-lg font-bold text-[var(--text-05)]">{roles.length || 3}</p>
          <p className="text-xs text-[var(--text-03)]">configured roles</p>
        </div>
        <div className="hidden sm:block">
          <p className="text-lg font-bold text-[var(--text-05)]">
            {users.filter((u) => u.role === 'admin').length}
          </p>
          <p className="text-xs text-[var(--text-03)]">workspace admins</p>
        </div>
      </section>

      {showInvite && (
        <section className="cube-surface p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--text-05)]">
              Provision Workspace Member
            </h2>
            <button
              type="button"
              onClick={() => setShowInvite(false)}
              aria-label="Close invite form"
              className="rounded p-1 text-[var(--text-02)] hover:text-[var(--text-05)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleInvite} className="grid gap-3 sm:grid-cols-12">
            <input
              type="text"
              required
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              placeholder="Full name"
              className="cube-input text-xs sm:col-span-4"
            />
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="email@yourcompany.com"
              className="cube-input text-xs sm:col-span-4"
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value)}
              aria-label="Initial user role"
              className="cube-input text-xs sm:col-span-2"
            >
              <option value="member">Member</option>
              <option value="editor">Editor</option>
              <option value="admin">Admin</option>
            </select>
            <button
              type="submit"
              disabled={inviteMutation.isPending}
              className="cube-btn-primary sm:col-span-2"
            >
              {inviteMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Add User</span>
            </button>
          </form>
        </section>
      )}

      {(notice || tempPassword) && (
        <div className="cube-surface flex items-start justify-between gap-3 border-emerald-500/35 p-4 text-xs">
          <div className="space-y-1">
            <p className="flex items-center gap-1.5 font-semibold text-emerald-500">
              <Check className="h-4 w-4" />
              <span>{notice}</span>
            </p>
            {tempPassword && (
              <p className="text-[var(--text-03)]">
                Temporary password (share securely once):{' '}
                <code className="rounded bg-[var(--background-tint-02)] px-1.5 py-0.5 font-mono text-[var(--text-05)]">
                  {tempPassword}
                </code>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setNotice('');
              setTempPassword('');
            }}
            className="text-[var(--text-02)] hover:text-[var(--text-05)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Search Bar */}
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-02)]" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search users..."
          aria-label="Search users"
          className="cube-input pl-10 text-xs"
        />
      </div>

      {/* Users Table */}
      <section className="cube-surface overflow-hidden">
        {usersQuery.isLoading ? (
          <div className="p-8 text-center text-xs text-[var(--text-03)]">
            <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-[var(--theme-primary-05)]" />
            Loading users...
          </div>
        ) : usersQuery.isError ? (
          <div className="p-8 text-center text-xs text-rose-500">
            {usersQuery.error?.message || 'Unable to load users (Admin role required).'}
          </div>
        ) : users.length === 0 ? (
          <div className="p-8 text-center text-xs text-[var(--text-02)]">No matching users.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-01)] text-[11px] font-medium text-[var(--text-02)]">
                <tr>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">Groups</th>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-01)]">
                {users.map((user) => {
                  const initials = (user.full_name || user.email)
                    .split(/\s+/)
                    .map((p) => p[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase();
                  return (
                    <tr key={user.id} className="hover:bg-[var(--background-tint-01)]/40">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--text-05)] text-[11px] font-bold text-[var(--background-neutral-00)]">
                            {initials}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[var(--text-05)]">
                              {user.full_name}
                            </p>
                            <p className="truncate text-[11px] text-[var(--text-02)]">
                              {user.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        {user.groups?.length ? (
                          <div className="flex flex-wrap gap-1">
                            {user.groups.map((grp) => (
                              <span
                                key={grp}
                                className="rounded-md bg-[var(--background-tint-02)] px-2 py-0.5 text-[11px] text-[var(--text-04)]"
                              >
                                {grp}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-[var(--text-02)]">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <select
                          value={user.role}
                          disabled={updateUserMutation.isPending}
                          onChange={(e) =>
                            updateUserMutation.mutate({
                              userId: user.id,
                              payload: { role_name: e.target.value },
                            })
                          }
                          aria-label={`Role for ${user.email}`}
                          className="rounded-lg border border-[var(--border-01)] bg-[var(--background-tint-01)] px-2.5 py-1 text-xs font-medium capitalize text-[var(--text-05)] focus:border-[var(--theme-primary-05)] focus:outline-none"
                        >
                          <option value="admin">Admin</option>
                          <option value="editor">Editor</option>
                          <option value="member">Member</option>
                        </select>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                            user.is_active
                              ? 'bg-emerald-500/15 text-emerald-500'
                              : 'bg-rose-500/15 text-rose-500'
                          }`}
                        >
                          {user.is_active ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            updateUserMutation.mutate({
                              userId: user.id,
                              payload: { is_active: !user.is_active },
                            })
                          }
                          className="cube-btn-secondary px-2.5 py-1 text-[11px]"
                        >
                          {user.is_active ? 'Disable' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
