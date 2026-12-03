import React from 'react';
import { ABOUT_STORY, BRAND_INFO } from '../../../data/catalog';
import { ActiveView } from '../../../types/store';

interface AboutViewProps {
  onNavigate: (view: ActiveView, anchor?: string) => void;
}

const STORY_PARAGRAPHS = [
  'Founded in 2026, LAGIISM is a streetwear label rooted in the coastal town of La Gi, Bình Thuận, and shaped by the raw energy of Ho Chi Minh City’s street culture.',
  'We were born to serve a pure passion for the streets—expressing it through visuals, sound, and clothing. Every piece is built from scratch, merging bold silhouettes with hands-on artisanal treatments like sun-faded enzyme washes and raw hand-distressing, so no two items are ever identical.',
  'LAGIISM isn’t about mass production; it’s about wearable artifacts built with grit, texture, and coastal heritage.',
  'If you’re on the same wavelength, pull up and rock with LAGIISM—where we keep it real, rep our roots, and celebrate raw street culture. — LAGIISM',
];

const CORE_VALUES = [
  {
    code: '01',
    title: 'RAW AUTHENTICITY',
    titleVi: 'Thật chất',
    body: 'Raw authenticity in every stitch, fabric, and lifestyle. No superficial hype, no chasing empty trends; staying true to our gritty roots and identity.',
  },
  {
    code: '02',
    title: 'BROTHERHOOD & COMMUNITY',
    titleVi: 'Tình anh em',
    body: 'A tight-knit bond of creators, skaters, and street culture lovers. Empowering each other, lifting our community, and creating authentic spaces.',
  },
  {
    code: '03',
    title: 'LOCAL ROOTS & HERITAGE',
    titleVi: 'Bản sắc địa phương',
    body: 'Proudly rooted in La Gi coastal town. Infusing the salty breeze, rough streets, and coastal grit into contemporary garments made for the world.',
  },
  {
    code: '04',
    title: 'FREEDOM & HANDCRAFTED EDGE',
    titleVi: 'Tự do & Đột phá',
    body: 'Unconstrained creative freedom. Emphasizing bespoke handcrafted finishes—distressing, custom washes, and raw silkscreening—making each piece a statement.',
  },
];

