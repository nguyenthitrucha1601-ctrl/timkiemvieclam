import { useEffect, useRef, useState } from "react";
import { Check, Printer, Save, Sparkles } from "lucide-react";
import { api } from "./api";

const DEFAULT_CV = {
  fullName: "",
  jobTitle: "",
  email: "",
  phone: "",
  address: "",
  summary: "",
  education: "",
  experience: "",
  skills: "",
  projects: "",
};

const TEMPLATES = [
  { id: "modern", name: "Hiện đại (Forest)", accent: "#1E5631", bg: "#f2f8f4" },
  { id: "classic", name: "Cổ điển (Trang trọng)", accent: "#2c3e50", bg: "#f8fafc" },
  { id: "minimal", name: "Tối giản (Tinh gọn)", accent: "#0f766e", bg: "#ffffff" },
];

export function OnlineCvPreviewSheet({ cvData = {}, template = "modern", title = "" }) {
  const tpl = TEMPLATES.find((t) => t.id === template) || TEMPLATES[0];
  const skillsList = String(cvData.skills || "")
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <div
      className="online-cv-sheet"
      style={{
        background: "#fff",
        border: "1px solid #dbe5df",
        borderRadius: 12,
        overflow: "hidden",
        color: "#1e293b",
        fontFamily: template === "classic" ? "Georgia, 'Times New Roman', serif" : "Inter, system-ui, sans-serif",
        boxShadow: "0 8px 24px rgba(15, 23, 42, 0.06)",
      }}
    >
      <div
        style={{
          background: template === "minimal" ? "#fff" : tpl.accent,
          color: template === "minimal" ? "#0f172a" : "#fff",
          padding: "24px 28px",
          borderBottom: template === "minimal" ? `3px solid ${tpl.accent}` : "none",
        }}
      >
        <h2 style={{ margin: 0, fontSize: 24, letterSpacing: 0.2 }}>
          {cvData.fullName || "Họ và tên ứng viên"}
        </h2>
        <div style={{ marginTop: 4, fontSize: 15, opacity: 0.92, fontWeight: 600 }}>
          {cvData.jobTitle || title || "Vị trí ứng tuyển"}
        </div>
        <div style={{ marginTop: 10, display: "flex", flexWrap: "wrap", gap: "6px 18px", fontSize: 13, opacity: 0.9 }}>
          {cvData.email && <span>✉ {cvData.email}</span>}
          {cvData.phone && <span>☎ {cvData.phone}</span>}
          {cvData.address && <span>📍 {cvData.address}</span>}
        </div>
      </div>

      <div style={{ padding: "22px 28px", display: "grid", gap: 18, background: tpl.bg === "#ffffff" ? "#fff" : "#fff" }}>
        {cvData.summary && (
          <section>
            <h3 style={{ margin: "0 0 6px", fontSize: 13, textTransform: "uppercase", letterSpacing: 1, color: tpl.accent, borderBottom: `1.5px solid ${tpl.accent}33`, paddingBottom: 4 }}>
              Mục tiêu nghề nghiệp
            </h3>
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, whiteSpace: "pre-line" }}>{cvData.summary}</p>
          </section>
        )}

        {cvData.experience && (
          <section>
            <h3 style={{ margin: "0 0 6px", fontSize: 13, textTransform: "uppercase", letterSpacing: 1, color: tpl.accent, borderBottom: `1.5px solid ${tpl.accent}33`, paddingBottom: 4 }}>
              Kinh nghiệm làm việc
            </h3>
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.65, whiteSpace: "pre-line" }}>{cvData.experience}</p>
          </section>
        )}

        {cvData.education && (
          <section>
            <h3 style={{ margin: "0 0 6px", fontSize: 13, textTransform: "uppercase", letterSpacing: 1, color: tpl.accent, borderBottom: `1.5px solid ${tpl.accent}33`, paddingBottom: 4 }}>
              Học vấn
            </h3>
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, whiteSpace: "pre-line" }}>{cvData.education}</p>
          </section>
        )}

        {skillsList.length > 0 && (
          <section>
            <h3 style={{ margin: "0 0 8px", fontSize: 13, textTransform: "uppercase", letterSpacing: 1, color: tpl.accent, borderBottom: `1.5px solid ${tpl.accent}33`, paddingBottom: 4 }}>
              Kỹ năng
            </h3>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {skillsList.map((sk) => (
                <span
                  key={sk}
                  style={{
                    background: `${tpl.accent}14`,
                    color: tpl.accent,
                    border: `1px solid ${tpl.accent}33`,
                    padding: "4px 10px",
                    borderRadius: 999,
                    fontSize: 12.5,
                    fontWeight: 600,
                  }}
                >
                  {sk}
                </span>
              ))}
            </div>
          </section>
        )}

        {cvData.projects && (
          <section>
            <h3 style={{ margin: "0 0 6px", fontSize: 13, textTransform: "uppercase", letterSpacing: 1, color: tpl.accent, borderBottom: `1.5px solid ${tpl.accent}33`, paddingBottom: 4 }}>
              Dự án & Chứng chỉ
            </h3>
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, whiteSpace: "pre-line" }}>{cvData.projects}</p>
          </section>
        )}
      </div>
    </div>
  );
}

