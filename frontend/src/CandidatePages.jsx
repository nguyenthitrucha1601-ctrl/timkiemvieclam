import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bookmark,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  DollarSign,
  FileCheck2,
  FileText,
  Heart,
  Info,
  ListChecks,
  MapPin,
  MessageSquare,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Target,
  Lightbulb,
  X,
} from "lucide-react";
import { api, money, workTypes } from "./api";
import { CompanyLogo } from "./CompanyLogo";

const stages = {
  NEW: {
    label: "Chờ duyệt",
    description: "Hồ sơ đã được gửi và đang chờ nhà tuyển dụng xem xét.",
    next: "Bạn có thể xem lại CV đã dùng và theo dõi thông báo để không bỏ lỡ cập nhật.",
  },
  VIEWED: {
    label: "Đã xem",
    description: "Nhà tuyển dụng đã chuyển hồ sơ sang trạng thái đã xem.",
    next: "Chuẩn bị phần giới thiệu bản thân và những kinh nghiệm liên quan đến vị trí. Theo dõi thông báo để biết bước tiếp theo.",
  },
  APPROVED: {
    label: "Đã duyệt hồ sơ",
    description: "Nhà tuyển dụng đã duyệt hồ sơ của bạn.",
    next: "Chuẩn bị cho bước phỏng vấn và theo dõi thông báo mới.",
  },
  INTERVIEW: {
    label: "Phỏng vấn",
    description: "Hồ sơ đang ở bước phỏng vấn trong quy trình tuyển dụng.",
    next: "Đọc ghi chú của đơn và xác nhận thời gian, hình thức phỏng vấn với nhà tuyển dụng. Chuẩn bị ví dụ về dự án và những câu hỏi bạn muốn trao đổi.",
  },
  HIRED: {
    label: "Trúng tuyển",
    description: "Nhà tuyển dụng đã chuyển hồ sơ sang trạng thái trúng tuyển.",
    next: "Trao đổi với nhà tuyển dụng về công việc, điều kiện nhận việc và thời điểm bắt đầu trước khi xác nhận.",
  },
  REJECTED: {
    label: "Từ chối",
    description: "Hồ sơ đã được chuyển sang trạng thái từ chối cho vị trí này.",
    next: "Rà soát cách trình bày kinh nghiệm trong CV và tiếp tục tìm vị trí phù hợp. Kết quả này chỉ áp dụng cho đơn ứng tuyển đang xem.",
  },
};
const availabilityLabels = {
  OPEN: "Đang tuyển",
  EXPIRED: "Hết hạn",
  CLOSED: "Đã đóng",
  UNAVAILABLE: "Ngừng hiển thị",
};
const pageSize = 6;
const normalize = (value) =>
  String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .trim();
