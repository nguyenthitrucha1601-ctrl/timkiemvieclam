import { useEffect, useRef, useState } from "react";
import { api } from "./api";

export function JobModerationPanel({ job, onClose, onSaved }) {
  const restoring = job.moderation_status === "BLOCKED";
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [history, setHistory] = useState([]);
  const [historyError, setHistoryError] = useState("");
  const [historyLoading, setHistoryLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const reasonInput = useRef(null);

  useEffect(() => {
    const previousFocus = document.activeElement;
    reasonInput.current?.focus();
    return () => previousFocus?.focus();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    api(`/admin/jobs/${job.id}/moderation-history`, {
      signal: controller.signal,
    })
      .then(setHistory)
      .catch((err) => {
        if (!controller.signal.aborted) setHistoryError(err.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setHistoryLoading(false);
      });
    return () => controller.abort();
  }, [job.id]);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError("");
    if (!reason.trim()) {
      setError("Vui lòng nhập lý do xử lý tin.");
      return;
    }
    setBusy(true);
    try {
      await api(`/admin/jobs/${job.id}/moderation`, {
        method: "PATCH",
        body: {
          status: restoring ? "ALLOWED" : "BLOCKED",
          reason: reason.trim(),
        },
      });
      onSaved(restoring ? "Đã gỡ chặn tin." : "Đã chặn tin tuyển dụng.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={() => !busy && onClose()}>
      <div
        className="modal card"
        role="dialog"
        aria-modal="true"
        aria-label={
          restoring ? "Gỡ chặn tin tuyển dụng" : "Chặn tin tuyển dụng"
        }
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (event.key === "Escape" && !busy) onClose();
        }}
      >
        <button
          className="modal-close"
          aria-label="Đóng kiểm duyệt"
          disabled={busy}
          onClick={onClose}
        >
          ×
        </button>
        <span className="eyebrow">KIỂM DUYỆT TIN</span>
        <h2>{restoring ? "Gỡ chặn tin tuyển dụng" : "Chặn tin tuyển dụng"}</h2>
        <p>{job.title}</p>
        <p className="muted">
          {restoring
            ? "Tin chỉ hiển thị lại nếu nhà tuyển dụng đang hoạt động, tin đang mở và còn hạn."
            : "Tin sẽ ngừng hiển thị và nhận đơn. Nhà tuyển dụng không thể tự mở lại tin bị chặn."}
        </p>
        <form className="stack-form" onSubmit={submit}>
          <label>
            Lý do xử lý
            <textarea
              ref={reasonInput}
              required
              maxLength="1200"
              rows="3"
              disabled={busy}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </label>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button className="button button-primary full" disabled={busy}>
            {busy
              ? "Đang xử lý…"
              : restoring
                ? "Xác nhận gỡ chặn"
                : "Xác nhận chặn tin"}
          </button>
        </form>
        <h3>Lịch sử kiểm duyệt</h3>
        {historyLoading ? (
          <p className="muted">Đang tải lịch sử…</p>
        ) : historyError ? (
          <p className="form-error" role="alert">
            {historyError}
          </p>
        ) : history.length ? (
          <div className="moderation-history">
            {history.map((item) => (
              <div className="moderation-history-item" key={item.id}>
                <strong>
                  {item.status === "BLOCKED" ? "Chặn tin" : "Gỡ chặn"}
                </strong>
                <small>
                  {item.admin_name} ·{" "}
                  {new Date(item.created_at).toLocaleString("vi-VN")}
                </small>
                <p>{item.reason}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="muted">Chưa có lịch sử kiểm duyệt.</p>
        )}
      </div>
    </div>
  );
}
