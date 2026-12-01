import axios from 'axios';
import { FormEvent, useEffect, useState } from 'react';
import { adminService } from '../../../../services/admin.service';
import { CloudinaryConfigDto } from '../../../../types/api';

interface AdminCloudinaryPanelProps {
  cloudinary: CloudinaryConfigDto | null;
  onUpdated: (config: CloudinaryConfigDto) => void;
}

export function AdminCloudinaryPanel({
  cloudinary,
  onUpdated,
}: AdminCloudinaryPanelProps) {
  const [cloudName, setCloudName] = useState(cloudinary?.cloudName || '');
  const [apiKey, setApiKey] = useState(cloudinary?.apiKey || '');
  const [apiSecret, setApiSecret] = useState('');
  const [folderPrefix, setFolderPrefix] = useState(cloudinary?.folderPrefix || 'lagiism');
  const [enabled, setEnabled] = useState(cloudinary?.enabled ?? true);

  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!cloudinary) return;
    setCloudName(cloudinary.cloudName || '');
    setApiKey(cloudinary.apiKey || '');
    setFolderPrefix(cloudinary.folderPrefix || 'lagiism');
    setEnabled(cloudinary.enabled);
  }, [cloudinary]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setError(null);
    setSaving(true);
    try {
      const updated = await adminService.updateCloudinaryConfig({
        cloudName: cloudName.trim(),
        apiKey: apiKey.trim(),
        apiSecret: apiSecret.trim() || undefined,
        folderPrefix: folderPrefix.trim() || 'lagiism',
        enabled,
      });
      onUpdated(updated);
      setApiSecret('');
      setNotice('Cloudinary configuration saved (API secret encrypted with AES-256-GCM).');
    } catch (err) {
      setError(
        axios.isAxiosError(err)
          ? err.response?.data?.message || 'Failed to save Cloudinary settings.'
          : 'Failed to save Cloudinary settings.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-black pb-3">
        <h2 className="text-2xl font-black uppercase tracking-[-0.03em]">
          DYNAMIC CLOUDINARY SETUP (AES-256-GCM)
        </h2>
        {cloudinary?.source && (
          <span className="border border-black px-2.5 py-1 font-mono text-[10px] font-bold uppercase">
            SOURCE: {cloudinary.source}
          </span>
        )}
      </div>

      {notice && (
        <div role="status" className="mt-4 border border-black bg-[#F4F4F4] px-4 py-2.5 font-mono text-xs">
          {notice}
        </div>
      )}
      {error && (
        <div role="alert" className="mt-4 border border-red-700 bg-red-50 px-4 py-2.5 font-mono text-xs text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSave} className="mt-6 border border-black p-6 space-y-4 max-w-2xl">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-mono text-[11px] uppercase mb-1">Cloud Name</label>
            <input
              type="text"
              required
              value={cloudName}
              onChange={(e) => setCloudName(e.target.value)}
              placeholder="your-cloud-name"
              className="w-full border border-black px-3 py-2 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block font-mono text-[11px] uppercase mb-1">Folder Prefix</label>
            <input
              type="text"
              required
              value={folderPrefix}
              onChange={(e) => setFolderPrefix(e.target.value)}
              placeholder="lagiism"
              className="w-full border border-black px-3 py-2 text-sm font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-mono text-[11px] uppercase mb-1">API Key</label>
            <input
              type="text"
              required
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="123456789012345"
              className="w-full border border-black px-3 py-2 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block font-mono text-[11px] uppercase mb-1">
              API Secret {cloudinary?.hasApiSecret ? '(leave blank to keep current)' : '(required)'}
            </label>
            <input
              type="password"
              required={!cloudinary?.hasApiSecret}
              value={apiSecret}
              onChange={(e) => setApiSecret(e.target.value)}
              placeholder={cloudinary?.hasApiSecret ? '••••••••••••' : 'Enter Cloudinary API secret'}
              className="w-full border border-black px-3 py-2 text-sm font-mono"
            />
          </div>
        </div>

        <div className="pt-2 font-mono text-xs uppercase">
          <label className="flex items-center gap-2 cursor-pointer font-bold">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
            />
            ENABLED FOR PRODUCT &amp; CMS MEDIA UPLOADS
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="bg-black text-white px-6 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#222222] disabled:opacity-50 cursor-pointer"
        >
          {saving ? 'SAVING...' : 'SAVE CLOUDINARY CONFIGURATION'}
        </button>
      </form>
    </div>
  );
}