const timestamp = (value) => {
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : 0;
};
function date(value) {
  const match = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : "Chưa cập nhật";
}
function useCandidateResource(path) {
  const [rows, setRows] = useState(null),
    [error, setError] = useState(""),
    [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setRows(null);
    setError("");
    api(path, { signal: controller.signal })
      .then(setRows)
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      });
    return () => controller.abort();
  }, [path, revision]);
  return {
    rows,
    setRows,
    error,
    reload: () => setRevision((value) => value + 1),
  };
}
function LoadState({ rows, error, reload, children }) {
  if (error)
    return (
      <div className="cp-load-error" role="alert">
        <Info size={20} />
        <div>
          <strong>Chưa tải được dữ liệu</strong>
          <p>{error}</p>
          <button className="button button-outline" onClick={reload}>
            <RefreshCw size={15} />
            Thử lại
          </button>
        </div>
      </div>
    );
  if (!rows)
    return (
      <div className="cp-loading" role="status">
        <RefreshCw size={20} />
        Đang tải dữ liệu…
      </div>
    );
  return children;
}
function Empty({ filtered, reset, title, description, icon: Icon = Search }) {
  return (
    <div className="cp-empty">
      <span>
        <Icon size={30} />
      </span>
      <h3>{filtered ? "Không có kết quả phù hợp" : title}</h3>
      <p>
        {filtered
          ? "Thử đổi từ khóa hoặc bỏ bớt bộ lọc để xem các mục khác."
          : description}
      </p>
      {filtered ? (
        <button className="button button-outline" onClick={reset}>
          Xóa bộ lọc
        </button>
      ) : (
        <Link className="button button-primary" to="/jobs">
          Khám phá việc làm
          <ArrowRight size={16} />
        </Link>
      )}
    </div>
  );
}
function Pagination({ page, pages, change }) {
  if (pages <= 1) return null;
  return (
    <nav className="cp-pagination" aria-label="Phân trang kết quả">
      <button
        className="button button-outline"
        disabled={page <= 1}
        onClick={() => change(page - 1)}
        aria-label="Trang kết quả trước"
      >
        <ChevronLeft size={16} />
      </button>
      <span>
        Trang {page} / {pages}
      </span>
      <button
        className="button button-outline"
        disabled={page >= pages}
        onClick={() => change(page + 1)}
        aria-label="Trang kết quả tiếp"
      >
        <ChevronRight size={16} />
      </button>
    </nav>
  );
}
function SearchField({ label, value, change, placeholder }) {
  return (
    <div className="cp-search">
      <Search size={18} />
      <input
        aria-label={label}
        value={value}
        onChange={(event) => change(event.target.value)}
        placeholder={placeholder}
      />
      {value && (
        <button
          className="cp-search-clear"
          aria-label={`Xóa ${label.toLowerCase()}`}
          onClick={() => change("")}
        >
          <X size={15} />
        </button>
      )}
    </div>
  );
}
function Availability({ value }) {
  return (
    <span
      className={`cp-availability cp-availability-${String(value).toLowerCase()}`}
    >
      <span />
      {availabilityLabels[value] || "Chưa cập nhật"}
    </span>
  );
}
function JobMeta({ job }) {
  return (
    <div className="cp-job-meta">
      {job.location && (
        <span>
          <MapPin size={14} />
          {[job.district, job.location].filter(Boolean).join(", ")}
        </span>
      )}
      {job.work_type && (
        <span>
          <BriefcaseBusiness size={14} />
          {workTypes[job.work_type] || job.work_type}
        </span>
      )}
    </div>
  );
}

