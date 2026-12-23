import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Bookmark,
  BriefcaseBusiness,
  Building2,
  Check,
  ChevronRight,
  Code2,
  FileText,
  GraduationCap,
  MapPin,
  Megaphone,
  Search,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { api } from "./api";
import { JobCard } from "./JobCard";
import { CompanyLogo } from "./CompanyLogo";
import { companySources } from "./companySources";
import { useBookmarkUpdates } from "./useBookmarkUpdates";

const featuredOffices = [
  { id: 34, name: "VNG", location: "VNG Campus · TP. Hồ Chí Minh" },
  { id: 35, name: "FPT Software", location: "Văn phòng FPT Software" },
  { id: 43, name: "Enouvo", location: "Văn phòng Đà Nẵng" },
];

const categoryIcons = [
  Code2,
  Megaphone,
  GraduationCap,
  Wallet,
  BriefcaseBusiness,
  Users,
  Building2,
];
export function ForestHome({ user, notify }) {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState({
    keyword: "",
    location: "",
    category: "",
  });
  const [saved, setSaved] = useState(new Set());
  const [busy, setBusy] = useState(new Set());
  useBookmarkUpdates(user, setSaved);
  useEffect(() => {
    document.title = "TRUCHA — Nền Tảng Tìm Việc Làm & Tuyển Dụng Uy Tín Hàng Đầu";
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute(
        "content",
        "Tìm kiếm việc làm mơ ước với hàng ngàn cơ hội nghề nghiệp từ các doanh nghiệp hàng đầu tại Việt Nam trên TRUCHA."
      );
    }
  }, []);

  useEffect(() => {
    const scrollToPhotos = () => {
      if (window.location.hash === "#company-photos") {
        requestAnimationFrame(() => document.getElementById("company-photos")?.scrollIntoView({ behavior: "instant" }));
      }
    };
    scrollToPhotos();
    window.addEventListener("hashchange", scrollToPhotos);
    return () => window.removeEventListener("hashchange", scrollToPhotos);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      api("/jobs", { signal: controller.signal }),
      api("/filters", { signal: controller.signal }),
      api("/companies", { signal: controller.signal }),
    ])
      .then(([jobs, filters, companies]) =>
        setData({ jobs, filters, companies }),
      )
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    setSaved(new Set());
    if (user?.role === "CANDIDATE")
      api("/candidate/bookmarks")
        .then((rows) => setSaved(new Set(rows.map((job) => job.id))))
        .catch(() => {});
  }, [user]);
  function submit(event) {
    event.preventDefault();
    const params = new URLSearchParams(
      Object.entries(search).filter(([, value]) => value.trim()),
    );
    navigate(`/jobs${params.size ? `?${params}` : ""}`);
  }
  async function save(id) {
    if (!user) return navigate("/login");
    if (user.role !== "CANDIDATE")
      return notify("Chức năng lưu việc dành cho ứng viên.");
    setBusy((current) => new Set(current).add(id));
    try {
      const exists = saved.has(id);
      await api(`/candidate/bookmarks/${id}`, {
        method: exists ? "DELETE" : "POST",
      });
      setSaved((current) => {
        const next = new Set(current);
        exists ? next.delete(id) : next.add(id);
        return next;
      });
      notify(
        exists
          ? "Đã bỏ lưu công việc."
          : "Đã lưu công việc vào danh sách của bạn.",
      );
    } catch (err) {
      notify(err.message);
    } finally {
      setBusy((current) => {
        const next = new Set(current);
        next.delete(id);
        return next;
      });
    }
  }
  return (
    <main className="forest-home">
      <section className="forest-hero">
        <div className="container forest-hero-inner">
          <span className="forest-hero-eyebrow">
            <span /> KẾT NỐI CƠ HỘI · KIẾN TẠO TƯƠNG LAI
          </span>
          <h1>
            Tìm kiếm công việc mơ ước, <em>nâng tầm sự nghiệp</em> tương lai
          </h1>
          <p>
            Khám phá cơ hội phù hợp với bạn. Kết nối với doanh nghiệp, chuẩn bị hồ sơ và bắt đầu hành trình mới.
          </p>
          <form className="forest-search" onSubmit={submit} role="search" aria-label="Tìm kiếm công việc">
            <label>
              <Search size={18} />
              <span>
                <small>Vị trí, từ khóa hoặc công ty</small>
                <input
                  aria-label="Từ khóa tìm việc"
                  placeholder="Bạn muốn tìm công việc gì?"
                  value={search.keyword}
                  onChange={(e) =>
                    setSearch({ ...search, keyword: e.target.value })
                  }
                />
              </span>
            </label>
            <label>
              <MapPin size={18} />
              <span>
                <small>Địa điểm</small>
                <select
                  aria-label="Địa điểm tìm việc"
                  value={search.location}
                  onChange={(e) =>
                    setSearch({ ...search, location: e.target.value })
                  }
                >
                  <option value="">Tất cả địa điểm</option>
                  {data?.filters.locations.map((location) => (
                    <option key={location}>{location}</option>
                  ))}
                </select>
              </span>
            </label>
            <label>
              <BriefcaseBusiness size={18} />
              <span>
                <small>Ngành nghề</small>
                <select
                  aria-label="Ngành nghề tìm việc"
                  value={search.category}
                  onChange={(e) =>
                    setSearch({ ...search, category: e.target.value })
                  }
                >
                  <option value="">Mọi ngành nghề</option>
                  {data?.filters.categories.map((category) => (
                    <option key={category}>{category}</option>
                  ))}
                </select>
              </span>
            </label>
            <button className="button button-primary" type="submit" aria-label="Tìm kiếm">
              <Search size={16} /> Tìm kiếm
            </button>
          </form>
        </div>
      </section>
      {error && (
        <p className="container inline-error" role="alert">
          {error}
        </p>
      )}
      <section id="company-photos" className="container forest-section featured-offices-section">
        <div className="forest-section-heading">
          <div>
            <span className="eyebrow">KHÔNG GIAN LÀM VIỆC</span>
            <h2>Hình ảnh doanh nghiệp thực tế</h2>
            <p>Ảnh từ website chính thức của các doanh nghiệp.</p>
          </div>
          <Link className="link-arrow" to="/companies">
            Xem doanh nghiệp <ArrowRight size={17} />
          </Link>
        </div>
        <div className="featured-offices-grid">
          {featuredOffices.map((office) => (
            <Link className="featured-office-card" to={`/companies/${office.id}`} key={office.id}>
              <img src={companySources[office.id].cover} alt={`Không gian làm việc ${office.name}`} loading="lazy" />
              <span className="featured-office-info">
                <strong>{office.name}</strong>
                <small>{office.location}</small>
              </span>
            </Link>
          ))}
        </div>
      </section>
      <section className="container forest-section">
        <div className="forest-section-heading">
          <div>
            <span className="eyebrow">KHÁM PHÁ CƠ HỘI</span>
            <h2>Ngành nghề nổi bật</h2>
            <p>Chọn lĩnh vực phù hợp để tìm bước tiến tiếp theo của bạn.</p>
          </div>
          <Link className="link-arrow" to="/jobs">
            Tất cả việc làm <ArrowRight size={17} />
          </Link>
        </div>
        <div className="forest-category-grid">
          {data?.filters.categories.map((category, index) => {
            const name = category.toLocaleLowerCase("vi-VN");
            const Icon = /it|công nghệ|phần mềm/.test(name)
              ? Code2
              : name.includes("marketing")
                ? Megaphone
                : name.includes("giáo dục")
                  ? GraduationCap
                  : name.includes("kế toán")
                    ? Wallet
                    : /nhân sự|chăm sóc/.test(name)
                      ? Users
                      : categoryIcons[index % categoryIcons.length];
            return (
              <Link
                className="forest-category-card"
                key={category}
                to={`/jobs?category=${encodeURIComponent(category)}`}
              >
                <span>
                  <Icon size={20} />
                </span>
                <strong>{category}</strong>
                <small>
                  Khám phá việc làm <ChevronRight size={14} />
                </small>
              </Link>
            );
          })}
        </div>
      </section>
      <section className="forest-jobs-section">
        <div className="container forest-section">
          <div className="forest-section-heading">
            <div>
              <span className="eyebrow">MỘT BƯỚC TIẾN MỚI</span>
              <h2>Cơ hội dành cho bạn</h2>
              <p>
                Các vị trí còn hạn tuyển dụng, được cập nhật từ doanh nghiệp.
              </p>
            </div>
            <Link className="button button-outline" to="/jobs">
              Xem tất cả <ArrowRight size={16} />
            </Link>
          </div>
          {!data && !error && <p role="status">Đang tải việc làm…</p>}
          <div className="forest-job-grid">
            {data?.jobs.items.map((job) => (
              <JobCard
                key={job.id}
                job={job}
                onSave={save}
                saved={saved.has(job.id)}
                busy={busy.has(job.id)}
              />
            ))}
          </div>
          {data?.jobs.total === 0 && (
            <div className="empty-state">
              <BriefcaseBusiness size={32} />
              <h3>Chưa có vị trí đang tuyển</h3>
              <p>Quay lại sau để khám phá những cơ hội mới.</p>
            </div>
          )}
        </div>
      </section>
      <section className="container forest-section">
        <div className="forest-section-heading">
          <div>
            <span className="eyebrow">CÙNG XÂY DỰNG TƯƠNG LAI</span>
            <h2>Kết nối với doanh nghiệp</h2>
            <p>Khám phá doanh nghiệp thật và các vị trí minh họa trong bản demo.</p>
          </div>
          <Link className="link-arrow" to="/companies">
            Tất cả doanh nghiệp <ArrowRight size={17} />
          </Link>
        </div>
        <div className="forest-company-grid">
          {data?.companies.items.slice(0, 6).map((company) => (
            <Link
              className="forest-company-card"
              to={`/companies/${company.id}`}
              key={company.id}
            >
              <CompanyLogo
                companyName={company.name}
                logo={company.logo}
                className="company-monogram"
              />
              <h3>{company.name}</h3>
              <p>
                <MapPin size={14} />
                {company.location || "Việt Nam"}
              </p>
              <span className="forest-company-open">
                {company.job_count} vị trí đang mở <ArrowRight size={14} />
              </span>
            </Link>
          ))}
        </div>
      </section>
      <section className="container forest-cv-banner">
        <div>
          <span className="forest-hero-eyebrow">
            <Sparkles size={15} /> SẴN SÀNG CHO CƠ HỘI MỚI
          </span>
          <h2>
            Một hồ sơ chỉn chu.
            <br />
            Một khởi đầu tự tin.
          </h2>
          <p>
            Chuẩn bị CV của bạn, lưu công việc yêu thích
            <br className="desktop-break" /> và theo dõi tiến trình ứng tuyển
            tại một nơi.
          </p>
          <Link
            className="button button-white"
            to={
              user?.role === "CANDIDATE"
                ? "/dashboard?tab=resumes"
                : user
                  ? "/dashboard"
                  : "/register"
            }
          >
            Chuẩn bị hồ sơ <ArrowRight size={17} />
          </Link>
        </div>
        <div className="forest-cv-art" aria-hidden="true">
          <div className="forest-paper">
            <span className="forest-paper-avatar">
              <Users size={27} />
            </span>
            <div>
              <b>HỒ SƠ CỦA BẠN</b>
              <i />
              <i />
            </div>
            <hr />
            <strong>KINH NGHIỆM & KỸ NĂNG</strong>
            <i />
            <i />
            <i />
            <strong>HỌC VẤN</strong>
            <i />
            <i />
            <span className="forest-paper-check">
              <Check size={16} /> Sẵn sàng ứng tuyển
            </span>
          </div>
          <span className="forest-floating-icon">
            <FileText size={26} />
          </span>
          <span className="forest-floating-icon secondary">
            <Bookmark size={23} />
          </span>
        </div>
      </section>
      <section className="container forest-section forest-steps">
        <div className="forest-section-heading">
          <div>
            <span className="eyebrow">HÀNH TRÌNH CỦA BẠN</span>
            <h2>Ba bước đến cơ hội mới</h2>
          </div>
        </div>
        <div>
          {[
            [
              "01",
              Search,
              "Tìm công việc phù hợp",
              "Khám phá việc làm theo ngành nghề, kỹ năng và địa điểm.",
            ],
            [
              "02",
              FileText,
              "Chuẩn bị hồ sơ",
              "Tải lên CV thể hiện kinh nghiệm và thế mạnh của bạn.",
            ],
            [
              "03",
              Check,
              "Kết nối với doanh nghiệp",
              "Nộp hồ sơ, theo dõi phản hồi và cập nhật kết quả tuyển dụng.",
            ],
          ].map(([number, Icon, title, text]) => (
            <article key={number}>
              <span>
                <Icon size={23} />
              </span>
              <small>{number}</small>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>
      {/* Structured data JSON-LD for Search Engines / Google Jobs */}
      {data?.jobs?.items?.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "ItemList",
              "itemListElement": data.jobs.items.slice(0, 10).map((job, index) => ({
                "@type": "ListItem",
                "position": index + 1,
                "item": {
                  "@type": "JobPosting",
                  "title": job.title,
                  "description": job.description || job.title,
                  "datePosted": job.created_at || new Date().toISOString(),
                  "validThrough": job.expires_at || undefined,
                  "employmentType": job.job_type || "FULL_TIME",
                  "hiringOrganization": {
                    "@type": "Organization",
                    "name": job.company_name,
                    "sameAs": `http://localhost:5174/companies/${job.company_id}`
                  },
                  "jobLocation": {
                    "@type": "Place",
                    "address": {
                      "@type": "PostalAddress",
                      "addressLocality": job.location || "Việt Nam",
                      "addressCountry": "VN"
                    }
                  },
                  "baseSalary": job.salary_min ? {
                    "@type": "MonetaryAmount",
                    "currency": "VND",
                    "value": {
                      "@type": "QuantitativeValue",
                      "minValue": job.salary_min,
                      "maxValue": job.salary_max || job.salary_min,
                      "unitText": "MONTH"
                    }
                  } : undefined
                }
              }))
            })
          }}
        />
      )}
    </main>
  );
}
