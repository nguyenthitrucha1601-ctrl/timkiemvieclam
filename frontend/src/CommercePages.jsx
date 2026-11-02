import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, CreditCard, Landmark, Smartphone } from "lucide-react";
import { api } from "./api";

const FALLBACK_PLANS = [
  {
    id: 1,
    name: "Gói Đăng Tin Cơ Bản",
    description: "Đăng tin và quản lý hồ sơ ứng tuyển.",
    price: 0,
    duration_days: 30,
    featured: false,
  },
  {
    id: 2,
    name: "Gói Tuyển Dụng Nổi Bật",
    description: "Ưu tiên hiển thị tin đang tuyển trong danh sách việc làm trong 30 ngày.",
    price: 1500000,
    duration_days: 30,
    featured: true,
  },
  {
    id: 3,
    name: "Gói Doanh Nghiệp VIP",
    description: "Ưu tiên cao hơn trong danh sách việc làm và gắn nhãn VIP trong 60 ngày.",
    price: 3200000,
    duration_days: 60,
    featured: true,
  },
];

export function Pricing({ user }) {
  const [data, setData] = useState({ items: FALLBACK_PLANS, bankTransferAvailable: false });
  const [error, setError] = useState("");
  useEffect(() => {
    api("/plans")
      .then((res) => {
        if (res?.items?.length) setData(res);
      })
      .catch(() => setError("Chưa tải được gói dịch vụ. Vui lòng thử lại sau."));
  }, []);
  return (
    <main className="container section pricing-page">
      <div className="center-heading">
        <span className="eyebrow">DÀNH CHO DOANH NGHIỆP</span>
        <h1>Dịch vụ tuyển dụng</h1>
        <p>Chọn gói phù hợp để tiếp cận ứng viên và quản lý quy trình tuyển dụng.</p>
      </div>
      {error && <p className="inline-error" role="alert">{error}</p>}
      <div className="pricing-grid">
        {data.items.map((plan) => (
          <div className={`card pricing-card ${plan.featured ? "featured" : ""}`} key={plan.id}>
            <span className="eyebrow">{plan.featured ? "ƯU TIÊN HIỂN THỊ" : "TIÊU CHUẨN"}</span>
            <h2>{plan.name}</h2>
            <p>{plan.description}</p>
            <strong>
              {Number(plan.price) === 0 ? "Miễn phí" : Number(plan.price).toLocaleString("vi-VN") + " đ"}
              {Number(plan.price) > 0 && <small className="price-duration"> / {plan.duration_days} ngày</small>}
            </strong>
            <ul>
              <li><CheckCircle2 /> Quản lý tin và hồ sơ ứng tuyển</li>
              <li><CheckCircle2 /> Theo dõi tiến trình tuyển dụng</li>
              {plan.featured && <li><CheckCircle2 /> Ưu tiên trong danh sách việc làm</li>}
            </ul>
            {user?.role === "CANDIDATE" || user?.role === "ADMIN" ? (
              <span className="button button-muted full">Dành cho nhà tuyển dụng</span>
            ) : Number(plan.price) === 0 ? (
              <Link className="button button-outline full" to={user ? "/dashboard?tab=jobs" : "/register"}>Bắt đầu</Link>
            ) : data.bankTransferAvailable ? (
              <Link className="button button-primary full" to={user ? `/dashboard?tab=subscriptions&plan=${plan.id}` : "/login"}>
                Chọn gói và thanh toán
              </Link>
            ) : (
              <span className="button button-muted full">Chưa mở thanh toán</span>
            )}
          </div>
        ))}
      </div>
      <section className="payment-methods-summary" aria-label="Phương thức thanh toán">
        <h2>Phương thức thanh toán</h2>
        <div className="payment-methods-grid">
          <div><Landmark /><strong>Chuyển khoản ngân hàng</strong><span>Vietcombank · quét VietQR hoặc nhập số tài khoản</span></div>
          <div><Smartphone /><strong>MoMo</strong><span>Quét VietQR bằng ứng dụng MoMo, tiền chuyển đến tài khoản Vietcombank</span></div>
          <div className="unavailable"><CreditCard /><strong>Visa</strong><span>Đang chờ kết nối cổng thanh toán thẻ</span></div>
        </div>
        <p>Gói chỉ được kích hoạt sau khi quản trị viên đối chiếu và xác nhận giao dịch.</p>
      </section>
    </main>
  );
}
