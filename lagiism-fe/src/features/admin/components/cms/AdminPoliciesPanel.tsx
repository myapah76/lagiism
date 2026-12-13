import axios from 'axios';
import { ArrowDown, ArrowUp, ExternalLink, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { cmsService } from '../../../../services/cms.service';
import { HomepageAggregateDto } from '../../../../types/api';
import {
  DEFAULT_POLICIES,
  POLICY_ORDER,
  PolicyDoc,
  PolicySection,
  PolicySlug,
  policySettingKey,
  resolvePolicyFromSettings,
} from '../../../../utils/policies';

interface AdminPoliciesPanelProps {
  homepage: HomepageAggregateDto | null;
  onRefresh: () => Promise<void>;
}

export function AdminPoliciesPanel({ homepage, onRefresh }: AdminPoliciesPanelProps) {
  const [activeSlug, setActiveSlug] = useState<PolicySlug>('terms');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [sections, setSections] = useState<PolicySection[]>([]);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const doc = resolvePolicyFromSettings(activeSlug, homepage?.settings);
    setTitle(doc.title);
    setSubtitle(doc.subtitle);
    setSections(doc.sections.map((s) => ({ ...s })));
  }, [activeSlug, homepage?.settings]);

  const handleUpdateSection = (index: number, field: keyof PolicySection, value: string) => {
    setSections((prev) =>
      prev.map((sec, idx) => (idx === index ? { ...sec, [field]: value } : sec))
    );
  };

  const handleAddSection = () => {
    setSections((prev) => [...prev, { heading: '', body: '' }]);
  };

  const handleRemoveSection = (index: number) => {
    setSections((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleMoveSection = (index: number, delta: -1 | 1) => {
    setSections((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const handleResetToDefault = () => {
    const def = DEFAULT_POLICIES[activeSlug];
    setTitle(def.title);
    setSubtitle(def.subtitle);
    setSections(def.sections.map((s) => ({ ...s })));
    setNotice('Loaded default text into editor. Click SAVE & PUBLISH to apply.');
    setError(null);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setError(null);

    const cleanedSections = sections
      .map((s) => ({
        heading: s.heading.trim(),
        body: s.body.trim(),
      }))
      .filter((s) => s.heading || s.body);

    if (!title.trim()) {
      setError('Policy title is required.');
      return;
    }
    if (cleanedSections.length === 0) {
      setError('Add at least one section with a heading or body.');
      return;
    }

    const payloadDoc: PolicyDoc = {
      slug: activeSlug,
      title: title.trim(),
      subtitle: subtitle.trim() || DEFAULT_POLICIES[activeSlug].subtitle,
      sections: cleanedSections,
    };

    setSaving(true);
    try {
      await cmsService.updateSettings({
        [policySettingKey(activeSlug)]: JSON.stringify(payloadDoc),
      });
      await onRefresh();
      setNotice(`Policy "${payloadDoc.title}" (/policies/${activeSlug}) saved and published.`);
    } catch (err) {
      setError(
        axios.isAxiosError(err)
          ? err.response?.data?.message || 'Failed to save policy.'
          : 'Failed to save policy.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-black uppercase tracking-[-0.03em]">
            POLICIES CMS (CHÍNH SÁCH)
          </h2>
          <p className="font-mono text-xs text-[#555555] mt-1">
            Edit all 6 legal &amp; store policy pages shown in the storefront footer and /policies/*.
          </p>
        </div>
        <a
          href={`/policies/${activeSlug}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 border border-black bg-white px-3 py-2 font-mono text-[11px] font-bold uppercase hover:bg-black hover:text-white transition-colors"
        >
          <span>PREVIEW /policies/{activeSlug}</span>
          <ExternalLink size={12} aria-hidden="true" />
        </a>
      </div>

      {/* Inline green success banner right at top of section */}
      {notice && (
        <div
          role="status"
          className="border border-emerald-700 bg-emerald-50 px-4 py-3 font-mono text-xs text-emerald-900"
        >
          {notice}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="border border-red-700 bg-red-50 px-4 py-3 font-mono text-xs text-red-700"
        >
          {error}
        </div>
      )}

      {/* Policy Page Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {POLICY_ORDER.map((slug) => {
          const doc = resolvePolicyFromSettings(slug, homepage?.settings);
          const isSelected = slug === activeSlug;
          return (
            <button
              key={slug}
              type="button"
              onClick={() => {
                setActiveSlug(slug);
                setNotice(null);
                setError(null);
              }}
              className={`text-left px-3.5 py-3 border transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-black text-white border-black'
                  : 'bg-white text-black border-[#D4D2CA] hover:border-black'
              }`}
            >
              <p
                className={`font-mono text-[10px] uppercase tracking-[0.06em] ${
                  isSelected ? 'text-white/70' : 'text-[#6E6D68]'
                }`}
              >
                /policies/{slug}
              </p>
              <p className="font-mono text-xs font-bold mt-1 truncate">{doc.title}</p>
            </button>
          );
        })}
      </div>

      {/* Editor Form */}
      <form onSubmit={handleSave} className="border border-black bg-white p-5 md:p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="policy-title"
              className="block font-mono text-[10px] font-bold uppercase text-[#555555] mb-1.5"
            >
              PAGE TITLE *
            </label>
            <input
              id="policy-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full border border-black px-3 py-2 text-sm text-black bg-[#FAFAFA] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="policy-subtitle"
              className="block font-mono text-[10px] font-bold uppercase text-[#555555] mb-1.5"
            >
              EYEBROW SUBTITLE (UPPERCASE)
            </label>
            <input
              id="policy-subtitle"
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              className="w-full border border-black px-3 py-2 font-mono text-xs uppercase text-black bg-[#FAFAFA] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-3 pt-2 border-t border-[#E0E0E0]">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-bold uppercase">
              POLICY SECTIONS ({sections.length})
            </span>
            <button
              type="button"
              onClick={handleAddSection}
              className="inline-flex items-center gap-1 border border-black bg-white px-3 py-1.5 font-mono text-[10px] font-bold uppercase hover:bg-black hover:text-white cursor-pointer transition-colors"
            >
              <Plus size={12} aria-hidden="true" />
              <span>ADD SECTION</span>
            </button>
          </div>

          <div className="space-y-4">
            {sections.map((sec, idx) => (
              <div
                key={idx}
                className="border border-[#D4D2CA] bg-[#FAFAFA] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold uppercase text-[#555555]">
                    SECTION #{idx + 1}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveSection(idx, -1)}
                      aria-label={`Move section ${idx + 1} up`}
                      className="border border-black/30 bg-white p-1 hover:border-black disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp size={12} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === sections.length - 1}
                      onClick={() => handleMoveSection(idx, 1)}
                      aria-label={`Move section ${idx + 1} down`}
                      className="border border-black/30 bg-white p-1 hover:border-black disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown size={12} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={sections.length <= 1}
                      onClick={() => handleRemoveSection(idx)}
                      aria-label={`Remove section ${idx + 1}`}
                      className="border border-red-700/40 bg-white text-red-700 p-1 hover:bg-red-700 hover:text-white disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 size={12} aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#555555] mb-1">
                    HEADING
                  </label>
                  <input
                    type="text"
                    value={sec.heading}
                    onChange={(e) => handleUpdateSection(idx, 'heading', e.target.value)}
                    placeholder="1. Điều kiện áp dụng..."
                    className="w-full border border-black bg-white px-3 py-2 text-xs text-black focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#555555] mb-1">
                    CONTENT (SUPPORTS LINE BREAKS &amp; BULLETS)
                  </label>
                  <textarea
                    rows={5}
                    value={sec.body}
                    onChange={(e) => handleUpdateSection(idx, 'body', e.target.value)}
                    placeholder="• Nội dung chi tiết..."
                    className="w-full border border-black bg-white px-3 py-2 text-xs leading-relaxed text-black focus:outline-none"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-black">
          <button
            type="button"
            disabled={saving}
            onClick={handleResetToDefault}
            className="inline-flex items-center gap-1.5 border border-black bg-white px-4 py-2.5 font-mono text-xs font-bold uppercase hover:bg-[#F4F4F4] cursor-pointer disabled:opacity-50"
          >
            <RotateCcw size={13} aria-hidden="true" />
            <span>RESET TO DEFAULT</span>
          </button>

          <button
            type="submit"
            disabled={saving}
            className="bg-black text-white px-6 py-2.5 font-mono text-xs font-bold uppercase hover:bg-[#222222] cursor-pointer disabled:opacity-50"
          >
            {saving ? 'SAVING...' : 'SAVE & PUBLISH POLICY'}
          </button>
        </div>
      </form>
    </section>
  );
}
