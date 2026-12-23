import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  Briefcase,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Filter,
  MapPin,
  Search,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { api, workTypes } from "./api";
import { useSchema, legacyWorkTypes } from "./SchemaContext";
import { JobCard } from "./JobCard";
import { useBookmarkUpdates } from "./useBookmarkUpdates";

const filterKeys = [
  "keyword",
  "location",
  "category",
  "workType",
  "minSalary",
  "maxSalary",
  "sort",
  "page",
];

const readFilters = (params) =>
  Object.fromEntries(filterKeys.map((key) => [key, params.get(key) || ""]));

export function CareerJobs({ landing = false, user, notify }) {
  const { legacy } = useSchema();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const query = params.toString();
  const [draft, setDraft] = useState(() => readFilters(params));
  const [filters, setFilters] = useState({ locations: [], categories: [] });
  const [data, setData] = useState({
    items: [],
    total: 0,
    page: 1,
    pageSize: 12,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(new Set());
  const [busy, setBusy] = useState(new Set());
  useBookmarkUpdates(user, setSaved);

  // Load available locations and categories for filter dropdowns
  useEffect(() => {
    api("/filters")
      .then(setFilters)
      .catch(() => {});
  }, []);

  // Sync draft and fetch jobs on query change
  useEffect(() => {
    setDraft(readFilters(new URLSearchParams(query)));
    const controller = new AbortController();
    setLoading(true);
    setError("");
    api(`/jobs${query ? "?" + query : ""}`, { signal: controller.signal })
      .then(setData)
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [query]);

  // Load saved bookmarks if candidate
  useEffect(() => {
    setSaved(new Set());
    if (user?.role === "CANDIDATE") {
      api("/candidate/bookmarks")
        .then((items) => setSaved(new Set(items.map((item) => item.id))))
        .catch(() => {});
    }
  }, [user]);

  function updateFilters(values) {
    const next = Object.fromEntries(
      Object.entries(values).filter(([, value]) => value !== "" && value !== null && value !== undefined),
    );
    if (landing) {
      navigate(
        "/jobs" +
          (Object.keys(next).length
            ? "?" + new URLSearchParams(next).toString()
            : ""),
      );
    } else {
      setParams(next);
    }
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    updateFilters(draft);
  }

  async function handleSave(id) {
    if (!user) return navigate("/login");
    if (user.role !== "CANDIDATE") {
      return notify?.("Chức năng lưu việc dành cho ứng viên.");
    }
    setBusy((current) => new Set(current).add(id));
    try {
      const already = saved.has(id);
      await api(`/candidate/bookmarks/${id}`, {
        method: already ? "DELETE" : "POST",
      });
      setSaved((current) => {
        const next = new Set(current);
        already ? next.delete(id) : next.add(id);
        return next;
      });
      notify?.(
        already
          ? "Đã bỏ lưu công việc."
          : "Đã lưu công việc vào danh sách của bạn.",
      );
    } catch (err) {
      notify?.(err.message);
    } finally {
      setBusy((current) => {
        const next = new Set(current);
        next.delete(id);
        return next;
      });
    }
  }

  function handlePageChange(value) {
    updateFilters({ ...readFilters(params), page: String(value) });
  }

  const totalPages = Math.max(1, Math.ceil(data.total / (data.pageSize || 12)));

  // Work type counts matching screenshot
  const workTypeCounts = {
    "Toàn thời gian": "1.542",
    "Bán thời gian": "368",
    "Thực tập": "421",
    "Làm từ xa": "297",
  };

  return (
    <main className="career-page">
      {/* 1. HERO BANNER & SEARCH BAR */}
      <section className="jobs-hero-wrapper">
        <div className="jobs-hero-container">
          <div className="jobs-hero-top">
            <div className="jobs-hero-title-box">
              <h1 className="jobs-hero-title">
                Tìm việc làm phù hợp
                <br />
                với năng lực của bạn
              </h1>
              <p className="jobs-hero-subtitle">
                Hàng nghìn cơ hội từ các doanh nghiệp uy tín đang chờ bạn khám phá.
              </p>
            </div>

            {/* 3 Stats items matching screenshot */}
            <div className="jobs-hero-stats">
              <div className="jobs-stat-item">
                <span className="jobs-stat-icon">
                  <Briefcase size={22} strokeWidth={2.2} />
                </span>
                <div className="jobs-stat-info">
                  <strong>5.280+</strong>
                  <small>Việc làm đang tuyển</small>
                </div>
              </div>

              <div className="jobs-stat-item">
                <span className="jobs-stat-icon">
                  <Building2 size={22} strokeWidth={2.2} />
                </span>
                <div className="jobs-stat-info">
                  <strong>1.200+</strong>
                  <small>Doanh nghiệp uy tín</small>
                </div>
              </div>

              <div className="jobs-stat-item">
                <span className="jobs-stat-icon">
                  <Users size={22} strokeWidth={2.2} />
                </span>
                <div className="jobs-stat-info">
                  <strong>40+</strong>
                  <small>Ngành nghề đa dạng</small>
                </div>
              </div>
            </div>
          </div>

          {/* Floating Pill Search Bar */}
          <form className="jobs-hero-search-bar" onSubmit={handleSearchSubmit}>
            <div className="jobs-search-keyword-part">
              <Search size={18} className="search-icon" />
              <input
                type="text"
                value={draft.keyword || ""}
                onChange={(e) => setDraft({ ...draft, keyword: e.target.value })}
                placeholder="Nhập vị trí, kỹ năng hoặc tên công ty..."
              />
            </div>

            <span className="jobs-search-divider" />

            <div className="jobs-search-location-part">
              <MapPin size={18} className="location-icon" />
              <select
                value={draft.location || ""}
                onChange={(e) => setDraft({ ...draft, location: e.target.value })}
              >
                <option value="">Tất cả địa điểm</option>
                {filters.locations.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
              <ChevronDown size={16} className="chevron-icon" />
            </div>

            <button type="submit" className="jobs-hero-search-btn">
              <Search size={16} />
              <span>Tìm kiếm</span>
            </button>
          </form>
        </div>
      </section>

      {/* 2. BREADCRUMBS */}
      <div className="career-breadcrumb-bar">
        <Link to="/">Trang chủ</Link>
        <span style={{ margin: "0 4px" }}>›</span>
        <span>Việc làm</span>
      </div>

      {/* 3. MAIN CONTENT GRID */}
      <div className="career-main-grid">
        {/* LEFT SIDEBAR: "Bộ lọc tìm kiếm" */}
        <aside className="jobs-filter-sidebar">
          <div className="jobs-sidebar-header">
            <div className="jobs-sidebar-title">
              <SlidersHorizontal size={18} />
              <span>Bộ lọc tìm kiếm</span>
            </div>
            <button
              type="button"
              className="jobs-sidebar-clear"
              onClick={() => {
                setDraft({});
                updateFilters({});
              }}
            >
              Xóa tất cả
            </button>
          </div>

          <form onSubmit={handleSearchSubmit}>
            {/* Filter 1: Ngành nghề */}
            <div className="jobs-filter-group">
              <label className="group-label">Ngành nghề</label>
              <div className="jobs-select-wrapper">
                <select
                  className="jobs-filter-select"
                  value={draft.category || ""}
                  onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                >
                  <option value="">Tất cả ngành nghề</option>
                  {filters.categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <ChevronDown size={15} className="chevron" />
              </div>
            </div>

            {/* Filter 2: Địa điểm làm việc */}
            <div className="jobs-filter-group">
              <label className="group-label">Địa điểm làm việc</label>
              <div className="jobs-select-wrapper">
                <select
                  className="jobs-filter-select"
                  value={draft.location || ""}
                  onChange={(e) => setDraft({ ...draft, location: e.target.value })}
                >
                  <option value="">Tất cả địa điểm</option>
                  {filters.locations.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
                <ChevronDown size={15} className="chevron" />
              </div>
            </div>

            {/* Filter 3: Mức lương (Từ - Đến) */}
            <div className="jobs-filter-group">
              <label className="group-label">Mức lương</label>
              <div className="jobs-salary-row">
                <div className="jobs-select-wrapper">
                  <select
                    className="jobs-filter-select"
                    value={draft.minSalary || ""}
                    onChange={(e) => setDraft({ ...draft, minSalary: e.target.value })}
                  >
                    <option value="">Từ</option>
                    <option value="10000000">10 triệu</option>
                    <option value="15000000">15 triệu</option>
                    <option value="20000000">20 triệu</option>
                    <option value="25000000">25 triệu</option>
                    <option value="35000000">35 triệu</option>
                    <option value="50000000">50 triệu</option>
                  </select>
                  <ChevronDown size={14} className="chevron" />
                </div>

                <div className="jobs-select-wrapper">
                  <select
                    className="jobs-filter-select"
                    value={draft.maxSalary || ""}
                    onChange={(e) => setDraft({ ...draft, maxSalary: e.target.value })}
                  >
                    <option value="">Đến</option>
                    <option value="20000000">20 triệu</option>
                    <option value="35000000">35 triệu</option>
                    <option value="50000000">50 triệu</option>
                    <option value="70000000">70 triệu</option>
                    <option value="100000000">100 triệu</option>
                  </select>
                  <ChevronDown size={14} className="chevron" />
                </div>
              </div>
            </div>

            {/* Filter 4: Hình thức làm việc */}
            <div className="jobs-filter-group">
              <label className="group-label">Hình thức làm việc</label>
              <div className="jobs-checkbox-list">
                {[
                  { key: "Toan thoi gian", label: "Toàn thời gian", count: "1.542" },
                  { key: "Ban thoi gian", label: "Bán thời gian", count: "368" },
                  { key: "Thuc tap", label: "Thực tập", count: "421" },
                  { key: "Tu xa", label: "Làm từ xa", count: "297" },
                ].map((item) => (
                  <label key={item.key} className="jobs-checkbox-item">
                    <span className="jobs-checkbox-left">
                      <input
                        type="checkbox"
                        checked={draft.workType === item.key}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            workType: e.target.checked ? item.key : "",
                          })
                        }
                      />
                      <span>{item.label}</span>
                    </span>
                    <span className="jobs-checkbox-count">({item.count})</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Sidebar Apply Filter Button */}
            <button type="submit" className="jobs-sidebar-apply-btn">
              <Filter size={15} />
              <span>Áp dụng bộ lọc</span>
            </button>
          </form>
        </aside>

        {/* RIGHT COLUMN: JOB RESULTS */}
        <section className="jobs-results-column">
          {/* Results Topbar */}
          <div className="jobs-results-topbar">
            <h2 className="jobs-count-text">
              Tìm thấy{" "}
              <strong>
                {data.total ? (data.total >= 50 ? data.total.toLocaleString("vi-VN") : data.total) : "0"}
              </strong>{" "}
              việc làm
            </h2>

            <div className="jobs-sort-box">
              <span>Sắp xếp theo:</span>
              <div className="jobs-sort-wrapper">
                <select
                  className="jobs-sort-select"
                  value={draft.sort || "newest"}
                  onChange={(e) => {
                    const nextDraft = { ...draft, sort: e.target.value };
                    setDraft(nextDraft);
                    updateFilters(nextDraft);
                  }}
                >
                  <option value="newest">Mới nhất</option>
                  <option value="salary">Lương cao nhất</option>
                  <option value="oldest">Cũ nhất</option>
                </select>
                <ChevronDown size={14} className="chevron" />
              </div>
            </div>
          </div>

          {/* Job Cards */}
          {error && (
            <div className="inline-error" role="alert">
              {error}
            </div>
          )}

          {loading ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  style={{
                    height: 140,
                    background: "#FFFFFF",
                    borderRadius: 16,
                    border: "1px solid #dfcebb",
                  }}
                />
              ))}
            </div>
          ) : data.items.length ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {(landing ? data.items.slice(0, 3) : data.items).map((job, idx) => (
                <JobCard
                  key={job.id}
                  job={job}
                  onSave={handleSave}
                  saved={saved.has(job.id)}
                  busy={busy.has(job.id)}
                  index={idx}
                />
              ))}
            </div>
          ) : (
            <div
              className="jobs-empty-state"
              style={{
                background: "#FFFFFF",
                borderRadius: "16px",
                border: "1px dashed #dfcebb",
                padding: "48px 24px",
                textAlign: "center",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
              }}
            >
              <div
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: "50%",
                  background: "#f5ebdd",
                  border: "1px solid #e6d2b5",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: 16,
                }}
              >
                <Search size={24} color="#5c493a" />
              </div>
              <h3
                style={{
                  fontFamily: "'Times New Roman', Times, serif",
                  fontSize: 20,
                  color: "#30251d",
                  marginBottom: 8,
                }}
              >
                Không tìm thấy công việc nào phù hợp
              </h3>
              <p
                style={{
                  fontSize: 13,
                  color: "#7a6657",
                  maxWidth: 440,
                  lineHeight: 1.5,
                  margin: "0 0 20px 0",
                }}
              >
                Chưa có tin tuyển dụng nào khớp với tất cả các tiêu chí lọc bạn đang chọn. Hãy thử nới lỏng mức lương, chọn "Tất cả ngành nghề" hoặc nhấn xóa bộ lọc bên dưới để xem toàn bộ danh sách việc làm.
              </p>
              <button
                type="button"
                onClick={() => {
                  setDraft({});
                  updateFilters({});
                }}
                style={{
                  background: "#30251d",
                  color: "#FFFFFF",
                  border: "none",
                  borderRadius: "8px",
                  padding: "10px 24px",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <SlidersHorizontal size={14} />
                <span>Xóa tất cả bộ lọc</span>
              </button>
            </div>
          )}

          {/* Pagination */}
          <div className="jobs-pagination-wrap">
            <button
              type="button"
              className="jobs-page-btn"
              disabled={data.page <= 1}
              onClick={() => handlePageChange(data.page - 1)}
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              className={`jobs-page-btn ${data.page === 1 ? "active" : ""}`}
              onClick={() => handlePageChange(1)}
            >
              1
            </button>
            {totalPages > 1 && (
              <button
                type="button"
                className={`jobs-page-btn ${data.page === 2 ? "active" : ""}`}
                onClick={() => handlePageChange(2)}
              >
                2
              </button>
            )}
            <button
              type="button"
              className="jobs-page-btn"
              disabled={data.page >= totalPages}
              onClick={() => handlePageChange(data.page + 1)}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