export function CandidateApplications({ notify }) {
  const { rows, error, reload } = useCandidateResource(
    "/candidate/applications",
  );
  const [filterTab, setFilterTab] = useState("ALL");
  const [keyword, setKeyword] = useState("");
  const [sort, setSort] = useState("newest");
  const [expandedId, setExpandedId] = useState(null);
  const [withdrawingId, setWithdrawingId] = useState(null);

  async function handleWithdraw(item) {
    const reason = window.prompt(
      `Bạn có chắc chắn muốn rút hồ sơ khỏi vị trí "${item.job_title}"?\nNhập lý do rút hồ sơ (không bắt buộc):`,
      "",
    );
    if (reason === null) return;
    setWithdrawingId(item.id);
    try {
      const res = await api(`/candidate/applications/${item.id}/withdraw`, {
        method: "PATCH",
        body: { reason: reason.trim() },
      });
      notify?.(res.message || "Đã rút hồ sơ ứng tuyển.");
      reload();
    } catch (err) {
      notify?.(err.message);
    } finally {
      setWithdrawingId(null);
    }
  }

  const waiting = rows?.filter((item) =>
    ["NEW", "VIEWED", "APPROVED"].includes(item.status),
  ).length ?? 0;
  const interviewed = rows?.filter(
    (item) => item.status === "INTERVIEW",
  ).length ?? 0;
  const hired = rows?.filter((item) => item.status === "HIRED").length ?? 0;
  const rejected = rows?.filter((item) => item.status === "REJECTED").length ?? 0;
  const totalCount = rows?.length ?? 0;

  const visible = (rows || [])
    .filter((item) => {
      if (filterTab === "NEW" && item.status !== "NEW") return false;
      if (filterTab === "VIEWED" && item.status !== "VIEWED") return false;
      if (filterTab === "APPROVED" && item.status !== "APPROVED") return false;
      if (filterTab === "INTERVIEW" && item.status !== "INTERVIEW") return false;
      if (filterTab === "RESULT" && !["HIRED", "REJECTED"].includes(item.status)) return false;
      if (filterTab === "REJECTED" && item.status !== "REJECTED") return false;

      if (keyword.trim()) {
        const text = `${item.job_title} ${item.company_name} ${item.resume_title} ${item.location || ""}`.toLowerCase();
        if (!text.includes(keyword.trim().toLowerCase())) return false;
      }
      return true;
    })
    .sort((a, b) => {
      const timeA = new Date(a.created_at).getTime() || 0;
      const timeB = new Date(b.created_at).getTime() || 0;
      return sort === "oldest" ? timeA - timeB : timeB - timeA;
    });

  const toggleExpand = (id) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  return (
    <section className="candidate-page cand-applications-page">
      {/* 1. Page Header */}
      <div className="cand-app-header">
        <h1 className="cand-app-title">Theo dõi tình trạng ứng tuyển</h1>
        <p className="cand-app-desc">
          Xem hồ sơ đã nộp, cập nhật tiến độ và quản lý các cơ hội của bạn.
        </p>
      </div>

      {/* 3. Unified Single-Row Search & Filter Toolbar */}
      <div className="cand-app-toolbar" style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginTop: 14 }}>
        <div className="cand-app-search-box" style={{ flex: "1 1 260px", maxWidth: 460 }}>
          <Search size={16} className="cand-app-search-icon" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Tìm theo vị trí, công ty..."
          />
          {keyword && (
            <button
              type="button"
              className="cp-search-clear"
              onClick={() => setKeyword("")}
              title="Xóa tìm kiếm"
            >
              <X size={15} />
            </button>
          )}
        </div>

        <select
          className="cand-app-sort-select"
          value={filterTab}
          onChange={(e) => setFilterTab(e.target.value)}
          aria-label="Lọc theo trạng thái"
        >
          <option value="ALL">Trạng thái: Tất cả</option>
          <option value="NEW">Đang xét duyệt</option>
          <option value="VIEWED">Đã xem</option>
          <option value="APPROVED">Đã duyệt</option>
          <option value="INTERVIEW">Đang phỏng vấn</option>
          <option value="RESULT">Đã có kết quả</option>
          <option value="REJECTED">Từ chối</option>
        </select>

        <select
          className="cand-app-sort-select"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          aria-label="Sắp xếp"
        >
          <option value="newest">Sắp xếp: Mới nhất</option>
          <option value="oldest">Sắp xếp: Cũ nhất</option>
        </select>

        <button
          type="button"
          className="cand-app-filter-btn"
          title="Làm mới danh sách"
          onClick={reload}
        >
          <SlidersHorizontal size={17} />
        </button>
      </div>

      {/* 5. Subtitle */}
      <div className="cand-app-section-title">
        Danh sách đơn ứng tuyển {visible.length > 0 ? `(${visible.length})` : ""}
      </div>

      {/* 6. Applications List */}
      <LoadState rows={rows} error={error} reload={reload}>
        {visible.length > 0 ? (
          <div className="cand-app-list">
            {visible.map((item) => {
              const isExpanded = expandedId === item.id;
              const stage = stages[item.status] || {
                label: item.status,
                badgeLabel: item.status,
                description: "Hồ sơ đang trong quy trình tuyển dụng.",
                next: "Theo dõi thông báo để cập nhật thông tin mới nhất.",
              };

              let badgeClass = "cand-badge-new";
              let badgeText = "Mới ứng tuyển";
              if (item.status === "INTERVIEW") {
                badgeClass = "cand-badge-interview";
                badgeText = "Phỏng vấn";
              } else if (item.status === "VIEWED") {
                badgeClass = "cand-badge-viewed";
                badgeText = "Đã xem";
              } else if (item.status === "APPROVED") {
                badgeClass = "cand-badge-viewed";
                badgeText = "Đã duyệt hồ sơ";
              } else if (item.status === "EVALUATION") {
                badgeClass = "cand-badge-interview";
                badgeText = "Đánh giá";
              } else if (item.status === "HIRED") {
                badgeClass = "cand-badge-hired";
                badgeText = "Trúng tuyển";
              } else if (item.status === "REJECTED") {
                badgeClass = "cand-badge-rejected";
                badgeText = "Từ chối";
              } else if (item.status === "WITHDRAWN") {
                badgeClass = "cand-badge-rejected";
                badgeText = "Đã rút hồ sơ";
              }

              return (
                <article
                  key={item.id}
                  className={`cand-app-card ${isExpanded ? "is-expanded" : ""}`}
                >
                  <div
                    className="cand-app-card-main"
                    onClick={() => toggleExpand(item.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        toggleExpand(item.id);
                      }
                    }}
                  >
                    <div className="cand-app-card-left">
                      <div className="cand-app-logo-box">
                        <CompanyLogo
                          companyName={item.company_name}
                          logo={item.company_logo}
                          size={46}
                          className="cand-company-logo"
                        />
                      </div>

                      <div className="cand-app-info">
                        <strong className="cand-app-job-title">{item.job_title}</strong>
                        <p className="cand-app-company">{item.company_name}</p>
                        <div className="cand-app-meta-row">
                          <span className="cand-app-meta-item">
                            <MapPin size={13} />
                            {item.location || "TP. Hồ Chí Minh"}
                          </span>
                          <span className="cand-app-meta-item">
                            <BriefcaseBusiness size={13} />
                            {item.job_type ? workTypes[item.job_type] || item.job_type : "Toàn thời gian"}
                          </span>
                          <span className="cand-app-meta-item">
                            <DollarSign size={13} />
                            {money(item.salary_min, item.salary_max)}
                          </span>
                          <span className="cand-app-meta-item">
                            <CalendarDays size={13} />
                            Nộp ngày {date(item.created_at)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="cand-app-card-right">
                      <span className={`cand-app-badge ${badgeClass}`}>
                        {badgeText}
                      </span>
                      <ChevronRight
                        size={18}
                        className={`cand-app-chevron ${isExpanded ? "is-open" : ""}`}
                      />
                    </div>
                  </div>

                  {item.status === "HIRED" && (
                    <div className="cand-hired-banner">
                      <div className="cand-hired-banner-copy">
                        <CheckCircle2 size={18} />
                        <div>
                          <strong>Chúc mừng! Bạn đã trúng tuyển vị trí này</strong>
                          <p>
                            Hãy liên hệ doanh nghiệp để trao đổi chi tiết Offer, chế độ phúc lợi và thời gian bắt đầu nhận việc.
                          </p>
                        </div>
                      </div>
                      <div className="cand-hired-banner-actions">
                        {item.company_id && (
                          <Link
                            to={`/companies/${item.company_id}`}
                            className="cand-hired-link primary"
                            onClick={(e) => e.stopPropagation()}
                          >
                            Xem trang doanh nghiệp
                          </Link>
                        )}
                        {item.job_id && (
                          <Link
                            to={`/jobs/${item.job_id}`}
                            className="cand-hired-link"
                            onClick={(e) => e.stopPropagation()}
                          >
                            Chi tiết tin
                          </Link>
                        )}
                      </div>
                    </div>
                  )}

                  {isExpanded && (
                    <div className="cand-app-card-detail">
                      <div className="cand-detail-grid">
                        <div>
                          <h4 className="cand-detail-timeline-title">Tiến trình tuyển dụng</h4>
                          <div className="cand-detail-steps">
                            <div className="cand-detail-step">
                              <span className="cand-step-dot done">
                                <Check size={11} />
                              </span>
                              <div className="cand-step-meta">
                                <strong>Đã nộp hồ sơ thành công</strong>
                                <p>Thời gian nộp: {date(item.created_at)}</p>
                              </div>
                            </div>

                            <div className="cand-detail-step">
                              <span className="cand-step-dot">
                                <Info size={11} />
                              </span>
                              <div className="cand-step-meta">
                                <strong>Hiện tại: {stage.label || stage.badgeLabel}</strong>
                                <p>{stage.description}</p>
                                <p style={{ marginTop: 4, fontStyle: "italic", color: "#5c493a" }}>
                                  Gợi ý: {stage.next}
                                </p>
                                {item.withdrawn_at && (
                                  <p style={{ marginTop: 4, color: "#991b1b", fontSize: 12.5 }}>
                                    Thời gian rút hồ sơ: {date(item.withdrawn_at)}
                                    {item.withdraw_reason ? ` · Lý do: ${item.withdraw_reason}` : ""}
                                  </p>
                                )}
                                {!["HIRED", "REJECTED", "WITHDRAWN"].includes(item.status) && (
                                  <div style={{ marginTop: 10 }}>
                                    <button
                                      type="button"
                                      disabled={withdrawingId === item.id}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleWithdraw(item);
                                      }}
                                      className="button button-outline"
                                      style={{ color: "#b91c1c", borderColor: "#fecaca", padding: "6px 12px", fontSize: 12.5 }}
                                    >
                                      {withdrawingId === item.id ? "Đang rút…" : "Rút hồ sơ ứng tuyển"}
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="cand-detail-right-box">
                          <h4 className="cand-detail-box-title">Hồ sơ đã sử dụng</h4>
                          <div className="cand-resume-attached-info">
                            <FileText size={20} color="#30251d" />
                            <div>
                              <strong>{item.resume_title || "CV Lập trình viên"}</strong>
                            </div>
                            {item.resume_id && (
                              <Link
                                to={`/resumes/${item.resume_id}`}
                                className="cand-resume-view-link"
                                onClick={(e) => e.stopPropagation()}
                              >
                                Xem CV
                              </Link>
                            )}
                          </div>

                          {item.note && (
                            <div style={{ marginTop: 6 }}>
                              <small style={{ color: "#7a6657", display: "block", marginBottom: 2 }}>
                                Ghi chú từ NTD:
                              </small>
                              <p style={{ fontSize: 12, margin: 0, color: "#30251d" }}>{item.note}</p>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="cand-detail-footer-actions">
                        {item.job_id && (
                          <Link
                            to={`/jobs/${item.job_id}`}
                            className="cand-view-job-btn"
                            onClick={(e) => e.stopPropagation()}
                          >
                            Xem tin tuyển dụng
                            <ArrowRight size={14} />
                          </Link>
                        )}
                        <Link
                          to="/dashboard?tab=notifications"
                          className="cand-notif-btn"
                          onClick={(e) => e.stopPropagation()}
                        >
                          Xem thông báo
                          <ArrowRight size={14} />
                        </Link>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <div className="cand-app-empty">
            <ListChecks size={36} color="#7a6657" />
            <h3>Không có đơn ứng tuyển phù hợp</h3>
            <p>Thử đổi từ khóa hoặc bộ lọc trạng thái để xem các đơn khác.</p>
          </div>
        )}
      </LoadState>
    </section>
  );
}

export function SavedJobs({ notify }) {
  const { rows, setRows, error, reload } = useCandidateResource(
    "/candidate/bookmarks?includeUnavailable=true",
  );
  const [keyword, setKeyword] = useState("");
  const [availability, setAvailability] = useState("");
  const [location, setLocation] = useState("");
  const [sort, setSort] = useState("saved");
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState("");
  const requestBusy = useRef(false);

  const [suggestedJobs, setSuggestedJobs] = useState([]);

  useEffect(() => {
    api("/jobs?limit=6")
      .then((res) => {
        const items = res?.items || res || [];
        if (Array.isArray(items) && items.length > 0) {
          setSuggestedJobs(
            items.slice(0, 3).map((j) => ({
              id: j.id,
              title: j.title,
              company_name: j.company_name,
              location: j.location,
              logo: j.company_logo,
            }))
          );
        }
      })
      .catch(() => {});
  }, []);

  const cities = [
    ...new Set([
      ...(rows || []).map((job) => job.location).filter(Boolean),
      ...(location ? [location] : []),
    ]),
  ].sort((a, b) => a.localeCompare(b, "vi"));

  const activeCount = rows?.filter((job) => job.availability === "OPEN").length ?? 0;
  const inactiveCount = rows ? rows.length - activeCount : 0;
  const totalCount = rows?.length ?? 0;

  const visible = (rows || [])
    .filter(
      (job) =>
        (!availability ||
          (availability === "OPEN"
            ? job.availability === "OPEN"
            : job.availability !== "OPEN")) &&
        (!location || job.location === location) &&
        normalize(
          `${job.title} ${job.company_name} ${job.location} ${job.district} ${job.category}`,
        ).includes(normalize(keyword)),
    )
    .sort((a, b) => {
      if (sort === "deadline")
        return (
          Number(b.availability === "OPEN") -
            Number(a.availability === "OPEN") ||
          timestamp(a.expires_at) - timestamp(b.expires_at) ||
          a.id - b.id
        );
      if (sort === "salary")
        return (
          Number(b.salary_max || b.salary_min || 0) -
            Number(a.salary_max || a.salary_min || 0) || a.id - b.id
        );
      return timestamp(b.saved_at) - timestamp(a.saved_at) || b.id - a.id;
    });

  const pages = Math.max(1, Math.ceil(visible.length / pageSize));
  const currentPage = Math.min(page, pages);
  const shown = visible.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const filtered = Boolean(normalize(keyword) || availability || location);

  function reset() {
    setKeyword("");
    setAvailability("");
    setLocation("");
    setSort("saved");
    setPage(1);
  }

  async function remove(job) {
    if (requestBusy.current) return;
    requestBusy.current = true;
    setBusyId(job.id);
    setActionError("");
    try {
      await api(`/candidate/bookmarks/${job.id}`, { method: "DELETE" });
      setRows(
        (current) => current?.filter((item) => item.id !== job.id) ?? current,
      );
      notify?.(`Đã bỏ lưu “${job.title}”.`);
    } catch (err) {
      setActionError(err.message);
    } finally {
      requestBusy.current = false;
      setBusyId(null);
    }
  }

  return (
    <section className="candidate-page cand-saved-page">
      <header className="cand-saved-banner">
        <h1 className="cand-saved-title">Việc đã lưu</h1>
        <p className="cand-saved-subtitle">Xem lại và ứng tuyển những công việc bạn quan tâm.</p>
      </header>
      <div className="cand-saved-layout">
        {/* Left Column: Main Content */}
        <div className="cand-saved-main-col">
          {/* 3. Toolbar */}
          <div className="cand-saved-toolbar">
            <div className="cand-saved-search-box">
              <Search size={16} className="cand-app-search-icon" />
              <input
                type="text"
                aria-label="Tìm việc đã lưu"
                value={keyword}
                onChange={(e) => {
                  setKeyword(e.target.value);
                  setPage(1);
                }}
                placeholder="Tìm vị trí, công ty hoặc địa điểm..."
              />
              {keyword && (
                <button
                  type="button"
                  className="cp-search-clear"
                  onClick={() => setKeyword("")}
                  title="Xóa tìm kiếm"
                >
                  <X size={15} />
                </button>
              )}
            </div>

            <select
              className="cand-saved-select"
              value={location}
              onChange={(e) => {
                setLocation(e.target.value);
                setPage(1);
              }}
              aria-label="Địa điểm"
            >
              <option value="">Tất cả địa điểm</option>
              {cities.map((city) => (
                <option key={city} value={city}>{city}</option>
              ))}
            </select>

            <select
              className="cand-saved-select"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
              aria-label="Sắp xếp"
            >
              <option value="saved">Lưu gần đây nhất</option>
              <option value="deadline">Hạn nộp gần nhất</option>
              <option value="salary">Mức lương cao nhất</option>
            </select>

            <button
              type="button"
              className="cand-saved-refresh-btn"
              title="Làm mới danh sách"
              onClick={reload}
            >
              <RefreshCw size={17} />
            </button>
          </div>

          {/* 4. Filter Pills */}
          <div className="cand-saved-pills" role="tablist">
            {[
              { key: "", label: `Tất cả (${rows ? totalCount : "…"})` },
              { key: "OPEN", label: `Đang tuyển (${rows ? activeCount : "…"})` },
              { key: "INACTIVE", label: `Đã ngừng tuyển (${rows ? inactiveCount : "…"})` },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={availability === tab.key}
                className={`cand-saved-pill ${availability === tab.key ? "is-active" : ""}`}
                onClick={() => {
                  setAvailability(tab.key);
                  setPage(1);
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* 5. Count Label */}
          <div className="cand-saved-count-label">
            {rows && `${visible.length} công việc${filtered ? " phù hợp" : " đã lưu"}`}
          </div>

          {actionError && (
            <p className="cp-action-error" role="alert">
              {actionError}
            </p>
          )}

          {/* 6. Saved Jobs List */}
          <LoadState rows={rows} error={error} reload={reload}>
            {visible.length > 0 ? (
              <div className="cand-saved-list">
                {shown.map((job) => {
                  const rawSkills = Array.isArray(job.skills) && job.skills.length > 0
                    ? job.skills.map((s) => (typeof s === "string" ? s : s.name))
                    : [job.category, job.level].filter(Boolean);
                  const displaySkills = rawSkills.slice(0, 3);

                  return (
                    <article key={job.id} className="cand-saved-job-card">
                      <div className="cand-saved-top-row">
                        <div className="cand-saved-title-group">
                          <CompanyLogo
                            companyName={job.company_name}
                            logo={job.company_logo}
                            size={46}
                            className="cand-company-logo"
                          />
                          <div className="cand-saved-title-copy">
                            <Link to={`/jobs/${job.id}`} className="cand-saved-job-title">
                              {job.title}
                            </Link>
                            <p className="cand-saved-company-name">
                              {job.company_name}
                            </p>
                            {job.availability !== "OPEN" && <span className="cand-saved-unavailable">{availabilityLabels[job.availability] || "Không còn nhận hồ sơ"}</span>}
                          </div>
                        </div>

                        <button
                          type="button"
                          className="cand-saved-bookmark-btn"
                          title="Bỏ lưu việc làm này"
                          disabled={busyId !== null}
                          onClick={() => remove(job)}
                        >
                          <Bookmark size={20} fill="#5c493a" color="#5c493a" />
                        </button>
                      </div>

                      <div className="cand-saved-middle-row">
                        <div className="cand-saved-meta-left">
                          <span className="cand-saved-meta-item">
                            <MapPin size={13} />
                            {job.district ? `${job.district}, ${job.location}` : job.location || "TP. Hồ Chí Minh"}
                          </span>
                          <span className="cand-saved-meta-item">
                            <BriefcaseBusiness size={13} />
                            {job.work_type ? workTypes[job.work_type] || job.work_type : "Toàn thời gian"}
                          </span>
                          {displaySkills.map((sk) => (
                            <span key={sk} className="cand-skill-pill">
                              {sk}
                            </span>
                          ))}
                        </div>

                        <div className="cand-saved-salary">
                          {money(job.salary_min, job.salary_max)}
                        </div>
                      </div>

                      <div className="cand-saved-bottom-row">
                        <span>
                          <CalendarDays size={13} style={{ display: "inline", verticalAlign: "middle", marginRight: 4 }} />
                          Hạn nộp: {date(job.expires_at)}
                        </span>
                        <span>
                          Lưu ngày: {date(job.saved_at)}
                        </span>
                      </div>
                    </article>
                  );
                })}

                {pages > 1 && (
                  <Pagination page={currentPage} pages={pages} change={setPage} />
                )}
              </div>
            ) : (
              <div className="cand-app-empty">
                <Bookmark size={36} color="#7a6657" />
                <h3>{filtered ? "Không có việc làm phù hợp" : "Bạn chưa lưu công việc nào"}</h3>
                <p>{filtered ? "Thử tìm kiếm với từ khóa khác hoặc bỏ bớt bộ lọc." : "Lưu những vị trí bạn quan tâm để xem lại tại đây."}</p>
                {filtered ? <button type="button" className="button button-outline" onClick={reset}>Xóa bộ lọc</button> : <Link className="button button-primary" to="/jobs">Tìm việc làm</Link>}
              </div>
            )}
          </LoadState>
        </div>

        {/* Right Column: Sidebar */}
        <aside className="cand-saved-side-col">
          {/* Card 1: Trước khi ứng tuyển */}
          <div className="cand-sidebar-card">
            <div className="cand-sidebar-card-header">
              <div className="cand-sidebar-icon-circle">
                <Target size={18} />
              </div>
              <h3 className="cand-sidebar-title">Trước khi ứng tuyển</h3>
            </div>
            <ul className="cand-checklist">
              <li className="cand-checklist-item">
                <Check size={16} className="cand-checklist-check" />
                <span>Đối chiếu yêu cầu công việc</span>
              </li>
              <li className="cand-checklist-item">
                <Check size={16} className="cand-checklist-check" />
                <span>Cập nhật CV phù hợp</span>
              </li>
              <li className="cand-checklist-item">
                <Check size={16} className="cand-checklist-check" />
                <span>Chuẩn bị thông tin phỏng vấn</span>
              </li>
            </ul>
          </div>

          {/* Card 2: Gợi ý cho bạn */}
          <div className="cand-sidebar-card">
            <div className="cand-sidebar-card-header">
              <div className="cand-sidebar-icon-circle">
                <Lightbulb size={18} />
              </div>
              <h3 className="cand-sidebar-title">Gợi ý cho bạn</h3>
            </div>
            <p className="cand-suggested-subtext">
              Khám phá thêm các vị trí đang tuyển.
            </p>
            <div className="cand-suggested-list">
              {suggestedJobs.map((sJob) => (
                <Link
                  key={sJob.id}
                  to={`/jobs/${sJob.id}`}
                  className="cand-suggested-item"
                >
                  <CompanyLogo
                    companyName={sJob.company_name}
                    logo={sJob.logo}
                    size={32}
                    className="cand-company-logo"
                  />
                  <div className="cand-suggested-info">
                    <strong className="cand-suggested-title">{sJob.title}</strong>
                    <p className="cand-suggested-company">
                      {sJob.company_name} · {sJob.location}
                    </p>
                  </div>
                  <ChevronRight size={15} color="#7a6657" />
                </Link>
              ))}
              {!suggestedJobs.length && <Link to="/jobs">Khám phá việc làm <ArrowRight size={14} /></Link>}
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
