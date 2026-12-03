import React from 'react';
import { Link } from 'react-router-dom';
import { ActiveView } from '../../types/store';

interface FooterProps {
  onNavigate?: (view: ActiveView, anchor?: string) => void;
}

const SHOP_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Shop All', to: '/shop' },
  { label: 'T-Shirts', to: '/shop?category=t-shirts' },
  { label: 'Denim / Jeans', to: '/shop?category=jeans' },
  { label: 'Shop The Look', to: '/shop-the-look' },
  { label: 'About LAGIISM', to: '/about' },
] as const;

const POLICY_LINKS = [
  { label: 'Điều khoản dịch vụ & Liên hệ', to: '/policies/terms' },
  { label: 'Chính sách đổi trả', to: '/policies/returns' },
  { label: 'Phương thức thanh toán', to: '/policies/payment' },
  { label: 'Chính sách giao nhận - vận chuyển', to: '/policies/shipping' },
  { label: 'Hướng dẫn mua hàng', to: '/policies/buying-guide' },
  { label: 'Chính sách bảo mật', to: '/policies/privacy' },
] as const;

export const Footer: React.FC<FooterProps> = () => {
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
            {SHOP_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => window.scrollTo({ top: 0 })}
                className="w-fit rounded-none text-sm font-medium text-[#111111] hover:text-[#9E3E24] hover:underline underline-offset-4 transition-colors"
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
                className="w-fit rounded-none text-sm font-medium text-[#111111] hover:text-[#9E3E24] hover:underline underline-offset-4 transition-colors"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </div>

      {/* Minimal 1px Top-Bordered Sub-Footer Bar */}
      <div className="w-full border-t border-[#D4D2CA]">
        <div className="w-full px-6 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 font-mono text-[11px] uppercase tracking-[0.08em] text-[#6E6D68]">
          <div className="space-y-1">
            <div className="text-[#111111]">
              © 2026 LAGIISM. ALL RIGHTS RESERVED. PROUDLY CRAFTED RAW STREETWEAR FROM LA GI, VIETNAM TO THE WORLD.
            </div>
            <div className="text-[10px] tracking-[0.04em] text-[#6E6D68]">
              LAGIISM® IS A REGISTERED STREETWEAR TRADEMARK. ALL VISUAL ASSETS, ORIGINAL DESIGNS, AND CONTENT ARE INTELLECTUAL PROPERTY OF LAGIISM TEAM.
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-5 shrink-0">
            <a
              href="https://www.instagram.com/lagiism.official"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#111111] hover:text-[#9E3E24] hover:underline underline-offset-4 transition-colors"
            >
              INSTAGRAM
            </a>
            <a
              href="https://www.tiktok.com/@lagiism.streetwear"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#111111] hover:text-[#9E3E24] hover:underline underline-offset-4 transition-colors"
            >
              TIKTOK
            </a>
            <a
              href="https://www.facebook.com/lagiism.official"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#111111] hover:text-[#9E3E24] hover:underline underline-offset-4 transition-colors"
            >
              FACEBOOK
            </a>
            <a
              href="https://shopee.vn/lagiism"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#111111] hover:text-[#9E3E24] hover:underline underline-offset-4 transition-colors"
            >
              SHOPEE MALL
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};
