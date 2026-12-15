import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { CategoryDto } from '../../types/api';
import { ActiveView } from '../../types/store';
import { parseSocialLinks } from '../../utils/socialLinks';

interface FooterProps {
  onNavigate?: (view: ActiveView, anchor?: string) => void;
  settings?: Record<string, string> | null;
  categories?: CategoryDto[];
}

const POLICY_LINKS = [
  { label: 'Điều khoản dịch vụ & Liên hệ', to: '/policies/terms' },
  { label: 'Chính sách đổi trả', to: '/policies/returns' },
  { label: 'Phương thức thanh toán', to: '/policies/payment' },
  { label: 'Chính sách giao nhận - vận chuyển', to: '/policies/shipping' },
  { label: 'Hướng dẫn mua hàng', to: '/policies/buying-guide' },
  { label: 'Chính sách bảo mật', to: '/policies/privacy' },
] as const;

export const DEFAULT_FOOTER_CONTACT = {
  location: 'TP. HỒ CHÍ MINH, VIỆT NAM',
  hotline: 'HOTLINE / ZALO: 0356 074 280',
  hours: '09:00 – 21:00 DAILY',
  email: '',
} as const;

export const Footer: React.FC<FooterProps> = ({ settings, categories = [] }) => {
  const socialLinks = parseSocialLinks(settings);
  const contactItems = useMemo(() => {
    const resolve = (key: string, fallback: string) => {
      if (settings && Object.prototype.hasOwnProperty.call(settings, key)) {
        return (settings[key] ?? '').trim();
      }
      return fallback;
    };
    return [
      resolve('brand_locations', DEFAULT_FOOTER_CONTACT.location),
      resolve('contact_hotline', DEFAULT_FOOTER_CONTACT.hotline),
      resolve('operating_hours', DEFAULT_FOOTER_CONTACT.hours),
      resolve('contact_email', DEFAULT_FOOTER_CONTACT.email),
    ].filter(Boolean);
  }, [settings]);
  const shopLinks = useMemo(() => {
    const formatCategoryLabel = (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed) return trimmed;
      if (trimmed === trimmed.toUpperCase()) {
        return trimmed.toLowerCase().replace(/(^|\s)\S/g, (ch) => ch.toUpperCase());
      }
      return trimmed;
    };

    const liveCategoryLinks = categories
      .filter((c) => c.active !== false && c.code?.trim())
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      .map((c) => ({
        label: formatCategoryLabel(c.title?.trim() || c.code.trim()),
        to: `/shop?category=${encodeURIComponent(c.code.trim().toLowerCase())}`,
      }));

    return [
      { label: 'Home', to: '/' },
      { label: 'Shop All', to: '/shop' },
      ...liveCategoryLinks,
      { label: 'About LAGIISM', to: '/about' },
    ];
  }, [categories]);

  return (
    <footer className="w-full bg-[#F4F3EF] text-[#111111] border-t border-[#D4D2CA]">
      {/* Flush 2-Column Architectural Sitemap Grid (50% / 50%) with 1px Vertical Center Divider */}
      <div
        data-footer-reveal
        className="w-full grid grid-cols-1 md:grid-cols-2 gap-0"
      >
        {/* Column 1: SHOP */}
        <div className="px-6 py-10 border-b md:border-b-0 md:border-r border-[#D4D2CA]">
          <h2 className="font-mono text-xs tracking-widest uppercase text-[#6E6D68] border-b border-[#D4D2CA] pb-3 mb-4">
            SHOP
          </h2>
          <nav aria-label="Shop navigation" className="flex flex-col space-y-2.5">
            {shopLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => window.scrollTo({ top: 0 })}
                className="w-fit rounded-none text-sm font-normal text-[#111111] hover:text-[#9E3E24] hover:underline underline-offset-4 transition-colors"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        {/* Column 2: CHÍNH SÁCH */}
        <div className="px-6 py-10">
          <h2 className="font-mono text-xs tracking-widest uppercase text-[#6E6D68] border-b border-[#D4D2CA] pb-3 mb-4">
            CHÍNH SÁCH
          </h2>
          <nav aria-label="Policy navigation" className="flex flex-col space-y-2.5">
            {POLICY_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => window.scrollTo({ top: 0 })}
                className="w-fit rounded-none text-sm font-normal text-[#111111] hover:text-[#9E3E24] hover:underline underline-offset-4 transition-colors"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </div>

      {/* Contact & Operating Info Strip (Admin CMS Managed) */}
      {contactItems.length > 0 && (
        <div className="w-full border-t border-[#D4D2CA] px-6 py-4 flex flex-wrap items-center justify-between gap-4 font-mono text-[11px] font-normal uppercase tracking-[0.06em] text-[#555555]">
          {contactItems.map((item, idx) => (
            <span key={idx}>{item}</span>
          ))}
        </div>
      )}

      {/* Minimal 1px Top-Bordered Sub-Footer Bar */}
      <div className="w-full border-t border-[#D4D2CA]">
        <div className="w-full px-6 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 font-mono text-[11px] uppercase tracking-[0.08em] text-[#6E6D68]">
          <div className="space-y-1">
            <div className="text-[#111111]">
              © 2027 LAGIISM. ALL RIGHTS RESERVED. PROUDLY CRAFTED RAW STREETWEAR FROM LA GI, VIETNAM TO THE WORLD.
            </div>
            <div className="text-[10px] tracking-[0.04em] text-[#6E6D68]">
              LAGIISM® IS A REGISTERED STREETWEAR TRADEMARK. ALL VISUAL ASSETS, ORIGINAL DESIGNS, AND CONTENT ARE INTELLECTUAL PROPERTY OF LAGIISM TEAM.
            </div>
          </div>
          {socialLinks.length > 0 && (
            <div className="flex flex-wrap items-center gap-5 shrink-0">
              {socialLinks.map((social) => (
                <a
                  key={`${social.label}-${social.url}`}
                  href={social.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#111111] hover:text-[#9E3E24] hover:underline underline-offset-4 transition-colors"
                >
                  {social.label}
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </footer>
  );
};
