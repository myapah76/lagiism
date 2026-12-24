import axios from 'axios';
import { Plus, Tag, X } from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { voucherService } from '../../../../services/voucher.service';
import { CategoryDto, SaveVoucherRequest, VoucherDto } from '../../../../types/api';
import { AdminBulkActionBar, BulkActionItem } from '../common/AdminBulkActionBar';

interface AdminVouchersPanelProps {
  vouchers: VoucherDto[];
  categories: CategoryDto[];
  onRefresh: () => Promise<void>;
}

const EMPTY_FORM: SaveVoucherRequest = {
  code: '',
  title: '',
  description: '',
  discountType: 'FIXED',
  discountValue: 100000,
  maxDiscountVnd: null,
  minOrderVnd: 0,
  requiredCategories: [],
  isPublic: true,
  active: true,
  usageLimit: null,
  startsAt: null,
  expiresAt: null,
};

export function AdminVouchersPanel({
  vouchers,
  categories,
  onRefresh,
}: AdminVouchersPanelProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<SaveVoucherRequest>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkBusyLabel, setBulkBusyLabel] = useState<string | undefined>(undefined);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (v: VoucherDto) => {
    setEditingId(v.id);
    setForm({
      code: v.code,
      title: v.title,
      description: v.description || '',
      discountType: v.discountType === 'PERCENT' ? 'PERCENT' : 'FIXED',
      discountValue: v.discountValue,
      maxDiscountVnd: v.maxDiscountVnd ?? null,
      minOrderVnd: v.minOrderVnd || 0,
      requiredCategories: v.requiredCategories || [],
      isPublic: v.isPublic,
      active: v.active,
      usageLimit: v.usageLimit ?? null,
      startsAt: v.startsAt ?? null,
      expiresAt: v.expiresAt ?? null,
    });
    setError(null);
    setModalOpen(true);
  };

  const toggleCategory = (code: string) => {
    const upper = code.trim().toUpperCase();
    setForm((prev) => {
      const exists = prev.requiredCategories.includes(upper);
      return {
        ...prev,
        requiredCategories: exists
          ? prev.requiredCategories.filter((c) => c !== upper)
          : [...prev.requiredCategories, upper],
      };
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      if (editingId) {
        await voucherService.updateVoucher(editingId, form);
        setNotice(`Updated voucher ${form.code.toUpperCase()}.`);
      } else {
        await voucherService.createVoucher(form);
        setNotice(`Created voucher ${form.code.toUpperCase()}.`);
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || 'Failed to save voucher.'
        : 'Failed to save voucher.';
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const toVoucherPayload = (
    v: VoucherDto,
    overrides: Partial<SaveVoucherRequest> = {}
  ): SaveVoucherRequest => ({
    code: v.code,
    title: v.title,
    description: v.description || '',
    discountType: v.discountType === 'PERCENT' ? 'PERCENT' : 'FIXED',
    discountValue: v.discountValue,
    maxDiscountVnd: v.maxDiscountVnd ?? null,
    minOrderVnd: v.minOrderVnd || 0,
    requiredCategories: v.requiredCategories || [],
    isPublic: v.isPublic,
    active: v.active,
    usageLimit: v.usageLimit ?? null,
    startsAt: v.startsAt ?? null,
    expiresAt: v.expiresAt ?? null,
    ...overrides,
  });

  const handleToggleActive = async (v: VoucherDto) => {
    setError(null);
    setNotice(null);
    try {
      await voucherService.updateVoucher(v.id, toVoucherPayload(v, { active: !v.active }));
      setNotice(`Voucher ${v.code} is now ${!v.active ? 'ACTIVE' : 'INACTIVE'}.`);
      await onRefresh();
    } catch (err) {
      setError(
        axios.isAxiosError(err)
          ? err.response?.data?.message || 'Failed to update voucher status.'
          : 'Failed to update voucher status.'
      );
    }
  };

  const selectedVouchers = useMemo(
    () => vouchers.filter((v) => selectedIds.includes(v.id)),
    [vouchers, selectedIds]
  );

  const allSelected =
    vouchers.length > 0 && vouchers.every((v) => selectedIds.includes(v.id));

  const runBulkVouchers = async (
    items: VoucherDto[],
    label: string,
    worker: (v: VoucherDto) => Promise<unknown>
  ) => {
    if (items.length === 0) return;
    setBulkBusy(true);
    setBulkBusyLabel(`${label} (${items.length})...`);
    setError(null);
    setNotice(null);
    let succeeded = 0;
    const failures: string[] = [];
    for (const v of items) {
      try {
        await worker(v);
        succeeded += 1;
      } catch (err) {
        failures.push(
          axios.isAxiosError(err) ? err.response?.data?.message || v.code : v.code
        );
      }
    }
    setBulkBusy(false);
    setBulkBusyLabel(undefined);
    setSelectedIds([]);
    await onRefresh();
    if (failures.length === 0) {
      setNotice(`${label}: completed ${succeeded}/${items.length} vouchers.`);
    } else {
      setError(
        `${label}: ${succeeded}/${items.length} succeeded, ${failures.length} failed (${failures[0]}).`
      );
    }
  };

  const voucherBulkActions = useMemo<BulkActionItem[]>(() => {
    if (selectedVouchers.length === 0) return [];
    const actions: BulkActionItem[] = [];
    const count = selectedVouchers.length;
    const codePreview = selectedVouchers.map((v) => v.code).join(', ');

    if (selectedVouchers.every((v) => !v.active)) {
      actions.push({
        id: 'activate-vouchers',
        label: `ACTIVATE (${count})`,
        tone: 'success',
        onExecute: () =>
          runBulkVouchers(selectedVouchers, 'Activate vouchers', (v) =>
            voucherService.updateVoucher(v.id, toVoucherPayload(v, { active: true }))
          ),
      });
    }

    if (selectedVouchers.every((v) => v.active)) {
      actions.push({
        id: 'deactivate-vouchers',
        label: `DEACTIVATE (${count})`,
        tone: 'warning',
        confirmTitle: `DEACTIVATE ${count} VOUCHERS?`,
        confirmMessage: `These vouchers will no longer be usable at checkout: ${codePreview}.`,
        onExecute: () =>
          runBulkVouchers(selectedVouchers, 'Deactivate vouchers', (v) =>
            voucherService.updateVoucher(v.id, toVoucherPayload(v, { active: false }))
          ),
      });
    }

    if (selectedVouchers.every((v) => !v.isPublic)) {
      actions.push({
        id: 'set-public-vouchers',
        label: `SET PUBLIC (${count})`,
        tone: 'primary',
        onExecute: () =>
          runBulkVouchers(selectedVouchers, 'Set vouchers public', (v) =>
            voucherService.updateVoucher(v.id, toVoucherPayload(v, { isPublic: true }))
          ),
      });
    }

    if (selectedVouchers.every((v) => v.isPublic)) {
      actions.push({
        id: 'set-private-vouchers',
        label: `SET PRIVATE (${count})`,
        tone: 'default',
        onExecute: () =>
          runBulkVouchers(selectedVouchers, 'Set vouchers private', (v) =>
            voucherService.updateVoucher(v.id, toVoucherPayload(v, { isPublic: false }))
          ),
      });
    }

    actions.push({
      id: 'delete-vouchers',
      label: `DELETE (${count})`,
      tone: 'danger',
      confirmTitle: `DELETE ${count} SELECTED VOUCHERS?`,
      confirmMessage: `This permanently deletes vouchers: ${codePreview}.`,
      onExecute: () =>
        runBulkVouchers(selectedVouchers, 'Delete vouchers', (v) =>
          voucherService.deleteVoucher(v.id)
        ),
    });

    return actions;
  }, [selectedVouchers]);

  const availableCategoryCodes = Array.from(
    new Set([
      ...categories.map((c) => c.code.trim().toUpperCase()),
      'TOP',
      'BOTTOM',
    ])
  );

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-black pb-3">
        <div>
          <h2 className="text-2xl font-black uppercase tracking-[-0.03em]">
            VOUCHER MANAGER ({vouchers.length})
          </h2>
          <p className="font-mono text-[11px] text-[#555555] mt-1">
            Create combo or promo vouchers. Public vouchers are automatically suggested on Checkout with their requirements.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 bg-black text-white px-4 py-2 font-mono text-xs font-bold uppercase cursor-pointer"
        >
          <Plus size={14} />
          <span>ADD VOUCHER</span>
        </button>
      </div>

      {notice && (
        <div className="mt-4 border border-emerald-700 bg-emerald-50 px-4 py-2.5 font-mono text-xs text-emerald-900">
          {notice}
        </div>
      )}
      {error && !modalOpen && (
        <div className="mt-4 border border-red-700 bg-red-50 px-4 py-2.5 font-mono text-xs text-red-700">
          {error}
        </div>
      )}

      <div className="mt-5">
        <AdminBulkActionBar
          selectedCount={selectedVouchers.length}
          itemLabel={selectedVouchers.length === 1 ? 'VOUCHER' : 'VOUCHERS'}
          actions={voucherBulkActions}
          onClear={() => setSelectedIds([])}
          busy={bulkBusy}
          busyLabel={bulkBusyLabel}
        />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse border border-black text-left text-xs">
          <thead className="bg-[#F4F4F4] font-mono uppercase">
            <tr>
              <th className="border border-black p-2.5 w-10 text-center">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={() =>
                    setSelectedIds(allSelected ? [] : vouchers.map((v) => v.id))
                  }
                  aria-label="Select all vouchers"
                  className="w-4 h-4 accent-black cursor-pointer align-middle"
                />
              </th>
              <th className="border border-black p-2.5">Code</th>
              <th className="border border-black p-2.5">Title & Requirements</th>
              <th className="border border-black p-2.5">Discount</th>
              <th className="border border-black p-2.5">Visibility</th>
              <th className="border border-black p-2.5">Usage</th>
              <th className="border border-black p-2.5">Status</th>
            </tr>
          </thead>
          <tbody>
            {vouchers.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="border border-black p-8 text-center font-mono text-[#555555] uppercase"
                >
                  NO VOUCHERS CREATED YET
                </td>
              </tr>
            ) : (
              vouchers.map((v) => {
                const isChecked = selectedIds.includes(v.id);
                return (
                <tr
                  key={v.id}
                  onClick={() => openEdit(v)}
                  className={`hover:bg-[#F4F3EF] cursor-pointer transition-colors ${
                    isChecked ? 'bg-[#FAF8F2]' : ''
                  }`}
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
                          prev.includes(v.id)
                            ? prev.filter((id) => id !== v.id)
                            : [...prev, v.id]
                        )
                      }
                      aria-label={`Select voucher ${v.code}`}
                      className="w-4 h-4 accent-black cursor-pointer align-middle"
                    />
                  </td>
                  <td className="border border-black p-2.5 font-mono font-bold whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      <Tag size={12} />
                      {v.code}
                    </span>
                  </td>
                  <td className="border border-black p-2.5">
                    <p className="font-bold">{v.title}</p>
                    {v.description && (
                      <p className="text-[11px] text-[#555555] mt-0.5">{v.description}</p>
                    )}
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {v.requiredCategories.length > 0 && (
                        <span className="border border-black bg-[#F4F3EF] px-1.5 py-0.5 font-mono text-[10px] uppercase">
                          COMBO: {v.requiredCategories.join(' + ')}
                        </span>
                      )}
                      {v.minOrderVnd > 0 && (
                        <span className="border border-black/40 bg-white px-1.5 py-0.5 font-mono text-[10px]">
                          MIN: {v.minOrderVnd.toLocaleString('vi-VN')}₫
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="border border-black p-2.5 font-mono font-bold whitespace-nowrap">
                    {v.discountType === 'PERCENT'
                      ? `${v.discountValue}%${
                          v.maxDiscountVnd
                            ? ` (max ${v.maxDiscountVnd.toLocaleString('vi-VN')}₫)`
                            : ''
                        }`
                      : `-${v.discountValue.toLocaleString('vi-VN')}₫`}
                  </td>
                  <td className="border border-black p-2.5 font-mono text-[10px] uppercase">
                    {v.isPublic ? (
                      <span className="border border-black bg-[#F4F3EF] px-2 py-0.5 font-bold">
                        PUBLIC (SUGGESTED)
                      </span>
                    ) : (
                      <span className="border border-black/30 px-2 py-0.5 text-[#555555]">
                        PRIVATE CODE
                      </span>
                    )}
                  </td>
                  <td className="border border-black p-2.5 font-mono whitespace-nowrap">
                    {v.usedCount}
                    {v.usageLimit ? ` / ${v.usageLimit}` : ' / ∞'}
                  </td>
                  <td
                    className="border border-black p-2.5 font-mono"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleActive(v)}
                      className={`px-2 py-0.5 border text-[10px] font-bold uppercase cursor-pointer ${
                        v.active
                          ? 'border-emerald-700 bg-emerald-100 text-emerald-900'
                          : 'border-red-700 bg-red-100 text-red-800'
                      }`}
                    >
                      {v.active ? 'ACTIVE' : 'INACTIVE'}
                    </button>
                  </td>
                </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-black w-full max-w-xl max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between border-b border-black pb-3">
              <h3 className="text-lg font-black uppercase">
                {editingId ? `EDIT VOUCHER #${editingId}` : 'NEW VOUCHER'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 border border-transparent hover:border-black cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {error && (
              <div className="mt-4 border border-red-700 bg-red-50 px-3 py-2 font-mono text-xs text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-[10px] uppercase mb-1">
                    Voucher Code *
                  </label>
                  <input
                    required
                    value={form.code}
                    onChange={(e) =>
                      setForm({ ...form, code: e.target.value.toUpperCase().replace(/\s+/g, '') })
                    }
                    placeholder="COMBO100K"
                    className="w-full border border-black px-2.5 py-2 font-mono text-xs uppercase"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase mb-1">
                    Discount Type
                  </label>
                  <select
                    value={form.discountType}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        discountType: e.target.value === 'PERCENT' ? 'PERCENT' : 'FIXED',
                      })
                    }
                    className="w-full border border-black px-2.5 py-2 font-mono text-xs bg-white"
                  >
                    <option value="FIXED">FIXED AMOUNT (VND)</option>
                    <option value="PERCENT">PERCENTAGE (%)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase mb-1">Title *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Combo 1 TOP + 1 BOTTOM — Giảm 100.000₫"
                  className="w-full border border-black px-2.5 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase mb-1">
                  Requirement Description (Shown on Checkout)
                </label>
                <textarea
                  rows={2}
                  value={form.description || ''}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Mua ít nhất 1 sản phẩm TOP và 1 sản phẩm BOTTOM để được giảm 100.000₫."
                  className="w-full border border-black px-2.5 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-mono text-[10px] uppercase mb-1">
                    {form.discountType === 'PERCENT' ? 'Discount (%)' : 'Discount (VND)'} *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={form.discountType === 'PERCENT' ? 100 : undefined}
                    value={form.discountValue}
                    onChange={(e) =>
                      setForm({ ...form, discountValue: Number(e.target.value) || 0 })
                    }
                    className="w-full border border-black px-2.5 py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase mb-1">
                    Min Order (VND)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.minOrderVnd}
                    onChange={(e) =>
                      setForm({ ...form, minOrderVnd: Number(e.target.value) || 0 })
                    }
                    className="w-full border border-black px-2.5 py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase mb-1">
                    Usage Limit (Blank = ∞)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={form.usageLimit ?? ''}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        usageLimit: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    placeholder="Unlimited"
                    className="w-full border border-black px-2.5 py-2 font-mono text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase mb-1.5">
                  Combo Category Requirements (Must have ≥1 item from each selected)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {availableCategoryCodes.map((cat) => {
                    const selected = form.requiredCategories.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => toggleCategory(cat)}
                        className={`px-3 py-1.5 border font-mono text-[11px] font-bold uppercase cursor-pointer transition-colors ${
                          selected
                            ? 'bg-black text-white border-black'
                            : 'bg-white text-black border-[#CCCCCC] hover:border-black'
                        }`}
                      >
                        {selected ? '✓ ' : '+ '}
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap gap-5 pt-1">
                <label className="inline-flex items-center gap-2 font-mono text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isPublic}
                    onChange={(e) => setForm({ ...form, isPublic: e.target.checked })}
                  />
                  <span>PUBLIC (Suggest to all users on Checkout)</span>
                </label>
                <label className="inline-flex items-center gap-2 font-mono text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.active}
                    onChange={(e) => setForm({ ...form, active: e.target.checked })}
                  />
                  <span>ACTIVE</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-black">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="border border-black px-4 py-2 font-mono text-xs uppercase cursor-pointer"
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-black text-white px-5 py-2 font-mono text-xs font-bold uppercase cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'SAVING...' : 'SAVE VOUCHER'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
