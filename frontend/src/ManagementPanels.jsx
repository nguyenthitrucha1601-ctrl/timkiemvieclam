import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  CreditCard,
  Download,
  FileText,
  Landmark,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Star,
  Zap,
} from "lucide-react";
import { api } from "./api";
import { EmptyState } from "./PublicPages";

export const amount = (value) => Number(value).toLocaleString("vi-VN") + " đ";
const date = (value) => new Date(value).toLocaleString("vi-VN");
const blankPlan = {
  name: "",
  description: "",
  price: 0,
  durationDays: 30,
  featured: false,
  enabled: true,
};

export function paymentQrUrl(payment, order) {
  if (!payment?.bankBin || !payment?.account || !order?.reference) return payment?.qrUrl || "";
  const amount = Number(order.amount);
  if (!Number.isSafeInteger(amount) || amount <= 0) return "";
  const bank = encodeURIComponent(payment.bankBin);
  const account = encodeURIComponent(payment.account);
  const query = new URLSearchParams({
    amount: String(amount),
    addInfo: order.reference,
    accountName: payment.owner || "",
  });
  return `https://img.vietqr.io/image/${bank}-${account}-compact2.png?${query}`;
}

export function EmployerSubscriptions({ notify }) {
  const [params, setParams] = useSearchParams();
  const method = "BANK";
  const [data, setData] = useState({
    items: [],
    orders: [],
    payment: { available: false },
  });
  const [plans, setPlans] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [copiedField, setCopiedField] = useState("");
  const [recentSuccess, setRecentSuccess] = useState(null);
  const [modalClosedByUser, setModalClosedByUser] = useState(false);
  const [modalSuccess, setModalSuccess] = useState(false);
  const [modalSuccessInfo, setModalSuccessInfo] = useState(null);

  const pendingOrder = data.orders.find((order) => order.status === "PENDING");
  const isModalOpen = (Boolean(pendingOrder) || modalSuccess) && !modalClosedByUser;
  const qrUrl = paymentQrUrl(data.payment, pendingOrder);

  useEffect(() => {
    Promise.all([api("/employer/subscriptions"), api("/plans")])
      .then(([subscriptions, all]) => {
        setData(subscriptions);
        setPlans(all.items || []);
      })
      .catch((err) => setError(err.message));
  }, [refresh]);

  // Tự động kiểm tra trạng thái thanh toán (polling mỗi 6s khi có đơn chờ)
  useEffect(() => {
    if (!pendingOrder) return;
    const timer = setInterval(() => {
      if (document.hidden) return;
      api("/employer/subscriptions")
        .then((res) => {
          if (res?.orders) {
            const updated = res.orders.find((o) => o.id === pendingOrder.id);
            if (updated && updated.status === "PAID") {
              setData(res);
              setRecentSuccess(updated);
              notify(`Thanh toán thành công! Gói ${updated.plan_name} đã được kích hoạt.`);
            }
          }
        })
        .catch(() => {});
    }, 6000);
    return () => clearInterval(timer);
  }, [pendingOrder?.id]);

  async function create(planId) {
    setBusy(true);
    setError("");
    setModalClosedByUser(false);
    setModalSuccess(false);
    try {
      await api("/employer/orders", { method: "POST", body: { planId, method } });
      setRefresh((x) => x + 1);
      notify("Đã tạo đơn thanh toán và mở trang chuyển khoản VietQR.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function cancel(id) {
    setBusy(true);
    try {
      await api(`/employer/orders/${id}/cancel`, { method: "PATCH" });
      setRefresh((x) => x + 1);
      notify("Đã hủy đơn.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleAutoConfirm(orderId) {
    setBusy(true);
    setError("");
    try {
      const targetOrder = pendingOrder;
      const res = await api(`/employer/orders/${orderId}/auto-confirm`, { method: "POST" });
      notify(res?.message || "Đã xác nhận thanh toán tự động và kích hoạt gói thành công!");
      try {
        const refreshed = await api("/employer/subscriptions");
        setData(refreshed);
      } catch {}
      if (targetOrder) {
        setRecentSuccess({ ...targetOrder, status: "PAID" });
        setModalSuccessInfo({ ...targetOrder, status: "PAID" });
      }
      setModalSuccess(true);
      setRefresh((x) => x + 1);
      setTimeout(() => {
        setModalClosedByUser(true);
        setModalSuccess(false);
        setModalSuccessInfo(null);
      }, 2500);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function copyText(field, text) {
    if (!text) return;
    try {
      navigator.clipboard.writeText(String(text));
    } catch {}
    setCopiedField(field);
    setTimeout(() => setCopiedField(""), 2000);
  }

  function downloadQr() {
    if (!qrUrl) return;
    const a = document.createElement("a");
    a.href = qrUrl;
    a.download = `VietQR-${pendingOrder?.reference || "payment"}.png`;
    a.target = "_blank";
    a.click();
  }

  return (
    <div className="dashboard-content">
      {error && (
        <p className="inline-error" role="alert">
          {error}
        </p>
      )}

      {recentSuccess && (
        <div className="card payment-success-banner" role="alert">
          <CheckCircle2 size={36} color="#a77b4f" />
          <div className="success-copy">
            <h3>Thanh toán thành công!</h3>
            <p>Đơn <code>{recentSuccess.reference}</code> ({recentSuccess.plan_name}) đã được kích hoạt. Gói dịch vụ đã sẵn sàng sử dụng.</p>
          </div>
          <button type="button" className="button button-outline button-small" onClick={() => setRecentSuccess(null)}>
            Đóng
          </button>
        </div>
      )}

      {/* --- Xác định gói đang sử dụng và cấp bậc --- */}
      {(() => null)()}

      <div className="sub-pricing-grid-three sub-cards-grid">
        {(() => {
          const getTier = (name, price, id) => {
            if (id === 3 || name?.includes("VIP") || name?.includes("Doanh Nghiệp VIP")) return 3;
            if (id === 2 || name?.includes("Nổi Bật") || name?.includes("Noi Bat")) return 2;
            return 1; // Free / Cơ bản
          };

          // Lọc danh sách gói đang hoạt động
          const activeSubs = data.items.filter(
            (s) => s.status === "ACTIVE" || (new Date(s.starts_at) <= new Date() && new Date(s.ends_at) > new Date())
          );

          // Chọn gói đang active có cấp bậc cao nhất
          let activeSub = null;
          let maxActiveTier = 1;
          if (activeSubs.length > 0) {
            activeSubs.sort((a, b) => {
              const tierA = getTier(a.name, 1, a.plan_id);
              const tierB = getTier(b.name, 1, b.plan_id);
              if (tierB !== tierA) return tierB - tierA;
              return new Date(b.starts_at || 0) - new Date(a.starts_at || 0);
            });
            activeSub = activeSubs[0];
            maxActiveTier = getTier(activeSub.name, 1, activeSub.plan_id);
          }

          const hasMaxPlan = maxActiveTier >= 3;

          return plans.map((p) => {
            const thisTier = getTier(p.name, p.price, p.id);
            const isFree = Number(p.price) === 0 || thisTier === 1;
            const isVip = thisTier === 3;
            const isFeatured = p.featured;
            const isSelected = String(p.id) === params.get("plan");

            // Kiểm tra xem p có phải gói hiện tại đang dùng không
            const isCurrentPlan = Boolean(
              activeSub
                ? (activeSub.plan_id === p.id ||
                    (thisTier === maxActiveTier && thisTier > 1) ||
                    activeSub.name?.trim().toLowerCase() === p.name?.trim().toLowerCase())
                : isFree
            );

            const isDowngrade = maxActiveTier > thisTier;
            const isUpgrade = maxActiveTier < thisTier;
            const blockedByMaxPlan = hasMaxPlan && thisTier < 3;
            const hasPendingForPlan = data.orders.some(
              (o) =>
                o.status === "PENDING" &&
                (o.plan_id === p.id ||
                  o.plan_name?.trim().toLowerCase() === p.name?.trim().toLowerCase())
            );

            return (
              <div
                className={`card sub-pricing-card ${
                  isFree ? "standard-card" : isVip ? "vip-card" : "featured-card"
                } ${isSelected ? "payment-selected-plan" : ""} ${
                  isCurrentPlan ? "current-plan-card" : ""
                }`}
                key={p.id}
              >
                {isCurrentPlan && (
                  <div className="current-plan-badge">
                    <CheckCircle2 size={14} />
                    <span>Đang sử dụng</span>
                  </div>
                )}

                <div className="card-header-inner">
                  <span className="card-tier-label">
                    {isFeatured ? "ƯU TIÊN HIỂN THỊ" : "TIÊU CHUẨN"}
                  </span>
                  <h3 className="card-plan-title">{p.name}</h3>
                  <p className="card-plan-desc">{p.description}</p>
                </div>

                <div className="card-price-container">
                  <div className="card-price-main">
                    <span className="price-number">
                      {isFree ? "Miễn phí" : amount(p.price)}
                    </span>
                    {!isFree && (
                      <span className="price-unit">/ {p.duration_days} ngày</span>
                    )}
                  </div>
                </div>

                {isCurrentPlan && activeSub && (
                  <div className="current-plan-expiry">
                    <Clock size={13} />
                    <span>Hạn dùng: {date(activeSub.ends_at)}</span>
                  </div>
                )}

                <div className="card-features-divider" />

                <ul className="card-features-list">
                  <li>
                    <CheckCircle2 size={16} className="feature-check emerald" />
                    <span>Quản lý tin và hồ sơ ứng tuyển</span>
                  </li>
                  <li>
                    <CheckCircle2 size={16} className="feature-check emerald" />
                    <span>Theo dõi tiến trình tuyển dụng</span>
                  </li>
                  {isFeatured && (
                    <li>
                      <CheckCircle2 size={16} className="feature-check emerald" />
                      <span>Ưu tiên trong danh sách việc làm</span>
                    </li>
                  )}
                </ul>

                <div className="card-cta-wrap">
                  {isCurrentPlan ? (
                    <button
                      type="button"
                      className="button button-outline full sub-cta-button current-plan-btn"
                      disabled
                    >
                      <CheckCircle2 size={15} />
                      <span>Gói hiện tại</span>
                    </button>
                  ) : (blockedByMaxPlan || isDowngrade) ? (
                    <button
                      type="button"
                      className="button button-outline full sub-cta-button"
                      disabled
                    >
                      <CheckCircle2 size={15} />
                      <span>{hasMaxPlan ? "Đang dùng gói cao nhất" : "Đang dùng gói cao hơn"}</span>
                    </button>
                  ) : isFree ? (
                    <button
                      type="button"
                      className="button button-outline full sub-cta-button standard-btn"
                      onClick={() => setParams({ tab: "jobs" })}
                      disabled={maxActiveTier > 1}
                    >
                      {maxActiveTier > 1 ? "Đang dùng gói cao hơn" : "Bắt đầu"}
                    </button>
                  ) : hasPendingForPlan ? (
                    <button
                      type="button"
                      className="button button-primary full sub-cta-button"
                      onClick={() => {
                        setModalClosedByUser(false);
                      }}
                    >
                      <Clock size={15} />
                      <span>Đang chờ thanh toán</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={`button button-primary full sub-cta-button ${
                        isVip ? "vip-btn" : "featured-btn"
                      }`}
                      disabled={busy || !data.payment.available || blockedByMaxPlan || isDowngrade}
                      onClick={() => create(p.id)}
                    >
                      <CreditCard size={15} />
                      <span>
                        {!data.payment.available
                          ? "Chưa mở thanh toán"
                          : blockedByMaxPlan
                          ? "Đang dùng gói cao nhất"
                          : isDowngrade
                          ? "Đang dùng gói cao hơn"
                          : isUpgrade
                          ? "Nâng cấp gói"
                          : "Chọn gói và thanh toán"}
                      </span>
                      {(!isDowngrade && !blockedByMaxPlan && data.payment.available) && (
                        <ArrowRight size={14} className="cta-arrow" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          });
        })()}
      </div>

      {!data.payment.available && (
        <p className="muted small-note">
          Thông tin nhận chuyển khoản ngân hàng chưa được cấu hình.
        </p>
      )}

      {isModalOpen && (pendingOrder || modalSuccessInfo) && (
        <div className="checkout-modal-backdrop" onClick={() => setModalClosedByUser(true)}>
          <div
            className="checkout-modal-card payment-qr-active"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Trang thanh toán đơn hàng"
          >
            <button
              type="button"
              className="checkout-modal-close-btn"
              onClick={() => setModalClosedByUser(true)}
              title="Đóng trang thanh toán"
            >
              ×
            </button>

            {modalSuccess ? (
              <div className="checkout-success-view">
                <div className="checkout-success-icon-wrap">
                  <CheckCircle2 size={68} color="#a77b4f" />
                </div>
                <h2>Xác nhận đơn hàng thành công! 🎉</h2>
                <p className="checkout-success-sub">
                  Đơn hàng <code>{modalSuccessInfo?.reference || pendingOrder?.reference}</code> ({modalSuccessInfo?.plan_name || pendingOrder?.plan_name}) đã được kích hoạt thành công.
                </p>
                <div className="checkout-success-tier-badge">
                  <span>Hạng dịch vụ mới của bạn:</span>
                  <strong>{modalSuccessInfo?.plan_name || pendingOrder?.plan_name}</strong>
                </div>
                <div>
                  <button
                    type="button"
                    className="button button-primary checkout-done-btn"
                    onClick={() => {
                      setModalClosedByUser(true);
                      setModalSuccess(false);
                      setModalSuccessInfo(null);
                    }}
                  >
                    Hoàn tất & Quay lại Dashboard
                  </button>
                </div>
              </div>
            ) : (
              <div className="checkout-modal-body">
                <div className="checkout-modal-header">
                  <div className="checkout-header-left">
                    <span className="payment-live-badge">
                      <span className="pulsing-dot" /> Đang chờ chuyển khoản
                    </span>
                    <h3>Thanh toán đơn {pendingOrder.reference}</h3>
                    <p className="checkout-plan-info">
                      Gói: <strong>{pendingOrder.plan_name}</strong> · Số tiền:{" "}
                      <strong className="checkout-highlight-price">
                        {amount(pendingOrder.amount)}
                      </strong>
                    </p>
                  </div>
                </div>

                <div className="checkout-two-columns">
                  <div className="checkout-info-col">
                    <div className="payment-info-list">
                      <div className="payment-info-row">
                        <span className="payment-info-label">Ngân hàng nhận:</span>
                        <span className="payment-info-value">
                          <strong>{data.payment.bankName}</strong> ({data.payment.owner})
                        </span>
                      </div>

                      <div className="payment-info-row">
                        <span className="payment-info-label">Số tài khoản:</span>
                        <span className="payment-info-value">
                          <code>{data.payment.account}</code>
                          <button
                            type="button"
                            className="copy-chip-btn"
                            onClick={() => copyText("account", data.payment.account)}
                            title="Sao chép số tài khoản"
                          >
                            {copiedField === "account" ? <Check size={14} /> : <Copy size={14} />}
                            {copiedField === "account" ? "Đã sao chép" : "Sao chép"}
                          </button>
                        </span>
                      </div>

                      <div className="payment-info-row">
                        <span className="payment-info-label">Số tiền cần chuyển:</span>
                        <span className="payment-info-value highlight-amount">
                          <strong>{amount(pendingOrder.amount)}</strong>
                          <button
                            type="button"
                            className="copy-chip-btn"
                            onClick={() => copyText("amount", pendingOrder.amount)}
                            title="Sao chép số tiền"
                          >
                            {copiedField === "amount" ? <Check size={14} /> : <Copy size={14} />}
                            {copiedField === "amount" ? "Đã sao chép" : "Sao chép"}
                          </button>
                        </span>
                      </div>

                      <div className="payment-info-row">
                        <span className="payment-info-label">Nội dung chuyển khoản:</span>
                        <span className="payment-info-value">
                          <code className="ref-code">{pendingOrder.reference}</code>
                          <button
                            type="button"
                            className="copy-chip-btn"
                            onClick={() => copyText("reference", pendingOrder.reference)}
                            title="Sao chép nội dung"
                          >
                            {copiedField === "reference" ? <Check size={14} /> : <Copy size={14} />}
                            {copiedField === "reference" ? "Đã sao chép" : "Sao chép"}
                          </button>
                        </span>
                      </div>
                    </div>

                    <p className="payment-instruction">
                      Quét mã VietQR bằng ứng dụng <strong>Vietcombank</strong> hoặc bất kỳ app ngân hàng nào (VietinBank, BIDV, MB, Techcombank...). Số tiền và mã đơn hàng đã được điền sẵn chính xác.
                    </p>

                    <div className="checkout-confirm-box">
                      <button
                        type="button"
                        className="button button-primary auto-confirm-btn checkout-main-confirm-btn"
                        disabled={busy}
                        onClick={() => handleAutoConfirm(pendingOrder.id)}
                        title="Xác nhận đơn hàng để làm demo kích hoạt thanh toán thành công"
                      >
                        <Zap size={18} />
                        <span>Xác nhận đơn hàng (Demo - Tự động kích hoạt gói)</span>
                      </button>
                    </div>

                    <div className="checkout-secondary-actions">
                      <button
                        type="button"
                        className="button button-outline"
                        disabled={busy}
                        onClick={() => setRefresh((x) => x + 1)}
                        title="Làm mới trạng thái từ hệ thống"
                      >
                        <RefreshCw size={15} /> Kiểm tra trạng thái
                      </button>
                      <button
                        type="button"
                        className="text-button danger"
                        disabled={busy}
                        onClick={() => {
                          cancel(pendingOrder.id);
                          setModalClosedByUser(true);
                        }}
                      >
                        Hủy đơn này
                      </button>
                    </div>
                  </div>

                  <div className="checkout-qr-col">
                    <div className="qr-box-wrapper">
                      <div className="qr-badge-top">
                        <Sparkles size={14} />
                        <span>VietQR 24/7 Tự Động</span>
                      </div>
                      {qrUrl && (
                        <img
                          src={qrUrl}
                          alt={`VietQR thanh toán ${amount(pendingOrder.amount)} cho đơn ${pendingOrder.reference}`}
                        />
                      )}
                      <button
                        type="button"
                        className="button button-small button-ghost qr-download-btn"
                        onClick={downloadQr}
                      >
                        <Download size={14} /> Tải ảnh mã QR
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <h2 className="subheading">Gói dịch vụ đã đăng ký</h2>
      {data.items.length ? (
        <div className="card list-card">
          {data.items.map((s) => (
            <div className="list-row wrap" key={s.id}>
              <div>
                <strong>{s.name}</strong>
                <small>
                  Thời hạn: {date(s.starts_at)} — {date(s.ends_at)}
                </small>
              </div>
              <div className="row-actions">
                <span
                  className={`status-badge status-${
                    s.status === "ACTIVE"
                      ? "paid"
                      : s.status === "SCHEDULED"
                      ? "pending"
                      : "cancelled"
                  }`}
                >
                  {
                    {
                      ACTIVE: "Đang hiệu lực",
                      EXPIRED: "Hết hạn",
                      SCHEDULED: "Sắp có hiệu lực",
                    }[s.status] || s.status
                  }
                </span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          title="Chưa đăng ký gói nào"
          text="Chọn một trong các gói bên trên để nâng cấp tài khoản và ưu tiên hiển thị tin tuyển dụng."
        />
      )}

      <h2 className="subheading">Lịch sử yêu cầu</h2>
      {data.orders.length ? (
        <div className="card list-card">
          {data.orders.map((o) => (
            <div className="list-row wrap" key={o.id}>
              <div>
                <strong>
                  {o.plan_name} · {amount(o.amount)}
                </strong>
                <small>
                  Nội dung chuyển khoản: <code>{o.reference}</code>
                </small>
                <small>{date(o.created_at)}</small>
              </div>
              <div className="row-actions">
                <span
                  className={`status-badge status-${o.status.toLowerCase()}`}
                >
                  {
                    {
                      PENDING: "Chờ đối chiếu",
                      PAID: "Đã xác nhận",
                      CANCELLED: "Đã hủy",
                    }[o.status]
                  }
                </span>
                {o.status === "PENDING" && (
                  <button
                    className="text-button danger"
                    onClick={() => cancel(o.id)}
                  >
                    Hủy đơn
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          title="Chưa có yêu cầu thanh toán"
          text="Lịch sử gói dịch vụ sẽ được lưu tại đây."
        />
      )}
    </div>
  );
}

export function LegacyBillingAdmin({ notify }) {
  const [orders, setOrders] = useState([]);
  const [selected, setSelected] = useState(null);
  const [transaction, setTransaction] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    api("/admin/orders").then(setOrders).catch((err) => setError(err.message));
  }, [refresh]);
  async function confirm(event) {
    event.preventDefault();
    if (!selected || !transaction.trim()) return;
    setBusy(true);
    setError("");
    try {
      await api(`/admin/orders/${selected.id}/confirm`, {
        method: "PATCH",
        body: { transactionReference: transaction.trim() },
      });
      setSelected(null);
      setTransaction("");
      setRefresh((value) => value + 1);
      notify("Đã xác nhận giao dịch và kích hoạt gói.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="management-page">
      <div className="management-heading">
        <div>
          <span className="eyebrow">QUẢN TRỊ DOANH THU</span>
          <h2>Đối chiếu & Quản lý thanh toán</h2>
          <p>Kiểm tra và xác nhận các giao dịch chuyển khoản ngân hàng nâng cấp gói dịch vụ nhà tuyển dụng.</p>
        </div>
      </div>
      <div className="management-stats">
        <div>
          <small>Tổng đơn hàng</small>
          <strong>{orders.length}</strong>
        </div>
        <div>
          <small>Đã xác nhận</small>
          <strong>{orders.filter((o) => o.status === "PAID").length}</strong>
        </div>
        <div>
          <small>Chờ đối chiếu</small>
          <strong>{orders.filter((o) => o.status === "PENDING").length}</strong>
        </div>
      </div>
      {error && <p className="inline-error" role="alert">{error}</p>}
      {orders.length ? (
        <>
          <div className="management-list-head management-payments-head" aria-hidden="true">
            <span />
            <span>Gói dịch vụ & Giá trị</span>
            <span>Nhà tuyển dụng & Mã đơn</span>
            <span>Trạng thái</span>
            <span style={{ textAlign: "right" }}>Thao tác</span>
          </div>
          <div className="management-list">
            {orders.map((order) => (
              <article className="management-row management-payment-row" key={order.id}>
                <span className="management-avatar"><CreditCard size={20} /></span>
                <div className="management-row-main">
                  <h3>{order.plan_name}</h3>
                  <p className="job-salary-tag">{amount(order.amount)}</p>
                </div>
                <div className="management-row-meta">
                  <p className="management-email-text">{order.employer_email}</p>
                  <small>Mã đơn: <code>{order.reference}</code> · {date(order.created_at)}</small>
                  {order.confirmation_reference && <small> · Giao dịch: {order.confirmation_reference}</small>}
                </div>
                <span className={`status-badge status-${order.status.toLowerCase()}`}>
                  {order.status === "PENDING" ? "Chờ đối chiếu" : order.status === "PAID" ? "Đã xác nhận" : "Đã hủy"}
                </span>
                <div className="management-row-actions">
                  {order.status === "PENDING" ? (
                    <button type="button" className="button button-primary" onClick={() => { setSelected(order); setTransaction(""); }}>
                      Xác nhận
                    </button>
                  ) : (
                    <span className="payment-confirmed-pill">Hoàn tất</span>
                  )}
                </div>
              </article>
            ))}
          </div>
        </>
      ) : <EmptyState title="Chưa có đơn thanh toán" text="Đơn mua gói sẽ xuất hiện tại đây." />}
      {selected && (
        <div className="modal-backdrop" onClick={() => setSelected(null)}>
          <div className="modal card" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setSelected(null)}>×</button>
            <form className="payment-confirm-form" onSubmit={confirm}>
              <h3>Xác nhận đơn {selected.reference}</h3>
              <p>Đối chiếu giao dịch <strong>{amount(selected.amount)}</strong> với sao kê Vietcombank trước khi nhập mã giao dịch.</p>
              <label htmlFor="payment-transaction" style={{ display: "block", margin: "14px 0 6px", fontSize: "11px", fontWeight: "600", color: "#49301f" }}>Mã giao dịch trên sao kê</label>
              <input id="payment-transaction" value={transaction} onChange={(event) => setTransaction(event.target.value)} minLength={6} maxLength={160} required style={{ width: "100%", padding: "10px 12px", border: "1.5px solid #dfcebb", borderRadius: "8px", fontSize: "13px" }} />
              <div className="row-actions" style={{ marginTop: "18px", display: "flex", gap: "10px" }}>
                <button className="button button-primary" type="submit" disabled={busy}>Xác nhận đã nhận tiền</button>
                <button className="button button-outline" type="button" onClick={() => setSelected(null)}>Hủy</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminPlans({ notify }) {
  const [plans, setPlans] = useState([]);
  const [orders, setOrders] = useState([]);
  const [form, setForm] = useState(blankPlan);
  const [editing, setEditing] = useState(null);
  const [confirming, setConfirming] = useState(null);
  const [reference, setReference] = useState("");
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    Promise.all([api("/admin/plans"), api("/admin/orders")])
      .then(([p, o]) => {
        setPlans(p);
        setOrders(o);
      })
      .catch((err) => setError(err.message));
  }, [refresh]);
  async function save(e) {
    e.preventDefault();
    try {
      await api(editing ? `/admin/plans/${editing}` : "/admin/plans", {
        method: editing ? "PUT" : "POST",
        body: {
          ...form,
          price: Number(form.price),
          durationDays: Number(form.durationDays),
        },
      });
      setEditing(null);
      setForm(blankPlan);
      setRefresh((x) => x + 1);
      notify("Đã lưu gói dịch vụ.");
    } catch (err) {
      setError(err.message);
    }
  }
  async function confirm(e) {
    e.preventDefault();
    try {
      await api(`/admin/orders/${confirming.id}/confirm`, {
        method: "PATCH",
        body: { transactionReference: reference },
      });
      setConfirming(null);
      setReference("");
      setRefresh((x) => x + 1);
      notify("Đã xác nhận chuyển khoản và kích hoạt gói.");
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <div className="dashboard-content">
      {error && (
        <p className="inline-error" role="alert">
          {error}
        </p>
      )}
      <div className="dashboard-two-col">
        <div>
          <h2 className="subheading">Danh sách gói</h2>
          {plans.map((p) => (
            <div className="card compact-job" key={p.id}>
              <span className="eyebrow">
                {p.enabled ? "ĐANG MỞ" : "TẠM DỪNG"}
              </span>
              <h3>{p.name}</h3>
              <p>{p.description}</p>
              <strong>
                {amount(p.price)} / {p.duration_days} ngày
              </strong>
              <div className="row-actions">
                <button
                  className="text-button"
                  onClick={() => {
                    setEditing(p.id);
                    setForm({
                      name: p.name,
                      description: p.description,
                      price: p.price,
                      durationDays: p.duration_days,
                      featured: p.featured,
                      enabled: p.enabled,
                    });
                  }}
                >
                  Chỉnh sửa
                </button>
              </div>
            </div>
          ))}
        </div>
        <div className="card form-card">
          <h2>{editing ? "Cập nhật gói" : "Tạo gói dịch vụ"}</h2>
          <form className="stack-form" onSubmit={save}>
            <label>
              Tên gói
              <input
                required
                maxLength="120"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>
            <label>
              Mô tả quyền lợi
              <textarea
                required
                maxLength="1200"
                rows="3"
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
              />
            </label>
            <div className="form-row">
              <label>
                Giá (VND)
                <input
                  required
                  type="number"
                  min="0"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                />
              </label>
              <label>
                Số ngày
                <input
                  required
                  type="number"
                  min="1"
                  max="365"
                  value={form.durationDays}
                  onChange={(e) =>
                    setForm({ ...form, durationDays: e.target.value })
                  }
                />
              </label>
            </div>
            <label className="check-label">
              <input
                type="checkbox"
                checked={form.featured}
                onChange={(e) =>
                  setForm({ ...form, featured: e.target.checked })
                }
              />
              Ưu tiên hiển thị và đề xuất theo kỹ năng
            </label>
            <label className="check-label">
              <input
                type="checkbox"
                checked={form.enabled}
                onChange={(e) =>
                  setForm({ ...form, enabled: e.target.checked })
                }
              />
              Mở bán gói
            </label>
            <button className="button button-primary">Lưu gói</button>
            {editing && (
              <button
                type="button"
                className="button button-ghost"
                onClick={() => {
                  setEditing(null);
                  setForm(blankPlan);
                }}
              >
                Hủy chỉnh sửa
              </button>
            )}
          </form>
        </div>
      </div>
      <h2 className="subheading">Đơn chuyển khoản</h2>
      {orders.length ? (
        <div className="card list-card">
          {orders.map((o) => (
            <div className="list-row wrap" key={o.id}>
              <div>
                <strong>
                  {o.reference} · {amount(o.amount)}
                </strong>
                <small>
                  {o.employer_email} · {o.plan_name}
                </small>
                {o.confirmation_reference && (
                  <small>Mã đối chiếu: {o.confirmation_reference}</small>
                )}
              </div>
              <div className="row-actions">
                <span
                  className={`status-badge status-${o.status.toLowerCase()}`}
                >
                  {
                    {
                      PENDING: "Chờ đối chiếu",
                      PAID: "Đã xác nhận",
                      CANCELLED: "Đã hủy",
                    }[o.status]
                  }
                </span>
                {o.status === "PENDING" && (
                  <button
                    className="button button-outline button-small"
                    onClick={() => {
                      setConfirming(o);
                      setError("");
                    }}
                  >
                    Xác nhận đã nhận tiền
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          title="Chưa có đơn thanh toán"
          text="Yêu cầu mua gói sẽ xuất hiện tại đây khi mở chuyển khoản."
        />
      )}
      {confirming && (
        <div className="modal-backdrop" onClick={() => setConfirming(null)}>
          <div
            className="modal card"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Xác nhận chuyển khoản"
          >
            <button className="modal-close" onClick={() => setConfirming(null)}>
              ×
            </button>
            <h2>Xác nhận chuyển khoản</h2>
            <p>
              {confirming.reference} · {amount(confirming.amount)}
            </p>
            <form className="stack-form" onSubmit={confirm}>
              <label>
                Mã giao dịch ngân hàng
                <input
                  required
                  minLength="8"
                  maxLength="160"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                />
              </label>
              <label className="check-label">
                <input required type="checkbox" />
                Tôi đã đối chiếu đủ số tiền nhận được cho đơn này.
              </label>
              <button className="button button-primary full">
                Xác nhận và kích hoạt
              </button>
            </form>
            {error && <p className="form-error">{error}</p>}
          </div>
        </div>
      )}
    </div>
  );
}

export function ContentAdmin({ notify }) {
  const [type, setType] = useState("articles");
  const [items, setItems] = useState([]);
  const [editing, setEditing] = useState(null);
  const blank =
    type === "articles"
      ? { title: "", excerpt: "", body: "", published: false }
      : { title: "", subtitle: "", targetUrl: "/jobs", enabled: true };
  const [form, setForm] = useState(blank);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    api(`/admin/${type}`)
      .then(setItems)
      .catch((err) => setError(err.message));
  }, [type, refresh]);
  function switchType(next) {
    setType(next);
    setEditing(null);
    setForm(
      next === "articles"
        ? { title: "", excerpt: "", body: "", published: false }
        : { title: "", subtitle: "", targetUrl: "/jobs", enabled: true },
    );
  }
  async function save(e) {
    e.preventDefault();
    try {
      await api(`/admin/${type}${editing ? "/" + editing : ""}`, {
        method: editing ? "PUT" : "POST",
        body: form,
      });
      setEditing(null);
      setForm(blank);
      setRefresh((x) => x + 1);
      notify("Đã lưu nội dung.");
    } catch (err) {
      setError(err.message);
    }
  }
  async function remove(id) {
    try {
      await api(`/admin/${type}/${id}`, { method: "DELETE" });
      setRefresh((x) => x + 1);
      notify("Đã xóa nội dung.");
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <div className="dashboard-content">
      <div className="panel-tabs">
        <button
          className={type === "articles" ? "active" : ""}
          onClick={() => switchType("articles")}
        >
          Bài viết / Tin tức
        </button>
        <button
          className={type === "banners" ? "active" : ""}
          onClick={() => switchType("banners")}
        >
          Banner quảng cáo
        </button>
      </div>
      {error && <p className="inline-error">{error}</p>}
      <div className="dashboard-two-col">
        <div>
          {items.length ? (
            items.map((item) => (
              <div className="card compact-job" key={item.id}>
                <span className="eyebrow">
                  {(type === "articles" ? item.published : item.enabled)
                    ? "ĐANG HIỂN THỊ"
                    : "BẢN NHÁP / TẮT"}
                </span>
                <h3>{item.title}</h3>
                <p>{item.excerpt || item.subtitle}</p>
                <div className="row-actions">
                  <button
                    className="text-button"
                    onClick={() => {
                      setEditing(item.id);
                      setForm(
                        type === "articles"
                          ? {
                              title: item.title,
                              excerpt: item.excerpt,
                              body: item.body,
                              published: item.published,
                            }
                          : {
                              title: item.title,
                              subtitle: item.subtitle,
                              targetUrl: item.target_url,
                              enabled: item.enabled,
                            },
                      );
                    }}
                  >
                    Chỉnh sửa
                  </button>
                  <button
                    className="text-button danger"
                    onClick={() => remove(item.id)}
                  >
                    Xóa
                  </button>
                  {type === "articles" && item.published && (
                    <Link className="text-button" to={`/articles/${item.id}`}>
                      Xem bài
                    </Link>
                  )}
                </div>
              </div>
            ))
          ) : (
            <EmptyState
              title="Chưa có nội dung"
              text="Tạo nội dung mới bằng biểu mẫu bên cạnh."
            />
          )}
        </div>
        <div className="card form-card">
          <h2>
            {editing ? "Chỉnh sửa" : "Tạo mới"}{" "}
            {type === "articles" ? "bài viết" : "banner"}
          </h2>
          <form className="stack-form" onSubmit={save}>
            <label>
              Tiêu đề
              <input
                required
                maxLength={type === "articles" ? 200 : 160}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </label>
            {type === "articles" ? (
              <>
                <label>
                  Tóm tắt
                  <textarea
                    required
                    maxLength="1000"
                    rows="3"
                    value={form.excerpt}
                    onChange={(e) =>
                      setForm({ ...form, excerpt: e.target.value })
                    }
                  />
                </label>
                <label>
                  Nội dung
                  <textarea
                    required
                    maxLength="20000"
                    rows="10"
                    value={form.body}
                    onChange={(e) => setForm({ ...form, body: e.target.value })}
                  />
                </label>
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={form.published}
                    onChange={(e) =>
                      setForm({ ...form, published: e.target.checked })
                    }
                  />
                  Xuất bản bài viết
                </label>
              </>
            ) : (
              <>
                <label>
                  Mô tả
                  <textarea
                    required
                    maxLength="800"
                    rows="3"
                    value={form.subtitle}
                    onChange={(e) =>
                      setForm({ ...form, subtitle: e.target.value })
                    }
                  />
                </label>
                <label>
                  Liên kết
                  <input
                    required
                    maxLength="300"
                    value={form.targetUrl}
                    onChange={(e) =>
                      setForm({ ...form, targetUrl: e.target.value })
                    }
                  />
                </label>
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={form.enabled}
                    onChange={(e) =>
                      setForm({ ...form, enabled: e.target.checked })
                    }
                  />
                  Hiển thị banner
                </label>
              </>
            )}
            <button className="button button-primary">Lưu nội dung</button>
            {editing && (
              <button
                type="button"
                className="button button-ghost"
                onClick={() => {
                  setEditing(null);
                  setForm(blank);
                }}
              >
                Hủy chỉnh sửa
              </button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}

export function TemplatesAdmin({ notify }) {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({
    code: "APPLICATION_NEW",
    subject: "",
    body: "",
  });
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    api("/admin/email-templates")
      .then(setItems)
      .catch((err) => setError(err.message));
  }, [refresh]);
  async function save(e) {
    e.preventDefault();
    try {
      await api("/admin/email-templates", { method: "PUT", body: form });
      setRefresh((x) => x + 1);
      notify("Đã lưu mẫu email.");
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <div className="dashboard-content">
      {error && <p className="inline-error">{error}</p>}
      <div className="notice-panel">
        Biến có thể dùng:{" "}
        <code>
          {"{{jobTitle}}, {{status}}, {{interviewAt}}, {{interviewPlace}}"}
        </code>
        . Mẫu chỉ gửi email khi đã kết nối SMTP.
      </div>
      <div className="dashboard-two-col">
        <div>
          {items.map((item) => (
            <div className="card compact-job" key={item.code}>
              <span className="eyebrow">
                {item.code === "APPLICATION_NEW"
                  ? "ỨNG VIÊN MỚI"
                  : "CẬP NHẬT TRẠNG THÁI"}
              </span>
              <h3>{item.subject}</h3>
              <p className="prose">{item.body}</p>
              <button className="text-button" onClick={() => setForm(item)}>
                Chỉnh sửa mẫu
              </button>
            </div>
          ))}
        </div>
        <div className="card form-card">
          <h2>Mẫu thông báo email</h2>
          <form className="stack-form" onSubmit={save}>
            <label>
              Loại thông báo
              <select
                value={form.code}
                onChange={(e) => {
                  const found = items.find(
                    (item) => item.code === e.target.value,
                  );
                  setForm(
                    found || { code: e.target.value, subject: "", body: "" },
                  );
                }}
              >
                <option value="APPLICATION_NEW">Ứng viên mới</option>
                <option value="APPLICATION_STATUS">
                  Cập nhật trạng thái ứng tuyển
                </option>
              </select>
            </label>
            <label>
              Tiêu đề email
              <input
                required
                maxLength="200"
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
              />
            </label>
            <label>
              Nội dung email
              <textarea
                required
                maxLength="6000"
                rows="9"
                value={form.body}
                onChange={(e) => setForm({ ...form, body: e.target.value })}
              />
            </label>
            <button className="button button-primary">Lưu mẫu email</button>
          </form>
        </div>
      </div>
    </div>
  );
}