export function exportCvToPdf(previewElement, fileName = "CV-TRUCHA") {
  if (!previewElement) return;
  const win = window.open("", "_blank", "width=900,height=1050");
  if (!win) {
    window.print();
    return;
  }
  win.document.write(`<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>${fileName}</title>
  <style>
    @page { size: A4; margin: 12mm; }
    body { margin: 0; font-family: Inter, Arial, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .online-cv-sheet { border: none !important; box-shadow: none !important; border-radius: 0 !important; }
  </style>
</head>
<body>${previewElement.outerHTML}</body>
</html>`);
  win.document.close();
  win.focus();
  setTimeout(() => {
    win.print();
  }, 250);
}

export function OnlineCvBuilder({ initialResume = null, onSaved, onCancel, notify }) {
  const [title, setTitle] = useState(initialResume?.title || "");
  const [visibility, setVisibility] = useState(initialResume?.visibility || "Cong khai");
  const [template, setTemplate] = useState(initialResume?.template || "modern");
  const [cvData, setCvData] = useState({ ...DEFAULT_CV, ...(initialResume?.cv_data || {}) });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const previewRef = useRef(null);

  useEffect(() => {
    if (initialResume?.cv_data) return;
    api("/auth/profile")
      .then((p) => {
        setCvData((curr) => ({
          ...curr,
          fullName: curr.fullName || p.fullName || "",
          email: curr.email || p.email || "",
          phone: curr.phone || p.phone || "",
          address: curr.address || p.address || "",
          summary: curr.summary || p.bio || "",
          education: curr.education || p.education || "",
          experience: curr.experience || p.experience || "",
          skills: curr.skills || p.skills || "",
        }));
      })
      .catch(() => {});
  }, [initialResume?.id]);

  async function save(e) {
    e.preventDefault();
    if (!title.trim()) {
      setError("Vui lòng nhập tên hồ sơ CV.");
      return;
    }
    if (!cvData.fullName.trim()) {
      setError("Vui lòng nhập họ và tên trên CV.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const isEdit = Boolean(initialResume?.id && initialResume?.cv_type === "ONLINE");
      const res = await api(
        isEdit ? `/candidate/resumes/online/${initialResume.id}` : "/candidate/resumes/online",
        {
          method: isEdit ? "PUT" : "POST",
          body: {
            title: title.trim(),
            visibility,
            template,
            cvData,
          },
        },
      );
      notify?.(res.message || "Đã lưu CV trực tuyến.");
      onSaved?.(res.id || initialResume?.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(320px, 1fr) minmax(360px, 1.05fr)", gap: 20, alignItems: "start" }}>
      <form onSubmit={save} className="card" style={{ padding: 20, borderRadius: 16, display: "grid", gap: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <div>
            <span className="eyebrow" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <Sparkles size={14} /> TRÌNH TẠO CV TRỰC TUYẾN
            </span>
            <h3 style={{ margin: "4px 0 0" }}>{initialResume?.cv_type === "ONLINE" ? "Chỉnh sửa CV trực tuyến" : "Tạo CV trực tuyến mới"}</h3>
          </div>
          {onCancel && (
            <button type="button" className="button button-outline" onClick={onCancel}>
              Quay lại
            </button>
          )}
        </div>

        {error && <p className="inline-error" role="alert">{error}</p>}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 160px", gap: 10 }}>
          <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 600 }}>
            Tên hồ sơ CV *
            <input required maxLength={140} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="VD: CV Frontend React Developer" />
          </label>
          <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 600 }}>
            Hiển thị
            <select value={visibility} onChange={(e) => setVisibility(e.target.value)}>
              <option value="Cong khai">Công khai</option>
              <option value="An">Ẩn</option>
            </select>
          </label>
        </div>

        <div>
          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Chọn mẫu CV</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
            {TEMPLATES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTemplate(t.id)}
                style={{
                  border: template === t.id ? `2px solid ${t.accent}` : "1px solid #d5e0d9",
                  borderRadius: 10,
                  padding: "8px 10px",
                  background: template === t.id ? `${t.accent}12` : "#fff",
                  cursor: "pointer",
                  textAlign: "left",
                  fontSize: 12.5,
                  fontWeight: 600,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <span>{t.name}</span>
                {template === t.id && <Check size={14} color={t.accent} />}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 600 }}>
            Họ và tên *
            <input required value={cvData.fullName} onChange={(e) => setCvData({ ...cvData, fullName: e.target.value })} placeholder="Nguyễn Văn An" />
          </label>
          <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 600 }}>
            Vị trí ứng tuyển
            <input value={cvData.jobTitle} onChange={(e) => setCvData({ ...cvData, jobTitle: e.target.value })} placeholder="Software Engineer" />
          </label>
          <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 600 }}>
            Email
            <input type="email" value={cvData.email} onChange={(e) => setCvData({ ...cvData, email: e.target.value })} />
          </label>
          <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 600 }}>
            Số điện thoại
            <input value={cvData.phone} onChange={(e) => setCvData({ ...cvData, phone: e.target.value })} />
          </label>
        </div>

        <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 600 }}>
          Địa chỉ
          <input value={cvData.address} onChange={(e) => setCvData({ ...cvData, address: e.target.value })} placeholder="Quận 1, TP. Hồ Chí Minh" />
        </label>

        <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 600 }}>
          Mục tiêu nghề nghiệp
          <textarea rows={3} value={cvData.summary} onChange={(e) => setCvData({ ...cvData, summary: e.target.value })} placeholder="Tóm tắt kinh nghiệm và mục tiêu phát triển nghề nghiệp..." />
        </label>

        <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 600 }}>
          Kinh nghiệm làm việc
          <textarea rows={4} value={cvData.experience} onChange={(e) => setCvData({ ...cvData, experience: e.target.value })} placeholder="VD: 2024 - Nay | Công ty ABC | Frontend Developer&#10;- Xây dựng giao diện React, tối ưu tốc độ tải 35%..." />
        </label>

        <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 600 }}>
          Học vấn
          <textarea rows={3} value={cvData.education} onChange={(e) => setCvData({ ...cvData, education: e.target.value })} placeholder="VD: 2021 - 2025 | Đại học Công nghệ Thông tin | Kỹ thuật phần mềm" />
        </label>

        <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 600 }}>
          Kỹ năng (ngăn cách bằng dấu phẩy)
          <input value={cvData.skills} onChange={(e) => setCvData({ ...cvData, skills: e.target.value })} placeholder="React, Java, Spring Boot, SQL Server, Git" />
        </label>

        <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 600 }}>
          Dự án nổi bật & Chứng chỉ
          <textarea rows={3} value={cvData.projects} onChange={(e) => setCvData({ ...cvData, projects: e.target.value })} placeholder="Tên dự án, vai trò, công nghệ sử dụng hoặc chứng chỉ TOEIC/AWS..." />
        </label>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button type="submit" disabled={busy} className="button button-primary">
            <Save size={16} /> {busy ? "Đang lưu…" : "Lưu CV vào tài khoản"}
          </button>
          <button
            type="button"
            className="button button-outline"
            onClick={() => exportCvToPdf(previewRef.current, title || cvData.fullName || "CV-TRUCHA")}
          >
            <Printer size={16} /> Xuất file PDF
          </button>
        </div>
      </form>

      <div style={{ position: "sticky", top: 88 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <strong style={{ fontSize: 14, color: "#1E5631" }}>Xem trước CV trực tiếp</strong>
          <button
            type="button"
            className="button button-outline"
            style={{ padding: "6px 12px", fontSize: 12.5 }}
            onClick={() => exportCvToPdf(previewRef.current, title || cvData.fullName || "CV-TRUCHA")}
          >
            <Printer size={14} /> In / Lưu PDF
          </button>
        </div>
        <div ref={previewRef}>
          <OnlineCvPreviewSheet cvData={cvData} template={template} title={title} />
        </div>
      </div>
    </div>
  );
}
