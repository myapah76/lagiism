import axios from 'axios';
import { Check, Plus, X } from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { adminService } from '../../../../services/admin.service';
import { OrderDto, OrderPlatformDto } from '../../../../types/api';
import { getPlatformColorTheme } from '../../../../utils/platformColors';
import { AdminBulkActionBar, BulkActionItem } from '../common/AdminBulkActionBar';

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
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkBusyLabel, setBulkBusyLabel] = useState<string | undefined>(undefined);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const extractErr = (err: unknown, fallback: string) =>
    axios.isAxiosError(err) ? err.response?.data?.message || fallback : fallback;

  const orderCountByCode = useMemo(() => {
    const map = new Map<string, number>();
    orders.forEach((o) => {
      const key = (o.orderSource || 'WEBSITE').toUpperCase();
      map.set(key, (map.get(key) || 0) + 1);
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

  const selectedPlatforms = useMemo(
    () => platforms.filter((p) => selectedIds.includes(p.id)),
    [platforms, selectedIds]
  );

  const allSelected =
    platforms.length > 0 && platforms.every((p) => selectedIds.includes(p.id));

  const runBulkPlatforms = async (
    items: OrderPlatformDto[],
    label: string,
    worker: (p: OrderPlatformDto) => Promise<unknown>
  ) => {
    if (items.length === 0) return;
    setBulkBusy(true);
    setBulkBusyLabel(`${label} (${items.length})...`);
    setError(null);
    setNotice(null);
    let succeeded = 0;
    const failures: string[] = [];
    for (const p of items) {
      try {
        await worker(p);
        succeeded += 1;
      } catch (err) {
        failures.push(extractErr(err, p.code));
      }
    }
    setBulkBusy(false);
    setBulkBusyLabel(undefined);
    setSelectedIds([]);
    await onRefresh();
    if (failures.length === 0) {
      setNotice(`${label}: completed ${succeeded}/${items.length} platforms.`);
    } else {
      setError(
        `${label}: ${succeeded}/${items.length} succeeded, ${failures.length} failed (${failures[0]}).`
      );
    }
  };

  const platformBulkActions = useMemo<BulkActionItem[]>(() => {
    if (selectedPlatforms.length === 0) return [];
    const actions: BulkActionItem[] = [];
    const count = selectedPlatforms.length;
    const codePreview = selectedPlatforms.map((p) => p.code).join(', ');
    const noneDefault = selectedPlatforms.every((p) => !p.isDefault);

    if (noneDefault && selectedPlatforms.every((p) => !p.active)) {
      actions.push({
        id: 'activate-platforms',
        label: `ACTIVATE (${count})`,
        tone: 'success',
        onExecute: () =>
          runBulkPlatforms(selectedPlatforms, 'Activate platforms', (p) =>
            adminService.updatePlatform(p.id, {
              code: p.code,
              name: p.name,
              active: true,
              sortOrder: p.sortOrder,
            })
          ),
      });
    }

    if (noneDefault && selectedPlatforms.every((p) => p.active)) {
      actions.push({
        id: 'hide-platforms',
        label: `HIDE (${count})`,
        tone: 'warning',
        confirmTitle: `HIDE ${count} PLATFORMS?`,
        confirmMessage: `These custom channels will be hidden: ${codePreview}.`,
        onExecute: () =>
          runBulkPlatforms(selectedPlatforms, 'Hide platforms', (p) =>
            adminService.updatePlatform(p.id, {
              code: p.code,
              name: p.name,
              active: false,
              sortOrder: p.sortOrder,
            })
          ),
      });
    }

    if (noneDefault) {
      actions.push({
        id: 'delete-platforms',
        label: `DELETE (${count})`,
        tone: 'danger',
        confirmTitle: `DELETE ${count} CUSTOM PLATFORMS?`,
        confirmMessage: `This permanently deletes platforms: ${codePreview}.`,
        onExecute: () =>
          runBulkPlatforms(selectedPlatforms, 'Delete platforms', (p) =>
            adminService.deletePlatform(p.id)
          ),
      });
    }

    return actions;
  }, [selectedPlatforms]);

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
      <div className="max-w-4xl">
        <AdminBulkActionBar
          selectedCount={selectedPlatforms.length}
          itemLabel={selectedPlatforms.length === 1 ? 'PLATFORM' : 'PLATFORMS'}
          actions={platformBulkActions}
          onClear={() => setSelectedIds([])}
          busy={bulkBusy}
          busyLabel={bulkBusyLabel}
        />

        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-black text-left text-xs">
            <thead className="bg-[#F4F4F4] font-mono uppercase">
              <tr>
                <th className="border border-black p-2.5 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={() =>
                      setSelectedIds(allSelected ? [] : platforms.map((p) => p.id))
                    }
                    aria-label="Select all platforms"
                    className="w-4 h-4 accent-black cursor-pointer align-middle"
                  />
                </th>
                <th className="border border-black p-2.5">Code</th>
                <th className="border border-black p-2.5">Display Name</th>
                <th className="border border-black p-2.5">Status</th>
                <th className="border border-black p-2.5">Orders</th>
              </tr>
            </thead>
            <tbody>
              {platforms.map((p) => {
                const isEditing = editingId === p.id;
                const isChecked = selectedIds.includes(p.id);
                const orderCount = orderCountByCode.get(p.code.toUpperCase()) || 0;

                return (
                  <tr
                    key={p.id}
                    onClick={() => {
                      if (!isEditing) startEdit(p);
                    }}
                    className={`hover:bg-[#F4F3EF] transition-colors ${
                      isEditing ? 'bg-[#FAF8F2]' : 'cursor-pointer'
                    } ${isChecked && !isEditing ? 'bg-[#FAF8F2]' : ''}`}
                  >
                    <td
                      className="border border-black p-2.5 text-center"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() =>
                          setSelectedIds((prev) =>
                            prev.includes(p.id)
                              ? prev.filter((id) => id !== p.id)
                              : [...prev, p.id]
                          )
                        }
                        aria-label={`Select platform ${p.code}`}
                        className="w-4 h-4 accent-black cursor-pointer align-middle"
                      />
                    </td>
                    <td
                      className="border border-black p-2.5 font-mono font-bold uppercase"
                      onClick={(e) => {
                        if (isEditing) e.stopPropagation();
                      }}
                    >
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
                    <td
                      className="border border-black p-2.5"
                      onClick={(e) => {
                        if (isEditing) e.stopPropagation();
                      }}
                    >
                      {isEditing ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="border border-black bg-white px-2 py-1 text-xs w-40"
                          />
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
                            className="inline-flex items-center gap-1 border border-black bg-white px-2 py-1 font-mono text-[10px] uppercase cursor-pointer"
                          >
                            <X size={11} aria-hidden="true" />
                          </button>
                        </div>
                      ) : (
                        <span className="font-semibold">{p.name}</span>
                      )}
                    </td>
                    <td
                      className="border border-black p-2.5 font-mono text-[10px] uppercase"
                      onClick={(e) => {
                        if (isEditing) e.stopPropagation();
                      }}
                    >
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
                    <td className="border border-black p-2.5 font-mono font-bold">{orderCount}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
