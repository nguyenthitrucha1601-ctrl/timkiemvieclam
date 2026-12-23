import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BarChart3,
  BriefcaseBusiness,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  Eye,
  FileText,
  History,
  ListFilter,
  Kanban,
  MoreVertical,
  Pencil,
  Search,
  ShieldCheck,
  Star,
  Table2,
  Upload,
  X,
  XCircle,
} from "lucide-react";
import { api } from "./api";

const STAGES = [
  { key: "NEW", label: "Hồ sơ mới", color: "#2563eb", bg: "#eff6ff" },
  { key: "VIEWED", label: "Đã sàng lọc", color: "#7c3aed", bg: "#f5f3ff" },
  { key: "INTERVIEW", label: "Phỏng vấn", color: "#d97706", bg: "#fffbeb" },
  { key: "EVALUATION", label: "Đánh giá", color: "#0891b2", bg: "#ecfeff" },
  { key: "HIRED", label: "Trúng tuyển", color: "#15803d", bg: "#f0fdf4" },
  { key: "REJECTED", label: "Từ chối", color: "#64748b", bg: "#f8fafc" },
];

const stageInfo = (key) =>
  STAGES.find((s) => s.key === key) ||
  (key === "WITHDRAWN"
    ? { key: "WITHDRAWN", label: "Ứng viên đã rút", color: "#991b1b", bg: "#fef2f2" }
    : { key, label: key, color: "#475569", bg: "#f1f5f9" });

function formatDateTime(v) {
  if (!v) return "—";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleString("vi-VN");
}

