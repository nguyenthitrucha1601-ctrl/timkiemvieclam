import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  Bell,
  Bookmark,
  BriefcaseBusiness,
  Building2,
  FileText,
  Flag,
  LayoutDashboard,
  ListChecks,
  Plus,
  ShieldCheck,
  Users,
  X,
  CreditCard,
  Mail,
  UserRound,
} from "lucide-react";
import { api, money, statuses, workTypes } from "./api";
import { EmptyState, JobCard } from "./PublicPages";
import {
  EmployerSubscriptions,
  AdminPlans,
  ContentAdmin,
  TemplatesAdmin,
} from "./ManagementPanels";
import { AccountPanel } from "./AccountPanel";
import { JobModerationPanel } from "./JobModerationPanel";
import { AdminOverviewPanels } from "./AdminActivityChart";
import "./admin-activity-chart.css";

const menus = {
  CANDIDATE: [
    ["overview", "Tổng quan", LayoutDashboard],
    ["resumes", "Hồ sơ & CV", FileText],
    ["applications", "Đã ứng tuyển", ListChecks],
    ["saved", "Việc đã lưu", Bookmark],
    ["notifications", "Thông báo", Bell],
    ["account", "Tài khoản", UserRound],
  ],
  EMPLOYER: [
    ["overview", "Tổng quan", LayoutDashboard],
    ["company", "Doanh nghiệp", Building2],
    ["jobs", "Tin tuyển dụng", BriefcaseBusiness],
    ["applications", "Ứng viên", Users],
    ["subscriptions", "Gói dịch vụ", CreditCard],
    ["notifications", "Thông báo", Bell],
    ["account", "Tài khoản", UserRound],
  ],
  ADMIN: [
    ["overview", "Tổng quan", LayoutDashboard],
    ["companies", "Duyệt doanh nghiệp", ShieldCheck],
    ["users", "Người dùng", Users],
    ["jobs", "Tin tuyển dụng", BriefcaseBusiness],
    ["reports", "Báo cáo vi phạm", Flag],
    ["blacklist", "Từ cấm", ListChecks],
    ["plans", "Gói & Thanh toán", CreditCard],
    ["content", "Nội dung & Banner", FileText],
    ["templates", "Mẫu email", Mail],
    ["notifications", "Thông báo", Bell],
    ["account", "Tài khoản", UserRound],
  ],
};

function Stat({ label, value, icon: Icon }) {
  return (
    <div className="stat-card">
      <span>
        <Icon size={21} />
      </span>
      <strong>{value ?? "—"}</strong>
      <small>{label}</small>
    </div>
  );
}
function Badge({ value }) {
  return (
    <span className={`status-badge status-${String(value).toLowerCase()}`}>
      {statuses[value] ||
        {
          APPROVED: "Đã xác thực",
          PENDING: "Chờ duyệt",
          REJECTED: "Từ chối",
          OPEN: "Đang tuyển",
          CLOSED: "Đã đóng",
          ACTIVE: "Hoạt động",
          LOCKED: "Đã khóa",
          REVIEWED: "Đã xem xét",
          BLOCKED: "Bị chặn bởi admin",
        }[value] ||
        value}
    </span>
  );
}

export function Dashboard({ user, notify, onUpdate }) {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") || "overview";
  const allowed = menus[user.role] || [];
  const active = allowed.some(([key]) => key === tab) ? tab : "overview";
  const [mobileOpen, setMobileOpen] = useState(false);
  return (
    <main className={`dashboard-shell${user.role === "ADMIN" ? " admin-dashboard-shell" : ""}${user.role === "ADMIN" && active === "overview" ? " admin-overview-shell" : ""}`}>
      <aside
        className={mobileOpen ? "dashboard-sidebar open" : "dashboard-sidebar"}
      >
        {user.role === "ADMIN" && (
          <>
            <Link className="admin-sidebar-brand" to="/">
              <div className="admin-brand-icon-box">
                <BriefcaseBusiness size={20} />
              </div>
              <div className="admin-brand-text">
                <span className="admin-brand-title">TRUCHA</span>
                <span className="admin-brand-subtitle">Admin</span>
              </div>
            </Link>
            <div className="admin-sidebar-divider" />
          </>
        )}
        <div className="sidebar-caption">KHÔNG GIAN LÀM VIỆC</div>
        {user.role !== "ADMIN" && (
          <div className="sidebar-user">
            <span>{user.fullName?.charAt(0).toUpperCase()}</span>
            <div>
              <strong>{user.fullName}</strong>
              <small>
                {user.role === "CANDIDATE"
                  ? "Ứng viên"
                  : "Nhà tuyển dụng"}
              </small>
            </div>
          </div>
        )}
        <nav aria-label="Điều hướng bảng điều khiển">
          {allowed.map(([key, label, Icon]) => (
            <button
              key={key}
              className={
                active === key ? "sidebar-link active" : "sidebar-link"
              }
              onClick={() => {
                setParams(key === "overview" ? {} : { tab: key });
                setMobileOpen(false);
              }}
            >
              <Icon size={19} />
              {label}
            </button>
          ))}
        </nav>
        {user.role !== "ADMIN" && (
          <div className="sidebar-bottom">
            <span>Mỗi bước nhỏ đều mở ra một cơ hội mới.</span>
          </div>
        )}
      </aside>
      <section className="dashboard-main">
        <div className="dashboard-top">
          <button
            className="icon-button mobile-dash-menu"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Mở danh mục"
          >
            {mobileOpen ? <X /> : <LayoutDashboard />}
          </button>
          <div>
            <span className="eyebrow">
              TRUCHA /{" "}
              {allowed.find(([key]) => key === active)?.[1]?.toUpperCase()}
            </span>
            <h1>{allowed.find(([key]) => key === active)?.[1]}</h1>
          </div>
          {user.role === "ADMIN" ? <Link className="admin-back-link" to="/">Xem website <ArrowRight size={15} /></Link> : <div className="dashboard-date">Xin chào, {user.fullName?.split(" ").at(-1)} 👋</div>}
        </div>
        {active === "notifications" ? (
          <Notifications notify={notify} />
        ) : active === "account" ? (
          <AccountPanel user={user} onUpdate={onUpdate} notify={notify} />
        ) : active === "subscriptions" && user.role === "EMPLOYER" ? (
          <EmployerSubscriptions notify={notify} />
        ) : active === "plans" && user.role === "ADMIN" ? (
          <AdminPlans notify={notify} />
        ) : active === "content" && user.role === "ADMIN" ? (
          <ContentAdmin notify={notify} />
        ) : active === "templates" && user.role === "ADMIN" ? (
          <TemplatesAdmin notify={notify} />
        ) : user.role === "CANDIDATE" ? (
          <Candidate tab={active} notify={notify} />
        ) : user.role === "EMPLOYER" ? (
          <Employer tab={active} notify={notify} />
        ) : (
          <Admin tab={active} notify={notify} />
        )}
      </section>
    </main>
  );
}

