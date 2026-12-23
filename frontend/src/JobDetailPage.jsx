import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  Check,
  ChevronRight,
  ClipboardList,
  FileText,
  Gift,
  GraduationCap,
  HeartHandshake,
  Layers3,
  MapPin,
  Send,
  Share2,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { api, money, workTypes } from "./api";
import { useSchema } from "./SchemaContext";
import { JobCard } from "./JobCard";
import { CompanyLogo } from "./CompanyLogo";
import { ReportViolationButton, VerifiedCompanyBadge } from "./ReportButton";
import { publishBookmarkUpdate } from "./useBookmarkUpdates";

function calendarDate(value) {
  const [year, month, day] = String(value || "")
    .slice(0, 10)
    .split("-");
  return year && month && day ? `${day}/${month}/${year}` : "Chưa cập nhật";
}
function DetailText({ value, fallback }) {
  const lines = String(value || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length > 1)
    return (
      <ul className="jd-content-list">
        {lines.map((line, index) => (
          <li key={index}>{line.replace(/^[•\-*–]\s*/, "")}</li>
        ))}
      </ul>
    );
  return <p className="jd-prose">{lines[0] || fallback}</p>;
}
export function JobDetailPage({ user, notify, jobId, embedded = false }) {
  const { id: routeId } = useParams();
  const id = jobId ?? routeId;
  const { legacy } = useSchema();
  const navigate = useNavigate();
  const [job, setJob] = useState(null);
  const [company, setCompany] = useState(null);
  const [related, setRelated] = useState([]);
  const [loadError, setLoadError] = useState("");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showApply, setShowApply] = useState(false);
  const [resumes, setResumes] = useState([]);
  const [resumeId, setResumeId] = useState("");
  const [resumeLoading, setResumeLoading] = useState(false);
  const [resumeError, setResumeError] = useState("");
  const [resumeRevision, setResumeRevision] = useState(0);
  const [message, setMessage] = useState("");
  const [applyError, setApplyError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showSticky, setShowSticky] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [reason, setReason] = useState("");
  const heroActions = useRef(null);
  const dialog = useRef(null);
  const applyTrigger = useRef(null);
  const pendingApply = useRef(false);
  const pendingSave = useRef(false);
  const currentId = useRef(id);
  currentId.current = id;

  useEffect(() => {
    const controller = new AbortController();
    setJob(null);
    setCompany(null);
    setRelated([]);
    setLoadError("");
    setShowApply(false);
    setSubmitted(false);
    setShowSticky(false);
    setMessage("");
    setApplyError("");
    api(`/jobs/${id}`, { signal: controller.signal })
      .then(setJob)
      .catch((err) => {
        if (!controller.signal.aborted) setLoadError(err.message);
      });
    return () => controller.abort();
  }, [id]);
  useEffect(() => {
    if (!job || embedded) return;
    const controller = new AbortController();
    api(`/companies/${job.company_id}`, { signal: controller.signal })
      .then((result) => setCompany(result.company))
      .catch(() => {});
    api(`/jobs?category=${encodeURIComponent(job.category || "")}`, {
      signal: controller.signal,
    })
      .then((result) =>
        setRelated(
          result.items
            .filter((item) => String(item.id) !== String(id))
            .slice(0, 3),
        ),
      )
      .catch(() => {});
    return () => controller.abort();
  }, [job, id, embedded]);
  useEffect(() => {
    setSaved(false);
    setResumes([]);
    setResumeId("");
    setResumeError("");
    if (user?.role !== "CANDIDATE") {
      setResumeLoading(false);
      return;
    }
    const controller = new AbortController();
    setResumeLoading(true);
    api("/candidate/resumes", { signal: controller.signal })
      .then((rows) => {
        setResumes(rows);
        setResumeId(rows.length ? String(rows[0].id) : "");
      })
      .catch((err) => {
        if (!controller.signal.aborted) setResumeError(err.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setResumeLoading(false);
      });
    api("/candidate/bookmarks", { signal: controller.signal })
      .then((rows) =>
        setSaved(rows.some((item) => String(item.id) === String(id))),
      )
      .catch(() => {});
    return () => controller.abort();
  }, [user, id, resumeRevision]);
  useEffect(() => {
    if (!job || embedded || !heroActions.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => setShowSticky(!entry.isIntersecting),
      { rootMargin: "-90px 0px 0px 0px" },
    );
    observer.observe(heroActions.current);
    return () => observer.disconnect();
  }, [job, embedded]);
  useEffect(() => {
    if (!showApply) return;
    const previousFocus = applyTrigger.current || document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    (
      dialog.current?.querySelector("#jd-resume-select") ||
      dialog.current?.querySelector("button")
    )?.focus();
    function keydown(event) {
      if (event.key === "Escape" && !pendingApply.current) setShowApply(false);
      if (event.key !== "Tab") return;
      const elements = [
        ...(dialog.current?.querySelectorAll(
          "button:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]",
        ) || []),
      ];
      const first = elements[0],
        last = elements.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
    document.addEventListener("keydown", keydown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", keydown);
      requestAnimationFrame(() => {
        const focusTarget = previousFocus?.isConnected
          ? previousFocus
          : document.querySelector(".jd-sticky .button-primary") ||
            heroActions.current?.querySelector("button");
        focusTarget?.focus({ preventScroll: true });
      });
    };
  }, [showApply]);

  function openApply() {
    if (!user)
      return navigate("/login", { state: { returnTo: `/jobs/${id}` } });
    if (user.role !== "CANDIDATE")
      return notify("Chức năng này dành cho ứng viên.");
    applyTrigger.current = document.activeElement;
    setApplyError("");
    setShowApply(true);
  }
  async function save() {
    if (!user)
      return navigate("/login", { state: { returnTo: `/jobs/${id}` } });
    if (user.role !== "CANDIDATE")
      return notify("Chức năng lưu việc dành cho ứng viên.");
    if (pendingSave.current) return;
    pendingSave.current = true;
    setSaving(true);
    try {
      await api(`/candidate/bookmarks/${id}`, {
        method: saved ? "DELETE" : "POST",
      });
      if (currentId.current === id) {
        setSaved(!saved);
        publishBookmarkUpdate(id, !saved);
      }
      notify(
        saved
          ? "Đã bỏ lưu công việc."
          : "Đã lưu công việc vào danh sách của bạn.",
      );
    } catch (err) {
      notify(err.message);
    } finally {
      pendingSave.current = false;
      setSaving(false);
    }
  }
  async function apply(event) {
    event.preventDefault();
    if (pendingApply.current || !resumeId) return;
    pendingApply.current = true;
    setSubmitting(true);
    setApplyError("");
    try {
      await api("/candidate/applications", {
        method: "POST",
        body: { jobId: Number(id), resumeId: Number(resumeId), message },
      });
      if (currentId.current === id) {
        setShowApply(false);
        setSubmitted(true);
        setMessage("");
      }
      notify(
        "Ứng tuyển thành công. Theo dõi tiến trình trong bảng điều khiển.",
      );
    } catch (err) {
      setApplyError(
        err.code === "DUPLICATE_DATA"
          ? "Hồ sơ này đã ứng tuyển vị trí này. Bạn có thể chọn hồ sơ khác hoặc xem lịch sử ứng tuyển."
          : err.message,
      );
    } finally {
      pendingApply.current = false;
      setSubmitting(false);
    }
  }
  async function share() {
    const shareUrl = new URL(`/jobs/${id}`, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(shareUrl);
      notify("Đã sao chép liên kết việc làm.");
    } catch {
      notify(`Liên kết việc làm: ${shareUrl}`);
    }
  }
  async function report(event) {
    event.preventDefault();
    try {
      await api(`/jobs/${id}/reports`, { method: "POST", body: { reason } });
      setShowReport(false);
      setReason("");
      notify("Đã gửi báo cáo để quản trị viên xem xét.");
    } catch (err) {
      notify(err.message);
    }
  }
  if (loadError)
    return (
      <main className="container section jd-unavailable">
        <BriefcaseBusiness size={36} />
        <h1>Việc làm không còn hiển thị</h1>
        <p className="inline-error" role="alert">
          {loadError}
        </p>
        <Link className="button button-primary" to="/jobs">
          Khám phá việc làm khác <ArrowRight size={16} />
        </Link>
      </main>
    );
  if (!job)
    return (
      <main className="container section" role="status">
        Đang tải thông tin việc làm…
      </main>
    );
  const logo = (job.company_name || "JP")
    .replace(/^Công ty\s+/i, "")
    .split(/\s+/)[0]
    .slice(0, 4)
    .toUpperCase();
  const location = [job.address, job.district, job.location]
    .filter(Boolean)
    .join(", ");
  const mapLink = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`;
  const sections = [
    ["jd-description", "Tổng quan", ClipboardList],
    ["jd-requirements", "Yêu cầu", GraduationCap],
    ["jd-benefits", "Quyền lợi", Gift],
    ["jd-company", "Doanh nghiệp", Building2],
    ["jd-location", "Địa điểm", MapPin],
  ];
  const saveLabel = saving ? "Đang lưu…" : saved ? "Đã lưu tin" : "Lưu tin";
  return (
    <main className={`job-profile${embedded ? " job-profile-preview" : ""}`}>
      <div className="container">
        {!embedded && (
          <nav className="jd-breadcrumb" aria-label="Đường dẫn">
            <Link to="/">Trang chủ</Link>
            <ChevronRight size={13} />
            <Link to="/jobs">Việc làm</Link>
            <ChevronRight size={13} />
            <span>{job.title}</span>
          </nav>
        )}
        <section className="jd-hero">
          <div className="jd-hero-heading">
            <span className="jd-company-logo">
              <CompanyLogo
                companyName={job.company_name}
                logo={job.company_logo}
                fallbackText={logo}
              />
            </span>
            <div>
              <div className="jd-heading-labels">
                <span className="jd-open-pill">
                  <span /> ĐANG TUYỂN
                </span>
                <span>{job.category}</span>
              </div>
              <h1>{job.title}</h1>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <Link
                  className="jd-company-link"
                  to={`/companies/${job.company_id}`}
                >
                  {job.company_name}
                  <ArrowUpRight size={13} />
                </Link>
                <VerifiedCompanyBadge verified={job.company_verified} />
                <ReportViolationButton
                  targetType="JOB"
                  targetId={job.id}
                  targetName={job.title}
                  notify={notify}
                />
              </div>
            </div>
          </div>
          <div className="jd-hero-salary">
            <small>
              <Wallet size={16} /> MỨC LƯƠNG
            </small>
            <strong>{money(job.salary_min, job.salary_max)}</strong>
            <span>Hạn nộp: {calendarDate(job.expires_at)}</span>
          </div>
          <div className="jd-hero-meta">
            <span>
              <MapPin size={17} />
              {location}
            </span>
            <span>
              <BriefcaseBusiness size={17} />
              {workTypes[job.work_type] || job.work_type}
            </span>
            {job.level && (
              <span>
                <Layers3 size={17} />
                {job.level}
              </span>
            )}
            {job.headcount && (
              <span>
                <Users size={17} />
                {job.headcount} người
              </span>
            )}
          </div>
          <div className="jd-hero-actions" ref={heroActions}>
            <button className="button button-primary" onClick={openApply}>
              Ứng tuyển ngay <Send size={17} />
            </button>
            <button
              className={`button button-outline${saved ? " jd-saved" : ""}`}
              onClick={save}
              disabled={saving}
              aria-pressed={saved}
            >
              <Bookmark size={17} fill={saved ? "currentColor" : "none"} />
              {saveLabel}
            </button>
            <button className="jd-share" onClick={share}>
              <Share2 size={16} />
              Chia sẻ
            </button>
            <span>
              <CalendarDays size={14} /> Đăng ngày{" "}
              {calendarDate(job.created_at)}
            </span>
          </div>
        </section>
        {submitted && (
          <div className="jd-submit-success" role="status">
            <Check size={18} />
            <span>Hồ sơ của bạn đã được gửi đến doanh nghiệp.</span>
            <Link to="/dashboard?tab=applications">
              Theo dõi ứng tuyển <ArrowRight size={14} />
            </Link>
          </div>
        )}
      </div>
      {!embedded && (
        <nav className="jd-section-nav" aria-label="Các mục thông tin việc làm">
          <div className="container">
            {sections.map(([target, label, Icon]) => (
              <a href={`#${target}`} key={target}>
                <Icon size={15} />
                {label}
              </a>
            ))}
          </div>
        </nav>
      )}
      <div className="container jd-layout">
        <article className="jd-main">
          <section
            className="jd-card"
            id={embedded ? undefined : "jd-description"}
          >
            <div className="jd-section-heading">
              <span>
                <ClipboardList size={20} />
              </span>
              <h2>Tổng quan vai trò & Công việc</h2>
            </div>
            <DetailText
              value={job.description}
              fallback="Thông tin công việc đang được cập nhật."
            />
            {!embedded && (
              <div className="jd-role-facts">
                <div>
                  <span>Hình thức làm việc</span>
                  <strong>{workTypes[job.work_type] || job.work_type}</strong>
                </div>
                <div>
                  <span>{legacy ? "Cấp bậc" : "Kinh nghiệm"}</span>
                  <strong>
                    {(legacy ? job.level : job.experience) || "Chưa cập nhật"}
                  </strong>
                </div>
                <div>
                  <span>Số lượng tuyển</span>
                  <strong>
                    {job.headcount
                      ? `${job.headcount} người`
                      : "Theo thông báo"}
                  </strong>
                </div>
              </div>
            )}
          </section>
          <section
            className="jd-card"
            id={embedded ? undefined : "jd-requirements"}
          >
            <div className="jd-section-heading">
              <span>
                <GraduationCap size={21} />
              </span>
              <h2>Yêu cầu năng lực ứng viên</h2>
            </div>
            <DetailText
              value={job.requirements}
              fallback="Trao đổi thêm trong quá trình ứng tuyển."
            />
            {job.skills?.length > 0 && (
              <div className="jd-skills">
                <h3>Kỹ năng cần có</h3>
                <div>
                  {job.skills.map((skill) => (
                    <Link
                      key={skill}
                      to={`/jobs?skill=${encodeURIComponent(skill)}`}
                    >
                      {skill}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </section>
          <section
            className="jd-card"
            id={embedded ? undefined : "jd-benefits"}
          >
            <div className="jd-section-heading">
              <span>
                <HeartHandshake size={21} />
              </span>
              <h2>Chế độ đãi ngộ & Quyền lợi</h2>
            </div>
            <div className="jd-benefit-content">
              <Gift size={24} />
              <DetailText
                value={job.benefits}
                fallback="Trao đổi thêm trong quá trình ứng tuyển."
              />
            </div>
            <div className="jd-benefit-footer">
              <Check size={15} />
              Thông tin quyền lợi được doanh nghiệp công bố trong tin tuyển
              dụng.
            </div>
          </section>
          {!embedded && (
            <>
              <section className="jd-card" id="jd-company">
                <div className="jd-section-heading">
                  <span>
                    <Building2 size={20} />
                  </span>
                  <h2>Về doanh nghiệp tuyển dụng</h2>
                </div>
                <div className="jd-company-intro">
                  <span className="jd-company-logo">
                    <CompanyLogo
                      companyName={job.company_name}
                      logo={job.company_logo}
                      fallbackText={logo}
                    />
                  </span>
                  <div>
                    <h3>{job.company_name}</h3>
                    <p>{company?.industry || job.category}</p>
                  </div>
                  <Link
                    className="button button-outline"
                    to={`/companies/${job.company_id}`}
                  >
                    Hồ sơ công ty <ArrowUpRight size={15} />
                  </Link>
                </div>
                <DetailText
                  value={company?.description || job.company_description}
                  fallback="Thông tin doanh nghiệp đang được cập nhật."
                />
                <div className="jd-company-facts">
                  {company?.size && (
                    <span>
                      <Users size={15} />
                      {company.size}
                    </span>
                  )}
                  {company?.location && (
                    <span>
                      <MapPin size={15} />
                      {company.location}
                    </span>
                  )}
                </div>
                <div
                  className="jd-company-image"
                  role="img"
                  aria-label="Ảnh minh họa không gian văn phòng xanh"
                />
              </section>
              <section className="jd-card" id="jd-location">
                <div className="jd-section-heading">
                  <span>
                    <MapPin size={20} />
                  </span>
                  <h2>Địa điểm làm việc</h2>
                </div>
                <p className="jd-location-line">
                  <MapPin size={17} />
                  {location}
                </p>
                <div className="jd-map">
                  <iframe
                    title={`Bản đồ khu vực ${location}`}
                    src={`https://maps.google.com/maps?q=${encodeURIComponent(location)}&z=12&output=embed`}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                  <a href={mapLink} target="_blank" rel="noreferrer">
                    Xem trên Google Maps <ArrowUpRight size={14} />
                  </a>
                </div>
              </section>
            </>
          )}
          {!legacy && !embedded && (
            <button
              className="text-button"
              onClick={() => {
                if (!user) navigate("/login");
                else setShowReport(true);
              }}
            >
              Báo cáo tin không phù hợp
            </button>
          )}
        </article>
        {!embedded && (
          <aside className="jd-sidebar">
            <section className="jd-card jd-summary">
              <div className="jd-summary-heading">
                <ClipboardList size={18} />
                <h2>Thông tin vắn tắt</h2>
              </div>
              {[
                ["Mức lương", money(job.salary_min, job.salary_max)],
                ["Ngành nghề", job.category],
                ["Hình thức", workTypes[job.work_type] || job.work_type],
                [
                  legacy ? "Cấp bậc" : "Kinh nghiệm",
                  (legacy ? job.level : job.experience) || "Chưa cập nhật",
                ],
                [
                  "Số lượng tuyển",
                  job.headcount ? `${job.headcount} người` : "Theo thông báo",
                ],
                ["Ngày đăng", calendarDate(job.created_at)],
                ["Hạn nộp hồ sơ", calendarDate(job.expires_at)],
              ].map(([label, value]) => (
                <div className="jd-summary-row" key={label}>
                  <span>{label}</span>
                  <strong>{value}</strong>
                </div>
              ))}
            </section>
            <section className="jd-card jd-apply-card">
              <span className="jd-apply-icon">
                <FileText size={25} />
              </span>
              <h2>Nộp hồ sơ ứng tuyển</h2>
              <p>
                Chọn CV và gửi lời nhắn để giới thiệu bản thân với doanh nghiệp.
              </p>
              <div>
                <CalendarDays size={16} />
                <span>
                  Hạn nộp hồ sơ<strong>{calendarDate(job.expires_at)}</strong>
                </span>
              </div>
              <button
                className="button button-primary full"
                onClick={openApply}
              >
                Nộp hồ sơ <Send size={16} />
              </button>
            </section>
            <section className="jd-card jd-company-sidebar">
              <span className="jd-sidebar-company-logo">
                <CompanyLogo
                  companyName={job.company_name}
                  logo={job.company_logo}
                  fallbackText={logo}
                />
              </span>
              <h2>{job.company_name}</h2>
              <p>{company?.industry || job.category}</p>
              <div>
                <MapPin size={15} />
                {job.address ||
                  company?.location ||
                  [job.district, job.location].filter(Boolean).join(", ")}
              </div>
              {company?.size && (
                <div>
                  <Users size={15} />
                  {company.size}
                </div>
              )}
              <Link className="link-arrow" to={`/companies/${job.company_id}`}>
                Khám phá công ty <ArrowRight size={15} />
              </Link>
            </section>
            {related.length > 0 && (
              <section className="jd-card jd-related">
                <h2>Việc làm cùng ngành</h2>
                {related.map((item) => (
                  <JobCard key={item.id} job={item} />
                ))}
              </section>
            )}
          </aside>
        )}
      </div>
      {!embedded && showSticky && !showApply && (
        <div className="jd-sticky">
          <div className="container">
            <span className="jd-sticky-logo">
              <CompanyLogo
                companyName={job.company_name}
                logo={job.company_logo}
                fallbackText={logo}
              />
            </span>
            <div>
              <strong>{job.title}</strong>
              <small>{job.company_name}</small>
            </div>
            <span className="jd-sticky-salary">
              {money(job.salary_min, job.salary_max)}
            </span>
            <button
              className="button button-outline"
              onClick={save}
              disabled={saving}
              aria-label={saved ? "Bỏ lưu việc làm" : "Lưu việc làm"}
              aria-pressed={saved}
            >
              <Bookmark size={18} fill={saved ? "currentColor" : "none"} />
            </button>
            <button className="button button-primary" onClick={openApply}>
              Ứng tuyển <Send size={16} />
            </button>
          </div>
        </div>
      )}
      {showApply && (
        <div
          className="modal-backdrop jd-modal-backdrop"
          onClick={() => {
            if (!pendingApply.current) setShowApply(false);
          }}
        >
          <section
            className="modal card jd-apply-modal"
            ref={dialog}
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="jd-apply-title"
          >
            <button
              className="modal-close"
              aria-label="Đóng cửa sổ ứng tuyển"
              disabled={submitting}
              onClick={() => setShowApply(false)}
            >
              <X size={20} />
            </button>
            <span className="jd-modal-icon">
              <Send size={25} />
            </span>
            <span className="eyebrow">BƯỚC TIẾN TIẾP THEO</span>
            <h2 id="jd-apply-title">Ứng tuyển</h2>
            <p className="jd-modal-job">
              {job.title}
              <small>{job.company_name}</small>
            </p>
            {resumeLoading ? (
              <p role="status">Đang tải hồ sơ của bạn…</p>
            ) : resumeError ? (
              <>
                <p className="form-error" role="alert">
                  {resumeError}
                </p>
                <button
                  className="button button-outline"
                  onClick={() => setResumeRevision((value) => value + 1)}
                >
                  Tải lại hồ sơ
                </button>
              </>
            ) : resumes.length ? (
              <form className="stack-form" onSubmit={apply}>
                <div className="jd-form-field">
                  <label htmlFor="jd-resume-select">Chọn hồ sơ</label>
                  <select
                    id="jd-resume-select"
                    required
                    value={resumeId}
                    disabled={submitting}
                    onChange={(event) => setResumeId(event.target.value)}
                  >
                    {resumes.map((resume) => (
                      <option value={resume.id} key={resume.id}>
                        {resume.title}
                      </option>
                    ))}
                  </select>
                  <Link
                    to={`/resumes/${resumeId}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Xem hồ sơ đã chọn <ArrowUpRight size={13} />
                  </Link>
                </div>
                <div className="jd-form-field">
                  <label htmlFor="jd-apply-message">
                    Lời nhắn cho nhà tuyển dụng
                  </label>
                  <textarea
                    id="jd-apply-message"
                    maxLength={legacy ? 450 : 1500}
                    rows={4}
                    value={message}
                    disabled={submitting}
                    onChange={(event) => setMessage(event.target.value)}
                    placeholder="Giới thiệu ngắn về kinh nghiệm và lý do bạn phù hợp với vị trí..."
                  />
                  <small>
                    {message.length}/{legacy ? 450 : 1500} ký tự
                  </small>
                </div>
                {applyError && (
                  <p className="form-error" role="alert">
                    {applyError}
                  </p>
                )}
                <button
                  className="button button-primary full"
                  disabled={submitting || !resumeId}
                >
                  {submitting ? "Đang gửi hồ sơ…" : "Xác nhận ứng tuyển"}
                  <Send size={16} />
                </button>
              </form>
            ) : (
              <div className="jd-no-resume">
                <FileText size={30} />
                <h3>Bạn chưa có hồ sơ ứng tuyển</h3>
                <p>Tạo hồ sơ và tải lên CV trước khi gửi đến doanh nghiệp.</p>
                <Link
                  className="button button-primary"
                  to="/dashboard?tab=resumes"
                >
                  Tạo hồ sơ <ArrowRight size={15} />
                </Link>
              </div>
            )}
          </section>
        </div>
      )}
      {showReport && (
        <div className="modal-backdrop">
          <section
            className="modal card"
            role="dialog"
            aria-modal="true"
            aria-label="Báo cáo tin"
          >
            <button
              className="modal-close"
              onClick={() => setShowReport(false)}
              aria-label="Đóng báo cáo"
            >
              <X size={20} />
            </button>
            <h2>Báo cáo tin không phù hợp</h2>
            <form className="stack-form" onSubmit={report}>
              <label>
                Lý do
                <textarea
                  required
                  minLength={10}
                  maxLength={1200}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              </label>
              <button className="button button-primary">Gửi báo cáo</button>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