export function EmployerPipelineTab({ notify }) {
  const [apps, setApps] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [viewMode, setViewMode] = useState("kanban");
  const [jobFilter, setJobFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [keyword, setKeyword] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [busyId, setBusyId] = useState(null);

  const [evalModal, setEvalModal] = useState(null);
  const [evalForm, setEvalForm] = useState({ experienceScore: 4, skillScore: 4, expertiseScore: 4, fitScore: 4, internalNote: "" });
  const [historyModal, setHistoryModal] = useState(null);
  const [historyRows, setHistoryRows] = useState([]);
  const [interviewModal, setInterviewModal] = useState(null);
  const [interviewForm, setInterviewForm] = useState({ scheduledAt: "", mode: "ONLINE", location: "", notes: "" });

  const load = () => {
    api("/employer/applications")
      .then((res) => setApps(Array.isArray(res) ? res : []))
      .catch(() => setApps([]));
  };

  useEffect(() => {
    load();
    api("/employer/jobs")
      .then((res) => setJobs(Array.isArray(res) ? res : []))
      .catch(() => {});
  }, []);

  async function moveStage(app, nextStatus) {
    if (app.status === "WITHDRAWN") return;
    setBusyId(app.id);
    try {
      const res = await api(`/employer/applications/${app.id}`, {
        method: "PATCH",
        body: { status: nextStatus },
      });
      notify?.(res.message || "Đã chuyển vòng tuyển dụng.");
      load();
    } catch (err) {
      notify?.(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function openEvaluation(app) {
    setEvalModal(app);
    try {
      const res = await api(`/employer/applications/${app.id}/evaluation`);
      setEvalForm({
        experienceScore: res.experience_score || 3,
        skillScore: res.skill_score || 3,
        expertiseScore: res.expertise_score || 3,
        fitScore: res.fit_score || 3,
        internalNote: res.internal_note || "",
      });
    } catch {
      setEvalForm({ experienceScore: 3, skillScore: 3, expertiseScore: 3, fitScore: 3, internalNote: "" });
    }
  }

  async function saveEvaluation(e) {
    e.preventDefault();
    if (!evalModal) return;
    try {
      const res = await api(`/employer/applications/${evalModal.id}/evaluation`, {
        method: "PUT",
        body: evalForm,
      });
      notify?.(res.message || "Đã lưu đánh giá nội bộ.");
      setEvalModal(null);
      load();
    } catch (err) {
      notify?.(err.message);
    }
  }

  async function openHistory(app) {
    setHistoryModal(app);
    setHistoryRows([]);
    try {
      const res = await api(`/employer/applications/${app.id}/history`);
      setHistoryRows(Array.isArray(res) ? res : []);
    } catch {
      setHistoryRows([]);
    }
  }

  async function sendInterview(e) {
    e.preventDefault();
    if (!interviewModal) return;
    try {
      const res = await api("/employer/interviews", {
        method: "POST",
        body: {
          applicationId: interviewModal.id,
          ...interviewForm,
        },
      });
      notify?.(res.message || "Đã gửi lời mời phỏng vấn.");
      setInterviewModal(null);
      setInterviewForm({ scheduledAt: "", mode: "ONLINE", location: "", notes: "" });
      load();
    } catch (err) {
      notify?.(err.message);
    }
  }

  const filtered = (apps || []).filter((a) => {
    if (jobFilter && String(a.job_id) !== String(jobFilter)) return false;
    if (statusFilter && a.status !== statusFilter) return false;
    if (keyword.trim()) {
      const text = `${a.full_name} ${a.email} ${a.job_title} ${a.resume_title}`.toLowerCase();
      if (!text.includes(keyword.trim().toLowerCase())) return false;
    }
    if (fromDate && a.created_at && new Date(a.created_at) < new Date(fromDate)) return false;
    if (toDate && a.created_at && new Date(a.created_at) > new Date(`${toDate}T23:59:59`)) return false;
    return true;
  });

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section className="card" style={{ padding: 20, borderRadius: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
          <div>
            <span className="eyebrow">QUY TRÌNH TUYỂN DỤNG 6 VÒNG</span>
            <h2 style={{ margin: "4px 0 0" }}>Quản lý ứng viên ({filtered.length})</h2>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" onClick={() => setViewMode("kanban")} className={`button ${viewMode === "kanban" ? "button-primary" : "button-outline"}`}>
              <Kanban size={15} /> Bảng Kanban
            </button>
            <button type="button" onClick={() => setViewMode("table")} className={`button ${viewMode === "table" ? "button-primary" : "button-outline"}`}>
              <Table2 size={15} /> Dạng danh sách
            </button>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
          <input value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="Tìm tên, email, vị trí..." />
          <select value={jobFilter} onChange={(e) => setJobFilter(e.target.value)}>
            <option value="">Tất cả tin tuyển dụng</option>
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>{j.title}</option>
            ))}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">Tất cả trạng thái</option>
            {STAGES.map((s) => (
              <option key={s.key} value={s.key}>{s.label}</option>
            ))}
            <option value="WITHDRAWN">Ứng viên đã rút</option>
          </select>
          <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} title="Từ ngày" />
          <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} title="Đến ngày" />
        </div>
      </section>

      {apps === null ? (
        <div className="card" style={{ padding: 24 }}>Đang tải danh sách ứng viên…</div>
      ) : viewMode === "kanban" ? (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12, alignItems: "start" }}>
          {STAGES.map((stage) => {
            const colItems = filtered.filter((a) => a.status === stage.key);
            return (
              <div key={stage.key} style={{ background: "#f8fbf9", border: "1px solid #dce8e0", borderRadius: 14, padding: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, paddingBottom: 8, borderBottom: `2px solid ${stage.color}` }}>
                  <strong style={{ color: stage.color, fontSize: 14 }}>{stage.label}</strong>
                  <span style={{ background: stage.bg, color: stage.color, borderRadius: 999, padding: "2px 9px", fontSize: 12, fontWeight: 700 }}>{colItems.length}</span>
                </div>
                <div style={{ display: "grid", gap: 10 }}>
                  {colItems.length === 0 ? (
                    <div style={{ fontSize: 12.5, color: "#94a3b8", textAlign: "center", padding: "14px 6px" }}>Chưa có hồ sơ</div>
                  ) : (
                    colItems.map((app) => (
                      <div key={app.id} style={{ background: "#fff", border: "1px solid #e2ece6", borderRadius: 12, padding: 12, display: "grid", gap: 8 }}>
                        <div>
                          <strong style={{ fontSize: 14 }}>{app.full_name}</strong>
                          <div style={{ fontSize: 12, color: "#64748b" }}>{app.job_title}</div>
                          <div style={{ fontSize: 11.5, color: "#94a3b8", marginTop: 2 }}>Nộp: {formatDateTime(app.created_at)}</div>
                        </div>
                        {app.evaluation && (
                          <div style={{ fontSize: 12, color: "#b45309", display: "flex", alignItems: "center", gap: 4, fontWeight: 600 }}>
                            <Star size={13} fill="#f59e0b" color="#f59e0b" /> Đánh giá nội bộ: {app.evaluation.average_score}/5
                          </div>
                        )}
                        <select
                          aria-label="Chuyển vòng"
                          value={app.status}
                          disabled={busyId === app.id}
                          onChange={(e) => moveStage(app, e.target.value)}
                          style={{ fontSize: 12.5, padding: "5px 8px", borderRadius: 8 }}
                        >
                          {STAGES.map((s) => (
                            <option key={s.key} value={s.key}>→ {s.label}</option>
                          ))}
                        </select>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          <Link to={`/resumes/${app.resume_id}`} target="_blank" className="button button-outline" style={{ padding: "4px 8px", fontSize: 11.5 }}>
                            <FileText size={12} /> Xem CV
                          </Link>
                          <button type="button" onClick={() => setInterviewModal(app)} className="button button-outline" style={{ padding: "4px 8px", fontSize: 11.5 }}>
                            <CalendarClock size={12} /> Mời PV
                          </button>
                          <button type="button" onClick={() => openEvaluation(app)} className="button button-outline" style={{ padding: "4px 8px", fontSize: 11.5 }}>
                            <Star size={12} /> Đánh giá
                          </button>
                          <button type="button" onClick={() => openHistory(app)} className="button button-outline" style={{ padding: "4px 8px", fontSize: 11.5 }}>
                            <History size={12} /> Lịch sử
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <section className="card" style={{ padding: 16, borderRadius: 16, overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13.5 }}>
            <thead>
              <tr style={{ textAlign: "left", borderBottom: "1px solid #e2e8f0", color: "#475569" }}>
                <th style={{ padding: "10px 8px" }}>Ứng viên</th>
                <th style={{ padding: "10px 8px" }}>Vị trí</th>
                <th style={{ padding: "10px 8px" }}>Ngày nộp</th>
                <th style={{ padding: "10px 8px" }}>Trạng thái</th>
                <th style={{ padding: "10px 8px" }}>Đánh giá nội bộ</th>
                <th style={{ padding: "10px 8px" }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((app) => {
                const st = stageInfo(app.status);
                return (
                  <tr key={app.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                    <td style={{ padding: "10px 8px" }}>
                      <strong>{app.full_name}</strong>
                      <div style={{ fontSize: 12, color: "#64748b" }}>{app.email}</div>
                    </td>
                    <td style={{ padding: "10px 8px" }}>{app.job_title}</td>
                    <td style={{ padding: "10px 8px", whiteSpace: "nowrap" }}>{formatDateTime(app.created_at)}</td>
                    <td style={{ padding: "10px 8px" }}>
                      {app.status === "WITHDRAWN" ? (
                        <span style={{ padding: "4px 10px", borderRadius: 999, fontSize: 12, fontWeight: 700, background: st.bg, color: st.color }}>{st.label}</span>
                      ) : (
                        <select value={app.status} disabled={busyId === app.id} onChange={(e) => moveStage(app, e.target.value)} style={{ fontSize: 12.5, padding: "4px 8px", borderRadius: 8 }}>
                          {STAGES.map((s) => (
                            <option key={s.key} value={s.key}>{s.label}</option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td style={{ padding: "10px 8px" }}>
                      {app.evaluation ? `${app.evaluation.average_score}/5 ★` : "Chưa đánh giá"}
                    </td>
                    <td style={{ padding: "10px 8px" }}>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <Link to={`/resumes/${app.resume_id}`} target="_blank" className="button button-outline" style={{ padding: "4px 8px", fontSize: 12 }}>Xem CV</Link>
                        {app.status !== "WITHDRAWN" && (
                          <button type="button" onClick={() => setInterviewModal(app)} className="button button-outline" style={{ padding: "4px 8px", fontSize: 12 }}>Mời PV</button>
                        )}
                        <button type="button" onClick={() => openEvaluation(app)} className="button button-outline" style={{ padding: "4px 8px", fontSize: 12 }}>Đánh giá</button>
                        <button type="button" onClick={() => openHistory(app)} className="button button-outline" style={{ padding: "4px 8px", fontSize: 12 }}>Lịch sử</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}

      {evalModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.5)", display: "grid", placeItems: "center", zIndex: 1200, padding: 16 }}>
          <form onSubmit={saveEvaluation} className="card" style={{ width: "min(500px, 100%)", padding: 22, borderRadius: 16, background: "#fff", display: "grid", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0 }}>Đánh giá nội bộ: {evalModal.full_name}</h3>
              <button type="button" onClick={() => setEvalModal(null)} style={{ border: "none", background: "none", cursor: "pointer" }}><X size={18} /></button>
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: "#64748b" }}>Ghi chú nội bộ chỉ hiển thị với nhà tuyển dụng, không gửi cho ứng viên.</p>
            {[
              ["experienceScore", "Kinh nghiệm làm việc (1–5)"],
              ["skillScore", "Kỹ năng chuyên môn (1–5)"],
              ["expertiseScore", "Năng lực thực chiến (1–5)"],
              ["fitScore", "Mức độ phù hợp văn hóa/vị trí (1–5)"],
            ].map(([field, label]) => (
              <label key={field} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13.5, fontWeight: 600 }}>
                <span>{label}</span>
                <select value={evalForm[field]} onChange={(e) => setEvalForm({ ...evalForm, [field]: Number(e.target.value) })} style={{ width: 90 }}>
                  {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} sao</option>)}
                </select>
              </label>
            ))}
            <label style={{ display: "grid", gap: 4, fontSize: 13.5, fontWeight: 600 }}>
              Ghi chú nội bộ
              <textarea rows={4} value={evalForm.internalNote} onChange={(e) => setEvalForm({ ...evalForm, internalNote: e.target.value })} placeholder="Nhận xét chi tiết về điểm mạnh, điểm yếu, mức lương kỳ vọng..." />
            </label>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" className="button button-outline" onClick={() => setEvalModal(null)}>Đóng</button>
              <button type="submit" className="button button-primary">Lưu đánh giá nội bộ</button>
            </div>
          </form>
        </div>
      )}

      {interviewModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.5)", display: "grid", placeItems: "center", zIndex: 1200, padding: 16 }}>
          <form onSubmit={sendInterview} className="card" style={{ width: "min(500px, 100%)", padding: 22, borderRadius: 16, background: "#fff", display: "grid", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0 }}>Gửi lời mời phỏng vấn: {interviewModal.full_name}</h3>
              <button type="button" onClick={() => setInterviewModal(null)} style={{ border: "none", background: "none", cursor: "pointer" }}><X size={18} /></button>
            </div>
            <label style={{ display: "grid", gap: 4, fontSize: 13.5, fontWeight: 600 }}>
              Ngày và giờ phỏng vấn *
              <input required type="datetime-local" value={interviewForm.scheduledAt} onChange={(e) => setInterviewForm({ ...interviewForm, scheduledAt: e.target.value })} />
            </label>
            <label style={{ display: "grid", gap: 4, fontSize: 13.5, fontWeight: 600 }}>
              Hình thức phỏng vấn *
              <select value={interviewForm.mode} onChange={(e) => setInterviewForm({ ...interviewForm, mode: e.target.value })}>
                <option value="ONLINE">Trực tuyến (Google Meet / Zoom)</option>
                <option value="OFFLINE">Trực tiếp tại văn phòng</option>
              </select>
            </label>
            <label style={{ display: "grid", gap: 4, fontSize: 13.5, fontWeight: 600 }}>
              Địa điểm hoặc Link phỏng vấn *
              <input required value={interviewForm.location} onChange={(e) => setInterviewForm({ ...interviewForm, location: e.target.value })} placeholder="VD: https://meet.google.com/xxx hoặc Tầng 5, Tòa nhà ABC" />
            </label>
            <label style={{ display: "grid", gap: 4, fontSize: 13.5, fontWeight: 600 }}>
              Nội dung cần chuẩn bị
              <textarea rows={3} value={interviewForm.notes} onChange={(e) => setInterviewForm({ ...interviewForm, notes: e.target.value })} placeholder="Mang theo CV bản cứng / chuẩn bị demo dự án..." />
            </label>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" className="button button-outline" onClick={() => setInterviewModal(null)}>Hủy</button>
              <button type="submit" className="button button-primary">Gửi lời mời phỏng vấn</button>
            </div>
          </form>
        </div>
      )}

      {historyModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.5)", display: "grid", placeItems: "center", zIndex: 1200, padding: 16 }}>
          <div className="card" style={{ width: "min(520px, 100%)", padding: 22, borderRadius: 16, background: "#fff", maxHeight: "80vh", overflowY: "auto" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>Lịch sử tuyển dụng: {historyModal.full_name}</h3>
              <button type="button" onClick={() => setHistoryModal(null)} style={{ border: "none", background: "none", cursor: "pointer" }}><X size={18} /></button>
            </div>
            {historyRows.length === 0 ? (
              <p style={{ color: "#64748b" }}>Chưa có lịch sử chuyển vòng nào.</p>
            ) : (
              <div style={{ display: "grid", gap: 10 }}>
                {historyRows.map((h) => (
                  <div key={h.id} style={{ borderLeft: "3px solid #1E5631", paddingLeft: 12, paddingTop: 2, paddingBottom: 2 }}>
                    <div style={{ fontWeight: 700, fontSize: 13.5 }}>
                      {h.from_status ? `${stageInfo(h.from_status).label} → ` : ""}{stageInfo(h.to_status).label}
                    </div>
                    <div style={{ fontSize: 13, color: "#334155" }}>{h.note}</div>
                    <div style={{ fontSize: 11.5, color: "#64748b", marginTop: 2 }}>{h.actor_name} · {formatDateTime(h.created_at)}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function EmployerInterviewsLegacyTab({ notify }) {
  const [items, setItems] = useState(null);
  const [editing, setEditing] = useState(null);

  const load = () => {
    api("/employer/interviews")
      .then((res) => setItems(Array.isArray(res) ? res : []))
      .catch(() => setItems([]));
  };

  useEffect(() => {
    load();
  }, []);

  async function saveEdit(e) {
    e.preventDefault();
    try {
      const res = await api(`/employer/interviews/${editing.id}`, {
        method: "PUT",
        body: {
          applicationId: editing.application_id,
          scheduledAt: editing.scheduled_at,
          mode: editing.mode,
          location: editing.location,
          notes: editing.notes || "",
        },
      });
      notify?.(res.message || "Đã cập nhật lịch phỏng vấn.");
      setEditing(null);
      load();
    } catch (err) {
      notify?.(err.message);
    }
  }

  async function cancel(id) {
    if (!window.confirm("Bạn có chắc muốn hủy lịch phỏng vấn này?")) return;
    try {
      const res = await api(`/employer/interviews/${id}/cancel`, { method: "PATCH" });
      notify?.(res.message || "Đã hủy lịch phỏng vấn.");
      load();
    } catch (err) {
      notify?.(err.message);
    }
  }

  const badge = (st) => {
    if (st === "CONFIRMED") return { label: "Ứng viên đã xác nhận", bg: "#d1fae5", color: "#065f46" };
    if (st === "DECLINED") return { label: "Ứng viên từ chối", bg: "#fee2e2", color: "#991b1b" };
    if (st === "CANCELLED") return { label: "Đã hủy", bg: "#e2e8f0", color: "#475569" };
    return { label: "Chờ ứng viên xác nhận", bg: "#fef3c7", color: "#92400e" };
  };

  return (
    <section className="card" style={{ padding: 22, borderRadius: 16 }}>
      <span className="eyebrow">LỊCH PHỎNG VẤN</span>
      <h2 style={{ margin: "4px 0 14px" }}>Danh sách lịch phỏng vấn đã gửi ({items?.length || 0})</h2>
      {items === null ? (
        <p>Đang tải…</p>
      ) : items.length === 0 ? (
        <p style={{ color: "#64748b" }}>Chưa có lịch phỏng vấn nào. Hãy vào mục Ứng viên để gửi lời mời phỏng vấn.</p>
      ) : (
        <div style={{ display: "grid", gap: 12 }}>
          {items.map((iv) => {
            const b = badge(iv.status);
            return (
              <div key={iv.id} style={{ border: "1px solid #dce8e0", borderRadius: 12, padding: 14, display: "grid", gap: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                  <div>
                    <strong>{iv.candidate_name}</strong> · <span style={{ color: "#1E5631", fontWeight: 600 }}>{iv.job_title}</span>
                  </div>
                  <span style={{ padding: "4px 10px", borderRadius: 999, fontSize: 12, fontWeight: 700, background: b.bg, color: b.color }}>{b.label}</span>
                </div>
                <div style={{ fontSize: 13.5, color: "#334155", display: "flex", flexWrap: "wrap", gap: "6px 18px" }}>
                  <span><strong>Thời gian:</strong> {iv.scheduled_at}</span>
                  <span><strong>Hình thức:</strong> {iv.mode === "ONLINE" ? "Trực tuyến" : "Trực tiếp"}</span>
                  <span><strong>Địa điểm/Link:</strong> {iv.location}</span>
                </div>
                {iv.candidate_note && <div style={{ fontSize: 13, color: "#475569" }}><strong>Phản hồi ứng viên:</strong> {iv.candidate_note}</div>}
                {iv.status !== "CANCELLED" && (
                  <div style={{ display: "flex", gap: 8 }}>
                    <button type="button" className="button button-outline" style={{ padding: "5px 10px", fontSize: 12.5 }} onClick={() => setEditing({ ...iv })}>Đổi lịch</button>
                    <button type="button" className="button button-outline" style={{ padding: "5px 10px", fontSize: 12.5, color: "#b91c1c" }} onClick={() => cancel(iv.id)}>Hủy lịch</button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {editing && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.5)", display: "grid", placeItems: "center", zIndex: 1200, padding: 16 }}>
          <form onSubmit={saveEdit} className="card" style={{ width: "min(480px, 100%)", padding: 22, borderRadius: 16, background: "#fff", display: "grid", gap: 12 }}>
            <h3 style={{ margin: 0 }}>Cập nhật lịch phỏng vấn</h3>
            <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 600 }}>
              Thời gian mới
              <input required type="datetime-local" value={editing.scheduled_at} onChange={(e) => setEditing({ ...editing, scheduled_at: e.target.value })} />
            </label>
            <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 600 }}>
              Hình thức
              <select value={editing.mode} onChange={(e) => setEditing({ ...editing, mode: e.target.value })}>
                <option value="ONLINE">Trực tuyến</option>
                <option value="OFFLINE">Trực tiếp</option>
              </select>
            </label>
            <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 600 }}>
              Địa điểm / Link
              <input required value={editing.location} onChange={(e) => setEditing({ ...editing, location: e.target.value })} />
            </label>
            <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 600 }}>
              Nội dung chuẩn bị
              <textarea rows={3} value={editing.notes || ""} onChange={(e) => setEditing({ ...editing, notes: e.target.value })} />
            </label>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" className="button button-outline" onClick={() => setEditing(null)}>Đóng</button>
              <button type="submit" className="button button-primary">Lưu thay đổi</button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}

export function EmployerInterviewsTab({ notify }) {
  const [items, setItems] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [editing, setEditing] = useState(null);
  const [jobFilter, setJobFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [keyword, setKeyword] = useState("");

  const load = () => api("/employer/interviews").then((res) => setItems(Array.isArray(res) ? res : [])).catch(() => setItems([]));
  useEffect(() => {
    load();
  }, []);

  async function cancel(id) {
    if (!window.confirm("Bạn có chắc muốn hủy lịch phỏng vấn này?")) return;
    try {
      const res = await api(`/employer/interviews/${id}/cancel`, { method: "PATCH" });
      notify?.(res.message || "Đã hủy lịch phỏng vấn.");
      if (viewing?.id === id) setViewing(null);
      load();
    } catch (err) { notify?.(err.message); }
  }

  async function saveEdit(e) {
    e.preventDefault();
    try {
      const res = await api(`/employer/interviews/${editing.id}`, { method: "PUT", body: {
        applicationId: editing.application_id, scheduledAt: editing.scheduled_at, mode: editing.mode,
        location: editing.location, notes: editing.notes || "",
      }});
      notify?.(res.message || "Đã cập nhật lịch phỏng vấn.");
      setEditing(null); load();
    } catch (err) { notify?.(err.message); }
  }

  const jobs = [...new Map((items || []).map((iv) => [String(iv.job_id), iv.job_title])).entries()];
  const viewStatus = (iv) => {
    if (iv.status === "CANCELLED" || iv.status === "DECLINED") return "CANCELLED";
    if (iv.status === "CONFIRMED") return "CONFIRMED";
    const d = new Date(iv.scheduled_at);
    return !Number.isNaN(d.getTime()) && d < new Date() ? "DONE" : "UPCOMING";
  };
  const filtered = (items || []).filter((iv) => {
    const q = `${iv.candidate_name || ""} ${iv.job_title || ""} ${iv.location || ""}`.toLowerCase();
    return (!keyword.trim() || q.includes(keyword.trim().toLowerCase())) &&
      (jobFilter === "ALL" || String(iv.job_id) === jobFilter) &&
      (statusFilter === "ALL" || viewStatus(iv) === statusFilter);
  });
  const visible = filtered;
  const dateText = (value) => {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? (value || "Theo lịch nhà tuyển dụng") : `${d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })} · ${d.toLocaleDateString("vi-VN")}`;
  };
  const badge = (iv) => {
    const st = viewStatus(iv);
    if (st === "CANCELLED") return [iv.status === "DECLINED" ? "Ứng viên từ chối" : "Đã hủy", "cancelled"];
    if (st === "CONFIRMED") return ["Đã xác nhận", "upcoming"];
    if (st === "DONE") return ["Đã hoàn thành", "done"];
    return ["Chờ xác nhận", "upcoming"];
  };

  const initials = (name) =>
    (name || "UV")
      .split(" ")
      .filter(Boolean)
      .map((w) => w[0])
      .slice(-2)
      .join("")
      .toUpperCase();
  const isHttp = (v) => typeof v === "string" && /^https?:\/\//i.test(v.trim());

  return (
    <section className="interview-schedule-page">
      <div className="interview-filter-bar">
        <div className="interview-search-input">
          <Search size={15} />
          <input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Tìm ứng viên, vị trí, địa điểm..."
            aria-label="Tìm lịch phỏng vấn"
          />
        </div>
        <label className="interview-filter-control">
          <BriefcaseBusiness size={15} />
          <select value={jobFilter} onChange={(e) => setJobFilter(e.target.value)}>
            <option value="ALL">Tất cả vị trí</option>
            {jobs.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
          </select>
        </label>
        <label className="interview-filter-control">
          <ListFilter size={15} />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">Tất cả trạng thái</option>
            <option value="UPCOMING">Chờ xác nhận</option>
            <option value="CONFIRMED">Đã xác nhận</option>
            <option value="DONE">Đã hoàn thành</option>
            <option value="CANCELLED">Đã hủy / Từ chối</option>
          </select>
        </label>
      </div>

      <div className="interview-table-card">
        <div className="interview-table-head">
          <span>Ứng viên</span>
          <span>Vị trí ứng tuyển</span>
          <span>Hình thức</span>
          <span>Thời gian &amp; Địa điểm</span>
          <span>Trạng thái</span>
          <span style={{ textAlign: "right" }}>Thao tác</span>
        </div>

        {items === null ? (
          <p className="interview-empty">Đang tải danh sách lịch phỏng vấn…</p>
        ) : !visible.length ? (
          <p className="interview-empty">Không tìm thấy lịch phỏng vấn phù hợp.</p>
        ) : (
          <div className="interview-table-body">
            {visible.map((iv) => {
              const [label, tone] = badge(iv);
              return (
                <article className="interview-row" key={iv.id}>
                  <div className="interview-person-cell">
                    <div className="interview-avatar">{initials(iv.candidate_name)}</div>
                    <div className="interview-person">
                      <strong>{iv.candidate_name}</strong>
                      <span>#{iv.candidate_id || iv.application_id || iv.id}</span>
                    </div>
                  </div>
                  <div className="interview-job">
                    <strong>{iv.job_title}</strong>
                    <span>{iv.company_name || "TRUCHA"}</span>
                  </div>
                  <div className="interview-mode">
                    <span className={`interview-mode-pill ${iv.mode === "ONLINE" ? "online" : "offline"}`}>
                      {iv.mode === "ONLINE" ? "Trực tuyến" : "Trực tiếp"}
                    </span>
                  </div>
                  <div className="interview-time">
                    <b>{dateText(iv.scheduled_at)}</b>
                    {isHttp(iv.location) ? (
                      <a href={iv.location.trim()} target="_blank" rel="noreferrer" title={iv.location}>
                        {iv.location}
                      </a>
                    ) : (
                      <span title={iv.location}>{iv.location}</span>
                    )}
                  </div>
                  <span className={`interview-status ${tone}`}>
                    <i />
                    {label}
                  </span>
                  <div className="interview-actions">
                    <button
                      type="button"
                      className="interview-icon-button"
                      title="Xem chi tiết"
                      aria-label="Xem chi tiết"
                      onClick={() => setViewing(iv)}
                    >
                      <Eye size={15} />
                    </button>
                    <button
                      type="button"
                      className="interview-icon-button"
                      title="Đổi lịch phỏng vấn"
                      aria-label="Đổi lịch phỏng vấn"
                      onClick={() => setEditing({ ...iv })}
                    >
                      <Pencil size={15} />
                    </button>
                    {iv.status !== "CANCELLED" && (
                      <button
                        type="button"
                        className="interview-icon-button danger"
                        title="Hủy lịch phỏng vấn"
                        aria-label="Hủy lịch phỏng vấn"
                        onClick={() => cancel(iv.id)}
                      >
                        <XCircle size={15} />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

    {viewing && (
      <div className="interview-edit-backdrop" onClick={() => setViewing(null)}>
        <div className="interview-edit-modal" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
          <h3>Chi tiết lịch phỏng vấn</h3>
          <div style={{ display: "grid", gap: 10, fontSize: 14, color: "#49301f", background: "#fff9f2", border: "1px solid #dfcebb", borderRadius: 12, padding: 14 }}>
            <div><strong>Ứng viên:</strong> {viewing.candidate_name}</div>
            <div><strong>Vị trí:</strong> {viewing.job_title}</div>
            <div><strong>Thời gian:</strong> {dateText(viewing.scheduled_at)}</div>
            <div><strong>Hình thức:</strong> {viewing.mode === "ONLINE" ? "Phỏng vấn trực tuyến" : "Phỏng vấn trực tiếp"}</div>
            <div><strong>Địa điểm / Link:</strong> {viewing.location}</div>
            {viewing.notes && <div><strong>Nội dung chuẩn bị:</strong> {viewing.notes}</div>}
            {viewing.candidate_note && <div><strong>Phản hồi của ứng viên:</strong> {viewing.candidate_note}</div>}
          </div>
          <div className="interview-edit-footer">
            <button type="button" onClick={() => setViewing(null)}>Đóng</button>
            <button type="button" onClick={() => { const cur = viewing; setViewing(null); setEditing({ ...cur }); }}>Đổi lịch</button>
            {viewing.status !== "CANCELLED" && (
              <button type="button" style={{ background: "#b91c1c", color: "#fff" }} onClick={() => cancel(viewing.id)}>Hủy lịch</button>
            )}
          </div>
        </div>
      </div>
    )}

    {editing && <div className="interview-edit-backdrop"><form onSubmit={saveEdit} className="interview-edit-modal"><h3>Cập nhật lịch phỏng vấn</h3><label>Thời gian mới<input required type="datetime-local" value={editing.scheduled_at} onChange={(e) => setEditing({ ...editing, scheduled_at: e.target.value })} /></label><label>Hình thức<select value={editing.mode} onChange={(e) => setEditing({ ...editing, mode: e.target.value })}><option value="ONLINE">Trực tuyến</option><option value="OFFLINE">Trực tiếp</option></select></label><label>Địa điểm / Link<input required value={editing.location} onChange={(e) => setEditing({ ...editing, location: e.target.value })} /></label><label>Nội dung chuẩn bị<textarea rows={3} value={editing.notes || ""} onChange={(e) => setEditing({ ...editing, notes: e.target.value })} /></label><div className="interview-edit-footer"><button type="button" onClick={() => setEditing(null)}>Đóng</button><button type="submit">Lưu thay đổi</button></div></form></div>}
  </section>
  );
}

export function EmployerAnalyticsTab() {
  const [data, setData] = useState(null);
  const [jobId, setJobId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  useEffect(() => {
    const q = new URLSearchParams();
    if (jobId) q.set("jobId", jobId);
    if (from) q.set("from", from);
    if (to) q.set("to", to);
    api(`/employer/analytics?${q.toString()}`)
      .then(setData)
      .catch(() => {});
  }, [jobId, from, to]);

  const stages = data?.stages || {};
  const maxStage = Math.max(1, ...Object.values(stages));

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <section className="card" style={{ padding: 20, borderRadius: 16 }}>
        <span className="eyebrow">THỐNG KÊ HIỆU QUẢ TUYỂN DỤNG</span>
        <h2 style={{ margin: "4px 0 12px" }}>Phân tích lượt xem & phễu ứng viên</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 10 }}>
          <select value={jobId} onChange={(e) => setJobId(e.target.value)}>
            <option value="">Tất cả tin tuyển dụng</option>
            {(data?.jobs || []).map((j) => (
              <option key={j.id} value={j.id}>{j.title}</option>
            ))}
          </select>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
      </section>

      {data && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12 }}>
            {[
              ["Tổng lượt xem tin", data.totalViews || 0, Eye, "#1E5631"],
              ["Tổng hồ sơ ứng tuyển", data.totalApplications || 0, ClipboardList, "#2563eb"],
              ["Đã sàng lọc", stages.VIEWED || 0, Clock, "#7c3aed"],
              ["Phỏng vấn & Đánh giá", (stages.INTERVIEW || 0) + (stages.EVALUATION || 0), CalendarClock, "#d97706"],
              ["Trúng tuyển", stages.HIRED || 0, CheckCircle2, "#15803d"],
              ["Từ chối", stages.REJECTED || 0, XCircle, "#64748b"],
            ].map(([label, val, Icon, color]) => (
              <div key={label} className="card" style={{ padding: 16, borderRadius: 14 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", color }}>
                  <span style={{ fontSize: 12.5, fontWeight: 600 }}>{label}</span>
                  <Icon size={18} />
                </div>
                <div style={{ fontSize: 28, fontWeight: 800, marginTop: 6, color: "#0f172a" }}>{val}</div>
              </div>
            ))}
          </div>

          <section className="card" style={{ padding: 20, borderRadius: 16 }}>
            <h3 style={{ margin: "0 0 14px", display: "flex", alignItems: "center", gap: 8 }}>
              <BarChart3 size={18} color="#1E5631" /> Biểu đồ phễu quy trình tuyển dụng
            </h3>
            <div style={{ display: "grid", gap: 10 }}>
              {[...STAGES, { key: "WITHDRAWN", label: "Ứng viên đã rút", color: "#991b1b" }].map((st) => {
                const count = stages[st.key] || 0;
                const pct = Math.round((count * 100) / maxStage);
                return (
                  <div key={st.key} style={{ display: "grid", gridTemplateColumns: "150px 1fr 54px", alignItems: "center", gap: 10 }}>
                    <span style={{ fontSize: 13.5, fontWeight: 600 }}>{st.label}</span>
                    <div style={{ height: 14, background: "#eef4f0", borderRadius: 999, overflow: "hidden" }}>
                      <div style={{ width: `${pct}%`, height: "100%", background: st.color, borderRadius: 999, transition: "width 0.3s ease" }} />
                    </div>
                    <strong style={{ textAlign: "right", fontSize: 13.5 }}>{count}</strong>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="card" style={{ padding: 20, borderRadius: 16, overflowX: "auto" }}>
            <h3 style={{ margin: "0 0 12px" }}>Hiệu quả theo từng tin tuyển dụng</h3>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13.5 }}>
              <thead>
                <tr style={{ textAlign: "left", borderBottom: "1px solid #e2e8f0" }}>
                  <th style={{ padding: 8 }}>Tin tuyển dụng</th>
                  <th style={{ padding: 8 }}>Lượt xem</th>
                  <th style={{ padding: 8 }}>Hồ sơ ứng tuyển</th>
                  <th style={{ padding: 8 }}>Tỷ lệ chuyển đổi</th>
                </tr>
              </thead>
              <tbody>
                {(data.byJob || []).map((row) => {
                  const rate = row.views > 0 ? `${((row.applications * 100) / row.views).toFixed(1)}%` : "—";
                  return (
                    <tr key={row.job_id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                      <td style={{ padding: 8, fontWeight: 600 }}>{row.title}</td>
                      <td style={{ padding: 8 }}>{row.views}</td>
                      <td style={{ padding: 8 }}>{row.applications}</td>
                      <td style={{ padding: 8 }}>{rate}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  );
}

export function EmployerVerificationCard({ notify }) {
  const [ver, setVer] = useState(null);
  const [taxCode, setTaxCode] = useState("");
  const [documentUrl, setDocumentUrl] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () => {
    api("/employer/company/verification")
      .then((res) => {
        setVer(res);
        setTaxCode(res.tax_code || "");
        setDocumentUrl(res.document_url || "");
        setNote(res.note || "");
      })
      .catch(() => {});
  };

  useEffect(load, []);

  async function uploadDoc(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    setBusy(true);
    try {
      const res = await api("/files/company/verification-doc", { method: "POST", body: fd });
      setDocumentUrl(res.documentUrl || "");
      notify?.(res.message || "Đã tải tài liệu xác minh.");
    } catch (err) {
      notify?.(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function submit(e) {
    e.preventDefault();
    if (!taxCode.trim() || !documentUrl.trim()) {
      notify?.("Vui lòng nhập Mã số thuế và tải tài liệu xác minh (GPKD).");
      return;
    }
    setBusy(true);
    try {
      const res = await api("/employer/company/verification", {
        method: "POST",
        body: { taxCode: taxCode.trim(), documentUrl: documentUrl.trim(), note: note.trim() },
      });
      notify?.(res.message || "Đã gửi hồ sơ xác minh doanh nghiệp.");
      load();
    } catch (err) {
      notify?.(err.message);
    } finally {
      setBusy(false);
    }
  }

  const statusMap = {
    UNVERIFIED: { label: "Chưa xác minh", bg: "#f1f5f9", color: "#475569" },
    PENDING: { label: "Chờ xác minh", bg: "#fef3c7", color: "#92400e" },
    VERIFIED: { label: "Đã xác minh", bg: "#d1fae5", color: "#065f46" },
    REJECTED: { label: "Bị từ chối", bg: "#fee2e2", color: "#991b1b" },
  };
  const st = statusMap[ver?.status || "UNVERIFIED"] || statusMap.UNVERIFIED;

  return (
    <section className="card" style={{ padding: 22, borderRadius: 16, marginTop: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 10 }}>
        <div>
          <span className="eyebrow" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <ShieldCheck size={14} /> XÁC MINH DOANH NGHIỆP
          </span>
          <h3 style={{ margin: "4px 0 0" }}>Huy hiệu Doanh nghiệp Đã xác minh</h3>
        </div>
        <span style={{ padding: "5px 12px", borderRadius: 999, fontSize: 12.5, fontWeight: 700, background: st.bg, color: st.color }}>
          {st.label}
        </span>
      </div>

      {ver?.status === "REJECTED" && ver.rejection_reason && (
        <div style={{ background: "#fef2f2", border: "1px solid #fecaca", color: "#991b1b", padding: "10px 12px", borderRadius: 10, fontSize: 13.5, marginBottom: 12 }}>
          <strong>Lý do từ chối:</strong> {ver.rejection_reason}
        </div>
      )}

      {ver?.status === "VERIFIED" ? (
        <div style={{ color: "#065f46", fontSize: 14, fontWeight: 600 }}>
          Doanh nghiệp của bạn đã được xác minh (MST: {ver.tax_code}). Huy hiệu xác nhận đang hiển thị công khai trên trang doanh nghiệp và các tin tuyển dụng.
        </div>
      ) : (
        <form onSubmit={submit} style={{ display: "grid", gap: 12 }}>
          <label style={{ display: "grid", gap: 4, fontSize: 13.5, fontWeight: 600 }}>
            Mã số thuế doanh nghiệp *
            <input required value={taxCode} onChange={(e) => setTaxCode(e.target.value)} placeholder="VD: 0312345678" />
          </label>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <label className="button button-outline" style={{ cursor: "pointer" }}>
              <Upload size={15} /> Tải giấy phép kinh doanh (PDF/Ảnh)
              <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx" onChange={uploadDoc} style={{ display: "none" }} disabled={busy} />
            </label>
            {documentUrl && (
              <a href={documentUrl} target="_blank" rel="noreferrer" style={{ fontSize: 13, color: "#1E5631", fontWeight: 600 }}>
                Xem tài liệu đã tải lên
              </a>
            )}
          </div>
          <label style={{ display: "grid", gap: 4, fontSize: 13.5, fontWeight: 600 }}>
            Ghi chú gửi Quản trị viên
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Thông tin bổ sung (không bắt buộc)..." />
          </label>
          <div>
            <button type="submit" disabled={busy} className="button button-primary">
              {busy ? "Đang gửi…" : ver?.status === "PENDING" ? "Cập nhật hồ sơ xác minh" : "Gửi yêu cầu xác minh"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
