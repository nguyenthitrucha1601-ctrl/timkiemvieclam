import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Flag,
  History,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import { api } from "./api";

function fmtTime(v) {
  if (!v) return "—";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleString("vi-VN");
}

export function AdminModerationTab({ notify }) {
  const [jobs, setJobs] = useState(null);
  const [status, setStatus] = useState("PENDING_REVIEW");
  const [keyword, setKeyword] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [previewJob, setPreviewJob] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState("");

  const fmtSalary = (min, max) => {
    if (!min && !max) return "Thỏa thuận";
    const fmt = (v) => `${Math.round(Number(v) / 1000000)} triệu`;
    if (min && max) return `${fmt(min)} – ${fmt(max)} VNĐ`;
    if (min) return `Từ ${fmt(min)} VNĐ`;
    return `Đến ${fmt(max)} VNĐ`;
  };

  const fmtWorkType = (wt) => ({
    "Toan thoi gian": "Toàn thời gian",
    "Ban thoi gian": "Bán thời gian",
    "Thuc tap": "Thực tập",
    "Tu xa": "Làm việc từ xa",
  }[wt] || wt || "—");

  const load = () => {
    const q = new URLSearchParams({ status, keyword });
    api(`/admin/moderation/jobs?${q.toString()}`)
      .then((res) => setJobs(Array.isArray(res) ? res : []))
      .catch(() => setJobs([]));
  };

  useEffect(load, [status]);

  async function approve(job) {
    setBusyId(job.id);
    try {
      const res = await api(`/admin/jobs/${job.id}/approve`, { method: "PATCH" });
      notify?.(res.message || "Đã duyệt tin tuyển dụng.");
      if (previewJob?.id === job.id) setPreviewJob(null);
      load();
    } catch (err) {
      notify?.(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function confirmReject(e) {
    e.preventDefault();
    if (!rejectTarget || !rejectReason.trim()) return;
    setBusyId(rejectTarget.id);
    try {
      const res = await api(`/admin/jobs/${rejectTarget.id}/reject`, {
        method: "PATCH",
        body: { reason: rejectReason.trim() },
      });
      notify?.(res.message || "Đã từ chối tin tuyển dụng.");
      setRejectTarget(null);
      setRejectReason("");
      load();
    } catch (err) {
      notify?.(err.message);
    } finally {
      setBusyId(null);
    }
  }

  const badge = (st) => {
    if (st === "PENDING_REVIEW") return { label: "Chờ duyệt", bg: "#fef3c7", color: "#92400e" };
    if (st === "REJECTED") return { label: "Đã từ chối", bg: "#fee2e2", color: "#991b1b" };
    return { label: "Đã duyệt", bg: "#d1fae5", color: "#065f46" };
  };

  const list = jobs || [];

  return (
    <section className="adm-extra-page">
      <div className="adm-extra-toolbar">
        <div className="adm-extra-filters">
          <input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && load()}
            placeholder="Tìm theo tiêu đề tin, tên công ty..."
          />
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="PENDING_REVIEW">Chờ duyệt</option>
            <option value="APPROVED">Đã duyệt</option>
            <option value="REJECTED">Đã từ chối</option>
            <option value="ALL">Tất cả trạng thái</option>
          </select>
        </div>
        <button type="button" className="adm-extra-btn-approve" onClick={load}>
          Tìm kiếm
        </button>
      </div>

      {jobs === null ? (
        <div className="adm-extra-empty">Đang tải danh sách tin tuyển dụng…</div>
      ) : list.length === 0 ? (
        <div className="adm-extra-empty">Không có tin tuyển dụng nào trong trạng thái này.</div>
      ) : (
        <div className="adm-extra-table-card">
          <table className="adm-extra-table">
            <thead>
              <tr>
                <th style={{ width: "33%" }}>Tin tuyển dụng</th>
                <th style={{ width: "22%" }}>Ngành nghề &amp; Địa điểm</th>
                <th style={{ width: "11%" }}>Hạn nộp</th>
                <th style={{ width: "12%" }}>Trạng thái</th>
                <th style={{ width: "22%", textAlign: "right" }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {list.map((j) => {
                const b = badge(j.moderation_status);
                return (
                  <tr key={j.id}>
                    <td>
                      <button
                        type="button"
                        onClick={() => setPreviewJob(j)}
                        className="adm-extra-row-title"
                        style={{ background: "none", border: 0, padding: 0, cursor: "pointer", textAlign: "left", fontWeight: 700, color: "#30251d" }}
                        title="Xem chi tiết bài tuyển dụng"
                      >
                        {j.title}
                      </button>
                      <div className="adm-extra-row-sub">{j.company_name}</div>
                      {j.rejection_reason && (
                        <div className="adm-extra-row-reason">Lý do từ chối: {j.rejection_reason}</div>
                      )}
                    </td>
                    <td>
                      <div className="adm-extra-row-text">{j.category || "—"}</div>
                      <div className="adm-extra-row-sub">{j.location || "Toàn quốc"}</div>
                    </td>
                    <td className="adm-extra-row-text" style={{ whiteSpace: "nowrap" }}>
                      {j.expires_at || "—"}
                    </td>
                    <td>
                      <span className="adm-extra-badge" style={{ background: b.bg, color: b.color }}>
                        <i style={{ background: b.color }} />
                        {b.label}
                      </span>
                    </td>
                    <td>
                      <div className="adm-extra-row-actions">
                        <button
                          type="button"
                          onClick={() => setPreviewJob(j)}
                          className="adm-extra-btn-reject sm"
                          style={{ color: "#49301f", borderColor: "#dfcebb", background: "#fff9f2" }}
                          title="Xem chi tiết nội dung tin"
                        >
                          <Eye size={14} /> Xem
                        </button>
                        {j.moderation_status !== "APPROVED" && (
                          <button
                            type="button"
                            disabled={busyId === j.id}
                            onClick={() => approve(j)}
                            className="adm-extra-btn-approve sm"
                          >
                            <CheckCircle2 size={14} /> Duyệt
                          </button>
                        )}
                        {j.moderation_status !== "REJECTED" && (
                          <button
                            type="button"
                            disabled={busyId === j.id}
                            onClick={() => {
                              setRejectTarget(j);
                              setRejectReason("");
                            }}
                            className="adm-extra-btn-reject sm"
                          >
                            <XCircle size={14} /> Từ chối
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {previewJob && (() => {
        const b = badge(previewJob.moderation_status);
        return (
          <div className="modal-backdrop" onClick={() => setPreviewJob(null)}>
            <div
              className="modal card"
              role="dialog"
              aria-modal="true"
              style={{ maxWidth: 680, width: "92vw", maxHeight: "88vh", display: "flex", flexDirection: "column", padding: "22px 24px" }}
              onClick={(e) => e.stopPropagation()}
            >
              <button type="button" className="modal-close" onClick={() => setPreviewJob(null)}>×</button>
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, paddingRight: 28, marginBottom: 14 }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: 19, color: "#30251d" }}>{previewJob.title}</h3>
                  <div style={{ marginTop: 4, fontSize: 13.5, color: "#65452f", fontWeight: 600 }}>
                    {previewJob.company_name || "Doanh nghiệp"}
                  </div>
                </div>
                <span className="adm-extra-badge" style={{ background: b.bg, color: b.color, flexShrink: 0 }}>
                  <i style={{ background: b.color }} />
                  {b.label}
                </span>
              </div>

              <div style={{ overflowY: "auto", display: "grid", gap: 14, paddingRight: 4 }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "10px 16px", background: "#fff9f2", border: "1px solid #dfcebb", borderRadius: 12, padding: "12px 16px", fontSize: 13.5, color: "#30251d" }}>
                  <div><span style={{ color: "#7a6657" }}>Ngành nghề:</span> <strong>{previewJob.category || "—"}</strong></div>
                  <div><span style={{ color: "#7a6657" }}>Mức lương:</span> <strong>{fmtSalary(previewJob.salary_min, previewJob.salary_max)}</strong></div>
                  <div><span style={{ color: "#7a6657" }}>Địa điểm:</span> <strong>{previewJob.location || "Toàn quốc"}{previewJob.address ? ` (${previewJob.address})` : ""}</strong></div>
                  <div><span style={{ color: "#7a6657" }}>Hình thức:</span> <strong>{fmtWorkType(previewJob.work_type)}</strong></div>
                  <div><span style={{ color: "#7a6657" }}>Cấp bậc:</span> <strong>{previewJob.level || "—"}</strong></div>
                  <div><span style={{ color: "#7a6657" }}>Số lượng / Hạn nộp:</span> <strong>{previewJob.headcount || 1} người · {previewJob.expires_at || "—"}</strong></div>
                </div>

                <div>
                  <div style={{ fontWeight: 700, fontSize: 14, color: "#30251d", marginBottom: 4 }}>Mô tả công việc</div>
                  <div style={{ whiteSpace: "pre-wrap", fontSize: 13.5, lineHeight: 1.6, color: "#49301f", background: "#fcfaf7", border: "1px solid #ede2d4", borderRadius: 10, padding: "10px 14px" }}>
                    {previewJob.description || "Chưa có mô tả chi tiết."}
                  </div>
                </div>

                <div>
                  <div style={{ fontWeight: 700, fontSize: 14, color: "#30251d", marginBottom: 4 }}>Yêu cầu ứng viên</div>
                  <div style={{ whiteSpace: "pre-wrap", fontSize: 13.5, lineHeight: 1.6, color: "#49301f", background: "#fcfaf7", border: "1px solid #ede2d4", borderRadius: 10, padding: "10px 14px" }}>
                    {previewJob.requirements || "Không có yêu cầu đặc biệt."}
                  </div>
                </div>

                {previewJob.benefits && (
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14, color: "#30251d", marginBottom: 4 }}>Quyền lợi</div>
                    <div style={{ whiteSpace: "pre-wrap", fontSize: 13.5, lineHeight: 1.6, color: "#49301f", background: "#fcfaf7", border: "1px solid #ede2d4", borderRadius: 10, padding: "10px 14px" }}>
                      {previewJob.benefits}
                    </div>
                  </div>
                )}

                {previewJob.rejection_reason && (
                  <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 10, padding: "10px 14px", fontSize: 13, color: "#991b1b" }}>
                    <strong>Lý do từ chối trước đó:</strong> {previewJob.rejection_reason}
                  </div>
                )}
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16, paddingTop: 12, borderTop: "1px solid #ede2d4" }}>
                <button type="button" className="button button-outline" onClick={() => setPreviewJob(null)}>Đóng</button>
                {previewJob.moderation_status !== "REJECTED" && (
                  <button
                    type="button"
                    disabled={busyId === previewJob.id}
                    onClick={() => {
                      const target = previewJob;
                      setPreviewJob(null);
                      setRejectTarget(target);
                      setRejectReason("");
                    }}
                    className="adm-extra-btn-reject"
                  >
                    <XCircle size={15} /> Từ chối
                  </button>
                )}
                {previewJob.moderation_status !== "APPROVED" && (
                  <button
                    type="button"
                    disabled={busyId === previewJob.id}
                    onClick={() => approve(previewJob)}
                    className="adm-extra-btn-approve"
                  >
                    <CheckCircle2 size={15} /> Duyệt tin ngay
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {rejectTarget && (
        <div className="modal-backdrop" onClick={() => setRejectTarget(null)}>
          <div className="modal card" role="dialog" aria-modal="true" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <button type="button" className="modal-close" onClick={() => setRejectTarget(null)}>×</button>
            <form onSubmit={confirmReject} style={{ display: "grid", gap: 12 }}>
              <h3 style={{ margin: 0, color: "#30251d" }}>Từ chối tin tuyển dụng</h3>
              <p style={{ margin: 0, fontSize: 13.5, color: "#65452f" }}>
                Nhập lý do từ chối cho tin <strong>{rejectTarget.title}</strong> để nhà tuyển dụng chỉnh sửa lại.
              </p>
              <textarea
                rows={3}
                required
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Ví dụ: Nội dung mô tả công việc chưa rõ ràng hoặc thiếu mức lương..."
                style={{ width: "100%", padding: 10, borderRadius: 10, border: "1px solid #dfcebb", font: "inherit" }}
              />
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                <button type="button" className="button button-outline" onClick={() => setRejectTarget(null)}>Hủy</button>
                <button type="submit" disabled={busyId === rejectTarget.id || !rejectReason.trim()} className="adm-extra-btn-reject" style={{ background: "#b91c1c", color: "#fff", borderColor: "#b91c1c" }}>
                  Xác nhận từ chối
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

export function AdminVerificationsTab({ notify }) {
  const [items, setItems] = useState(null);
  const [status, setStatus] = useState("ALL");
  const [keyword, setKeyword] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [previewJob, setPreviewJob] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState("");

  const fmtSalary = (min, max) => {
    if (!min && !max) return "Thỏa thuận";
    const fmt = (v) => `${Math.round(Number(v) / 1000000)} triệu`;
    if (min && max) return `${fmt(min)} – ${fmt(max)} VNĐ`;
    if (min) return `Từ ${fmt(min)} VNĐ`;
    return `Đến ${fmt(max)} VNĐ`;
  };

  const fmtWorkType = (wt) => ({
    "Toan thoi gian": "Toàn thời gian",
    "Ban thoi gian": "Bán thời gian",
    "Thuc tap": "Thực tập",
    "Tu xa": "Làm việc từ xa",
  }[wt] || wt || "—");

  const load = () => {
    api(`/admin/verifications?status=${encodeURIComponent(status)}`)
      .then((res) => setItems(Array.isArray(res) ? res : []))
      .catch(() => setItems([]));
  };

  useEffect(load, [status]);

  async function approveCompany(co) {
    setBusyId(co.id);
    try {
      const res = await api(`/admin/companies/${co.id}/verify`, {
        method: "PATCH",
        body: { decision: "VERIFIED", reason: "" },
      });
      notify?.(res.message || "Đã xác minh doanh nghiệp.");
      load();
    } catch (err) {
      notify?.(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function confirmRejectCompany(e) {
    e.preventDefault();
    if (!rejectTarget || !rejectReason.trim()) return;
    setBusyId(rejectTarget.id);
    try {
      const res = await api(`/admin/companies/${rejectTarget.id}/verify`, {
        method: "PATCH",
        body: { decision: "REJECTED", reason: rejectReason.trim() },
      });
      notify?.(res.message || "Đã từ chối hồ sơ xác minh.");
      setRejectTarget(null);
      setRejectReason("");
      load();
    } catch (err) {
      notify?.(err.message);
    } finally {
      setBusyId(null);
    }
  }

  const stBadge = (st) => {
    if (st === "VERIFIED") return { label: "Đã xác minh", bg: "#d1fae5", color: "#065f46" };
    if (st === "PENDING") return { label: "Chờ xác minh", bg: "#fef3c7", color: "#92400e" };
    if (st === "REJECTED") return { label: "Từ chối", bg: "#fee2e2", color: "#991b1b" };
    return { label: "Chưa xác minh", bg: "#f1f5f9", color: "#475569" };
  };

  const list = (items || []).filter((co) => {
    if (!keyword.trim()) return true;
    const q = keyword.trim().toLowerCase();
    return `${co.name || ""} ${co.tax_code || ""} ${co.industry || ""}`.toLowerCase().includes(q);
  });

  return (
    <section className="adm-extra-page">
      <div className="adm-extra-toolbar">
        <div className="adm-extra-filters">
          <input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Tìm tên doanh nghiệp, mã số thuế..."
          />
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="ALL">Tất cả trạng thái</option>
            <option value="PENDING">Chờ xác minh</option>
            <option value="VERIFIED">Đã xác minh</option>
            <option value="REJECTED">Từ chối</option>
            <option value="UNVERIFIED">Chưa xác minh</option>
          </select>
        </div>
      </div>

      {items === null ? (
        <div className="adm-extra-empty">Đang tải danh sách doanh nghiệp…</div>
      ) : list.length === 0 ? (
        <div className="adm-extra-empty">Không tìm thấy doanh nghiệp phù hợp.</div>
      ) : (
        <div className="adm-extra-table-card">
          <table className="adm-extra-table">
            <thead>
              <tr>
                <th style={{ width: "32%" }}>Doanh nghiệp</th>
                <th style={{ width: "26%" }}>Ngành nghề &amp; Địa điểm</th>
                <th style={{ width: "14%" }}>MST / GPKD</th>
                <th style={{ width: "12%" }}>Trạng thái</th>
                <th style={{ width: "16%", textAlign: "right" }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {list.map((co) => {
                const b = stBadge(co.verification_status);
                return (
                  <tr key={co.id}>
                    <td>
                      <strong className="adm-extra-row-title">{co.name}</strong>
                      {co.rejection_reason && (
                        <div className="adm-extra-row-reason">Lý do: {co.rejection_reason}</div>
                      )}
                    </td>
                    <td>
                      <div className="adm-extra-row-text">{co.industry || "Chưa rõ ngành"}</div>
                      <div className="adm-extra-row-sub">{co.location || "—"}</div>
                    </td>
                    <td>
                      <div className="adm-extra-row-text">{co.tax_code || "—"}</div>
                      {co.document_url && (
                        <a href={co.document_url} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: "#7a5330", fontWeight: 600, textDecoration: "underline" }}>
                          Xem GPKD
                        </a>
                      )}
                    </td>
                    <td>
                      <span className="adm-extra-badge" style={{ background: b.bg, color: b.color }}>
                        <i style={{ background: b.color }} />
                        {b.label}
                      </span>
                    </td>
                    <td>
                      <div className="adm-extra-row-actions">
                        {co.verification_status !== "VERIFIED" && (
                          <button
                            type="button"
                            disabled={busyId === co.id}
                            onClick={() => approveCompany(co)}
                            className="adm-extra-btn-approve sm"
                          >
                            <ShieldCheck size={14} /> Xác minh
                          </button>
                        )}
                        {co.verification_status !== "REJECTED" && (
                          <button
                            type="button"
                            disabled={busyId === co.id}
                            onClick={() => {
                              setRejectTarget(co);
                              setRejectReason("");
                            }}
                            className="adm-extra-btn-reject sm"
                          >
                            <XCircle size={14} /> Từ chối
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {previewJob && (() => {
        const b = badge(previewJob.moderation_status);
        return (
          <div className="modal-backdrop" onClick={() => setPreviewJob(null)}>
            <div
              className="modal card"
              role="dialog"
              aria-modal="true"
              style={{ maxWidth: 680, width: "92vw", maxHeight: "88vh", display: "flex", flexDirection: "column", padding: "22px 24px" }}
              onClick={(e) => e.stopPropagation()}
            >
              <button type="button" className="modal-close" onClick={() => setPreviewJob(null)}>×</button>
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, paddingRight: 28, marginBottom: 14 }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: 19, color: "#30251d" }}>{previewJob.title}</h3>
                  <div style={{ marginTop: 4, fontSize: 13.5, color: "#65452f", fontWeight: 600 }}>
                    {previewJob.company_name || "Doanh nghiệp"}
                  </div>
                </div>
                <span className="adm-extra-badge" style={{ background: b.bg, color: b.color, flexShrink: 0 }}>
                  <i style={{ background: b.color }} />
                  {b.label}
                </span>
              </div>

              <div style={{ overflowY: "auto", display: "grid", gap: 14, paddingRight: 4 }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "10px 16px", background: "#fff9f2", border: "1px solid #dfcebb", borderRadius: 12, padding: "12px 16px", fontSize: 13.5, color: "#30251d" }}>
                  <div><span style={{ color: "#7a6657" }}>Ngành nghề:</span> <strong>{previewJob.category || "—"}</strong></div>
                  <div><span style={{ color: "#7a6657" }}>Mức lương:</span> <strong>{fmtSalary(previewJob.salary_min, previewJob.salary_max)}</strong></div>
                  <div><span style={{ color: "#7a6657" }}>Địa điểm:</span> <strong>{previewJob.location || "Toàn quốc"}{previewJob.address ? ` (${previewJob.address})` : ""}</strong></div>
                  <div><span style={{ color: "#7a6657" }}>Hình thức:</span> <strong>{fmtWorkType(previewJob.work_type)}</strong></div>
                  <div><span style={{ color: "#7a6657" }}>Cấp bậc:</span> <strong>{previewJob.level || "—"}</strong></div>
                  <div><span style={{ color: "#7a6657" }}>Số lượng / Hạn nộp:</span> <strong>{previewJob.headcount || 1} người · {previewJob.expires_at || "—"}</strong></div>
                </div>

                <div>
                  <div style={{ fontWeight: 700, fontSize: 14, color: "#30251d", marginBottom: 4 }}>Mô tả công việc</div>
                  <div style={{ whiteSpace: "pre-wrap", fontSize: 13.5, lineHeight: 1.6, color: "#49301f", background: "#fcfaf7", border: "1px solid #ede2d4", borderRadius: 10, padding: "10px 14px" }}>
                    {previewJob.description || "Chưa có mô tả chi tiết."}
                  </div>
                </div>

                <div>
                  <div style={{ fontWeight: 700, fontSize: 14, color: "#30251d", marginBottom: 4 }}>Yêu cầu ứng viên</div>
                  <div style={{ whiteSpace: "pre-wrap", fontSize: 13.5, lineHeight: 1.6, color: "#49301f", background: "#fcfaf7", border: "1px solid #ede2d4", borderRadius: 10, padding: "10px 14px" }}>
                    {previewJob.requirements || "Không có yêu cầu đặc biệt."}
                  </div>
                </div>

                {previewJob.benefits && (
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14, color: "#30251d", marginBottom: 4 }}>Quyền lợi</div>
                    <div style={{ whiteSpace: "pre-wrap", fontSize: 13.5, lineHeight: 1.6, color: "#49301f", background: "#fcfaf7", border: "1px solid #ede2d4", borderRadius: 10, padding: "10px 14px" }}>
                      {previewJob.benefits}
                    </div>
                  </div>
                )}

                {previewJob.rejection_reason && (
                  <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 10, padding: "10px 14px", fontSize: 13, color: "#991b1b" }}>
                    <strong>Lý do từ chối trước đó:</strong> {previewJob.rejection_reason}
                  </div>
                )}
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16, paddingTop: 12, borderTop: "1px solid #ede2d4" }}>
                <button type="button" className="button button-outline" onClick={() => setPreviewJob(null)}>Đóng</button>
                {previewJob.moderation_status !== "REJECTED" && (
                  <button
                    type="button"
                    disabled={busyId === previewJob.id}
                    onClick={() => {
                      const target = previewJob;
                      setPreviewJob(null);
                      setRejectTarget(target);
                      setRejectReason("");
                    }}
                    className="adm-extra-btn-reject"
                  >
                    <XCircle size={15} /> Từ chối
                  </button>
                )}
                {previewJob.moderation_status !== "APPROVED" && (
                  <button
                    type="button"
                    disabled={busyId === previewJob.id}
                    onClick={() => approve(previewJob)}
                    className="adm-extra-btn-approve"
                  >
                    <CheckCircle2 size={15} /> Duyệt tin ngay
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {rejectTarget && (
        <div className="modal-backdrop" onClick={() => setRejectTarget(null)}>
          <div className="modal card" role="dialog" aria-modal="true" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <button type="button" className="modal-close" onClick={() => setRejectTarget(null)}>×</button>
            <form onSubmit={confirmRejectCompany} style={{ display: "grid", gap: 12 }}>
              <h3 style={{ margin: 0, color: "#30251d" }}>Từ chối xác minh doanh nghiệp</h3>
              <p style={{ margin: 0, fontSize: 13.5, color: "#65452f" }}>
                Nhập lý do từ chối xác minh cho <strong>{rejectTarget.name}</strong>.
              </p>
              <textarea
                rows={3}
                required
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Ví dụ: Mã số thuế chưa khớp với giấy phép kinh doanh..."
                style={{ width: "100%", padding: 10, borderRadius: 10, border: "1px solid #dfcebb", font: "inherit" }}
              />
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                <button type="button" className="button button-outline" onClick={() => setRejectTarget(null)}>Hủy</button>
                <button type="submit" disabled={busyId === rejectTarget.id || !rejectReason.trim()} className="adm-extra-btn-reject" style={{ background: "#b91c1c", color: "#fff", borderColor: "#b91c1c" }}>
                  Xác nhận từ chối
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

export function AdminReportsTab({ notify }) {
  const [reports, setReports] = useState(null);
  const [status, setStatus] = useState("ALL");
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({ status: "RESOLVED", note: "", lockJob: false, lockAccount: false });

  const load = () => {
    api(`/admin/reports?status=${encodeURIComponent(status)}`)
      .then((res) => setReports(Array.isArray(res) ? res : []))
      .catch(() => setReports([]));
  };

  useEffect(load, [status]);

  async function submitHandle(e) {
    e.preventDefault();
    if (!selected) return;
    try {
      const res = await api(`/admin/reports/${selected.id}`, {
        method: "PATCH",
        body: form,
      });
      notify?.(res.message || "Đã xử lý báo cáo vi phạm.");
      setSelected(null);
      load();
    } catch (err) {
      notify?.(err.message);
    }
  }

  return (
    <section className="card" style={{ padding: 22, borderRadius: 16, display: "grid", gap: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
        <div>
          <span className="eyebrow">AN TOÀN HỆ THỐNG</span>
          <h2 style={{ margin: "4px 0 0" }}>Quản lý báo cáo vi phạm</h2>
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="ALL">Tất cả trạng thái</option>
          <option value="NEW">Mới</option>
          <option value="IN_PROGRESS">Đang xử lý</option>
          <option value="RESOLVED">Đã giải quyết</option>
          <option value="REJECTED">Từ chối</option>
        </select>
      </div>

      {reports === null ? (
        <p>Đang tải báo cáo…</p>
      ) : reports.length === 0 ? (
        <p style={{ color: "#64748b" }}>Chưa có báo cáo vi phạm nào.</p>
      ) : (
        <div style={{ display: "grid", gap: 10 }}>
          {reports.map((r) => (
            <div key={r.id} style={{ border: "1px solid #dce8e0", borderRadius: 12, padding: 14, display: "grid", gap: 6 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Flag size={16} color="#b91c1c" />
                  <strong>[{r.target_type === "JOB" ? "Tin tuyển dụng" : "Doanh nghiệp"}] {r.target_name}</strong>
                </div>
                <span style={{ fontSize: 12, fontWeight: 700, padding: "3px 10px", borderRadius: 999, background: r.status === "RESOLVED" ? "#d1fae5" : r.status === "REJECTED" ? "#e2e8f0" : "#fee2e2", color: r.status === "RESOLVED" ? "#065f46" : r.status === "REJECTED" ? "#475569" : "#991b1b" }}>
                  {r.status}
                </span>
              </div>
              <div style={{ fontSize: 13.5 }}><strong>Lý do:</strong> {r.reason}</div>
              {r.description && <div style={{ fontSize: 13, color: "#334155" }}>{r.description}</div>}
              <div style={{ fontSize: 12, color: "#64748b" }}>
                Người báo cáo: {r.reporter_name} ({r.reporter_email}) · {fmtTime(r.created_at)}
              </div>
              {r.history?.length > 0 && (
                <div style={{ fontSize: 12, background: "#f8fbf9", padding: 8, borderRadius: 8 }}>
                  <strong>Lịch sử xử lý:</strong>
                  {r.history.map((h, i) => (
                    <div key={i}>• {h.actor}: {h.action} {h.note ? `— ${h.note}` : ""} ({fmtTime(h.time)})</div>
                  ))}
                </div>
              )}
              <div>
                <button
                  type="button"
                  className="button button-primary"
                  style={{ padding: "5px 12px", fontSize: 12.5 }}
                  onClick={() => {
                    setSelected(r);
                    setForm({ status: "RESOLVED", note: r.resolution_note || "", lockJob: false, lockAccount: false });
                  }}
                >
                  Xử lý báo cáo
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {selected && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.5)", display: "grid", placeItems: "center", zIndex: 1200, padding: 16 }}>
          <form onSubmit={submitHandle} className="card" style={{ width: "min(480px, 100%)", padding: 22, borderRadius: 16, background: "#fff", display: "grid", gap: 12 }}>
            <h3 style={{ margin: 0 }}>Xử lý báo cáo #{selected.id}</h3>
            <label style={{ display: "grid", gap: 4, fontSize: 13.5, fontWeight: 600 }}>
              Trạng thái xử lý
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="IN_PROGRESS">Đang xử lý</option>
                <option value="RESOLVED">Đã giải quyết</option>
                <option value="REJECTED">Từ chối báo cáo</option>
              </select>
            </label>
            {selected.target_type === "JOB" && (
              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5 }}>
                <input type="checkbox" checked={form.lockJob} onChange={(e) => setForm({ ...form, lockJob: e.target.checked })} />
                Khóa (đóng) tin tuyển dụng vi phạm ngay lập tức
              </label>
            )}
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5 }}>
              <input type="checkbox" checked={form.lockAccount} onChange={(e) => setForm({ ...form, lockAccount: e.target.checked })} />
              Khóa tài khoản vi phạm (thu hồi phiên đăng nhập)
            </label>
            <label style={{ display: "grid", gap: 4, fontSize: 13.5, fontWeight: 600 }}>
              Ghi chú xử lý
              <textarea rows={3} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Ghi lại kết quả xác minh và hướng xử lý..." />
            </label>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" className="button button-outline" onClick={() => setSelected(null)}>Hủy</button>
              <button type="submit" className="button button-primary">Lưu xử lý</button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}

export function AdminArticlesTab({ notify }) {
  const [items, setItems] = useState(null);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ title: "", category: "CV & Hồ sơ", image: "", excerpt: "", body: "", status: "PUBLISHED" });
  const [busy, setBusy] = useState(false);

  const load = () => {
    api("/admin/articles")
      .then((res) => setItems(Array.isArray(res) ? res : []))
      .catch(() => setItems([]));
  };

  useEffect(load, []);

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api(editing ? `/admin/articles/${editing.id}` : "/admin/articles", {
        method: editing ? "PUT" : "POST",
        body: form,
      });
      notify?.(res.message || "Đã lưu bài viết.");
      setEditing(null);
      setForm({ title: "", category: "CV & Hồ sơ", image: "", excerpt: "", body: "", status: "PUBLISHED" });
      load();
    } catch (err) {
      notify?.(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(id) {
    if (!window.confirm("Bạn có chắc muốn xóa bài viết này?")) return;
    try {
      const res = await api(`/admin/articles/${id}`, { method: "DELETE" });
      notify?.(res.message);
      load();
    } catch (err) {
      notify?.(err.message);
    }
  }

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <section className="card" style={{ padding: 22, borderRadius: 16 }}>
        <span className="eyebrow">QUẢN LÝ NỘI DUNG (CMS)</span>
        <h2 style={{ margin: "4px 0 14px" }}>{editing ? `Chỉnh sửa bài viết #${editing.id}` : "Thêm bài viết Góc nghề nghiệp mới"}</h2>
        <form onSubmit={save} style={{ display: "grid", gap: 12 }}>
          <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: 10 }}>
            <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 600 }}>
              Tiêu đề *
              <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Tiêu đề bài viết..." />
            </label>
            <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 600 }}>
              Danh mục *
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                <option value="CV & Hồ sơ">CV & Hồ sơ</option>
                <option value="Phỏng vấn">Phỏng vấn</option>
                <option value="Công nghệ">Công nghệ</option>
                <option value="Kỹ năng làm việc">Kỹ năng làm việc</option>
                <option value="Thị trường lao động">Thị trường lao động</option>
              </select>
            </label>
            <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 600 }}>
              Trạng thái
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="PUBLISHED">Hiển thị công khai</option>
                <option value="HIDDEN">Đang ẩn</option>
              </select>
            </label>
          </div>
          <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 600 }}>
            Đường dẫn ảnh bìa (tùy chọn)
            <input value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} placeholder="/images/article-cv.jpg hoặc https://..." />
          </label>
          <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 600 }}>
            Tóm tắt ngắn *
            <textarea required rows={2} value={form.excerpt} onChange={(e) => setForm({ ...form, excerpt: e.target.value })} />
          </label>
          <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 600 }}>
            Nội dung chi tiết *
            <textarea required rows={5} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
          </label>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="submit" disabled={busy} className="button button-primary">
              <Plus size={15} /> {editing ? "Cập nhật bài viết" : "Đăng bài viết"}
            </button>
            {editing && (
              <button type="button" className="button button-outline" onClick={() => { setEditing(null); setForm({ title: "", category: "CV & Hồ sơ", image: "", excerpt: "", body: "", status: "PUBLISHED" }); }}>
                Hủy sửa
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="card" style={{ padding: 22, borderRadius: 16 }}>
        <h3 style={{ margin: "0 0 12px" }}>Danh sách bài viết ({items?.length || 0})</h3>
        {items === null ? (
          <p>Đang tải…</p>
        ) : (
          <div style={{ display: "grid", gap: 10 }}>
            {items.map((a) => (
              <div key={a.id} style={{ border: "1px solid #dce8e0", borderRadius: 12, padding: 12, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <div>
                  <strong style={{ fontSize: 15 }}>{a.title}</strong>
                  <div style={{ fontSize: 12.5, color: "#64748b", marginTop: 2 }}>
                    {a.category} · {a.status === "PUBLISHED" ? "Đang hiển thị" : "Đang ẩn"} · {a.views || 0} lượt xem
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    className="button button-outline"
                    style={{ padding: "5px 10px", fontSize: 12.5 }}
                    onClick={() => {
                      setEditing(a);
                      setForm({ title: a.title, category: a.category, image: a.image || "", excerpt: a.excerpt, body: a.body, status: a.status });
                    }}
                  >
                    <Pencil size={13} /> Sửa
                  </button>
                  <button type="button" className="button button-outline" style={{ padding: "5px 10px", fontSize: 12.5, color: "#b91c1c" }} onClick={() => remove(a.id)}>
                    <Trash2 size={13} /> Xóa
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function AdminAuditAndExportsTab({ notify }) {
  const [data, setData] = useState({ items: [], total: 0, page: 1, size: 20 });
  const [keyword, setKeyword] = useState("");
  const [role, setRole] = useState("");
  const [page, setPage] = useState(1);
  const [exportKw, setExportKw] = useState("");
  const [exportStatus, setExportStatus] = useState("");

  useEffect(() => {
    const q = new URLSearchParams({ keyword, role, page: String(page), size: "15" });
    api(`/admin/audit-logs?${q.toString()}`)
      .then(setData)
      .catch(() => {});
  }, [keyword, role, page]);

  function downloadExcel(type) {
    const q = new URLSearchParams();
    if (exportKw.trim()) q.set("keyword", exportKw.trim());
    if (exportStatus.trim()) q.set("status", exportStatus.trim());
    window.open(`/api/admin/exports/${type}?${q.toString()}`, "_blank");
    notify?.(`Đang tải báo cáo Excel (${type})…`);
  }

  const totalPages = Math.max(1, Math.ceil((data.total || 0) / 15));

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <section className="card" style={{ padding: 22, borderRadius: 16 }}>
        <span className="eyebrow" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <FileSpreadsheet size={14} /> XUẤT BÁO CÁO EXCEL (.XLSX)
        </span>
        <h2 style={{ margin: "4px 0 12px" }}>Xuất dữ liệu hệ thống theo bộ lọc</h2>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
          <input value={exportKw} onChange={(e) => setExportKw(e.target.value)} placeholder="Lọc theo từ khóa (tùy chọn)..." style={{ minWidth: 220 }} />
          <input value={exportStatus} onChange={(e) => setExportStatus(e.target.value)} placeholder="Lọc trạng thái (VD: OPEN, PAID...)" style={{ minWidth: 220 }} />
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {[
            ["users", "Báo cáo Người dùng"],
            ["companies", "Báo cáo Doanh nghiệp"],
            ["jobs", "Báo cáo Tin tuyển dụng"],
            ["applications", "Báo cáo Hồ sơ ứng tuyển"],
            ["revenue", "Báo cáo Doanh thu"],
          ].map(([type, label]) => (
            <button key={type} type="button" onClick={() => downloadExcel(type)} className="button button-primary" style={{ padding: "8px 14px", fontSize: 13 }}>
              <Download size={15} /> {label}
            </button>
          ))}
        </div>
      </section>

      <section className="card" style={{ padding: 22, borderRadius: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
          <div>
            <span className="eyebrow" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <History size={14} /> NHẬT KÝ HOẠT ĐỘNG
            </span>
            <h2 style={{ margin: "4px 0 0" }}>Nhật ký thao tác hệ thống ({data.total || 0})</h2>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input value={keyword} onChange={(e) => { setKeyword(e.target.value); setPage(1); }} placeholder="Tìm người thực hiện, hành động..." />
            <select value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}>
              <option value="">Tất cả vai trò</option>
              <option value="ADMIN">Admin</option>
              <option value="EMPLOYER">Nhà tuyển dụng</option>
              <option value="CANDIDATE">Ứng viên</option>
              <option value="SYSTEM">Hệ thống</option>
            </select>
          </div>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ textAlign: "left", borderBottom: "1px solid #e2e8f0", color: "#475569" }}>
                <th style={{ padding: 8 }}>Thời gian</th>
                <th style={{ padding: 8 }}>Người thực hiện</th>
                <th style={{ padding: 8 }}>Vai trò</th>
                <th style={{ padding: 8 }}>Hành động</th>
                <th style={{ padding: 8 }}>Đối tượng</th>
                <th style={{ padding: 8 }}>Chi tiết</th>
              </tr>
            </thead>
            <tbody>
              {(data.items || []).map((log) => (
                <tr key={log.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td style={{ padding: 8, whiteSpace: "nowrap" }}>{fmtTime(log.created_at)}</td>
                  <td style={{ padding: 8, fontWeight: 600 }}>{log.user_name}</td>
                  <td style={{ padding: 8 }}>{log.role}</td>
                  <td style={{ padding: 8 }}><code>{log.action}</code></td>
                  <td style={{ padding: 8 }}>{log.target_type} {log.target_id ? `#${log.target_id}` : ""}</td>
                  <td style={{ padding: 8 }}>{log.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12, fontSize: 13 }}>
          <span>Trang {page} / {totalPages}</span>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="button button-outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Trước</button>
            <button type="button" className="button button-outline" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Tiếp</button>
          </div>
        </div>
      </section>
    </div>
  );
}
