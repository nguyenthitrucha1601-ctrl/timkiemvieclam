import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Printer } from "lucide-react";
import { api } from "./api";
import { useSchema } from "./SchemaContext";
import { ResumeFilePreview } from "./ResumeFilePreview";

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
  if (legacy)
    return (
      <main className="container section resume-reader">
        <Link
          className="back-link"
          to={
            user?.role === "CANDIDATE"
              ? "/dashboard?tab=resumes"
              : "/dashboard?tab=applications"
          }
        >
          ← Quay lại không gian của tôi
        </Link>
        {error && (
          <p className="inline-error" role="alert">
            {error}
          </p>
        )}
        {!resume && !error && <p role="status">Đang tải hồ sơ…</p>}
        {resume && (
          <>
            <header className="resume-reader-info">
              <div>
                <span className="eyebrow">HỒ SƠ ỨNG VIÊN</span>
                <h1>{resume.full_name}</h1>
                <h2>{resume.title}</h2>
                <p>{resume.email}</p>
                {resume.phone && <p>{resume.phone}</p>}
                {resume.address && <p>{resume.address}</p>}
              </div>
            </header>
            <section className="resume-preview-panel">
              <div className="resume-preview-heading">
                <h3>CV đính kèm</h3>
              </div>
              <ResumeFilePreview key={resume.id} resume={resume} />
            </section>
          </>
        )}
      </main>
    );
  return (
    <main className="container section cv-page">
      <div className="cv-toolbar">
        <Link className="back-link" to="/dashboard">
          ← Không gian của tôi
        </Link>
        {resume && !legacy && (
          <button
            className="button button-primary"
            onClick={() => window.print()}
          >
            <Printer size={17} />
            In / Lưu PDF
          </button>
        )}
      </div>
      {error && <p className="inline-error">{error}</p>}
      {resume && (
        <article className="cv-sheet">
          <header className="cv-heading">
            <span className="eyebrow">HỒ SƠ ỨNG VIÊN</span>
            <h1>{resume.full_name}</h1>
            <h2>{resume.title}</h2>
            <p>{resume.email}</p>
          </header>
          {[
            ["Giới thiệu", resume.summary],
            ["Kỹ năng", resume.skills],
            ["Kinh nghiệm làm việc", resume.experience],
            ["Học vấn", resume.education],
          ].map(
            ([title, body]) =>
              body && (
                <section className="cv-section" key={title}>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </section>
              ),
          )}
        </article>
      )}
    </main>
  );
}