function Candidate({ tab, notify }) {
  const [data, setData] = useState({
    resumes: [],
    applications: [],
    saved: [],
    recommendations: [],
  });
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [editing, setEditing] = useState(null);
  const blank = {
    title: "",
    summary: "",
    skills: "",
    experience: "",
    education: "",
  };
  const [form, setForm] = useState(blank);
  useEffect(() => {
    Promise.all([
      api("/candidate/resumes"),
      api("/candidate/applications"),
      api("/candidate/bookmarks"),
      api("/candidate/recommendations"),
    ])
      .then(([resumes, applications, saved, recommendations]) =>
        setData({ resumes, applications, saved, recommendations }),
      )
      .catch((err) => setError(err.message));
  }, [refresh]);
  async function saveResume(e) {
    e.preventDefault();
    try {
      await api(
        editing ? `/candidate/resumes/${editing}` : "/candidate/resumes",
        { method: editing ? "PUT" : "POST", body: form },
      );
      setForm(blank);
      setEditing(null);
      setRefresh((x) => x + 1);
      notify(editing ? "Đã cập nhật hồ sơ." : "Đã tạo hồ sơ.");
    } catch (err) {
      setError(err.message);
    }
  }
  async function upload(id, file) {
    if (!file) return;
    const body = new FormData();
    body.append("file", file);
    try {
      await api(`/files/resumes/${id}`, { method: "POST", body });
      setRefresh((x) => x + 1);
      notify("Đã tải CV lên.");
    } catch (err) {
      setError(err.message);
    }
  }
  async function remove(id) {
    try {
      await api(`/candidate/resumes/${id}`, { method: "DELETE" });
      setRefresh((x) => x + 1);
      notify("Đã xóa hồ sơ.");
    } catch (err) {
      setError(err.message);
    }
  }
  async function unbookmark(id) {
    try {
      await api(`/candidate/bookmarks/${id}`, { method: "DELETE" });
      setRefresh((x) => x + 1);
      notify("Đã bỏ lưu tin.");
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <div className="dashboard-content">
      {error && <p className="inline-error">{error}</p>}
      {tab === "overview" && (
        <>
          <div className="stat-grid">
            <Stat
              label="Hồ sơ của tôi"
              value={data.resumes.length}
              icon={FileText}
            />
            <Stat
              label="Việc đã lưu"
              value={data.saved.length}
              icon={Bookmark}
            />
            <Stat
              label="Đơn ứng tuyển"
              value={data.applications.length}
              icon={ListChecks}
            />
          </div>
          <div className="welcome-card">
            <div>
              <span className="eyebrow light">BƯỚC TIẾP THEO</span>
              <h2>Một cơ hội tốt bắt đầu từ hồ sơ rõ ràng.</h2>
              <p>Cập nhật kỹ năng và kinh nghiệm để sẵn sàng ứng tuyển.</p>
              <button
                className="button button-white"
                onClick={() => window.location.assign("/dashboard?tab=resumes")}
              >
                Quản lý hồ sơ <ArrowRight size={17} />
              </button>
            </div>
            <FileText size={100} />
          </div>
          <h2 className="subheading">Ứng tuyển gần đây</h2>
          {data.applications.length ? (
            <div className="card list-card">
              {data.applications.slice(0, 4).map((a) => (
                <div className="list-row" key={a.id}>
                  <div>
                    <strong>{a.title}</strong>
                    <small>{a.company_name}</small>
                  </div>
                  <Badge value={a.status} />
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="Chưa có đơn ứng tuyển"
              text="Khám phá việc làm phù hợp và bắt đầu nộp hồ sơ."
            />
          )}
          {data.recommendations.length > 0 && (
            <>
              <h2 className="subheading">Gợi ý theo kỹ năng của bạn</h2>
              <div className="job-grid two-col">
                {data.recommendations.map((job) => (
                  <div key={job.id}>
                    <JobCard job={job} />
                    <p className="small-note muted">
                      Kỹ năng phù hợp: {job.match_reason}
                    </p>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}
      {tab === "resumes" && (
        <div className="dashboard-two-col">
          <div>
            <h2 className="subheading">Hồ sơ của bạn</h2>
            {data.resumes.length ? (
              data.resumes.map((r) => (
                <div className="card resume-card" key={r.id}>
                  <div className="resume-top">
                    <span className="resume-icon">
                      <FileText size={25} />
                    </span>
                    <div>
                      <h3>{r.title}</h3>
                      <small>{r.skills || "Chưa thêm kỹ năng"}</small>
                    </div>
                  </div>
                  <p>{r.summary || "Chưa có mô tả tóm tắt."}</p>
                  <div className="row-actions">
                    <Link className="text-button" to={`/resumes/${r.id}`}>
                      Xem / In CV
                    </Link>
                    <button
                      className="text-button"
                      onClick={() => {
                        setEditing(r.id);
                        setForm({
                          title: r.title,
                          summary: r.summary || "",
                          skills: r.skills || "",
                          experience: r.experience || "",
                          education: r.education || "",
                        });
                      }}
                    >
                      Chỉnh sửa
                    </button>
                    <button
                      className="text-button danger"
                      onClick={() => remove(r.id)}
                    >
                      Xóa
                    </button>
                    {r.file_path && (
                      <a
                        className="text-button"
                        href={`/api/files/resumes/${r.id}`}
                      >
                        Tải CV
                      </a>
                    )}
                  </div>
                  <label className="upload-link">
                    {r.file_path ? "Thay file CV" : "Tải CV PDF/Word"}
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx"
                      onChange={(e) => upload(r.id, e.target.files?.[0])}
                    />
                  </label>
                </div>
              ))
            ) : (
              <EmptyState
                title="Chưa có hồ sơ"
                text="Tạo hồ sơ đầu tiên để bắt đầu ứng tuyển."
              />
            )}
          </div>
          <div className="card form-card">
            <span className="eyebrow">HỒ SƠ TRỰC TUYẾN</span>
            <h2>{editing ? "Chỉnh sửa hồ sơ" : "Tạo hồ sơ mới"}</h2>
            <form className="stack-form" onSubmit={saveResume}>
              <label>
                Tên hồ sơ
                <input
                  required
                  maxLength="160"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Ví dụ: Chuyên viên Marketing"
                />
              </label>
              <label>
                Giới thiệu ngắn
                <textarea
                  rows="3"
                  value={form.summary}
                  onChange={(e) =>
                    setForm({ ...form, summary: e.target.value })
                  }
                />
              </label>
              <label>
                Kỹ năng
                <textarea
                  rows="2"
                  value={form.skills}
                  onChange={(e) => setForm({ ...form, skills: e.target.value })}
                  placeholder="Excel, giao tiếp, phân tích dữ liệu..."
                />
              </label>
              <label>
                Kinh nghiệm
                <textarea
                  rows="3"
                  value={form.experience}
                  onChange={(e) =>
                    setForm({ ...form, experience: e.target.value })
                  }
                />
              </label>
              <label>
                Học vấn
                <textarea
                  rows="2"
                  value={form.education}
                  onChange={(e) =>
                    setForm({ ...form, education: e.target.value })
                  }
                />
              </label>
              <button className="button button-primary full">
                {editing ? "Lưu thay đổi" : "Tạo hồ sơ"}
              </button>
              {editing && (
                <button
                  type="button"
                  className="button button-ghost full"
                  onClick={() => {
                    setEditing(null);
                    setForm(blank);
                  }}
                >
                  Hủy chỉnh sửa
                </button>
              )}
            </form>
          </div>
        </div>
      )}
      {tab === "applications" && (
        <>
          <p className="muted">
            Theo dõi trạng thái hồ sơ sau khi gửi đến doanh nghiệp.
          </p>
          {data.applications.length ? (
            <div className="card list-card">
              {data.applications.map((a) => (
                <div className="list-row" key={a.id}>
                  <div>
                    <Link to={`/jobs/${a.job_id}`}>
                      <strong>{a.title}</strong>
                    </Link>
                    <small>
                      {a.company_name} · Hồ sơ: {a.resume_title}
                    </small>
                    {a.interview_at && (
                      <small>
                        Lịch phỏng vấn:{" "}
                        {String(a.interview_at).replace("T", " ")} ·{" "}
                        {a.interview_place}
                      </small>
                    )}
                  </div>
                  <Badge value={a.status} />
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="Chưa có đơn ứng tuyển"
              text="Hãy bắt đầu từ danh sách việc làm."
            />
          )}
        </>
      )}
      {tab === "saved" && (
        <>
          {data.saved.length ? (
            <div className="job-grid two-col">
              {data.saved.map((j) => (
                <div key={j.id}>
                  <JobCard job={j} />
                  <button
                    className="text-button danger"
                    onClick={() => unbookmark(j.id)}
                  >
                    Bỏ lưu
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="Chưa lưu công việc nào"
              text="Nhấn Lưu tin trên một công việc bạn quan tâm."
            />
          )}
        </>
      )}
    </div>
  );
}

function Employer({ tab, notify }) {
  const [data, setData] = useState({
    company: null,
    jobs: [],
    applications: [],
  });
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [companyForm, setCompanyForm] = useState(null);
  const [jobForm, setJobForm] = useState({
    title: "",
    description: "",
    requirements: "",
    benefits: "",
    location: "",
    category: "",
    workType: "ONSITE",
    experience: "",
    salaryMin: "",
    salaryMax: "",
    expiresAt: "",
  });
  const [editingJob, setEditingJob] = useState(null);
  const [appEditing, setAppEditing] = useState(null);
  const [statusForm, setStatusForm] = useState({
    status: "VIEWED",
    interviewAt: "",
    interviewPlace: "",
  });
  useEffect(() => {
    Promise.all([
      api("/employer/company"),
      api("/employer/jobs"),
      api("/employer/applications"),
    ])
      .then(([company, jobs, applications]) => {
        setData({ company, jobs, applications });
        setCompanyForm(company);
      })
      .catch((err) => setError(err.message));
  }, [refresh]);
  async function saveCompany(e) {
    e.preventDefault();
    try {
      await api("/employer/company", { method: "PUT", body: companyForm });
      setRefresh((x) => x + 1);
      notify("Đã cập nhật công ty.");
    } catch (err) {
      setError(err.message);
    }
  }
  async function license(file) {
    if (!file) return;
    const body = new FormData();
    body.append("file", file);
    try {
      await api("/files/license", { method: "POST", body });
      setRefresh((x) => x + 1);
      notify("Đã gửi GPKD để duyệt.");
    } catch (err) {
      setError(err.message);
    }
  }
  async function saveJob(e) {
    e.preventDefault();
    try {
      const body = {
        ...jobForm,
        salaryMin: jobForm.salaryMin ? Number(jobForm.salaryMin) : null,
        salaryMax: jobForm.salaryMax ? Number(jobForm.salaryMax) : null,
        expiresAt: jobForm.expiresAt || null,
      };
      await api(
        editingJob ? `/employer/jobs/${editingJob}` : "/employer/jobs",
        { method: editingJob ? "PUT" : "POST", body },
      );
      setEditingJob(null);
      setJobForm({
        title: "",
        description: "",
        requirements: "",
        benefits: "",
        location: "",
        category: "",
        workType: "ONSITE",
        experience: "",
        salaryMin: "",
        salaryMax: "",
        expiresAt: "",
      });
      setRefresh((x) => x + 1);
      notify(editingJob ? "Đã cập nhật tin." : "Đã đăng tin tuyển dụng.");
    } catch (err) {
      setError(err.message);
    }
  }
  async function jobStatus(job) {
    try {
      await api(`/employer/jobs/${job.id}/status`, {
        method: "PATCH",
        body: { status: job.status === "OPEN" ? "CLOSED" : "OPEN" },
      });
      setRefresh((x) => x + 1);
      notify("Đã cập nhật tin.");
    } catch (err) {
      setError(err.message);
    }
  }
  async function updateApplication(e) {
    e.preventDefault();
    setError("");
    try {
      await api(`/employer/applications/${appEditing.id}`, {
        method: "PATCH",
        body: {
          status: statusForm.status,
          ...(statusForm.status === "INTERVIEW"
            ? {
                interviewAt: statusForm.interviewAt
                  ? `${statusForm.interviewAt}:00`
                  : null,
                interviewPlace: statusForm.interviewPlace,
              }
            : {}),
        },
      });
      setAppEditing(null);
      setRefresh((x) => x + 1);
      notify("Đã cập nhật trạng thái ứng viên.");
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <div className="dashboard-content">
      {error && <p className="inline-error">{error}</p>}
      {tab === "overview" && (
        <>
          <div className="stat-grid">
            <Stat
              label="Tin tuyển dụng"
              value={data.jobs.length}
              icon={BriefcaseBusiness}
            />
            <Stat
              label="Hồ sơ nhận được"
              value={data.applications.length}
              icon={Users}
            />
            <Stat
              label="Đang tuyển"
              value={data.jobs.filter((j) => j.status === "OPEN").length}
              icon={ListChecks}
            />
          </div>
          <div className="welcome-card">
            <div>
              <span className="eyebrow light">TUYỂN DỤNG HIỆU QUẢ</span>
              <h2>Mọi ứng viên trong một quy trình rõ ràng.</h2>
              <p>
                Đăng tin, xem CV ứng viên đã ứng tuyển và cập nhật tiến trình
                ngay tại đây.
              </p>
              <Link className="button button-white" to="/dashboard?tab=jobs">
                Quản lý tin <ArrowRight size={17} />
              </Link>
            </div>
            <Users size={100} />
          </div>
          <h2 className="subheading">Ứng viên mới</h2>
          {data.applications.length ? (
            <div className="card list-card">
              {data.applications.slice(0, 4).map((a) => (
                <div className="list-row" key={a.id}>
                  <div>
                    <strong>{a.full_name}</strong>
                    <small>{a.job_title}</small>
                  </div>
                  <Badge value={a.status} />
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="Chưa có ứng viên"
              text="Ứng viên nộp đơn sẽ xuất hiện tại đây."
            />
          )}
        </>
      )}
      {tab === "company" && companyForm && (
        <div className="dashboard-two-col">
          <div className="card form-card">
            <span className="eyebrow">HỒ SƠ DOANH NGHIỆP</span>
            <h2>Thông tin công ty</h2>
            <form className="stack-form" onSubmit={saveCompany}>
              <label>
                Tên công ty
                <input
                  required
                  value={companyForm.name || ""}
                  onChange={(e) =>
                    setCompanyForm({ ...companyForm, name: e.target.value })
                  }
                />
              </label>
              <label>
                Đường dẫn ảnh đại diện (Logo công ty)
                <input
                  value={companyForm.logo || ""}
                  onChange={(e) =>
                    setCompanyForm({ ...companyForm, logo: e.target.value })
                  }
                  placeholder="https://... hoặc /company-media/..."
                />
              </label>
              <label>
                Mô tả
                <textarea
                  rows="5"
                  value={companyForm.description || ""}
                  onChange={(e) =>
                    setCompanyForm({
                      ...companyForm,
                      description: e.target.value,
                    })
                  }
                />
              </label>
              <label>
                Địa điểm
                <input
                  value={companyForm.location || ""}
                  onChange={(e) =>
                    setCompanyForm({ ...companyForm, location: e.target.value })
                  }
                />
              </label>
              <label>
                Website
                <input
                  type="url"
                  value={companyForm.website || ""}
                  onChange={(e) =>
                    setCompanyForm({ ...companyForm, website: e.target.value })
                  }
                  placeholder="https://..."
                />
              </label>
              <button className="button button-primary">Lưu thông tin</button>
            </form>
          </div>
          <div className="card form-card">
            <span className="eyebrow">XÁC THỰC</span>
            <h2>Giấy phép kinh doanh</h2>
            <Badge value={data.company?.verification} />
            <p className="muted">
              Tải tài liệu PDF hoặc Word để quản trị viên xác thực doanh nghiệp.
            </p>
            <label className="upload-link">
              Chọn tệp GPKD
              <input
                type="file"
                accept=".pdf,.doc,.docx"
                onChange={(e) => license(e.target.files?.[0])}
              />
            </label>
            {data.company?.license_path && (
              <a
                className="text-button"
                href={`/api/files/licenses/${data.company.id}`}
              >
                Xem tệp đã gửi
              </a>
            )}
          </div>
        </div>
      )}
      {tab === "jobs" && (
        <div className="dashboard-two-col">
          <div>
            <h2 className="subheading">Tin đã đăng</h2>
            {data.jobs.length ? (
              data.jobs.map((job) => (
                <div className="card compact-job" key={job.id}>
                  <div>
                    <Badge value={job.status} />
                    {job.moderation_status === "BLOCKED" && (
                      <>
                        <Badge value="BLOCKED" />
                        <p className="form-error">
                          Lý do: {job.moderation_reason}
                        </p>
                      </>
                    )}
                    <h3>{job.title}</h3>
                    <p>
                      {job.location} · {workTypes[job.work_type]} ·{" "}
                      {money(job.salary_min, job.salary_max)}
                    </p>
                    <small>{job.application_count} ứng viên</small>
                  </div>
                  <div className="row-actions">
                    <button
                      className="text-button"
                      onClick={() => {
                        setEditingJob(job.id);
                        setJobForm({
                          title: job.title,
                          description: job.description,
                          requirements: job.requirements || "",
                          benefits: job.benefits || "",
                          location: job.location,
                          category: job.category,
                          workType: job.work_type,
                          experience: job.experience || "",
                          salaryMin: job.salary_min || "",
                          salaryMax: job.salary_max || "",
                          expiresAt: job.expires_at || "",
                        });
                      }}
                    >
                      Sửa
                    </button>
                    <button
                      className="text-button"
                      onClick={() => jobStatus(job)}
                      disabled={
                        job.status !== "OPEN" &&
                        job.moderation_status === "BLOCKED"
                      }
                    >
                      {job.status === "OPEN" ? "Đóng tin" : "Mở lại"}
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <EmptyState
                title="Chưa đăng tin nào"
                text="Tạo tin đầu tiên để tiếp cận ứng viên."
              />
            )}
          </div>
          <div className="card form-card">
            <span className="eyebrow">CƠ HỘI TUYỂN DỤNG</span>
            <h2>{editingJob ? "Chỉnh sửa tin" : "Đăng tin mới"}</h2>
            <form className="stack-form" onSubmit={saveJob}>
              <label>
                Vị trí tuyển dụng
                <input
                  required
                  maxLength="200"
                  value={jobForm.title}
                  onChange={(e) =>
                    setJobForm({ ...jobForm, title: e.target.value })
                  }
                />
              </label>
              <label>
                Mô tả công việc
                <textarea
                  required
                  rows="4"
                  value={jobForm.description}
                  onChange={(e) =>
                    setJobForm({ ...jobForm, description: e.target.value })
                  }
                />
              </label>
              <label>
                Yêu cầu
                <textarea
                  rows="3"
                  value={jobForm.requirements}
                  onChange={(e) =>
                    setJobForm({ ...jobForm, requirements: e.target.value })
                  }
                />
              </label>
              <label>
                Quyền lợi
                <textarea
                  rows="3"
                  value={jobForm.benefits}
                  onChange={(e) =>
                    setJobForm({ ...jobForm, benefits: e.target.value })
                  }
                />
              </label>
              <div className="form-row">
                <label>
                  Địa điểm
                  <input
                    required
                    value={jobForm.location}
                    onChange={(e) =>
                      setJobForm({ ...jobForm, location: e.target.value })
                    }
                  />
                </label>
                <label>
                  Ngành nghề
                  <input
                    required
                    value={jobForm.category}
                    onChange={(e) =>
                      setJobForm({ ...jobForm, category: e.target.value })
                    }
                  />
                </label>
              </div>
              <div className="form-row">
                <label>
                  Hình thức
                  <select
                    value={jobForm.workType}
                    onChange={(e) =>
                      setJobForm({ ...jobForm, workType: e.target.value })
                    }
                  >
                    {Object.entries(workTypes).map(([key, value]) => (
                      <option value={key} key={key}>
                        {value}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Kinh nghiệm
                  <input
                    value={jobForm.experience}
                    onChange={(e) =>
                      setJobForm({ ...jobForm, experience: e.target.value })
                    }
                    placeholder="Ví dụ: 2 năm"
                  />
                </label>
              </div>
              <div className="form-row">
                <label>
                  Lương từ (VND)
                  <input
                    type="number"
                    min="0"
                    value={jobForm.salaryMin}
                    onChange={(e) =>
                      setJobForm({ ...jobForm, salaryMin: e.target.value })
                    }
                  />
                </label>
                <label>
                  Lương đến (VND)
                  <input
                    type="number"
                    min="0"
                    value={jobForm.salaryMax}
                    onChange={(e) =>
                      setJobForm({ ...jobForm, salaryMax: e.target.value })
                    }
                  />
                </label>
              </div>
              <label>
                Hạn nộp
                <input
                  type="date"
                  value={jobForm.expiresAt}
                  onChange={(e) =>
                    setJobForm({ ...jobForm, expiresAt: e.target.value })
                  }
                />
              </label>
              <button className="button button-primary full">
                {editingJob ? "Lưu thay đổi" : "Đăng tin tuyển dụng"}
              </button>
              {editingJob && (
                <button
                  type="button"
                  className="button button-ghost full"
                  onClick={() => {
                    setEditingJob(null);
                    setJobForm({
                      title: "",
                      description: "",
                      requirements: "",
                      benefits: "",
                      location: "",
                      category: "",
                      workType: "ONSITE",
                      experience: "",
                      salaryMin: "",
                      salaryMax: "",
                      expiresAt: "",
                    });
                  }}
                >
                  Hủy chỉnh sửa
                </button>
              )}
            </form>
          </div>
        </div>
      )}
      {tab === "applications" && (
        <>
          {data.applications.length ? (
            <div className="applicant-list">
              {data.applications.map((a) => (
                <div className="card applicant-card" key={a.id}>
                  <div className="applicant-head">
                    <span className="avatar-circle">
                      {a.full_name?.charAt(0)}
                    </span>
                    <div>
                      <h3>{a.full_name}</h3>
                      <p>
                        {a.job_title} · {a.email}
                      </p>
                    </div>
                    <Badge value={a.status} />
                  </div>
                  <div className="applicant-body">
                    <strong>{a.resume_title}</strong>
                    <p>{a.summary || "Ứng viên chưa thêm phần giới thiệu."}</p>
                    <small>Kỹ năng: {a.skills || "Chưa cập nhật"}</small>
                    <small>
                      Kinh nghiệm: {a.experience || "Chưa cập nhật"}
                    </small>
                    {a.message && <blockquote>“{a.message}”</blockquote>}
                    {a.interview_at && (
                      <p>
                        Lịch phỏng vấn:{" "}
                        {new Date(a.interview_at).toLocaleString("vi-VN")}
                        {a.interview_place && ` · ${a.interview_place}`}
                      </p>
                    )}
                  </div>
                  <div className="row-actions">
                    <Link
                      className="button button-outline button-small"
                      to={`/resumes/${a.resume_id}`}
                    >
                      Xem hồ sơ
                    </Link>
                    <a
                      className="button button-outline button-small"
                      href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(a.email)}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Liên hệ qua Gmail
                    </a>
                    {a.file_path && (
                      <a
                        className="button button-outline button-small"
                        href={`/api/files/resumes/${a.resume_id}`}
                      >
                        Tải CV
                      </a>
                    )}
                    {!["HIRED", "REJECTED"].includes(a.status) && (
                      <button
                        className="button button-primary button-small"
                        onClick={() => {
                          setAppEditing(a);
                          setStatusForm({
                            status: {
                              NEW: "VIEWED",
                              VIEWED: "INTERVIEW",
                              INTERVIEW: "HIRED",
                            }[a.status],
                            interviewAt: "",
                            interviewPlace: "",
                          });
                        }}
                      >
                        Cập nhật trạng thái
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="Chưa có ứng viên"
              text="Hồ sơ ứng tuyển sẽ xuất hiện tại đây."
            />
          )}
        </>
      )}
      {appEditing && (
        <div className="modal-backdrop" onClick={() => setAppEditing(null)}>
          <div
            className="modal card"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Cập nhật trạng thái ứng viên"
          >
            <button className="modal-close" onClick={() => setAppEditing(null)}>
              ×
            </button>
            <span className="eyebrow">QUẢN LÝ ỨNG VIÊN</span>
            <h2>{appEditing.full_name}</h2>
            <form className="stack-form" onSubmit={updateApplication}>
              <label>
                Trạng thái
                <select
                  value={statusForm.status}
                  onChange={(e) =>
                    setStatusForm({ ...statusForm, status: e.target.value })
                  }
                >
                  {(appEditing.status === "NEW"
                    ? ["VIEWED", "REJECTED"]
                    : appEditing.status === "VIEWED"
                      ? ["INTERVIEW", "REJECTED"]
                      : ["HIRED", "REJECTED"]
                  ).map((status) => (
                    <option value={status} key={status}>
                      {statuses[status]}
                    </option>
                  ))}
                </select>
              </label>
              {statusForm.status === "INTERVIEW" && (
                <>
                  <label>
                    Thời gian phỏng vấn
                    <input
                      required
                      type="datetime-local"
                      value={statusForm.interviewAt}
                      onChange={(e) =>
                        setStatusForm({
                          ...statusForm,
                          interviewAt: e.target.value,
                        })
                      }
                    />
                  </label>
                  <label>
                    Địa điểm hoặc liên kết
                    <input
                      required
                      value={statusForm.interviewPlace}
                      onChange={(e) =>
                        setStatusForm({
                          ...statusForm,
                          interviewPlace: e.target.value,
                        })
                      }
                    />
                  </label>
                </>
              )}
              <button className="button button-primary full">
                Lưu trạng thái
              </button>
              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function Admin({ tab, notify }) {
  const [data, setData] = useState({});
  const [error, setError] = useState("");
  const [term, setTerm] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [moderatingJob, setModeratingJob] = useState(null);
  useEffect(() => {
    const path = {
      overview: "/admin/overview",
      companies: "/admin/companies",
      users: "/admin/users",
      jobs: "/admin/jobs",
      reports: "/admin/reports",
      blacklist: "/admin/blacklist",
    }[tab];
    if (path)
      api(path)
        .then((result) => setData((d) => ({ ...d, [tab]: result })))
        .catch((err) => setError(err.message));
  }, [tab, refresh]);
  async function act(path, method, body) {
    setError("");
    try {
      await api(path, { method, ...(body ? { body } : {}) });
      setRefresh((x) => x + 1);
      notify("Đã cập nhật.");
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <div className="dashboard-content">
      {error && <p className="inline-error">{error}</p>}
      {tab === "overview" && (
        <>
          <div className="stat-grid">
            <Stat
              label="Người dùng"
              value={data.overview?.users}
              icon={Users}
            />
            <Stat
              label="Tin tuyển dụng"
              value={data.overview?.jobs}
              icon={BriefcaseBusiness}
            />
            <Stat
              label="Đơn ứng tuyển"
              value={data.overview?.applications}
              icon={ListChecks}
            />
            <Stat
              label="Công ty chờ duyệt"
              value={data.overview?.pendingCompanies}
              icon={ShieldCheck}
            />
          </div>
        <AdminOverviewPanels />
        </>
      )}
      {tab === "companies" && (
        <div className="card list-card">
          {data.companies?.map((c) => (
            <div className="list-row wrap" key={c.id}>
              <div>
                <strong>{c.name}</strong>
                <small>
                  {c.owner_email} · {c.location || "Chưa cập nhật"}
                </small>
                {c.license_path && (
                  <a
                    className="text-button"
                    href={`/api/files/licenses/${c.id}`}
                  >
                    Xem GPKD
                  </a>
                )}
              </div>
              <div className="row-actions">
                <Badge value={c.verification} />
                {c.license_path && c.verification === "PENDING" && (
                  <>
                    <button
                      className="button button-primary button-small"
                      onClick={() =>
                        act(`/admin/companies/${c.id}/verification`, "PATCH", {
                          value: "APPROVED",
                        })
                      }
                    >
                      Duyệt
                    </button>
                    <button
                      className="button button-outline button-small"
                      onClick={() =>
                        act(`/admin/companies/${c.id}/verification`, "PATCH", {
                          value: "REJECTED",
                        })
                      }
                    >
                      Từ chối
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      {tab === "users" && (
        <div className="card list-card">
          {data.users?.map((u) => (
            <div className="list-row wrap" key={u.id}>
              <div>
                <strong>{u.full_name}</strong>
                <small>
                  {u.email} · {u.role}
                </small>
              </div>
              <div className="row-actions">
                <Badge value={u.status} />
                {u.role !== "ADMIN" && (
                  <button
                    className="button button-outline button-small"
                    onClick={() =>
                      act(`/admin/users/${u.id}/status`, "PATCH", {
                        value: u.status === "ACTIVE" ? "LOCKED" : "ACTIVE",
                      })
                    }
                  >
                    {u.status === "ACTIVE" ? "Khóa" : "Mở khóa"}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      {tab === "jobs" && (
        <div className="card list-card">
          {data.jobs?.map((j) => (
            <div className="list-row wrap" key={j.id}>
              <div>
                <Link to={`/jobs/${j.id}`}>
                  <strong>{j.title}</strong>
                </Link>
                <small>{j.company_name}</small>
              </div>
              <div className="row-actions">
                <Badge value={j.status} />
                {j.moderation_status === "BLOCKED" && <Badge value="BLOCKED" />}
                <button
                  className="button button-outline button-small"
                  onClick={() => setModeratingJob(j)}
                >
                  {j.moderation_status === "BLOCKED" ? "Gỡ chặn" : "Chặn tin"}
                </button>
                {j.moderation_reason && (
                  <small>Lý do: {j.moderation_reason}</small>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      {tab === "reports" && (
        <>
          {data.reports?.length ? (
            <div className="card list-card">
              {data.reports.map((r) => (
                <div className="list-row wrap" key={r.id}>
                  <div>
                    <strong>{r.title}</strong>
                    <small>{r.reporter_email}</small>
                    <p>{r.reason}</p>
                  </div>
                  <div className="row-actions">
                    <Badge value={r.status} />
                    {r.status === "OPEN" && (
                      <button
                        className="button button-outline button-small"
                        onClick={() =>
                          act(`/admin/reports/${r.id}/review`, "PATCH")
                        }
                      >
                        Đã xem xét
                      </button>
                    )}
                    <button
                      className="button button-outline button-small"
                      onClick={() =>
                        setModeratingJob({ id: r.job_id, title: r.title })
                      }
                    >
                      Chặn tin
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="Chưa có báo cáo"
              text="Các tin được báo cáo sẽ xuất hiện tại đây."
            />
          )}
        </>
      )}
      {tab === "blacklist" && (
        <div className="dashboard-two-col">
          <div className="card list-card">
            {data.blacklist?.map((item) => (
              <div className="list-row" key={item.id}>
                <strong>{item.term}</strong>
                <button
                  className="text-button danger"
                  onClick={() => act(`/admin/blacklist/${item.id}`, "DELETE")}
                >
                  Xóa
                </button>
              </div>
            ))}
          </div>
          <div className="card form-card">
            <h2>Thêm từ cấm</h2>
            <form
              className="stack-form"
              onSubmit={(e) => {
                e.preventDefault();
                act("/admin/blacklist", "POST", { value: term }).then(() =>
                  setTerm(""),
                );
              }}
            >
              <label>
                Từ khóa
                <input
                  required
                  maxLength="120"
                  value={term}
                  onChange={(e) => setTerm(e.target.value)}
                />
              </label>
              <button className="button button-primary">
                <Plus size={16} /> Thêm từ
              </button>
            </form>
          </div>
        </div>
      )}
      {moderatingJob && (
        <JobModerationPanel
          key={moderatingJob.id}
          job={moderatingJob}
          onClose={() => setModeratingJob(null)}
          onSaved={(message) => {
            setModeratingJob(null);
            setRefresh((value) => value + 1);
            setError("");
            notify(message);
          }}
        />
      )}
    </div>
  );
}

function Notifications({ notify }) {
  const [items, setItems] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => {
    api("/notifications")
      .then(setItems)
      .catch((err) => setError(err.message));
  }, []);
  async function seen(id) {
    try {
      await api(`/notifications/${id}/seen`, { method: "PATCH" });
      window.dispatchEvent(new Event("jobportal-notifications"));
      setItems(
        items.map((item) => (item.id === id ? { ...item, seen: true } : item)),
      );
      notify("Đã đánh dấu đã đọc.");
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <div className="dashboard-content">
      {error && <p className="inline-error">{error}</p>}
      {items.length ? (
        <div className="card list-card">
          {items.map((item) => (
            <div
              className={item.seen ? "list-row" : "list-row unread"}
              key={item.id}
            >
              <span className="notification-icon">
                <Bell size={20} />
              </span>
              <div>
                <strong>{item.title}</strong>
                <p>{item.body}</p>
                <small>{String(item.created_at).replace("T", " ")}</small>
              </div>
              {!item.seen && (
                <button className="text-button" onClick={() => seen(item.id)}>
                  Đã đọc
                </button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          title="Chưa có thông báo"
          text="Thông tin ứng tuyển và tuyển dụng sẽ xuất hiện tại đây."
        />
      )}
    </div>
  );
}
