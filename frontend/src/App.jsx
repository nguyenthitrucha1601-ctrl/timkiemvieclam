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
  BriefcaseBusiness,
  ChevronDown,
  LogOut,
  Menu,
  X,
  Search,
  UserRound,
  Eye,
  EyeOff,
} from "lucide-react";
import { api } from "./api";
import { SchemaContext, useSchema } from "./SchemaContext";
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
  const [unread, setUnread] = useState(0);
  const headerAction = user?.role === "ADMIN"
    ? { to: "/dashboard", label: "Bảng quản trị" }
    : user?.role === "CANDIDATE"
      ? { to: "/jobs", label: "Khám phá việc làm" }
      : user?.role === "EMPLOYER"
        ? { to: "/dashboard?tab=jobs&create=1", label: "Đăng tin tuyển dụng" }
        : { to: "/login", label: "Đăng tin tuyển dụng" };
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
        <Link className="brand" to="/" aria-label="TRUCHA — Trang chủ">
          <span className="brand-icon">
            <BriefcaseBusiness size={22} strokeWidth={2.5} />
          </span>
          <span className="header-wordmark">
            <strong>TRUCHA</strong>
            <small>Tìm việc · Tuyển dụng</small>
          </span>
        </Link>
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
            <Link
              className="button button-primary header-post"
              to={headerAction.to}
            >
              {headerAction.label}
            </Link>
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
  const fieldId = useId();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showDemo, setShowDemo] = useState(false);
  const pending = useRef(false);
  const register = mode === "register";
  const demoEnabled =
    legacy &&
    (import.meta.env.DEV || import.meta.env.VITE_DEMO_LOGIN === "true");
  const demoAccounts = [
    { label: "Ứng viên", email: "an@gmail.com" },
    { label: "Nhà tuyển dụng", email: "nam@trucha.local" },
    { label: "Admin", email: "admin@gmail.com" },
  ];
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
    <main className="auth-shell">
      <div className="auth-aside">
        <span className="eyebrow light">KẾT NỐI CƠ HỘI</span>
        <h1>Một bước gần hơn đến hành trình sự nghiệp của bạn.</h1>
        <p>
          Khám phá việc làm phù hợp, lưu cơ hội quan tâm và theo dõi từng bước
          ứng tuyển.
        </p>
        <div className="auth-orbit">
          <BriefcaseBusiness size={76} />
        </div>
      </div>
      <div className="auth-panel">
        <Link className="back-link" to="/">
          ← Về trang chủ
        </Link>
        <span className="eyebrow">CHÀO MỪNG BẠN</span>
        <h2>{register ? "Tạo tài khoản mới" : "Đăng nhập"}</h2>
        <p className="muted">
          {register
            ? "Bắt đầu với thông tin cơ bản của bạn."
            : "Tiếp tục quản lý cơ hội và hồ sơ của bạn."}
        </p>
        <form onSubmit={submit} className="stack-form auth-form">
          <fieldset disabled={busy}>
            {register && (
              <>
                <div className="auth-field">
                  <label htmlFor={`${fieldId}-name`}>Họ và tên</label>
                  <input
                    id={`${fieldId}-name`}
                    required
                    autoComplete="name"
                    maxLength={legacy ? 90 : 120}
                    value={form.fullName}
                    onChange={(event) =>
                      setForm({ ...form, fullName: event.target.value })
                    }
                    placeholder="Nguyễn Văn A"
                  />
                </div>
                <fieldset className="auth-role-picker">
                  <legend>Bạn muốn sử dụng TRUCHA để</legend>
                  {[
                    ["CANDIDATE", "Ứng viên", "Tìm việc và quản lý hồ sơ"],
                    [
                      "EMPLOYER",
                      "Nhà tuyển dụng",
                      "Đăng tin và quản lý ứng viên",
                    ],
                  ].map(([value, label, description]) => (
                    <label
                      key={value}
                      className={form.role === value ? "is-selected" : ""}
                    >
                      <input
                        type="radio"
                        name="role"
                        aria-label={label}
                        value={value}
                        checked={form.role === value}
                        onChange={() => setForm({ ...form, role: value })}
                      />
                      <span>
                        <strong>{label}</strong>
                        <small>{description}</small>
                      </span>
                    </label>
                  ))}
                </fieldset>
                {form.role === "EMPLOYER" && (
                  <div className="auth-field">
                    <label htmlFor={`${fieldId}-company`}>Tên công ty</label>
                    <input
                      id={`${fieldId}-company`}
                      required
                      maxLength={legacy ? 140 : 160}
                      value={form.companyName}
                      onChange={(event) =>
                        setForm({ ...form, companyName: event.target.value })
                      }
                      placeholder="Công ty của bạn"
                    />
                  </div>
                )}
              </>
            )}
            <div className="auth-field">
              <label htmlFor={`${fieldId}-email`}>Email</label>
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
              />
            </div>
            <div className="auth-field">
              <label htmlFor={`${fieldId}-password`}>Mật khẩu</label>
              <div className="auth-password-control">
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
                    register ? "Ít nhất 8 ký tự" : "Mật khẩu của bạn"
                  }
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>
            {register && (
              <div className="auth-field">
                <label htmlFor={`${fieldId}-confirm`}>Xác nhận mật khẩu</label>
                <input
                  id={`${fieldId}-confirm`}
                  required
                  type={showPassword ? "text" : "password"}
                  maxLength={72}
                  autoComplete="new-password"
                  value={form.confirm}
                  onChange={(event) =>
                    setForm({ ...form, confirm: event.target.value })
                  }
                  placeholder="Nhập lại mật khẩu"
                />
              </div>
            )}
          </fieldset>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button className="button button-primary full" disabled={busy}>
            {busy ? "Đang xử lý…" : register ? "Tạo tài khoản" : "Đăng nhập"}
          </button>
        </form>
        {!register && demoEnabled && (
          <section className="demo-login">
            <button
              type="button"
              className="button button-outline full"
              aria-expanded={showDemo}
              aria-controls="demo-login-options"
              disabled={busy}
              onClick={() => setShowDemo(!showDemo)}
            >
              Đăng nhập nhanh demo
            </button>
            {showDemo && (
              <div id="demo-login-options" className="demo-login-options">
                <p className="muted">Chọn vai trò để vào bản demo.</p>
                <div className="demo-login-roles">
                  {demoAccounts.map((account) => (
                    <button
                      type="button"
                      key={account.email}
                      className="button button-outline"
                      disabled={busy}
                      onClick={() =>
                        authenticate({
                          email: account.email,
                          password: "123456",
                        })
                      }
                    >
                      {account.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}
        <p className="auth-switch">
          {register ? "Đã có tài khoản?" : "Chưa có tài khoản?"}{" "}
          <Link
            to={register ? "/login" : "/register"}
            state={authLocation.state}
          >
            {register ? "Đăng nhập" : "Đăng ký ngay"}
          </Link>
        </p>
        {!legacy && (
          <p className="auth-note">
            Đăng nhập bằng Google, Facebook và OTP sẽ khả dụng sau khi cấu hình
            nhà cung cấp xác thực.
          </p>
        )}
      </div>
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
                    />
                  </Suspense>
                ) : (
                  <Dashboard user={user} notify={setToast} onUpdate={setUser} />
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
    </SchemaContext.Provider>
  );
}
