import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Briefcase,
  Check,
  FileText,
  Maximize2,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  UploadCloud,
} from "lucide-react";
import { api } from "./api";
import { ResumeFilePreview } from "./ResumeFilePreview";
import { OnlineCvBuilder, OnlineCvPreviewSheet, exportCvToPdf } from "./OnlineCvBuilder";

const emptyDraft = { title: "", visibility: "Cong khai" };

function formatDate(dateStr) {
  if (!dateStr) return "12/10/2026";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "12/10/2026";
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

export function ResumeWorkspace({ notify }) {
  const [resumes, setResumes] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [revision, setRevision] = useState(0);
  const [selectedId, setSelectedId] = useState(null);
  const [creating, setCreating] = useState(false);
  const [builderMode, setBuilderMode] = useState(null); // null | "create" | "edit"
  const [draft, setDraft] = useState(emptyDraft);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef(null);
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
        setResumes(rows || []);
        if (rows && rows.length > 0) {
          setSelectedId((currId) => {
            const exists = rows.some((row) => row.id === currId);
            const targetId = exists ? currId : rows[0].id;
            const target = rows.find((r) => r.id === targetId);
            if (target && !creating) {
              setDraft({ title: target.title, visibility: target.visibility || "Cong khai" });
            }
            return targetId;
          });
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) setLoadError(err.message);
      });
    return () => controller.abort();
  }, [revision]);

  useEffect(() => {
    if (selected && !creating) {
      setDraft({
        title: selected.title || "",
        visibility: selected.visibility || "Cong khai",
      });
    }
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
      if (creating || !selected) {
        const result = await api("/candidate/resumes", {
          method: "POST",
          body: { title: draft.title.trim(), visibility: draft.visibility },
        });
        const added = {
          id: result?.id || Date.now(),
          title: draft.title.trim(),
          visibility: draft.visibility,
          file_path: null,
          created_at: new Date().toISOString(),
        };
        setResumes((rows) => [added, ...(rows || [])]);
        setSelectedId(added.id);
        setCreating(false);
        refresh();
        notify?.("Đã tạo hồ sơ mới thành công.");
      } else {
        await api(`/candidate/resumes/${selected.id}`, {
          method: "PUT",
          body: { title: draft.title.trim(), visibility: draft.visibility },
        });
        setResumes((rows) =>
          (rows || []).map((r) =>
            r.id === selected.id
              ? { ...r, title: draft.title.trim(), visibility: draft.visibility }
              : r
          )
        );
        refresh();
        notify?.("Đã lưu thay đổi hồ sơ.");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function upload(files) {
    if (busy || !files?.length) return;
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
      let targetId = selected?.id;

      // If user hasn't created/selected a CV yet, auto-create one first
      if (!targetId) {
        const autoTitle =
          draft.title?.trim() ||
          file.name.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " ") ||
          "CV Mới";
        const result = await api("/candidate/resumes", {
          method: "POST",
          body: {
            title: autoTitle,
            visibility: draft.visibility || "Cong khai",
          },
        });
        targetId = result?.id;
        setCreating(false);
      }

      if (!targetId) {
        throw new Error("Không thể khởi tạo hồ sơ.");
      }

      const body = new FormData();
      body.append("file", file);
      await api(`/files/resumes/${targetId}`, { method: "POST", body });

      setSelectedId(targetId);
      refresh();
      notify?.("Đã tải CV lên thành công.");
    } catch (err) {
      setError(err.message || "Tải file lên thất bại.");
    } finally {
      setBusy(false);
    }
  }

  async function removeResume(target = selected) {
    if (!target || busy) return;
    if (!window.confirm(`Bạn có chắc chắn muốn xóa hồ sơ “${target.title}”?`)) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api(`/candidate/resumes/${target.id}`, { method: "DELETE" });
      const remaining = (resumes || []).filter((row) => row.id !== target.id);
      setResumes(remaining);
      if (target.id === selectedId) {
        setSelectedId(remaining[0]?.id || null);
        if (remaining.length > 0) {
          setDraft({
            title: remaining[0].title,
            visibility: remaining[0].visibility || "Cong khai",
          });
        } else {
          setCreating(true);
          setDraft(emptyDraft);
        }
      }
      refresh();
      notify?.("Đã xóa hồ sơ thành công.");
    } catch (err) {
      setError(err.message);
      notify?.(err.message);
    } finally {
      setBusy(false);
    }
  }

  function choose(id) {
    setSelectedId(id);
    setCreating(false);
    setError("");
    const target = resumes?.find((r) => r.id === id);
    if (target) {
      setDraft({
        title: target.title || "",
        visibility: target.visibility || "Cong khai",
      });
    }
  }

  function create() {
    setCreating(true);
    setSelectedId(null);
    setDraft({ title: "", visibility: "Cong khai" });
    setError("");
    setTimeout(() => {
      document.getElementById(titleId)?.focus();
    }, 50);
  }

  const handleOpenFileDialog = () => {
    inputRef.current?.click();
  };

  if (builderMode) {
    return (
      <section className="resume-workspace candidate-resume-workspace">
        <OnlineCvBuilder
          initialResume={builderMode === "edit" ? selected : null}
          notify={notify}
          onCancel={() => setBuilderMode(null)}
          onSaved={(savedId) => {
            setBuilderMode(null);
            if (savedId) setSelectedId(savedId);
            setCreating(false);
            refresh();
          }}
        />
      </section>
    );
  }

  return (
    <section className="resume-workspace candidate-resume-workspace">
      {/* 1. Header Row (No background banner - matching exact screenshot) */}
      <div className="cand-resume-top-row">
        <div className="cand-resume-heading-group">
          <h1 className="cand-resume-page-title">Hồ sơ & CV</h1>
          <p className="cand-resume-page-desc">
            Quản lý hồ sơ cá nhân, CV và các tệp đính kèm để sẵn sàng ứng tuyển.
          </p>
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button
            type="button"
            className="cand-top-create-btn"
            style={{ background: "#1E5631", color: "#fff" }}
            disabled={busy}
            onClick={() => setBuilderMode("create")}
          >
            <Plus size={16} />
            <span>Tạo CV trực tuyến</span>
          </button>
          <button
            type="button"
            className="cand-top-create-btn"
            disabled={busy}
            onClick={create}
          >
            <Upload size={16} />
            <span>Tải file CV</span>
          </button>
        </div>
      </div>

      {loadError && (
        <div className="inline-error" role="alert">
          {loadError}{" "}
          <button className="text-button" onClick={refresh}>
            Tải lại danh sách
          </button>
        </div>
      )}

      {/* 2. Horizontal CV Selection Row */}
      <div className="cand-cv-selection-row" aria-label="Danh sách hồ sơ">
        {resumes?.map((resume, idx) => {
          const isSelected = !creating && resume.id === selectedId;
          const isMain = idx === 0;
          return (
            <div
              role="button"
              tabIndex={0}
              key={resume.id}
              className={`cand-cv-card ${isSelected ? "selected" : ""}`}
              onClick={() => !busy && choose(resume.id)}
              onKeyDown={(e) => {
                if ((e.key === "Enter" || e.key === " ") && !busy) {
                  e.preventDefault();
                  choose(resume.id);
                }
              }}
            >
              <div className="cand-cv-card-icon">
                <FileText size={18} />
              </div>
              <div className="cand-cv-card-meta">
                <strong className="cand-cv-card-title">{resume.title}</strong>
                <small className="cand-cv-card-sub">
                  {isMain ? "CV chính" : "Phụ"} · Cập nhật: {formatDate(resume.created_at)}
                </small>
              </div>
              {isSelected && (
                <div className="cand-cv-card-check">
                  <Check size={16} />
                </div>
              )}
              <button
                type="button"
                className="cand-delete-resume-btn"
                style={{ width: 28, height: 28, marginLeft: 4, flexShrink: 0 }}
                disabled={busy}
                title="Xóa hồ sơ này"
                aria-label={`Xóa ${resume.title}`}
                onClick={(e) => {
                  e.stopPropagation();
                  removeResume(resume);
                }}
              >
                <Trash2 size={14} />
              </button>
            </div>
          );
        })}

        <button
          type="button"
          className="cand-add-cv-btn"
          disabled={busy}
          onClick={create}
        >
          <Plus size={16} />
          <span>Thêm CV</span>
        </button>
      </div>

      {/* 3. Middle 2-Column Section */}
      <div className="cand-resume-editor-grid">
        {/* Left Column: Form & Dropzone */}
        <div className="cand-resume-left-col">
          {/* Card 01: Thông tin hồ sơ */}
          <div className="cand-resume-card cand-resume-form-card">
            <div className="cand-step-header">
              <span className="cand-step-badge">01</span>
              <div className="cand-step-title-group">
                <h2 className="cand-step-title">
                  {creating ? "Tạo hồ sơ mới" : "Thông tin hồ sơ"}
                </h2>
                <p className="cand-step-desc">
                  Thông tin cơ bản hiển thị cho nhà tuyển dụng.
                </p>
              </div>
            </div>

            <form onSubmit={save} className="cand-step-form">
              <div className="cand-input-group">
                <label htmlFor={titleId}>Tên hồ sơ *</label>
                <input
                  id={titleId}
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  required
                  maxLength={140}
                  placeholder="Ví dụ: CV Lập trình viên"
                  disabled={busy}
                  className="cand-form-input"
                />
              </div>

              <div className="cand-input-group">
                <label htmlFor={visibilityId}>Trạng thái hồ sơ</label>
                <select
                  id={visibilityId}
                  value={draft.visibility}
                  onChange={(e) => setDraft({ ...draft, visibility: e.target.value })}
                  disabled={busy}
                  className="cand-form-select"
                >
                  <option value="Cong khai">Công khai</option>
                  <option value="An">Ẩn</option>
                </select>
                <span className="cand-form-hint">
                  Hồ sơ công khai sẽ được nhà tuyển dụng tìm thấy và xem khi bạn ứng tuyển.
                </span>
              </div>

              <div className="cand-form-action-row">
                <button type="submit" className="cand-save-submit-btn" disabled={busy}>
                  <Save size={15} />
                  <span>{busy ? "Đang xử lý…" : "Lưu thay đổi"}</span>
                </button>
                {creating && (
                  <button
                    type="button"
                    className="cand-cancel-btn"
                    disabled={busy}
                    onClick={() => {
                      setCreating(false);
                      if (resumes?.length > 0) {
                        choose(resumes[0].id);
                      }
                      setError("");
                    }}
                  >
                    Hủy
                  </button>
                )}
                {selected && (
                  <button
                    type="button"
                    className="cand-delete-resume-btn"
                    disabled={busy}
                    onClick={() => removeResume(selected)}
                    title="Xóa hồ sơ này"
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
              {error && (
                <p className="cand-form-inline-error" role="alert">
                  {error}
                </p>
              )}
            </form>
          </div>

          {/* Card 02: CV đính kèm */}
          <div className="cand-resume-card cand-resume-dropzone-card">
            <div className="cand-step-header">
              <span className="cand-step-badge">02</span>
              <div className="cand-step-title-group">
                <h2 className="cand-step-title">CV đính kèm</h2>
                <p className="cand-step-desc">Tải lên hoặc thay thế file CV của bạn.</p>
              </div>
            </div>

            {/* Clickable Dropzone Container */}
            <div
              role="button"
              tabIndex={0}
              className={`cand-dropzone-box ${dragging ? "is-dragging" : ""}`}
              onClick={handleOpenFileDialog}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleOpenFileDialog();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                  upload(e.dataTransfer.files);
                }
              }}
            >
              <UploadCloud size={28} className="cand-drop-cloud-icon" />
              <p className="cand-drop-main-text">
                Kéo thả file vào đây hoặc{" "}
                <button
                  type="button"
                  className="cand-drop-choose-link"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenFileDialog();
                  }}
                >
                  Chọn file
                </button>
              </p>
              <span className="cand-drop-subtext">
                Hỗ trợ: PDF, Word · Dung lượng tối đa: 5 MB
              </span>
            </div>
          </div>
        </div>

        {/* Right Column: Bản xem trước */}
        <div className="cand-resume-card cand-resume-preview-card">
          <div className="cand-preview-header">
            <div className="cand-preview-title-group">
              <span className="cand-preview-eyebrow">BẢN xem trước CV</span>
              <h2 className="cand-preview-title">
                {selected?.title || "CV Lập trình viên"}
              </h2>
            </div>
            <button
              type="button"
              className="cand-preview-fullscreen-btn"
              onClick={() => {
                if (selected?.id) {
                  window.open(`/resumes/${selected.id}`, "_blank");
                } else {
                  notify?.("Vui lòng chọn hồ sơ để xem.");
                }
              }}
            >
              <Maximize2 size={13} />
              <span>Xem toàn màn hình</span>
            </button>
          </div>

          <div className="cand-preview-body">
            {selected?.cv_type === "ONLINE" ? (
              <div style={{ display: "grid", gap: 12 }}>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button type="button" className="button button-primary" style={{ padding: "6px 12px", fontSize: 13 }} onClick={() => setBuilderMode("edit")}>
                    Chỉnh sửa CV trực tuyến
                  </button>
                  <button
                    type="button"
                    className="button button-outline"
                    style={{ padding: "6px 12px", fontSize: 13 }}
                    onClick={() => {
                      const el = document.querySelector(".cand-preview-body .online-cv-sheet");
                      exportCvToPdf(el, selected.title || "CV-TRUCHA");
                    }}
                  >
                    Xuất file PDF
                  </button>
                </div>
                <OnlineCvPreviewSheet cvData={selected.cv_data || {}} template={selected.template || "modern"} title={selected.title} />
              </div>
            ) : selected?.file_path ? (
              <ResumeFilePreview
                key={`${selected?.id ?? "empty"}-${selected?.file_path ?? ""}`}
                resume={selected}
                onUploadClick={handleOpenFileDialog}
              />
            ) : (
              <div className="cand-empty-preview-container">
                <div className="cand-empty-doc-illustration">
                  <FileText size={48} strokeWidth={1.2} />
                </div>
                <h3 className="cand-empty-preview-title">Chưa có bản xem trước</h3>
                <p className="cand-empty-preview-desc">Tải lên CV để xem trước tại đây.</p>
                <button
                  type="button"
                  className="cand-empty-upload-btn"
                  disabled={busy}
                  onClick={handleOpenFileDialog}
                >
                  <Upload size={14} />
                  <span>Tải lên CV</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Standalone hidden file input placed outside any container */}
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.doc,.docx"
        aria-label="Tải file CV"
        style={{
          position: "fixed",
          top: "-1000px",
          left: "-1000px",
          opacity: 0,
          pointerEvents: "none",
          width: "1px",
          height: "1px",
        }}
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            upload(e.target.files);
          }
          e.target.value = "";
        }}
      />
    </section>
  );
}
