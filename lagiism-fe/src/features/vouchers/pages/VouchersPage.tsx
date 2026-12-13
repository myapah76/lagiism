import { ArrowLeft, Check, Copy, Tag } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Footer } from '../../../components/common/Footer';
import { useDocumentSeo } from '../../../hooks/useDocumentSeo';
import { voucherService } from '../../../services/voucher.service';
import { VoucherDto } from '../../../types/api';
import { formatVND } from '../../../utils/storeLogic';

function formatDateVi(iso?: string | null): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString('vi-VN');
}

export function VouchersPage() {
  const [searchParams] = useSearchParams();
  const fromCheckout = searchParams.get('from') === 'checkout';
  const [vouchers, setVouchers] = useState<VoucherDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useDocumentSeo({
    title: 'Ưu Đãi & Vouchers | LAGIISM',
    description:
      'Danh sách mã giảm giá và chương trình ưu đãi chính thức từ LAGIISM kèm điều kiện áp dụng chi tiết.',
    canonicalPath: '/vouchers',
  });

  useEffect(() => {
    window.scrollTo({ top: 0 });
    let active = true;
    voucherService
      .listPublicVouchers()
      .then((list) => {
        if (active) setVouchers(list);
      })
      .catch(() => {
        if (active) setVouchers([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      window.setTimeout(() => {
        setCopiedCode((prev) => (prev === code ? null : prev));
      }, 2000);
    } catch {
      // Ignore clipboard failure in restricted browsers
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F3EF] text-[#111111] flex flex-col justify-between border-0 rounded-none">
      <div>
        {/* Minimal Borderless Top Bar */}
        <header className="w-full bg-[#F4F3EF] border-0 rounded-none">
          <div className="w-full px-6 md:px-10 h-16 flex items-center justify-between">
            <Link to="/" aria-label="LAGIISM" className="inline-flex items-center">
              <img
                src="/images/lagiism-logo.png"
                alt="LAGIISM"
                className="h-[15px] md:h-[17px] w-auto object-contain block"
              />
            </Link>
            <Link
              to={fromCheckout ? '/checkout' : '/shop'}
              className="inline-flex items-center gap-2 font-mono text-[11px] font-normal uppercase tracking-[0.08em] text-[#555555] hover:text-[#111111] transition-colors"
            >
              <ArrowLeft size={14} aria-hidden="true" />
              <span>{fromCheckout ? 'BACK TO CHECKOUT' : 'BACK TO STORE'}</span>
            </Link>
          </div>
        </header>

        <main className="w-full min-h-[68vh] px-6 md:px-10 py-10 md:py-12">
          <div className="w-full max-w-4xl">
            <p className="font-mono text-[11px] font-normal uppercase tracking-[0.12em] leading-4 text-[#555555]">
              LAGIISM // OFFERS &amp; VOUCHERS
            </p>
            <h1 className="text-2xl md:text-4xl font-normal uppercase tracking-[0.06em] leading-tight text-[#111111] mt-2 pb-4">
              ƯU ĐÃI &amp; MÃ GIẢM GIÁ
            </h1>
            <p className="font-mono text-xs font-normal text-[#555555] leading-relaxed pb-8">
              Sao chép mã giảm giá bên dưới và nhập tại trang Thanh toán (Checkout) để áp dụng cho
              đơn hàng của bạn.
            </p>

            {loading ? (
              <div className="bg-[#EAE8E1]/60 p-8 font-mono text-xs font-normal uppercase text-[#555555]">
                Đang tải danh sách ưu đãi...
              </div>
            ) : vouchers.length === 0 ? (
              <div className="bg-[#EAE8E1]/60 p-8 space-y-4">
                <p className="font-mono text-xs font-normal uppercase text-[#555555]">
                  Hiện chưa có mã ưu đãi công khai nào đang hoạt động.
                </p>
                <Link
                  to="/shop"
                  className="inline-block bg-black text-white px-5 py-2.5 font-mono text-[11px] font-normal uppercase tracking-[0.08em] hover:bg-[#222222] transition-colors"
                >
                  KHÁM PHÁ SẢN PHẨM
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {vouchers.map((v) => {
                  const isCopied = copiedCode === v.code;
                  const discountLabel =
                    v.discountType === 'PERCENT'
                      ? `Giảm ${v.discountValue}%`
                      : `Giảm ${formatVND(v.discountValue)}`;
                  const startLabel = formatDateVi(v.startsAt);
                  const endLabel = formatDateVi(v.expiresAt);

                  return (
                    <article
                      key={v.id}
                      className="bg-white p-6 md:p-7 space-y-4 border-0 rounded-none"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <span className="inline-flex items-center gap-1.5 bg-[#111111] text-white px-2.5 py-1 font-mono text-[11px] font-normal uppercase tracking-[0.08em]">
                              <Tag size={11} aria-hidden="true" />
                              {v.code}
                            </span>
                            <span className="font-mono text-xs font-normal uppercase tracking-[0.06em] text-[#9E3E24]">
                              {discountLabel}
                            </span>
                          </div>
                          <h2 className="text-base md:text-lg font-normal uppercase tracking-[0.03em] text-[#111111] pt-1">
                            {v.title}
                          </h2>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleCopyCode(v.code)}
                          className="inline-flex items-center gap-1.5 bg-[#111111] text-white px-4 py-2 font-mono text-[11px] font-normal uppercase tracking-[0.08em] hover:bg-[#333333] cursor-pointer transition-colors shrink-0"
                        >
                          {isCopied ? (
                            <>
                              <Check size={12} aria-hidden="true" />
                              <span>ĐÃ SAO CHÉP</span>
                            </>
                          ) : (
                            <>
                              <Copy size={12} aria-hidden="true" />
                              <span>SAO CHÉP MÃ</span>
                            </>
                          )}
                        </button>
                      </div>

                      {v.description && (
                        <p className="font-mono text-xs font-normal leading-relaxed text-[#333333] whitespace-pre-line">
                          {v.description}
                        </p>
                      )}

                      <div className="bg-[#F4F3EF] p-4 space-y-1.5 font-mono text-[11px] font-normal text-[#333333]">
                        <p className="uppercase tracking-[0.08em] text-[#555555] mb-1">
                          ĐIỀU KIỆN ÁP DỤNG
                        </p>
                        {v.requiredCategories && v.requiredCategories.length > 0 && (
                          <p>
                            • Yêu cầu danh mục: Đơn hàng phải có ít nhất 1 sản phẩm thuộc mỗi danh
                            mục <span className="text-[#111111]">{v.requiredCategories.join(' + ')}</span>.
                          </p>
                        )}
                        {v.minOrderVnd > 0 && (
                          <p>
                            • Giá trị đơn hàng tối thiểu:{' '}
                            <span className="text-[#111111]">{formatVND(v.minOrderVnd)}</span>.
                          </p>
                        )}
                        {(!v.requiredCategories || v.requiredCategories.length === 0) &&
                          (!v.minOrderVnd || v.minOrderVnd <= 0) && (
                            <p>• Áp dụng cho tất cả sản phẩm trên toàn hệ thống LAGIISM.</p>
                          )}
                        <p>
                          • Thời gian áp dụng:{' '}
                          {startLabel || endLabel
                            ? `${startLabel || 'Từ hôm nay'} — ${endLabel || 'Đến khi hết lượt'}`
                            : 'Đang áp dụng cho đến khi có thông báo mới.'}
                        </p>
                        {v.usageLimit != null && v.usageLimit > 0 && (
                          <p>
                            • Lượt sử dụng còn lại:{' '}
                            {Math.max(0, v.usageLimit - (v.usedCount || 0))} / {v.usageLimit} lượt.
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <Link
                          to="/shop"
                          className="font-mono text-[11px] font-normal uppercase tracking-[0.08em] text-[#111111] underline underline-offset-4 hover:text-[#9E3E24] transition-colors"
                        >
                          MUA SẮM NGAY →
                        </Link>
                        <Link
                          to="/checkout"
                          className="font-mono text-[11px] font-normal uppercase tracking-[0.08em] text-[#555555] hover:text-[#111111] transition-colors"
                        >
                          ĐẾN TRANG THANH TOÁN
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </main>
      </div>

      <Footer />
    </div>
  );
}
