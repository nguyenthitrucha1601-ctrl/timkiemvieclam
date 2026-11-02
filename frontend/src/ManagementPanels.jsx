import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, CreditCard, FileText, Landmark, Plus, Smartphone } from "lucide-react";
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
  return `https://img.vietqr.io/image/${bank}-${account}-compact2.svg?${query}`;
}

export function EmployerSubscriptions({ notify }) {
  const [params] = useSearchParams();
  const [method, setMethod] = useState("BANK");
  const [data, setData] = useState({
    items: [],
    orders: [],
    payment: { available: false },
  });
  const [plans, setPlans] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const pendingOrder = data.orders.find((order) => order.status === "PENDING");
  const qrUrl = paymentQrUrl(data.payment, pendingOrder);
  useEffect(() => {
    Promise.all([api("/employer/subscriptions"), api("/plans")])
      .then(([subscriptions, all]) => {
        setData(subscriptions);
        setPlans(all.items);
      })
      .catch((err) => setError(err.message));
  }, [refresh]);
  async function create(planId) {
    setBusy(true);
    setError("");
    try {
      await api("/employer/orders", { method: "POST", body: { planId, method } });
      setRefresh((x) => x + 1);
      notify(
        "Đã tạo yêu cầu chuyển khoản. Gói sẽ được kích hoạt sau khi đối chiếu giao dịch.",
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  async function cancel(id) {
    try {
      await api(`/employer/orders/${id}/cancel`, { method: "PATCH" });
      setRefresh((x) => x + 1);
      notify("Đã hủy đơn.");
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
      <h2 className="subheading">Gói đang sử dụng</h2>
      {data.items.length ? (
        <div className="card list-card">
          {data.items.map((s) => (
            <div className="list-row wrap" key={s.id}>
              <div>
                <strong>{s.name}</strong>
                <small>
                  {date(s.starts_at)} → {date(s.ends_at)}
                </small>
              </div>
              <span className={`status-badge status-${s.status.toLowerCase()}`}>
                {
                  {
                    ACTIVE: "Đang hiệu lực",
                    EXPIRED: "Hết hạn",
                    SCHEDULED: "Sắp có hiệu lực",
                  }[s.status]
                }
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="notice-panel">
          Bạn đang dùng chức năng tuyển dụng cơ bản. Tin đang tuyển vẫn hiển thị
          trong danh sách việc làm.
        </div>
      )}
      <h2 className="subheading">Chọn gói dịch vụ</h2>
      <div className="payment-choice" role="group" aria-label="Chọn phương thức thanh toán">
        <button type="button" className={method === "BANK" ? "selected" : ""} onClick={() => setMethod("BANK")}>
          <Landmark size={21} /><strong>Ngân hàng</strong><small>Vietcombank · VietQR</small>
        </button>
        <button type="button" className={method === "MOMO" ? "selected" : ""} onClick={() => setMethod("MOMO")}>
          <Smartphone size={21} /><strong>MoMo</strong><small>Quét VietQR trong MoMo</small>
        </button>
        <button type="button" className={method === "VISA" ? "selected" : ""} onClick={() => setMethod("VISA")}>
          <CreditCard size={21} /><strong>Visa</strong><small>Chưa kết nối cổng thẻ</small>
        </button>
      </div>
      {method === "MOMO" && <p className="payment-choice-note">MoMo sẽ chuyển tiền vào tài khoản Vietcombank bên dưới qua VietQR; đây là chuyển khoản, không phải cổng MoMo tự động.</p>}
      {method === "VISA" && <p className="payment-choice-note">Thanh toán thẻ Visa cần cổng thanh toán của đơn vị cung cấp. Trang chưa nhận thông tin thẻ.</p>}
      <div className="job-grid two-col">
        {plans
          .filter((p) => Number(p.price) > 0)
          .map((p) => (
            <div className={`card form-card${String(p.id) === params.get("plan") ? " payment-selected-plan" : ""}`} key={p.id}>
              <span className="eyebrow">
                {p.featured ? "ƯU TIÊN HIỂN THỊ" : "DỊCH VỤ TUYỂN DỤNG"}
              </span>
              <h3>{p.name}</h3>
              <p className="muted">{p.description}</p>
              <p className="plan-price">
                {amount(p.price)} <small>/ {p.duration_days} ngày</small>
              </p>
              <button
                className="button button-primary full"
                disabled={busy || !data.payment.available || method === "VISA"}
                onClick={() => create(p.id)}
              >
                <CreditCard size={17} />
                {method === "VISA" ? "Chưa hỗ trợ Visa" : data.payment.available
                  ? "Tạo đơn thanh toán"
                  : "Chưa mở thanh toán"}
              </button>
            </div>
          ))}
      </div>
      {!data.payment.available && (
        <p className="muted small-note">
          Thông tin nhận chuyển khoản chưa được cấu hình. Visa chưa được kết nối.
        </p>
      )}
      {data.payment.available && pendingOrder && (
        <div className="notice-panel bank-panel">
          <div>
            <strong>Thanh toán đơn {pendingOrder.reference}</strong>
            <p>
              {data.payment.bankName} · {data.payment.owner}
            </p>
            <p>Số tài khoản: <code>{data.payment.account}</code></p>
            <p>Số tiền: <strong>{amount(pendingOrder.amount)}</strong></p>
            <p>Nội dung chuyển khoản: <code>{pendingOrder.reference}</code></p>
            <p>
              Quét QR bằng ứng dụng ngân hàng hoặc MoMo. Kiểm tra đúng người nhận,
              số tiền và mã đơn trước khi xác nhận. Gói chỉ kích hoạt sau khi admin
              đối chiếu tiền nhận được.
            </p>
          </div>
          {qrUrl && (
            <img
              src={qrUrl}
              alt={`VietQR thanh toán ${amount(pendingOrder.amount)} cho đơn ${pendingOrder.reference}`}
            />
          )}
        </div>
      )}
      {data.payment.available && !pendingOrder && (
        <p className="payment-choice-note">Chọn gói và tạo đơn để nhận mã VietQR có sẵn số tiền cùng nội dung chuyển khoản.</p>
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
    <div className="dashboard-content">
      <h2 className="subheading">Đối chiếu thanh toán</h2>
      <p className="muted">Chỉ xác nhận sau khi kiểm tra tiền đã vào tài khoản Vietcombank, đúng số tiền và nội dung mã đơn.</p>
      {error && <p className="inline-error" role="alert">{error}</p>}
      {orders.length ? (
        <div className="card list-card">
          {orders.map((order) => (
            <div className="list-row wrap" key={order.id}>
              <div>
                <strong>{order.plan_name} · {amount(order.amount)}</strong>
                <small>{order.employer_email} · {order.method === "MOMO" ? "Quét VietQR bằng MoMo" : "Chuyển khoản ngân hàng"}</small>
                <small>Mã đơn: <code>{order.reference}</code> · {date(order.created_at)}</small>
                {order.confirmation_reference && <small>Mã giao dịch: {order.confirmation_reference}</small>}
              </div>
              <div className="row-actions">
                <span className={`status-badge status-${order.status.toLowerCase()}`}>
                  {order.status === "PENDING" ? "Chờ đối chiếu" : order.status === "PAID" ? "Đã xác nhận" : "Đã hủy"}
                </span>
                {order.status === "PENDING" && <button type="button" className="button button-outline" onClick={() => { setSelected(order); setTransaction(""); }}>Xác nhận</button>}
              </div>
            </div>
          ))}
        </div>
      ) : <EmptyState title="Chưa có đơn thanh toán" text="Đơn mua gói sẽ xuất hiện tại đây." />}
      {selected && (
        <form className="card form-card payment-confirm-form" onSubmit={confirm}>
          <h3>Xác nhận đơn {selected.reference}</h3>
          <p>Đối chiếu giao dịch {amount(selected.amount)} với sao kê Vietcombank trước khi nhập mã giao dịch.</p>
          <label htmlFor="payment-transaction">Mã giao dịch trên sao kê</label>
          <input id="payment-transaction" value={transaction} onChange={(event) => setTransaction(event.target.value)} minLength={6} maxLength={160} required />
          <div className="row-actions">
            <button className="button button-primary" type="submit" disabled={busy}>Xác nhận đã nhận tiền</button>
            <button className="button button-outline" type="button" onClick={() => setSelected(null)}>Hủy</button>
          </div>
        </form>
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
