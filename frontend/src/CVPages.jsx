import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  Eye,
  EyeOff,
  FileText,
  Mail,
  MapPin,
  Phone,
  Printer,
} from "lucide-react";
import { api } from "./api";
import { useSchema } from "./SchemaContext";
import { ResumeFilePreview } from "./ResumeFilePreview";
import { OnlineCvPreviewSheet, exportCvToPdf } from "./OnlineCvBuilder";

function formatDate(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("vi-VN");
}

function initials(name = "") {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "CV";
  const first = parts[0][0] || "";
  const last = parts.length > 1 ? parts.at(-1)[0] : "";
  return (first + last).toUpperCase();
}

export function CVPreview({ user }) {
  const { legacy } = useSchema();
  const { id } = useParams();
  const [resume, setResume] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setResume(null);
    setError("");
    api(`/resumes/${id}`, { signal: controller.signal })
      .then(setResume)
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      });
    return () => controller.abort();
  }, [id]);

  const backTo =
    user?.role === "CANDIDATE"
      ? "/dashboard?tab=resumes"
      : user?.role === "EMPLOYER"
        ? "/dashboard?tab=applications"
        : "/dashboard";

  const isPublic = resume?.visibility
    ? !/^an$|ẩn/i.test(String(resume.visibility).trim())
    : null;
  const extension = resume?.file_path
    ? String(resume.file_path).split(".").at(-1).toUpperCase()
    : "";
  const updated = formatDate(resume?.updated_at || resume?.created_at);

  const contacts = resume
    ? [
        [Mail, resume.email, resume.email && `mailto:${resume.email}`],
        [Phone, resume.phone, resume.phone && `tel:${resume.phone}`],
        [MapPin, resume.address],
      ].filter(([, value]) => value)
    : [];

  const sections = resume
    ? [
        ["Giới thiệu", resume.summary],
        ["Kỹ năng", resume.skills],
        ["Kinh nghiệm làm việc", resume.experience],
        ["Học vấn", resume.education],
      ].filter(([, body]) => body)
    : [];

  return (
    <main className="resume-onescreen">
      <aside className="ros-side">
        <Link className="ros-back" to={backTo}>
          <ArrowLeft size={15} />
          <span>Quay lại không gian của tôi</span>
        </Link>

        {error && (
          <p className="inline-error" role="alert">
            {error}
          </p>
        )}

        {!resume && !error && (
          <div className="ros-skeleton" role="status" aria-label="Đang tải hồ sơ">
            <span className="ros-sk ros-sk-avatar" />
            <span className="ros-sk ros-sk-line" />
            <span className="ros-sk ros-sk-line short" />
          </div>
        )}

        {resume && (
          <>
            <div className="ros-profile">
              <div className="ros-avatar" aria-hidden="true">
                {initials(resume.full_name)}
              </div>
              <span className="ros-eyebrow">Hồ sơ ứng viên</span>
              <h1 className="ros-name">{resume.full_name}</h1>
              {resume.title && <p className="ros-title">{resume.title}</p>}
            </div>

            {contacts.length > 0 && (
              <ul className="ros-contacts">
                {contacts.map(([Icon, value, href]) => (
                  <li key={value}>
                    <Icon size={15} />
                    {href ? <a href={href}>{value}</a> : <span>{value}</span>}
                  </li>
                ))}
              </ul>
            )}

            <div className="ros-meta">
              {extension && (
                <span className="ros-chip">
                  <FileText size={13} /> {extension}
                </span>
              )}
              {isPublic !== null && (
                <span className={`ros-chip ${isPublic ? "is-ok" : ""}`}>
                  {isPublic ? <Eye size={13} /> : <EyeOff size={13} />}
                  {isPublic ? "Công khai" : "Đang ẩn"}
                </span>
              )}
              {updated && (
                <span className="ros-chip">
                  <CalendarDays size={13} /> {updated}
                </span>
              )}
            </div>

            {(!legacy || resume?.cv_type === "ONLINE") && (
              <button
                type="button"
                className="ros-action"
                onClick={() => {
                  const el = document.querySelector(".online-cv-sheet");
                  if (el) exportCvToPdf(el, resume?.title || "CV-TRUCHA");
                  else window.print();
                }}
              >
                <Printer size={16} />
                In / Lưu PDF
              </button>
            )}
          </>
        )}
      </aside>

      <section className="ros-main" aria-label="Nội dung CV">
        {resume && legacy && (
          <div className="ros-viewer">
            {resume.cv_type === "ONLINE" ? (
              <div style={{ padding: 20, maxWidth: 820, margin: "0 auto" }}>
                <OnlineCvPreviewSheet cvData={resume.cv_data || {}} template={resume.template || "modern"} title={resume.title} />
              </div>
            ) : (
              <ResumeFilePreview key={resume.id} resume={resume} fit />
            )}
          </div>
        )}

        {resume && !legacy && (
          <article className="ros-sheet">
            {sections.length ? (
              sections.map(([title, body]) => (
                <section className="cv-section" key={title}>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </section>
              ))
            ) : (
              <p className="ros-empty">Hồ sơ chưa có nội dung chi tiết.</p>
            )}
          </article>
        )}

        {!resume && !error && (
          <div className="ros-viewer ros-loading" role="status">
            <FileText size={40} strokeWidth={1.3} />
            <p>Đang tải hồ sơ…</p>
          </div>
        )}
      </section>
    </main>
  );
}
