import React from 'react';
import { BRAND_INFO } from '../../../data/catalog';
import { CmsSectionDto } from '../../../types/api';
import { ActiveView } from '../../../types/store';

export const ABOUT_HERO_SECTION_KEY = 'about_hero';
export const ABOUT_STORY_SECTION_KEY = 'about_manifesto';

export const DEFAULT_ABOUT_HERO = {
  title: BRAND_INFO.name,
  subtitle: 'Raw Street Culture From Coastal Town To The World',
  imageUrl: BRAND_INFO.heroImage,
};

export const DEFAULT_ABOUT_STORY = {
  eyebrow: `BORN FROM THE COAST. BUILT FOR THE STREETS. // ${BRAND_INFO.established}`,
  signature: 'LAGIISM',
  imageUrl: '/images/editorial-lagi-harbor.jpg',
  content: [
    'Founded in 2026, LAGIISM is a streetwear label rooted in the coastal town of La Gi, Bình Thuận, and shaped by the raw energy of Ho Chi Minh City’s street culture.',
    'We were born to serve a pure passion for the streets—expressing it through visuals, sound, and clothing. Every piece is built from scratch, merging bold silhouettes with hands-on artisanal treatments like sun-faded enzyme washes and raw hand-distressing, so no two items are ever identical.',
    'LAGIISM isn’t about mass production; it’s about wearable artifacts built with grit, texture, and coastal heritage.',
    'If you’re on the same wavelength, pull up and rock with LAGIISM—where we keep it real, rep our roots, and celebrate raw street culture.',
  ].join('\n\n'),
};

interface AboutViewProps {
  sections?: CmsSectionDto[];
  onNavigate: (view: ActiveView, anchor?: string) => void;
}

export const AboutView: React.FC<AboutViewProps> = ({ sections = [], onNavigate }) => {
  const heroSection = sections.find((s) => s.sectionKey === ABOUT_HERO_SECTION_KEY);
  const storySection = sections.find((s) => s.sectionKey === ABOUT_STORY_SECTION_KEY);

  const heroTitle = heroSection?.title?.trim() || DEFAULT_ABOUT_HERO.title;
  const heroSubtitle = heroSection?.subtitle?.trim() || DEFAULT_ABOUT_HERO.subtitle;
  const heroImageUrl = heroSection?.imageUrl?.trim() || DEFAULT_ABOUT_HERO.imageUrl;

  const storyEyebrow = storySection?.subtitle?.trim() || DEFAULT_ABOUT_STORY.eyebrow;
  const storySignature = storySection?.title?.trim() || DEFAULT_ABOUT_STORY.signature;
  const storyImageUrl = storySection?.imageUrl?.trim() || DEFAULT_ABOUT_STORY.imageUrl;
  const rawContent = storySection?.content?.trim() || DEFAULT_ABOUT_STORY.content;
  const paragraphs = rawContent
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="w-full pt-14 bg-[#F4F3EF] text-[#111111] border-0 rounded-none">
      {/* 1. Full-Bleed Hero Campaign Banner */}
      <section className="relative w-full overflow-hidden bg-[#1C1B1B] border-0 rounded-none">
        <img
          src={heroImageUrl}
          alt={`${heroTitle} coastal streetwear campaign`}
          referrerPolicy="no-referrer"
          className="w-full min-h-[460px] lg:min-h-[600px] max-h-[720px] object-cover object-center block"
        />
        <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center px-6 text-center gap-3">
          <h1 className="text-3xl md:text-5xl font-normal uppercase tracking-[0.12em] text-white text-balance">
            {heroTitle}
          </h1>
          <p className="font-mono text-xs md:text-sm font-normal uppercase tracking-[0.12em] text-white/90 text-balance max-w-2xl">
            {heroSubtitle}
          </p>
        </div>
      </section>

      {/* 2. Full-Screen Borderless 50/50 Split Story */}
      <section className="w-full my-6 md:my-8 bg-[#F4F3EF] border-0 rounded-none">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 items-center gap-0">
          {/* Left Full-Bleed Media Column */}
          <div className="lg:col-span-6 w-full h-full bg-[#EAE8E1]">
            <img
              src={storyImageUrl}
              alt="LAGIISM story visual"
              referrerPolicy="no-referrer"
              className="w-full h-full min-h-[360px] lg:min-h-[540px] object-cover block"
            />
          </div>

          {/* Right Editorial Copy Column */}
          <div className="lg:col-span-6 px-6 py-12 md:px-14 md:py-16 flex flex-col items-start gap-6 bg-[#F4F3EF]">
            <div className="flex flex-col gap-4 max-w-prose">
              <p className="font-mono text-[11px] font-normal uppercase tracking-[0.1em] text-[#555555]">
                {storyEyebrow}
              </p>

              {paragraphs.map((paragraph, idx) => (
                <p
                  key={idx}
                  className="font-mono text-xs md:text-[13px] font-normal leading-relaxed text-[#111111] whitespace-pre-line"
                >
                  {paragraph}
                </p>
              ))}

              <p className="font-mono text-xs font-normal uppercase tracking-[0.12em] text-[#111111] pt-1">
                {storySignature}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('SHOP_ALL')}
              className="inline-flex items-center justify-center border-0 rounded-none bg-white px-8 py-3.5 font-mono text-xs font-normal uppercase tracking-[0.1em] text-[#111111] hover:bg-[#111111] hover:text-white transition-colors cursor-pointer"
            >
              SHOP NOW
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
