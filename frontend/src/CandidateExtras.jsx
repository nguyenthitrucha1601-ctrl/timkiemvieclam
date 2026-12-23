import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BellRing,
  CalendarClock,
  CheckCircle2,
  Circle,
  MapPin,
  Plus,
  Power,
  Trash2,
  Video,
  XCircle,
} from "lucide-react";
import { api, money } from "./api";
import { legacyWorkTypes } from "./SchemaContext";
import { CompanyLogo } from "./CompanyLogo";

export function ProfileCompletenessWidget() {
  const [data, setData] = useState(null);

  useEffect(() => {
    api("/candidate/profile-completeness")
      .then(setData)
      .catch(() => {});
  }, []);

  if (!data) return null;
  const missing = (data.items || []).filter((i) => !i.completed);

  return (
    <section className="card" style={{ padding: 20, borderRadius: 16, marginBottom: 20, background: "#fff", border: "1px solid #dce8e0" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 10 }}>
        <div>
          <span className="eyebrow">HOÀN THIỆN HỒ SƠ ỨNG VIÊN</span>
          <h3 style={{ margin: "2px 0 0", fontSize: 17 }}>
            Mức độ hoàn thiện hồ sơ: <span style={{ color: "#1E5631" }}>{data.percentage}%</span>
          </h3>
        </div>
        <span style={{ fontSize: 13, color: "#52665a", fontWeight: 600 }}>
          Đã hoàn thành {data.completedCount}/{data.totalCount} tiêu chí
        </span>
      </div>

      <div style={{ height: 10, borderRadius: 999, background: "#e7f1eb", overflow: "hidden", marginBottom: 14 }}>
        <div
          style={{
            width: `${data.percentage}%`,
            height: "100%",
            background: data.percentage >= 80 ? "#1E5631" : data.percentage >= 50 ? "#d97706" : "#b91c1c",
            transition: "width 0.35s ease",
          }}
        />
      </div>

      {missing.length === 0 ? (
        <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#047857", fontSize: 14, fontWeight: 600 }}>
          <CheckCircle2 size={18} /> Hồ sơ của bạn đã hoàn thiện 100%, sẵn sàng gây ấn tượng với nhà tuyển dụng!
        </div>
      ) : (
        <div style={{ display: "grid", gap: 8 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: "#475569" }}>Gợi ý bổ sung để tăng cơ hội trúng tuyển:</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 8 }}>
            {missing.slice(0, 4).map((item) => (
              <Link
                key={item.key}
                to={item.link}
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 8,
                  padding: "10px 12px",
                  borderRadius: 10,
                  border: "1px solid #e2ece6",
                  background: "#f8fbf9",
                  textDecoration: "none",
                  color: "inherit",
                }}
              >
                <Circle size={15} color="#d97706" style={{ marginTop: 2, flexShrink: 0 }} />
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "#1e293b" }}>{item.label}</div>
                  <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>{item.hint}</div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

const INTERVIEW_STATUS = {
  PENDING: { label: "Chờ bạn xác nhận", bg: "#fef3c7", color: "#92400e" },
  CONFIRMED: { label: "Đã xác nhận tham gia", bg: "#d1fae5", color: "#065f46" },
  DECLINED: { label: "Bạn đã từ chối", bg: "#fee2e2", color: "#991b1b" },
  CANCELLED: { label: "Nhà tuyển dụng đã hủy", bg: "#e2e8f0", color: "#475569" },
};

export function CandidateInterviewsTab({ notify }) {
  const [items, setItems] = useState(null);
  const [filter, setFilter] = useState("ALL");
  const [busyId, setBusyId] = useState(null);
  const [noteById, setNoteById] = useState({});

  const load = () => {
    api("/candidate/interviews")
      .then((res) => setItems(Array.isArray(res) ? res : []))
      .catch(() => setItems([]));
  };

  useEffect(load, []);

  async function respond(id, response) {
    setBusyId(id);
    try {
      const res = await api(`/candidate/interviews/${id}/respond`, {
        method: "PATCH",
        body: { response, note: noteById[id] || "" },
      });
      notify?.(res.message || "Đã cập nhật phản hồi lịch phỏng vấn.");
      load();
    } catch (err) {
      notify?.(err.message);
    } finally {
      setBusyId(null);
    }
  }

  const list = items || [];
  const filtered = list.filter((i) => filter === "ALL" || i.status === filter);
  const isHttp = (v) => typeof v === "string" && /^https?:\/\//i.test(v.trim());

  return (
    <div className="cand-iv-page">
      <div className="cand-iv-header">
        <div>
          <h1>Lịch phỏng vấn</h1>
          <p>Theo dõi lời mời phỏng vấn từ nhà tuyển dụng và xác nhận tham gia đúng hẹn.</p>
        </div>
      </div>

      <div className="cand-iv-tabs">
        {[
          ["ALL", "Tất cả"],
          ["PENDING", "Chờ xác nhận"],
          ["CONFIRMED", "Đã xác nhận"],
          ["DECLINED", "Đã từ chối"],
        ].map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            className={`cand-iv-tab${filter === k ? " is-active" : ""}`}
            onClick={() => setFilter(k)}
          >
            {lbl}
          </button>
        ))}
      </div>

      {items === null ? (
        <div className="cand-iv-empty">Đang tải danh sách lịch phỏng vấn…</div>
      ) : filtered.length === 0 ? (
        <div className="cand-iv-empty">
          <CalendarClock size={26} color="#a77b4f" />
          <strong>Chưa có lịch phỏng vấn nào trong mục này</strong>
          <span>Khi nhà tuyển dụng gửi lời mời phỏng vấn, chi tiết thời gian và địa điểm sẽ hiển thị tại đây.</span>
        </div>
      ) : (
        <div className="cand-iv-list">
          {filtered.map((iv) => {
            const st = INTERVIEW_STATUS[iv.status] || INTERVIEW_STATUS.PENDING;
            return (
              <article key={iv.id} className="cand-iv-card">
                <div className="cand-iv-card-top">
                  <div className="cand-iv-card-id">
                    <div className="cand-iv-logo">
                      <CompanyLogo companyName={iv.company_name || "TRUCHA"} size={46} />
                    </div>
                    <div>
                      <h3>{iv.job_title}</h3>
                      <p>{iv.company_name}</p>
                    </div>
                  </div>
                  <span className="cand-iv-badge" style={{ background: st.bg, color: st.color }}>
                    <i style={{ background: st.color }} />
                    {st.label}
                  </span>
                </div>

                <div className="cand-iv-meta-grid">
                  <div className="cand-iv-meta-box">
                    <CalendarClock size={16} />
                    <div>
                      <span>Thời gian</span>
                      <strong>{iv.scheduled_at || "Theo lịch nhà tuyển dụng"}</strong>
                    </div>
                  </div>
                  <div className="cand-iv-meta-box">
                    {iv.mode === "ONLINE" ? <Video size={16} /> : <MapPin size={16} />}
                    <div>
                      <span>Hình thức</span>
                      <strong>{iv.mode === "ONLINE" ? "Phỏng vấn trực tuyến" : "Phỏng vấn trực tiếp"}</strong>
                    </div>
                  </div>
                  <div className="cand-iv-meta-box">
                    <MapPin size={16} />
                    <div>
                      <span>Địa điểm / Đường dẫn</span>
                      {isHttp(iv.location) ? (
                        <a href={iv.location.trim()} target="_blank" rel="noreferrer">
                          {iv.location}
                        </a>
                      ) : (
                        <strong>{iv.location || "Xem ghi chú chi tiết"}</strong>
                      )}
                    </div>
                  </div>
                </div>

                {iv.notes && (
                  <div className="cand-iv-note">
                    <strong>Nội dung cần chuẩn bị: </strong>
                    {isHttp(iv.notes) ? (
                      <a href={iv.notes.trim()} target="_blank" rel="noreferrer">{iv.notes}</a>
                    ) : (
                      <span>{iv.notes}</span>
                    )}
                  </div>
                )}

                {iv.candidate_note && (
                  <div className="cand-iv-reply">
                    <strong>Phản hồi của bạn:</strong> {iv.candidate_note}
                  </div>
                )}

                {iv.status === "PENDING" && (
                  <div className="cand-iv-actions">
                    <input
                      value={noteById[iv.id] || ""}
                      onChange={(e) => setNoteById({ ...noteById, [iv.id]: e.target.value })}
                      placeholder="Ghi chú gửi nhà tuyển dụng (tùy chọn)..."
                    />
                    <button
                      type="button"
                      disabled={busyId === iv.id}
                      onClick={() => respond(iv.id, "CONFIRMED")}
                      className="cand-iv-btn-confirm"
                    >
                      <CheckCircle2 size={15} /> Xác nhận tham gia
                    </button>
                    <button
                      type="button"
                      disabled={busyId === iv.id}
                      onClick={() => respond(iv.id, "DECLINED")}
                      className="cand-iv-btn-decline"
                    >
                      <XCircle size={15} /> Từ chối
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function CandidateJobAlertsTab({ notify }) {
  const [alerts, setAlerts] = useState(null);
  const [filters, setFilters] = useState({ categories: [], locations: [] });
  const [form, setForm] = useState({ keyword: "", categoryId: "", locationId: "", salaryMin: "", workType: "" });
  const [editingId, setEditingId] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    api("/candidate/job-alerts")
      .then((res) => setAlerts(Array.isArray(res) ? res : []))
      .catch(() => setAlerts([]));
  };

  useEffect(() => {
    load();
    api("/filters").then(setFilters).catch(() => {});
  }, []);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {
        keyword: form.keyword.trim(),
        categoryId: form.categoryId ? Number(form.categoryId) : null,
        locationId: form.locationId ? Number(form.locationId) : null,
        salaryMin: form.salaryMin ? Number(form.salaryMin) : null,
        workType: form.workType,
        active: true,
      };
      const res = await api(editingId ? `/candidate/job-alerts/${editingId}` : "/candidate/job-alerts", {
        method: editingId ? "PUT" : "POST",
        body: payload,
      });
      notify?.(res.message || "Đã lưu tiêu chí thông báo việc làm.");
      setForm({ keyword: "", categoryId: "", locationId: "", salaryMin: "", workType: "" });
      setEditingId(null);
      load();
    } catch (err) {
      notify?.(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function toggle(id) {
    try {
      const res = await api(`/candidate/job-alerts/${id}/toggle`, { method: "PATCH" });
      notify?.(res.message);
      load();
    } catch (err) {
      notify?.(err.message);
    }
  }

  async function remove(id) {
    if (!window.confirm("Bạn có chắc muốn xóa tiêu chí thông báo này?")) return;
    try {
      const res = await api(`/candidate/job-alerts/${id}`, { method: "DELETE" });
      notify?.(res.message);
      load();
    } catch (err) {
      notify?.(err.message);
    }
  }

  const catName = (id) => (filters.categoryItems || []).find((c) => Number(c.id) === Number(id))?.name || "";
  const locName = (id) => {
    const l = (filters.locationItems || []).find((x) => Number(x.id) === Number(id));
    return l ? [l.district, l.city].filter(Boolean).join(", ") : "";
  };

  return (
    <div className="up-page">
      <div className="up-page-header">
        <div>
          <h1>Cảnh báo việc làm</h1>
          <p>
            Nhận thông báo tự động khi có tin tuyển dụng mới phù hợp với tiêu chí nghề nghiệp của bạn.
          </p>
        </div>
      </div>

      <section className="up-card">
        <div className="up-card-head">
          <span className="up-step-num">01</span>
          <div>
            <h2 className="up-card-title">
              {editingId ? "Cập nhật tiêu chí nhận thông báo" : "Thiết lập tiêu chí nhận tin phù hợp"}
            </h2>
            <p className="up-card-sub">
              Chọn ít nhất một tiêu chí (từ khóa, ngành nghề hoặc địa điểm) để hệ thống theo dõi cho bạn.
            </p>
          </div>
        </div>

        <form onSubmit={submit} className="up-form-grid">
          <label className="up-field">
            <span className="up-field-label">Từ khóa công việc</span>
            <input
              value={form.keyword}
              onChange={(e) => setForm({ ...form, keyword: e.target.value })}
              placeholder="VD: React, Java, Kế toán..."
            />
          </label>
          <label className="up-field">
            <span className="up-field-label">Ngành nghề</span>
            <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
              <option value="">Tất cả ngành nghề</option>
              {(filters.categoryItems || []).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </label>
          <label className="up-field">
            <span className="up-field-label">Địa điểm làm việc</span>
            <select value={form.locationId} onChange={(e) => setForm({ ...form, locationId: e.target.value })}>
              <option value="">Tất cả địa điểm</option>
              {(filters.locationItems || []).map((l) => (
                <option key={l.id} value={l.id}>{[l.city, l.district].filter(Boolean).join(" - ")}</option>
              ))}
            </select>
          </label>
          <label className="up-field">
            <span className="up-field-label">Mức lương tối thiểu (VNĐ)</span>
            <input
              type="number"
              min="0"
              step="1000000"
              value={form.salaryMin}
              onChange={(e) => setForm({ ...form, salaryMin: e.target.value })}
              placeholder="VD: 15000000"
            />
          </label>
          <label className="up-field">
            <span className="up-field-label">Hình thức làm việc</span>
            <select value={form.workType} onChange={(e) => setForm({ ...form, workType: e.target.value })}>
              <option value="">Tất cả hình thức</option>
              {Object.entries(legacyWorkTypes).map(([val, label]) => (
                <option key={val} value={val}>{label}</option>
              ))}
            </select>
          </label>
          <div style={{ display: "flex", gap: 10 }}>
            <button type="submit" disabled={busy} className="up-btn-primary" style={{ flex: 1 }}>
              <Plus size={16} /> {editingId ? "Cập nhật tiêu chí" : "Lưu tiêu chí"}
            </button>
            {editingId && (
              <button
                type="button"
                className="up-btn-outline"
                style={{ height: 42 }}
                onClick={() => {
                  setEditingId(null);
                  setForm({ keyword: "", categoryId: "", locationId: "", salaryMin: "", workType: "" });
                }}
              >
                Hủy
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="up-card">
        <div className="up-card-head">
          <span className="up-step-num">02</span>
          <div>
            <h2 className="up-card-title">Danh sách tiêu chí đang theo dõi ({alerts?.length || 0})</h2>
            <p className="up-card-sub">Bạn có thể tạm tắt, chỉnh sửa hoặc xóa bất kỳ tiêu chí nào.</p>
          </div>
        </div>
        {alerts === null ? (
          <p style={{ color: "#7a6656", fontSize: 14 }}>Đang tải danh sách tiêu chí…</p>
        ) : alerts.length === 0 ? (
          <div className="up-empty">
            <div className="up-empty-icon">
              <BellRing size={22} />
            </div>
            <strong style={{ color: "#30251d", fontSize: 15 }}>Chưa có tiêu chí nào được thiết lập</strong>
            <span style={{ fontSize: 13.5 }}>Hãy điền thông tin ở bước 01 phía trên để bắt đầu nhận thông báo việc làm mới.</span>
          </div>
        ) : (
          <div style={{ display: "grid", gap: 12 }}>
            {alerts.map((a) => (
              <div key={a.id} className="up-item-row" style={{ opacity: a.active ? 1 : 0.65 }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <strong style={{ fontSize: 15, color: "#30251d" }}>{a.keyword || "Tất cả từ khóa"}</strong>
                    <span className={`up-pill ${a.active ? "up-pill-active" : "up-pill-muted"}`}>
                      {a.active ? "Đang bật" : "Đã tắt"}
                    </span>
                  </div>
                  <div style={{ fontSize: 13, color: "#705c4d", marginTop: 6, display: "flex", flexWrap: "wrap", gap: "4px 16px" }}>
                    {a.category_id && <span>Ngành: {catName(a.category_id) || `#${a.category_id}`}</span>}
                    {a.location_id && <span>Địa điểm: {locName(a.location_id) || `#${a.location_id}`}</span>}
                    {a.salary_min && <span>Lương từ: {money(a.salary_min)}</span>}
                    {a.work_type && <span>Hình thức: {legacyWorkTypes[a.work_type] || a.work_type}</span>}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button type="button" className="up-btn-outline" onClick={() => toggle(a.id)}>
                    <Power size={14} /> {a.active ? "Tắt" : "Bật"}
                  </button>
                  <button
                    type="button"
                    className="up-btn-outline"
                    onClick={() => {
                      setEditingId(a.id);
                      setForm({
                        keyword: a.keyword || "",
                        categoryId: a.category_id ? String(a.category_id) : "",
                        locationId: a.location_id ? String(a.location_id) : "",
                        salaryMin: a.salary_min ? String(a.salary_min) : "",
                        workType: a.work_type || "",
                      });
                    }}
                  >
                    Sửa
                  </button>
                  <button type="button" className="up-btn-outline" style={{ color: "#b91c1c" }} onClick={() => remove(a.id)}>
                    <Trash2 size={14} />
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

export function CandidateExtendedProfilePanel({ notify }) {
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({ bio: "", education: "", experience: "", skills: "" });
  const [avatar, setAvatar] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api("/auth/profile")
      .then((p) => {
        setProfile(p);
        setAvatar(p.avatar || "");
        setForm({
          bio: p.bio || "",
          education: p.education || "",
          experience: p.experience || "",
          skills: p.skills || "",
        });
      })
      .catch(() => {});
  }, []);

  async function uploadAvatar(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    setBusy(true);
    try {
      const res = await api("/files/avatar", { method: "POST", body: fd });
      setAvatar(res.avatar || "");
      notify?.(res.message || "Đã cập nhật ảnh đại diện.");
    } catch (err) {
      notify?.(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function save(e) {
    e.preventDefault();
    if (!profile) return;
    setBusy(true);
    try {
      await api("/auth/profile", {
        method: "PATCH",
        body: {
          fullName: profile.fullName,
          phone: profile.phone || "",
          birthDate: profile.birthDate || null,
          gender: profile.gender || null,
          address: profile.address || "",
          ...form,
        },
      });
      notify?.("Đã lưu hồ sơ năng lực ứng viên.");
    } catch (err) {
      notify?.(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (!profile) return null;

  return (
    <section className="card" style={{ padding: 22, borderRadius: 16, marginTop: 20 }}>
      <span className="eyebrow">HỒ SƠ NĂNG LỰC ỨNG VIÊN</span>
      <h3 style={{ margin: "4px 0 12px" }}>Ảnh đại diện & Thông tin chuyên môn (tính % hoàn thiện hồ sơ)</h3>
      <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 16, flexWrap: "wrap" }}>
        <div style={{ width: 64, height: 64, borderRadius: "50%", overflow: "hidden", background: "#e7f1eb", display: "grid", placeItems: "center", fontWeight: 700, color: "#1E5631", border: "2px solid #1E563133" }}>
          {avatar ? <img src={avatar} alt="Ảnh đại diện" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (profile.fullName || "UV").slice(0, 2).toUpperCase()}
        </div>
        <label className="button button-outline" style={{ cursor: "pointer" }}>
          Tải ảnh đại diện (PNG/JPG)
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={uploadAvatar} style={{ display: "none" }} disabled={busy} />
        </label>
      </div>
      <form onSubmit={save} style={{ display: "grid", gap: 12 }}>
        <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 600 }}>
          Giới thiệu bản thân
          <textarea rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} placeholder="Tóm tắt bản thân và định hướng nghề nghiệp..." />
        </label>
        <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 600 }}>
          Học vấn
          <textarea rows={2} value={form.education} onChange={(e) => setForm({ ...form, education: e.target.value })} placeholder="Trường học, chuyên ngành, năm tốt nghiệp..." />
        </label>
        <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 600 }}>
          Kinh nghiệm làm việc
          <textarea rows={3} value={form.experience} onChange={(e) => setForm({ ...form, experience: e.target.value })} placeholder="Các vị trí và dự án bạn đã tham gia..." />
        </label>
        <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 600 }}>
          Kỹ năng chuyên môn
          <input value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} placeholder="VD: React, Java, SQL Server, Tiếng Anh giao tiếp..." />
        </label>
        <div>
          <button type="submit" disabled={busy} className="button button-primary">
            {busy ? "Đang lưu…" : "Lưu hồ sơ năng lực"}
          </button>
        </div>
      </form>
    </section>
  );
}

