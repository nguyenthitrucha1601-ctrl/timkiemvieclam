import { useState } from "react";
import { Eye, EyeOff, KeyRound, LockKeyhole, Mail, X } from "lucide-react";
import { api } from "./api";

export function ForgotPasswordModal({ initialEmail = "", onClose }) {
  const [email, setEmail] = useState(initialEmail);
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [done, setDone] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    if (!email.trim()) {
      setError("Vui lòng nhập địa chỉ email tài khoản.");
      return;
    }
    if (newPassword.length < 8) {
      setError("Mật khẩu mới phải có ít nhất 8 ký tự.");
      return;
    }
    if (newPassword !== confirm) {
      setError("Mật khẩu xác nhận không khớp.");
      return;
    }
    setBusy(true);
    try {
      const res = await api("/auth/direct-reset-password", {
        method: "POST",
        body: { email: email.trim(), newPassword },
      });
      setMessage(res.message || "Đặt lại mật khẩu thành công!");
      setDone(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Quên mật khẩu"
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(30, 19, 12, 0.52)",
        display: "grid",
        placeItems: "center",
        zIndex: 1200,
        padding: 16,
      }}
    >
      <div
        className="card"
        style={{
          width: "min(450px, 100%)",
          padding: 26,
          borderRadius: 18,
          background: "#fff",
          position: "relative",
          boxShadow: "0 20px 50px rgba(30, 19, 12, 0.24)",
          border: "1px solid #e6d8c7",
        }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          style={{
            position: "absolute",
            top: 16,
            right: 16,
            border: "none",
            background: "transparent",
            cursor: "pointer",
            color: "#7a6656",
          }}
        >
          <X size={20} />
        </button>

        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
          <KeyRound size={22} color="#49301f" />
          <h3 style={{ margin: 0, color: "#30251d" }}>Quên mật khẩu</h3>
        </div>
        <p style={{ margin: "0 0 18px", color: "#705c4d", fontSize: 13.5 }}>
          {done
            ? "Mật khẩu của bạn đã được cập nhật. Bạn có thể đăng nhập bằng mật khẩu mới ngay bây giờ."
            : "Nhập email tài khoản và mật khẩu mới bạn muốn đặt lại."}
        </p>

        {error && (
          <div className="auth-error-banner" role="alert" style={{ marginBottom: 14 }}>
            {error}
          </div>
        )}
        {message && (
          <div
            style={{
              background: "#eef6f0",
              border: "1px solid #c6e2cf",
              color: "#1f5c3a",
              padding: "10px 12px",
              borderRadius: 10,
              fontSize: 13.5,
              marginBottom: 14,
            }}
          >
            {message}
          </div>
        )}

        {!done ? (
          <form onSubmit={submit}>
            <div className="auth-field-group">
              <label className="auth-field-label">
                Email tài khoản <span className="auth-required">*</span>
              </label>
              <div className="auth-input-container">
                <Mail size={15} className="auth-input-icon" />
                <input
                  type="email"
                  required
                  className="auth-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="email@example.com"
                />
              </div>
            </div>

            <div className="auth-field-group">
              <label className="auth-field-label">
                Mật khẩu mới <span className="auth-required">*</span>
              </label>
              <div className="auth-input-container">
                <LockKeyhole size={15} className="auth-input-icon" />
                <input
                  type={showNew ? "text" : "password"}
                  required
                  minLength={8}
                  maxLength={72}
                  autoComplete="new-password"
                  className="auth-input"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Ít nhất 8 ký tự"
                />
                <button
                  type="button"
                  className="auth-eye-btn"
                  onClick={() => setShowNew(!showNew)}
                  aria-label={showNew ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                >
                  {showNew ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <div className="auth-field-group">
              <label className="auth-field-label">
                Xác nhận mật khẩu mới <span className="auth-required">*</span>
              </label>
              <div className="auth-input-container">
                <LockKeyhole size={15} className="auth-input-icon" />
                <input
                  type={showConfirm ? "text" : "password"}
                  required
                  minLength={8}
                  maxLength={72}
                  autoComplete="new-password"
                  className="auth-input"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="Nhập lại mật khẩu mới"
                />
                <button
                  type="button"
                  className="auth-eye-btn"
                  onClick={() => setShowConfirm(!showConfirm)}
                  aria-label={showConfirm ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                >
                  {showConfirm ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <button type="submit" className="auth-submit-btn" disabled={busy}>
              {busy ? "Đang cập nhật…" : "Đặt lại mật khẩu"}
            </button>
          </form>
        ) : (
          <button type="button" className="auth-submit-btn" onClick={onClose}>
            Quay lại đăng nhập
          </button>
        )}
      </div>
    </div>
  );
}
