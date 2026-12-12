import axios from 'axios';
import { Crop, Eye, EyeOff, Plus, Trash2, Upload, X } from 'lucide-react';
import { ChangeEvent, DragEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { DEFAULT_FOOTER_CONTACT } from '../../../../components/common/Footer';
import { BRAND_INFO } from '../../../../data/catalog';
import { adminService } from '../../../../services/admin.service';
import { cmsService } from '../../../../services/cms.service';
import { HomepageAggregateDto } from '../../../../types/api';
import {
  parseSocialLinks,
  serializeSocialLinks,
  SOCIAL_LINKS_SETTING_KEY,
  SocialLink,
} from '../../../../utils/socialLinks';
import {
  parseSizeGuides,
  serializeSizeGuides,
  SIZE_GUIDES_SETTING_KEY,
  SizeGuideChart,
} from '../../../../utils/sizeGuides';
import {
  ABOUT_HERO_SECTION_KEY,
  ABOUT_HERO_VI_SECTION_KEY,
  ABOUT_STORY_SECTION_KEY,
  ABOUT_STORY_VI_SECTION_KEY,
  APPROVED_ABOUT_PRESETS,
} from '../../../about/components/AboutView';
import { ImageCropModal } from './ImageCropModal';

export type AdminCmsSectionView = 'HOMEPAGE' | 'ABOUT' | 'FOOTER' | 'SIZE_GUIDES';

interface AdminCmsPanelProps {
  homepage: HomepageAggregateDto | null;
  onRefresh: () => Promise<void>;
  section?: AdminCmsSectionView;
}

const ORIGIN_STORY_KEY = 'origin-story';
const LEGACY_HERO_IMAGE = '/src/assets/images/hero_campaign_lagi_1795607741441.jpg';

function resolveHeroImage(url?: string): string {
  if (!url || url === LEGACY_HERO_IMAGE) return '';
  return url;
}

export function AdminCmsPanel({
  homepage,
  onRefresh,
  section = 'HOMEPAGE',
}: AdminCmsPanelProps) {
  const existingOrigin = homepage?.sections.find((s) => s.sectionKey === ORIGIN_STORY_KEY);
  const existingAboutHero = homepage?.sections.find((s) => s.sectionKey === ABOUT_HERO_SECTION_KEY);
  const existingAboutStory = homepage?.sections.find((s) => s.sectionKey === ABOUT_STORY_SECTION_KEY);
  const existingAboutHeroVi = homepage?.sections.find(
    (s) => s.sectionKey === ABOUT_HERO_VI_SECTION_KEY
  );
  const existingAboutStoryVi = homepage?.sections.find(
    (s) => s.sectionKey === ABOUT_STORY_VI_SECTION_KEY
  );

  // Hero Banner Form State
  const [heroHeadline, setHeroHeadline] = useState(homepage?.hero?.headline || '');
  const [heroSubheadline, setHeroSubheadline] = useState(homepage?.hero?.subheadline || '');
  const [heroPrimaryCta, setHeroPrimaryCta] = useState(
    homepage?.hero?.primaryCtaLabel || 'EXPLORE DROP 01'
  );
  const [heroSecondaryCta, setHeroSecondaryCta] = useState(
    homepage?.hero?.secondaryCtaLabel || 'EXPLORE STORY'
  );
  const [heroImageUrl, setHeroImageUrl] = useState(resolveHeroImage(homepage?.hero?.imageUrl));
  const [heroImagePublicId, setHeroImagePublicId] = useState(
    homepage?.hero?.imagePublicId || ''
  );

  // Origin Story Form State
  const [originSubtitle, setOriginSubtitle] = useState(existingOrigin?.subtitle || '');
  const [originTitle, setOriginTitle] = useState(existingOrigin?.title || '');
  const [originContent, setOriginContent] = useState(existingOrigin?.content || '');
  const [originImageUrl, setOriginImageUrl] = useState(existingOrigin?.imageUrl || '');
  const [originImagePublicId, setOriginImagePublicId] = useState(
    existingOrigin?.imagePublicId || ''
  );

  // About Us Page Form State (Bilingual EN + VI sharing Hero & Story images)
  const [aboutLangTab, setAboutLangTab] = useState<'en' | 'vi'>('en');
  const [aboutHeroTitle, setAboutHeroTitle] = useState(
    existingAboutHero?.title || APPROVED_ABOUT_PRESETS.en.heroTitle
  );
  const [aboutHeroSubtitle, setAboutHeroSubtitle] = useState(
    existingAboutHero?.subtitle || APPROVED_ABOUT_PRESETS.en.heroSubtitle
  );
  const [aboutHeroImageUrl, setAboutHeroImageUrl] = useState(existingAboutHero?.imageUrl || '');
  const [aboutHeroImagePublicId, setAboutHeroImagePublicId] = useState(
    existingAboutHero?.imagePublicId || ''
  );
  const [aboutStoryEyebrow, setAboutStoryEyebrow] = useState(
    existingAboutStory?.subtitle || APPROVED_ABOUT_PRESETS.en.eyebrow
  );
  const [aboutStorySignature, setAboutStorySignature] = useState(
    existingAboutStory?.title || APPROVED_ABOUT_PRESETS.en.signature
  );
  const [aboutStoryContent, setAboutStoryContent] = useState(
    existingAboutStory?.content || APPROVED_ABOUT_PRESETS.en.content
  );
  const [aboutStoryImageUrl, setAboutStoryImageUrl] = useState(existingAboutStory?.imageUrl || '');
  const [aboutStoryImagePublicId, setAboutStoryImagePublicId] = useState(
    existingAboutStory?.imagePublicId || ''
  );
  const [aboutHeroTitleVi, setAboutHeroTitleVi] = useState(
    existingAboutHeroVi?.title || APPROVED_ABOUT_PRESETS.vi.heroTitle
  );
  const [aboutHeroSubtitleVi, setAboutHeroSubtitleVi] = useState(
    existingAboutHeroVi?.subtitle || APPROVED_ABOUT_PRESETS.vi.heroSubtitle
  );
  const [aboutStoryEyebrowVi, setAboutStoryEyebrowVi] = useState(
    existingAboutStoryVi?.subtitle || APPROVED_ABOUT_PRESETS.vi.eyebrow
  );
  const [aboutStorySignatureVi, setAboutStorySignatureVi] = useState(
    existingAboutStoryVi?.title || APPROVED_ABOUT_PRESETS.vi.signature
  );
  const [aboutStoryContentVi, setAboutStoryContentVi] = useState(
    existingAboutStoryVi?.content || APPROVED_ABOUT_PRESETS.vi.content
  );

  // Crop Modal State
  type CmsUploadTarget = 'HERO' | 'ORIGIN' | 'ABOUT_HERO' | 'ABOUT_STORY';
  const [cropTarget, setCropTarget] = useState<CmsUploadTarget | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [dragOverTarget, setDragOverTarget] = useState<CmsUploadTarget | null>(null);

  const [uploading, setUploading] = useState<CmsUploadTarget | null>(null);
  const [savingHero, setSavingHero] = useState(false);
  const [savingOrigin, setSavingOrigin] = useState(false);
  const [savingAbout, setSavingAbout] = useState(false);
  const [savingSocials, setSavingSocials] = useState(false);
  const [socialLinks, setSocialLinks] = useState<SocialLink[]>(() =>
    parseSocialLinks(homepage?.settings)
  );
  const [savingContact, setSavingContact] = useState(false);
  const [contactLocation, setContactLocation] = useState(
    homepage?.settings?.brand_locations ?? DEFAULT_FOOTER_CONTACT.location
  );
  const [contactHotline, setContactHotline] = useState(
    homepage?.settings?.contact_hotline ?? DEFAULT_FOOTER_CONTACT.hotline
  );
  const [contactHours, setContactHours] = useState(
    homepage?.settings?.operating_hours ?? DEFAULT_FOOTER_CONTACT.hours
  );
  const [contactEmail, setContactEmail] = useState(
    homepage?.settings?.contact_email ?? DEFAULT_FOOTER_CONTACT.email
  );
  const [savingSizeGuides, setSavingSizeGuides] = useState(false);
  const [sizeGuides, setSizeGuides] = useState<SizeGuideChart[]>(() =>
    parseSizeGuides(homepage?.settings)
  );
  type CmsFeedbackSection =
    | 'VISIBILITY'
    | 'HERO'
    | 'ORIGIN'
    | 'ABOUT'
    | 'CONTACT'
    | 'SOCIALS'
    | 'SIZE_GUIDES';

  const [togglingSectionKey, setTogglingSectionKey] = useState<string | null>(null);
  const [feedbackSection, setFeedbackSection] = useState<CmsFeedbackSection | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const feedbackRef = useRef<HTMLDivElement | null>(null);

  const showNotice = (section: CmsFeedbackSection, message: string) => {
    setFeedbackSection(section);
    setError(null);
    setNotice(message);
  };

  const showError = (section: CmsFeedbackSection, message: string) => {
    setFeedbackSection(section);
    setNotice(null);
    setError(message);
  };

  const clearFeedback = () => {
    setNotice(null);
    setError(null);
    setFeedbackSection(null);
  };

  const uploadTargetToSection = (target: CmsUploadTarget): CmsFeedbackSection =>
    target === 'HERO'
      ? 'HERO'
      : target === 'ORIGIN'
        ? 'ORIGIN'
        : 'ABOUT';

  useEffect(() => {
    if ((notice || error) && feedbackRef.current) {
      feedbackRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [notice, error, feedbackSection]);

  useEffect(() => {
    if (!homepage) return;
    if (homepage.hero) {
      setHeroHeadline(homepage.hero.headline || 'LAGIISM // DROP 01');
      setHeroSubheadline(
        homepage.hero.subheadline || `${BRAND_INFO.established} | ${BRAND_INFO.locations}`
      );
      setHeroPrimaryCta(homepage.hero.primaryCtaLabel || 'EXPLORE DROP 01');
      setHeroSecondaryCta(homepage.hero.secondaryCtaLabel || 'EXPLORE STORY');
      setHeroImageUrl(resolveHeroImage(homepage.hero.imageUrl));
      setHeroImagePublicId(homepage.hero.imagePublicId || '');
    }
    const origin = homepage.sections.find((s) => s.sectionKey === ORIGIN_STORY_KEY);
    if (origin) {
      setOriginSubtitle(origin.subtitle || '');
      setOriginTitle(origin.title || '');
      setOriginContent(origin.content || '');
      setOriginImageUrl(origin.imageUrl || '');
      setOriginImagePublicId(origin.imagePublicId || '');
    }
    const aboutHero = homepage.sections.find((s) => s.sectionKey === ABOUT_HERO_SECTION_KEY);
    if (aboutHero) {
      setAboutHeroTitle(aboutHero.title || '');
      setAboutHeroSubtitle(aboutHero.subtitle || '');
      setAboutHeroImageUrl(aboutHero.imageUrl || '');
      setAboutHeroImagePublicId(aboutHero.imagePublicId || '');
    }
    const aboutStory = homepage.sections.find((s) => s.sectionKey === ABOUT_STORY_SECTION_KEY);
    if (aboutStory) {
      setAboutStoryEyebrow(aboutStory.subtitle || '');
      setAboutStorySignature(aboutStory.title || '');
      setAboutStoryContent(aboutStory.content || '');
      setAboutStoryImageUrl(aboutStory.imageUrl || '');
      setAboutStoryImagePublicId(aboutStory.imagePublicId || '');
    }
    const aboutHeroVi = homepage.sections.find((s) => s.sectionKey === ABOUT_HERO_VI_SECTION_KEY);
    if (aboutHeroVi) {
      setAboutHeroTitleVi(aboutHeroVi.title || '');
      setAboutHeroSubtitleVi(aboutHeroVi.subtitle || '');
    }
    const aboutStoryVi = homepage.sections.find((s) => s.sectionKey === ABOUT_STORY_VI_SECTION_KEY);
    if (aboutStoryVi) {
      setAboutStoryEyebrowVi(aboutStoryVi.subtitle || '');
      setAboutStorySignatureVi(aboutStoryVi.title || '');
      setAboutStoryContentVi(aboutStoryVi.content || '');
    }
    setSocialLinks(parseSocialLinks(homepage.settings));
    setContactLocation(
      homepage.settings && 'brand_locations' in homepage.settings
        ? homepage.settings.brand_locations
        : DEFAULT_FOOTER_CONTACT.location
    );
    setContactHotline(
      homepage.settings && 'contact_hotline' in homepage.settings
        ? homepage.settings.contact_hotline
        : DEFAULT_FOOTER_CONTACT.hotline
    );
    setContactHours(
      homepage.settings && 'operating_hours' in homepage.settings
        ? homepage.settings.operating_hours
        : DEFAULT_FOOTER_CONTACT.hours
    );
    setContactEmail(
      homepage.settings && 'contact_email' in homepage.settings
        ? homepage.settings.contact_email
        : DEFAULT_FOOTER_CONTACT.email
    );
    setSizeGuides(parseSizeGuides(homepage.settings));
  }, [homepage]);

  const extractErr = (err: unknown, fallback: string) =>
    axios.isAxiosError(err) ? err.response?.data?.message || fallback : fallback;

  const openCropForFile = (target: CmsUploadTarget, file: File) => {
    if (!file.type.startsWith('image/')) {
      showError(uploadTargetToSection(target), 'Please drop a valid image file (JPG, PNG, WEBP).');
      return;
    }
    clearFeedback();
    setCropTarget(target);
    setPendingFile(file);
  };

  const handleFileSelect = (target: CmsUploadTarget, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    openCropForFile(target, file);
  };

  const handleDragOver = (target: CmsUploadTarget, e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (uploading === null && dragOverTarget !== target) {
      setDragOverTarget(target);
    }
  };

  const handleDragLeave = (target: CmsUploadTarget, e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (dragOverTarget === target) {
      setDragOverTarget(null);
    }
  };

  const handleDrop = (target: CmsUploadTarget, e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverTarget(null);
    if (uploading !== null) return;
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    openCropForFile(target, file);
  };

  const handleCroppedUpload = async (croppedFile: File) => {
    const target = cropTarget;
    setPendingFile(null);
    setCropTarget(null);
    if (!target) return;

    setUploading(target);
    clearFeedback();
    try {
      const oldPublicId =
        target === 'HERO'
          ? heroImagePublicId || undefined
          : target === 'ORIGIN'
            ? originImagePublicId || undefined
            : target === 'ABOUT_HERO'
              ? aboutHeroImagePublicId || undefined
              : aboutStoryImagePublicId || undefined;
      const uploaded = await adminService.uploadImage(croppedFile, 'cms', oldPublicId);
      if (target === 'HERO') {
        setHeroImageUrl(uploaded.secureUrl);
        setHeroImagePublicId(uploaded.publicId);
        showNotice(
          'HERO',
          'Cropped Hero Banner uploaded. Review the live preview and click SAVE HERO BANNER.'
        );
      } else if (target === 'ORIGIN') {
        setOriginImageUrl(uploaded.secureUrl);
        setOriginImagePublicId(uploaded.publicId);
        showNotice(
          'ORIGIN',
          'Cropped Origin Story photo uploaded. Review the live preview and click SAVE ORIGIN STORY.'
        );
      } else if (target === 'ABOUT_HERO') {
        setAboutHeroImageUrl(uploaded.secureUrl);
        setAboutHeroImagePublicId(uploaded.publicId);
        showNotice(
          'ABOUT',
          'Cropped About Us Hero Banner uploaded. Click SAVE ABOUT US PAGE to publish.'
        );
      } else {
        setAboutStoryImageUrl(uploaded.secureUrl);
        setAboutStoryImagePublicId(uploaded.publicId);
        showNotice(
          'ABOUT',
          'Cropped About Us Story photo uploaded. Click SAVE ABOUT US PAGE to publish.'
        );
      }
    } catch (err) {
      showError(
        uploadTargetToSection(target),
        extractErr(err, 'Image upload failed (check Cloudinary configuration).')
      );
    } finally {
      setUploading(null);
    }
  };

  const handleSaveHero = async (e: FormEvent) => {
    e.preventDefault();
    setSavingHero(true);
    clearFeedback();
    try {
      await cmsService.updateHero({
        headline: heroHeadline.trim(),
        subheadline: heroSubheadline.trim(),
        badgeText: homepage?.hero?.badgeText || '',
        primaryCtaLabel: heroPrimaryCta.trim() || 'EXPLORE DROP 01',
        secondaryCtaLabel: heroSecondaryCta.trim() || 'EXPLORE STORY',
        imageUrl: heroImageUrl.trim(),
        imagePublicId: heroImagePublicId || undefined,
        active: true,
      });
      await onRefresh();
      showNotice('HERO', 'Hero banner saved and published to the homepage.');
    } catch (err) {
      showError('HERO', extractErr(err, 'Failed to save hero banner.'));
    } finally {
      setSavingHero(false);
    }
  };

  const handleSaveOrigin = async (e: FormEvent) => {
    e.preventDefault();
    setSavingOrigin(true);
    clearFeedback();
    try {
      const payload = {
        sectionKey: ORIGIN_STORY_KEY,
        title: originTitle.trim(),
        subtitle: originSubtitle.trim(),
        content: originContent.trim(),
        imageUrl: originImageUrl.trim(),
        imagePublicId: originImagePublicId || undefined,
        sortOrder: existingOrigin?.sortOrder ?? 1,
        active: true,
      };
      if (existingOrigin?.id) {
        await cmsService.updateSection(existingOrigin.id, payload);
      } else {
        await cmsService.createSection(payload);
      }
      await onRefresh();
      showNotice('ORIGIN', 'Origin Story section saved and published to the homepage.');
    } catch (err) {
      showError('ORIGIN', extractErr(err, 'Failed to save Origin Story section.'));
    } finally {
      setSavingOrigin(false);
    }
  };

  const applyAboutPreset = (lang: 'en' | 'vi') => {
    const preset = APPROVED_ABOUT_PRESETS[lang];
    setAboutLangTab(lang);
    if (lang === 'en') {
      setAboutHeroTitle(preset.heroTitle);
      setAboutHeroSubtitle(preset.heroSubtitle);
      setAboutStoryEyebrow(preset.eyebrow);
      setAboutStorySignature(preset.signature);
      setAboutStoryContent(preset.content);
    } else {
      setAboutHeroTitleVi(preset.heroTitle);
      setAboutHeroSubtitleVi(preset.heroSubtitle);
      setAboutStoryEyebrowVi(preset.eyebrow);
      setAboutStorySignatureVi(preset.signature);
      setAboutStoryContentVi(preset.content);
    }
    showNotice(
      'ABOUT',
      `Loaded approved ${lang.toUpperCase()} About Us copy. Click SAVE ABOUT US PAGE to publish.`
    );
  };

  const handleSaveAbout = async (e: FormEvent) => {
    e.preventDefault();
    setSavingAbout(true);
    clearFeedback();
    try {
      const upsertSection = async (
        existing: typeof existingAboutHero,
        payload: {
          sectionKey: string;
          title: string;
          subtitle: string;
          content: string;
          imageUrl: string;
          imagePublicId?: string;
          sortOrder: number;
          active: boolean;
        }
      ) => {
        if (existing?.id) {
          await cmsService.updateSection(existing.id, payload);
        } else {
          await cmsService.createSection(payload);
        }
      };

      await upsertSection(existingAboutHero, {
        sectionKey: ABOUT_HERO_SECTION_KEY,
        title: aboutHeroTitle.trim() || 'LAGIISM',
        subtitle: aboutHeroSubtitle.trim(),
        content: '',
        imageUrl: aboutHeroImageUrl.trim(),
        imagePublicId: aboutHeroImagePublicId || undefined,
        sortOrder: existingAboutHero?.sortOrder ?? 10,
        active: true,
      });

      await upsertSection(existingAboutStory, {
        sectionKey: ABOUT_STORY_SECTION_KEY,
        title: aboutStorySignature.trim() || 'LAGIISM',
        subtitle: aboutStoryEyebrow.trim(),
        content: aboutStoryContent.trim(),
        imageUrl: aboutStoryImageUrl.trim(),
        imagePublicId: aboutStoryImagePublicId || undefined,
        sortOrder: existingAboutStory?.sortOrder ?? 11,
        active: true,
      });

      await upsertSection(existingAboutHeroVi, {
        sectionKey: ABOUT_HERO_VI_SECTION_KEY,
        title: aboutHeroTitleVi.trim() || 'LAGIISM',
        subtitle: aboutHeroSubtitleVi.trim(),
        content: '',
        imageUrl: aboutHeroImageUrl.trim(),
        sortOrder: existingAboutHeroVi?.sortOrder ?? 12,
        active: true,
      });

      await upsertSection(existingAboutStoryVi, {
        sectionKey: ABOUT_STORY_VI_SECTION_KEY,
        title: aboutStorySignatureVi.trim() || 'LAGIISM',
        subtitle: aboutStoryEyebrowVi.trim(),
        content: aboutStoryContentVi.trim(),
        imageUrl: aboutStoryImageUrl.trim(),
        sortOrder: existingAboutStoryVi?.sortOrder ?? 13,
        active: true,
      });

      await onRefresh();
      showNotice('ABOUT', 'About Us page (EN & VI) hero, story image, and copy saved and published.');
    } catch (err) {
      showError('ABOUT', extractErr(err, 'Failed to save About Us page content.'));
    } finally {
      setSavingAbout(false);
    }
  };

  const showShopTheSet = homepage?.settings?.show_shop_the_set !== 'false';
  const showEditorialFilm = homepage?.settings?.show_editorial_film !== 'false';
  const showCategoryArchive = homepage?.settings?.show_category_archive !== 'false';
  const freeShippingEnabled = homepage?.settings?.free_shipping_enabled === 'true';

  const handleToggleSectionVisibility = async (
    key:
      | 'show_shop_the_set'
      | 'show_editorial_film'
      | 'show_category_archive'
      | 'free_shipping_enabled',
    label: string,
    currentValue: boolean
  ) => {
    setTogglingSectionKey(key);
    clearFeedback();
    try {
      const next = !currentValue;
      await cmsService.updateSettings({ [key]: String(next) });
      await onRefresh();
      showNotice(
        'VISIBILITY',
        key === 'free_shipping_enabled'
          ? next
            ? 'FREE SHIPPING is now ENABLED (0₫ delivery fee on checkout).'
            : 'FREE SHIPPING disabled (standard delivery fees restored).'
          : next
            ? `"${label}" is now VISIBLE on the homepage.`
            : `"${label}" is now HIDDEN from the homepage.`
      );
    } catch (err) {
      showError('VISIBILITY', extractErr(err, `Failed to update ${label}.`));
    } finally {
      setTogglingSectionKey(null);
    }
  };

  const renderSectionFeedback = (section: CmsFeedbackSection) => {
    if (feedbackSection !== section || (!notice && !error)) return null;
    return (
      <div ref={feedbackRef} className="scroll-mt-6">
        {notice && (
          <div
            role="status"
            className="border border-emerald-700 bg-emerald-50 px-4 py-2.5 font-mono text-xs text-emerald-800 flex items-center justify-between gap-3"
          >
            <span>{notice}</span>
            <button
              type="button"
              onClick={clearFeedback}
              aria-label="Dismiss message"
              className="p-0.5 hover:opacity-70 cursor-pointer shrink-0"
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        )}
        {error && (
          <div
            role="alert"
            className="border border-red-700 bg-red-50 px-4 py-2.5 font-mono text-xs text-red-700 flex items-center justify-between gap-3"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={clearFeedback}
              aria-label="Dismiss error"
              className="p-0.5 hover:opacity-70 cursor-pointer shrink-0"
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    );
  };

  const headerMeta: Record<AdminCmsSectionView, { title: string; subtitle: string }> = {
    HOMEPAGE: {
      title: 'HOMEPAGE PICTURE & STORY CMS',
      subtitle:
        'Toggle homepage sections and drag-and-drop or crop hero & origin story visuals before publishing.',
    },
    ABOUT: {
      title: 'ABOUT US PAGE CMS (/about)',
      subtitle:
        'Edit English & Vietnamese About Us copy and drag-and-drop hero & story photos.',
    },
    FOOTER: {
      title: 'FOOTER, CONTACT & SOCIALS CMS',
      subtitle:
        'Manage the storefront footer contact & operating info strip and active social media channels.',
    },
    SIZE_GUIDES: {
      title: 'SIZE GUIDES CMS (PRODUCT DETAIL)',
      subtitle:
        'Create and manage custom measurement charts per category code for product detail pages.',
    },
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-black pb-3">
        <h2 className="text-2xl font-black uppercase tracking-[-0.03em]">
          {headerMeta[section].title}
        </h2>
        <p className="font-mono text-[11px] text-[#555555] mt-1">
          {headerMeta[section].subtitle}
        </p>
      </div>

      {/* Homepage Section Visibility Controls */}
      {section === 'HOMEPAGE' && (
      <>
      <div className="border border-black bg-[#F9F9F9] p-5 space-y-3">
        {renderSectionFeedback('VISIBILITY')}
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#555555]">
            HOMEPAGE LAYOUT // SECTION VISIBILITY
          </p>
          <h3 className="text-base font-black uppercase tracking-tight mt-0.5">
            ENABLE / DISABLE HOMEPAGE SECTIONS
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {(
            [
              {
                key: 'show_shop_the_set' as const,
                label: 'SHOP THE LOOK / SET',
                desc: 'Interactive 2D & 3D outfit builder on homepage',
                enabled: showShopTheSet,
                onLabel: 'SHOWN ON HOMEPAGE',
                offLabel: 'HIDDEN ON HOMEPAGE',
              },
              {
                key: 'show_editorial_film' as const,
                label: 'ORIGIN STORY / EDITORIAL',
                desc: 'Full-bleed La Gi harbor story section',
                enabled: showEditorialFilm,
                onLabel: 'SHOWN ON HOMEPAGE',
                offLabel: 'HIDDEN ON HOMEPAGE',
              },
              {
                key: 'show_category_archive' as const,
                label: 'ARCHIVE BY CATEGORY',
                desc: '4-column category grid on homepage',
                enabled: showCategoryArchive,
                onLabel: 'SHOWN ON HOMEPAGE',
                offLabel: 'HIDDEN ON HOMEPAGE',
              },
              {
                key: 'free_shipping_enabled' as const,
                label: 'FREE DELIVERY FEE',
                desc: 'Set 0₫ shipping fee across all checkout orders',
                enabled: freeShippingEnabled,
                onLabel: 'FREE SHIPPING: ON',
                offLabel: 'FREE SHIPPING: OFF',
              },
            ] as const
          ).map((item) => (
            <div
              key={item.key}
              className="border border-black bg-white p-3.5 flex flex-col justify-between gap-3"
            >
              <div>
                <p className="font-mono text-xs font-bold uppercase text-black">{item.label}</p>
                <p className="text-[11px] text-[#555555] mt-0.5">{item.desc}</p>
              </div>
              <button
                type="button"
                disabled={togglingSectionKey === item.key}
                onClick={() =>
                  handleToggleSectionVisibility(item.key, item.label, item.enabled)
                }
                className={`w-full inline-flex items-center justify-center gap-2 px-3 py-2 border border-black font-mono text-[11px] font-bold uppercase cursor-pointer transition-colors disabled:opacity-50 ${
                  item.enabled
                    ? 'bg-black text-white hover:bg-[#222222]'
                    : 'bg-white text-black hover:bg-[#F4F3EF]'
                }`}
              >
                {item.enabled ? <Eye size={13} /> : <EyeOff size={13} />}
                {togglingSectionKey === item.key
                  ? 'SAVING...'
                  : item.enabled
                    ? item.onLabel
                    : item.offLabel}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* HERO BANNER CMS + LIVE PREVIEW */}
      <form onSubmit={handleSaveHero} className="border border-black bg-white p-6 space-y-5">
        {renderSectionFeedback('HERO')}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E0E0E0] pb-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#555555]">
              HOMEPAGE HERO BANNER // 16:9
            </p>
            <h3 className="text-lg font-black uppercase tracking-[-0.02em] mt-0.5">
              HERO CAMPAIGN VISUAL
            </h3>
          </div>
          <label className="inline-flex items-center gap-2 bg-black text-white px-4 py-2 font-mono text-xs font-bold uppercase tracking-[0.06em] hover:bg-[#222222] cursor-pointer">
            <Crop size={14} aria-hidden="true" />
            <span>{uploading === 'HERO' ? 'UPLOADING...' : 'CHOOSE & CROP BANNER'}</span>
            <input
              type="file"
              accept="image/*"
              disabled={uploading !== null}
              onChange={(e) => handleFileSelect('HERO', e)}
              className="hidden"
            />
          </label>
        </div>

        {/* Live Homepage Hero Preview (Drag & Drop or Click to Change) */}
        <label
          onDragOver={(e) => handleDragOver('HERO', e)}
          onDragLeave={(e) => handleDragLeave('HERO', e)}
          onDrop={(e) => handleDrop('HERO', e)}
          className={`group block relative aspect-[16/9] w-full overflow-hidden border bg-[#0E0E0E] cursor-pointer transition-all ${
            dragOverTarget === 'HERO'
              ? 'border-2 border-dashed border-[#9E3E24] ring-4 ring-[#9E3E24]/25'
              : 'border-black'
          }`}
        >
          <input
            type="file"
            accept="image/*"
            disabled={uploading !== null}
            onChange={(e) => handleFileSelect('HERO', e)}
            className="hidden"
          />
          {heroImageUrl && (
            <img
              src={heroImageUrl}
              alt="Hero banner live preview"
              className="w-full h-full object-cover object-center"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/10 to-black/85 flex flex-col justify-between p-5 md:p-8">
            <div className="flex items-center justify-between gap-2">
              <span className="bg-black/75 text-white px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] opacity-80 group-hover:opacity-100 transition-opacity">
                DRAG &amp; DROP IMAGE OR CLICK TO CHANGE
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#EAE8E1]/90">
                {BRAND_INFO.established} | {BRAND_INFO.locations}
              </span>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#EAE8E1]">
                  {heroSubheadline}
                </p>
                <p className="text-2xl sm:text-4xl font-black uppercase tracking-[-0.04em] text-[#F4F3EF] mt-1 leading-none">
                  {heroHeadline}
                </p>
              </div>
              <div className="flex gap-2">
                <span className="bg-[#F4F3EF] text-[#0E0E0E] px-3.5 py-2 font-mono text-[10px] font-bold uppercase">
                  {heroPrimaryCta}
                </span>
                <span className="bg-[#0E0E0E]/70 text-[#F4F3EF] border border-[#F4F3EF]/70 px-3.5 py-2 font-mono text-[10px] font-bold uppercase">
                  {heroSecondaryCta}
                </span>
              </div>
            </div>
          </div>
          {dragOverTarget === 'HERO' && (
            <div className="absolute inset-0 bg-black/75 flex items-center justify-center z-10">
              <span className="border border-white px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.12em] text-white">
                DROP IMAGE TO CROP &amp; REPLACE HERO
              </span>
            </div>
          )}
        </label>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block font-mono text-[10px] uppercase mb-1">Hero Headline</label>
            <input
              required
              value={heroHeadline}
              onChange={(e) => setHeroHeadline(e.target.value)}
              className="w-full border border-black px-3 py-2 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase mb-1">Hero Subheadline</label>
            <input
              value={heroSubheadline}
              onChange={(e) => setHeroSubheadline(e.target.value)}
              className="w-full border border-black px-3 py-2 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase mb-1">Primary CTA Label</label>
            <input
              value={heroPrimaryCta}
              onChange={(e) => setHeroPrimaryCta(e.target.value)}
              className="w-full border border-black px-3 py-2 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase mb-1">Image URL</label>
            <input
              required
              value={heroImageUrl}
              onChange={(e) => setHeroImageUrl(e.target.value)}
              className="w-full border border-black px-3 py-2 text-xs font-mono"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingHero || uploading !== null}
            className="bg-black text-white px-6 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#222222] disabled:opacity-50 cursor-pointer"
          >
            {savingHero ? 'SAVING...' : 'SAVE HERO BANNER'}
          </button>
        </div>
      </form>

      {/* ORIGIN STORY SECTION CMS + LIVE PREVIEW */}
      <form onSubmit={handleSaveOrigin} className="border border-black bg-white p-6 space-y-5">
        {renderSectionFeedback('ORIGIN')}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E0E0E0] pb-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#555555]">
              HOMEPAGE ORIGIN STORY // 16:10
            </p>
            <h3 className="text-lg font-black uppercase tracking-[-0.02em] mt-0.5">
              LA GI FISHING HARBOR STORY VISUAL
            </h3>
          </div>
          <label className="inline-flex items-center gap-2 bg-black text-white px-4 py-2 font-mono text-xs font-bold uppercase tracking-[0.06em] hover:bg-[#222222] cursor-pointer">
            <Upload size={14} aria-hidden="true" />
            <span>{uploading === 'ORIGIN' ? 'UPLOADING...' : 'CHOOSE & CROP STORY IMAGE'}</span>
            <input
              type="file"
              accept="image/*"
              disabled={uploading !== null}
              onChange={(e) => handleFileSelect('ORIGIN', e)}
              className="hidden"
            />
          </label>
        </div>

        {/* Live Homepage Origin Story Preview (Drag & Drop or Click to Change) */}
        <div className="border border-black bg-[#EAE8E1] p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <label
            onDragOver={(e) => handleDragOver('ORIGIN', e)}
            onDragLeave={(e) => handleDragLeave('ORIGIN', e)}
            onDrop={(e) => handleDrop('ORIGIN', e)}
            className={`group lg:col-span-7 block relative border bg-[#F4F3EF] overflow-hidden cursor-pointer aspect-[16/10] transition-all ${
              dragOverTarget === 'ORIGIN'
                ? 'border-2 border-dashed border-[#9E3E24] ring-4 ring-[#9E3E24]/25'
                : 'border-black'
            }`}
          >
            <input
              type="file"
              accept="image/*"
              disabled={uploading !== null}
              onChange={(e) => handleFileSelect('ORIGIN', e)}
              className="hidden"
            />
            {originImageUrl ? (
              <img
                src={originImageUrl}
                alt="Origin story live preview"
                className="w-full h-full object-cover object-[50%_26%]"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center font-mono text-[11px] uppercase text-[#555555]">
                DRAG &amp; DROP STORY IMAGE HERE
              </div>
            )}
            <div className="absolute top-2.5 left-2.5 bg-black/75 text-white px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.08em] opacity-80 group-hover:opacity-100 transition-opacity">
              DRAG &amp; DROP OR CLICK TO CHANGE
            </div>
            <div className="absolute bottom-2.5 left-2.5 bg-[#0E0E0E]/85 text-[#F4F3EF] px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.1em]">
              LA GI, BÌNH THUẬN
            </div>
            {dragOverTarget === 'ORIGIN' && (
              <div className="absolute inset-0 bg-black/75 flex items-center justify-center z-10">
                <span className="border border-white px-4 py-2 font-mono text-xs font-bold uppercase tracking-[0.1em] text-white">
                  DROP IMAGE TO CROP &amp; REPLACE
                </span>
              </div>
            )}
          </label>
          <div className="lg:col-span-5 space-y-3">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#9E3E24]">
              {originSubtitle}
            </p>
            <p className="text-2xl font-black uppercase tracking-[-0.04em] text-[#0E0E0E] leading-[0.96]">
              {originTitle}
            </p>
            <p className="text-xs leading-relaxed text-[#111111]/85">{originContent}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block font-mono text-[10px] uppercase mb-1">Eyebrow Label</label>
            <input
              value={originSubtitle}
              onChange={(e) => setOriginSubtitle(e.target.value)}
              className="w-full border border-black px-3 py-2 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase mb-1">Story Headline</label>
            <input
              required
              value={originTitle}
              onChange={(e) => setOriginTitle(e.target.value)}
              className="w-full border border-black px-3 py-2 text-xs font-mono"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block font-mono text-[10px] uppercase mb-1">Story Body</label>
            <textarea
              rows={3}
              value={originContent}
              onChange={(e) => setOriginContent(e.target.value)}
              className="w-full border border-black px-3 py-2 text-xs"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block font-mono text-[10px] uppercase mb-1">Image URL</label>
            <input
              required
              value={originImageUrl}
              onChange={(e) => setOriginImageUrl(e.target.value)}
              className="w-full border border-black px-3 py-2 text-xs font-mono"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingOrigin || uploading !== null}
            className="bg-black text-white px-6 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#222222] disabled:opacity-50 cursor-pointer"
          >
            {savingOrigin ? 'SAVING...' : 'SAVE ORIGIN STORY'}
          </button>
        </div>
      </form>

      {/* About Us Page CMS Editor (/about) */}
      </>
      )}

      {section === 'ABOUT' && (
      <form onSubmit={handleSaveAbout} className="border border-black bg-white p-6 space-y-5">
        {renderSectionFeedback('ABOUT')}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5E5E0] pb-3">
          <div>
            <h3 className="font-mono text-xs font-bold uppercase tracking-[0.12em]">
              ABOUT US PAGE (/about)
            </h3>
            <p className="text-xs text-[#666666] mt-0.5">
              Edit the About Us hero campaign banner, 50/50 split story photo, and brand story copy. Separate paragraphs with a blank line.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex border border-black">
              <button
                type="button"
                onClick={() => setAboutLangTab('en')}
                className={`px-3 py-1.5 font-mono text-[10px] font-bold uppercase cursor-pointer transition-colors ${
                  aboutLangTab === 'en'
                    ? 'bg-black text-white'
                    : 'bg-white text-black hover:bg-[#F4F3EF]'
                }`}
              >
                EDIT EN
              </button>
              <button
                type="button"
                onClick={() => setAboutLangTab('vi')}
                className={`px-3 py-1.5 font-mono text-[10px] font-bold uppercase cursor-pointer transition-colors ${
                  aboutLangTab === 'vi'
                    ? 'bg-black text-white'
                    : 'bg-white text-black hover:bg-[#F4F3EF]'
                }`}
              >
                EDIT VI
              </button>
            </div>
            <button
              type="button"
              onClick={() => applyAboutPreset(aboutLangTab)}
              className="border border-black px-3 py-1.5 font-mono text-[10px] font-bold uppercase hover:bg-black hover:text-white transition-colors cursor-pointer"
            >
              RESET {aboutLangTab.toUpperCase()} PRESET
            </button>
          </div>
        </div>

        {/* About Hero Block */}
        <div className="space-y-3 border-b border-[#E5E5E0] pb-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-[11px] font-bold uppercase tracking-[0.08em]">
              1. ABOUT HERO BANNER (16:9)
            </span>
            <label className="inline-flex items-center gap-2 border border-black px-3 py-1.5 font-mono text-[11px] font-bold uppercase hover:bg-black hover:text-white transition-colors cursor-pointer">
              <Upload size={13} aria-hidden="true" />
              <span>{uploading === 'ABOUT_HERO' ? 'UPLOADING...' : 'UPLOAD & CROP HERO'}</span>
              <input
                type="file"
                accept="image/*"
                disabled={uploading !== null}
                onChange={(e) => handleFileSelect('ABOUT_HERO', e)}
                className="hidden"
              />
            </label>
          </div>

          <label
            onDragOver={(e) => handleDragOver('ABOUT_HERO', e)}
            onDragLeave={(e) => handleDragLeave('ABOUT_HERO', e)}
            onDrop={(e) => handleDrop('ABOUT_HERO', e)}
            className={`group block relative w-full aspect-[16/6] bg-[#1C1B1B] overflow-hidden border cursor-pointer transition-all ${
              dragOverTarget === 'ABOUT_HERO'
                ? 'border-2 border-dashed border-[#9E3E24] ring-4 ring-[#9E3E24]/25'
                : 'border-[#E5E5E0]'
            }`}
          >
            <input
              type="file"
              accept="image/*"
              disabled={uploading !== null}
              onChange={(e) => handleFileSelect('ABOUT_HERO', e)}
              className="hidden"
            />
            {aboutHeroImageUrl && (
              <img
                src={aboutHeroImageUrl}
                alt="About Us hero preview"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            )}
            <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center px-4 text-center gap-1">
              <p className="text-xl uppercase tracking-[0.12em] text-white">
                {aboutLangTab === 'vi' ? aboutHeroTitleVi : aboutHeroTitle}
              </p>
              <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-white/90">
                {aboutLangTab === 'vi' ? aboutHeroSubtitleVi : aboutHeroSubtitle}
              </p>
              <span className="mt-2 bg-black/75 text-white px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.08em] opacity-80 group-hover:opacity-100 transition-opacity">
                DRAG &amp; DROP IMAGE OR CLICK TO CHANGE
              </span>
            </div>
            {dragOverTarget === 'ABOUT_HERO' && (
              <div className="absolute inset-0 bg-black/75 flex items-center justify-center z-10">
                <span className="border border-white px-4 py-2 font-mono text-xs font-bold uppercase tracking-[0.1em] text-white">
                  DROP IMAGE TO CROP &amp; REPLACE
                </span>
              </div>
            )}
          </label>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block font-mono text-[10px] uppercase mb-1">
                Hero Title ({aboutLangTab.toUpperCase()})
              </label>
              <input
                required
                value={aboutLangTab === 'vi' ? aboutHeroTitleVi : aboutHeroTitle}
                onChange={(e) =>
                  aboutLangTab === 'vi'
                    ? setAboutHeroTitleVi(e.target.value)
                    : setAboutHeroTitle(e.target.value)
                }
                className="w-full border border-black px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase mb-1">
                Hero Subtitle ({aboutLangTab.toUpperCase()})
              </label>
              <input
                required
                value={aboutLangTab === 'vi' ? aboutHeroSubtitleVi : aboutHeroSubtitle}
                onChange={(e) =>
                  aboutLangTab === 'vi'
                    ? setAboutHeroSubtitleVi(e.target.value)
                    : setAboutHeroSubtitle(e.target.value)
                }
                className="w-full border border-black px-3 py-2 text-xs font-mono"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block font-mono text-[10px] uppercase mb-1">
                About Hero Image URL (optional)
              </label>
              <input
                value={aboutHeroImageUrl}
                onChange={(e) => setAboutHeroImageUrl(e.target.value)}
                placeholder="Upload via Cloudinary or paste image URL"
                className="w-full border border-black px-3 py-2 text-xs font-mono"
              />
            </div>
          </div>
        </div>

        {/* About Split Story Block */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-[11px] font-bold uppercase tracking-[0.08em]">
              2. SPLIT STORY PHOTO &amp; COPY (4:3)
            </span>
            <label className="inline-flex items-center gap-2 border border-black px-3 py-1.5 font-mono text-[11px] font-bold uppercase hover:bg-black hover:text-white transition-colors cursor-pointer">
              <Upload size={13} aria-hidden="true" />
              <span>{uploading === 'ABOUT_STORY' ? 'UPLOADING...' : 'UPLOAD & CROP PHOTO'}</span>
              <input
                type="file"
                accept="image/*"
                disabled={uploading !== null}
                onChange={(e) => handleFileSelect('ABOUT_STORY', e)}
                className="hidden"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
            <label
              onDragOver={(e) => handleDragOver('ABOUT_STORY', e)}
              onDragLeave={(e) => handleDragLeave('ABOUT_STORY', e)}
              onDrop={(e) => handleDrop('ABOUT_STORY', e)}
              className={`group md:col-span-4 relative aspect-[4/3] bg-[#EAE8E1] overflow-hidden border flex items-center justify-center cursor-pointer transition-all ${
                dragOverTarget === 'ABOUT_STORY'
                  ? 'border-2 border-dashed border-[#9E3E24] ring-4 ring-[#9E3E24]/25'
                  : 'border-[#E5E5E0]'
              }`}
            >
              <input
                type="file"
                accept="image/*"
                disabled={uploading !== null}
                onChange={(e) => handleFileSelect('ABOUT_STORY', e)}
                className="hidden"
              />
              {aboutStoryImageUrl ? (
                <img
                  src={aboutStoryImageUrl}
                  alt="About Us story preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-mono text-[10px] uppercase text-[#666666] px-3 text-center">
                  DRAG &amp; DROP OR CLICK TO UPLOAD
                </span>
              )}
              {aboutStoryImageUrl && (
                <span className="absolute bottom-2 left-2 right-2 bg-black/75 text-white px-2 py-1 text-center font-mono text-[9px] uppercase tracking-[0.06em] opacity-0 group-hover:opacity-100 transition-opacity">
                  DRAG &amp; DROP OR CLICK TO CHANGE
                </span>
              )}
              {dragOverTarget === 'ABOUT_STORY' && (
                <div className="absolute inset-0 bg-black/75 flex items-center justify-center z-10 px-2 text-center">
                  <span className="border border-white px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-white">
                    DROP TO CROP &amp; REPLACE
                  </span>
                </div>
              )}
            </label>
            <div className="md:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block font-mono text-[10px] uppercase mb-1">
                  Eyebrow Label ({aboutLangTab.toUpperCase()})
                </label>
                <input
                  value={aboutLangTab === 'vi' ? aboutStoryEyebrowVi : aboutStoryEyebrow}
                  onChange={(e) =>
                    aboutLangTab === 'vi'
                      ? setAboutStoryEyebrowVi(e.target.value)
                      : setAboutStoryEyebrow(e.target.value)
                  }
                  className="w-full border border-black px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase mb-1">
                  Signature ({aboutLangTab.toUpperCase()})
                </label>
                <input
                  value={aboutLangTab === 'vi' ? aboutStorySignatureVi : aboutStorySignature}
                  onChange={(e) =>
                    aboutLangTab === 'vi'
                      ? setAboutStorySignatureVi(e.target.value)
                      : setAboutStorySignature(e.target.value)
                  }
                  className="w-full border border-black px-3 py-2 text-xs font-mono"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block font-mono text-[10px] uppercase mb-1">
                  Story Paragraphs ({aboutLangTab.toUpperCase()} — blank line between paragraphs)
                </label>
                <textarea
                  rows={6}
                  required
                  value={aboutLangTab === 'vi' ? aboutStoryContentVi : aboutStoryContent}
                  onChange={(e) =>
                    aboutLangTab === 'vi'
                      ? setAboutStoryContentVi(e.target.value)
                      : setAboutStoryContent(e.target.value)
                  }
                  className="w-full border border-black px-3 py-2 text-xs font-mono leading-relaxed"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block font-mono text-[10px] uppercase mb-1">
                  Story Image URL (optional)
                </label>
                <input
                  value={aboutStoryImageUrl}
                  onChange={(e) => setAboutStoryImageUrl(e.target.value)}
                  placeholder="Upload via Cloudinary or paste image URL"
                  className="w-full border border-black px-3 py-2 text-xs font-mono"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingAbout || uploading !== null}
            className="bg-black text-white px-6 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#222222] disabled:opacity-50 cursor-pointer"
          >
            {savingAbout ? 'SAVING...' : 'SAVE ABOUT US PAGE'}
          </button>
        </div>
      </form>
      )}

      {/* Contact & Operating Info Strip (Storefront Footer) */}
      {section === 'FOOTER' && (
      <>
      <form
        onSubmit={async (e: FormEvent) => {
          e.preventDefault();
          setSavingContact(true);
          clearFeedback();
          try {
            await cmsService.updateSettings({
              brand_locations: contactLocation.trim(),
              contact_hotline: contactHotline.trim(),
              operating_hours: contactHours.trim(),
              contact_email: contactEmail.trim(),
            });
            await onRefresh();
            showNotice(
              'CONTACT',
              'Contact & operating info saved and published to storefront footer.'
            );
          } catch (err) {
            showError('CONTACT', extractErr(err, 'Failed to save contact & operating info.'));
          } finally {
            setSavingContact(false);
          }
        }}
        className="border border-black bg-white p-6 space-y-4"
      >
        {renderSectionFeedback('CONTACT')}
        <div className="border-b border-[#E5E5E0] pb-3">
          <h3 className="font-mono text-xs font-bold uppercase tracking-[0.12em]">
            CONTACT &amp; OPERATING INFO (FOOTER)
          </h3>
          <p className="text-xs text-[#666666] mt-0.5">
            Edit the location, hotline/Zalo, operating hours, and email displayed in the storefront footer strip. Leave any field blank to hide it.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block font-mono text-[10px] uppercase mb-1">Location</label>
            <input
              value={contactLocation}
              onChange={(e) => setContactLocation(e.target.value)}
              placeholder="TP. HỒ CHÍ MINH, VIỆT NAM"
              className="w-full border border-black px-3 py-2 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase mb-1">Hotline / Zalo</label>
            <input
              value={contactHotline}
              onChange={(e) => setContactHotline(e.target.value)}
              placeholder="HOTLINE / ZALO: 0356 074 280"
              className="w-full border border-black px-3 py-2 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase mb-1">Operating Hours</label>
            <input
              value={contactHours}
              onChange={(e) => setContactHours(e.target.value)}
              placeholder="09:00 – 21:00 DAILY"
              className="w-full border border-black px-3 py-2 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase mb-1">Contact Email</label>
            <input
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="Optional contact email"
              className="w-full border border-black px-3 py-2 text-xs font-mono"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={savingContact}
            className="bg-black text-white px-6 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#222222] disabled:opacity-50 cursor-pointer"
          >
            {savingContact ? 'SAVING...' : 'SAVE CONTACT INFO'}
          </button>
        </div>
      </form>

      {/* Social Media Links (Storefront Footer) */}
      <form
        onSubmit={async (e: FormEvent) => {
          e.preventDefault();
          setSavingSocials(true);
          clearFeedback();
          try {
            await cmsService.updateSettings({
              [SOCIAL_LINKS_SETTING_KEY]: serializeSocialLinks(socialLinks),
            });
            await onRefresh();
            showNotice('SOCIALS', 'Social media links saved and published to storefront footer.');
          } catch (err) {
            showError('SOCIALS', extractErr(err, 'Failed to save social media links'));
          } finally {
            setSavingSocials(false);
          }
        }}
        className="border border-black bg-white p-6 space-y-4"
      >
        {renderSectionFeedback('SOCIALS')}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E5E0] pb-3">
          <div>
            <h3 className="font-mono text-xs font-bold uppercase tracking-[0.12em]">
              SOCIAL MEDIA LINKS (FOOTER)
            </h3>
            <p className="text-xs text-[#666666] mt-0.5">
              Only the channels listed here appear in the storefront footer. Add TikTok, Facebook, or Shopee Mall whenever ready.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setSocialLinks((prev) => [...prev, { label: '', url: '' }])
            }
            className="inline-flex items-center gap-1.5 border border-black px-3 py-1.5 font-mono text-[11px] font-bold uppercase hover:bg-black hover:text-white transition-colors cursor-pointer"
          >
            <Plus size={13} aria-hidden="true" />
            ADD SOCIAL
          </button>
        </div>

        {socialLinks.length === 0 ? (
          <p className="font-mono text-xs text-[#666666] py-2">
            No social links configured. Click &ldquo;ADD SOCIAL&rdquo; to add Instagram, TikTok, etc.
          </p>
        ) : (
          <div className="space-y-3">
            {socialLinks.map((link, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 md:grid-cols-[180px_1fr_auto] gap-3 items-end"
              >
                <div>
                  <label className="block font-mono text-[10px] uppercase mb-1">
                    Label
                  </label>
                  <input
                    required
                    placeholder="INSTAGRAM"
                    value={link.label}
                    onChange={(e) =>
                      setSocialLinks((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, label: e.target.value } : item
                        )
                      )
                    }
                    className="w-full border border-black px-3 py-2 text-xs font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase mb-1">
                    Profile URL
                  </label>
                  <input
                    required
                    type="url"
                    placeholder="https://www.instagram.com/lagiism.official"
                    value={link.url}
                    onChange={(e) =>
                      setSocialLinks((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, url: e.target.value } : item
                        )
                      )
                    }
                    className="w-full border border-black px-3 py-2 text-xs font-mono"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setSocialLinks((prev) => prev.filter((_, i) => i !== idx))
                  }
                  aria-label={`Remove ${link.label || 'social link'}`}
                  className="h-[34px] px-3 border border-black text-[#9E3E24] hover:bg-[#9E3E24] hover:text-white transition-colors cursor-pointer inline-flex items-center justify-center"
                >
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={savingSocials}
            className="bg-black text-white px-6 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#222222] disabled:opacity-50 cursor-pointer"
          >
            {savingSocials ? 'SAVING...' : 'SAVE SOCIAL LINKS'}
          </button>
        </div>
      </form>

      {/* Size Guides CMS Editor (Product Detail Page) */}
      </>
      )}

      {section === 'SIZE_GUIDES' && (
      <form
        onSubmit={async (e: FormEvent) => {
          e.preventDefault();
          setSavingSizeGuides(true);
          clearFeedback();
          try {
            await cmsService.updateSettings({
              [SIZE_GUIDES_SETTING_KEY]: serializeSizeGuides(sizeGuides),
            });
            await onRefresh();
            showNotice('SIZE_GUIDES', 'Size guides saved and published to Product Detail pages.');
          } catch (err) {
            showError('SIZE_GUIDES', extractErr(err, 'Failed to save size guides.'));
          } finally {
            setSavingSizeGuides(false);
          }
        }}
        className="border border-black bg-white p-6 space-y-5"
      >
        {renderSectionFeedback('SIZE_GUIDES')}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E5E0] pb-3">
          <div>
            <h3 className="font-mono text-xs font-bold uppercase tracking-[0.12em]">
              SIZE GUIDES (PRODUCT DETAIL)
            </h3>
            <p className="text-xs text-[#666666] mt-0.5">
              Create custom size charts per category code (e.g. TEES, DENIM). Categories without a guide will not show a Size Guide button on the storefront.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setSizeGuides((prev) => [
                ...prev,
                {
                  categoryCode: '',
                  title: '',
                  columns: ['SIZE', 'CHEST', 'LENGTH', 'FIT GUIDE'],
                  rows: [['1', '', '', '']],
                  note: '',
                },
              ])
            }
            className="inline-flex items-center gap-1.5 border border-black px-3 py-1.5 font-mono text-[11px] font-bold uppercase hover:bg-black hover:text-white transition-colors cursor-pointer"
          >
            <Plus size={13} aria-hidden="true" />
            ADD SIZE GUIDE
          </button>
        </div>

        {sizeGuides.length === 0 ? (
          <p className="font-mono text-xs text-[#666666] py-2">
            No size guides created yet. Click &ldquo;ADD SIZE GUIDE&rdquo; to create one for a category.
          </p>
        ) : (
          <div className="space-y-6">
            {sizeGuides.map((guide, gIdx) => (
              <div key={gIdx} className="border border-[#D4D2CA] p-4 space-y-4 bg-[#FAF9F6]">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 flex-1 min-w-[260px]">
                    <div>
                      <label className="block font-mono text-[10px] uppercase mb-1">
                        Category Code (matches Catalog Category)
                      </label>
                      <input
                        required
                        placeholder="TEES"
                        value={guide.categoryCode}
                        onChange={(e) =>
                          setSizeGuides((prev) =>
                            prev.map((item, idx) =>
                              idx === gIdx
                                ? { ...item, categoryCode: e.target.value.toUpperCase() }
                                : item
                            )
                          )
                        }
                        className="w-full border border-black bg-white px-3 py-2 text-xs font-mono uppercase"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[10px] uppercase mb-1">
                        Chart Title
                      </label>
                      <input
                        placeholder="BOXY TEE MEASUREMENTS (CM)"
                        value={guide.title}
                        onChange={(e) =>
                          setSizeGuides((prev) =>
                            prev.map((item, idx) =>
                              idx === gIdx ? { ...item, title: e.target.value } : item
                            )
                          )
                        }
                        className="w-full border border-black bg-white px-3 py-2 text-xs font-mono"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setSizeGuides((prev) => prev.filter((_, idx) => idx !== gIdx))
                    }
                    aria-label="Remove size guide"
                    className="h-[34px] px-3 border border-black bg-white text-[#9E3E24] hover:bg-[#9E3E24] hover:text-white transition-colors cursor-pointer inline-flex items-center gap-1 font-mono text-[10px] uppercase"
                  >
                    <Trash2 size={13} aria-hidden="true" />
                    REMOVE
                  </button>
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase mb-1">
                    Column Headers (comma-separated)
                  </label>
                  <input
                    required
                    value={guide.columns.join(', ')}
                    onChange={(e) => {
                      const nextCols = e.target.value.split(',').map((c) => c.trimStart());
                      setSizeGuides((prev) =>
                        prev.map((item, idx) =>
                          idx === gIdx
                            ? {
                                ...item,
                                columns: nextCols,
                                rows: item.rows.map((r) =>
                                  nextCols.map((_, cIdx) => r[cIdx] ?? '')
                                ),
                              }
                            : item
                        )
                      );
                    }}
                    placeholder="SIZE, CHEST, LENGTH, SHOULDER, FIT GUIDE"
                    className="w-full border border-black bg-white px-3 py-2 text-xs font-mono uppercase"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase text-[#555555]">
                      Measurement Rows
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setSizeGuides((prev) =>
                          prev.map((item, idx) =>
                            idx === gIdx
                              ? {
                                  ...item,
                                  rows: [...item.rows, item.columns.map(() => '')],
                                }
                              : item
                          )
                        )
                      }
                      className="inline-flex items-center gap-1 border border-black bg-white px-2.5 py-1 font-mono text-[10px] uppercase hover:bg-black hover:text-white transition-colors cursor-pointer"
                    >
                      <Plus size={11} aria-hidden="true" />
                      ADD ROW
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-xs font-mono">
                      <thead>
                        <tr>
                          {guide.columns.map((col, cIdx) => (
                            <th
                              key={cIdx}
                              className="text-left text-[10px] uppercase text-[#555555] pb-1.5 pr-2 font-normal"
                            >
                              {col || `COL ${cIdx + 1}`}
                            </th>
                          ))}
                          <th className="w-8" />
                        </tr>
                      </thead>
                      <tbody>
                        {guide.rows.map((row, rIdx) => (
                          <tr key={rIdx}>
                            {guide.columns.map((_, cIdx) => (
                              <td key={cIdx} className="pr-2 pb-1.5">
                                <input
                                  value={row[cIdx] ?? ''}
                                  onChange={(e) =>
                                    setSizeGuides((prev) =>
                                      prev.map((item, idx) =>
                                        idx === gIdx
                                          ? {
                                              ...item,
                                              rows: item.rows.map((r, ri) =>
                                                ri === rIdx
                                                  ? item.columns.map((__, ci) =>
                                                      ci === cIdx ? e.target.value : (r[ci] ?? '')
                                                    )
                                                  : r
                                              ),
                                            }
                                          : item
                                      )
                                    )
                                  }
                                  className="w-full min-w-[72px] border border-[#CCCCCC] bg-white px-2 py-1.5 text-xs font-mono focus:border-black focus:outline-none"
                                />
                              </td>
                            ))}
                            <td className="pb-1.5 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  setSizeGuides((prev) =>
                                    prev.map((item, idx) =>
                                      idx === gIdx
                                        ? {
                                            ...item,
                                            rows: item.rows.filter((_, ri) => ri !== rIdx),
                                          }
                                        : item
                                    )
                                  )
                                }
                                aria-label="Remove row"
                                className="p-1.5 text-[#9E3E24] hover:bg-[#9E3E24] hover:text-white transition-colors cursor-pointer"
                              >
                                <X size={12} aria-hidden="true" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase mb-1">
                    Footer Note (optional)
                  </label>
                  <input
                    placeholder="* Tolerance ±1–2 cm due to artisanal wash & distressing."
                    value={guide.note || ''}
                    onChange={(e) =>
                      setSizeGuides((prev) =>
                        prev.map((item, idx) =>
                          idx === gIdx ? { ...item, note: e.target.value } : item
                        )
                      )
                    }
                    className="w-full border border-black bg-white px-3 py-2 text-xs font-mono"
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={savingSizeGuides}
            className="bg-black text-white px-6 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#222222] disabled:opacity-50 cursor-pointer"
          >
            {savingSizeGuides ? 'SAVING...' : 'SAVE SIZE GUIDES'}
          </button>
        </div>
      </form>
      )}

      {/* Interactive Crop Modal */}
      <ImageCropModal
        file={pendingFile}
        aspectRatio={
          cropTarget === 'HERO' || cropTarget === 'ABOUT_HERO'
            ? 16 / 9
            : cropTarget === 'ABOUT_STORY'
              ? 4 / 3
              : 16 / 10
        }
        aspectLabel={
          cropTarget === 'HERO'
            ? 'HERO BANNER (16:9)'
            : cropTarget === 'ABOUT_HERO'
              ? 'ABOUT US HERO BANNER (16:9)'
              : cropTarget === 'ABOUT_STORY'
                ? 'ABOUT US STORY PHOTO (4:3)'
                : 'ORIGIN STORY (16:10)'
        }
        outputWidth={cropTarget === 'HERO' || cropTarget === 'ABOUT_HERO' ? 1920 : 1600}
        previewOverlay={
          cropTarget === 'HERO'
            ? {
                eyebrow: heroSubheadline,
                headline: heroHeadline,
                badge: `${BRAND_INFO.established} | ${BRAND_INFO.locations}`,
              }
            : cropTarget === 'ABOUT_HERO'
              ? {
                  eyebrow: aboutHeroSubtitle,
                  headline: aboutHeroTitle,
                }
              : {
                  badge: 'LA GI, BÌNH THUẬN',
                }
        }
        onCancel={() => {
          setPendingFile(null);
          setCropTarget(null);
        }}
        onConfirm={handleCroppedUpload}
      />
    </div>
  );
}
