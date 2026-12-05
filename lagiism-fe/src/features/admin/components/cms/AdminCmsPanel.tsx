import axios from 'axios';
import { Crop, Eye, EyeOff, Plus, Trash2, Upload, X } from 'lucide-react';
import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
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
  ABOUT_HERO_SECTION_KEY,
  ABOUT_STORY_SECTION_KEY,
  DEFAULT_ABOUT_HERO,
  DEFAULT_ABOUT_STORY,
} from '../../../about/components/AboutView';
import { ImageCropModal } from './ImageCropModal';

interface AdminCmsPanelProps {
  homepage: HomepageAggregateDto | null;
  onRefresh: () => Promise<void>;
}

const ORIGIN_STORY_KEY = 'origin-story';
const LEGACY_HERO_IMAGE = '/src/assets/images/hero_campaign_lagi_1795607741441.jpg';

function resolveHeroImage(url?: string): string {
  if (!url || url === LEGACY_HERO_IMAGE) return BRAND_INFO.heroImage;
  return url;
}

const DEFAULT_ORIGIN_STORY = {
  subtitle: 'ORIGIN STORY // LAGI, BÌNH THUẬN',
  title: 'BORN FROM THE FISHING HARBOR OF LAGI',
  content:
    'Drop 01 traces why LAGIISM was created—shaped by the wooden fishing boats, salt-weathered hulls, and coastal harbor of LAGI, Bình Thuận, carrying the grit of a working seaside town into everyday streetwear.',
  imageUrl: '/images/editorial-lagi-harbor.jpg',
};

