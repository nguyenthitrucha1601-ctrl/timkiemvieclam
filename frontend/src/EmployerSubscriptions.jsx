import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowUp,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Eye,
  Plane,
  QrCode,
  XCircle,
} from "lucide-react";
import { api } from "./api";
import { DashboardModal } from "./DashboardModal";
import { currentSubscription, subscriptionTier } from "./subscriptionState";

const formatDate = (value) =>
  value
    ? new Intl.DateTimeFormat("vi-VN", {
        timeZone: "Asia/Ho_Chi_Minh",
        dateStyle: "short",
        timeStyle: "short",
      }).format(
        new Date(/(Z|[+-]\d{2}:\d{2})$/.test(value) ? value : `${value}+07:00`)
      )
    : "—";

const statusLabel = {
  ACTIVE: "Đang sử dụng",
  EXPIRED: "Đã hết hạn",
  SCHEDULED: "Chưa đến ngày hiệu lực",
};

const orderLabel = {
  PENDING: "Chờ thanh toán / xác nhận",
  PAID: "Đã thanh toán",
  CANCELLED: "Đã hủy",
};

function buildVietQrUrl(payment, amount, memo) {
  const bankBin = payment?.bankBin || "970405";
  const account = payment?.account || "4610205351734";
  const owner = payment?.owner || "NGUYEN THI TRUC HA";
  const base =
    payment?.qrUrl ||
    `https://img.vietqr.io/image/${bankBin}-${account}-compact2.png`;
  const params = new URLSearchParams();
  if (Number(amount) > 0) {
    params.set("amount", String(Math.round(Number(amount))));
  }
  if (memo) params.set("addInfo", memo);
  if (owner) params.set("accountName", owner);
  return `${base}?${params.toString()}`;
}

