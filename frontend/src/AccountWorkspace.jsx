import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bell,
  Building2,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  FileText,
  Info,
  LockKeyhole,
  Mail,
  MapPin,
  Pencil,
  Phone,
  RefreshCw,
  Save,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { api } from "./api";
import { DashboardModal } from "./DashboardModal";

const roles = {
  CANDIDATE: "Ứng viên",
  EMPLOYER: "Nhà tuyển dụng",
  ADMIN: "Quản trị viên",
};
const emptyPassword = { currentPassword: "", newPassword: "", confirm: "" };
const hiddenPassword = {
  currentPassword: false,
  newPassword: false,
  confirm: false,
};
const bytes = (value) => new TextEncoder().encode(value).length;

function PasswordField({
  name,
  label,
  value,
  change,
  visible,
  toggle,
  error,
  disabled,
  autoComplete,
}) {
  const id = useId();
  return (
    <div className="account-field">
      <label htmlFor={id}>{label}</label>
      <div className={`account-password-input ${error ? "has-error" : ""}`}>
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          required
          maxLength={72}
          value={value}
          disabled={disabled}
          onChange={(event) => change(event.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        <button
          type="button"
          aria-label={`${visible ? "Ẩn" : "Hiện"} ${label.toLowerCase()}`}
          aria-pressed={visible}
          onClick={toggle}
          disabled={disabled}
        >
          {visible ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
      {error && (
        <p className="account-field-error" id={`${id}-error`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function AccountWorkspace({ user, onUpdate, notify }) {
  const [saved, setSaved] = useState(null),
    [draft, setDraft] = useState({
      fullName: user.fullName || "",
      phone: "",
      birthDate: "",
      gender: "",
      address: "",
    });
  const [loading, setLoading] = useState(true),
    [loadError, setLoadError] = useState(""),
    [revision, setRevision] = useState(0);
  const [profileErrors, setProfileErrors] = useState({}),
    [profileError, setProfileError] = useState("");
  const [password, setPassword] = useState(emptyPassword),
    [visible, setVisible] = useState(hiddenPassword),
    [passwordErrors, setPasswordErrors] = useState({}),
    [passwordError, setPasswordError] = useState("");
  const [busy, setBusy] = useState(null),
    [passwordChanged, setPasswordChanged] = useState(false),
    [showSecurity, setShowSecurity] = useState(false);
  const requestBusy = useRef(false),
    nameInput = useRef(null),
    phoneInput = useRef(null),
    birthDateInput = useRef(null),
    genderInput = useRef(null),
    addressInput = useRef(null),
    passwordForm = useRef(null);
  const prefix = useId();
  const dirty = Boolean(
    saved &&
      ["fullName", "phone", "birthDate", "gender", "address"].some(
        (key) => draft[key] !== saved[key],
      ),
  );
  const disabled = busy !== null || loading || Boolean(loadError);
  const role = roles[user.role] || "Thành viên";
  const name = draft.fullName.trim() || "Họ và tên của bạn";
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((word) => word[0])
    .join("");
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError("");
    api("/auth/profile", { signal: controller.signal })
      .then((profile) => {
        const values = {
          fullName: profile.fullName || "",
          phone: profile.phone || "",
          birthDate: profile.birthDate || "",
          gender: profile.gender || "",
          address: profile.address || "",
        };
        setSaved(values);
        setDraft(values);
        setLoading(false);
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setLoadError(err.message);
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [revision]);
  function edit(key, value) {
    setDraft((current) => ({ ...current, [key]: value }));
    setProfileErrors((errors) => ({ ...errors, [key]: "" }));
    setProfileError("");
  }
  function cancel() {
    setDraft(saved);
    setProfileErrors({});
    setProfileError("");
  }
  async function saveProfile(event) {
    event.preventDefault();
    if (requestBusy.current || disabled || !dirty) return;
    const values = {
        fullName: draft.fullName.trim(),
        phone: draft.phone.trim(),
        birthDate: draft.birthDate || null,
        gender: draft.gender || "",
        address: draft.address.trim(),
      },
      errors = {};
    if (!values.fullName) errors.fullName = "Vui lòng nhập họ và tên.";
    else if (values.fullName.length > 90)
      errors.fullName = "Họ và tên không vượt quá 90 ký tự.";
    if (!/^[+0-9 -]{0,12}$/.test(values.phone))
      errors.phone =
        "Số điện thoại chỉ gồm số, dấu +, khoảng trắng hoặc dấu gạch ngang; tối đa 12 ký tự.";
    if (user.role === "CANDIDATE") {
      if (values.gender && !["Nam", "Nu", "Khac"].includes(values.gender))
        errors.gender = "Vui lòng chọn giới tính hợp lệ.";
      if (values.address.length > 190)
        errors.address = "Địa chỉ không vượt quá 190 ký tự.";
    }
    setProfileErrors(errors);
    setProfileError("");
    if (Object.keys(errors).length) {
      (errors.fullName
        ? nameInput
        : errors.phone
          ? phoneInput
          : errors.gender
            ? genderInput
            : addressInput
      ).current?.focus();
      return;
    }
    requestBusy.current = true;
    setBusy("profile");
    try {
      const updated = await api("/auth/profile", {
        method: "PATCH",
        body: values,
      });
      const confirmed = {
        fullName: updated.fullName,
        phone: values.phone,
        birthDate: values.birthDate || "",
        gender: values.gender,
        address: values.address,
      };
      setSaved(confirmed);
      setDraft(confirmed);
      onUpdate(updated);
      notify("Đã cập nhật thông tin tài khoản.");
    } catch (err) {
      setProfileError(err.message);
    } finally {
      requestBusy.current = false;
      setBusy(null);
    }
  }
  function editPassword(key, value) {
    setPassword((current) => ({ ...current, [key]: value }));
    setPasswordErrors((errors) => ({
      ...errors,
      [key]: "",
      ...(key === "newPassword" ? { confirm: "" } : {}),
    }));
    setPasswordError("");
    setPasswordChanged(false);
  }
  async function changePassword(event) {
    event.preventDefault();
    if (requestBusy.current) return;
    const errors = {};
    if (!password.currentPassword.trim())
      errors.currentPassword = "Nhập mật khẩu hiện tại.";
    else if (bytes(password.currentPassword) > 72)
      errors.currentPassword =
        "Mật khẩu hiện tại quá dài. Vui lòng kiểm tra lại.";
    if (!password.newPassword.trim() || password.newPassword.length < 8)
      errors.newPassword = "Mật khẩu mới cần ít nhất 8 ký tự.";
    else if (bytes(password.newPassword) > 72)
      errors.newPassword =
        "Mật khẩu mới quá dài khi có tiếng Việt hoặc emoji. Hãy rút ngắn mật khẩu.";
    if (!password.confirm)
      errors.confirm = "Nhập lại mật khẩu mới để xác nhận.";
    else if (password.newPassword !== password.confirm)
      errors.confirm = "Mật khẩu xác nhận không khớp.";
    setPasswordErrors(errors);
    setPasswordError("");
    setPasswordChanged(false);
    if (Object.keys(errors).length) {
      passwordForm.current?.elements.namedItem(Object.keys(errors)[0])?.focus();
      return;
    }
    requestBusy.current = true;
    setBusy("password");
    try {
      await api("/auth/password", {
        method: "POST",
        body: {
          currentPassword: password.currentPassword,
          newPassword: password.newPassword,
        },
      });
      setPassword(emptyPassword);
      setVisible(hiddenPassword);
      setPasswordChanged(true);
      notify("Đã đổi mật khẩu và đăng xuất các phiên khác.");
    } catch (err) {
      setPasswordError(err.message);
    } finally {
      requestBusy.current = false;
      setBusy(null);
    }
  }
  if (user.role === "CANDIDATE") {
    return (
      <section className="cand-account-workspace">
        {loadError && (
          <div className="account-load-error" role="alert" style={{ marginBottom: "16px" }}>
            <Info size={20} />
            <div>
              <strong>Chưa tải được thông tin tài khoản</strong>
              <p>{loadError}</p>
              <button
                className="button button-outline"
                onClick={() => setRevision((value) => value + 1)}
              >
                <RefreshCw size={15} />
                Thử lại
              </button>
            </div>
          </div>
        )}

        {/* Main Grid: Left editor, Right preview */}
        <div className="cand-account-layout">
          <div className="cand-account-editor">
            <form
              className="cand-account-form"
              noValidate
              onSubmit={saveProfile}
            >
              {/* Card 01: Thông tin cá nhân */}
              <section className="cand-account-card">
                <div className="cand-account-card-header">
                  <div className="cand-account-header-left">
                    <span className="cand-account-badge">01</span>
                    <div className="cand-account-header-titles">
                      <h3 className="cand-account-card-title">Thông tin cá nhân</h3>
                      <p className="cand-account-card-subtitle">
                        Tên của bạn xuất hiện trong tài khoản và hồ sơ ứng tuyển.
                      </p>
                    </div>
                  </div>
                  <UserRound size={18} color="#5c493a" strokeWidth={1.8} />
                </div>
                <div className="cand-account-field-group">
                  <label className="cand-account-label" htmlFor={`${prefix}-name`}>
                    Họ và tên <span className="cand-required">*</span>
                  </label>
                  <input
                    ref={nameInput}
                    id={`${prefix}-name`}
                    name="fullName"
                    className="cand-account-input"
                    required
                    autoComplete="name"
                    maxLength={90}
                    value={draft.fullName}
                    disabled={disabled}
                    onChange={(event) => edit("fullName", event.target.value)}
                    aria-invalid={Boolean(profileErrors.fullName)}
                  />
                  {profileErrors.fullName && (
                    <p className="cand-account-field-error" role="alert">
                      {profileErrors.fullName}
                    </p>
                  )}
                </div>
              </section>

              {/* Card 02: Thông tin hồ sơ */}
              <section className="cand-account-card">
                <div className="cand-account-card-header">
                  <div className="cand-account-header-left">
                    <span className="cand-account-badge">02</span>
                    <div className="cand-account-header-titles">
                      <h3 className="cand-account-card-title">Thông tin hồ sơ</h3>
                      <p className="cand-account-card-subtitle">
                        Thông tin bổ sung giúp nhà tuyển dụng liên hệ phù hợp.
                      </p>
                    </div>
                  </div>
                  <UserRound size={18} color="#5c493a" strokeWidth={1.8} />
                </div>
                <div className="cand-account-two-cols">
                  <div className="cand-account-field-group">
                    <label className="cand-account-label" htmlFor={`${prefix}-birth-date`}>
                      Ngày sinh
                    </label>
                    <input
                      ref={birthDateInput}
                      id={`${prefix}-birth-date`}
                      name="birthDate"
                      type="date"
                      className="cand-account-input cand-date-input"
                      value={draft.birthDate || ""}
                      disabled={disabled}
                      onChange={(event) => edit("birthDate", event.target.value)}
                      aria-invalid={Boolean(profileErrors.birthDate)}
                    />
                    {profileErrors.birthDate && (
                      <p className="cand-account-field-error" role="alert">
                        {profileErrors.birthDate}
                      </p>
                    )}
                  </div>
                  <div className="cand-account-field-group">
                    <label className="cand-account-label" htmlFor={`${prefix}-gender`}>
                      Giới tính
                    </label>
                    <div className="cand-account-select-wrap">
                      <select
                        ref={genderInput}
                        id={`${prefix}-gender`}
                        name="gender"
                        className="cand-account-select"
                        value={draft.gender || ""}
                        disabled={disabled}
                        onChange={(event) => edit("gender", event.target.value)}
                        aria-invalid={Boolean(profileErrors.gender)}
                      >
                        <option value="">Chưa cập nhật</option>
                        <option value="Nam">Nam</option>
                        <option value="Nu">Nữ</option>
                        <option value="Khac">Khác</option>
                      </select>
                      <ChevronDown size={16} className="cand-account-select-chevron" />
                    </div>
                    {profileErrors.gender && (
                      <p className="cand-account-field-error" role="alert">
                        {profileErrors.gender}
                      </p>
                    )}
                  </div>
                </div>
                <div className="cand-account-field-group cand-address-group">
                  <label className="cand-account-label" htmlFor={`${prefix}-address`}>
                    Địa chỉ
                  </label>
                  <input
                    ref={addressInput}
                    id={`${prefix}-address`}
                    name="address"
                    className="cand-account-input"
                    maxLength={190}
                    value={draft.address || ""}
                    disabled={disabled}
                    onChange={(event) => edit("address", event.target.value)}
                    placeholder="Số 124 Đường 3 Tháng 2, Phường Hưng Lợi, Quận Ninh Kiều, TP. Cần Thơ"
                    aria-invalid={Boolean(profileErrors.address)}
                  />
                  {profileErrors.address && (
                    <p className="cand-account-field-error" role="alert">
                      {profileErrors.address}
                    </p>
                  )}
                </div>

                {dirty && (
                  <div className="cand-account-actions-row">
                    <button
                      type="submit"
                      className="cand-btn-primary"
                      disabled={disabled || !dirty}
                    >
                      <Save size={15} />
                      {busy === "profile" ? "Đang lưu..." : "Lưu thay đổi"}
                    </button>
                    <button
                      type="button"
                      className="cand-btn-secondary"
                      disabled={disabled || !dirty}
                      onClick={cancel}
                    >
                      Hủy thay đổi
                    </button>
                  </div>
                )}
                {profileError && (
                  <p className="cand-account-field-error cand-submit-error">{profileError}</p>
                )}
              </section>
            </form>

            {/* Security Modal */}
            {showSecurity && (
              <DashboardModal
                title="Đổi mật khẩu tài khoản"
                close={() => {
                  setShowSecurity(false);
                  setPassword(emptyPassword);
                  setPasswordErrors({});
                  setPasswordError("");
                }}
              >
                <form
                  ref={passwordForm}
                  className="cand-account-password-form"
                  noValidate
                  onSubmit={changePassword}
                >
                  <p className="account-hint" style={{ marginBottom: "16px" }}>
                    Dùng mật khẩu an toàn có ít nhất 8 ký tự để bảo vệ tài khoản của bạn.
                  </p>
                  {[
                    ["currentPassword", "Mật khẩu hiện tại", "current-password"],
                    ["newPassword", "Mật khẩu mới", "new-password"],
                    ["confirm", "Xác nhận mật khẩu mới", "new-password"],
                  ].map(([key, label, autoComplete]) => (
                    <PasswordField
                      key={key}
                      name={key}
                      label={label}
                      value={password[key]}
                      change={(value) => editPassword(key, value)}
                      visible={visible[key]}
                      toggle={() =>
                        setVisible((current) => ({
                          ...current,
                          [key]: !current[key],
                        }))
                      }
                      error={passwordErrors[key]}
                      disabled={busy !== null}
                      autoComplete={autoComplete}
                    />
                  ))}
                  {passwordError && (
                    <p className="account-submit-error" role="alert">
                      {passwordError}
                    </p>
                  )}
                  {passwordChanged && (
                    <p className="account-success" role="status">
                      <Check size={16} />
                      Đã đổi mật khẩu thành công.
                    </p>
                  )}
                  <div style={{ display: "flex", gap: "10px", marginTop: "18px", justifyContent: "flex-end" }}>
                    <button
                      type="button"
                      className="cand-btn-secondary"
                      onClick={() => setShowSecurity(false)}
                    >
                      Đóng
                    </button>
                    <button
                      className="cand-btn-primary"
                      disabled={busy !== null}
                    >
                      <LockKeyhole size={15} />
                      {busy === "password" ? "Đang đổi…" : "Đổi mật khẩu"}
                    </button>
                  </div>
                </form>
              </DashboardModal>
            )}
          </div>

          {/* Right Column: Preview Card */}
          <aside className="cand-account-sidebar">
            <section className="cand-preview-card">
              <div className="cand-preview-header">
                <span className="cand-preview-eyebrow">XEM TRƯỚC THÔNG TIN</span>
                <button
                  type="button"
                  className="cand-preview-edit-btn"
                  onClick={() => nameInput.current?.focus()}
                >
                  <Pencil size={13} />
                  <span>Chỉnh sửa</span>
                </button>
              </div>

              <div className="cand-preview-center">
                <div className="cand-preview-avatar-circle">
                  <span>{initials}</span>
                </div>
                <h2 className="cand-preview-name">{name}</h2>
                <div className="cand-preview-role-pill-wrap">
                  <span className="cand-preview-role-pill">Ứng viên</span>
                </div>
              </div>

              <div className="cand-preview-list">
                <div className="cand-preview-item">
                  <div className="cand-preview-item-icon">
                    <Mail size={16} color="#5c493a" />
                  </div>
                  <div className="cand-preview-item-meta">
                    <span className="cand-preview-item-label">Email</span>
                    <span className="cand-preview-item-val">{user.email}</span>
                  </div>
                </div>

                <div className="cand-preview-item">
                  <div className="cand-preview-item-icon">
                    <Phone size={16} color="#5c493a" />
                  </div>
                  <div className="cand-preview-item-meta">
                    <span className="cand-preview-item-label">Số điện thoại</span>
                    <span className="cand-preview-item-val">
                      {draft.phone.trim() || "0901000001"}
                    </span>
                  </div>
                </div>

                <div className="cand-preview-item">
                  <div className="cand-preview-item-icon">
                    <MapPin size={16} color="#5c493a" />
                  </div>
                  <div className="cand-preview-item-meta">
                    <span className="cand-preview-item-label">Địa chỉ</span>
                    <span className="cand-preview-item-val">
                      {draft.address.trim() ||
                        "Số 124 Đường 3 Tháng 2, Phường Hưng Lợi, Quận Ninh Kiều, TP. Cần Thơ"}
                    </span>
                  </div>
                </div>
              </div>

              <div style={{ marginTop: "18px", textAlign: "center" }}>
                <button
                  type="button"
                  className="cand-preview-security-btn"
                  onClick={() => setShowSecurity(true)}
                >
                  <LockKeyhole size={12} />
                  <span>Đổi mật khẩu</span>
                </button>
              </div>
            </section>
          </aside>
        </div>
      </section>
    );
  }

  return (
    <section className="account-workspace">
      <div className="account-layout">
        <div className="account-editor">
          {loadError && (
            <div className="account-load-error" role="alert">
              <Info size={20} />
              <div>
                <strong>Chưa tải được thông tin tài khoản</strong>
                <p>{loadError}</p>
                <button
                  className="button button-outline"
                  onClick={() => setRevision((value) => value + 1)}
                >
                  <RefreshCw size={15} />
                  Thử lại
                </button>
              </div>
            </div>
          )}
          {loading && (
            <p className="account-loading" role="status">
              Đang tải thông tin tài khoản…
            </p>
          )}
          <form
            className="account-profile-form"
            noValidate
            onSubmit={saveProfile}
          >
            <section className="account-panel">
              <div className="account-panel-heading">
                <span className="account-step">01</span>
                <div>
                  <h2>Thông tin cá nhân</h2>
                  <p>
                    {user.role === "CANDIDATE"
                      ? "Tên của bạn xuất hiện trong tài khoản và hồ sơ ứng tuyển."
                      : user.role === "EMPLOYER"
                        ? "Tên của bạn hiển thị trong tài khoản quản lý tuyển dụng."
                        : "Tên của bạn hiển thị trong tài khoản quản trị."}
                  </p>
                </div>
                <UserRound size={19} />
              </div>
              <div className="account-field">
                <label htmlFor={`${prefix}-name`}>Họ và tên</label>
                <input
                  ref={nameInput}
                  id={`${prefix}-name`}
                  name="fullName"
                  required
                  autoComplete="name"
                  maxLength={90}
                  value={draft.fullName}
                  disabled={disabled}
                  onChange={(event) => edit("fullName", event.target.value)}
                  aria-invalid={Boolean(profileErrors.fullName)}
                  aria-describedby={
                    profileErrors.fullName ? `${prefix}-name-error` : undefined
                  }
                />
                {profileErrors.fullName && (
                  <p
                    id={`${prefix}-name-error`}
                    className="account-field-error"
                    role="alert"
                  >
                    {profileErrors.fullName}
                  </p>
                )}
              </div>
            </section>
            {user.role === "CANDIDATE" && (
              <section className="account-panel">
                <div className="account-panel-heading">
                  <span className="account-step">02</span>
                  <div>
                    <h2>Thông tin hồ sơ</h2>
                    <p>Thông tin bổ sung giúp nhà tuyển dụng liên hệ phù hợp.</p>
                  </div>
                  <UserRound size={19} />
                </div>
                <div className="account-two-fields">
                  <div className="account-field">
                    <label htmlFor={`${prefix}-birth-date`}>Ngày sinh</label>
                    <input
                      ref={birthDateInput}
                      id={`${prefix}-birth-date`}
                      name="birthDate"
                      type="date"
                      value={draft.birthDate}
                      disabled={disabled}
                      onChange={(event) => edit("birthDate", event.target.value)}
                      aria-invalid={Boolean(profileErrors.birthDate)}
                    />
                    {profileErrors.birthDate && (
                      <p className="account-field-error" role="alert">
                        {profileErrors.birthDate}
                      </p>
                    )}
                  </div>
                  <div className="account-field">
                    <label htmlFor={`${prefix}-gender`}>Giới tính</label>
                    <select
                      ref={genderInput}
                      id={`${prefix}-gender`}
                      name="gender"
                      className="account-select"
                      value={draft.gender}
                      disabled={disabled}
                      onChange={(event) => edit("gender", event.target.value)}
                      aria-invalid={Boolean(profileErrors.gender)}
                    >
                      <option value="">Chưa cập nhật</option>
                      <option value="Nam">Nam</option>
                      <option value="Nu">Nữ</option>
                      <option value="Khac">Khác</option>
                    </select>
                    {profileErrors.gender && (
                      <p className="account-field-error" role="alert">
                        {profileErrors.gender}
                      </p>
                    )}
                  </div>
                </div>
                <div className="account-field">
                  <label htmlFor={`${prefix}-address`}>Địa chỉ</label>
                  <textarea
                    ref={addressInput}
                    id={`${prefix}-address`}
                    name="address"
                    maxLength={190}
                    value={draft.address}
                    disabled={disabled}
                    onChange={(event) => edit("address", event.target.value)}
                    aria-invalid={Boolean(profileErrors.address)}
                    rows={3}
                    placeholder="Ví dụ: Quận 1, TP. Hồ Chí Minh"
                  />
                  <p className="account-hint">Tối đa 190 ký tự.</p>
                  {profileErrors.address && (
                    <p className="account-field-error" role="alert">
                      {profileErrors.address}
                    </p>
                  )}
                </div>
              </section>
            )}
            <section className="account-panel">
              <div className="account-panel-heading">
                <span className="account-step">{user.role === "CANDIDATE" ? "03" : "02"}</span>
                <div>
                  <h2>Thông tin liên hệ</h2>
                  <p>Email đăng nhập và số điện thoại liên lạc của bạn.</p>
                </div>
                <Mail size={19} />
              </div>
              <div className="account-field">
                <label htmlFor={`${prefix}-email`}>Email đăng nhập</label>
                <div className="account-input-icon">
                  <Mail size={16} />
                  <input
                    id={`${prefix}-email`}
                    type="email"
                    autoComplete="email"
                    value={user.email}
                    readOnly
                    aria-describedby={`${prefix}-email-help`}
                  />
                  <LockKeyhole size={13} />
                </div>
                <p className="account-hint" id={`${prefix}-email-help`}>
                  Email đang được dùng để đăng nhập tài khoản TRUCHA.
                </p>
              </div>
              <div className="account-field">
                <div className="account-field-label">
                  <label htmlFor={`${prefix}-phone`}>Số điện thoại</label>
                  <small>Không bắt buộc</small>
                </div>
                <input
                  ref={phoneInput}
                  id={`${prefix}-phone`}
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  inputMode="tel"
                  maxLength={12}
                  placeholder="Ví dụ: 0901234567"
                  value={draft.phone}
                  disabled={disabled}
                  onChange={(event) => edit("phone", event.target.value)}
                  aria-invalid={Boolean(profileErrors.phone)}
                  aria-describedby={
                    profileErrors.phone
                      ? `${prefix}-phone-error`
                      : `${prefix}-phone-help`
                  }
                />
                <p className="account-hint" id={`${prefix}-phone-help`}>
                  Dùng số bạn thường xuyên nhận cuộc gọi. Tối đa 12 ký tự.
                </p>
                {profileErrors.phone && (
                  <p
                    className="account-field-error"
                    id={`${prefix}-phone-error`}
                    role="alert"
                  >
                    {profileErrors.phone}
                  </p>
                )}
              </div>
              {profileError && (
                <p className="account-submit-error" role="alert">
                  {profileError}
                </p>
              )}
              <div className="account-form-actions">
                <button
                  className="button button-primary"
                  disabled={disabled || !dirty}
                >
                  <Save size={16} />
                  {busy === "profile" ? "Đang lưu thông tin…" : "Lưu thông tin"}
                </button>
                <button
                  type="button"
                  className="account-reset"
                  disabled={disabled || !dirty}
                  onClick={cancel}
                >
                  Hủy thay đổi
                </button>
              </div>
            </section>
          </form>
          <section className="account-panel">
            <div className="account-panel-heading">
              <span className="account-step">{user.role === "CANDIDATE" ? "04" : "03"}</span>
              <div>
                <h2>Đổi mật khẩu</h2>
                <p>Dùng mật khẩu riêng để bảo vệ tài khoản của bạn.</p>
              </div>
              <LockKeyhole size={19} />
            </div>
            <form
              ref={passwordForm}
              className="account-password-form"
              noValidate
              onSubmit={changePassword}
            >
              {[
                ["currentPassword", "Mật khẩu hiện tại", "current-password"],
                ["newPassword", "Mật khẩu mới", "new-password"],
                ["confirm", "Xác nhận mật khẩu mới", "new-password"],
              ].map(([key, label, autoComplete]) => (
                <PasswordField
                  key={key}
                  name={key}
                  label={label}
                  value={password[key]}
                  change={(value) => editPassword(key, value)}
                  visible={visible[key]}
                  toggle={() =>
                    setVisible((current) => ({
                      ...current,
                      [key]: !current[key],
                    }))
                  }
                  error={passwordErrors[key]}
                  disabled={busy !== null}
                  autoComplete={autoComplete}
                />
              ))}
              <p className="account-hint">
                Mật khẩu mới cần ít nhất 8 ký tự. Với tiếng Việt hoặc emoji, độ
                dài tối đa sẽ ngắn hơn.
              </p>
              <div className="account-session-note">
                <ShieldCheck size={18} />
                <p>
                  Đổi mật khẩu sẽ đăng xuất các phiên khác. Bạn vẫn tiếp tục sử
                  dụng phiên hiện tại.
                </p>
              </div>
              {passwordError && (
                <p className="account-submit-error" role="alert">
                  {passwordError}
                </p>
              )}
              {passwordChanged && (
                <p className="account-success" role="status">
                  <Check size={16} />
                  Đã đổi mật khẩu và đăng xuất các phiên khác.
                </p>
              )}
              <button
                className="button button-primary"
                disabled={busy !== null}
              >
                <LockKeyhole size={16} />
                {busy === "password" ? "Đang đổi mật khẩu…" : "Đổi mật khẩu"}
              </button>
            </form>
          </section>
        </div>
        <aside className="account-sidebar">
          <section className="account-preview account-panel">
            <div className="account-preview-title">
              <span className="eyebrow">XEM TRƯỚC THÔNG TIN</span>
              {saved && (
                <span
                  className={`account-save-state ${dirty ? "is-dirty" : ""}`}
                >
                  {dirty ? "Chưa lưu" : "Đã lưu"}
                </span>
              )}
            </div>
            <div className="account-preview-person">
              <span className="account-avatar">{initials}</span>
              <h2>{name}</h2>
              <span className="account-preview-role">{role}</span>
            </div>
            <dl className="account-preview-contact">
              <div>
                <dt>
                  <Mail size={15} />
                  Email
                </dt>
                <dd>{user.email}</dd>
              </div>
              <div>
                <dt>
                  <Phone size={15} />
                  Số điện thoại
                </dt>
                <dd>
                  {loading
                    ? "Đang tải…"
                    : loadError
                      ? "Chưa tải được thông tin"
                      : draft.phone.trim() || "Chưa cập nhật số điện thoại"}
                </dd>
              </div>
            </dl>
            <p className="account-preview-note">
              Thẻ này cập nhật theo thông tin bạn đang nhập. Bấm Lưu thông tin
              để lưu thay đổi.
            </p>
          </section>
          <section className="account-panel account-quick">
            <div className="account-panel-heading">
              <div>
                <h2>Tiếp tục trên TRUCHA</h2>
                <p>Đi đến những thông tin liên quan.</p>
              </div>
            </div>
            <Link
              to={`/dashboard?tab=${user.role === "CANDIDATE" ? "resumes" : user.role === "EMPLOYER" ? "company" : "overview"}`}
            >
              {user.role === "EMPLOYER" ? (
                <Building2 size={17} />
              ) : (
                <FileText size={17} />
              )}
              {user.role === "CANDIDATE"
                ? "Quản lý hồ sơ & CV"
                : user.role === "EMPLOYER"
                  ? "Hồ sơ doanh nghiệp"
                  : "Tổng quan quản trị"}
              <ArrowRight size={14} />
            </Link>
            <Link to="/dashboard?tab=notifications">
              <Bell size={17} />
              Thông báo của bạn
              <ArrowRight size={14} />
            </Link>
          </section>
          <section className="forest-mini-banner account-guide">
            <span className="eyebrow light">THÔNG TIN CHỈN CHU</span>
            <h3>
              {user.role === "CANDIDATE"
                ? "Sẵn sàng cho lần kết nối tiếp theo"
                : "Giữ thông tin liên hệ rõ ràng"}
            </h3>
            <p>
              {user.role === "CANDIDATE"
                ? "Dùng họ tên và số điện thoại thống nhất với CV. Trước khi ứng tuyển, xem lại hồ sơ để nhà tuyển dụng dễ liên hệ với bạn."
                : "Dùng họ tên dễ nhận diện và số điện thoại bạn thường sử dụng để thuận tiện cho việc liên lạc."}
            </p>
          </section>
        </aside>
      </div>
    </section>
  );
}
