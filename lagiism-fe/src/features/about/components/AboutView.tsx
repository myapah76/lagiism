import React, { useState } from 'react';
import { CmsSectionDto } from '../../../types/api';
import { ActiveView } from '../../../types/store';

export const ABOUT_HERO_SECTION_KEY = 'about_hero';
export const ABOUT_STORY_SECTION_KEY = 'about_manifesto';
export const ABOUT_HERO_VI_SECTION_KEY = 'about_hero_vi';
export const ABOUT_STORY_VI_SECTION_KEY = 'about_manifesto_vi';

export const APPROVED_ABOUT_PRESETS = {
  en: {
    heroTitle: 'LAGIISM',
    heroSubtitle: 'BORN FROM THE COAST. BUILT FOR THE STREETS.',
    eyebrow: 'BORN FROM THE COAST. BUILT FOR THE STREETS. // EST. 2027',
    signature: 'LAGIISM',
    content: [
      'Founded in 2027, LAGIISM is a streetwear label rooted in the coastal town of La Gi, Bình Thuận, and shaped by the raw energy of Ho Chi Minh City’s street culture.',
      'We were born to serve a pure passion for the streets—expressing it through visuals, sound, and clothing. Every piece is built from scratch, merging bold silhouettes with hands-on artisanal treatments like sun-faded enzyme washes and raw hand-distressing, so no two items are ever identical.',
      'LAGIISM isn’t about mass production; it’s about wearable artifacts built with grit, texture, and coastal heritage.',
      'If you’re on the same wavelength, pull up and rock with LAGIISM—where we keep it real, rep our roots, and celebrate raw street culture.',
    ].join('\n\n'),
  },
  vi: {
    heroTitle: 'LAGIISM',
    heroSubtitle: 'KHỞI NGUỒN TỪ VÙNG BIỂN. ĐỊNH HÌNH TRÊN ĐƯỜNG PHỐ.',
    eyebrow: 'KHỞI NGUỒN TỪ VÙNG BIỂN. ĐỊNH HÌNH TRÊN ĐƯỜNG PHỐ. // EST. 2027',
    signature: 'LAGIISM',
    content: [
      'Ra đời vào năm 2027, LAGIISM là thương hiệu thời trang đường phố mang DNA của thị xã biển La Gi (Bình Thuận), giao thoa cùng nhịp sống gai góc của văn hóa đường phố Sài Gòn.',
      'Chúng tôi sinh ra để phục vụ cho niềm đam mê bất tận với đường phố—thể hiện qua hình ảnh, âm thanh và quần áo. Mỗi thiết kế tại LAGIISM đều được dựng rập độc bản và xử lý thủ công qua các công đoạn wash bạc màu, mài rách bề mặt, tạo nên những sản phẩm mang dấu ấn riêng và không chiếc nào trùng lặp hoàn toàn với chiếc nào.',
      'Không chạy theo sản xuất đại trà, LAGIISM tập trung vào cấu trúc phom dáng, độ lì của chất liệu và chiều sâu của từng chi tiết thủ công.',
      'Nếu anh em cùng tần số, cứ bước vào chơi cùng LAGIISM—nơi tụi mình tôn trọng sự thật chất, anh em và cái tôi đường phố.',
    ].join('\n\n'),
  },
} as const;

interface AboutViewProps {
  sections?: CmsSectionDto[];
  onNavigate: (view: ActiveView, anchor?: string) => void;
}

