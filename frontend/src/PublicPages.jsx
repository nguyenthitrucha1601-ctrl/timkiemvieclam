import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, BriefcaseBusiness, ChevronLeft, ChevronRight, MapPin, Search, ShieldCheck } from "lucide-react";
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
  const [data, setData] = useState({ items: [], total: 0, page: 1 });
  const [error, setError] = useState("");
  const query = params.toString();
  useEffect(() => {
    api(`/companies${query ? "?" + query : ""}`)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [query]);
  const visibleCompanies = data.items;
  return (
    <main className="container section company-directory-page">
      <div className="center-heading">
        <span className="eyebrow">KẾT NỐI ĐỘI NGŨ</span>
        <h1>Khám phá doanh nghiệp</h1>
        <p>Tìm hiểu doanh nghiệp thật. Tin tuyển dụng trên bản demo chỉ mang tính minh họa.</p>
      </div>
      <form
        className="search-bar company-search"
        onSubmit={(e) => {
          e.preventDefault();
          setParams(keyword.trim() ? { keyword: keyword.trim() } : {});
        }}
      >
        <Search size={20} />
        <input
          aria-label="Tìm doanh nghiệp"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="Tên công ty hoặc địa điểm..."
        />
        <button className="button button-primary">Tìm doanh nghiệp</button>
      </form>
      {error && <p className="inline-error">{error}</p>}
      <div className="results-heading">
        <h2>{data.total} doanh nghiệp</h2>
        <span className="results-count">Trang {data.page}</span>
      </div>
      {data.items.length ? (
        <div className="job-grid">
          {visibleCompanies.map((c) => (
            <Link
              className="card company-card"
              key={c.id}
              to={`/companies/${c.id}`}
            >
              {companySources[c.id]?.cover && (
                <div className={`company-card-visual${companySources[c.id].coverKind === "brand" ? " company-card-visual-brand" : ""}`}>
                  <img
                    className="company-card-photo"
                    src={companySources[c.id].cover}
                    alt={`Hình ảnh ${companySources[c.id].coverLabel}`}
                    loading="lazy"
                  />
                </div>
              )}
              <CompanyLogo
                companyName={c.name}
                logo={c.logo}
                fallbackText={c.name.includes("CMC") ? "CMC" : null}
                className="company-monogram"
              />
              <h3>
                {c.name}{" "}
                {c.verification === "APPROVED" && (
                  <ShieldCheck size={17} className="verified" />
                )}
              </h3>
              <small>
                <MapPin size={14} />
                {c.location || "Chưa cập nhật địa điểm"}
              </small>
              <p>
                {c.description ||
                  "Thông tin giới thiệu công ty đang được cập nhật."}
              </p>
              <span className="link-arrow">
                {c.job_count} vị trí đang mở <ArrowRight size={16} />
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <EmptyState
          title="Chưa tìm thấy doanh nghiệp"
          text="Thử từ khóa khác hoặc xóa bộ lọc tìm kiếm."
        />
      )}
      <div className="pagination">
        <button
          disabled={data.page <= 1}
          onClick={() =>
            setParams({
              ...Object.fromEntries(params),
              page: String(data.page - 1),
            })
          }
        >
          <ChevronLeft size={18} />
          Trước
        </button>
        <span>
          {data.page} / {Math.max(1, Math.ceil(data.total / 12))}
        </span>
        <button
          disabled={data.page * 12 >= data.total}
          onClick={() =>
            setParams({
              ...Object.fromEntries(params),
              page: String(data.page + 1),
            })
          }
        >
          Sau
          <ChevronRight size={18} />
        </button>
      </div>
    </main>
  );
}