export function AdminCmsPanel({ homepage, onRefresh }: AdminCmsPanelProps) {
  const existingOrigin = homepage?.sections.find((s) => s.sectionKey === ORIGIN_STORY_KEY);
  const existingAboutHero = homepage?.sections.find((s) => s.sectionKey === ABOUT_HERO_SECTION_KEY);
  const existingAboutStory = homepage?.sections.find((s) => s.sectionKey === ABOUT_STORY_SECTION_KEY);

  // Hero Banner Form State
  const [heroHeadline, setHeroHeadline] = useState(
    homepage?.hero?.headline || 'LAGIISM // DROP 01'
  );
  const [heroSubheadline, setHeroSubheadline] = useState(
    homepage?.hero?.subheadline || `${BRAND_INFO.established} | ${BRAND_INFO.locations}`
  );
  const [heroPrimaryCta, setHeroPrimaryCta] = useState(
    homepage?.hero?.primaryCtaLabel || 'EXPLORE DROP 01'
  );
  const [heroSecondaryCta, setHeroSecondaryCta] = useState(
    homepage?.hero?.secondaryCtaLabel || 'EXPLORE STORY'
  );
  const [heroImageUrl, setHeroImageUrl] = useState(
    resolveHeroImage(homepage?.hero?.imageUrl)
  );
  const [heroImagePublicId, setHeroImagePublicId] = useState(
    homepage?.hero?.imagePublicId || ''
  );

  // Origin Story Form State
  const [originSubtitle, setOriginSubtitle] = useState(
    existingOrigin?.subtitle || DEFAULT_ORIGIN_STORY.subtitle
  );
  const [originTitle, setOriginTitle] = useState(
    existingOrigin?.title || DEFAULT_ORIGIN_STORY.title
  );
  const [originContent, setOriginContent] = useState(
    existingOrigin?.content || DEFAULT_ORIGIN_STORY.content
  );
  const [originImageUrl, setOriginImageUrl] = useState(
    existingOrigin?.imageUrl || DEFAULT_ORIGIN_STORY.imageUrl
  );
  const [originImagePublicId, setOriginImagePublicId] = useState(
    existingOrigin?.imagePublicId || ''
  );

  // About Us Page Form State
  const [aboutHeroTitle, setAboutHeroTitle] = useState(
    existingAboutHero?.title || DEFAULT_ABOUT_HERO.title
  );
  const [aboutHeroSubtitle, setAboutHeroSubtitle] = useState(
    existingAboutHero?.subtitle || DEFAULT_ABOUT_HERO.subtitle
  );
  const [aboutHeroImageUrl, setAboutHeroImageUrl] = useState(
    existingAboutHero?.imageUrl || DEFAULT_ABOUT_HERO.imageUrl
  );
  const [aboutHeroImagePublicId, setAboutHeroImagePublicId] = useState(
    existingAboutHero?.imagePublicId || ''
  );
  const [aboutStoryEyebrow, setAboutStoryEyebrow] = useState(
    existingAboutStory?.subtitle || DEFAULT_ABOUT_STORY.eyebrow
  );
  const [aboutStorySignature, setAboutStorySignature] = useState(
    existingAboutStory?.title || DEFAULT_ABOUT_STORY.signature
  );
  const [aboutStoryContent, setAboutStoryContent] = useState(
    existingAboutStory?.content || DEFAULT_ABOUT_STORY.content
  );
  const [aboutStoryImageUrl, setAboutStoryImageUrl] = useState(
    existingAboutStory?.imageUrl || DEFAULT_ABOUT_STORY.imageUrl
  );
  const [aboutStoryImagePublicId, setAboutStoryImagePublicId] = useState(
    existingAboutStory?.imagePublicId || ''
  );

  // Crop Modal State
  type CmsUploadTarget = 'HERO' | 'ORIGIN' | 'ABOUT_HERO' | 'ABOUT_STORY';
  const [cropTarget, setCropTarget] = useState<CmsUploadTarget | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);

  const [uploading, setUploading] = useState<CmsUploadTarget | null>(null);
  const [savingHero, setSavingHero] = useState(false);
  const [savingOrigin, setSavingOrigin] = useState(false);
  const [savingAbout, setSavingAbout] = useState(false);
  const [savingSocials, setSavingSocials] = useState(false);
  const [socialLinks, setSocialLinks] = useState<SocialLink[]>(() =>
    parseSocialLinks(homepage?.settings)
  );
  const [togglingSectionKey, setTogglingSectionKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const feedbackRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if ((notice || error) && feedbackRef.current) {
      feedbackRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [notice, error]);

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
      setOriginSubtitle(origin.subtitle || DEFAULT_ORIGIN_STORY.subtitle);
      setOriginTitle(origin.title || DEFAULT_ORIGIN_STORY.title);
      setOriginContent(origin.content || DEFAULT_ORIGIN_STORY.content);
      setOriginImageUrl(origin.imageUrl || DEFAULT_ORIGIN_STORY.imageUrl);
      setOriginImagePublicId(origin.imagePublicId || '');
    }
    const aboutHero = homepage.sections.find((s) => s.sectionKey === ABOUT_HERO_SECTION_KEY);
    if (aboutHero) {
      setAboutHeroTitle(aboutHero.title || DEFAULT_ABOUT_HERO.title);
      setAboutHeroSubtitle(aboutHero.subtitle || DEFAULT_ABOUT_HERO.subtitle);
      setAboutHeroImageUrl(aboutHero.imageUrl || DEFAULT_ABOUT_HERO.imageUrl);
      setAboutHeroImagePublicId(aboutHero.imagePublicId || '');
    }
    const aboutStory = homepage.sections.find((s) => s.sectionKey === ABOUT_STORY_SECTION_KEY);
    if (aboutStory) {
      setAboutStoryEyebrow(aboutStory.subtitle || DEFAULT_ABOUT_STORY.eyebrow);
      setAboutStorySignature(aboutStory.title || DEFAULT_ABOUT_STORY.signature);
      setAboutStoryContent(aboutStory.content || DEFAULT_ABOUT_STORY.content);
      setAboutStoryImageUrl(aboutStory.imageUrl || DEFAULT_ABOUT_STORY.imageUrl);
      setAboutStoryImagePublicId(aboutStory.imagePublicId || '');
    }
    setSocialLinks(parseSocialLinks(homepage.settings));
  }, [homepage]);

  const extractErr = (err: unknown, fallback: string) =>
    axios.isAxiosError(err) ? err.response?.data?.message || fallback : fallback;

  const handleFileSelect = (target: CmsUploadTarget, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    setNotice(null);
    setCropTarget(target);
    setPendingFile(file);
  };

  const handleCroppedUpload = async (croppedFile: File) => {
    const target = cropTarget;
    setPendingFile(null);
    setCropTarget(null);
    if (!target) return;

    setUploading(target);
    setError(null);
    setNotice(null);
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
        setNotice('Cropped Hero Banner uploaded. Review the live preview and click SAVE HERO BANNER.');
      } else if (target === 'ORIGIN') {
        setOriginImageUrl(uploaded.secureUrl);
        setOriginImagePublicId(uploaded.publicId);
        setNotice('Cropped Origin Story photo uploaded. Review the live preview and click SAVE ORIGIN STORY.');
      } else if (target === 'ABOUT_HERO') {
        setAboutHeroImageUrl(uploaded.secureUrl);
        setAboutHeroImagePublicId(uploaded.publicId);
        setNotice('Cropped About Us Hero Banner uploaded. Click SAVE ABOUT US PAGE to publish.');
      } else {
        setAboutStoryImageUrl(uploaded.secureUrl);
        setAboutStoryImagePublicId(uploaded.publicId);
        setNotice('Cropped About Us Story photo uploaded. Click SAVE ABOUT US PAGE to publish.');
      }
    } catch (err) {
      setError(extractErr(err, 'Image upload failed (check Cloudinary configuration).'));
    } finally {
      setUploading(null);
    }
  };

  const handleSaveHero = async (e: FormEvent) => {
    e.preventDefault();
    setSavingHero(true);
    setError(null);
    setNotice(null);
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
      setNotice('Hero banner saved and published to the homepage.');
    } catch (err) {
      setError(extractErr(err, 'Failed to save hero banner.'));
    } finally {
      setSavingHero(false);
    }
  };

  const handleSaveOrigin = async (e: FormEvent) => {
    e.preventDefault();
    setSavingOrigin(true);
    setError(null);
    setNotice(null);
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
      setNotice('Origin Story section saved and published to the homepage.');
    } catch (err) {
      setError(extractErr(err, 'Failed to save Origin Story section.'));
    } finally {
      setSavingOrigin(false);
    }
  };

  const handleSaveAbout = async (e: FormEvent) => {
    e.preventDefault();
    setSavingAbout(true);
    setError(null);
    setNotice(null);
    try {
      const heroPayload = {
        sectionKey: ABOUT_HERO_SECTION_KEY,
        title: aboutHeroTitle.trim() || DEFAULT_ABOUT_HERO.title,
        subtitle: aboutHeroSubtitle.trim() || DEFAULT_ABOUT_HERO.subtitle,
        content: '',
        imageUrl: aboutHeroImageUrl.trim() || DEFAULT_ABOUT_HERO.imageUrl,
        imagePublicId: aboutHeroImagePublicId || undefined,
        sortOrder: existingAboutHero?.sortOrder ?? 10,
        active: true,
      };
      if (existingAboutHero?.id) {
        await cmsService.updateSection(existingAboutHero.id, heroPayload);
      } else {
        await cmsService.createSection(heroPayload);
      }

      const storyPayload = {
        sectionKey: ABOUT_STORY_SECTION_KEY,
        title: aboutStorySignature.trim() || DEFAULT_ABOUT_STORY.signature,
        subtitle: aboutStoryEyebrow.trim() || DEFAULT_ABOUT_STORY.eyebrow,
        content: aboutStoryContent.trim() || DEFAULT_ABOUT_STORY.content,
        imageUrl: aboutStoryImageUrl.trim() || DEFAULT_ABOUT_STORY.imageUrl,
        imagePublicId: aboutStoryImagePublicId || undefined,
        sortOrder: existingAboutStory?.sortOrder ?? 11,
        active: true,
      };
      if (existingAboutStory?.id) {
        await cmsService.updateSection(existingAboutStory.id, storyPayload);
      } else {
        await cmsService.createSection(storyPayload);
      }

      await onRefresh();
      setNotice('About Us page hero, story image, and copy saved and published.');
    } catch (err) {
      setError(extractErr(err, 'Failed to save About Us page content.'));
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
    setError(null);
    setNotice(null);
    try {
      const next = !currentValue;
      await cmsService.updateSettings({ [key]: String(next) });
      await onRefresh();
      setNotice(
        key === 'free_shipping_enabled'
          ? next
            ? 'FREE SHIPPING is now ENABLED (0₫ delivery fee on checkout).'
            : 'FREE SHIPPING disabled (standard delivery fees restored).'
          : next
            ? `"${label}" is now VISIBLE on the homepage.`
            : `"${label}" is now HIDDEN from the homepage.`
      );
    } catch (err) {
      setError(extractErr(err, `Failed to update ${label}.`));
    } finally {
      setTogglingSectionKey(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-black pb-3">
        <h2 className="text-2xl font-black uppercase tracking-[-0.03em]">
          HOMEPAGE PICTURE &amp; STORY CMS
        </h2>
        <p className="font-mono text-[11px] text-[#555555] mt-1">
          Choose an image to crop and preview directly in homepage proportions before uploading and publishing.
        </p>
      </div>

      {/* Homepage Section Visibility Controls */}
      <div className="border border-black bg-[#F9F9F9] p-5 space-y-3">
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

      <div ref={feedbackRef} className="scroll-mt-6">
        {notice && (
          <div
            role="status"
            className="border border-black bg-[#F4F4F4] px-4 py-2.5 font-mono text-xs flex items-center justify-between gap-3"
          >
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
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
              onClick={() => setError(null)}
              aria-label="Dismiss error"
              className="p-0.5 hover:opacity-70 cursor-pointer shrink-0"
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* HERO BANNER CMS + LIVE PREVIEW */}
      <form onSubmit={handleSaveHero} className="border border-black bg-white p-6 space-y-5">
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

        {/* Live Homepage Hero Preview */}
        <div className="relative aspect-[16/9] w-full overflow-hidden border border-black bg-[#0E0E0E]">
          {heroImageUrl && (
            <img
              src={heroImageUrl}
              alt="Hero banner live preview"
              className="w-full h-full object-cover object-center"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/10 to-black/85 flex flex-col justify-between p-5 md:p-8">
            <div className="flex justify-end">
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
        </div>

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

        {/* Live Homepage Origin Story Preview */}
        <div className="border border-black bg-[#EAE8E1] p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 relative border border-black bg-[#F4F3EF] overflow-hidden">
            {originImageUrl && (
              <img
                src={originImageUrl}
                alt="Origin story live preview"
                className="w-full aspect-[16/10] object-cover object-[50%_26%]"
              />
            )}
            <div className="absolute bottom-2.5 left-2.5 bg-[#0E0E0E]/85 text-[#F4F3EF] px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.1em]">
              LA GI, BÌNH THUẬN
            </div>
          </div>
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
      <form onSubmit={handleSaveAbout} className="border border-black bg-white p-6 space-y-5">
        <div className="border-b border-[#E5E5E0] pb-3">
          <h3 className="font-mono text-xs font-bold uppercase tracking-[0.12em]">
            ABOUT US PAGE (/about)
          </h3>
          <p className="text-xs text-[#666666] mt-0.5">
            Edit the About Us hero campaign banner, 50/50 split story photo, and brand story copy. Separate paragraphs with a blank line.
          </p>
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

          <div className="relative w-full aspect-[16/6] bg-[#1C1B1B] overflow-hidden border border-[#E5E5E0]">
            <img
              src={aboutHeroImageUrl}
              alt="About Us hero preview"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center px-4 text-center gap-1">
              <p className="text-xl uppercase tracking-[0.12em] text-white">{aboutHeroTitle}</p>
              <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-white/90">
                {aboutHeroSubtitle}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block font-mono text-[10px] uppercase mb-1">Hero Title</label>
              <input
                required
                value={aboutHeroTitle}
                onChange={(e) => setAboutHeroTitle(e.target.value)}
                className="w-full border border-black px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase mb-1">Hero Subtitle</label>
              <input
                required
                value={aboutHeroSubtitle}
                onChange={(e) => setAboutHeroSubtitle(e.target.value)}
                className="w-full border border-black px-3 py-2 text-xs font-mono"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block font-mono text-[10px] uppercase mb-1">About Hero Image URL</label>
              <input
                required
                value={aboutHeroImageUrl}
                onChange={(e) => setAboutHeroImageUrl(e.target.value)}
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
            <div className="md:col-span-4 aspect-[4/3] bg-[#EAE8E1] overflow-hidden border border-[#E5E5E0]">
              <img
                src={aboutStoryImageUrl}
                alt="About Us story preview"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="md:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block font-mono text-[10px] uppercase mb-1">Eyebrow Label</label>
                <input
                  value={aboutStoryEyebrow}
                  onChange={(e) => setAboutStoryEyebrow(e.target.value)}
                  className="w-full border border-black px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase mb-1">Signature</label>
                <input
                  value={aboutStorySignature}
                  onChange={(e) => setAboutStorySignature(e.target.value)}
                  className="w-full border border-black px-3 py-2 text-xs font-mono"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block font-mono text-[10px] uppercase mb-1">
                  Story Paragraphs (blank line between paragraphs)
                </label>
                <textarea
                  rows={6}
                  required
                  value={aboutStoryContent}
                  onChange={(e) => setAboutStoryContent(e.target.value)}
                  className="w-full border border-black px-3 py-2 text-xs font-mono leading-relaxed"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block font-mono text-[10px] uppercase mb-1">Story Image URL</label>
                <input
                  required
                  value={aboutStoryImageUrl}
                  onChange={(e) => setAboutStoryImageUrl(e.target.value)}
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

      {/* Social Media Links (Storefront Footer) */}
      <form
        onSubmit={async (e: FormEvent) => {
          e.preventDefault();
          setSavingSocials(true);
          setError(null);
          setNotice(null);
          try {
            await cmsService.updateSettings({
              [SOCIAL_LINKS_SETTING_KEY]: serializeSocialLinks(socialLinks),
            });
            await onRefresh();
            setNotice('Social media links saved and published to storefront footer.');
          } catch (err) {
            setError(extractErr(err, 'Failed to save social media links'));
          } finally {
            setSavingSocials(false);
          }
        }}
        className="border border-black bg-white p-6 space-y-4"
      >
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
