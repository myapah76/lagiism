import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { Footer } from '../../../components/common/Footer';

interface PolicyDoc {
  slug: string;
  title: string;
  subtitle: string;
  sections: { heading: string; body: string }[];
}

const POLICIES: Record<string, PolicyDoc> = {
  terms: {
    slug: 'terms',
    title: 'Điều khoản dịch vụ & Liên hệ',
    subtitle: 'TERMS OF SERVICE & CONTACT',
    sections: [
      {
        heading: '1. Giới thiệu chung',
        body: 'Khi truy cập và đặt hàng tại website chính thức của LAGIISM, bạn đồng ý tuân thủ các điều khoản sử dụng và chính sách bán hàng được công bố tại đây.',
      },
      {
        heading: '2. Thông tin sản phẩm & Giá bán',
        body: 'Giá sản phẩm được niêm yết bằng Việt Nam Đồng (₫). Các sản phẩm hết hàng (OUT OF STOCK) sẽ được đánh dấu rõ ràng và tạm ngưng nhận đơn cho đến khi restock.',
      },
      {
        heading: '3. Liên hệ hỗ trợ',
        body: 'Mọi thắc mắc về đơn hàng, kích cỡ hoặc hợp tác, vui lòng nhắn tin trực tiếp qua Fanpage hoặc Instagram chính thức của LAGIISM (@lagiism) để được hỗ trợ nhanh nhất.',
      },
    ],
  },
  returns: {
    slug: 'returns',
    title: 'Chính sách đổi trả',
    subtitle: 'RETURN & EXCHANGE POLICY',
    sections: [
      {
        heading: '1. Thời hạn hỗ trợ đổi size / đổi lỗi',
        body: 'LAGIISM hỗ trợ đổi size hoặc đổi sản phẩm lỗi từ nhà sản xuất trong vòng 07 ngày kể từ ngày nhận hàng.',
      },
      {
        heading: '2. Điều kiện áp dụng',
        body: 'Sản phẩm còn nguyên tem mác, chưa qua sử dụng, chưa giặt ủi, không có mùi lạ và có video mở hộp (unboxing) khi báo lỗi vận chuyển hoặc thiếu sản phẩm.',
      },
      {
        heading: '3. Quy trình đổi trả',
        body: 'Vui lòng nhắn tin cho Fanpage hoặc Instagram chính thức của LAGIISM kèm mã đơn hàng (#LG-...) và hình ảnh/video sản phẩm để được hướng dẫn gửi đổi.',
      },
    ],
  },
  payment: {
    slug: 'payment',
    title: 'Phương thức thanh toán',
    subtitle: 'PAYMENT METHODS',
    sections: [
      {
        heading: '1. Chuyển khoản ngân hàng (VietQR)',
        body: 'Tất cả đơn hàng đặt trực tiếp trên website LAGIISM sử dụng hình thức thanh toán chuyển khoản ngân hàng qua mã VietQR tự động.',
      },
      {
        heading: '2. Xác nhận thanh toán tự động',
        body: 'Sau khi bấm Tạo thanh toán, mã QR chứa chính xác số tiền và mã đơn hàng sẽ hiển thị ngay trên trang thanh toán. Hệ thống tự động xác nhận đơn và gửi email xác nhận ngay khi giao dịch hoàn tất.',
      },
    ],
  },
  shipping: {
    slug: 'shipping',
    title: 'Chính sách giao nhận - vận chuyển',
    subtitle: 'SHIPPING & DELIVERY POLICY',
    sections: [
      {
        heading: '1. Phí vận chuyển',
        body: 'Nội thành TP. Hồ Chí Minh: Giao hàng tiêu chuẩn 25.000₫ (1–2 ngày) hoặc Giao hỏa tốc 40.000₫ (2–4 giờ). Các tỉnh/thành phố khác trên toàn quốc: Giao hàng tiêu chuẩn 35.000₫ (2–4 ngày làm việc).',
      },
      {
        heading: '2. Theo dõi đơn hàng',
        body: 'Khi đơn hàng được bàn giao cho đơn vị vận chuyển, mã vận đơn và liên kết theo dõi sẽ được cập nhật trực tiếp trong trang chi tiết đơn hàng của bạn.',
      },
    ],
  },
  'buying-guide': {
    slug: 'buying-guide',
    title: 'Hướng dẫn mua hàng',
    subtitle: 'BUYING GUIDE',
    sections: [
      {
        heading: '1. Chọn sản phẩm & kích cỡ',
        body: 'Xem chi tiết sản phẩm trong mục Shop All hoặc phối bộ trực tiếp tại Shop The Set, chọn size phù hợp rồi nhấn Thêm vào giỏ hàng hoặc Mua ngay.',
      },
      {
        heading: '2. Điền thông tin giao hàng & Thanh toán',
        body: 'Nhập đầy đủ họ tên, số điện thoại, email, địa chỉ giao hàng và chọn khu vực Tỉnh/TP, Phường/Xã để hệ thống tính phí vận chuyển chính xác. Sau đó nhấn Tạo thanh toán và quét mã VietQR để hoàn tất.',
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
        body: 'LAGIISM chỉ thu thập họ tên, số điện thoại, email và địa chỉ giao hàng nhằm xử lý đơn hàng, giao nhận và gửi thông báo trạng thái đơn hàng.',
      },
      {
        heading: '2. Bảo vệ dữ liệu khách hàng',
        body: 'Thông tin cá nhân của bạn được bảo mật tuyệt đối và không bao giờ chia sẻ cho bên thứ ba ngoài đơn vị vận chuyển phục vụ giao hàng.',
      },
    ],
  },
};

export function PolicyPage() {
  const { slug } = useParams<{ slug: string }>();
  const doc = (slug && POLICIES[slug]) || POLICIES.terms;

  return (
    <div className="min-h-screen bg-[#F4F3EF] text-[#111111] flex flex-col justify-between">
      <div>
        <header className="border-b border-[#111111] bg-[#F4F3EF]">
          <div className="max-w-4xl mx-auto px-6 md:px-10 h-16 flex items-center justify-between">
            <Link
              to="/"
              className="text-xl font-black uppercase tracking-[-0.04em] text-[#0E0E0E]"
            >
              LAGIISM
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#111111] hover:text-[#9E3E24] transition-colors"
            >
              <ArrowLeft size={14} aria-hidden="true" />
              <span>BACK TO STORE</span>
            </Link>
          </div>
        </header>

        <main className="max-w-4xl mx-auto px-6 md:px-10 py-12 md:py-16">
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#6E6D68]">
            LAGIISM // {doc.subtitle}
          </p>
          <h1 className="text-2xl md:text-4xl font-black uppercase tracking-[-0.03em] mt-2 pb-6 border-b border-[#111111]">
            {doc.title}
          </h1>

          <div className="divide-y divide-[#D4D2CA] mt-2">
            {doc.sections.map((sec) => (
              <section key={sec.heading} className="py-6 space-y-2">
                <h2 className="text-sm font-bold uppercase tracking-[0.02em] text-[#111111]">
                  {sec.heading}
                </h2>
                <p className="text-sm leading-relaxed text-[#333333]">{sec.body}</p>
              </section>
            ))}
          </div>
        </main>
      </div>

      <Footer />
    </div>
  );
}
