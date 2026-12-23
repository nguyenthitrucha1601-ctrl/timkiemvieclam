import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  BriefcaseBusiness,
  Building2,
  Check,
  ChevronRight,
  Globe2,
  HeartHandshake,
  Layers3,
  MapPin,
  Monitor,
  Share2,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import { api, money, workTypes } from "./api";
import { JobCard } from "./JobCard";
import { CompanyLogo } from "./CompanyLogo";
import { ReportViolationButton, VerifiedCompanyBadge } from "./ReportButton";
import { companySources } from "./companySources";

const storageKey = "jobportal.savedCompanies";
function savedCompanies() {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}
function ProfileEmpty({ title, text }) {
  return (
    <div className="company-profile-empty">
      <Building2 size={29} />
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}
export function CompanyProfile() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("intro");
  const [saved, setSaved] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setError("");
    setTab("intro");
    setNotice("");
    setSaved(savedCompanies().includes(id));
    api(`/companies/${id}`, { signal: controller.signal })
      .then(setData)
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      });
    return () => controller.abort();
  }, [id]);
  function saveCompany() {
    const next = !saved;
    try {
      const list = savedCompanies().filter((value) => value !== id);
      if (next) list.push(id);
      localStorage.setItem(storageKey, JSON.stringify(list));
      setSaved(next);
      setNotice(
        next ? "Đã lưu công ty trên trình duyệt này." : "Đã bỏ lưu công ty.",
      );
    } catch {
      setNotice("Không thể lưu công ty trên trình duyệt. Vui lòng thử lại.");
    }
  }
  async function shareCompany() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setNotice("Đã sao chép liên kết hồ sơ công ty.");
    } catch {
      setNotice(`Liên kết hồ sơ công ty: ${window.location.href}`);
    }
  }
  if (error)
    return (
      <main className="container section">
        <p className="inline-error" role="alert">
          {error}
        </p>
        <Link to="/companies">← Về danh sách doanh nghiệp</Link>
      </main>
    );
  if (!data)
    return (
      <main className="container section" role="status">
        Đang tải hồ sơ công ty…
      </main>
    );
  const { company, jobs } = data;
  const source = companySources[company.id];
  const isSampleCompany = [1, 2, 3].includes(Number(company.id));
  const types = [
    ...new Set(
      jobs
        .map((job) => workTypes[job.work_type] || job.work_type)
        .filter(Boolean),
    ),
  ];
  const categories = [
    ...new Set(jobs.map((job) => job.category).filter(Boolean)),
  ];
  const logo = company.name.includes("CMC") ? "CMC" : company.name
    .replace(/^Công ty\s+/i, "")
    .split(/\s+/)[0]
    .slice(0, 4)
    .toUpperCase();
  const mapUrl = `https://maps.google.com/maps?q=${encodeURIComponent(company.location || "Việt Nam")}&z=12&output=embed`;
  const mapLink = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(company.location || company.name)}`;
  const tabs = [
    ["intro", "Giới thiệu chung", Building2],
    ["culture", "Môi trường làm việc", Users],
    ["benefits", "Quyền lợi & Đãi ngộ", HeartHandshake],
    ["jobs", "Tuyển dụng đang mở", BriefcaseBusiness],
  ];
  return (
    <main className="company-profile">
      <section
        className={`company-profile-cover${source?.coverKind === "brand" ? " company-profile-cover-brand" : ""}`}
        aria-label={source?.cover ? `Ảnh ${source.coverLabel}` : "Ảnh bìa minh họa không gian văn phòng xanh"}
        style={source?.cover ? { backgroundImage: `url(${source.cover})` } : undefined}
      >
        <div className="container company-cover-content">
          <div className="company-profile-breadcrumb">
            <Link to="/companies">Doanh nghiệp</Link>
            <ChevronRight size={14} />
            <span>Hồ sơ công ty</span>
          </div>
          <div className="company-cover-tags">
            <span>
              <Building2 size={14} /> Hồ sơ doanh nghiệp
            </span>
            <span>{jobs.length} vị trí đang mở</span>
          </div>
        </div>
        {source?.coverSource && (
          <a className="company-cover-credit" href={source.coverSource} target="_blank" rel="noreferrer">
            Ảnh: {source.coverLabel} · Xem nguồn
          </a>
        )}
      </section>
      <section className="company-profile-top">
        <div className="container">
          <article className="company-profile-identity">
            <div className="company-profile-logo">
              <CompanyLogo
                companyName={company.name}
                logo={company.logo}
              />
            </div>
            <div className="company-profile-title">
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <h1 style={{ margin: 0 }}>{company.name}</h1>
                <VerifiedCompanyBadge verified={company.verified} />
              </div>
              <p>
                {company.description ||
                  "Khám phá thông tin doanh nghiệp và cơ hội nghề nghiệp đang mở."}
              </p>
              <div className="company-profile-links">
                {company.location && (
                  <span>
                    <MapPin size={14} />
                    {company.location}
                  </span>
                )}
                {company.size && (
                  <span>
                    <Users size={14} />
                    {company.size}
                  </span>
                )}
                {company.industry && (
                  <span>
                    <Layers3 size={14} />
                    {company.industry}
                  </span>
                )}
              </div>
            </div>
            <div className="company-profile-actions">
              <button
                className={`button ${saved ? "button-outline" : "button-primary"}`}
                aria-pressed={saved}
                onClick={saveCompany}
              >
                {saved ? <Check size={17} /> : <Bookmark size={17} />}
                {saved ? "Đã lưu công ty" : "Lưu công ty"}
              </button>
              <button className="company-share-button" onClick={shareCompany}>
                <Share2 size={16} />
                <span>Chia sẻ</span>
              </button>
            </div>
          </article>
          {notice && (
            <p className="company-profile-notice" role="status">
              {notice}
            </p>
          )}
        </div>
      </section>
      <nav className="company-profile-tabs" aria-label="Nội dung hồ sơ công ty">
        <div className="container" role="tablist">
          {tabs.map(([key, label, Icon]) => (
            <button
              key={key}
              id={`company-tab-${key}`}
              role="tab"
              aria-selected={tab === key}
              aria-controls="company-profile-panel"
              className={tab === key ? "active" : ""}
              onClick={() => setTab(key)}
            >
              <Icon size={16} />
              {label}
              {key === "jobs" && <span>{jobs.length}</span>}
            </button>
          ))}
        </div>
      </nav>
      <div className="container company-profile-body">
        <div
          id="company-profile-panel"
          role="tabpanel"
          aria-labelledby={`company-tab-${tab}`}
          className="company-profile-main"
        >
          {tab === "intro" && (
            <>
              <section className="company-profile-panel company-about-panel">
                <span className="company-panel-eyebrow">
                  VỀ {company.name.toLocaleUpperCase("vi-VN")}
                </span>
                <h2>
                  Khám phá doanh nghiệp
                  <br />
                  và cơ hội nghề nghiệp của bạn
                </h2>
                <p className="company-profile-prose">
                  {company.description ||
                    "Thông tin giới thiệu doanh nghiệp đang được cập nhật."}
                </p>
                <div className="company-values-grid">
                  <article>
                    <span>
                      <Layers3 size={19} />
                    </span>
                    <h3>Lĩnh vực hoạt động</h3>
                    <p>{company.industry || "Thông tin đang được cập nhật."}</p>
                  </article>
                  <article>
                    <span>
                      <BriefcaseBusiness size={19} />
                    </span>
                    <h3>Cơ hội nghề nghiệp</h3>
                    <p>
                      {jobs.length
                        ? `${jobs.length} vị trí đang mở. Khám phá công việc phù hợp với kinh nghiệm và kỹ năng của bạn.`
                        : "Các cơ hội mới sẽ xuất hiện tại đây khi doanh nghiệp đăng tuyển."}
                    </p>
                  </article>
                </div>
              </section>
              <section className="company-profile-panel company-open-jobs-panel">
                <div className="company-panel-heading">
                  <h2>Vị trí đang tuyển dụng ({jobs.length})</h2>
                  {jobs.length > 0 && (
                    <button className="text-button" onClick={() => setTab("jobs")}>
                      Xem tất cả <ArrowRight size={14} />
                    </button>
                  )}
                </div>
                {jobs.length ? (
                  <div className="company-jobs-list" style={{ display: "grid", gap: 12 }}>
                    {jobs.slice(0, 4).map((job) => (
                      <JobCard key={job.id} job={job} />
                    ))}
                  </div>
                ) : (
                  <div className="company-jobs-empty-box">
                    <BriefcaseBusiness size={28} color="#a77b4f" />
                    <strong>Hiện chưa có vị trí tuyển dụng đang mở.</strong>
                    <span>Các cơ hội mới sẽ hiển thị ngay tại đây khi doanh nghiệp đăng tuyển.</span>
                    <Link to="/jobs" className="button button-primary" style={{ marginTop: 6 }}>
                      Khám phá việc làm khác
                    </Link>
                  </div>
                )}
              </section>
            </>
          )}
          {tab === "culture" && (
            <section className="company-profile-panel">
              <span className="company-panel-eyebrow">MÔI TRƯỜNG LÀM VIỆC</span>
              <h2>Cách làm việc tại {company.name}</h2>
              <p className="company-profile-prose">
                Khám phá hình thức làm việc được doanh nghiệp công bố trong các
                vị trí đang tuyển.
              </p>
              {types.length ? (
                <div className="company-working-types">
                  {types.map((type) => (
                    <article key={type}>
                      <Monitor size={26} />
                      <h3>{type}</h3>
                    </article>
                  ))}
                </div>
              ) : (
                <ProfileEmpty
                  title="Thông tin đang được cập nhật"
                  text="Hình thức làm việc sẽ xuất hiện cùng các tin tuyển dụng mới."
                />
              )}
            </section>
          )}
          {tab === "benefits" && (
            <section className="company-profile-panel">
              <span className="company-panel-eyebrow">QUYỀN LỢI & ĐÃI NGỘ</span>
              <h2>Quyền lợi dành cho ứng viên</h2>
              <p className="company-profile-prose">
                Quyền lợi được công bố theo từng vị trí tuyển dụng.
              </p>
              {jobs.some((job) => job.benefits) ? (
                jobs
                  .filter((job) => job.benefits)
                  .map((job) => (
                    <article className="company-benefit-row" key={job.id}>
                      <span>
                        <HeartHandshake size={23} />
                      </span>
                      <div>
                        <Link to={`/jobs/${job.id}`}>
                          <h3>{job.title}</h3>
                        </Link>
                        <p>{job.benefits}</p>
                      </div>
                    </article>
                  ))
              ) : (
                <ProfileEmpty
                  title="Thông tin đang được cập nhật"
                  text="Bạn có thể xem quyền lợi khi doanh nghiệp công bố vị trí tuyển dụng mới."
                />
              )}
            </section>
          )}
          {tab === "jobs" && (
            <section className="company-profile-panel">
              <div className="company-panel-heading">
                <div>
                  <span className="company-panel-eyebrow">
                    CƠ HỘI NGHỀ NGHIỆP
                  </span>
                  <h2>Tuyển dụng đang mở</h2>
                  <p>
                    {jobs.length} vị trí tại {company.name}
                  </p>
                  <p>Các tin tuyển dụng trong bản demo chỉ để minh họa.</p>
                </div>
                <BriefcaseBusiness size={22} />
              </div>
              {jobs.length ? (
                jobs.map((job) => (
                  <JobCard
                    key={job.id}
                    job={{ ...job, company_name: company.name }}
                  />
                ))
              ) : (
                <ProfileEmpty
                  title="Chưa có vị trí đang tuyển"
                  text="Quay lại sau để khám phá những cơ hội mới từ doanh nghiệp."
                />
              )}
            </section>
          )}
        </div>
        <aside className="company-profile-aside">
          <section className="company-profile-panel company-info-card">
            <div className="company-panel-heading">
              <h2>Thông tin doanh nghiệp</h2>
              <Building2 size={18} />
            </div>
            <dl className="company-info-kv-list">
              <div>
                <dt>Địa chỉ</dt>
                <dd>
                  <strong>{company.location || "Đang cập nhật"}</strong>
                  {company.location && (
                    <a href={mapLink} target="_blank" rel="noreferrer" className="company-map-link">
                      Xem trên bản đồ <ArrowRight size={12} />
                    </a>
                  )}
                </dd>
              </div>
              <div>
                <dt>Quy mô nhân sự</dt>
                <dd><strong>{company.size || "Đang cập nhật"}</strong></dd>
              </div>
              <div>
                <dt>Ngành nghề</dt>
                <dd><strong>{company.industry || "Đang cập nhật"}</strong></dd>
              </div>
              {company.website && (
                <div>
                  <dt>Website</dt>
                  <dd>
                    <a href={company.website} target="_blank" rel="noreferrer" className="company-map-link">
                      {company.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                      <ArrowUpRight size={12} />
                    </a>
                  </dd>
                </div>
              )}
              <div>
                <dt>Hình thức</dt>
                <dd><strong>{types.join(" / ") || "Toàn thời gian"}</strong></dd>
              </div>
            </dl>
          </section>
          <section className="company-profile-opportunity">
            <Sparkles size={23} />
            <h2>
              Cơ hội tiếp theo
              <br />
              của bạn bắt đầu tại đây.
            </h2>
            <p>Tìm hiểu vị trí phù hợp và kết nối với doanh nghiệp.</p>
            <button
              className="button button-white"
              onClick={() => setTab("jobs")}
            >
              Khám phá việc làm <ArrowRight size={15} />
            </button>
          </section>
        </aside>
      </div>
    </main>
  );
}
