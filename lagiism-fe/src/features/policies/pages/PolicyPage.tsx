import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { Footer } from '../../../components/common/Footer';
import { useDocumentSeo } from '../../../hooks/useDocumentSeo';

interface PolicyDoc {
  slug: string;
  title: string;
  subtitle: string;
  sections: { heading: string; body: string }[];
}

const POLICY_ORDER = [
  'terms',
  'returns',
  'payment',
  'shipping',
  'buying-guide',
  'privacy',
] as const;

const POLICIES: Record<string, PolicyDoc> = {
  terms: {
    slug: 'terms',
    title: 'Điều khoản dịch vụ & Liên hệ',
    subtitle: 'TERMS OF SERVICE & CONTACT',
    sections: [
      {
        heading: '1. Điều khoản dịch vụ (Terms of Service)',
        body: 'Chào mừng bạn đến với website chính thức của LAGIISM. Khi truy cập và mua sắm tại hệ thống của chúng tôi, bạn đồng ý tuân thủ các quy định sau:\n• Quyền sở hữu trí tuệ: Toàn bộ hình ảnh sản phẩm, thiết kế rập, đồ họa, nội dung văn bản và mã nguồn trên website đều thuộc quyền sở hữu độc quyền của LAGIISM. Mọi hành vi sao chép, sử dụng cho mục đích thương mại khi chưa có sự đồng ý bằng văn bản đều bị nghiêm cấm.\n• Thông tin sản phẩm & Giá cả: Đối với các dòng sản phẩm xử lý thủ công (wash, mài rách, tẩy màu), mỗi sản phẩm sẽ có sắc độ và vết rách độc bản nhẹ so với ảnh mẫu. Giá niêm yết là giá bán cuối cùng.\n• Quyền từ chối hoặc hủy đơn hàng: LAGIISM có quyền từ chối hoặc hủy các đơn hàng có dấu hiệu gian lận, sai lệch thông tin liên hệ hoặc phát sinh lỗi kỹ thuật về giá/tồn kho ngoài ý muốn.',
      },
      {
        heading: '2. Thông tin liên hệ (Contact Information)',
        body: '• Thương hiệu: LAGIISM\n• Hotline / Zalo CSKH: 0356 074 280 (Mai Văn Tiến Đạt - Founder)\n• Instagram: @lagiism.official\n• Thời gian làm việc: 09:00 – 21:00 hàng ngày (Thứ 2 – Chủ Nhật, hỗ trợ cả ngày lễ)',
      },
    ],
  },
  returns: {
    slug: 'returns',
    title: 'Chính sách đổi trả',
    subtitle: 'RETURN & EXCHANGE POLICY',
    sections: [
      {
        heading: '1. Điều kiện áp dụng đổi hàng',
        body: '• Thời gian yêu cầu đổi hàng: Trong vòng 03 ngày kể từ ngày nhận hàng thành công (căn cứ theo trạng thái của đơn vị vận chuyển).\n• Sản phẩm còn nguyên vẹn: Chưa qua sử dụng, chưa giặt tẩy, không ám mùi lạ (nước hoa, khói thuốc, mồ hôi), còn nguyên tem mác (tag) và bao bì đi kèm của LAGIISM.\n• Áp dụng đổi size hoặc đổi sang sản phẩm khác có giá trị tương đương hoặc cao hơn (khách hàng thanh toán phần chênh lệch nếu có).',
      },
      {
        heading: '2. Hỗ trợ đổi trả miễn phí 100% phí vận chuyển',
        body: '• Sản phẩm bị lỗi kỹ thuật từ nhà sản xuất (bung chỉ, rách ngoài thiết kế gốc, lỗi khuy/khóa kéo).\n• Giao sai mẫu mã, sai màu sắc hoặc sai kích cỡ so với đơn hàng đã xác nhận.',
      },
      {
        heading: '3. Trường hợp không hỗ trợ đổi trả',
        body: '• Sản phẩm nằm trong danh mục Pre-order (đặt trước theo số đo/yêu cầu riêng) hoặc các đợt Drop giới hạn / Sale xả kho (trừ trường hợp lỗi từ nhà sản xuất).\n• Các đặc điểm tự nhiên của quy trình xử lý thủ công (độ loang wash, vị trí vết mài rách thủ công) khác biệt nhẹ giữa các sản phẩm không được xem là lỗi sản xuất.\n• Khách hàng không có video quay lại quá trình mở hộp (unboxing) khi khiếu nại thiếu hàng hoặc hư hỏng do vận chuyển.',
      },
      {
        heading: '4. Quy trình thực hiện',
        body: '• Bước 1: Quay video liền mạch quá trình mở gói hàng ngay khi nhận.\n• Bước 2: Nhắn tin qua Instagram (@lagiism.official) hoặc Zalo (0356 074 280) kèm mã đơn hàng và video/hình ảnh chi tiết.\n• Bước 3: Gửi hàng về địa chỉ kho của LAGIISM sau khi nhận được xác nhận từ CSKH. Sản phẩm mới sẽ được gửi đi ngay khi kho kiểm tra đạt điều kiện.',
      },
    ],
  },
  payment: {
    slug: 'payment',
    title: 'Phương thức thanh toán',
    subtitle: 'PAYMENT METHODS',
    sections: [
      {
        heading: '1. Đối với đơn hàng có sẵn (In-stock)',
        body: '• Khách hàng vui lòng thanh toán chuyển khoản 100% giá trị đơn hàng ngay khi đặt hàng.\n• Đơn hàng sẽ được xác nhận và tiến hành đóng gói ngay sau khi hệ thống ghi nhận giao dịch thành công.',
      },
      {
        heading: '2. Đối với đơn hàng đặt trước (Pre-order)',
        body: '• Khách hàng thanh toán đặt cọc trước 50% giá trị đơn hàng để xác nhận giữ suất sản xuất.\n• 50% giá trị còn lại sẽ được thanh toán khi sản phẩm hoàn thiện (trong 7–10 ngày) và trước khi LAGIISM tiến hành giao hàng.',
      },
      {
        heading: '3. Hình thức & Nội dung chuyển khoản',
        body: '• Hỗ trợ chuyển khoản nhanh qua mã VietQR / Internet Banking hiển thị trực tiếp tại trang thanh toán (Checkout).\n• Nội dung chuyển khoản: [Mã đơn hàng] + [Số điện thoại đặt hàng].',
      },
    ],
  },
  shipping: {
    slug: 'shipping',
    title: 'Chính sách giao nhận - vận chuyển',
    subtitle: 'SHIPPING & DELIVERY POLICY',
    sections: [
      {
        heading: '1. Phạm vi & Phí vận chuyển',
        body: '• LAGIISM hỗ trợ giao hàng trên toàn quốc khắp 63 tỉnh thành.\n• MIỄN PHÍ VẬN CHUYỂN (FREESHIP) cho tất cả các đơn hàng.',
      },
      {
        heading: '2. Thời gian giao hàng dự kiến',
        body: '• Hàng có sẵn (In-stock): Thời gian giao hàng tiêu chuẩn nhanh nhất từ 03 ngày (dao động từ 3 – 5 ngày làm việc tùy TP.HCM hay tỉnh/thành phố khác) tính từ khi xác nhận thanh toán thành công.\n• Hàng Pre-order: Thời gian sản xuất và hoàn thiện thủ công từ 7 – 10 ngày (hoặc theo thông báo cụ thể trên trang sản phẩm), sau đó tiến hành giao hàng với thời gian từ 3 ngày.',
      },
      {
        heading: '3. Lưu ý khi nhận hàng',
        body: '• Khách hàng được kiểm tra ngoại quan gói hàng (tình trạng niêm phong, không móp méo/rách nát) trước khi nhận.\n• Vui lòng quay video unbox từ lúc còn nguyên niêm phong để làm căn cứ giải quyết nhanh nhất nếu phát sinh vấn đề.',
      },
    ],
  },
  'buying-guide': {
    slug: 'buying-guide',
    title: 'Hướng dẫn mua hàng',
    subtitle: 'BUYING GUIDE',
    sections: [
      {
        heading: 'Bước 1: Chọn sản phẩm',
        body: 'Truy cập danh mục sản phẩm (New Arrivals, Graphic & Washed Tees, Artisanal Denim...), lựa chọn mẫu thiết kế, màu sắc và kích cỡ (Size) phù hợp dựa trên bảng thông số (Size Chart) đính kèm.',
      },
      {
        heading: 'Bước 2: Thêm vào giỏ hàng (Add to Bag)',
        body: 'Nhấn ADD TO BAG để tiếp tục chọn thêm sản phẩm khác, hoặc nhấn BUY NOW để chuyển thẳng đến trang thanh toán.',
      },
      {
        heading: 'Bước 3: Điền thông tin giao hàng',
        body: 'Kiểm tra lại giỏ hàng, nhập chính xác Họ tên, Số điện thoại và Địa chỉ nhận hàng (Tỉnh/Thành phố, Phường/Xã, Số nhà/Tên đường). Nhập mã ưu đãi (nếu có).',
      },
      {
        heading: 'Bước 4: Thanh toán chuyển khoản & Hoàn tất',
        body: 'Kiểm tra tổng tiền, thực hiện quét mã VietQR hoặc chuyển khoản theo thông tin hiển thị (thanh toán 100% với hàng có sẵn hoặc cọc 50% với hàng Pre-order 7–10 ngày) kèm đúng nội dung chuyển khoản, sau đó nhấn xác nhận đặt hàng. Thông tin xác nhận đơn hàng sẽ được gửi qua Email hoặc tin nhắn để bạn tiện theo dõi.',
      },
    ],
  },
  privacy: {
    slug: 'privacy',
    title: 'Chính sách bảo mật',
    subtitle: 'PRIVACY POLICY',
    sections: [
      {
        heading: '1. Mục đích thu thập thông tin',
        body: '• Xử lý, đóng gói và giao nhận đơn hàng chính xác.\n• Liên hệ hỗ trợ đổi trả, bảo hành hoặc thông báo tiến độ các đơn hàng Pre-order.\n• Gửi thông tin về các đợt mở bán (Drop) mới hoặc ưu đãi dành riêng cho khách hàng thân thiết (khi có sự đồng ý của bạn).',
      },
      {
        heading: '2. Phạm vi sử dụng & Chia sẻ thông tin',
        body: '• Thông tin cá nhân của khách hàng chỉ được sử dụng nội bộ trong hệ thống vận hành của LAGIISM.\n• Tuyệt đối không bán, trao đổi hay chia sẻ dữ liệu khách hàng cho bất kỳ bên thứ ba nào, ngoại trừ việc cung cấp thông tin người nhận (Tên, SĐT, Địa chỉ) cho đối tác vận chuyển để thực hiện việc giao hàng.',
      },
      {
        heading: '3. Lưu trữ & Bảo mật dữ liệu',
        body: '• Dữ liệu giao dịch và thông tin khách hàng được lưu trữ trên hệ thống máy chủ bảo mật với các biện pháp kiểm soát truy cập nghiêm ngặt.\n• Khách hàng có quyền yêu cầu kiểm tra, cập nhật, điều chỉnh hoặc xóa bỏ thông tin cá nhân của mình khỏi hệ thống bất cứ lúc nào qua Hotline / Zalo 0356 074 280 hoặc Instagram @lagiism.official.',
      },
    ],
  },
};

