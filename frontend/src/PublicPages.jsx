import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { BriefcaseBusiness } from "lucide-react";
import { api } from "./api";
import { CareerJobs } from "./CareerJobs";
import { ForestHome } from "./ForestHome";
import { CompanyProfile } from "./CompanyProfile";
import { JobDetailPage } from "./JobDetailPage";
import { JobCard } from "./JobCard";
export { JobCard };
import { CompanyLogo } from "./CompanyLogo";
import { companySources } from "./companySources";
import "./company-directory.css";

export function Home({ user, notify }) {
  return <ForestHome user={user} notify={notify} />;
}

export function EmptyState({ title, text }) {
  return (
    <div className="empty-state">
      <span>
        <BriefcaseBusiness size={30} />
      </span>
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}

export function Jobs({ user, notify }) {
  return <CareerJobs user={user} notify={notify} />;
}

export function JobDetail({ user, notify }) {
  return <JobDetailPage user={user} notify={notify} />;
}

export function Company() {
  return <CompanyProfile />;
}

export function CompanyDirectory() {
  const [params, setParams] = useSearchParams();
  const [keyword, setKeyword] = useState(params.get("keyword") || "");
  const [industryFilter, setIndustryFilter] = useState("");
  const [cityFilter, setCityFilter] = useState("");
  const [sizeFilter, setSizeFilter] = useState("");
  const [sortBy, setSortBy] = useState("RECENT");
  const [data, setData] = useState({ items: [], total: 0, page: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const apiKeyword = params.get("keyword") || "";

  useEffect(() => {
    setKeyword(apiKeyword);
    const controller = new AbortController();
    const buildUrl = (pg) => {
      const qs = new URLSearchParams();
      if (apiKeyword) qs.set("keyword", apiKeyword);
      if (pg > 1) qs.set("page", String(pg));
      const s = qs.toString();
      return `/companies${s ? "?" + s : ""}`;
    };

    async function loadAllCompanies() {
      setLoading(true);
      setError("");
      try {
        const first = await api(buildUrl(1), { signal: controller.signal });
        let allItems = Array.isArray(first?.items) ? [...first.items] : [];
        const total = Number(first?.total || allItems.length);
        const pageCount = allItems.length > 0 ? Math.ceil(total / allItems.length) : 1;
        if (total > allItems.length && pageCount > 1) {
          const rest = await Promise.all(
            Array.from({ length: pageCount - 1 }, (_, i) =>
              api(buildUrl(i + 2), { signal: controller.signal }),
            ),
          );
          for (const r of rest) {
            if (Array.isArray(r?.items)) allItems = allItems.concat(r.items);
          }
        }
        if (!controller.signal.aborted) {
          setData({ items: allItems, total, page: 1 });
        }
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadAllCompanies();
    return () => controller.abort();
  }, [apiKeyword]);

  const inferIndustry = (c) => {
    if (c.industry) return c.industry;
    const text = `${c.name || ""} ${c.description || ""}`.toLowerCase();
    if (/ngân hàng|bank|tài chính|fintech|momo|vnpay/.test(text)) return "Công nghệ tài chính";
    if (/thương mại điện tử|shopee|tiki/.test(text)) return "Thương mại điện tử";
    if (/viễn thông|telecom|5g|an ninh mạng|cyber/.test(text)) return "Viễn thông & Bảo mật";
    if (/giáo dục|đào tạo|khai minh/.test(text)) return "Giáo dục";
    if (/thương mại|tiêu dùng|masan|vinamilk|sông việt/.test(text)) return "Thương mại";
    if (/phần mềm|công nghệ|ai|cloud|vng|fpt|kms|enouvo|misa|cmc|an hòa/.test(text)) return "Công nghệ thông tin";
    return "Doanh nghiệp";
  };

  const inferSize = (c) => {
    if (c.size) return c.size;
    const text = `${c.name || ""} ${c.description || ""}`.toLowerCase();
    if (/tập đoàn|ngân hàng|tổng công ty|vinamilk|fpt|viettel|shopee|momo|vnpay|masan|tiki/.test(text)) {
      return "Trên 500 nhân viên";
    }
    if (/kms|misa|cmc|enouvo|an hòa/.test(text)) return "100 – 500 nhân viên";
    return "Dưới 100 nhân viên";
  };

  const extractCity = (loc = "") => {
    const s = String(loc);
    if (/hồ chí minh|tp\.?\s*hcm|thủ đức|quận 1|quận 7/i.test(s)) return "Hồ Chí Minh";
    if (/hà nội|nam từ liêm|cửa nam/i.test(s)) return "Hà Nội";
    if (/cần thơ|ninh kiều/i.test(s)) return "Cần Thơ";
    if (/đà nẵng/i.test(s)) return "Đà Nẵng";
    return s.split(",").at(-1)?.trim() || "Toàn quốc";
  };

  const fallbackCovers = {
    1: "/images/company-cover.jpg",
    2: "/company-media/kms-cover.jpg",
    3: "/company-media/enouvo-cover.jpg",
  };

  const getCover = (c) => {
    const src = companySources[c.id];
    if (src?.cover) return src.cover;
    return fallbackCovers[c.id] || c.logo || "/images/company-cover.jpg";
  };

  const industries = Array.from(
    new Set((data.items || []).map((c) => inferIndustry(c)).filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b, "vi"));

  const cities = Array.from(
    new Set((data.items || []).map((c) => extractCity(c.location)).filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b, "vi"));

  const sizes = ["Dưới 100 nhân viên", "100 – 500 nhân viên", "Trên 500 nhân viên"];

  const filteredItems = (data.items || [])
    .filter((c) => {
      if (industryFilter && inferIndustry(c) !== industryFilter) return false;
      if (cityFilter && extractCity(c.location) !== cityFilter) return false;
      if (sizeFilter && inferSize(c) !== sizeFilter) return false;
      return true;
    })
    .sort((a, b) => {
      if (sortBy === "MOST_JOBS") return Number(b.job_count || 0) - Number(a.job_count || 0);
      if (sortBy === "NAME_ASC") return String(a.name || "").localeCompare(String(b.name || ""), "vi");
      return 0;
    });

  const hasClientFilter = Boolean(industryFilter || cityFilter || sizeFilter);
  const visibleCompanies = filteredItems;

  const submitSearch = (e) => {
    e.preventDefault();
    const trimmed = keyword.trim();
    setParams(trimmed ? { keyword: trimmed } : {});
  };

  return (
    <main className="company-directory-page">
      <div className="cd-wrap">
        <header className="cd-hero">
          <h1>Doanh nghiệp</h1>
          <p>Khám phá các công ty hàng đầu đang tuyển dụng trên TRUCHA</p>
        </header>

        <form className="cd-search-bar" onSubmit={submitSearch}>
          <input
            type="text"
            aria-label="Tìm theo tên công ty, lĩnh vực hoặc địa điểm"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Tìm theo tên công ty, lĩnh vực hoặc địa điểm"
          />
          <button type="submit">Tìm kiếm</button>
        </form>

        <div className="cd-filter-row">
          <div className="cd-filter-left">
            <select
              className="cd-pill-select"
              aria-label="Lĩnh vực"
              value={industryFilter}
              onChange={(e) => setIndustryFilter(e.target.value)}
            >
              <option value="">Lĩnh vực</option>
              {industries.map((ind) => (
                <option key={ind} value={ind}>{ind}</option>
              ))}
            </select>

            <select
              className="cd-pill-select"
              aria-label="Địa điểm"
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
            >
              <option value="">Địa điểm</option>
              {cities.map((city) => (
                <option key={city} value={city}>{city}</option>
              ))}
            </select>

            <select
              className="cd-pill-select"
              aria-label="Quy mô"
              value={sizeFilter}
              onChange={(e) => setSizeFilter(e.target.value)}
            >
              <option value="">Quy mô</option>
              {sizes.map((sz) => (
                <option key={sz} value={sz}>{sz}</option>
              ))}
            </select>
          </div>

          <div className="cd-filter-right">
            <select
              className="cd-pill-select"
              aria-label="Sắp xếp"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="RECENT">Mới cập nhật</option>
              <option value="MOST_JOBS">Nhiều vị trí nhất</option>
              <option value="NAME_ASC">Tên A – Z</option>
            </select>
          </div>
        </div>

        <div className="cd-count-bar">
          <h2>
            {hasClientFilter
              ? `${filteredItems.length} doanh nghiệp phù hợp`
              : `${data.total} doanh nghiệp`}
          </h2>
        </div>

        {error && <p className="inline-error">{error}</p>}

        <div className="cd-grid-area">
          {loading && !data.items.length ? (
            <div className="cd-loading">Đang tải doanh nghiệp…</div>
          ) : visibleCompanies.length ? (
            <div className="cd-grid-3">
              {visibleCompanies.map((c) => {
                const src = companySources[c.id];
                const isBrand = src?.coverKind === "brand";
                const coverUrl = getCover(c);
                const jobCount = Number(c.job_count || 0);

                return (
                  <Link className="cd-photo-card" key={c.id} to={`/companies/${c.id}`}>
                    <div className={`cd-photo-box${isBrand ? " is-brand" : ""}`}>
                      <img src={coverUrl} alt={c.name} loading="lazy" />
                    </div>
                    <div className="cd-card-logo-row">
                      <CompanyLogo
                        companyName={c.name}
                        logo={c.logo}
                        fallbackText={c.name.includes("CMC") ? "CMC" : null}
                        size={44}
                        className="cd-card-logo-badge"
                      />
                    </div>
                    <div className="cd-photo-body">
                      <h3>{c.name}</h3>
                      <div className="cd-photo-meta">
                        <span>{c.location || extractCity(c.location)}</span>
                      </div>
                      <p className="cd-photo-desc">
                        {c.description || "Đơn vị tiên phong mang đến môi trường làm việc chuyên nghiệp và cơ hội phát triển."}
                      </p>
                      <span className="cd-photo-link">
                        {jobCount > 0 ? `${jobCount} vị trí đang mở` : "Xem công ty"} &nbsp;→
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="cd-empty-box">
              <h3>Chưa tìm thấy doanh nghiệp</h3>
              <p>Thử từ khóa khác hoặc xóa bộ lọc tìm kiếm.</p>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
