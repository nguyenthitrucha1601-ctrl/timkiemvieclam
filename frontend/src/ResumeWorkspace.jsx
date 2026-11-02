import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Check,
  Eye,
  FileText,
  FolderOpen,
  LockKeyhole,
  Plus,
  Save,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { api } from "./api";
import { ResumeFilePreview } from "./ResumeFilePreview";

const emptyDraft = { title: "", visibility: "Cong khai" };
export function ResumeWorkspace({ notify }) {
  const [resumes, setResumes] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [revision, setRevision] = useState(0);
  const [selectedId, setSelectedId] = useState(null);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState(emptyDraft);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const input = useRef(null);
  const titleId = useId(),
    visibilityId = useId();
  const selected = creating
    ? null
    : resumes?.find((resume) => resume.id === selectedId);
  const refresh = () => setRevision((value) => value + 1);
  useEffect(() => {
    const controller = new AbortController();
    setLoadError("");
    api("/candidate/resumes", { signal: controller.signal })
      .then((rows) => {
        setResumes(rows);
        setSelectedId((id) =>
          rows.some((row) => row.id === id) ? id : (rows[0]?.id ?? null),
        );
      })
      .catch((err) => {
        if (!controller.signal.aborted) setLoadError(err.message);
      });
    return () => controller.abort();
  }, [revision]);
  useEffect(() => {
    setDraft(
      selected
        ? { title: selected.title, visibility: selected.visibility }
        : emptyDraft,
    );
  }, [selected?.id, selected?.title, selected?.visibility, creating]);
  async function save(event) {
    event.preventDefault();
    if (busy) return;
    if (!draft.title.trim()) {
      setError("Vui lòng nhập tên hồ sơ.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const result = await api(
        `/candidate/resumes${selected ? `/${selected.id}` : ""}`,
        {
          method: selected ? "PUT" : "POST",
          body: { title: draft.title.trim(), visibility: draft.visibility },
        },
      );
      if (!selected) {
        // Keep the newly created record available even if the list refresh fails.
        const added = {
          id: result.id,
          title: draft.title.trim(),
          visibility: draft.visibility,
          file_path: null,
        };
        setResumes((rows) => [added, ...(rows || [])]);
        setSelectedId(result.id);
        setCreating(false);
      }
      refresh();
      notify("Đã lưu hồ sơ.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  async function upload(files) {
    if (!selected || busy || !files?.length) return;
    setDragging(false);
    setError("");
    if (files.length !== 1) {
      setError("Vui lòng chọn một file CV mỗi lần.");
      return;
    }
    const file = files[0];
    if (!/\.(pdf|doc|docx)$/i.test(file.name)) {
      setError("Chỉ chấp nhận file PDF, DOC hoặc DOCX.");
      return;
    }
    if (!file.size || file.size > 5 * 1024 * 1024) {
      setError("File CV phải có dữ liệu và không vượt quá 5 MB.");
      return;
    }
    setBusy(true);
    try {
      const body = new FormData();
      body.append("file", file);
      await api(`/files/resumes/${selected.id}`, { method: "POST", body });
      refresh();
      notify("Đã tải CV lên.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (!selected || busy || !window.confirm(`Xóa hồ sơ “${selected.title}”?`))
      return;
    setBusy(true);
    setError("");
    try {
      await api(`/candidate/resumes/${selected.id}`, { method: "DELETE" });
      setResumes((rows) => rows.filter((row) => row.id !== selected.id));
      setSelectedId(null);
      refresh();
      notify("Đã xóa hồ sơ.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  function choose(id) {
    setSelectedId(id);
    setCreating(false);
    setError("");
  }
  function create() {
    setCreating(true);
    setDraft(emptyDraft);
    setError("");
  }

  return (
    <section className="resume-workspace">
      <div className="resume-command-bar">
        <div>
          <span className="eyebrow">HỒ SƠ CHUYÊN NGHIỆP</span>
          <h2>Sẵn sàng cho cơ hội tiếp theo</h2>
          <p>Một hồ sơ chỉn chu, một bước gần hơn đến công việc bạn muốn.</p>
        </div>
        <button
          className="button button-primary"
          disabled={busy}
          onClick={create}
        >
          <Plus size={17} />
          Tạo hồ sơ
        </button>
      </div>
      <div className="resume-summary">
        <span>
          <FolderOpen size={16} />
          {resumes?.length ?? 0} hồ sơ
        </span>
        <span>
          <Check size={16} />
          PDF / Word · Tối đa 5 MB
        </span>
        <span>
          <LockKeyhole size={16} />
          CV được truy cập theo quyền tài khoản
        </span>
      </div>
      {loadError && (
        <div className="inline-error" role="alert">
          {loadError}{" "}
          <button className="text-button" onClick={refresh}>
            Tải lại danh sách
          </button>
        </div>
      )}
      {!resumes && !loadError ? (
        <p role="status">Đang tải hồ sơ…</p>
      ) : resumes ? (
        <>
          <div className="resume-collection" aria-label="Danh sách hồ sơ">
            {resumes.map((resume) => (
              <button
                key={resume.id}
                className={`resume-select-card ${!creating && resume.id === selectedId ? "is-selected" : ""}`}
                aria-pressed={!creating && resume.id === selectedId}
                disabled={busy}
                onClick={() => choose(resume.id)}
              >
                <span className="resume-card-icon">
                  <FileText size={23} />
                </span>
                <span className="resume-card-info">
                  <strong>{resume.title}</strong>
                  <small>
                    {resume.file_path ? "Có CV đính kèm" : "Chưa tải CV"} ·{" "}
                    {resume.visibility === "An" ? "Ẩn" : "Công khai"}
                  </small>
                </span>
                {!creating && resume.id === selectedId && <Check size={17} />}
              </button>
            ))}
            {!resumes.length && (
              <p className="resume-collection-empty">
                Chưa có hồ sơ. Bắt đầu bằng việc tạo hồ sơ và tải CV của bạn.
              </p>
            )}
          </div>
          <div className="resume-editor-grid">
            <div className="resume-editor">
              <section className="resume-panel">
                <div className="resume-panel-title">
                  <span className="resume-step">01</span>
                  <div>
                    <h3>
                      {creating || !selected
                        ? "Tạo hồ sơ của bạn"
                        : "Thông tin hồ sơ"}
                    </h3>
                    <p>Đặt tên để dễ chọn khi ứng tuyển.</p>
                  </div>
                </div>
                <form className="resume-form" onSubmit={save}>
                  <label htmlFor={titleId}>Tên hồ sơ</label>
                  <input
                    id={titleId}
                    value={draft.title}
                    onChange={(e) =>
                      setDraft({ ...draft, title: e.target.value })
                    }
                    required
                    maxLength={140}
                    placeholder="Ví dụ: CV Frontend Developer"
                    disabled={busy}
                  />
                  <label htmlFor={visibilityId}>Trạng thái hồ sơ</label>
                  <select
                    id={visibilityId}
                    value={draft.visibility}
                    onChange={(e) =>
                      setDraft({ ...draft, visibility: e.target.value })
                    }
                    disabled={busy}
                  >
                    <option value="Cong khai">Công khai</option>
                    <option value="An">Ẩn</option>
                  </select>
                  <p className="resume-help">
                    Nhà tuyển dụng chỉ được xem CV khi có quyền truy cập hồ sơ
                    ứng tuyển của bạn.
                  </p>
                  <div className="resume-form-actions">
                    <button className="button button-primary" disabled={busy}>
                      <Save size={16} />
                      {busy ? "Đang xử lý…" : "Lưu hồ sơ"}
                    </button>
                    {creating && (
                      <button
                        className="text-button"
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setCreating(false);
                          setError("");
                        }}
                      >
                        Hủy
                      </button>
                    )}
                  </div>
                </form>
              </section>
              <section className="resume-panel">
                <div className="resume-panel-title">
                  <span className="resume-step">02</span>
                  <div>
                    <h3>CV đính kèm</h3>
                    <p>
                      {selected?.file_path
                        ? "Tải file mới để thay thế CV hiện tại."
                        : "Tải CV để sẵn sàng ứng tuyển."}
                    </p>
                  </div>
                </div>
                <div
                  className={`resume-dropzone ${dragging ? "is-dragging" : ""} ${!selected || busy ? "is-disabled" : ""}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (selected && !busy) setDragging(true);
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget))
                      setDragging(false);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    upload(e.dataTransfer.files);
                  }}
                >
                  <UploadCloud size={35} />
                  <strong>Kéo thả CV vào đây</strong>
                  <span>PDF, DOC hoặc DOCX · Tối đa 5 MB</span>
                  <button
                    className="button button-outline"
                    type="button"
                    disabled={!selected || busy}
                    onClick={() => input.current?.click()}
                  >
                    Chọn file CV
                  </button>
                  <input
                    ref={input}
                    type="file"
                    accept=".pdf,.doc,.docx"
                    aria-label="Tải file CV"
                    hidden
                    disabled={!selected || busy}
                    onChange={(e) => {
                      upload(e.target.files);
                      e.target.value = "";
                    }}
                  />
                  {!selected && (
                    <small>Lưu hồ sơ trước khi tải file lên.</small>
                  )}
                </div>
                {selected?.file_path && (
                  <p className="resume-attached-name">
                    <FileText size={15} />
                    <span>
                      {String(selected.file_path).split(/[\\/]/).at(-1)}
                    </span>
                  </p>
                )}
              </section>
              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
              {selected && (
                <div className="resume-manage-actions">
                  <Link
                    className="button button-outline"
                    to={`/resumes/${selected.id}`}
                  >
                    <Eye size={16} />
                    Xem hồ sơ
                  </Link>
                  <button
                    className="resume-delete"
                    disabled={busy}
                    onClick={remove}
                  >
                    <Trash2 size={16} />
                    Xóa hồ sơ
                  </button>
                </div>
              )}
            </div>
            <section className="resume-preview-panel">
              <div className="resume-preview-heading">
                <div>
                  <span className="eyebrow">BẢN XEM TRƯỚC</span>
                  <h3>{selected?.title || "CV đính kèm"}</h3>
                </div>
                <span className="resume-preview-badge">
                  <Eye size={14} />
                  {selected?.file_path?.toLowerCase().endsWith(".pdf")
                    ? "PDF"
                    : "Tệp CV"}
                </span>
              </div>
              <ResumeFilePreview
                key={`${selected?.id ?? "empty"}-${selected?.file_path ?? ""}`}
                resume={selected}
              />
            </section>
          </div>
        </>
      ) : null}
    </section>
  );
}
