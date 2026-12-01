import axios from 'axios';
import { ImagePlus, Trash2, X } from 'lucide-react';
import { ChangeEvent, DragEvent, FormEvent, useEffect, useState } from 'react';
import { adminService } from '../../../../services/admin.service';
import { catalogService } from '../../../../services/catalog.service';
import { CategoryDto } from '../../../../types/api';

const EMPTY_CATEGORY: Omit<CategoryDto, 'id'> = {
  code: '',
  title: '',
  subtitle: '',
  imageUrl: '',
  imagePublicId: '',
  sortOrder: 0,
  active: true,
};

interface CategoryEditorModalProps {
  isOpen: boolean;
  initialCategory: CategoryDto | null;
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}

export function CategoryEditorModal({
  isOpen,
  initialCategory,
  onClose,
  onSaved,
}: CategoryEditorModalProps) {
  const [editingCategoryId, setEditingCategoryId] = useState<number | null>(null);
  const [categoryForm, setCategoryForm] = useState<Omit<CategoryDto, 'id'>>(EMPTY_CATEGORY);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (initialCategory) {
      const { id, ...rest } = initialCategory;
      setEditingCategoryId(id);
      setCategoryForm(rest);
    } else {
      setEditingCategoryId(null);
      setCategoryForm(EMPTY_CATEGORY);
    }
  }, [isOpen, initialCategory]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const extractErr = (err: unknown, fallback: string) =>
    axios.isAxiosError(err) ? err.response?.data?.message || fallback : fallback;

  const uploadCategoryImage = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('Please drop or select an image file.');
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const uploaded = await adminService.uploadImage(
        file,
        'categories',
        categoryForm.imagePublicId || undefined
      );
      setCategoryForm((prev) => ({
        ...prev,
        imageUrl: uploaded.secureUrl,
        imagePublicId: uploaded.publicId,
      }));
    } catch (err) {
      setError(extractErr(err, 'Image upload failed. Please try again.'));
    } finally {
      setUploading(false);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void uploadCategoryImage(file);
  };

  const handleDrop = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    if (uploading) return;
    const file = e.dataTransfer.files?.[0];
    if (file) void uploadCategoryImage(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (editingCategoryId) {
        await catalogService.updateCategory(editingCategoryId, categoryForm);
        await onSaved(`Updated category ${categoryForm.code}.`);
      } else {
        await catalogService.createCategory(categoryForm);
        await onSaved(`Created category ${categoryForm.code}.`);
      }
    } catch (err) {
      setError(extractErr(err, 'Failed to save category.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div className="relative w-full max-w-xl bg-white text-black border border-black p-6 md:p-7 shadow-2xl max-h-[90vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close category editor"
          className="absolute top-4 right-4 p-1.5 border border-transparent hover:border-black cursor-pointer"
        >
          <X size={18} />
        </button>

        <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#555555]">
          LAGIISM // CATEGORIES
        </p>
        <h3 className="text-xl font-black uppercase tracking-[-0.03em] mt-1">
          {editingCategoryId ? `EDIT CATEGORY #${editingCategoryId}` : 'NEW CATEGORY'}
        </h3>

        {error && (
          <div className="mt-4 border border-red-700 bg-red-50 px-3 py-2 font-mono text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-mono text-[10px] uppercase mb-1">Code</label>
              <input
                required
                value={categoryForm.code}
                onChange={(e) => setCategoryForm({ ...categoryForm, code: e.target.value })}
                placeholder="FOOTWEAR"
                className="w-full border border-black bg-white px-2.5 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase mb-1">Title</label>
              <input
                required
                value={categoryForm.title}
                onChange={(e) => setCategoryForm({ ...categoryForm, title: e.target.value })}
                placeholder="FOOTWEAR"
                className="w-full border border-black bg-white px-2.5 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase mb-1">Sort Order</label>
              <input
                type="number"
                value={categoryForm.sortOrder}
                onChange={(e) =>
                  setCategoryForm({ ...categoryForm, sortOrder: Number(e.target.value) })
                }
                className="w-full border border-black bg-white px-2.5 py-2 text-xs font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase mb-1">Subtitle</label>
            <input
              value={categoryForm.subtitle || ''}
              onChange={(e) => setCategoryForm({ ...categoryForm, subtitle: e.target.value })}
              placeholder="VULCANIZED SKATE & TECHNICAL BOOTS"
              className="w-full border border-black bg-white px-2.5 py-2 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="block font-mono text-[10px] font-bold uppercase text-[#333333]">
                Category Image
              </span>
              {categoryForm.imageUrl && (
                <button
                  type="button"
                  onClick={() =>
                    setCategoryForm((prev) => ({
                      ...prev,
                      imageUrl: '',
                      imagePublicId: '',
                    }))
                  }
                  className="inline-flex items-center gap-1 font-mono text-[10px] uppercase text-red-700 hover:underline cursor-pointer"
                >
                  <Trash2 size={11} aria-hidden="true" />
                  <span>REMOVE</span>
                </button>
              )}
            </div>
            <label
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!uploading) setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              className={`flex flex-col items-center justify-center min-h-[132px] border-2 border-dashed p-3 text-center transition-colors cursor-pointer ${
                dragging
                  ? 'border-[#9E3E24] bg-[#9E3E24]/10'
                  : 'border-black/40 bg-white hover:border-black'
              }`}
            >
              <input
                type="file"
                accept="image/*"
                disabled={uploading}
                onChange={handleFileChange}
                className="sr-only"
              />
              {uploading ? (
                <span className="font-mono text-[11px] font-bold uppercase text-black">
                  UPLOADING...
                </span>
              ) : categoryForm.imageUrl ? (
                <div className="flex flex-col items-center gap-2">
                  <img
                    src={categoryForm.imageUrl}
                    alt="Category preview"
                    className="w-28 h-20 object-cover border border-black bg-[#EAE8E1]"
                  />
                  <span className="font-mono text-[10px] uppercase text-[#555555]">
                    DROP OR CLICK TO REPLACE
                  </span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1.5 text-[#555555]">
                  <ImagePlus size={20} aria-hidden="true" />
                  <span className="font-mono text-[10px] font-bold uppercase text-black">
                    DROP CATEGORY IMAGE HERE
                  </span>
                  <span className="font-mono text-[10px] uppercase">OR CLICK TO BROWSE</span>
                </div>
              )}
            </label>
          </div>

          <div className="flex items-center justify-between pt-2">
            <label className="flex items-center gap-2 font-mono text-xs uppercase cursor-pointer">
              <input
                type="checkbox"
                checked={categoryForm.active}
                onChange={(e) => setCategoryForm({ ...categoryForm, active: e.target.checked })}
              />
              ACTIVE
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="border border-black px-4 py-2.5 font-mono text-xs uppercase cursor-pointer"
              >
                CANCEL
              </button>
              <button
                type="submit"
                disabled={saving || uploading}
                className="bg-black text-white px-6 py-2.5 font-mono text-xs font-bold uppercase cursor-pointer disabled:opacity-50"
              >
                {saving ? 'SAVING...' : editingCategoryId ? 'UPDATE CATEGORY' : 'CREATE CATEGORY'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
