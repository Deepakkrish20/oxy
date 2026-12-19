import { useEffect, useState } from 'react';
import { CheckCircle2, Key, Loader2, Shield, User } from 'lucide-react';
import {
  useChangePasswordMutation,
  useMeQuery,
  useUpdateProfileMutation,
} from '@/hooks/useAuthQueries';
import { useAppStore } from '@/store/useAppStore';

export function AccountSettingsPage() {
  const { setCurrentUser } = useAppStore();
  const meQuery = useMeQuery();
  const updateProfileMutation = useUpdateProfileMutation();
  const changePasswordMutation = useChangePasswordMutation();

  const profile = meQuery.data?.data;
  const [fullName, setFullName] = useState('');
  const [profileNotice, setProfileNotice] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordNotice, setPasswordNotice] = useState({ tone: 'info', text: '' });

  useEffect(() => {
    if (profile?.full_name) {
      setFullName(profile.full_name);
    }
  }, [profile?.full_name]);

  const handleSaveProfile = async (event) => {
    event.preventDefault();
    setProfileNotice('');
    if (!fullName.trim()) return;
    try {
      const res = await updateProfileMutation.mutateAsync({ full_name: fullName.trim() });
      if (res?.data) setCurrentUser(res.data);
      setProfileNotice('Profile saved successfully.');
    } catch (error) {
      setProfileNotice(error?.message || 'Failed to update profile.');
    }
  };

  const handleChangePassword = async (event) => {
    event.preventDefault();
    setPasswordNotice({ tone: 'info', text: '' });
    if (newPassword.length < 8) {
      setPasswordNotice({ tone: 'error', text: 'New password must be at least 8 characters.' });
      return;
    }
    try {
      await changePasswordMutation.mutateAsync({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setPasswordNotice({ tone: 'success', text: 'Password updated successfully.' });
    } catch (error) {
      setPasswordNotice({ tone: 'error', text: error?.message || 'Password update failed.' });
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--theme-primary-05)]">
          <User className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-05)]">Account</h1>
          <p className="text-xs text-[var(--text-03)]">
            Manage your personal CUBE identity, organization membership, and credentials.
          </p>
        </div>
      </div>

      {/* Profile Overview & Display Name */}
      <section className="cube-surface p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-01)] pb-4">
          <div>
            <p className="text-sm font-semibold text-[var(--text-05)]">
              {profile?.email || 'Loading account...'}
            </p>
            <p className="mt-0.5 text-xs text-[var(--text-03)]">
              Workspace: {profile?.organization_name || 'Default'} &bull; Role:{' '}
              <span className="font-semibold uppercase text-[var(--theme-primary-05)]">
                {profile?.role || 'member'}
              </span>
            </p>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-01)] bg-[var(--background-tint-01)] px-3 py-1 text-xs font-medium text-[var(--text-04)]">
            <Shield className="h-3.5 w-3.5 text-[var(--theme-primary-05)]" />
            {profile?.is_dev_context ? 'Local Dev Session' : 'Verified Account'}
          </span>
        </div>

        <form onSubmit={handleSaveProfile} className="max-w-md space-y-4">
          <div>
            <label
              htmlFor="account-full-name"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-04)]"
            >
              Display Name
            </label>
            <input
              id="account-full-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="cube-input text-sm"
            />
          </div>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={updateProfileMutation.isPending || !fullName.trim()}
              className="cube-btn-primary"
            >
              {updateProfileMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Save Changes</span>
            </button>

            {profileNotice && (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-500">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {profileNotice}
              </span>
            )}
          </div>
        </form>
      </section>

      {/* Password Update Card */}
      <section className="cube-surface p-6">
        <div className="mb-4 flex items-center gap-2">
          <Key className="h-4 w-4 text-[var(--theme-primary-05)]" />
          <h2 className="text-base font-semibold text-[var(--text-05)]">Change Password</h2>
        </div>

        {profile?.is_dev_context ? (
          <p className="text-xs text-[var(--text-03)]">
            You are currently viewing CUBE in unauthenticated Local Dev Context. Register or sign in
            with a personal email account to manage a password.
          </p>
        ) : (
          <form onSubmit={handleChangePassword} className="max-w-md space-y-4">
            <div>
              <label
                htmlFor="current-pw"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-04)]"
              >
                Current Password
              </label>
              <input
                id="current-pw"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="cube-input text-sm"
                required
              />
            </div>

            <div>
              <label
                htmlFor="new-pw"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-04)]"
              >
                New Password
              </label>
              <input
                id="new-pw"
                type="password"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="cube-input text-sm"
                required
              />
            </div>

            <button
              type="submit"
              disabled={changePasswordMutation.isPending}
              className="cube-btn-primary"
            >
              {changePasswordMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Update Password</span>
            </button>

            {passwordNotice.text && (
              <p
                className={`text-xs ${
                  passwordNotice.tone === 'error' ? 'text-rose-500' : 'text-emerald-500'
                }`}
              >
                {passwordNotice.text}
              </p>
            )}
          </form>
        )}
      </section>
    </div>
  );
}
