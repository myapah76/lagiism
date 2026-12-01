import axios from 'axios';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { adminService } from '../../../../services/admin.service';
import { OrderDto, OrderPlatformDto } from '../../../../types/api';
import { getPlatformColorTheme } from '../../../../utils/platformColors';
import { formatVND } from '../../../../utils/storeLogic';

interface AdminPlatformsPanelProps {
  platforms: OrderPlatformDto[];
  orders: OrderDto[];
  onRefresh: () => Promise<void>;
}

export function AdminPlatformsPanel({
  platforms,
  orders,
  onRefresh,
}: AdminPlatformsPanelProps) {
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [editCode, setEditCode] = useState('');
  const [editActive, setEditActive] = useState(true);

  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const extractErr = (err: unknown, fallback: string) =>
    axios.isAxiosError(err) ? err.response?.data?.message || fallback : fallback;

  const statsByCode = useMemo(() => {
    const map = new Map<string, { count: number; revenue: number }>();
    orders.forEach((o) => {
      const key = (o.orderSource || 'WEBSITE').toUpperCase();
      const prev = map.get(key) || { count: 0, revenue: 0 };
      const isDelivered = o.status.toUpperCase() === 'DELIVERED';
      map.set(key, {
        count: prev.count + 1,
        revenue: prev.revenue + (isDelivered ? o.totalVnd : 0),
      });
    });
    return map;
  }, [orders]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setError(null);
    const trimmed = newName.trim();
    if (!trimmed) return;
    const code = trimmed.toUpperCase().replace(/[^A-Z0-9_\s-]/g, '').replace(/[\s-]+/g, '_');
    if (!code) {
      setError('Enter a valid platform name.');
      return;
    }

    setSaving(true);
    try {
      const created = await adminService.createPlatform({
        code,
        name: trimmed,
        active: true,
      });
      setNewName('');
      setNotice(`Platform "${created.code}" created.`);
      await onRefresh();
    } catch (err) {
      setError(extractErr(err, 'Failed to create platform.'));
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (p: OrderPlatformDto) => {
    setEditingId(p.id);
    setEditCode(p.code);
    setEditName(p.name);
    setEditActive(p.active);
    setError(null);
    setNotice(null);
  };

  const handleSaveEdit = async (p: OrderPlatformDto) => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await adminService.updatePlatform(p.id, {
        code: p.isDefault ? p.code : editCode.trim().toUpperCase(),
        name: editName.trim() || p.name,
        active: p.isDefault ? true : editActive,
        sortOrder: p.sortOrder,
      });
      setEditingId(null);
      setNotice(`Platform "${updated.code}" updated.`);
      await onRefresh();
    } catch (err) {
      setError(extractErr(err, 'Failed to update platform.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p: OrderPlatformDto) => {
    if (p.isDefault) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await adminService.deletePlatform(p.id);
      setNotice(`Platform "${p.code}" deleted.`);
      await onRefresh();
    } catch (err) {
      setError(extractErr(err, 'Failed to delete platform.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-black pb-3">
        <h2 className="text-2xl font-black uppercase tracking-[-0.03em]">
          ORDER PLATFORMS ({platforms.length})
        </h2>
        <p className="font-mono text-[11px] uppercase text-[#555555] mt-1">
          DEFAULT PLATFORMS: WEBSITE &amp; INSTAGRAM · ADD, EDIT, OR REMOVE CUSTOM CHANNELS
        </p>
      </div>

      {notice && (
        <div role="status" className="border border-black bg-[#F4F4F4] px-4 py-2.5 font-mono text-xs">
          {notice}
        </div>
      )}
      {error && (
        <div role="alert" className="border border-red-700 bg-red-50 px-4 py-2.5 font-mono text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Create Platform Form */}
      <form onSubmit={handleCreate} className="flex flex-wrap items-center gap-2.5 max-w-xl">
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="NEW PLATFORM (E.G. TIKTOK, SHOPEE, FACEBOOK)..."
          aria-label="New platform name"
          className="flex-1 min-w-[260px] border border-black bg-[#F4F4F4] px-3 py-2 font-mono text-xs uppercase text-black placeholder:text-[#767676]"
        />
        <button
          type="submit"
          disabled={saving || !newName.trim()}
          className="inline-flex items-center gap-1.5 bg-black text-white px-5 py-2 font-mono text-xs font-bold uppercase hover:bg-[#222222] disabled:opacity-40 cursor-pointer"
        >
          <Plus size={13} aria-hidden="true" /> ADD PLATFORM
        </button>
      </form>

      {/* Platforms CRUD Table */}
      <div className="overflow-x-auto max-w-4xl">
        <table className="w-full border-collapse border border-black text-left text-xs">
          <thead className="bg-[#F4F4F4] font-mono uppercase">
            <tr>
              <th className="border border-black p-2.5">Code</th>
              <th className="border border-black p-2.5">Display Name</th>
              <th className="border border-black p-2.5">Status</th>
              <th className="border border-black p-2.5">Orders</th>
              <th className="border border-black p-2.5">Revenue</th>
              <th className="border border-black p-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {platforms.map((p) => {
              const isEditing = editingId === p.id;
              const stats = statsByCode.get(p.code.toUpperCase()) || { count: 0, revenue: 0 };

              return (
                <tr key={p.id} className="hover:bg-[#FAFAFA]">
                  <td className="border border-black p-2.5 font-mono font-bold uppercase">
                    {isEditing && !p.isDefault ? (
                      <input
                        value={editCode}
                        onChange={(e) => setEditCode(e.target.value)}
                        className="border border-black bg-white px-2 py-1 font-mono text-xs uppercase w-32"
                      />
                    ) : (
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="w-3 h-3 inline-block shrink-0 border border-black/20"
                          style={{ background: getPlatformColorTheme(p.code).barBackground }}
                        />
                        <span>{p.code}</span>
                        {p.isDefault && (
                          <span className="text-[9px] text-[#555555] font-normal">
                            DEFAULT
                          </span>
                        )}
                      </span>
                    )}
                  </td>
                  <td className="border border-black p-2.5">
                    {isEditing ? (
                      <input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="border border-black bg-white px-2 py-1 text-xs w-40"
                      />
                    ) : (
                      <span className="font-semibold">{p.name}</span>
                    )}
                  </td>
                  <td className="border border-black p-2.5 font-mono text-[10px] uppercase">
                    {isEditing && !p.isDefault ? (
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editActive}
                          onChange={(e) => setEditActive(e.target.checked)}
                        />
                        ACTIVE
                      </label>
                    ) : (
                      <span
                        className={`px-2 py-0.5 border font-bold ${
                          p.active
                            ? 'border-black bg-[#EAE8E1] text-black'
                            : 'border-[#D4D2CA] bg-white text-[#767676]'
                        }`}
                      >
                        {p.active ? 'ACTIVE' : 'HIDDEN'}
                      </span>
                    )}
                  </td>
                  <td className="border border-black p-2.5 font-mono font-bold">{stats.count}</td>
                  <td className="border border-black p-2.5 font-mono font-bold whitespace-nowrap">
                    {formatVND(stats.revenue)}
                  </td>
                  <td className="border border-black p-2.5 text-right whitespace-nowrap">
                    {isEditing ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleSaveEdit(p)}
                          className="inline-flex items-center gap-1 bg-black text-white px-2.5 py-1 font-mono text-[10px] font-bold uppercase cursor-pointer"
                        >
                          <Check size={11} aria-hidden="true" /> SAVE
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="inline-flex items-center gap-1 border border-black px-2 py-1 font-mono text-[10px] uppercase cursor-pointer"
                        >
                          <X size={11} aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => startEdit(p)}
                          className="inline-flex items-center gap-1 border border-black px-2.5 py-1 font-mono text-[10px] font-bold uppercase hover:bg-black hover:text-white transition-colors cursor-pointer"
                        >
                          <Pencil size={10} aria-hidden="true" /> EDIT
                        </button>
                        {!p.isDefault && (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleDelete(p)}
                            className="inline-flex items-center gap-1 border border-red-700 text-red-700 px-2.5 py-1 font-mono text-[10px] font-bold uppercase hover:bg-red-700 hover:text-white transition-colors cursor-pointer disabled:opacity-40"
                          >
                            <Trash2 size={10} aria-hidden="true" /> DELETE
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
