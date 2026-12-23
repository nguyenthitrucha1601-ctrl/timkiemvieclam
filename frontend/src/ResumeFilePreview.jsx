import { lazy, Suspense, useEffect, useState } from "react";
import { Download, FileText, RefreshCw, Upload } from "lucide-react";

const ResumePdfViewer = lazy(() => import("./ResumePdfViewer"));

// File endpoints require the signed-in cookie; an object URL lets PDF preview
// use the same protected download without changing the backend attachment API.
export function ResumeFilePreview({ resume, revision = 0, onUploadClick, fit = false }) {
  const [attempt, setAttempt] = useState(0);
  const [file, setFile] = useState({ loading: true });
  const extension = String(resume?.file_path || "")
    .split(".")
    .at(-1)
    .toLowerCase();
  useEffect(() => {
    if (!resume?.file_path) {
      setFile({ loading: false });
      return;
    }
    const controller = new AbortController();
    let url;
    const timer = setTimeout(() => controller.abort(), 15000);
    setFile({ loading: true });
    async function load() {
      try {
        const response = await fetch(`/api/files/resumes/${resume.id}`, {
          credentials: "same-origin",
          signal: controller.signal,
        });
        if (!response.ok) {
          const body = await response.json().catch(() => null);
          throw new Error(
            body?.message || "Không thể tải CV. Vui lòng thử lại.",
          );
        }
        const content = await response.blob();
        if (controller.signal.aborted) return;
        url = URL.createObjectURL(
          extension === "pdf"
            ? new Blob([content], { type: "application/pdf" })
            : content,
        );
        setFile({ loading: false, url });
      } catch (error) {
        if (!controller.signal.aborted)
          setFile({ loading: false, error: error.message });
        else if (!disposed)
          setFile({
            loading: false,
            error: "Tải CV quá lâu. Vui lòng thử lại.",
          });
      } finally {
        clearTimeout(timer);
      }
    }
    let disposed = false;
    load();
    return () => {
      disposed = true;
      clearTimeout(timer);
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [resume?.id, resume?.file_path, extension, revision, attempt]);

  if (!resume?.file_path || file.error)
    return (
      <div className="cand-empty-preview-container">
        <div className="cand-empty-doc-illustration">
          <FileText size={56} strokeWidth={1.2} />
        </div>
        <h3 className="cand-empty-preview-title">Chưa có bản xem trước</h3>
        <p className="cand-empty-preview-desc">Tải lên CV để xem trước tại đây.</p>
        {onUploadClick && (
          <button
            type="button"
            className="cand-empty-upload-btn"
            onClick={onUploadClick}
          >
            <Upload size={15} />
            <span>Tải lên CV</span>
          </button>
        )}
      </div>
    );
  if (file.loading)
    return (
      <div className="resume-preview-empty" role="status">
        <FileText size={42} />
        <p>Đang tải CV…</p>
      </div>
    );
  const filename = `${(resume.title || "CV").replace(/[\\/:*?"<>|]/g, "-")}.${extension}`;
  return (
    <>
      <div className="resume-file-toolbar">
        <span>{extension.toUpperCase()} · CV đính kèm</span>
        <a
          className="button button-outline"
          href={file.url}
          download={filename}
        >
          <Download size={16} />
          Tải CV
        </a>
      </div>
      {extension === "pdf" ? (
        <Suspense
          fallback={
            <div className="resume-preview-empty" role="status">
              Đang tải trình xem PDF…
            </div>
          }
        >
          <ResumePdfViewer key={file.url} url={file.url} title={resume.title} fit={fit} />
        </Suspense>
      ) : (
        <div className="resume-preview-empty">
          <FileText size={46} />
          <h3>Tệp Word đã sẵn sàng</h3>
          <p>
            Tải CV để xem và chỉnh sửa bằng Microsoft Word hoặc ứng dụng tương
            thích.
          </p>
          <a
            className="button button-primary"
            href={file.url}
            download={filename}
          >
            <Download size={16} />
            Tải file Word
          </a>
        </div>
      )}
    </>
  );
}