export function PolicyPage() {
  const { slug } = useParams<{ slug: string }>();
  const activeSlug = slug && POLICIES[slug] ? slug : 'terms';
  const doc = POLICIES[activeSlug];

  useDocumentSeo({
    title: `${doc.title} | LAGIISM`,
    description: `${doc.title} (${doc.subtitle}) — Chính sách chính thức của LAGIISM.`,
    canonicalPath: `/policies/${activeSlug}`,
  });

  return (
    <div className="min-h-screen bg-[#F4F3EF] text-[#111111] flex flex-col justify-between border-0 rounded-none">
      <div>
        {/* Minimal Borderless Top Bar */}
        <header className="w-full bg-[#F4F3EF] border-0 rounded-none">
          <div className="w-full px-6 md:px-10 h-16 flex items-center justify-between">
            <Link
              to="/"
              aria-label="LAGIISM"
              className="inline-flex items-center"
            >
              <img
                src="/images/lagiism-logo.png"
                alt="LAGIISM"
                className="h-[15px] md:h-[17px] w-auto object-contain block"
              />
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-2 font-mono text-[11px] font-normal uppercase tracking-[0.08em] text-[#555555] hover:text-[#111111] transition-colors"
            >
              <ArrowLeft size={14} aria-hidden="true" />
              <span>BACK TO STORE</span>
            </Link>
          </div>
        </header>

        {/* Full-Width 2-Column Borderless Layout: Left Policy Sidebar + Right Content */}
        <main className="w-full min-h-[68vh] px-6 md:px-10 py-10 md:py-12">
          <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
            {/* Left Sidebar: All 6 Policies (Borderless, Normal Weight) */}
            <aside className="lg:col-span-3 lg:sticky lg:top-10">
              <p className="font-mono text-[11px] font-normal uppercase tracking-[0.12em] leading-4 text-[#555555] mb-4 px-3">
                CHÍNH SÁCH
              </p>
              <nav aria-label="Policy sidebar navigation" className="flex flex-col gap-1">
                {POLICY_ORDER.map((key) => {
                  const item = POLICIES[key];
                  const isActive = key === activeSlug;
                  return (
                    <Link
                      key={key}
                      to={`/policies/${key}`}
                      onClick={() => window.scrollTo({ top: 0 })}
                      aria-current={isActive ? 'page' : undefined}
                      className={`px-3 py-2.5 font-mono text-xs font-normal tracking-[0.02em] border-0 rounded-none transition-colors flex items-center gap-2 ${isActive
                          ? 'bg-[#EAE8E1] text-[#111111]'
                          : 'bg-transparent text-[#6E6D68] hover:bg-[#EAE8E1]/50 hover:text-[#111111]'
                        }`}
                    >
                      <span
                        aria-hidden="true"
                        className={isActive ? 'text-[#111111]' : 'text-transparent'}
                      >
                        —
                      </span>
                      <span>{item.title}</span>
                    </Link>
                  );
                })}
              </nav>
            </aside>

            {/* Right Main Policy Content (Borderless, Normal Weight, Locked Position) */}
            <article className="lg:col-span-9 w-full max-w-3xl">
              <p className="font-mono text-[11px] font-normal uppercase tracking-[0.12em] leading-4 text-[#555555]">
                LAGIISM // {doc.subtitle}
              </p>
              <h1 className="text-2xl md:text-4xl font-normal uppercase tracking-[0.06em] leading-tight text-[#111111] mt-2 pb-8">
                {doc.title}
              </h1>

              <div className="space-y-8">
                {doc.sections.map((sec) => (
                  <section key={sec.heading} className="space-y-2.5">
                    <h2 className="font-mono text-xs font-normal uppercase tracking-[0.06em] text-[#555555]">
                      {sec.heading}
                    </h2>
                    <p className="font-mono text-xs md:text-[13px] font-normal leading-relaxed text-[#111111] whitespace-pre-line">
                      {sec.body}
                    </p>
                  </section>
                ))}
              </div>
            </article>
          </div>
        </main>
      </div>

      <Footer />
    </div>
  );
}
