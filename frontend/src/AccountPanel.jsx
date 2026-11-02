import { useState } from "react";
import { api } from "./api";
import { useSchema } from "./SchemaContext";
import { AccountWorkspace } from "./AccountWorkspace";

export function AccountPanel(props) {
  const { legacy } = useSchema();
  return legacy ? (
    <AccountWorkspace {...props} />
  ) : (
    <ClassicAccountPanel {...props} />
  );
}

function ClassicAccountPanel({ user, onUpdate, notify }) {
  const { legacy } = useSchema();
  const [name, setName] = useState(user.fullName);
  const [password, setPassword] = useState({
    currentPassword: "",
    newPassword: "",
    confirm: "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function profile(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const updated = await api("/auth/profile", {
        method: "PATCH",
        body: { fullName: name },
      });
      onUpdate(updated);
      notify("Đã cập nhật thông tin tài khoản.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  async function change(e) {
    e.preventDefault();
    setError("");
    if (password.newPassword !== password.confirm) {
      setError("Mật khẩu xác nhận không khớp.");
      return;
    }
    setBusy(true);
    try {
      await api("/auth/password", {
        method: "POST",
        body: {
          currentPassword: password.currentPassword,
          newPassword: password.newPassword,
        },
      });
      setPassword({ currentPassword: "", newPassword: "", confirm: "" });
      notify("Đã đổi mật khẩu và đăng xuất các phiên khác.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="dashboard-content">
      {error && (
        <p className="inline-error" role="alert">
          {error}
        </p>
      )}
      <div className="dashboard-two-col">
        <section className="card form-card">
          <span className="eyebrow">THÔNG TIN CÁ NHÂN</span>
          <h2>Tài khoản của bạn</h2>
          <form className="stack-form" onSubmit={profile}>
            <label>
              Email
              <input type="email" value={user.email} readOnly />
            </label>
            <label>
              Họ và tên
              <input
                required
                maxLength={legacy ? 90 : 120}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <button disabled={busy} className="button button-primary">
              Lưu thông tin
            </button>
          </form>
        </section>
        <section className="card form-card">
          <span className="eyebrow">BẢO MẬT TÀI KHOẢN</span>
          <h2>Đổi mật khẩu</h2>
          <form className="stack-form" onSubmit={change}>
            <label>
              Mật khẩu hiện tại
              <input
                required
                type="password"
                autoComplete="current-password"
                value={password.currentPassword}
                onChange={(e) =>
                  setPassword({ ...password, currentPassword: e.target.value })
                }
              />
            </label>
            <label>
              Mật khẩu mới
              <input
                required
                minLength="8"
                maxLength="72"
                type="password"
                autoComplete="new-password"
                value={password.newPassword}
                onChange={(e) =>
                  setPassword({ ...password, newPassword: e.target.value })
                }
              />
            </label>
            <label>
              Xác nhận mật khẩu mới
              <input
                required
                type="password"
                autoComplete="new-password"
                value={password.confirm}
                onChange={(e) =>
                  setPassword({ ...password, confirm: e.target.value })
                }
              />
            </label>
            <button disabled={busy} className="button button-primary">
              Đổi mật khẩu
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