export const AboutView: React.FC<AboutViewProps> = ({ onNavigate }) => {
  return (
    <section className="max-w-[1440px] mx-auto px-4 md:px-8 pt-24 pb-20">
      {/* Header Manifest */}
      <div className="border-b border-black pb-6">
        <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#555555]">
          LAGIISM — EST. 2026 | LA GI, BÌNH THUẬN &amp; TP. HỒ CHÍ MINH
        </p>
        <h1 className="text-3xl md:text-5xl font-black uppercase tracking-[-0.03em] text-black mt-2 max-w-4xl">
          BORN FROM THE COAST. BUILT FOR THE STREETS.
        </h1>
        <p className="font-mono text-xs uppercase text-black mt-3">
          {ABOUT_STORY.coordinates}
        </p>
      </div>

      {/* Editorial Story & Coordinates Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 border-x border-b border-black">
        <div className="lg:col-span-6 p-6 md:p-10 space-y-5 border-b lg:border-b-0 lg:border-r border-black bg-white">
          <div className="font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#555555]">
            MANIFESTO — KHỞI NGUỒN TỪ VÙNG BIỂN. ĐỊNH HÌNH TRÊN ĐƯỜNG PHỐ.
          </div>
          {STORY_PARAGRAPHS.map((p, idx) => (
            <p key={idx} className="text-sm md:text-base leading-relaxed text-black">
              {p}
            </p>
          ))}
          <div className="pt-4">
            <button
              type="button"
              onClick={() => onNavigate('SHOP_ALL')}
              className="bg-black text-white border border-black px-6 py-3.5 text-xs font-bold uppercase tracking-[0.08em] hover:bg-white hover:text-black transition-colors cursor-pointer"
            >
              SHOP COLLECTION
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 bg-[#F4F4F4] p-6 md:p-10 flex flex-col justify-between">
          <div className="font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#555555] mb-4">
            ORIGIN, HUBS &amp; CONTACT
          </div>
          <dl className="border border-black bg-white divide-y divide-[#E0E0E0] font-mono text-xs">
            <div className="grid grid-cols-2 px-4 py-3">
              <dt className="text-[#555555]">ENTITY</dt>
              <dd className="text-right font-bold">{BRAND_INFO.name}</dd>
            </div>
            <div className="grid grid-cols-2 px-4 py-3">
              <dt className="text-[#555555]">FOUNDED</dt>
              <dd className="text-right font-bold">{BRAND_INFO.established}</dd>
            </div>
            <div className="grid grid-cols-2 px-4 py-3">
              <dt className="text-[#555555]">COASTAL BASE</dt>
              <dd className="text-right font-bold">LA GI, BÌNH THUẬN</dd>
            </div>
            <div className="grid grid-cols-2 px-4 py-3">
              <dt className="text-[#555555]">OPERATING HUB</dt>
              <dd className="text-right font-bold">TP. HỒ CHÍ MINH, VN</dd>
            </div>
            <div className="grid grid-cols-2 px-4 py-3">
              <dt className="text-[#555555]">HOTLINE / ZALO</dt>
              <dd className="text-right font-bold">0356 074 280</dd>
            </div>
            <div className="grid grid-cols-2 px-4 py-3">
              <dt className="text-[#555555]">SUPPORT HOURS</dt>
              <dd className="text-right font-bold">09:00 – 21:00 DAILY</dd>
            </div>
            <div className="grid grid-cols-2 px-4 py-3">
              <dt className="text-[#555555]">EMAIL</dt>
              <dd className="text-right font-bold">contact@lagiism.com</dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Vision & Mission */}
      <div className="grid grid-cols-1 md:grid-cols-2 border-x border-b border-black bg-white">
        <div className="p-6 md:p-10 border-b md:border-b-0 md:border-r border-black space-y-3">
          <div className="font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#555555]">
            VISION — TẦM NHÌN THƯƠNG HIỆU
          </div>
          <p className="text-sm md:text-base leading-relaxed text-black">
            To become a streetwear cultural icon representing coastal Vietnamese youth, building a cohesive street culture community, and establishing Vietnamese independent streetwear on the global stage.
          </p>
        </div>
        <div className="p-6 md:p-10 space-y-3">
          <div className="font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#555555]">
            MISSION — SỨ MỆNH THƯƠNG HIỆU
          </div>
          <p className="text-sm md:text-base leading-relaxed text-black">
            To craft high-quality streetwear featuring handcrafted techniques (wash, distressing, silkscreen printing), honoring La Gi’s local identity, while fostering skate, music, and visual art spaces for the youth.
          </p>
        </div>
      </div>

      {/* 4 Core Values */}
      <div className="mt-14">
        <div className="flex items-center justify-between pb-3 border-b border-black">
          <h2 className="text-xl md:text-2xl font-black uppercase tracking-[-0.02em]">
            CORE VALUES // GIÁ TRỊ CỐT LÕI
          </h2>
          <span className="font-mono text-[11px] uppercase text-[#555555]">
            01 — 04
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 border-x border-b border-black bg-white">
          {CORE_VALUES.map((val, idx) => (
            <div
              key={val.code}
              className={`p-6 space-y-2.5 ${
                idx < CORE_VALUES.length - 1 ? 'border-b lg:border-b-0 lg:border-r border-black' : ''
              }`}
            >
              <div className="font-mono text-[11px] font-bold text-[#555555]">
                {val.code} // {val.titleVi.toUpperCase()}
              </div>
              <h3 className="text-sm font-black uppercase tracking-[-0.01em] text-black">
                {val.title}
              </h3>
              <p className="text-xs leading-relaxed text-[#333333]">{val.body}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Lookbook Photos */}
      <div className="mt-14">
        <div className="flex items-center justify-between pb-3 border-b border-black">
          <h2 className="text-xl md:text-2xl font-black uppercase tracking-[-0.02em]">
            DROP 2026 // LOOKBOOK ARCHIVE
          </h2>
          <span className="font-mono text-[11px] uppercase text-[#555555]">
            LA GI — SAIGON
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
          {ABOUT_STORY.lookbookShots.map((shot, idx) => (
            <figure key={shot.id} className="border border-black bg-[#F4F4F4]">
              <div className="aspect-[4/3] overflow-hidden">
                <img
                  src={shot.image}
                  alt={`LAGIISM Drop 2026 lookbook ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
};