export const AboutView: React.FC<AboutViewProps> = ({ sections = [], onNavigate }) => {
  const [lang, setLang] = useState<'en' | 'vi'>('en');

  const heroSectionEn = sections.find((s) => s.sectionKey === ABOUT_HERO_SECTION_KEY);
  const storySectionEn = sections.find((s) => s.sectionKey === ABOUT_STORY_SECTION_KEY);
  const heroSectionVi = sections.find((s) => s.sectionKey === ABOUT_HERO_VI_SECTION_KEY);
  const storySectionVi = sections.find((s) => s.sectionKey === ABOUT_STORY_VI_SECTION_KEY);

  const activeHero = lang === 'vi' ? heroSectionVi : heroSectionEn;
  const activeStory = lang === 'vi' ? storySectionVi : storySectionEn;
  const preset = APPROVED_ABOUT_PRESETS[lang];

  const heroTitle = activeHero?.title?.trim() || preset.heroTitle;
  const heroSubtitle = activeHero?.subtitle?.trim() || preset.heroSubtitle;
  const heroImageUrl = heroSectionEn?.imageUrl?.trim() || '';

  const storyEyebrow = activeStory?.subtitle?.trim() || preset.eyebrow;
  const storySignature = activeStory?.title?.trim() || preset.signature;
  const storyImageUrl = storySectionEn?.imageUrl?.trim() || '';
  const rawContent = activeStory?.content?.trim() || preset.content;
  const paragraphs = rawContent
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="w-full pt-14 bg-[#F4F3EF] text-[#111111] border-0 rounded-none">
      {/* 1. Full-Bleed Hero Campaign Banner */}
      <section className="relative w-full overflow-hidden bg-[#1C1B1B] border-0 rounded-none min-h-[360px] lg:min-h-[480px]">
        {heroImageUrl && (
          <img
            src={heroImageUrl}
            alt={`${heroTitle} coastal streetwear campaign`}
            referrerPolicy="no-referrer"
            className="w-full min-h-[460px] lg:min-h-[600px] max-h-[720px] object-cover object-center block"
          />
        )}
        <div
          className={`${
            heroImageUrl ? 'absolute inset-0 bg-black/55' : 'py-28 lg:py-36'
          } flex flex-col items-center justify-center px-6 text-center gap-3`}
        >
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
          {/* Left Full-Bleed Media Column (renders only when uploaded in Admin CMS) */}
          {storyImageUrl && (
            <div className="lg:col-span-6 w-full h-full bg-[#EAE8E1]">
              <img
                src={storyImageUrl}
                alt="LAGIISM story visual"
                referrerPolicy="no-referrer"
                className="w-full h-full min-h-[360px] lg:min-h-[540px] object-cover block"
              />
            </div>
          )}

          {/* Right Editorial Copy Column */}
          <div
            className={`${
              storyImageUrl ? 'lg:col-span-6' : 'lg:col-span-12 max-w-4xl mx-auto'
            } px-6 py-12 md:px-14 md:py-16 flex flex-col items-start gap-6 bg-[#F4F3EF]`}
          >
            <div className="w-full max-w-prose flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-mono text-[11px] font-normal uppercase tracking-[0.1em] text-[#555555]">
                  {storyEyebrow}
                </p>

                {/* Visitor-facing EN / VI Switch */}
                <div
                  role="group"
                  aria-label="About page language"
                  className="inline-flex items-center gap-2 font-mono text-[11px] font-normal uppercase tracking-[0.1em]"
                >
                  <button
                    type="button"
                    onClick={() => setLang('en')}
                    aria-pressed={lang === 'en'}
                    className={`border-0 bg-transparent p-0 cursor-pointer transition-colors ${
                      lang === 'en'
                        ? 'text-[#111111] underline underline-offset-4'
                        : 'text-[#777777] hover:text-[#111111]'
                    }`}
                  >
                    EN
                  </button>
                  <span className="text-[#999999]">/</span>
                  <button
                    type="button"
                    onClick={() => setLang('vi')}
                    aria-pressed={lang === 'vi'}
                    className={`border-0 bg-transparent p-0 cursor-pointer transition-colors ${
                      lang === 'vi'
                        ? 'text-[#111111] underline underline-offset-4'
                        : 'text-[#777777] hover:text-[#111111]'
                    }`}
                  >
                    VI
                  </button>
                </div>
              </div>

              {paragraphs.map((paragraph, idx) => (
                <p
                  key={idx}
                  className="text-[15px] font-normal leading-relaxed text-[#111111] whitespace-pre-line"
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
              {lang === 'vi' ? 'MUA NGAY' : 'SHOP NOW'}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
