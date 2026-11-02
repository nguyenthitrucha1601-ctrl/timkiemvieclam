import { useEffect, useId, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Bell,
  BriefcaseBusiness,
  Building2,
  FileText,
  LayoutDashboard,
  ListChecks,
  Menu,
  UserRound,
  Users,
  Bookmark,
  Tags,
  MapPin,
  X,
  ArrowRight,
  ChevronRight,
  Search,
  Check,
  Sparkles,
  Plus,
  ArrowUpRight,
  CreditCard,
} from "lucide-react";
import { api, money, statuses } from "./api";
import { legacyWorkTypes } from "./SchemaContext";
import { AccountPanel } from "./AccountPanel";
import { DashboardModal as Modal } from "./DashboardModal";
import { EmployerJobEditor } from "./EmployerJobEditor";
import { ResumeWorkspace } from "./ResumeWorkspace";
import { NotificationCenter } from "./NotificationCenter";
import { CandidateApplications, SavedJobs } from "./CandidatePages";
import { EmptyState, JobCard } from "./PublicPages";
import { CompanyLogo } from "./CompanyLogo";
import { companySources } from "./companySources";
import { AdminOverviewPanels } from "./AdminActivityChart";
import { EmployerSubscriptions, LegacyBillingAdmin } from "./ManagementPanels";
import "./admin-management.css";
import "./candidate-portal.css";
import "./employer-portal.css";

const menus = {
  CANDIDATE: [
    ["overview", "Tổng quan", LayoutDashboard],
    ["resumes", "Hồ sơ & CV", FileText],
    ["applications", "Đã ứng tuyển", ListChecks],
    ["saved", "Việc đã lưu", Bookmark],
  ],
  EMPLOYER: [
    ["overview", "Tổng quan", LayoutDashboard],
    ["company", "Doanh nghiệp", Building2],
    ["jobs", "Tin tuyển dụng", BriefcaseBusiness],
    ["applications", "Ứng viên", Users],
    ["subscriptions", "Gói dịch vụ", CreditCard],
  ],
  ADMIN: [
    ["overview", "Tổng quan", LayoutDashboard],
    ["users", "Người dùng", Users],
    ["jobs", "Tin tuyển dụng", BriefcaseBusiness],
    ["categories", "Ngành nghề", Tags],
    ["locations", "Địa điểm", MapPin],
    ["skills", "Kỹ năng", ListChecks],
    ["payments", "Thanh toán", CreditCard],
  ],
};
const sharedMenus = [
  ["notifications", "Thông báo", Bell],
  ["account", "Tài khoản", UserRound],
];
const date = (value) =>
  value ? new Date(value).toLocaleDateString("vi-VN") : "—";
const labels = {
  ...statuses,
  OPEN: "Đang tuyển",
  CLOSED: "Đã đóng",
  EXPIRED: "Hết hạn",
  ACTIVE: "Hoạt động",
  LOCKED: "Đã khóa",
};
function Badge({ value }) {
  return (
    <span className={`status-badge status-${String(value).toLowerCase()}`}>
      {labels[value] || value}
    </span>
  );
}
function useResource(path) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setError("");
    api(path, { signal: controller.signal })
      .then(setData)
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      });
    return () => controller.abort();
  }, [path, revision]);
  return { data, error, reload: () => setRevision((value) => value + 1) };
}
function ResourceState({ data, error, children }) {
  if (error)
    return (
      <p className="inline-error" role="alert">
        {error}
      </p>
    );
  if (data === null) return <p role="status">Đang tải dữ liệu…</p>;
  return children;
}
function Field({
  label,
  name,
  form,
  setForm,
  type = "text",
  options,
  required,
  maxLength,
  max,
  min,
  rows,
  placeholder,
}) {
  const id = useId();
  const props = {
    id,
    name,
    required,
    placeholder,
    value: form[name] ?? "",
    onChange: (e) => setForm({ ...form, [name]: e.target.value }),
  };
  return (
    <div className="legacy-field">
      <label htmlFor={id}>{label}</label>
      {options ? (
        <select {...props}>
          <option value="">Chọn {label.toLowerCase()}</option>
          {options.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      ) : rows ? (
        <textarea {...props} rows={rows} maxLength={maxLength} />
      ) : (
        <input
          {...props}
          type={type}
          maxLength={maxLength}
          max={max}
          min={min}
        />
      )}
    </div>
  );
}
async function downloadCV(id, notify) {
  try {
    const response = await fetch(`/api/files/resumes/${id}`, {
      credentials: "same-origin",
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || "Không tải được file CV.");
    }
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download =
      response.headers
        .get("Content-Disposition")
        ?.match(/filename="([^"]+)"/)?.[1] || "CV";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (err) {
    notify(err.message);
  }
}

