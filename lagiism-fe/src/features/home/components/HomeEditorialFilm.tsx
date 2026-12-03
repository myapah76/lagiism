import React from 'react';
import { ArrowRight } from 'lucide-react';
import { ActiveView } from '../../../types/store';

interface HomeEditorialFilmProps {
  imageUrl?: string;
  eyebrow?: string;
  title?: string;
  content?: string;
  onNavigate: (view: ActiveView, anchor?: string) => void;
}

export const HomeEditorialFilm: React.FC<HomeEditorialFilmProps> = ({
  imageUrl = '/images/editorial-lagi-harbor.jpg',
  eyebrow = 'ORIGIN STORY // LAGI, BÌNH THUẬN',
  title = 'BORN FROM THE FISHING HARBOR OF LAGI',
  content = 'Drop 01 traces why LAGIISM was created—shaped by the wooden fishing boats, salt-weathered hulls, and coastal harbor of LAGI, Bình Thuận, carrying the grit of a working seaside town into everyday streetwear.',
  onNavigate,
}) => {
  const formattedTitle = title.replace(/\bLA\s+GI\b/gi, 'LAGI');

  return (
    <section
      data-home-section="editorial-film"
      aria-label="LAGIISM LAGI Harbor Origin Story"
      className="w-full border-b border-[#D4D2CA] bg-[#EAE8E1] overflow-hidden"
    >
      <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-0 items-stretch">
        {/* Asymmetric Harbor Editorial Frame */}
        <div className="lg:col-span-7 relative border-b lg:border-b-0 lg:border-r border-[#D4D2CA] bg-[#F4F3EF] overflow-hidden">
          <div data-film-media className="will-change-transform h-full">
            <img
              src={imageUrl}
              alt="Fishing boats at LAGI harbor, Bình Thuận — the origin behind LAGIISM"
              loading="lazy"
              decoding="async"
              className="w-full h-full aspect-[16/10] object-cover object-[50%_26%] scale-[1.12]"
            />
          </div>
          <div className="absolute bottom-3 left-3 bg-[#0E0E0E]/85 backdrop-blur-sm text-[#F4F3EF] border border-[#F4F3EF]/20 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.1em]">
            LAGI, BÌNH THUẬN
          </div>
        </div>

        {/* Editorial Storytelling Copy & Route Entry */}
        <div data-reveal-block className="lg:col-span-5 p-6 md:p-12 flex flex-col justify-center space-y-5">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#9E3E24]">
            {eyebrow}
          </p>

          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black uppercase tracking-[-0.04em] text-[#0E0E0E] leading-[0.94] text-balance">
            {formattedTitle}
          </h2>

          <p className="text-sm sm:text-base leading-relaxed text-[#111111]/85 max-w-[44ch]">
            {content}
          </p>

          <div className="pt-2">
            <button
              type="button"
              onClick={() => onNavigate('ABOUT')}
              className="min-h-[48px] inline-flex items-center gap-3 bg-[#0E0E0E] text-[#F4F3EF] border border-[#111111] px-7 py-3.5 font-mono text-xs font-bold uppercase tracking-[0.1em] hover:bg-[#9E3E24] transition-colors cursor-pointer"
            >
              <span>READ OUR STORY</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
