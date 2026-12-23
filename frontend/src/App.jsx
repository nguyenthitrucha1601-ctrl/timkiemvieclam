import { lazy, Suspense, useEffect, useId, useRef, useState } from "react";
import {
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  Bell,
  Bookmark,
  Briefcase,
  BriefcaseBusiness,
  Building2,
  ChevronDown,
  Eye,
  EyeOff,
  LockKeyhole,
  LogOut,
  Mail,
  Menu,
  Search,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import { api } from "./api";
import { SchemaContext, useSchema } from "./SchemaContext";
import { JobPreviewProvider } from "./JobPreviewProvider";
const LegacyDashboard = lazy(() =>
  import("./LegacyDashboard").then((module) => ({
    default: module.LegacyDashboard,
  })),
);
import { logoutSession } from "./sessionLogout";
import {
  Home,
  JobDetail,
  Jobs,
  Company,
  CompanyDirectory,
} from "./PublicPages";
import { CVPreview } from "./CVPages";
import { Pricing } from "./CommercePages";
import { Articles, ArticleDetail } from "./ContentPages";
import { Dashboard } from "./Dashboards";
import { ForgotPasswordModal } from "./AuthRecoveryModal";

function getInitials(name) {
  if (!name) return "HA";
  if (name.includes("Nguyễn Văn An")) return "HA";
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function Header({ user, logout, loggingOut }) {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const candidateWorkspace = user?.role === "CANDIDATE" && location.pathname === "/dashboard";
  const [unread, setUnread] = useState(0);
  const headerAction = user?.role === "ADMIN"
    ? { to: "/dashboard", label: "Bảng quản trị" }
    : user?.role === "EMPLOYER"
      ? { to: "/dashboard?tab=jobs&create=1", label: "Đăng tin tuyển dụng +" }
      : null;
  useEffect(() => setOpen(false), [location.pathname, location.search]);
  useEffect(() => {
    if (!user) {
      setUnread(0);
      return;
    }
    const refresh = () =>
      api("/notifications/count")
        .then((data) => setUnread(data.unread))
        .catch(() => {});
    refresh();
    const timer = setInterval(refresh, 30000);
    window.addEventListener("jobportal-notifications", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("jobportal-notifications", refresh);
    };
  }, [user, location.pathname, location.search]);
  return (
    <header className="site-header">
      <div className="header-inner">
        {!candidateWorkspace && <Link className="brand" to="/" aria-label="TRUCHA — Trang chủ">
          <span className="brand-icon">
            <BriefcaseBusiness size={22} strokeWidth={2.5} />
          </span>
          <span className="header-wordmark">
            <strong>TRUCHA</strong>
            <small>Tìm việc · Tuyển dụng</small>
          </span>
        </Link>}
        <button
          className="icon-button mobile-menu"
          aria-label={open ? "Đóng menu" : "Mở menu"}
          aria-expanded={open}
          aria-controls="header-menu"
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
        <div id="header-menu" className={`header-menu${open ? " open" : ""}`}>
          <nav className="nav-links" aria-label="Điều hướng chính">
            <Link
              to="/jobs"
              className={location.pathname.startsWith("/jobs") ? "active" : ""}
            >
              Việc làm
            </Link>
            <Link
              to="/companies"
              className={
                location.pathname.startsWith("/companies") ? "active" : ""
              }
            >
              Doanh nghiệp
            </Link>
            {(!user || user.role === "EMPLOYER") && (
              <Link
                to="/pricing"
                className={location.pathname === "/pricing" ? "active" : ""}
              >
                Dịch vụ tuyển dụng
              </Link>
            )}
            <Link
              to="/articles"
              className={
                location.pathname.startsWith("/articles") ? "active" : ""
              }
            >
              Góc nghề nghiệp
            </Link>
          </nav>
          <div className="header-actions">
            <Link
              className="icon-button header-search"
              to="/jobs"
              aria-label="Tìm kiếm việc làm"
            >
              <Search size={21} />
            </Link>
            {user && (
              <Link
                className="icon-button notification-link"
                to="/dashboard?tab=notifications"
                aria-label="Thông báo"
              >
                <Bell size={21} />
                {unread > 0 && (
                  <span className="notification-count">
                    {unread > 99 ? "99+" : unread}
                  </span>
                )}
              </Link>
            )}
            {headerAction && (
              <Link
                className="button button-primary header-post"
                to={headerAction.to}
              >
                {headerAction.label}
              </Link>
            )}
            {user ? (
              <>
                <Link className="user-pill" to="/dashboard">
                  <span className="user-avatar">
                    {getInitials(user.fullName)}
                  </span>
                  <span className="user-label">
                    <strong>{user.fullName}</strong>
                    <small>
                      {user.role === "CANDIDATE"
                        ? "Ứng viên"
                        : user.role === "EMPLOYER"
                          ? "Nhà tuyển dụng"
                          : "Quản trị viên"}
                    </small>
                  </span>
                  <ChevronDown size={14} className="user-chevron" />
                </Link>
                <button
                  className="icon-button header-logout"
                  title={loggingOut ? "Đang đăng xuất…" : "Đăng xuất"}
                  aria-label={loggingOut ? "Đang đăng xuất…" : "Đăng xuất"}
                  aria-busy={loggingOut}
                  disabled={loggingOut}
                  onClick={logout}
                >
                  <LogOut size={19} />
                </button>
              </>
            ) : (
              <>
                <Link className="text-button" to="/login">
                  Đăng nhập
                </Link>
                <Link
                  className="button button-primary header-register"
                  to="/register"
                >
                  Tạo tài khoản
                </Link>
                <Link
                  className="header-account"
                  to="/login"
                  aria-label="Truy cập tài khoản"
                >
                  <span>
                    <UserRound size={18} />
                  </span>
                  <ChevronDown size={17} />
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

function Footer({ user }) {
  const location = useLocation();
  if (location.pathname === "/login" || location.pathname === "/register") {
    return null;
  }
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div>
          <Link className="brand" to="/">
            <span className="brand-icon">
              <BriefcaseBusiness size={20} />
            </span>
            <span>
              <span className="brand-accent">TRUCHA</span>
            </span>
          </Link>
          <p>Kết nối đúng người với đúng cơ hội.</p>
        </div>
        <div>
          <strong>Khám phá</strong>
          <Link to="/jobs">Tìm việc làm</Link>
          {(!user || user.role === "EMPLOYER") && <Link to="/pricing">Dịch vụ tuyển dụng</Link>}
        </div>
        <div>
          <strong>Tài khoản</strong>
          <Link to="/register">Dành cho ứng viên</Link>
          <Link to="/register">Dành cho nhà tuyển dụng</Link>
        </div>
        <div>
          <strong>Minh bạch</strong>
          <span>
            Tin tuyển dụng, hồ sơ và tiến trình ứng tuyển được quản lý trong một
            nơi.
          </span>
        </div>
      </div>
      <div className="container footer-bottom">
        © {new Date().getFullYear()} TRUCHA · Nền tảng tuyển dụng
      </div>
    </footer>
  );
}

function authDestination(state) {
  return typeof state?.returnTo === "string" &&
    /^\/jobs\/\d+$/.test(state.returnTo)
    ? state.returnTo
    : "/dashboard";
}

function SignedInRedirect() {
  const location = useLocation();
  return <Navigate to={authDestination(location.state)} replace />;
}

function AuthPage({ mode, onAuth }) {
  const authLocation = useLocation();
  const { legacy } = useSchema();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    email: "",
    password: "",
    fullName: "",
    role: "CANDIDATE",
    companyName: "",
    confirm: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [forgotOpen, setForgotOpen] = useState(false);
  const fieldId = useId();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const register = mode === "register";
  async function authenticate(data) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const user = await api(`/auth/${register ? "register" : "login"}`, {
        method: "POST",
        body: data,
      });
      onAuth(user);
      navigate(authDestination(authLocation.state), { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  async function submit(event) {
    event.preventDefault();
    setError("");
    if (register && !form.fullName.trim()) {
      setError("Vui lòng nhập họ và tên.");
      return;
    }
    if (register && form.role === "EMPLOYER" && !form.companyName.trim()) {
      setError("Vui lòng nhập tên công ty.");
      return;
    }
    if (register && form.password !== form.confirm) {
      setError("Mật khẩu xác nhận không khớp.");
      return;
    }
    if (new TextEncoder().encode(form.password).length > 72) {
      setError(
        "Mật khẩu quá dài khi có tiếng Việt hoặc emoji. Hãy rút ngắn mật khẩu.",
      );
      return;
    }
    const data = register
      ? {
          email: form.email.trim(),
          password: form.password,
          fullName: form.fullName.trim(),
          role: form.role,
          ...(form.role === "EMPLOYER"
            ? { companyName: form.companyName.trim() }
            : {}),
        }
      : { email: form.email.trim(), password: form.password };
    await authenticate(data);
  }
  return (
    <main className="auth-page-container">
      {/* Left Hero Panel: Razor-Sharp Vector Typography */}
      <div className="auth-hero-panel">
        <div>
          <span className="auth-hero-badge">KẾT NỐI CƠ HỘI</span>
          <h1 className="auth-hero-title">
            Một bước gần hơn<br />
            đến hành trình<br />
            sự nghiệp của bạn
          </h1>
          <p className="auth-hero-desc">
            {register
              ? "Tạo tài khoản TRUCHA để khám phá việc làm phù hợp, lưu cơ hội quan tâm và theo dõi từng bước ứng tuyển."
              : "Đăng nhập TRUCHA để khám phá việc làm phù hợp, lưu cơ hội quan tâm và theo dõi từng bước ứng tuyển."}
          </p>
          <div className="auth-hero-features">
            <div className="auth-hero-feature-item">
              <div className="auth-hero-feature-icon">
                <Search size={18} />
              </div>
              <div className="auth-hero-feature-text">
                <h4>Tìm việc dễ dàng</h4>
                <p>Hàng nghìn cơ hội từ các doanh nghiệp uy tín</p>
              </div>
            </div>
            <div className="auth-hero-feature-item">
              <div className="auth-hero-feature-icon">
                <Bookmark size={18} />
              </div>
              <div className="auth-hero-feature-text">
                <h4>Quản lý hồ sơ</h4>
                <p>Lưu việc làm yêu thích, theo dõi ứng tuyển</p>
              </div>
            </div>
            <div className="auth-hero-feature-item">
              <div className="auth-hero-feature-icon">
                <Bell size={18} />
              </div>
              <div className="auth-hero-feature-text">
                <h4>Nhận thông báo mới</h4>
                <p>Cập nhật nhanh các việc làm phù hợp</p>
              </div>
            </div>
          </div>
        </div>

        <div className="auth-hero-paper-plane">
          <svg width="220" height="70" viewBox="0 0 220 70" fill="none">
            <path
              d="M 10 55 Q 100 65 150 40 T 205 18"
              stroke="rgba(255, 255, 255, 0.45)"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            <g transform="translate(195, 8) rotate(-15) scale(0.85)">
              <path
                d="M2 12L22 2L12 22L10 14L2 12Z"
                fill="none"
                stroke="rgba(255, 255, 255, 0.9)"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path
                d="M10 14L22 2"
                stroke="rgba(255, 255, 255, 0.9)"
                strokeWidth="1.8"
              />
            </g>
          </svg>
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="auth-form-panel">
        {/* Decorative concentric arcs */}
        <svg className="auth-bg-arcs" viewBox="0 0 600 572" fill="none" preserveAspectRatio="none">
          <path d="M 600 50 C 450 150 420 380 600 550" stroke="#dfcebb" strokeWidth="60" strokeOpacity="0.35" />
          <path d="M 600 120 C 490 200 470 340 600 480" stroke="#f5ebdd" strokeWidth="40" strokeOpacity="0.5" />
          <path d="M 600 200 C 530 250 510 320 600 400" stroke="#FBEFF4" strokeWidth="30" strokeOpacity="0.6" />
        </svg>

        <section className="auth-card">
          <div className="auth-card-top-icon-wrap">
            <svg
              className="auth-radiating-lines"
              width="22"
              height="11"
              viewBox="0 0 22 11"
              fill="none"
            >
              <line
                x1="3"
                y1="10"
                x2="1"
                y2="2"
                stroke="#5c493a"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <line
                x1="11"
                y1="10"
                x2="11"
                y2="1"
                stroke="#5c493a"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <line
                x1="19"
                y1="10"
                x2="21"
                y2="2"
                stroke="#5c493a"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
            <div className="auth-card-top-icon">
              <Briefcase size={20} color="#5c493a" strokeWidth={2} />
            </div>
          </div>

          <h2 className="auth-card-title">
            {register ? "Tạo tài khoản mới" : "Đăng nhập"}
          </h2>
          <p className="auth-card-subtitle">
            {register
              ? "Bắt đầu với thông tin cơ bản của bạn"
              : "Chào mừng bạn quay lại với TRUCHA"}
          </p>

          {error && (
            <div className="auth-error-banner" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={submit} noValidate>
            <fieldset disabled={busy} style={{ border: "none", padding: 0, margin: 0 }}>
              {register && (
                <>
                  <div className="auth-field-group">
                    <label className="auth-field-label" htmlFor={`${fieldId}-name`}>
                      Họ và tên <span className="auth-required">*</span>
                    </label>
                    <div className="auth-input-container">
                      <UserRound size={15} className="auth-input-icon" />
                      <input
                        id={`${fieldId}-name`}
                        required
                        autoComplete="name"
                        maxLength={legacy ? 90 : 120}
                        value={form.fullName}
                        onChange={(event) =>
                          setForm({ ...form, fullName: event.target.value })
                        }
                        placeholder="Nguyễn Văn An"
                        className="auth-input"
                      />
                    </div>
                  </div>

                  <div className="auth-field-group">
                    <label className="auth-field-label">
                      Bạn muốn sử dụng TRUCHA để <span className="auth-required">*</span>
                    </label>
                    <div className="auth-roles-grid">
                      <div
                        className={`auth-role-card ${form.role === "CANDIDATE" ? "active" : ""}`}
                        onClick={() => setForm({ ...form, role: "CANDIDATE" })}
                        role="button"
                        tabIndex={0}
                      >
                        <div className="auth-role-card-left">
                          <UserRound size={16} className="auth-role-icon" />
                          <div className="auth-role-texts">
                            <span className="auth-role-title">Ứng viên</span>
                            <span className="auth-role-desc">Tìm việc và quản lý hồ sơ</span>
                          </div>
                        </div>
                        <div className="auth-radio-circle">
                          {form.role === "CANDIDATE" && <span className="auth-radio-dot" />}
                        </div>
                      </div>

                      <div
                        className={`auth-role-card ${form.role === "EMPLOYER" ? "active" : ""}`}
                        onClick={() => setForm({ ...form, role: "EMPLOYER" })}
                        role="button"
                        tabIndex={0}
                      >
                        <div className="auth-role-card-left">
                          <Building2 size={16} className="auth-role-icon" />
                          <div className="auth-role-texts">
                            <span className="auth-role-title">Nhà tuyển dụng</span>
                            <span className="auth-role-desc">Đăng tin và quản lý ứng viên</span>
                          </div>
                        </div>
                        <div className="auth-radio-circle">
                          {form.role === "EMPLOYER" && <span className="auth-radio-dot" />}
                        </div>
                      </div>
                    </div>
                  </div>

                  {form.role === "EMPLOYER" && (
                    <div className="auth-field-group">
                      <label className="auth-field-label" htmlFor={`${fieldId}-company`}>
                        Tên công ty <span className="auth-required">*</span>
                      </label>
                      <div className="auth-input-container">
                        <Building2 size={15} className="auth-input-icon" />
                        <input
                          id={`${fieldId}-company`}
                          required
                          maxLength={legacy ? 140 : 160}
                          value={form.companyName}
                          onChange={(event) =>
                            setForm({ ...form, companyName: event.target.value })
                          }
                          placeholder="Công ty của bạn"
                          className="auth-input"
                        />
                      </div>
                    </div>
                  )}
                </>
              )}

              <div className="auth-field-group">
                <label className="auth-field-label" htmlFor={`${fieldId}-email`}>
                  Email <span className="auth-required">*</span>
                </label>
                <div className="auth-input-container">
                  <Mail size={15} className="auth-input-icon" />
                  <input
                    id={`${fieldId}-email`}
                    required
                    type="email"
                    maxLength={legacy ? 90 : 160}
                    autoComplete="email"
                    value={form.email}
                    onChange={(event) =>
                      setForm({ ...form, email: event.target.value })
                    }
                    placeholder="email@example.com"
                    className="auth-input"
                  />
                </div>
              </div>

              <div className="auth-field-group">
                <label className="auth-field-label" htmlFor={`${fieldId}-password`}>
                  Mật khẩu <span className="auth-required">*</span>
                </label>
                <div className="auth-input-container">
                  <LockKeyhole size={15} className="auth-input-icon" />
                  <input
                    id={`${fieldId}-password`}
                    required
                    type={showPassword ? "text" : "password"}
                    minLength={register ? 8 : undefined}
                    maxLength={72}
                    autoComplete={register ? "new-password" : "current-password"}
                    value={form.password}
                    onChange={(event) =>
                      setForm({ ...form, password: event.target.value })
                    }
                    placeholder={
                      register ? "Ít nhất 8 ký tự" : "Nhập mật khẩu"
                    }
                    className="auth-input"
                  />
                  <button
                    type="button"
                    className="auth-eye-btn"
                    aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              {register && (
                <div className="auth-field-group">
                  <label className="auth-field-label" htmlFor={`${fieldId}-confirm`}>
                    Xác nhận mật khẩu <span className="auth-required">*</span>
                  </label>
                  <div className="auth-input-container">
                    <LockKeyhole size={15} className="auth-input-icon" />
                    <input
                      id={`${fieldId}-confirm`}
                      required
                      type={showConfirmPassword ? "text" : "password"}
                      maxLength={72}
                      autoComplete="new-password"
                      value={form.confirm}
                      onChange={(event) =>
                        setForm({ ...form, confirm: event.target.value })
                      }
                      placeholder="Nhập lại mật khẩu"
                      className="auth-input"
                    />
                    <button
                      type="button"
                      className="auth-eye-btn"
                      aria-label={showConfirmPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    >
                      {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>
              )}

              {!register && (
                <div className="auth-remember-row">
                  <label className="auth-remember-label">
                    <input
                      type="checkbox"
                      className="auth-checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                    />
                    <span>Ghi nhớ đăng nhập</span>
                  </label>
                  <a
                    href="#forgot"
                    className="auth-forgot-link"
                    onClick={(e) => {
                      e.preventDefault();
                      setForgotOpen(true);
                    }}
                  >
                    Quên mật khẩu?
                  </a>
                </div>
              )}
            </fieldset>

            <button className="auth-submit-btn" disabled={busy}>
              {busy ? "Đang xử lý…" : register ? "Tạo tài khoản" : "Đăng nhập"}
            </button>
          </form>

          {!register && (
            <div className="auth-demo-box">
              <div className="auth-demo-title">Đăng nhập nhanh (Demo)</div>
              <div className="auth-demo-grid">
                {[
                  { label: "Ứng viên", email: "1250080251@sv.hcmunre.edu.vn", Icon: UserRound },
                  { label: "Nhà tuyển dụng", email: "nam@trucha.local", Icon: Building2 },
                  { label: "Quản trị viên", email: "admin@gmail.com", Icon: ShieldCheck },
                ].map(({ label, email, Icon }) => (
                  <button
                    key={email}
                    type="button"
                    className="auth-demo-btn"
                    disabled={busy}
                    onClick={() => {
                      setForm((curr) => ({ ...curr, email, password: "123456" }));
                      authenticate({ email, password: "123456" });
                    }}
                  >
                    <Icon size={15} />
                    <strong>{label}</strong>
                    <span>{email}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="auth-footer-switch">
            {register ? (
              <>
                Đã có tài khoản?{" "}
                <Link to="/login" state={authLocation.state} className="auth-switch-link">
                  Đăng nhập
                </Link>
              </>
            ) : (
              <>
                Chưa có tài khoản?{" "}
                <Link to="/register" state={authLocation.state} className="auth-switch-link">
                  Đăng ký ngay
                </Link>
              </>
            )}
          </div>
        </section>
      </div>
      {forgotOpen && (
        <ForgotPasswordModal
          initialEmail={form.email}
          onClose={() => setForgotOpen(false)}
        />
      )}
    </main>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [schema, setSchema] = useState({ legacy: false });
  const [toast, setToast] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);
  const logoutPending = useRef(false);
  useEffect(() => {
    Promise.all([
      api("/auth/me")
        .then(setUser)
        .catch(() => {}),
      api("/capabilities")
        .then((data) =>
          setSchema({ ...data, legacy: data.schema === "legacy13" }),
        )
        .catch(() => {}),
    ]).finally(() => setLoading(false));
  }, []);
  async function logout() {
    if (logoutPending.current) return;
    logoutPending.current = true;
    setLoggingOut(true);
    try {
      const result = await logoutSession();
      if (result.authenticated === false) setUser(null);
      else if (result.user) setUser(result.user);
      setToast(result.message);
    } catch {
      setToast("Chưa xác minh được trạng thái đăng xuất. Vui lòng thử lại.");
    } finally {
      logoutPending.current = false;
      setLoggingOut(false);
    }
  }
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(id);
  }, [toast]);
  if (loading)
    return (
      <div className="boot-screen">
        <span className="brand-icon">
          <BriefcaseBusiness />
        </span>{" "}
        Đang tải TRUCHA…
      </div>
    );
  return (
    <SchemaContext.Provider value={schema}>
      <JobPreviewProvider user={user} notify={setToast}>
      <>
        <Header user={user} logout={logout} loggingOut={loggingOut} />
        <Routes>
          <Route path="/" element={<Home user={user} notify={setToast} />} />
          <Route
            path="/jobs"
            element={<Jobs user={user} notify={setToast} />}
          />
          <Route
            path="/jobs/:id"
            element={<JobDetail user={user} notify={setToast} />}
          />
          <Route path="/companies/:id" element={<Company />} />
          <Route path="/companies" element={<CompanyDirectory />} />
          <Route
            path="/resumes/:id"
            element={
              user ? <CVPreview user={user} /> : <Navigate to="/login" />
            }
          />
          <Route
            path="/pricing"
            element={user && user.role !== "EMPLOYER" ? <Navigate to="/dashboard" replace /> : <Pricing user={user} />}
          />
          <Route
            path="/articles"
            element={<Articles />}
          />
          <Route
            path="/articles/:id"
            element={<ArticleDetail />}
          />
          <Route
            path="/login"
            element={
              user ? (
                <SignedInRedirect />
              ) : (
                <AuthPage mode="login" onAuth={setUser} />
              )
            }
          />
          <Route
            path="/register"
            element={
              user ? (
                <SignedInRedirect />
              ) : (
                <AuthPage mode="register" onAuth={setUser} />
              )
            }
          />
          <Route
            path="/dashboard"
            element={
              user ? (
                schema.legacy ? (
                  <Suspense
                    fallback={
                      <main className="container section" role="status">
                        Đang tải không gian làm việc…
                      </main>
                    }
                  >
                    <LegacyDashboard
                      user={user}
                      notify={setToast}
                      onUpdate={setUser}
                      logout={logout}
                    />
                  </Suspense>
                ) : (
                  <Dashboard
                    user={user}
                    notify={setToast}
                    onUpdate={setUser}
                    logout={logout}
                  />
                )
              ) : (
                <Navigate to="/login" />
              )
            }
          />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
        <Footer user={user} />
        {toast && (
          <div className="toast" role="status">
            {toast}
          </div>
        )}
      </>
      </JobPreviewProvider>
    </SchemaContext.Provider>
  );
}
