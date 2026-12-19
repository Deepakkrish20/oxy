import { useState } from 'react';
import { Loader2, Plus, Trash2, Users } from 'lucide-react';
import {
  useAdminGroupsQuery,
  useAdminUsersQuery,
  useCreateAdminGroupMutation,
  useDeleteAdminGroupMutation,
  useUpdateAdminGroupMembersMutation,
} from '@/hooks/useAuthQueries';

export function GroupsManagementPage() {
  const groupsQuery = useAdminGroupsQuery();
  const usersQuery = useAdminUsersQuery();
  const createGroupMutation = useCreateAdminGroupMutation();
  const updateMembersMutation = useUpdateAdminGroupMembersMutation();
  const deleteGroupMutation = useDeleteAdminGroupMutation();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [editingGroupId, setEditingGroupId] = useState(null);
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [errorMsg, setErrorMsg] = useState('');

  const groups = groupsQuery.data?.data || [];
  const users = usersQuery.data?.data || [];

  const handleCreate = async (event) => {
    event.preventDefault();
    setErrorMsg('');
    try {
      await createGroupMutation.mutateAsync({
        name: name.trim(),
        description: description.trim() || null,
      });
      setName('');
      setDescription('');
    } catch (error) {
      setErrorMsg(error?.message || 'Unable to create group.');
    }
  };

  const toggleUserSelection = (userId) => {
    setSelectedUserIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const saveMembers = async (groupId) => {
    setErrorMsg('');
    try {
      await updateMembersMutation.mutateAsync({ groupId, userIds: selectedUserIds });
      setEditingGroupId(null);
    } catch (error) {
      setErrorMsg(error?.message || 'Unable to update members.');
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--theme-primary-05)]">
          <Users className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-05)]">
            Manage User Groups
          </h1>
          <p className="text-xs text-[var(--text-03)]">
            Organize team members into RBAC groups for shared document sets and agent permissions.
          </p>
        </div>
      </div>

      {/* Create Group Form */}
      <section className="cube-surface p-5">
        <h2 className="mb-3 text-sm font-semibold text-[var(--text-05)]">Create User Group</h2>
        <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-12">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Group name (e.g. Engineering)"
            className="cube-input text-xs sm:col-span-4"
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description (optional)"
            className="cube-input text-xs sm:col-span-5"
          />
          <button
            type="submit"
            disabled={createGroupMutation.isPending || !name.trim()}
            className="cube-btn-primary sm:col-span-3"
          >
            {createGroupMutation.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            <span>Create Group</span>
          </button>
        </form>
        {errorMsg && <p className="mt-2.5 text-xs text-rose-500">{errorMsg}</p>}
      </section>

      {/* Group List */}
      <section className="space-y-3">
        {groupsQuery.isLoading ? (
          <div className="cube-surface p-8 text-center text-xs text-[var(--text-03)]">
            Loading groups...
          </div>
        ) : groups.length === 0 ? (
          <div className="cube-surface p-8 text-center text-xs text-[var(--text-02)]">
            No user groups created yet.
          </div>
        ) : (
          groups.map((group) => {
            const isEditing = editingGroupId === group.id;
            return (
              <div key={group.id} className="cube-surface p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-[var(--text-05)]">{group.name}</h3>
                    <p className="mt-0.5 text-xs text-[var(--text-03)]">
                      {group.description || 'No description'} &bull; {group.member_emails.length}{' '}
                      member(s)
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (isEditing) {
                          setEditingGroupId(null);
                        } else {
                          setEditingGroupId(group.id);
                          setSelectedUserIds(group.member_user_ids || []);
                        }
                      }}
                      className="cube-btn-secondary px-3 py-1.5 text-xs"
                    >
                      {isEditing ? 'Cancel' : 'Edit Members'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteGroupMutation.mutate(group.id)}
                      aria-label={`Delete group ${group.name}`}
                      className="rounded-lg p-2 text-rose-500 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {group.member_emails.length > 0 && !isEditing && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {group.member_emails.map((email) => (
                      <span
                        key={email}
                        className="rounded-md border border-[var(--border-01)] bg-[var(--background-tint-01)] px-2 py-0.5 text-[11px] text-[var(--text-04)]"
                      >
                        {email}
                      </span>
                    ))}
                  </div>
                )}

                {isEditing && (
                  <div className="mt-4 space-y-3 border-t border-[var(--border-01)] pt-4">
                    <p className="text-xs font-semibold text-[var(--text-04)]">Select Members</p>
                    <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
                      {users.map((u) => {
                        const checked = selectedUserIds.includes(u.id);
                        return (
                          <label
                            key={u.id}
                            className="flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-01)] bg-[var(--background-tint-01)] px-3 py-2 text-xs text-[var(--text-04)]"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleUserSelection(u.id)}
                              className="accent-[var(--theme-primary-05)]"
                            />
                            <span className="truncate">{u.email}</span>
                          </label>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      disabled={updateMembersMutation.isPending}
                      onClick={() => saveMembers(group.id)}
                      className="cube-btn-primary text-xs"
                    >
                      Save Members
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}