export function EmployerSubscriptions({ notify }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedPlanId = Number(searchParams.get("plan") || 0);

  const [data, setData] = useState(null);
  const [plans, setPlans] = useState([]);
  const [company, setCompany] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [viewingSub, setViewingSub] = useState(null);
  const [cancellingSub, setCancellingSub] = useState(null);
  const [qrOrder, setQrOrder] = useState(null);
  const [copiedKey, setCopiedKey] = useState("");
  const handledPlanRef = useRef(0);
  const pending = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    Promise.all(
      ["/employer/subscriptions", "/plans", "/employer/company"].map((path) =>
        api(path, { signal: controller.signal })
      )
    )
      .then(([subscriptions, catalog, owner]) => {
        setData(subscriptions);
        setPlans(catalog.items || []);
        setCompany(owner);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [revision]);

  const active = currentSubscription(data?.items);
  const currentTier = active ? subscriptionTier(active) : 1;

  const payment = {
    available: data?.payment?.available ?? true,
    bankName: data?.payment?.bankName || "Agribank",
    bankBin: data?.payment?.bankBin || "970405",
    account: data?.payment?.account || "4610205351734",
    owner: data?.payment?.owner || "NGUYEN THI TRUC HA",
    qrUrl: data?.payment?.qrUrl || "",
  };

  // Auto-open QR modal when navigated with ?plan=<id>
  useEffect(() => {
    if (loading || !requestedPlanId || !plans.length || !data) return;
    if (handledPlanRef.current === requestedPlanId) return;
    const targetPlan = plans.find(
      (p) => Number(p.id) === requestedPlanId && Number(p.price) > 0
    );
    if (!targetPlan) return;
    handledPlanRef.current = requestedPlanId;
    const existingPending = data.orders?.find(
      (o) =>
        o.status === "PENDING" && Number(o.plan_id) === Number(targetPlan.id)
    );
    if (existingPending) {
      setQrOrder({
        id: existingPending.id,
        plan_id: existingPending.plan_id,
        plan_name: existingPending.plan_name || targetPlan.name,
        amount: existingPending.amount || targetPlan.price,
        reference: existingPending.reference,
        isPreview: false,
      });
    } else {
      setQrOrder({
        id: null,
        plan_id: targetPlan.id,
        plan_name: targetPlan.name,
        amount: targetPlan.price,
        reference: `TRUCHA GOI ${targetPlan.id}`,
        isPreview: true,
      });
    }
  }, [loading, requestedPlanId, plans, data]);

  const closeQrModal = () => {
    setQrOrder(null);
    if (searchParams.get("plan")) {
      const next = new URLSearchParams(searchParams);
      next.delete("plan");
      setSearchParams(next, { replace: true });
    }
  };

  async function copyValue(key, text) {
    try {
      await navigator.clipboard.writeText(String(text));
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((curr) => (curr === key ? "" : curr)), 1800);
    } catch {
      notify?.("Không thể sao chép tự động.");
    }
  }

  async function upgrade(planId) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      const plan = plans.find((p) => Number(p.id) === Number(planId));
      const res = await api("/employer/orders", {
        method: "POST",
        body: { planId, method: "BANK" },
      });
      setQrOrder({
        id: res.id,
        plan_id: planId,
        plan_name: plan?.name || `Gói #${planId}`,
        amount: res.amount ?? plan?.price ?? 0,
        reference: res.reference,
        isPreview: false,
      });
      notify?.("Đã tạo đơn thanh toán. Vui lòng quét mã QR để hoàn tất.");
      setRevision((value) => value + 1);
    } catch (err) {
      notify?.(err.message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function markWaitingAdmin() {
    notify?.(
      "Đã ghi nhận yêu cầu. Đơn hàng đang ở trạng thái chờ Quản trị viên duyệt thanh toán để kích hoạt gói."
    );
    closeQrModal();
    setRevision((value) => value + 1);
  }

  async function cancelOrder(orderId) {
    if (!orderId || pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      await api(`/employer/orders/${orderId}/cancel`, { method: "PATCH" });
      notify?.("Đã hủy đơn thanh toán.");
      closeQrModal();
      setRevision((value) => value + 1);
    } catch (err) {
      notify?.(err.message || "Không thể hủy đơn.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function cancelSubscription(subId) {
    if (!subId || pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      const res = await api(`/employer/subscriptions/${subId}/cancel`, {
        method: "PATCH",
      });
      notify?.(res?.message || "Đã hủy gói dịch vụ và chuyển về Gói Cơ bản.");
      setCancellingSub(null);
      setViewingSub(null);
      setRevision((value) => value + 1);
    } catch (err) {
      notify?.(err.message || "Không thể hủy gói dịch vụ.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="employer-subscriptions-page">
      <div className="employer-subs-header-row">
        <div className="employer-subs-hero">
          <h1>Gói dịch vụ</h1>
          <p>
            Chọn gói dịch vụ phù hợp để đăng tin và tuyển dụng hiệu quả hơn.
          </p>
        </div>
      </div>

      {loading ? (
        <p role="status">Đang tải gói dịch vụ…</p>
      ) : error ? (
        <div role="alert">
          <p>{error}</p>
          <button
            type="button"
            className="button button-outline"
            onClick={() => setRevision((value) => value + 1)}
          >
            Thử lại
          </button>
        </div>
      ) : (
        <>
          <div className="employer-subs-grid">
            {plans.map((plan) => {
              const tier = subscriptionTier(plan);
              const isCurrent = tier === currentTier;
              const Icon = tier === 3 ? Crown : tier === 2 ? Plane : Briefcase;
              const pendingOrder = data.orders?.find(
                (order) =>
                  order.status === "PENDING" &&
                  Number(order.plan_id) === Number(plan.id)
              );
              const isHighlighted =
                requestedPlanId > 0 && Number(plan.id) === requestedPlanId;
              const disabled =
                busy ||
                isCurrent ||
                tier < currentTier ||
                (!pendingOrder && !payment.available);

              return (
                <div
                  key={plan.id}
                  data-plan-id={plan.id}
                  className={`employer-subs-card${tier === 3 ? " vip" : ""}${
                    isCurrent ? " is-current" : ""
                  }${isHighlighted ? " is-highlighted" : ""}`}
                >
                  {isCurrent && (
                    <span className="employer-subs-card-badge">
                      <CheckCircle2 size={13} />
                      <span>Đang sử dụng</span>
                    </span>
                  )}
                  <div className="employer-subs-card-body">
                    <div className="employer-subs-card-top">
                      <div
                        className={`employer-subs-icon-box${
                          tier === 3 ? " gold" : ""
                        }`}
                      >
                        <Icon size={22} />
                      </div>
                      <div className="employer-subs-title-area">
                        <h3>{plan.name}</h3>
                        <p>{plan.description}</p>
                      </div>
                    </div>
                    <div className="employer-subs-price-box">
                      <span className="employer-subs-price-main">
                        {Number(plan.price) === 0
                          ? "Miễn phí"
                          : `${Number(plan.price).toLocaleString("vi-VN")} đ`}
                      </span>
                      {Number(plan.price) > 0 && (
                        <span className="employer-subs-price-unit">
                          / {plan.duration_days} ngày
                        </span>
                      )}
                    </div>
                    {isCurrent && active && (
                      <div className="employer-subs-validity-banner">
                        <Calendar size={14} />
                        <span>Hạn dùng: {formatDate(active.ends_at)}</span>
                      </div>
                    )}
                    <ul className="employer-subs-features-list">
                      <li>
                        <CheckCircle2 size={16} />
                        <span>Quản lý tin và hồ sơ ứng tuyển</span>
                      </li>
                      <li>
                        <CheckCircle2 size={16} />
                        <span>Theo dõi tiến trình tuyển dụng</span>
                      </li>
                      {plan.featured && (
                        <li>
                          <CheckCircle2 size={16} />
                          <span>Ưu tiên trong danh sách việc làm</span>
                        </li>
                      )}
                    </ul>
                  </div>

                  <button
                    type="button"
                    className={`employer-subs-btn ${
                      isCurrent || tier < currentTier
                        ? "outline-gray"
                        : "outline-primary"
                    }`}
                    disabled={disabled}
                    onClick={() => {
                      if (pendingOrder) {
                        setQrOrder({
                          id: pendingOrder.id,
                          plan_id: pendingOrder.plan_id,
                          plan_name: pendingOrder.plan_name || plan.name,
                          amount: pendingOrder.amount || plan.price,
                          reference: pendingOrder.reference,
                          isPreview: false,
                        });
                      } else {
                        upgrade(plan.id);
                      }
                    }}
                  >
                    {isCurrent ? (
                      <CheckCircle2 size={15} />
                    ) : pendingOrder ? (
                      <QrCode size={15} />
                    ) : (
                      <ArrowUp size={15} />
                    )}
                    <span>
                      {isCurrent
                        ? "Đang dùng"
                        : tier < currentTier
                          ? "Đang dùng gói cao hơn"
                          : pendingOrder
                            ? "Quét mã QR thanh toán"
                            : !payment.available
                              ? "Chưa mở thanh toán"
                              : "Nâng cấp ngay"}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>

          <div className="employer-subs-registered-section">
            <h3 className="employer-subs-registered-title">
              Gói dịch vụ đã đăng ký
            </h3>
            {!data.items?.length ? (
              <p>
                Chưa đăng ký gói trả phí. Bạn đang sử dụng gói Cơ bản miễn phí.
              </p>
            ) : (
              data.items.map((subscription) => (
                <div
                  className="employer-subs-registered-card"
                  key={subscription.id}
                >
                  <div className="employer-subs-registered-left">
                    <div className="employer-subs-icon-box">
                      <Briefcase size={24} />
                    </div>
                    <div className="employer-subs-registered-info">
                      <h4>{subscription.name}</h4>
                      <p>
                        {statusLabel[subscription.status] ||
                          subscription.status}{" "}
                        · {formatDate(subscription.starts_at)} –{" "}
                        {formatDate(subscription.ends_at)}
                      </p>
                    </div>
                  </div>
                  <div className="emp-sub-row-actions">
                    <button
                      type="button"
                      className="employer-subs-detail-btn"
                      onClick={() => setViewingSub(subscription)}
                    >
                      <Eye size={15} />
                      Xem chi tiết
                    </button>
                    {subscription.status === "ACTIVE" && (
                      <button
                        type="button"
                        className="emp-sub-cancel-btn"
                        disabled={busy}
                        onClick={() => setCancellingSub(subscription)}
                      >
                        <XCircle size={15} />
                        Hủy gói
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {data.orders?.length > 0 && (
            <div className="employer-subs-registered-section">
              <h3 className="employer-subs-registered-title">Đơn thanh toán</h3>
              {data.orders.map((order) => (
                <div
                  className="employer-subs-registered-card"
                  key={order.id}
                >
                  <div>
                    <strong>{order.plan_name}</strong>
                    <p>
                      Mã đơn: {order.reference} ·{" "}
                      {Number(order.amount || 0).toLocaleString("vi-VN")} đ
                    </p>
                  </div>
                  <div className="emp-qr-order-right">
                    <span className={`emp-qr-status is-${(order.status || "").toLowerCase()}`}>
                      {orderLabel[order.status] || order.status}
                    </span>
                    {order.status === "PENDING" && (
                      <button
                        type="button"
                        className="employer-subs-detail-btn"
                        onClick={() =>
                          setQrOrder({
                            id: order.id,
                            plan_id: order.plan_id,
                            plan_name: order.plan_name,
                            amount: order.amount,
                            reference: order.reference,
                            isPreview: false,
                          })
                        }
                      >
                        <QrCode size={15} />
                        Mã QR
                      </button>
                    )}
                  </div>
                </div>
              ))}
              <button
                type="button"
                className="button button-outline"
                onClick={() => setRevision((value) => value + 1)}
              >
                Kiểm tra trạng thái
              </button>
            </div>
          )}
        </>
      )}

      {viewingSub && (
        <DashboardModal
          title="Chi tiết gói dịch vụ"
          close={() => setViewingSub(null)}
        >
          <h3>{viewingSub.name}</h3>
          <p>Doanh nghiệp: {company?.name}</p>
          <p>
            Trạng thái: {statusLabel[viewingSub.status] || viewingSub.status}
          </p>
          <p>Ngày kích hoạt: {formatDate(viewingSub.starts_at)}</p>
          <p>Ngày hết hạn: {formatDate(viewingSub.ends_at)}</p>
          {viewingSub.status === "ACTIVE" && (
            <div className="emp-sub-modal-actions">
              <button
                type="button"
                className="emp-sub-cancel-btn"
                disabled={busy}
                onClick={() => {
                  const target = viewingSub;
                  setViewingSub(null);
                  setCancellingSub(target);
                }}
              >
                <XCircle size={15} />
                Hủy gói đang dùng
              </button>
            </div>
          )}
        </DashboardModal>
      )}

      {cancellingSub && (
        <DashboardModal
          title="Xác nhận hủy gói dịch vụ"
          className="emp-sub-cancel-modal"
          close={() => !busy && setCancellingSub(null)}
        >
          <div className="emp-sub-cancel-body">
            <div className="emp-sub-cancel-warning">
              <AlertTriangle size={20} />
              <div>
                <strong>Bạn có chắc muốn hủy {cancellingSub.name}?</strong>
                <p>
                  Quyền lợi Nổi bật / VIP sẽ kết thúc ngay lập tức và khoản phí
                  đã thanh toán sẽ không được hoàn lại. Tài khoản sẽ quay về{" "}
                  <strong>Gói Đăng Tin Cơ Bản (miễn phí)</strong> và bạn có thể
                  đăng ký gói khác bất cứ lúc nào.
                </p>
              </div>
            </div>
            <div className="emp-sub-modal-actions">
              <button
                type="button"
                className="emp-co-btn-ghost"
                disabled={busy}
                onClick={() => setCancellingSub(null)}
              >
                Giữ lại gói
              </button>
              <button
                type="button"
                className="emp-sub-cancel-confirm-btn"
                disabled={busy}
                onClick={() => cancelSubscription(cancellingSub.id)}
              >
                <XCircle size={15} />
                <span>{busy ? "Đang hủy…" : "Xác nhận hủy gói"}</span>
              </button>
            </div>
          </div>
        </DashboardModal>
      )}

      {qrOrder && (
        <DashboardModal
          title={`Thanh toán QR · ${qrOrder.plan_name}`}
          className="employer-qr-modal"
          close={closeQrModal}
        >
          <div className="emp-qr-layout">
            <div className="emp-qr-code-panel">
              <div className="emp-qr-img-box">
                <img
                  src={buildVietQrUrl(payment, qrOrder.amount, qrOrder.reference)}
                  alt={`Mã QR thanh toán ${payment.bankName} ${payment.account}`}
                  className="emp-qr-img"
                />
              </div>
              <p className="emp-qr-hint">
                Mở ứng dụng ngân hàng hoặc ví điện tử để quét mã VietQR
              </p>
            </div>

            <div className="emp-qr-info-panel">
              <div className="emp-qr-bank-badge">
                <QrCode size={15} />
                <span>Chuyển khoản ngân hàng 24/7 (VietQR)</span>
              </div>

              <dl className="emp-qr-details">
                <div>
                  <dt>Ngân hàng</dt>
                  <dd>{payment.bankName}</dd>
                </div>
                <div>
                  <dt>Số tài khoản</dt>
                  <dd className="emp-qr-copy-row">
                    <strong>{payment.account}</strong>
                    <button
                      type="button"
                      className="emp-qr-copy-btn"
                      onClick={() => copyValue("account", payment.account)}
                      title="Sao chép số tài khoản"
                    >
                      {copiedKey === "account" ? (
                        <Check size={14} />
                      ) : (
                        <Copy size={14} />
                      )}
                      <span>{copiedKey === "account" ? "Đã chép" : "Chép"}</span>
                    </button>
                  </dd>
                </div>
                <div>
                  <dt>Chủ tài khoản</dt>
                  <dd>
                    <strong>{payment.owner}</strong>
                  </dd>
                </div>
                <div>
                  <dt>Số tiền</dt>
                  <dd className="emp-qr-copy-row">
                    <strong className="emp-qr-amount">
                      {Number(qrOrder.amount || 0).toLocaleString("vi-VN")} đ
                    </strong>
                    <button
                      type="button"
                      className="emp-qr-copy-btn"
                      onClick={() => copyValue("amount", qrOrder.amount)}
                      title="Sao chép số tiền"
                    >
                      {copiedKey === "amount" ? (
                        <Check size={14} />
                      ) : (
                        <Copy size={14} />
                      )}
                      <span>{copiedKey === "amount" ? "Đã chép" : "Chép"}</span>
                    </button>
                  </dd>
                </div>
                <div>
                  <dt>Nội dung chuyển khoản</dt>
                  <dd className="emp-qr-copy-row">
                    <code className="emp-qr-ref">{qrOrder.reference}</code>
                    <button
                      type="button"
                      className="emp-qr-copy-btn"
                      onClick={() => copyValue("ref", qrOrder.reference)}
                      title="Sao chép nội dung chuyển khoản"
                    >
                      {copiedKey === "ref" ? (
                        <Check size={14} />
                      ) : (
                        <Copy size={14} />
                      )}
                      <span>{copiedKey === "ref" ? "Đã chép" : "Chép"}</span>
                    </button>
                  </dd>
                </div>
              </dl>

              <p className="emp-qr-admin-note">
                Sau khi chuyển khoản đúng số tiền và nội dung, đơn hàng sẽ được
                chuyển sang <strong>Quản trị viên</strong> đối soát và duyệt
                kích hoạt gói.
              </p>

              <div className="emp-qr-actions">
                {qrOrder.isPreview ? (
                  <button
                    type="button"
                    className="emp-co-btn-primary"
                    disabled={busy}
                    onClick={() => upgrade(qrOrder.plan_id)}
                  >
                    <QrCode size={15} />
                    <span>
                      {busy
                        ? "Đang tạo đơn…"
                        : "Tạo đơn & lấy mã giao dịch riêng"}
                    </span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      className="emp-co-btn-ghost"
                      disabled={busy}
                      onClick={() => cancelOrder(qrOrder.id)}
                    >
                      <XCircle size={15} />
                      <span>Hủy đơn</span>
                    </button>
                    <button
                      type="button"
                      className="emp-co-btn-primary"
                      disabled={busy}
                      onClick={markWaitingAdmin}
                    >
                      <CheckCircle2 size={15} />
                      <span>Tôi đã chuyển khoản (Chờ Admin duyệt)</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </DashboardModal>
      )}
    </section>
  );
}