export function LegacyDashboard({ user, notify, onUpdate }) {
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState(false);
  const allowed = [...(menus[user.role] || []), ...sharedMenus];
  const requested = params.get("tab") || "overview";
  const active = allowed.some(([key]) => key === requested)
    ? requested
    : "overview";
  const label = allowed.find(([key]) => key === active)?.[1];
  let content;
  if (active === "account")
    content = <AccountPanel user={user} notify={notify} onUpdate={onUpdate} />;
  else if (active === "notifications")
    content = <NotificationCenter user={user} notify={notify} />;
  else if (active === "overview") content = <Overview user={user} />;
  else if (user.role === "CANDIDATE")
    content =
      active === "resumes" ? (
        <Resumes notify={notify} />
      ) : active === "saved" ? (
        <SavedJobs notify={notify} />
      ) : (
        <CandidateApplications />
      );
  else if (user.role === "EMPLOYER")
    content =
      active === "company" ? (
        <CompanyPanel notify={notify} />
      ) : active === "jobs" ? (
        <EmployerJobs notify={notify} />
      ) : active === "subscriptions" ? (
        <EmployerSubscriptions notify={notify} />
      ) : (
        <Applications role={user.role} notify={notify} />
      );
  else
    content =
      active === "users" ? (
        <UsersPanel notify={notify} />
      ) : active === "jobs" ? (
        <AdminJobs notify={notify} />
      ) : active === "categories" ? (
        <CategoriesCatalog notify={notify} />
      ) : active === "skills" ? (
        <SkillsCatalog notify={notify} />
      ) : active === "payments" ? (
        <LegacyBillingAdmin notify={notify} />
      ) : (
        <Catalog key={active} type={active} notify={notify} />
      );
  return (
    <main className={`dashboard-shell${user.role === "CANDIDATE" ? " candidate-dashboard-shell" : ""}${user.role === "EMPLOYER" ? " employer-dashboard-shell" : ""}${user.role === "ADMIN" ? " admin-dashboard-shell" : ""}${user.role === "ADMIN" && active === "overview" ? " admin-overview-shell" : ""}${user.role === "ADMIN" && active === "skills" ? " admin-skills-shell" : ""}${user.role === "ADMIN" && active === "categories" ? " admin-categories-shell" : ""}`}>
      <aside className={`dashboard-sidebar${open ? " open" : ""}`}>
        {user.role === "ADMIN" && <Link className="admin-sidebar-brand" to="/"><BriefcaseBusiness size={19} /> TRUCHA</Link>}
        <div className="sidebar-caption">KHÔNG GIAN LÀM VIỆC</div>
        <div className="sidebar-user">
          <span>{user.fullName?.charAt(0)}</span>
          <div>
            <strong>{user.fullName}</strong>
            <small>
              {user.role === "CANDIDATE"
                ? "Ứng viên"
                : user.role === "EMPLOYER"
                  ? "Nhà tuyển dụng"
                  : "Quản trị viên"}
            </small>
          </div>
        </div>
        <nav aria-label="Điều hướng bảng điều khiển">
          {allowed.map(([key, text, Icon]) => (
            <button
              key={key}
              className={`sidebar-link${active === key ? " active" : ""}`}
              onClick={() => {
                setParams(key === "overview" ? {} : { tab: key });
                setOpen(false);
              }}
            >
              <Icon size={19} />
              {text}
            </button>
          ))}
        </nav>
        {user.role === "CANDIDATE" && (
          <div className="candidate-sidebar-guide">
            <Sparkles size={20} />
            <strong>Cơ hội tiếp theo</strong>
            <p>Khám phá vị trí phù hợp và chuẩn bị hồ sơ tốt nhất của bạn.</p>
            <Link to="/jobs">Xem việc làm <ArrowRight size={14} /></Link>
          </div>
        )}
        {user.role === "EMPLOYER" && (
          <div className="employer-sidebar-guide">
            <BriefcaseBusiness size={19} />
            <strong>Không gian tuyển dụng</strong>
            <p>Quản lý tin và theo dõi ứng viên từ một nơi.</p>
            <button type="button" onClick={() => { setParams({ tab: "jobs" }); setOpen(false); }}>Quản lý tin <ArrowRight size={14} /></button>
          </div>
        )}
      </aside>
      <section className="dashboard-main">
        <div className="dashboard-top">
          <button
            className="icon-button mobile-dash-menu"
            aria-label="Mở danh mục"
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
          <div>
            <span className="eyebrow">TRUCHA</span>
            <h1>{label}</h1>
          </div>
          {user.role === "ADMIN" && <Link className="admin-back-link" to="/">Xem website <ArrowRight size={15} /></Link>}
        </div>
        <div className="dashboard-content" key={`${user.id}-${active}`}>
          {content}
        </div>
      </section>
    </main>
  );
}
function Overview({ user }) {
  const candidate = user.role === "CANDIDATE";
  const employer = user.role === "EMPLOYER";
  const path =
    user.role === "ADMIN"
      ? "/admin/overview"
      : employer
        ? "/employer/jobs"
        : "/candidate/applications";
  const { data, error } = useResource(path);
  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
  });
  const activeJob = (job) =>
    job.status === "OPEN" && String(job.expires_at).slice(0, 10) >= today;
  const entries = !data
    ? []
    : candidate
      ? [
          ["ĐÃ ỨNG TUYỂN", data.length, FileText],
          [
            "CHỜ XỬ LÝ",
            data.filter((a) => a.status === "NEW" || a.status === "VIEWED")
              .length,
            ListChecks,
          ],
          [
            "HẸN PHỎNG VẤN",
            data.filter((a) => a.status === "INTERVIEW").length,
            Users,
          ],
          [
            "TRÚNG TUYỂN",
            data.filter((a) => a.status === "HIRED").length,
            Check,
          ],
        ]
      : employer
        ? [
            ["TIN ĐÃ ĐĂNG", data.length, BriefcaseBusiness],
            ["ĐANG TUYỂN", data.filter(activeJob).length, Building2],
            [
              "HỒ SƠ NHẬN ĐƯỢC",
              data.reduce((sum, job) => sum + Number(job.application_count), 0),
              Users,
            ],
            [
              "TIN HẾT HẠN",
              data.filter((job) => String(job.expires_at).slice(0, 10) < today)
                .length,
              ListChecks,
            ],
          ]
        : [
            ["NGƯỜI DÙNG", data.users, Users],
            ["DOANH NGHIỆP", data.companies, Building2],
            ["TIN TUYỂN DỤNG", data.jobs, BriefcaseBusiness],
            ["HỒ SƠ ỨNG TUYỂN", data.applications, FileText],
          ];
  const actions = candidate
    ? [
        ["Hồ sơ & CV của bạn", "resumes", FileText],
        ["Việc làm đã lưu", "saved", Bookmark],
        ["Theo dõi đơn ứng tuyển", "applications", ListChecks],
      ]
    : employer
      ? [
          ["Hồ sơ doanh nghiệp", "company", Building2],
          ["Quản lý tin tuyển dụng", "jobs", BriefcaseBusiness],
          ["Quản lý ứng viên", "applications", Users],
        ]
      : [
          ["Quản lý người dùng", "users", Users],
          ["Quản lý tin tuyển dụng", "jobs", BriefcaseBusiness],
          ["Danh mục ngành nghề", "categories", Tags],
        ];
  const target = candidate ? "resumes" : employer ? "jobs" : "users";
  if (user.role === "ADMIN") {
    return (
      <ResourceState data={data} error={error}>
        <div className="stats-grid admin-summary-grid">
          {entries.map(([label, value, Icon]) => (
            <div className="stat-card" key={label}>
              <small>{label}</small>
              <Icon size={22} />
              <strong>{value}</strong>
            </div>
          ))}
        </div>
        <AdminOverviewPanels />
      </ResourceState>
    );
  }
  return (
    <>
      <section className="forest-dashboard-banner">
        <div className="forest-dashboard-person">
          <span className="forest-dashboard-avatar">
            {user.fullName
              ?.split(" ")
              .filter(Boolean)
              .slice(-2)
              .map((word) => word[0])
              .join("")}
          </span>
          <div>
            <span className="eyebrow">
              {candidate
                ? "HÀNH TRÌNH SỰ NGHIỆP"
                : employer
                  ? "KHÔNG GIAN TUYỂN DỤNG"
                  : "QUẢN TRỊ HỆ THỐNG"}
            </span>
            <h2>Xin chào, {user.fullName?.split(" ").at(-1)}!</h2>
            <p>
              {user.email} ·{" "}
              {candidate
                ? "Sẵn sàng cho những cơ hội mới"
                : employer
                  ? "Kết nối với những ứng viên phù hợp"
                  : "Theo dõi hoạt động của nền tảng"}
            </p>
          </div>
        </div>
        <Link className="button button-white" to={`/dashboard?tab=${target}`}>
          {candidate
            ? "Quản lý hồ sơ"
            : employer
              ? "Quản lý tin"
              : "Quản lý tài khoản"}
          <ArrowRight size={16} />
        </Link>
      </section>
      <ResourceState data={data} error={error}>
        <div className="stats-grid">
          {entries.map(([label, value, Icon]) => (
            <div className="stat-card" key={label}>
              <small>{label}</small>
              <Icon size={22} />
              <strong>{value}</strong>
            </div>
          ))}
        </div>
        <div className="forest-dashboard-grid">
          <section className="forest-panel">
            <div className="forest-panel-heading">
              <h2>
                {candidate
                  ? "Theo dõi đơn ứng tuyển"
                  : employer
                    ? "Tin tuyển dụng gần đây"
                    : "Quản lý nền tảng"}
              </h2>
              <Link
                to={`/dashboard?tab=${candidate ? "applications" : employer ? "jobs" : "users"}`}
              >
                Xem tất cả <ChevronRight size={14} />
              </Link>
            </div>
            {user.role === "ADMIN" ? (
              <div className="forest-action-list">
                {[
                  ["Người dùng", "users", Users],
                  ["Tin tuyển dụng", "jobs", BriefcaseBusiness],
                  ["Ngành nghề", "categories", Tags],
                  ["Địa điểm", "locations", MapPin],
                  ["Kỹ năng", "skills", ListChecks],
                ].map(([label, tab, Icon]) => (
                  <Link key={tab} to={`/dashboard?tab=${tab}`}>
                    <Icon size={18} />
                    {label}
                    <ChevronRight size={15} />
                  </Link>
                ))}
              </div>
            ) : data?.length ? (
              data.slice(0, 5).map((row) => (
                <div className="forest-recent-row" key={row.id}>
                  {candidate ? (
                    <CompanyLogo companyName={row.company_name} logo={row.company_logo} size={36} className="candidate-recent-logo" />
                  ) : (
                    <span><BriefcaseBusiness size={18} /></span>
                  )}
                  <div>
                    <strong>{candidate ? row.job_title : row.title}</strong>
                    <small>
                      {candidate
                        ? `${row.company_name} · ${date(row.created_at)}`
                        : `${row.application_count} hồ sơ · Hạn ${date(row.expires_at)}`}
                    </small>
                  </div>
                  <Badge
                    value={
                      candidate
                        ? row.status
                        : activeJob(row)
                          ? "OPEN"
                          : row.status === "OPEN"
                            ? "EXPIRED"
                            : row.status
                    }
                  />
                </div>
              ))
            ) : (
              <EmptyState
                title={
                  candidate ? "Chưa có đơn ứng tuyển" : "Chưa có tin tuyển dụng"
                }
                text="Các hoạt động mới sẽ xuất hiện tại đây."
              />
            )}
          </section>
          <aside>
            <section className="forest-panel">
              <div className="forest-panel-heading">
                <h2>{candidate ? "Hồ sơ & cơ hội" : "Thao tác nhanh"}</h2>
                <FileText size={17} />
              </div>
              <div className="forest-action-list">
                {actions.map(([label, tab, Icon]) => (
                  <Link key={tab} to={`/dashboard?tab=${tab}`}>
                    <Icon size={18} />
                    {label}
                    <ChevronRight size={14} />
                  </Link>
                ))}
              </div>
            </section>
            <section className="forest-mini-banner">
              <span className="eyebrow light">BƯỚC TIẾN TIẾP THEO</span>
              <h3>
                {candidate
                  ? "Mở ra cơ hội mới cho sự nghiệp của bạn."
                  : "Cùng xây dựng đội ngũ tương lai."}
              </h3>
              <p>
                {candidate
                  ? "Khám phá các vị trí đang tuyển và chuẩn bị hồ sơ để kết nối với doanh nghiệp."
                  : "Cập nhật thông tin và theo dõi hành trình tuyển dụng tại một nơi."}
              </p>
              <Link
                className="button button-white"
                to={candidate ? "/jobs" : `/dashboard?tab=${target}`}
              >
                {candidate ? "Khám phá việc làm" : "Vào không gian quản lý"}
                <ArrowRight size={15} />
              </Link>
            </section>
          </aside>
        </div>
      </ResourceState>
    </>
  );
}
function Resumes({ notify }) {
  return <ResumeWorkspace notify={notify} />;
}
function Applications({ role, notify }) {
  const employer = role === "EMPLOYER";
  const { data, error, reload } = useResource(
    employer ? "/employer/applications" : "/candidate/applications",
  );
  const [filter, setFilter] = useState("");
  const [keyword, setKeyword] = useState("");
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [formError, setFormError] = useState("");
  const next = {
    NEW: ["VIEWED"],
    VIEWED: ["INTERVIEW", "REJECTED"],
    INTERVIEW: ["HIRED", "REJECTED"],
  };
  async function save(e) {
    e.preventDefault();
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setFormError("");
    try {
      await api(`/employer/applications/${form.id}`, {
        method: "PATCH",
        body: { status: form.status, note: form.note },
      });
      setForm(null);
      reload();
      notify("Đã cập nhật đơn ứng tuyển.");
    } catch (err) {
      setFormError(err.message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  const visible = (data || []).filter(
    (a) =>
      (!filter || a.status === filter) &&
      `${a.full_name} ${a.email} ${a.job_title} ${a.company_name}`
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/gi, "d")
        .toLowerCase()
        .includes(fold(keyword)),
  );
  function card(a) {
    return (
      <article className="forest-application-card" key={a.id}>
        {employer ? (
          <div className="forest-app-person">
            <span>
              {a.full_name
                ?.split(" ")
                .filter(Boolean)
                .slice(-2)
                .map((word) => word[0])
                .join("")}
            </span>
            <div>
              <h3>{a.full_name}</h3>
              <small>Ứng viên · #{a.id}</small>
            </div>
          </div>
        ) : (
          <>
            <h3>{a.job_title}</h3>
            <p>{a.company_name}</p>
            <Badge value={a.status} />
          </>
        )}
        {employer && (
          <p>
            <strong>{a.job_title}</strong>
            <br />
            {a.email}
          </p>
        )}
        <p>{a.resume_title}</p>
        <small>Ngày nộp: {date(a.created_at)}</small>
        {a.note && <p className="prose">{a.note}</p>}
        <div className="detail-actions">
          <Link
            className="button button-outline"
            to={`/resumes/${a.resume_id}`}
          >
            Xem hồ sơ
          </Link>
          {a.file_path && (
            <button
              className="text-button"
              onClick={() => downloadCV(a.resume_id, notify)}
            >
              Tải CV đính kèm
            </button>
          )}
          {employer && (
            <button
              className="button button-primary"
              disabled={busy}
              onClick={() => {
                setFormError("");
                setForm({
                  ...a,
                  status: a.status === "NEW" ? "VIEWED" : a.status,
                  originalStatus: a.status,
                  note: a.note || "",
                });
              }}
            >
              Cập nhật hồ sơ
            </button>
          )}
        </div>
      </article>
    );
  }
  return (
    <ManagementFrame
      title="Theo dõi hồ sơ, từng bước tuyển dụng"
      text="Xem CV và ghi chú, rồi cập nhật đúng bước xử lý của từng đơn."
      stats={[
        ["Hồ sơ nhận được", data?.length],
        [
          "Chờ xử lý",
          data?.filter((row) => ["NEW", "VIEWED"].includes(row.status)).length,
        ],
        ["Phỏng vấn", data?.filter((row) => row.status === "INTERVIEW").length],
        ["Trúng tuyển", data?.filter((row) => row.status === "HIRED").length],
      ]}
    >
      <div className="forest-board-toolbar">
        <label htmlFor="application-status-filter">
          Trạng thái ứng tuyển
          <select
            id="application-status-filter"
            aria-label="Trạng thái ứng tuyển"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">Tất cả trạng thái</option>
            {Object.entries(statuses).map(([key, label]) => (
              <option value={key} key={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <div className="forest-board-search">
          <Search size={17} />
          <input
            aria-label={employer ? "Tìm ứng viên" : "Tìm đơn ứng tuyển"}
            placeholder={
              employer ? "Tìm tên, email, vị trí..." : "Tìm công ty, vị trí..."
            }
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
        </div>
      </div>
      <ResourceState data={data} error={error}>
        {employer ? (
          <div className="forest-board-scroll">
            <div className={`forest-board${filter ? " filtered" : ""}`}>
              {(filter
                ? [filter]
                : ["NEW", "VIEWED", "INTERVIEW", "HIRED", "REJECTED"]
              ).map((status) => (
                <section className="forest-board-column" key={status}>
                  <h2>
                    {statuses[status]}
                    <span>
                      {visible.filter((a) => a.status === status).length}
                    </span>
                  </h2>
                  {visible.filter((a) => a.status === status).map(card)}
                  {!visible.some((a) => a.status === status) && (
                    <div className="forest-board-empty">Chưa có hồ sơ</div>
                  )}
                </section>
              ))}
            </div>
          </div>
        ) : (
          <div className="forest-app-list">
            {visible.map(card)}
            {data && !visible.length && (
              <EmptyState
                title="Chưa có đơn ứng tuyển"
                text="Các hồ sơ phù hợp bộ lọc sẽ hiển thị tại đây."
              />
            )}
          </div>
        )}
      </ResourceState>
      {form && (
        <Modal
          title="Cập nhật hồ sơ ứng tuyển"
          busy={busy}
          close={() => !busy && setForm(null)}
        >
          <form className="stack-form" onSubmit={save}>
            <Field
              label="Trạng thái"
              name="status"
              form={form}
              setForm={setForm}
              required
              options={[
                ...(form.originalStatus === "NEW" ? [] : [form.originalStatus]),
                ...(next[form.originalStatus] || []),
              ].map((id) => ({ id, name: statuses[id] }))}
            />
            <Field
              label="Ghi chú"
              name="note"
              form={form}
              setForm={setForm}
              rows={4}
              maxLength={450}
            />
            {formError && (
              <p className="form-error" role="alert">
                {formError}
              </p>
            )}
            <button disabled={busy} className="button button-primary">
              Lưu cập nhật
            </button>
          </form>
        </Modal>
      )}
    </ManagementFrame>
  );
}
function CompanyPanel({ notify }) {
  const { data, error, reload } = useResource("/employer/company");
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [formError, setFormError] = useState("");
  useEffect(() => {
    if (data) setForm(data);
  }, [data]);
  async function save(e) {
    e.preventDefault();
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setFormError("");
    try {
      await api("/employer/company", { method: "PUT", body: form });
      reload();
      notify("Đã cập nhật công ty.");
    } catch (err) {
      setFormError(err.message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <ResourceState data={data} error={error}>
      <section className="employer-company-page">
        <div className="employer-page-hero employer-company-hero">
          <div>
            <span className="eyebrow">HỒ SƠ DOANH NGHIỆP</span>
            <h2>Giới thiệu nơi làm việc của bạn</h2>
            <p>Thông tin rõ ràng giúp ứng viên hiểu doanh nghiệp trước khi ứng tuyển.</p>
          </div>
          <CompanyLogo companyName={form.name || data?.name} logo={data?.logo} size={64} className="employer-hero-logo" />
        </div>
        <div className="employer-company-grid">
      <section className="card form-card employer-company-form">
        <div className="employer-section-heading">
          <span className="employer-section-icon"><Building2 size={19} /></span>
          <div><span className="eyebrow">CHỈNH SỬA</span><h3>Thông tin doanh nghiệp</h3></div>
        </div>
        <form className="stack-form" onSubmit={save}>
          <Field
            label="Tên công ty"
            name="name"
            form={form}
            setForm={setForm}
            required
            maxLength={140}
          />
          <Field
            label="Giới thiệu"
            name="description"
            form={form}
            setForm={setForm}
            rows={5}
            maxLength={3000}
          />
          <Field
            label="Địa chỉ"
            name="location"
            form={form}
            setForm={setForm}
            maxLength={190}
          />
          <Field
            label="Website"
            name="website"
            form={form}
            setForm={setForm}
            type="url"
            maxLength={190}
          />
          <Field
            label="Quy mô"
            name="size"
            form={form}
            setForm={setForm}
            maxLength={45}
          />
          <Field
            label="Ngành nghề"
            name="industry"
            form={form}
            setForm={setForm}
            maxLength={90}
          />
          {formError && <p className="form-error">{formError}</p>}
          <button className="button button-primary" disabled={busy}>
            Lưu thông tin
          </button>
        </form>
      </section>
      <aside className="employer-company-preview">
        <span className="eyebrow">XEM TRƯỚC HỒ SƠ</span>
        <div className="employer-company-preview-head">
          <CompanyLogo companyName={form.name || data?.name} logo={data?.logo} size={62} />
          <div>
            <h3>{form.name || "Tên công ty"}</h3>
            <p>{form.industry || "Chưa cập nhật ngành nghề"}</p>
          </div>
        </div>
        <div className="employer-company-preview-tags">
          {form.size && <span><Users size={14} />{form.size}</span>}
          {form.location && <span><MapPin size={14} />{form.location}</span>}
        </div>
        <div className="employer-company-preview-about">
          <strong>Giới thiệu</strong>
          <p>{form.description || "Thêm phần giới thiệu để ứng viên hiểu rõ hơn về doanh nghiệp."}</p>
        </div>
        {/^https?:\/\//i.test(form.website || "") && <a href={form.website} target="_blank" rel="noreferrer">Truy cập website <ArrowUpRight size={15} /></a>}
        <small>Bản xem trước cập nhật khi bạn nhập thông tin. Nhấn “Lưu thông tin” để công bố thay đổi.</small>
      </aside>
        </div>
      </section>
    </ResourceState>
  );
}
function EmployerJobs({ notify }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const createRequested = searchParams.get("create") === "1";
  const { data, error, reload } = useResource("/employer/jobs");
  const catalogs = useResource("/employer/catalogs");
  const company = useResource("/employer/company");
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [formError, setFormError] = useState("");
  const [jobFilter, setJobFilter] = useState("ALL");
  const [jobKeyword, setJobKeyword] = useState("");
  const blank = {
    title: "",
    description: "",
    requirements: "",
    benefits: "",
    categoryId: "",
    locationId: "",
    address: "",
    workType: "Toan thoi gian",
    level: "",
    headcount: 1,
    salaryMin: "",
    salaryMax: "",
    expiresAt: "",
    skillIds: [],
  };
  useEffect(() => {
    if (!createRequested) return;
    setForm({ ...blank, skillIds: [] });
    setFormError("");
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.delete("create");
      return next;
    }, { replace: true });
  }, [createRequested, setSearchParams]);
  function edit(job) {
    setFormError("");
    setForm({
      ...blank,
      id: job.id,
      title: job.title,
      description: job.description || "",
      requirements: job.requirements || "",
      benefits: job.benefits || "",
      categoryId: job.category_id,
      locationId: job.location_id,
      address: job.address || "",
      workType: job.work_type,
      level: job.level || "",
      headcount: job.headcount || 1,
      salaryMin: job.salary_min ?? "",
      salaryMax: job.salary_max ?? "",
      expiresAt: String(job.expires_at).slice(0, 10),
      skillIds: job.skill_ids || [],
    });
  }
  async function save(e) {
    e.preventDefault();
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setFormError("");
    try {
      const body = {
        ...form,
        categoryId: Number(form.categoryId),
        locationId: Number(form.locationId),
        address: form.address?.trim() || null,
        headcount: Number(form.headcount),
        salaryMin: form.salaryMin === "" ? null : Number(form.salaryMin),
        salaryMax: form.salaryMax === "" ? null : Number(form.salaryMax),
      };
      await api(`/employer/jobs${form.id ? `/${form.id}` : ""}`, {
        method: form.id ? "PUT" : "POST",
        body,
      });
      setForm(null);
      reload();
      notify("Đã lưu tin tuyển dụng.");
    } catch (err) {
      setFormError(err.message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  async function change(job) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      await api(`/employer/jobs/${job.id}/status`, {
        method: "PATCH",
        body: { status: job.status === "OPEN" ? "CLOSED" : "OPEN" },
      });
      reload();
    } catch (err) {
      notify(err.message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  const visibleJobs = (data || []).filter((job) =>
    (jobFilter === "ALL" || jobState(job) === jobFilter) &&
    fold(`${job.title} ${job.location} ${job.address} ${job.category}`).includes(fold(jobKeyword)),
  );
  const openJobs = (data || []).filter((job) => jobState(job) === "OPEN").length;
  const expiredJobs = (data || []).filter((job) => jobState(job) === "EXPIRED").length;
  const receivedApplications = (data || []).reduce((sum, job) => sum + Number(job.application_count || 0), 0);
  return (
    <>
      <section className="employer-jobs-page">
      <div className="employer-page-hero employer-jobs-hero">
        <div>
          <span className="eyebrow">QUẢN LÝ TUYỂN DỤNG</span>
          <h2>Mỗi tin đăng, một cơ hội kết nối</h2>
          <p>Theo dõi hiệu quả tuyển dụng và cập nhật vị trí đang mở.</p>
        </div>
      <button
        className="button button-primary employer-hero-action"
        disabled={busy}
        onClick={() => {
          setFormError("");
          setForm(blank);
        }}
      ><Plus size={16} /> Đăng tin tuyển dụng</button>
      </div>
      <ResourceState data={data} error={error}>
        <>
        <div className="employer-job-stats">
          <div><span><BriefcaseBusiness size={19} /></span><small>Tổng số tin</small><strong>{data?.length || 0}</strong></div>
          <div><span><Check size={19} /></span><small>Đang tuyển</small><strong>{openJobs}</strong></div>
          <div><span><Users size={19} /></span><small>Hồ sơ nhận được</small><strong>{receivedApplications}</strong></div>
          <div><span><ListChecks size={19} /></span><small>Đã hết hạn</small><strong>{expiredJobs}</strong></div>
        </div>
        <div className="employer-jobs-toolbar">
          <div className="employer-jobs-filters" aria-label="Lọc tin tuyển dụng">
            {[["ALL", "Tất cả", data?.length || 0], ["OPEN", "Đang tuyển", openJobs], ["EXPIRED", "Hết hạn", expiredJobs], ["CLOSED", "Đã đóng", (data?.length || 0) - openJobs - expiredJobs]].map(([key, label, count]) => (
              <button key={key} type="button" className={jobFilter === key ? "active" : ""} aria-pressed={jobFilter === key} onClick={() => setJobFilter(key)}>{label} <span>{count}</span></button>
            ))}
          </div>
          <label className="employer-jobs-search"><Search size={17} /><input aria-label="Tìm tin tuyển dụng" placeholder="Tìm vị trí, ngành nghề..." value={jobKeyword} onChange={(event) => setJobKeyword(event.target.value)} /></label>
        </div>
        <div className="employer-jobs-list">
        {visibleJobs.map((job) => (
          <article className="card content-card employer-job-card" key={job.id}>
            <span className="employer-job-card-icon"><BriefcaseBusiness size={22} /></span>
            <div className="employer-job-card-main">
            <div className="employer-job-card-head">
            <h3>{job.title}</h3>
            <Badge value={jobState(job)} />
            </div>
            <p>
              {job.address || job.location} · {money(job.salary_min, job.salary_max)} ·{" "}
              {job.application_count} hồ sơ
            </p>
            <p>Hạn tuyển dụng: {date(job.expires_at)}</p>
            <div className="employer-job-tags">
              {job.category && <span>{job.category}</span>}
              {job.work_type && <span>{job.work_type}</span>}
              {job.headcount > 0 && <span>{job.headcount} vị trí</span>}
            </div>
            <div className="detail-actions">
              <button
                className="button button-outline"
                disabled={busy}
                onClick={() => edit(job)}
              >
                Sửa tin
              </button>
              <button
                className="button button-outline"
                disabled={busy}
                onClick={() => jobState(job) === "EXPIRED" ? edit(job) : change(job)}
              >
                {jobState(job) === "EXPIRED" ? "Gia hạn tin" : job.status === "OPEN" ? "Đóng tin" : "Mở tin"}
              </button>
            </div>
            </div>
          </article>
        ))}
        {!visibleJobs.length && (
          <EmptyState
            title={data?.length ? "Không tìm thấy tin phù hợp" : "Chưa có tin tuyển dụng"}
            text={data?.length ? "Thử thay đổi bộ lọc hoặc từ khóa tìm kiếm." : "Đăng tin để tiếp nhận ứng viên."}
          />
        )}
        </div>
        </>
      </ResourceState>
      </section>
      {form && (
        <Modal
          title={form.id ? "Sửa tin tuyển dụng" : "Đăng tin tuyển dụng"}
          className="job-editor-modal"
          busy={busy}
          close={() => !busy && setForm(null)}
        >
          <ResourceState data={catalogs.data} error={catalogs.error}>
            <EmployerJobEditor
              form={form}
              setForm={setForm}
              catalogs={catalogs.data}
              company={company.data}
              busy={busy}
              error={formError}
              save={save}
            />
          </ResourceState>
        </Modal>
      )}
    </>
  );
}
function ManagementFrame({ title, text, stats = [], actions, children }) {
  return (
    <section className="management-page">
      <div className="management-heading">
        <div>
          <span className="eyebrow">KHÔNG GIAN QUẢN LÝ</span>
          <h2>{title}</h2>
          <p>{text}</p>
        </div>
        {actions}
      </div>
      {stats.length > 0 && (
        <div className="management-stats">
          {stats.map(([label, value]) => (
            <div key={label}>
              <small>{label}</small>
              <strong>{value ?? "—"}</strong>
            </div>
          ))}
        </div>
      )}
      {children}
    </section>
  );
}
function AdminDetailFacts({ items }) {
  return (
    <dl className="admin-detail-facts">
      {items.filter(([, value]) => value !== undefined && value !== null && value !== "").map(([label, value]) => (
        <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
      ))}
    </dl>
  );
}
function AdminDetailSection({ title, value }) {
  if (!value) return null;
  return <section className="admin-detail-section"><h3>{title}</h3><p>{value}</p></section>;
}
const fold = (value) =>
  String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .trim();
function ManagementSearch({ label, value, change, children }) {
  return (
    <div className="management-toolbar">
      <div>
        <Search size={16} />
        <input
          aria-label={label}
          placeholder={label + "…"}
          value={value}
          onChange={(event) => change(event.target.value)}
        />
      </div>
      {children}
    </div>
  );
}
function jobState(job) {
  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
  });
  return job.status === "CLOSED"
    ? "CLOSED"
    : job.status === "EXPIRED" || String(job.expires_at).slice(0, 10) < today
      ? "EXPIRED"
      : "OPEN";
}
function UsersPanel({ notify }) {
  const { data, error, reload } = useResource("/admin/users");
  const { data: jobs } = useResource("/admin/jobs");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [keyword, setKeyword] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const roleNames = {
    CANDIDATE: "Ứng viên",
    EMPLOYER: "Nhà tuyển dụng",
    ADMIN: "Quản trị viên",
  };
  const visible = (data || []).filter(
    (user) =>
      (!roleFilter || user.role === roleFilter) &&
      (!statusFilter || user.status === statusFilter) &&
      fold(`${user.full_name} ${user.email}`).includes(fold(keyword)),
  );
  const selected = (data || []).find((user) => user.id === selectedId);
  const selectedJobs = (jobs || []).filter((job) => job.employer_id === selectedId);
  async function change(user) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      await api(`/admin/users/${user.id}/status`, {
        method: "PATCH",
        body: { value: user.status === "ACTIVE" ? "LOCKED" : "ACTIVE" },
      });
      reload();
      notify("Đã cập nhật tài khoản.");
    } catch (err) {
      notify(err.message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <ManagementFrame
      title="Quản lý tài khoản người dùng"
      text="Tìm đúng tài khoản, kiểm tra vai trò và trạng thái hoạt động."
      stats={[
        ["Tài khoản", data?.length],
        ["Hoạt động", data?.filter((user) => user.status === "ACTIVE").length],
        ["Đã khóa", data?.filter((user) => user.status === "LOCKED").length],
      ]}
    >
      <ManagementSearch
        label="Tìm người dùng"
        value={keyword}
        change={setKeyword}
      >
        <select
          aria-label="Lọc vai trò người dùng"
          value={roleFilter}
          onChange={(event) => setRoleFilter(event.target.value)}
        >
          <option value="">Tất cả vai trò</option>
          {Object.entries(roleNames).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select
          aria-label="Lọc trạng thái người dùng"
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
        >
          <option value="">Tất cả trạng thái</option>
          <option value="ACTIVE">Hoạt động</option>
          <option value="LOCKED">Đã khóa</option>
        </select>
      </ManagementSearch>
      <ResourceState data={data} error={error}>
        <div className="management-results">
          {visible.length} tài khoản phù hợp
        </div>
        <div className="management-list">
          {visible.map((user) => (
            <article className="management-row" key={user.id}>
              <span className="management-avatar">
                {user.full_name?.charAt(0)}
              </span>
              <div className="management-row-main">
                <h3>{user.full_name}</h3>
                <p>{user.email} · Tham gia {date(user.created_at)}</p>
              </div>
              <span className="management-role">{roleNames[user.role]}</span>
              <Badge value={user.status} />
              <div className="management-row-actions">
                <button className="button button-outline" onClick={() => setSelectedId(user.id)}>Chi tiết</button>
                {user.role !== "ADMIN" ? (
                  <button
                    className="button button-outline"
                    disabled={busy}
                    onClick={() => change(user)}
                  >
                    {user.status === "ACTIVE" ? "Khóa" : "Mở khóa"}
                  </button>
                ) : (
                  <small>Quản trị viên</small>
                )}
              </div>
            </article>
          ))}
        </div>
        {!visible.length && (
          <EmptyState
            title="Không có tài khoản phù hợp"
            text="Thử đổi từ khóa hoặc bộ lọc để xem các tài khoản khác."
          />
        )}
      </ResourceState>
      {selected && (
        <Modal title="Chi tiết tài khoản" className="admin-detail-modal" busy={busy} close={() => setSelectedId(null)}>
          <div className="admin-detail-identity">
            <span className="admin-detail-avatar">{selected.full_name?.charAt(0)?.toUpperCase() || <UserRound size={28} />}</span>
            <div><h3>{selected.full_name}</h3><p>{selected.email}</p><Badge value={selected.status} /></div>
          </div>
          <AdminDetailFacts items={[
            ["Vai trò", roleNames[selected.role]],
            ["Mã tài khoản", `#${selected.id}`],
            ["Ngày tham gia", date(selected.created_at)],
            ["Trạng thái", labels[selected.status] || selected.status],
            ...(selected.role === "EMPLOYER" ? [["Tin đã đăng", selectedJobs.length], ["Tin đang tuyển", selectedJobs.filter((job) => jobState(job) === "OPEN").length]] : []),
          ]} />
          {selected.role === "EMPLOYER" && selectedJobs.length > 0 && (
            <section className="admin-detail-section">
              <h3>Doanh nghiệp và tin tuyển dụng</h3>
              <div className="admin-detail-company">
                <CompanyLogo companyName={selectedJobs[0].company_name} logo={selectedJobs[0].company_logo} size={42} />
                <div><Link to={`/companies/${selectedJobs[0].company_id}`}>{selectedJobs[0].company_name}</Link><small>{selectedJobs.length} tin trên hệ thống</small></div>
              </div>
              <ul className="admin-detail-related">{selectedJobs.slice(0, 4).map((job) => <li key={job.id}><Link to={`/jobs/${job.id}`}>{job.title}</Link><Badge value={jobState(job)} /></li>)}</ul>
            </section>
          )}
          {selected.role !== "ADMIN" && <div className="admin-detail-actions"><button className="button button-outline" disabled={busy} onClick={() => change(selected)}>{selected.status === "ACTIVE" ? "Khóa tài khoản" : "Mở khóa tài khoản"}</button></div>}
        </Modal>
      )}
    </ManagementFrame>
  );
}
function AdminJobs({ notify }) {
  const { data, error, reload } = useResource("/admin/jobs");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [keyword, setKeyword] = useState("");
  const [filter, setFilter] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const visible = (data || []).filter(
    (job) =>
      (!filter || jobState(job) === filter) &&
      fold(`${job.title} ${job.company_name}`).includes(fold(keyword)),
  );
  const selected = (data || []).find((job) => job.id === selectedId);
  async function act(id, remove) {
    if (
      !window.confirm(
        remove ? "Xóa tin tuyển dụng này?" : "Đóng tin tuyển dụng này?",
      )
    )
      return;
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      await api(`/admin/jobs/${id}${remove ? "" : "/close"}`, {
        method: remove ? "DELETE" : "PATCH",
      });
      reload();
      if (remove && selectedId === id) setSelectedId(null);
      notify(remove ? "Đã xóa tin." : "Đã đóng tin.");
    } catch (err) {
      notify(err.message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <ManagementFrame
      title="Theo dõi tin tuyển dụng"
      text="Kiểm tra vị trí, doanh nghiệp và hạn nhận hồ sơ trên hệ thống."
      stats={[
        ["Tổng tin", data?.length],
        [
          "Còn hạn & đang tuyển",
          data?.filter((job) => jobState(job) === "OPEN").length,
        ],
        [
          "Hết hạn / Đã đóng",
          data?.filter((job) => jobState(job) !== "OPEN").length,
        ],
      ]}
    >
      <ManagementSearch
        label="Tìm tin tuyển dụng"
        value={keyword}
        change={setKeyword}
      >
        <select
          aria-label="Lọc trạng thái tin"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        >
          <option value="">Tất cả trạng thái</option>
          <option value="OPEN">Đang tuyển</option>
          <option value="EXPIRED">Hết hạn</option>
          <option value="CLOSED">Đã đóng</option>
        </select>
      </ManagementSearch>
      <ResourceState data={data} error={error}>
        <div className="management-results">{visible.length} tin phù hợp</div>
        <div className="management-list">
          {visible.map((job) => (
            <article className="management-row" key={job.id}>
              <CompanyLogo companyName={job.company_name} logo={job.company_logo} size={42} className="management-company-logo" />
              <div className="management-row-main">
                <h3>{job.title}</h3>
                <p>{job.company_name} · {job.location} · {money(job.salary_min, job.salary_max)}</p>
                <small className="management-row-note">Đăng {date(job.created_at)} · Hạn nộp {date(job.expires_at)}</small>
              </div>
              <Badge value={jobState(job)} />
              <div className="management-row-actions">
                <button className="button button-outline" onClick={() => setSelectedId(job.id)}>Chi tiết</button>
                {job.status !== "CLOSED" && (
                  <button
                    className="button button-outline"
                    disabled={busy}
                    onClick={() => act(job.id, false)}
                  >
                    Đóng tin
                  </button>
                )}
                <button
                  className="text-button"
                  disabled={busy}
                  onClick={() => act(job.id, true)}
                >
                  Xóa tin
                </button>
              </div>
            </article>
          ))}
        </div>
        {!visible.length && (
          <EmptyState
            title="Không có tin phù hợp"
            text="Thử đổi từ khóa hoặc trạng thái để xem các tin khác."
          />
        )}
      </ResourceState>
      {selected && (
        <Modal title="Chi tiết tin tuyển dụng" className="admin-detail-modal" busy={busy} close={() => setSelectedId(null)}>
          {companySources[selected.company_id]?.cover && (
            <img className={`admin-detail-cover${companySources[selected.company_id].coverKind === "brand" ? " admin-detail-cover-brand" : ""}`} src={companySources[selected.company_id].cover} alt={`Hình ảnh ${companySources[selected.company_id].coverLabel}`} />
          )}
          <div className="admin-detail-identity">
            <CompanyLogo companyName={selected.company_name} logo={selected.company_logo} size={52} />
            <div><h3>{selected.title}</h3><p>{selected.company_name}</p><Badge value={jobState(selected)} /></div>
          </div>
          <AdminDetailFacts items={[
            ["Ngành nghề", selected.category],
            ["Địa điểm", [selected.address, selected.district, selected.location].filter(Boolean).join(", ")],
            ["Mức lương", money(selected.salary_min, selected.salary_max)],
            ["Hình thức", legacyWorkTypes[selected.work_type] || selected.work_type],
            ["Cấp bậc", selected.level],
            ["Số lượng", selected.headcount ? `${selected.headcount} người` : null],
            ["Ngày đăng", date(selected.created_at)],
            ["Hạn nộp", date(selected.expires_at)],
          ]} />
          <AdminDetailSection title="Mô tả công việc" value={selected.description} />
          <AdminDetailSection title="Yêu cầu ứng viên" value={selected.requirements} />
          <AdminDetailSection title="Quyền lợi" value={selected.benefits} />
          <div className="admin-detail-actions">
            <Link className="button button-outline" to={`/jobs/${selected.id}`}>Xem trang tin</Link>
            <Link className="button button-outline" to={`/companies/${selected.company_id}`}>Xem doanh nghiệp</Link>
            {selected.status !== "CLOSED" && <button className="button button-outline" disabled={busy} onClick={() => act(selected.id, false)}>Đóng tin</button>}
            <button className="text-button" disabled={busy} onClick={() => act(selected.id, true)}>Xóa tin</button>
          </div>
        </Modal>
      )}
    </ManagementFrame>
  );
}
function Catalog({ type, notify }) {
  const { data, error, reload } = useResource(`/admin/catalogs/${type}`);
  const { data: jobs } = useResource("/admin/jobs");
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [formError, setFormError] = useState("");
  const [keyword, setKeyword] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const visible = (data || []).filter((row) =>
    fold(`${row.name} ${row.district || ""}`).includes(fold(keyword)),
  );
  const title = {
    categories: "Danh mục ngành nghề",
    locations: "Địa điểm làm việc",
    skills: "Danh mục kỹ năng",
  }[type];
  const selected = (data || []).find((row) => row.id === selectedId);
  const relatedJobs = (jobs || []).filter((job) => type === "categories"
    ? Number(job.category_id) === Number(selectedId)
    : type === "locations" && Number(job.location_id) === Number(selectedId));
  const usageCount = (row) => (jobs || []).filter((job) => type === "categories"
    ? Number(job.category_id) === Number(row.id)
    : type === "locations" && Number(job.location_id) === Number(row.id)).length;
  const Icon = type === "locations" ? MapPin : type === "skills" ? ListChecks : Tags;
  async function save(e) {
    e.preventDefault();
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setFormError("");
    try {
      await api(`/admin/catalogs/${type}${form.id ? `/${form.id}` : ""}`, {
        method: form.id ? "PUT" : "POST",
        body: { name: form.name, district: form.district || null },
      });
      setForm(null);
      reload();
      notify("Đã lưu danh mục.");
    } catch (err) {
      setFormError(err.message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  async function remove(id) {
    if (!window.confirm("Xóa danh mục này?")) return;
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      await api(`/admin/catalogs/${type}/${id}`, { method: "DELETE" });
      if (selectedId === id) setSelectedId(null);
      reload();
    } catch (err) {
      notify(err.message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <ManagementFrame
      title={title}
      text={
        type === "locations"
          ? "Danh sách quận / huyện và tỉnh / thành phố cụ thể, dùng trong bộ lọc tìm việc và định vị tin tuyển dụng."
          : "Dữ liệu dùng trong bộ lọc tìm việc và form đăng tin tuyển dụng."
      }
      stats={[
        ["Tổng số mục", data?.length],
        ["Đang hiển thị", data ? visible.length : undefined],
        ...(type === "skills" ? [] : [["Có tin sử dụng", jobs && data ? data.filter((row) => usageCount(row) > 0).length : undefined]]),
      ]}
      actions={
        <button
          className="button button-primary"
          disabled={busy}
          onClick={() => {
            setFormError("");
            setForm({ name: "", district: "" });
          }}
        >
          {type === "locations" ? "Thêm địa điểm" : "Thêm danh mục"}
        </button>
      }
    >
      <ManagementSearch
        label={type === "locations" ? "Tìm địa điểm" : "Tìm danh mục"}
        value={keyword}
        change={setKeyword}
      />
      <ResourceState data={data} error={error}>
        <div className="management-results">{visible.length} mục phù hợp</div>
        <div className="management-list">
          {visible.map((row) => (
            <article className="management-row" key={row.id}>
              <span className="management-avatar"><Icon size={20} /></span>
              <div className="management-row-main">
                {type === "locations" ? (
                  <>
                    <h3>{row.district ? `${row.district}, ${row.name}` : row.name}</h3>
                    <p>Khu vực: {row.district || "Toàn tỉnh / thành phố"} · Tỉnh / TP: {row.name}</p>
                  </>
                ) : (
                  <>
                    <h3>{row.name}</h3>
                    <p>{type === "skills" ? "Kỹ năng dùng trong hồ sơ và tìm kiếm việc làm" : "Ngành nghề dùng để phân loại tin tuyển dụng"}</p>
                  </>
                )}
              </div>
              {type !== "skills" && <span className="management-role">{usageCount(row)} tin đang dùng</span>}
              <div className="management-row-actions">
                <button className="button button-outline" onClick={() => setSelectedId(row.id)}>Chi tiết</button>
                <button
                  className="button button-outline"
                  disabled={busy}
                  onClick={() => {
                    setFormError("");
                    setForm(row);
                  }}
                >
                  Sửa
                </button>
                <button
                  className="text-button"
                  disabled={busy}
                  onClick={() => remove(row.id)}
                >
                  Xóa
                </button>
              </div>
            </article>
          ))}
        </div>
        {!visible.length && (
          <EmptyState
            title="Không có danh mục phù hợp"
            text="Thử đổi từ khóa hoặc thêm danh mục khi cần."
          />
        )}
      </ResourceState>
      {selected && (
        <Modal title={`Chi tiết ${title.toLowerCase()}`} className="admin-detail-modal" busy={busy} close={() => setSelectedId(null)}>
          <div className="admin-detail-identity">
            <span className="admin-detail-avatar"><Icon size={27} /></span>
            <div><h3>{type === "locations" && selected.district ? `${selected.district}, ${selected.name}` : selected.name}</h3><p>{title}</p></div>
          </div>
          <AdminDetailFacts items={[
            ["Mã danh mục", `#${selected.id}`],
            [type === "locations" ? "Tỉnh / Thành phố" : "Tên", selected.name],
            ...(type === "locations" ? [["Quận / Huyện", selected.district || "Toàn tỉnh / thành phố"]] : []),
            ...(type === "skills" ? [] : [["Tin tuyển dụng sử dụng", relatedJobs.length]]),
          ]} />
          {type !== "skills" && relatedJobs.length > 0 && (
            <section className="admin-detail-section">
              <h3>Tin tuyển dụng liên quan</h3>
              <ul className="admin-detail-related">{relatedJobs.slice(0, 5).map((job) => <li key={job.id}><Link to={`/jobs/${job.id}`}>{job.title}</Link><Badge value={jobState(job)} /></li>)}</ul>
            </section>
          )}
          {type === "skills" && <AdminDetailSection title="Ứng dụng" value="Kỹ năng này có thể được chọn trong hồ sơ ứng viên và dùng để đối chiếu với yêu cầu tuyển dụng." />}
          <div className="admin-detail-actions">
            <button className="button button-outline" disabled={busy} onClick={() => { setFormError(""); setForm(selected); setSelectedId(null); }}>Sửa mục này</button>
            <button className="text-button" disabled={busy} onClick={() => remove(selected.id)}>Xóa mục</button>
          </div>
        </Modal>
      )}
      {form && (
        <Modal
          title={type === "locations" ? "Địa điểm làm việc" : "Danh mục"}
          busy={busy}
          close={() => !busy && setForm(null)}
        >
          <form className="stack-form" onSubmit={save}>
            <Field
              label={type === "locations" ? "Tỉnh / Thành phố" : "Tên"}
              name="name"
              form={form}
              setForm={setForm}
              required
              maxLength={90}
              placeholder={type === "locations" ? "Ví dụ: TP. Hồ Chí Minh, Hà Nội, Cần Thơ" : ""}
            />
            {type === "locations" && (
              <Field
                label="Quận / Huyện cụ thể"
                name="district"
                form={form}
                setForm={setForm}
                maxLength={90}
                placeholder="Ví dụ: Quận 1, Quận Cầu Giấy, Quận Ninh Kiều"
              />
            )}
            {formError && (
              <p className="form-error" role="alert">
                {formError}
              </p>
            )}
            <button disabled={busy} className="button button-primary">
              Lưu danh mục
            </button>
          </form>
        </Modal>
      )}
    </ManagementFrame>
  );
}

function SkillsCatalog({ notify }) {
  const { data, error, reload } = useResource("/admin/catalogs/skills");
  const [keyword, setKeyword] = useState("");
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("popular");
  const [selectedId, setSelectedId] = useState(null);
  const [relatedJobs, setRelatedJobs] = useState(null);
  const [relatedError, setRelatedError] = useState("");
  const [form, setForm] = useState(null);
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);

  const skills = data || [];
  const count = (skill) => Number(skill.job_count || 0);
  const ranked = [...skills].sort((a, b) => count(b) - count(a) || a.name.localeCompare(b.name, "vi"));
  const topSkills = ranked.filter((skill) => count(skill) > 0).slice(0, 3);
  const usedCount = skills.filter((skill) => count(skill) > 0).length;
  const jobLinks = skills.reduce((sum, skill) => sum + count(skill), 0);
  const maxCount = Math.max(1, ...skills.map(count));
  const visible = skills.filter((skill) =>
    fold(skill.name).includes(fold(keyword)) &&
    (filter === "all" || (filter === "used" ? count(skill) > 0 : count(skill) === 0)),
  ).sort((a, b) => sort === "name"
    ? a.name.localeCompare(b.name, "vi")
    : sort === "newest" ? Number(b.id) - Number(a.id)
      : count(b) - count(a) || a.name.localeCompare(b.name, "vi"));
  const selected = skills.find((skill) => skill.id === selectedId);

  useEffect(() => {
    if (selectedId === null) return;
    const controller = new AbortController();
    setRelatedJobs(null);
    setRelatedError("");
    api(`/admin/skills/${selectedId}/jobs`, { signal: controller.signal })
      .then(setRelatedJobs)
      .catch((requestError) => {
        if (!controller.signal.aborted) setRelatedError(requestError.message);
      });
    return () => controller.abort();
  }, [selectedId]);

  async function save(event) {
    event.preventDefault();
    if (pending.current) return;
    const name = form.name.trim();
    if (skills.some((skill) => skill.id !== form.id && fold(skill.name) === fold(name))) {
      setFormError("Kỹ năng này đã có trong thư viện.");
      return;
    }
    pending.current = true;
    setBusy(true);
    setFormError("");
    try {
      await api(`/admin/catalogs/skills${form.id ? `/${form.id}` : ""}`, {
        method: form.id ? "PUT" : "POST",
        body: { name },
      });
      setForm(null);
      reload();
      notify(form.id ? "Đã cập nhật kỹ năng." : "Đã thêm kỹ năng.");
    } catch (requestError) {
      setFormError(requestError.message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function remove(skill) {
    if (count(skill) > 0 || !window.confirm(`Xóa kỹ năng “${skill.name}”?`)) return;
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      await api(`/admin/catalogs/skills/${skill.id}`, { method: "DELETE" });
      setSelectedId(null);
      reload();
      notify("Đã xóa kỹ năng.");
    } catch (requestError) {
      notify(requestError.message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="skill-admin-page">
      <div className="skill-admin-hero">
        <Link className="skill-admin-web-link" to="/">Xem website <ArrowRight size={14} /></Link>
        <div className="skill-admin-hero-copy">
          <span className="eyebrow">QUẢN TRỊ DANH MỤC</span>
          <h2>Thư viện kỹ năng</h2>
          <p>Chuẩn hóa kỹ năng tuyển dụng, theo dõi mức sử dụng và cập nhật danh mục ở một nơi.</p>
          <button className="button skill-admin-add" onClick={() => { setFormError(""); setForm({ name: "" }); }}><Plus size={17} /> Thêm kỹ năng</button>
        </div>
        <div className="skill-admin-hero-art" aria-hidden="true"><Sparkles size={51} /><span>SKILLS</span></div>
      </div>

      <div className="skill-admin-metrics">
        <div><span className="skill-admin-metric-icon"><ListChecks size={19} /></span><small>Tổng kỹ năng</small><strong>{data ? skills.length : "—"}</strong><p>Trong thư viện hiện tại</p></div>
        <div><span className="skill-admin-metric-icon"><BriefcaseBusiness size={19} /></span><small>Đang được sử dụng</small><strong>{data ? usedCount : "—"}</strong><p>Kỹ năng có trong tin tuyển dụng</p></div>
        <div><span className="skill-admin-metric-icon"><ArrowUpRight size={19} /></span><small>Lượt gắn vào tin</small><strong>{data ? jobLinks : "—"}</strong><p>Tổng liên kết kỹ năng và tin</p></div>
      </div>

      <ResourceState data={data} error={error}>
        <div className="skill-admin-content">
        {topSkills.length > 0 && (
          <section className="skill-admin-spotlight">
            <div className="skill-admin-section-heading"><div><span className="eyebrow">XU HƯỚNG TUYỂN DỤNG</span><h3>Kỹ năng nổi bật</h3></div><p>Dựa trên số tin đang gắn kỹ năng</p></div>
            <div className="skill-admin-top-grid">
              {topSkills.map((skill, index) => (
                <button key={skill.id} className="skill-admin-top-card" onClick={() => setSelectedId(skill.id)}>
                  <span className="skill-admin-rank">0{index + 1}</span>
                  <strong>{skill.name}</strong>
                  <small>{count(skill)} tin tuyển dụng</small>
                  <span className="skill-admin-meter"><i style={{ width: `${(count(skill) / maxCount) * 100}%` }} /></span>
                </button>
              ))}
            </div>
          </section>
        )}

        <section className="skill-admin-browser">
          <div className="skill-admin-section-heading"><div><span className="eyebrow">DANH MỤC HỆ THỐNG</span><h3>Tất cả kỹ năng</h3></div><p>{visible.length} / {skills.length} kỹ năng</p></div>
          <div className="skill-admin-toolbar">
            <label className="skill-admin-search"><Search size={17} /><input aria-label="Tìm kỹ năng" placeholder="Tìm theo tên kỹ năng..." value={keyword} onChange={(event) => setKeyword(event.target.value)} /></label>
            <select aria-label="Lọc mức sử dụng kỹ năng" value={filter} onChange={(event) => setFilter(event.target.value)}>
              <option value="all">Tất cả</option><option value="used">Đang được dùng</option><option value="unused">Chưa được dùng</option>
            </select>
            <select aria-label="Sắp xếp kỹ năng" value={sort} onChange={(event) => setSort(event.target.value)}>
              <option value="popular">Phổ biến nhất</option><option value="name">Tên A–Z</option><option value="newest">Mới thêm</option>
            </select>
          </div>
          {visible.length ? (
            <div className="skill-admin-grid">
              {visible.map((skill, index) => (
                <article className={`skill-admin-card tone-${index % 4}`} key={skill.id}>
                  <div className="skill-admin-card-top"><span className="skill-admin-card-icon"><Sparkles size={21} /></span><span className="skill-admin-card-code">#{skill.id}</span></div>
                  <h4>{skill.name}</h4>
                  <p>{count(skill) > 0 ? `${count(skill)} tin tuyển dụng đang dùng` : "Chưa gắn với tin tuyển dụng"}</p>
                  <span className="skill-admin-meter"><i style={{ width: `${count(skill) ? Math.max(7, (count(skill) / maxCount) * 100) : 0}%` }} /></span>
                  <button className="skill-admin-card-action" onClick={() => setSelectedId(skill.id)}>Xem chi tiết <ArrowUpRight size={15} /></button>
                </article>
              ))}
            </div>
          ) : <EmptyState title="Không tìm thấy kỹ năng" text="Thử đổi từ khóa hoặc bộ lọc sử dụng." />}
        </section>
        </div>
      </ResourceState>

      {selected && (
        <Modal title="Chi tiết kỹ năng" className="admin-detail-modal skill-detail-modal" busy={busy} close={() => setSelectedId(null)}>
          <div className="admin-detail-identity"><span className="admin-detail-avatar"><Sparkles size={27} /></span><div><h3>{selected.name}</h3><p>Kỹ năng trong thư viện tuyển dụng</p></div></div>
          <AdminDetailFacts items={[["Mã kỹ năng", `#${selected.id}`], ["Tin tuyển dụng sử dụng", count(selected)]]} />
          <section className="admin-detail-section">
            <h3>Tin tuyển dụng đang gắn kỹ năng</h3>
            {relatedError && <p className="inline-error" role="alert">{relatedError}</p>}
            {!relatedError && relatedJobs === null && <p role="status">Đang tải tin tuyển dụng…</p>}
            {!relatedError && relatedJobs?.length === 0 && <p>Chưa có tin tuyển dụng dùng kỹ năng này.</p>}
            {relatedJobs?.length > 0 && <ul className="skill-admin-related">{relatedJobs.map((job) => <li key={job.id}><CompanyLogo companyName={job.company_name} logo={job.company_logo} size={38} /><div><Link to={`/jobs/${job.id}`}>{job.title}</Link><small>{job.company_name} · {job.location}</small></div><Badge value={jobState(job)} /></li>)}</ul>}
          </section>
          <div className="admin-detail-actions"><button className="button button-outline" onClick={() => { setFormError(""); setForm({ id: selected.id, name: selected.name }); setSelectedId(null); }}>Sửa kỹ năng</button><button className="text-button" disabled={busy || count(selected) > 0} title={count(selected) > 0 ? "Kỹ năng đang được tin tuyển dụng sử dụng" : undefined} onClick={() => remove(selected)}>Xóa kỹ năng</button></div>
        </Modal>
      )}
      {form && (
        <Modal title={form.id ? "Chỉnh sửa kỹ năng" : "Thêm kỹ năng"} busy={busy} close={() => !busy && setForm(null)}>
          <form className="stack-form skill-admin-form" onSubmit={save}>
            <Field label="Tên kỹ năng" name="name" form={form} setForm={setForm} required maxLength={90} placeholder="Ví dụ: React.js, Phân tích dữ liệu..." />
            <div className="skill-admin-preview"><span>Xem trước</span><strong><Sparkles size={16} /> {form.name.trim() || "Tên kỹ năng"}</strong><small>Kỹ năng sẽ xuất hiện trong bộ lọc tìm việc và form đăng tin.</small></div>
            {formError && <p className="form-error" role="alert">{formError}</p>}
            <button className="button button-primary" disabled={busy}><Plus size={16} /> {form.id ? "Lưu thay đổi" : "Thêm vào thư viện"}</button>
          </form>
        </Modal>
      )}
    </section>
  );
}

function CategoriesCatalog({ notify }) {
  const { data, error, reload } = useResource("/admin/catalogs/categories");
  const { data: jobs, error: jobsError } = useResource("/admin/jobs");
  const [keyword, setKeyword] = useState("");
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("popular");
  const [selectedId, setSelectedId] = useState(null);
  const [form, setForm] = useState(null);
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);

  const categories = data || [];
  const jobsFor = (category) => (jobs || []).filter((job) => Number(job.category_id) === Number(category.id));
  const count = (category) => jobsFor(category).length;
  const usedCount = categories.filter((category) => count(category) > 0).length;
  const maxCount = Math.max(1, ...categories.map(count));
  const ranked = [...categories].sort((a, b) => count(b) - count(a) || a.name.localeCompare(b.name, "vi"));
  const topCategories = jobs ? ranked.filter((category) => count(category) > 0).slice(0, 3) : [];
  const visible = categories.filter((category) =>
    fold(category.name).includes(fold(keyword)) &&
    (filter === "all" || (filter === "used" ? count(category) > 0 : count(category) === 0)),
  ).sort((a, b) => sort === "name"
    ? a.name.localeCompare(b.name, "vi")
    : sort === "newest" ? Number(b.id) - Number(a.id)
      : count(b) - count(a) || a.name.localeCompare(b.name, "vi"));
  const selected = categories.find((category) => category.id === selectedId);
  const relatedJobs = selected ? jobsFor(selected) : [];
  const relatedCompanies = new Set(relatedJobs.map((job) => job.company_id)).size;

  async function save(event) {
    event.preventDefault();
    if (pending.current) return;
    const name = form.name.trim();
    if (categories.some((category) => category.id !== form.id && fold(category.name) === fold(name))) {
      setFormError("Ngành nghề này đã có trong danh mục.");
      return;
    }
    pending.current = true;
    setBusy(true);
    setFormError("");
    try {
      await api(`/admin/catalogs/categories${form.id ? `/${form.id}` : ""}`, {
        method: form.id ? "PUT" : "POST",
        body: { name },
      });
      setForm(null);
      reload();
      notify(form.id ? "Đã cập nhật ngành nghề." : "Đã thêm ngành nghề.");
    } catch (requestError) {
      setFormError(requestError.message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function remove(category) {
    if (count(category) > 0 || !window.confirm(`Xóa ngành nghề “${category.name}”?`)) return;
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      await api(`/admin/catalogs/categories/${category.id}`, { method: "DELETE" });
      setSelectedId(null);
      reload();
      notify("Đã xóa ngành nghề.");
    } catch (requestError) {
      notify(requestError.message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="skill-admin-page category-admin-page">
      <div className="skill-admin-hero">
        <Link className="skill-admin-web-link" to="/">Xem website <ArrowRight size={14} /></Link>
        <div className="skill-admin-hero-copy">
          <span className="eyebrow">QUẢN TRỊ DANH MỤC</span>
          <h2>Danh mục ngành nghề</h2>
          <p>Quản lý các lĩnh vực tuyển dụng và theo dõi tin đang được phân loại vào từng ngành.</p>
          <button className="button skill-admin-add" onClick={() => { setFormError(""); setForm({ name: "" }); }}><Plus size={17} /> Thêm ngành nghề</button>
        </div>
        <div className="skill-admin-hero-art" aria-hidden="true"><Tags size={47} /><span>NGÀNH NGHỀ</span></div>
      </div>

      <div className="skill-admin-metrics">
        <div><span className="skill-admin-metric-icon"><Tags size={19} /></span><small>Tổng ngành nghề</small><strong>{data ? categories.length : "—"}</strong><p>Danh mục đang quản lý</p></div>
        <div><span className="skill-admin-metric-icon"><Building2 size={19} /></span><small>Có tin sử dụng</small><strong>{jobs && data ? usedCount : "—"}</strong><p>Ngành nghề có tin tuyển dụng</p></div>
        <div><span className="skill-admin-metric-icon"><BriefcaseBusiness size={19} /></span><small>Tin tuyển dụng</small><strong>{jobs ? jobs.length : "—"}</strong><p>Được phân loại theo ngành</p></div>
      </div>

      {jobsError && <p className="inline-error" role="alert">Không tải được số tin theo ngành: {jobsError}</p>}
      <ResourceState data={data} error={error}>
        <div className="skill-admin-content">
          {topCategories.length > 0 && (
            <aside className="skill-admin-spotlight">
              <div className="skill-admin-section-heading"><div><span className="eyebrow">HOẠT ĐỘNG TUYỂN DỤNG</span><h3>Ngành nổi bật</h3></div></div>
              <div className="skill-admin-top-grid">
                {topCategories.map((category, index) => (
                  <button key={category.id} className="skill-admin-top-card" onClick={() => setSelectedId(category.id)}>
                    <span className="skill-admin-rank">0{index + 1}</span><strong>{category.name}</strong><small>{count(category)} tin tuyển dụng</small>
                    <span className="skill-admin-meter"><i style={{ width: `${(count(category) / maxCount) * 100}%` }} /></span>
                  </button>
                ))}
              </div>
            </aside>
          )}
          <section className="skill-admin-browser">
            <div className="skill-admin-section-heading"><div><span className="eyebrow">LĨNH VỰC TUYỂN DỤNG</span><h3>Tất cả ngành nghề</h3></div><p>{visible.length} / {categories.length} ngành</p></div>
            <div className="skill-admin-toolbar">
              <label className="skill-admin-search"><Search size={17} /><input aria-label="Tìm ngành nghề" placeholder="Tìm tên ngành nghề..." value={keyword} onChange={(event) => setKeyword(event.target.value)} /></label>
              <select aria-label="Lọc ngành nghề theo số tin" value={filter} disabled={!jobs} onChange={(event) => setFilter(event.target.value)}><option value="all">Tất cả</option><option value="used">Có tin tuyển dụng</option><option value="unused">Chưa có tin</option></select>
              <select aria-label="Sắp xếp ngành nghề" value={sort} onChange={(event) => setSort(event.target.value)}><option value="popular">Nhiều tin nhất</option><option value="name">Tên A–Z</option><option value="newest">Mới thêm</option></select>
            </div>
            {visible.length ? (
              <div className="skill-admin-grid">
                {visible.map((category, index) => {
                  const categoryJobs = jobsFor(category);
                  const companies = categoryJobs.filter((job, position) => categoryJobs.findIndex((other) => other.company_id === job.company_id) === position).slice(0, 3);
                  return (
                    <article className={`skill-admin-card category-admin-card tone-${index % 4}`} key={category.id}>
                      <div className="skill-admin-card-top"><span className="skill-admin-card-icon"><Tags size={21} /></span><span className="skill-admin-card-code">#{category.id}</span></div>
                      <h4>{category.name}</h4>
                      <p>{categoryJobs.length ? `${categoryJobs.length} tin tuyển dụng` : "Chưa có tin tuyển dụng"}</p>
                      <div className="category-admin-company-logos" aria-label={companies.length ? `Có ${companies.length} doanh nghiệp tuyển dụng` : undefined}>
                        {companies.map((job) => <CompanyLogo key={job.company_id} companyName={job.company_name} logo={job.company_logo} size={25} />)}
                        {companies.length === 0 && <span>Chưa có doanh nghiệp</span>}
                      </div>
                      <span className="skill-admin-meter"><i style={{ width: `${categoryJobs.length ? Math.max(7, (categoryJobs.length / maxCount) * 100) : 0}%` }} /></span>
                      <button className="skill-admin-card-action" onClick={() => setSelectedId(category.id)}>Xem chi tiết <ArrowUpRight size={15} /></button>
                    </article>
                  );
                })}
              </div>
            ) : <EmptyState title="Không tìm thấy ngành nghề" text="Thử đổi từ khóa hoặc bộ lọc số tin." />}
          </section>
        </div>
      </ResourceState>

      {selected && (
        <Modal title="Chi tiết ngành nghề" className="admin-detail-modal category-detail-modal" busy={busy} close={() => setSelectedId(null)}>
          <div className="admin-detail-identity"><span className="admin-detail-avatar"><Tags size={27} /></span><div><h3>{selected.name}</h3><p>Lĩnh vực trong danh mục tuyển dụng</p></div></div>
          <AdminDetailFacts items={[["Mã ngành", `#${selected.id}`], ["Tin tuyển dụng", jobs ? relatedJobs.length : "Đang tải"], ["Doanh nghiệp tuyển dụng", jobs ? relatedCompanies : "Đang tải"]]} />
          <section className="admin-detail-section">
            <h3>Tin tuyển dụng thuộc ngành này</h3>
            {!jobs && !jobsError && <p role="status">Đang tải tin tuyển dụng…</p>}
            {jobs && relatedJobs.length === 0 && <p>Chưa có tin tuyển dụng trong ngành này.</p>}
            {relatedJobs.length > 0 && <ul className="skill-admin-related">{relatedJobs.map((job) => <li key={job.id}><CompanyLogo companyName={job.company_name} logo={job.company_logo} size={38} /><div><Link to={`/jobs/${job.id}`}>{job.title}</Link><small>{job.company_name} · {job.location}</small></div><Badge value={jobState(job)} /></li>)}</ul>}
          </section>
          <div className="admin-detail-actions"><button className="button button-outline" onClick={() => { setFormError(""); setForm({ id: selected.id, name: selected.name }); setSelectedId(null); }}>Sửa ngành nghề</button><button className="text-button" disabled={busy || !jobs || relatedJobs.length > 0} title={relatedJobs.length > 0 ? "Ngành nghề đang có tin tuyển dụng" : undefined} onClick={() => remove(selected)}>Xóa ngành nghề</button></div>
        </Modal>
      )}
      {form && (
        <Modal title={form.id ? "Chỉnh sửa ngành nghề" : "Thêm ngành nghề"} busy={busy} close={() => !busy && setForm(null)}>
          <form className="stack-form skill-admin-form" onSubmit={save}>
            <Field label="Tên ngành nghề" name="name" form={form} setForm={setForm} required maxLength={90} placeholder="Ví dụ: Công nghệ thông tin, Marketing..." />
            <div className="skill-admin-preview"><span>Xem trước</span><strong><Tags size={16} /> {form.name.trim() || "Tên ngành nghề"}</strong><small>Ngành nghề sẽ xuất hiện trong bộ lọc tìm việc và form đăng tin.</small></div>
            {formError && <p className="form-error" role="alert">{formError}</p>}
            <button className="button button-primary" disabled={busy}><Plus size={16} /> {form.id ? "Lưu thay đổi" : "Thêm vào danh mục"}</button>
          </form>
        </Modal>
      )}
    </section>
  );
}
