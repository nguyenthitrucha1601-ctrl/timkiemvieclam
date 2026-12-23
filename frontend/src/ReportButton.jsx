import { useState } from "react";
import { Flag, ShieldCheck, X } from "lucide-react";
import { api } from "./api";

export function VerifiedCompanyBadge({ verified }) {
  if (!verified) return null;
  return (
    <span
      title="Doanh nghiệp đã được TRUCHA xác minh"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        background: "#ecfdf5",
        color: "#047857",
        border: "1px solid #a7f3d0",
        padding: "2px 8px",
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 700,
        verticalAlign: "middle",
      }}
    >
      <ShieldCheck size={13} /> Đã xác minh
    </span>
  );
}

export function ReportViolationButton({ targetType, targetId, targetName, notify }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("Thông tin tuyển dụng không chính xác");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api("/reports", {
        method: "POST",
        body: { targetType, targetId: Number(targetId), reason, description: description.trim() },
      });
      notify?.(res.message || "Đã gửi báo cáo vi phạm.");
      setOpen(false);
      setDescription("");
    } catch (err) {
      notify?.(err.message || "Vui lòng đăng nhập để gửi báo cáo vi phạm.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="button button-outline"
        style={{ padding: "6px 12px", fontSize: 12.5, color: "#b91c1c", borderColor: "#fecaca", display: "inline-flex", alignItems: "center", gap: 6 }}
      >
        <Flag size={14} /> Báo cáo vi phạm
      </button>

      {open && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.5)", display: "grid", placeItems: "center", zIndex: 1200, padding: 16 }}>
          <form onSubmit={submit} className="card" style={{ width: "min(460px, 100%)", padding: 22, borderRadius: 16, background: "#fff", display: "grid", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0 }}>Báo cáo vi phạm</h3>
              <button type="button" onClick={() => setOpen(false)} style={{ border: "none", background: "none", cursor: "pointer" }}><X size={18} /></button>
            </div>
            <div style={{ fontSize: 13, color: "#475569" }}>
              Đối tượng: <strong>{targetName || `#${targetId}`}</strong>
            </div>
            <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 600 }}>
              Lý do báo cáo *
              <select value={reason} onChange={(e) => setReason(e.target.value)}>
                <option value="Thông tin tuyển dụng không chính xác">Thông tin tuyển dụng không chính xác</option>
                <option value="Nghi ngờ lừa đảo / thu phí bất hợp pháp">Nghi ngờ lừa đảo / thu phí bất hợp pháp</option>
                <option value="Mạo danh doanh nghiệp">Mạo danh doanh nghiệp</option>
                <option value="Nội dung phản cảm / vi phạm quy định">Nội dung phản cảm / vi phạm quy định</option>
                <option value="Khác">Lý do khác</option>
              </select>
            </label>
            <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 600 }}>
              Mô tả chi tiết
              <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Cung cấp thêm thông tin để Quản trị viên xác minh nhanh hơn..." />
            </label>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" className="button button-outline" onClick={() => setOpen(false)}>Hủy</button>
              <button type="submit" disabled={busy} className="button button-primary" style={{ background: "#b91c1c" }}>
                {busy ? "Đang gửi…" : "Gửi báo cáo"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
