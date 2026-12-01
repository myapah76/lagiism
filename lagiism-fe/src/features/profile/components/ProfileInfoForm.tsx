import axios from 'axios';
import { User as UserIcon } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { userService } from '../../../services/user.service';
import { AuthUser } from '../../../types/api';

const PHONE_REGEX = /^[0-9+\-\s().]{8,20}$/;

interface ProfileInfoFormProps {
  user: AuthUser;
  onUserUpdated: (updated: AuthUser) => void;
}

export function ProfileInfoForm({ user, onUserUpdated }: ProfileInfoFormProps) {
  const [fullName, setFullName] = useState(user.fullName || '');
  const [phone, setPhone] = useState(user.phone || '');
  const [defaultAddress, setDefaultAddress] = useState(user.defaultAddress || '');
  const [defaultCity, setDefaultCity] = useState(user.defaultCity || '');
  const [saving, setSaving] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setFullName(user.fullName || '');
    setPhone(user.phone || '');
    setDefaultAddress(user.defaultAddress || '');
    setDefaultCity(user.defaultCity || '');
  }, [user.fullName, user.phone, user.defaultAddress, user.defaultCity]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setStatus(null);
    setError(null);
    setPhoneError(null);

    const trimmedName = fullName.trim();
    const trimmedPhone = phone.trim();

    if (trimmedName.length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (trimmedPhone && !PHONE_REGEX.test(trimmedPhone)) {
      setPhoneError('Enter a valid phone number (8–20 digits, e.g. 0901 234 567).');
      return;
    }

    setSaving(true);
    try {
      const updated = await userService.updateProfile({
        fullName: trimmedName,
        phone: trimmedPhone,
        defaultAddress: defaultAddress.trim(),
        defaultCity: defaultCity.trim(),
      });
      onUserUpdated(updated);
      setStatus('Profile information saved.');
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || 'Failed to update profile.'
        : 'Failed to update profile.';
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="lg:col-span-7 border border-[#111111] bg-white p-6 md:p-8 space-y-5"
    >
      <div className="pb-4 border-b border-[#D4D2CA] flex items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6E6D68]">
            ACCOUNT &amp; DELIVERY
          </p>
          <h2 className="text-xl font-black uppercase tracking-[-0.025em] text-[#111111] mt-1">
            PROFILE INFORMATION
          </h2>
        </div>
        <UserIcon size={18} className="text-[#6E6D68] shrink-0" aria-hidden="true" />
      </div>

      {status && (
        <div
          role="status"
          className="border border-[#111111] bg-[#EAE8E1] px-4 py-3 font-mono text-xs text-[#111111]"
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

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="profile-full-name"
            className="block font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#111111] mb-1.5"
          >
            Full Name
          </label>
          <input
            id="profile-full-name"
            type="text"
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full min-h-[44px] border border-[#111111] bg-[#F4F3EF]/40 px-3.5 py-2.5 text-sm text-[#111111] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111111]/20"
          />
        </div>

        <div>
          <label
            htmlFor="profile-phone"
            className="block font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#111111] mb-1.5"
          >
            Default Phone
          </label>
          <input
            id="profile-phone"
            type="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              if (phoneError) setPhoneError(null);
            }}
            placeholder="0901 234 567"
            aria-invalid={Boolean(phoneError)}
            className={`w-full min-h-[44px] border px-3.5 py-2.5 text-sm text-[#111111] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111111]/20 ${
              phoneError
                ? 'border-[#9E3E24] bg-[#9E3E24]/5'
                : 'border-[#111111] bg-[#F4F3EF]/40'
            }`}
          />
          {phoneError && (
            <p role="alert" className="mt-1.5 font-mono text-[11px] text-[#9E3E24]">
              {phoneError}
            </p>
          )}
        </div>
      </div>

      <div>
        <label
          htmlFor="profile-address"
          className="block font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#111111] mb-1.5"
        >
          Default Shipping Address
        </label>
        <input
          id="profile-address"
          type="text"
          autoComplete="street-address"
          value={defaultAddress}
          onChange={(e) => setDefaultAddress(e.target.value)}
          placeholder="Street number, ward, district..."
          className="w-full min-h-[44px] border border-[#111111] bg-[#F4F3EF]/40 px-3.5 py-2.5 text-sm text-[#111111] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111111]/20"
        />
      </div>

      <div>
        <label
          htmlFor="profile-city"
          className="block font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#111111] mb-1.5"
        >
          City / Province
        </label>
        <input
          id="profile-city"
          type="text"
          autoComplete="address-level1"
          value={defaultCity}
          onChange={(e) => setDefaultCity(e.target.value)}
          placeholder="TP.HCM / La Gi, Bình Thuận"
          className="w-full min-h-[44px] border border-[#111111] bg-[#F4F3EF]/40 px-3.5 py-2.5 text-sm text-[#111111] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111111]/20"
        />
      </div>

      <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
        <button
          type="submit"
          disabled={saving}
          className="min-h-[46px] bg-[#0E0E0E] text-[#F4F3EF] border border-[#111111] px-7 py-3 font-mono text-xs font-bold uppercase tracking-[0.1em] hover:bg-[#9E3E24] hover:border-[#9E3E24] disabled:opacity-50 transition-colors cursor-pointer"
        >
          {saving ? 'SAVING...' : 'SAVE PROFILE'}
        </button>
        <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#6E6D68]">
          USED TO PREFILL CHECKOUT
        </span>
      </div>
    </form>
  );
}
