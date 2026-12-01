import axios from 'axios';
import { Lock, ShieldCheck } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { authService } from '../../../services/auth.service';

interface PasswordChangeFormProps {
  onPasswordChanged: () => Promise<void>;
}

export function PasswordChangeForm({ onPasswordChanged }: PasswordChangeFormProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setStatus(null);
    setError(null);

    if (!currentPassword) {
      setError('Current password is required.');
      return;
    }
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setSaving(true);
    try {
      await authService.changePassword(currentPassword, newPassword);
      setStatus('Password updated. Signing out for security...');
      await onPasswordChanged();
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || 'Failed to change password.'
        : 'Failed to change password.';
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="lg:col-span-5 border border-[#111111] bg-[#EAE8E1]/55 p-6 md:p-8 space-y-5"
    >
      <div className="pb-4 border-b border-[#111111]/20 flex items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6E6D68]">
            CREDENTIALS
          </p>
          <h2 className="text-xl font-black uppercase tracking-[-0.025em] text-[#111111] mt-1">
            PASSWORD &amp; SECURITY
          </h2>
        </div>
        <Lock size={18} className="text-[#6E6D68] shrink-0" aria-hidden="true" />
      </div>

      {status && (
        <div
          role="status"
          className="border border-[#111111] bg-white px-4 py-3 font-mono text-xs text-[#111111]"
        >
          {status}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="border border-[#9E3E24] bg-[#9E3E24]/10 px-4 py-3 font-mono text-xs text-[#9E3E24]"
        >
          {error}
        </div>
      )}

      <div className="flex items-start gap-2.5 border border-[#D4D2CA] bg-[#F4F3EF] p-3.5 font-mono text-[11px] text-[#555555] leading-relaxed">
        <ShieldCheck size={15} className="text-[#111111] shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          Changing your password revokes your current session token. You will be signed out to log in again.
        </span>
      </div>

      <div>
        <label
          htmlFor="profile-current-password"
          className="block font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#111111] mb-1.5"
        >
          Current Password
        </label>
        <input
          id="profile-current-password"
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          className="w-full min-h-[44px] border border-[#111111] bg-white px-3.5 py-2.5 text-sm text-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]/20"
        />
      </div>

      <div>
        <label
          htmlFor="profile-new-password"
          className="block font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#111111] mb-1.5"
        >
          New Password (min 8 chars)
        </label>
        <input
          id="profile-new-password"
          type="password"
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          className="w-full min-h-[44px] border border-[#111111] bg-white px-3.5 py-2.5 text-sm text-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]/20"
        />
      </div>

      <div>
        <label
          htmlFor="profile-confirm-password"
          className="block font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#111111] mb-1.5"
        >
          Confirm New Password
        </label>
        <input
          id="profile-confirm-password"
          type="password"
          autoComplete="new-password"
          value={confirmNewPassword}
          onChange={(e) => setConfirmNewPassword(e.target.value)}
          className="w-full min-h-[44px] border border-[#111111] bg-white px-3.5 py-2.5 text-sm text-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]/20"
        />
      </div>

      <button
        type="submit"
        disabled={saving}
        className="w-full min-h-[46px] bg-[#0E0E0E] text-[#F4F3EF] border border-[#111111] px-6 py-3 font-mono text-xs font-bold uppercase tracking-[0.1em] hover:bg-[#9E3E24] hover:border-[#9E3E24] disabled:opacity-50 transition-colors cursor-pointer"
      >
        {saving ? 'UPDATING...' : 'UPDATE PASSWORD'}
      </button>
    </form>
  );
}
