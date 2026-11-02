import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  FileText,
  MapPin,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { api, workTypes } from "./api";
import { useSchema, legacyWorkTypes } from "./SchemaContext";
import { JobCard } from "./JobCard";
import { HomeContent } from "./ContentPages";

const filterKeys = [
  "keyword",
  "location",
  "category",
  "workType",
  "experience",
  "minSalary",
  "district",
  "skill",
  "level",
];
const readFilters = (params) =>
  Object.fromEntries(filterKeys.map((key) => [key, params.get(key) || ""]));

function ResumePromotion({ user }) {
  const { legacy } = useSchema();
  const recruiter = Boolean(user && user.role !== "CANDIDATE");
  const target =
    user?.role === "CANDIDATE"
      ? "/dashboard?tab=resumes"
      : user
        ? "/dashboard"
        : "/register";
  return (
    <div className="resume-promotion">
      <div>
        <span className="promotion-kicker">
          <Sparkles size={13} />
          {recruiter ? "TUYỂN DỤNG HIỆU QUẢ" : "HỒ SƠ CHUYÊN NGHIỆP"}
        </span>
        <h3>
          {recruiter ? (
            <>
              Tìm đúng người.
              <br />
              Xây đội ngũ tốt.
            </>
          ) : (
            <>
              Một CV chỉn chu.
              <br />
              Thêm nhiều cơ hội.
            </>
          )}
        </h3>
        <p>
          {recruiter
            ? "Theo dõi tin tuyển dụng và hồ sơ ứng viên trong cùng một không gian."
            : legacy
              ? "Tải lên CV có sẵn và ứng tuyển ngay trên TRUCHA."
              : "Tạo CV trực tuyến, lưu PDF và ứng tuyển ngay trên TRUCHA."}
        </p>
        <Link className="promotion-button" to={target}>
          {recruiter ? "Không gian tuyển dụng" : "Tạo CV của bạn"}{" "}
          <ArrowRight size={15} />
        </Link>
      </div>
      <div className="promotion-art" aria-hidden="true">
        <div className="mini-resume">
          <div className="mini-resume-head">
            <span></span>
            <div>
              <i></i>
              <i></i>
            </div>
          </div>
          <b></b>
          <i></i>
          <i></i>
          <b></b>
          <i></i>
          <i></i>
          <i></i>
        </div>
        <span className="cv-check">
          <Check size={20} />
        </span>
      </div>
    </div>
  );
}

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
  const [mobileFilters, setMobileFilters] = useState(false);
  const [saved, setSaved] = useState(new Set());
  const [busy, setBusy] = useState(new Set());
  useEffect(() => {
    api("/filters")
      .then(setFilters)
      .catch(() => {});
  }, []);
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
  useEffect(() => {
    setSaved(new Set());
    if (user?.role === "CANDIDATE")
      api("/candidate/bookmarks")
        .then((items) => setSaved(new Set(items.map((item) => item.id))))
        .catch(() => {});
  }, [user]);
  function updateFilters(values) {
    const next = Object.fromEntries(
      Object.entries(values).filter(([, value]) => value),
    );
    setMobileFilters(false);
    if (landing)
      navigate(
        "/jobs" +
          (Object.keys(next).length
            ? "?" + new URLSearchParams(next).toString()
            : ""),
      );
    else setParams(next);
  }
  function submit(e) {
    e.preventDefault();
    updateFilters(draft);
  }
  const districtOptions = draft.location
    ? filters.districtsByLocation?.[draft.location] || []
    : filters.districts || [];
  async function save(id) {
    if (!user) return navigate("/login");
    if (user.role !== "CANDIDATE")
      return notify?.("Chức năng lưu việc dành cho ứng viên.");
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
  function page(value) {
    updateFilters({ ...readFilters(params), page: String(value) });
  }
  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize));
  const active = filterKeys.filter((key) => params.get(key));
  return (
    <main className="career-page">
      <section className="career-search-strip">
        <div className="container">
          <form className="career-search-form" onSubmit={submit}>
            <label className="career-keyword">
              <Search size={19} />
              <input
                aria-label="Từ khóa tìm việc"
                value={draft.keyword}
                onChange={(e) =>
                  setDraft({ ...draft, keyword: e.target.value })
                }
                placeholder="Vị trí tuyển dụng, tên công ty..."
              />
            </label>
            <label className="career-location">
              <MapPin size={18} />
              <select
                aria-label="Địa điểm tìm việc"
                value={draft.location}
                onChange={(e) => {
                  const location = e.target.value;
                  const options =
                    filters.districtsByLocation?.[location] || [];
                  setDraft({
                    ...draft,
                    location,
                    district: options.includes(draft.district)
                      ? draft.district
                      : "",
                  });
                }}
              >
                <option value="">Tất cả địa điểm</option>
                {filters.locations.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
            <button className="button button-primary">
              <Search size={17} />
              Tìm kiếm
            </button>
          </form>
        </div>
      </section>
      <div className="container career-breadcrumb">
        <Link to="/">Trang chủ</Link>
        <ChevronRight size={13} />
        <span>Tìm việc làm</span>
      </div>
      <div className="container career-layout">
        <aside
          className={
            mobileFilters ? "career-filters is-open" : "career-filters"
          }
        >
          <form onSubmit={submit}>
            <div className="career-filter-heading">
              <span>
                <SlidersHorizontal size={17} />
                Lọc nâng cao
              </span>
              <button
                type="button"
                aria-label="Đóng bộ lọc"
                className="career-filter-close"
                onClick={() => setMobileFilters(false)}
              >
                <X size={18} />
              </button>
            </div>
            <fieldset className="career-filter-group">
              <legend>Ngành nghề</legend>
              <label className="filter-choice">
                <input
                  type="radio"
                  name="category"
                  checked={!draft.category}
                  onChange={() => setDraft({ ...draft, category: "" })}
                />
                Tất cả ngành nghề
              </label>
              {filters.categories.map((value) => (
                <label className="filter-choice" key={value}>
                  <input
                    type="radio"
                    name="category"
                    checked={draft.category === value}
                    onChange={() => setDraft({ ...draft, category: value })}
                  />
                  {value}
                </label>
              ))}
            </fieldset>
            <fieldset className="career-filter-group">
              <legend>Hình thức làm việc</legend>
              <label className="filter-choice">
                <input
                  type="radio"
                  name="workType"
                  checked={!draft.workType}
                  onChange={() => setDraft({ ...draft, workType: "" })}
                />
                Tất cả hình thức
              </label>
              {Object.entries(
                legacy
                  ? legacyWorkTypes
                  : {
                      ONSITE: workTypes.ONSITE,
                      HYBRID: workTypes.HYBRID,
                      REMOTE: workTypes.REMOTE,
                    },
              ).map(([key, label]) => (
                <label className="filter-choice" key={key}>
                  <input
                    type="radio"
                    name="workType"
                    checked={draft.workType === key}
                    onChange={() => setDraft({ ...draft, workType: key })}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
            <fieldset className="career-filter-group">
              <legend>Mức lương mong muốn</legend>
              <select
                aria-label="Lương tối thiểu"
                value={draft.minSalary}
                onChange={(e) =>
                  setDraft({ ...draft, minSalary: e.target.value })
                }
              >
                <option value="">Tất cả mức lương</option>
                <option value="10000000">Từ 10 triệu</option>
                <option value="15000000">Từ 15 triệu</option>
                <option value="20000000">Từ 20 triệu</option>
                <option value="30000000">Từ 30 triệu</option>
              </select>
            </fieldset>
            {!legacy ? (
              <>
                <fieldset className="career-filter-group">
                  <legend>Kinh nghiệm</legend>
                  <input
                    aria-label="Kinh nghiệm"
                    value={draft.experience}
                    onChange={(e) =>
                      setDraft({ ...draft, experience: e.target.value })
                    }
                    placeholder="Ví dụ: 2 năm"
                  />
                </fieldset>
              </>
            ) : (
              [
                ["district", "Quận / Huyện", districtOptions],
                ["skill", "Kỹ năng", filters.skills],
                ["level", "Cấp bậc", filters.levels],
              ].map(([key, label, items]) => (
                <fieldset className="career-filter-group" key={key}>
                  <legend>{label}</legend>
                  <select
                    aria-label={label}
                    value={draft[key]}
                    onChange={(e) =>
                      setDraft({ ...draft, [key]: e.target.value })
                    }
                  >
                    <option value="">Tất cả</option>
                    {(items || []).map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </fieldset>
              ))
            )}
            <div className="career-filter-actions">
              <button className="button button-primary full">
                Áp dụng bộ lọc
              </button>
              <button
                type="button"
                className="career-clear"
                onClick={() => updateFilters({})}
              >
                Xóa tất cả bộ lọc
              </button>
            </div>
          </form>
          <div className="sidebar-cv">
            <span className="sidebar-cv-icon">
              <FileText size={27} />
            </span>
            <h3>
              {user && user.role !== "CANDIDATE"
                ? "Tuyển dụng rõ ràng"
                : "CV tốt, cơ hội mới"}
            </h3>
            <p>
              {user && user.role !== "CANDIDATE"
                ? "Quản lý nội dung tuyển dụng và thông tin ứng viên tại một nơi."
                : "Chuẩn bị hồ sơ để nhà tuyển dụng hiểu rõ hơn về bạn."}
            </p>
            <Link
              to={
                user?.role === "CANDIDATE"
                  ? "/dashboard?tab=resumes"
                  : user
                    ? "/dashboard"
                    : "/register"
              }
            >
              {user && user.role !== "CANDIDATE"
                ? "Không gian của tôi"
                : "Tạo hồ sơ ngay"}{" "}
              <ArrowRight size={14} />
            </Link>
          </div>
          <div className="sidebar-note">
            <FileCheck2 size={19} />
            <span>Hồ sơ được chia sẻ với doanh nghiệp khi bạn ứng tuyển.</span>
          </div>
        </aside>
        <section className="career-results">
          <div className="career-results-heading">
            <div>
              <h1>
                {landing
                  ? "Tìm việc làm phù hợp với bạn"
                  : "Tìm việc làm phù hợp"}
              </h1>
              <p>
                Khám phá cơ hội từ doanh nghiệp. Chủ động chọn bước tiếp theo
                trong sự nghiệp.
              </p>
            </div>
            <span className="career-heading-icon">
              <BriefcaseIcon />
            </span>
          </div>
          <div className="career-quick-search">
            <span>Tìm kiếm nhanh:</span>
            {["React", "Marketing", "Nhân sự"].map((value) => (
              <button
                key={value}
                onClick={() =>
                  updateFilters({ ...readFilters(params), keyword: value })
                }
              >
                {value}
              </button>
            ))}
          </div>
          <div className="career-summary">
            <span>
              {loading ? (
                "Đang tìm cơ hội..."
              ) : (
                <>
                  Tìm thấy <strong>{data.total}</strong> việc làm phù hợp
                </>
              )}
            </span>
            <button
              className="career-mobile-filter"
              onClick={() => setMobileFilters(true)}
            >
              <SlidersHorizontal size={15} />
              Bộ lọc
            </button>
            <span className="career-order">
              <Check size={13} />
              Ưu tiên tin mới
            </span>
          </div>
          {active.length > 0 && (
            <div className="career-active-filters">
              {active.map((key) => (
                <button
                  key={key}
                  onClick={() => {
                    const next = readFilters(params);
                    next[key] = "";
                    updateFilters(next);
                  }}
                >
                  {key === "workType"
                    ? workTypes[params.get(key)]
                    : key === "minSalary"
                      ? `Lương từ ${Number(params.get(key)) / 1000000} triệu`
                      : params.get(key)}
                  <X size={12} />
                </button>
              ))}
            </div>
          )}
          {error && (
            <div className="inline-error" role="alert">
              {error}
              <button
                className="text-button"
                onClick={() => window.location.reload()}
              >
                Thử lại
              </button>
            </div>
          )}
          {loading ? (
            <div className="career-job-list" aria-label="Đang tải việc làm">
              {[1, 2, 3, 4].map((i) => (
                <div className="job-skeleton" key={i}>
                  <span></span>
                  <div>
                    <i></i>
                    <i></i>
                    <i></i>
                  </div>
                </div>
              ))}
            </div>
          ) : data.items.length ? (
            <div className="career-job-list">
              {data.items.map((job, index) => (
                <div className="job-list-entry" key={job.id}>
                  <JobCard
                    job={job}
                    onSave={save}
                    saved={saved.has(job.id)}
                    busy={busy.has(job.id)}
                  />
                  {index === 2 && <ResumePromotion user={user} />}
                </div>
              ))}
            </div>
          ) : (
            !error && (
              <div className="empty-state">
                <Search size={33} />
                <h3>Chưa tìm thấy công việc phù hợp</h3>
                <p>
                  Thử từ khóa khác hoặc giảm bớt bộ lọc để khám phá thêm cơ hội.
                </p>
                <button
                  className="button button-outline"
                  onClick={() => updateFilters({})}
                >
                  Xóa bộ lọc
                </button>
              </div>
            )
          )}
          <div className="career-pagination">
            <button
              aria-label="Trang trước"
              disabled={data.page <= 1 || loading}
              onClick={() => page(data.page - 1)}
            >
              <ChevronLeft size={18} />
            </button>
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              const value =
                Math.max(1, Math.min(data.page - 2, totalPages - 4)) + i;
              return (
                value <= totalPages && (
                  <button
                    key={value}
                    className={value === data.page ? "active" : ""}
                    aria-label={`Trang ${value}`}
                    aria-current={value === data.page ? "page" : undefined}
                    disabled={loading}
                    onClick={() => page(value)}
                  >
                    {value}
                  </button>
                )
              );
            })}
            <button
              aria-label="Trang sau"
              disabled={data.page >= totalPages || loading}
              onClick={() => page(data.page + 1)}
            >
              <ChevronRight size={18} />
            </button>
          </div>
          <div className="career-help">
            <Bell size={17} />
            <span>
              Theo dõi trạng thái hồ sơ và cập nhật mới trong{" "}
              <Link to={user ? "/dashboard?tab=notifications" : "/login"}>
                Thông báo của bạn
              </Link>
              .
            </span>
          </div>
        </section>
      </div>
      <div className="career-content">
        {!legacy && <HomeContent />}
        <section className="container career-guide">
          <h2>Khám phá việc làm theo ngành nghề</h2>
          <p>
            Tìm vị trí phù hợp với chuyên môn, địa điểm và cách làm việc bạn
            mong muốn.
          </p>
          <div className="career-category-links">
            {filters.categories.map((value) => (
              <Link
                to={`/jobs?category=${encodeURIComponent(value)}`}
                key={value}
              >
                {value}
                <ChevronRight size={13} />
              </Link>
            ))}
          </div>
          <div className="career-guide-grid">
            <div>
              <span>01</span>
              <h3>Tìm đúng cơ hội</h3>
              <p>
                Dùng từ khóa và bộ lọc để thu hẹp danh sách công việc phù hợp.
              </p>
            </div>
            <div>
              <span>02</span>
              <h3>Chuẩn bị hồ sơ</h3>
              <p>Tải lên CV có sẵn để giới thiệu năng lực của bạn.</p>
            </div>
            <div>
              <span>03</span>
              <h3>Theo dõi tiến trình</h3>
              <p>
                Gửi hồ sơ và cập nhật kết quả ứng tuyển trong không gian cá
                nhân.
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

function BriefcaseIcon() {
  return <FileCheck2 size={25} />;
}
