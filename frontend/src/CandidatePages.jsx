import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bookmark,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  FileCheck2,
  FileText,
  Info,
  ListChecks,
  MapPin,
  MessageSquare,
  RefreshCw,
  Search,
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

export function CandidateApplications() {
  const { rows, error, reload } = useCandidateResource(
    "/candidate/applications",
  );
  const [status, setStatus] = useState(""),
    [keyword, setKeyword] = useState(""),
    [sort, setSort] = useState("newest"),
    [page, setPage] = useState(1),
    [selectedId, setSelectedId] = useState(null);
  const detailId = useId(),
    detail = useRef(null);
  const visible = (rows || [])
    .filter(
      (item) =>
        (!status || item.status === status) &&
        normalize(
          `${item.job_title} ${item.company_name} ${item.resume_title}`,
        ).includes(normalize(keyword)),
    )
    .sort(
      (a, b) =>
        (timestamp(a.created_at) - timestamp(b.created_at) || a.id - b.id) *
        (sort === "oldest" ? 1 : -1),
    );
  const pages = Math.max(1, Math.ceil(visible.length / pageSize)),
    currentPage = Math.min(page, pages),
    shown = visible.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const selected = shown.find((item) => item.id === selectedId) || shown[0];
  const stage = stages[selected?.status];
  const waiting = rows?.filter((item) =>
    ["NEW", "VIEWED"].includes(item.status),
  ).length;
  const interviewed = rows?.filter(
    (item) => item.status === "INTERVIEW",
  ).length;
  const hired = rows?.filter((item) => item.status === "HIRED").length,
    rejected = rows?.filter((item) => item.status === "REJECTED").length;
  function reset() {
    setStatus("");
    setKeyword("");
    setSort("newest");
    setPage(1);
  }
  function choose(id) {
    setSelectedId(id);
    if (window.matchMedia("(max-width: 1050px)").matches)
      detail.current?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
        block: "start",
      });
  }
  return (
    <section className="candidate-page cp-applications">
      <div className="cp-banner">
        <div>
          <span className="eyebrow">HÀNH TRÌNH NGHỀ NGHIỆP</span>
          <h2>Theo dõi từng cơ hội của bạn</h2>
          <p>
            Xem hồ sơ đã nộp, cập nhật tuyển dụng và chuẩn bị cho bước tiếp
            theo.
          </p>
        </div>
        <Link className="button cp-banner-button" to="/jobs">
          Tìm cơ hội mới
          <ArrowRight size={17} />
        </Link>
      </div>
      <div className="cp-metrics">
        {[
          ["Đơn đã nộp", rows?.length, FileText, "Mỗi đơn gắn với một hồ sơ"],
          ["Chờ xử lý", waiting, Clock3, "Chờ duyệt hoặc đã xem"],
          [
            "Đang phỏng vấn",
            interviewed,
            MessageSquare,
            "Hồ sơ ở bước phỏng vấn",
          ],
          [
            "Đã có kết quả",
            rows ? hired + rejected : undefined,
            FileCheck2,
            rows
              ? `${hired} trúng tuyển · ${rejected} từ chối`
              : "Trúng tuyển hoặc từ chối",
          ],
        ].map(([label, count, Icon, note]) => (
          <div className="cp-metric" key={label}>
            <span className="cp-metric-icon">
              <Icon size={21} />
            </span>
            <div>
              <small>{label}</small>
              <strong>{count ?? "—"}</strong>
              <p>{note}</p>
            </div>
          </div>
        ))}
      </div>
      <div
        className="cp-status-filters"
        aria-label="Lọc trạng thái đơn ứng tuyển"
      >
        {[
          ["", "Tất cả"],
          ...Object.entries(stages).map(([key, value]) => [key, value.label]),
        ].map(([value, label]) => (
          <button
            key={value}
            className={status === value ? "is-active" : ""}
            aria-pressed={status === value}
            onClick={() => {
              setStatus(value);
              setPage(1);
            }}
          >
            {label}
            <span>
              {rows
                ? rows.filter((item) => !value || item.status === value).length
                : "—"}
            </span>
          </button>
        ))}
      </div>
      <div className="cp-toolbar">
        <SearchField
          label="Tìm đơn ứng tuyển"
          value={keyword}
          change={(value) => {
            setKeyword(value);
            setPage(1);
          }}
          placeholder="Tên vị trí, công ty hoặc hồ sơ…"
        />
        <select
          aria-label="Sắp xếp đơn ứng tuyển"
          value={sort}
          onChange={(event) => {
            setSort(event.target.value);
            setPage(1);
          }}
        >
          <option value="newest">Nộp gần đây nhất</option>
          <option value="oldest">Nộp lâu nhất</option>
        </select>
        <button
          className="cp-refresh"
          aria-label="Làm mới đơn ứng tuyển"
          disabled={!rows && !error}
          onClick={reload}
        >
          <RefreshCw size={18} />
        </button>
      </div>
      <LoadState rows={rows} error={error} reload={reload}>
        <div className="cp-results">
          <span>
            {visible.length} đơn
            {status ? ` · ${stages[status].label}` : " ứng tuyển"}
          </span>
          {(status || keyword) && (
            <button className="text-button" onClick={reset}>
              Xóa bộ lọc
            </button>
          )}
        </div>
        {visible.length ? (
          <div className="cp-application-layout">
            <div>
              <div className="cp-application-list">
                {shown.map((item) => (
                  <article
                    className={`cp-application-card ${selected?.id === item.id ? "is-selected" : ""}`}
                    key={item.id}
                  >
                    <div className="cp-card-top">
                      <CompanyLogo companyName={item.company_name} logo={item.company_logo} size={44} className="cp-company-logo" />
                      <div className="cp-card-title">
                        <h3>{item.job_title}</h3>
                        {item.company_id ? (
                          <Link to={`/companies/${item.company_id}`}>
                            {item.company_name}
                          </Link>
                        ) : (
                          <p>{item.company_name}</p>
                        )}
                      </div>
                      <span
                        className={`cp-stage cp-stage-${item.status.toLowerCase()}`}
                      >
                        {stages[item.status]?.label || item.status}
                      </span>
                    </div>
                    <JobMeta job={item} />
                    <div className="cp-application-info">
                      <span>
                        <FileText size={14} />
                        {item.resume_title}
                      </span>
                      <span>
                        <CalendarDays size={14} />
                        Nộp ngày {date(item.created_at)}
                      </span>
                    </div>
                    <div className="cp-card-footer">
                      <small>
                        Đơn #{item.id}
                        {item.job_availability &&
                          item.job_availability !== "OPEN" &&
                          ` · ${availabilityLabels[item.job_availability] || "Tin không còn hiển thị"}`}
                      </small>
                      <button
                        className="cp-detail-button"
                        aria-label={`Xem chi tiết đơn #${item.id}`}
                        aria-pressed={selected?.id === item.id}
                        aria-controls={detailId}
                        onClick={() => choose(item.id)}
                      >
                        Xem chi tiết
                        <ArrowRight size={15} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
              <Pagination page={currentPage} pages={pages} change={setPage} />
            </div>
            <aside
              className="cp-application-detail"
              id={detailId}
              ref={detail}
              aria-label="Chi tiết đơn ứng tuyển"
            >
              <p className="cp-sr-only" role="status">
                Đang xem đơn #{selected.id}: {selected.job_title}.{" "}
                {stage?.label || selected.status}.
              </p>
              <div className="cp-detail-heading">
                <span className="eyebrow">ĐƠN ỨNG TUYỂN #{selected.id}</span>
                <h3>{selected.job_title}</h3>
                <div className="cp-detail-company"><CompanyLogo companyName={selected.company_name} logo={selected.company_logo} size={30} className="cp-company-logo" /><p>{selected.company_name}</p></div>
              </div>
              <div className="cp-detail-body">
                <div className="cp-evidence">
                  <div>
                    <span className="cp-evidence-dot">
                      <Check size={12} />
                    </span>
                    <div>
                      <strong>Đã nộp hồ sơ</strong>
                      <small>{date(selected.created_at)}</small>
                    </div>
                  </div>
                  <div>
                    <span
                      className={`cp-evidence-dot cp-dot-${selected.status.toLowerCase()}`}
                    />
                    <div>
                      <strong>
                        Hiện tại: {stage?.label || selected.status}
                      </strong>
                      <p>
                        {stage?.description ||
                          "Theo dõi thông báo để biết cập nhật từ nhà tuyển dụng."}
                      </p>
                    </div>
                  </div>
                </div>
                <dl className="cp-detail-job-facts">
                  <div>
                    <dt>Mức lương đăng tuyển</dt>
                    <dd>{money(selected.salary_min, selected.salary_max)}</dd>
                  </div>
                  <div>
                    <dt>Hạn nộp của tin</dt>
                    <dd>{date(selected.expires_at)}</dd>
                  </div>
                </dl>
                <div className="cp-resume-link">
                  <FileText size={22} />
                  <div>
                    <small>Hồ sơ sử dụng</small>
                    <strong>{selected.resume_title}</strong>
                    <Link to={`/resumes/${selected.resume_id}`}>
                      {selected.file_path ? "Xem hồ sơ & CV" : "Xem hồ sơ"}
                      <ArrowRight size={13} />
                    </Link>
                  </div>
                </div>
                <section className="cp-note">
                  <h4>
                    <MessageSquare size={15} />
                    Ghi chú của đơn
                  </h4>
                  <p>
                    {selected.note?.trim() || "Đơn ứng tuyển chưa có ghi chú."}
                  </p>
                </section>
                <section
                  className={`cp-next-step cp-next-${selected.status.toLowerCase()}`}
                >
                  <h4>Bạn có thể chuẩn bị gì?</h4>
                  <p>
                    {stage?.next ||
                      "Theo dõi thông báo và rà soát thông tin hồ sơ của bạn."}
                  </p>
                </section>
                <div className="cp-detail-actions">
                  {selected.job_availability === "OPEN" ? (
                    <Link
                      className="button button-primary"
                      to={`/jobs/${selected.job_id}`}
                    >
                      Xem tin tuyển dụng
                      <ArrowRight size={15} />
                    </Link>
                  ) : (
                    <p className="cp-unavailable-note">
                      <Info size={16} />
                      Tin{" "}
                      {selected.job_availability === "EXPIRED"
                        ? "đã hết hạn"
                        : selected.job_availability === "CLOSED"
                          ? "đã đóng"
                          : "không còn hiển thị"}
                      . Đơn và hồ sơ đã nộp vẫn được giữ lại.
                    </p>
                  )}
                  <Link
                    className="cp-notification-link"
                    to="/dashboard?tab=notifications"
                  >
                    Xem thông báo tuyển dụng
                    <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            </aside>
          </div>
        ) : (
          <Empty
            filtered={Boolean(status || keyword)}
            reset={reset}
            title="Cơ hội tiếp theo đang chờ bạn"
            description="Khi bạn nộp hồ sơ vào một tin tuyển dụng, đơn và trạng thái xử lý sẽ xuất hiện tại đây."
            icon={ListChecks}
          />
        )}
        <p className="cp-footnote">
          <Info size={14} />
          Trạng thái do nhà tuyển dụng cập nhật. Một vị trí có thể có nhiều đơn
          khi bạn dùng các hồ sơ khác nhau.
        </p>
      </LoadState>
    </section>
  );
}

export function SavedJobs({ notify }) {
  const { rows, setRows, error, reload } = useCandidateResource(
    "/candidate/bookmarks?includeUnavailable=true",
  );
  const [keyword, setKeyword] = useState(""),
    [availability, setAvailability] = useState(""),
    [location, setLocation] = useState(""),
    [sort, setSort] = useState("saved"),
    [page, setPage] = useState(1),
    [busyId, setBusyId] = useState(null),
    [actionError, setActionError] = useState("");
  const requestBusy = useRef(false);
  const cities = [
    ...new Set([
      ...(rows || []).map((job) => job.location).filter(Boolean),
      ...(location ? [location] : []),
    ]),
  ].sort((a, b) => a.localeCompare(b, "vi"));
  const active = rows?.filter((job) => job.availability === "OPEN").length;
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
  const pages = Math.max(1, Math.ceil(visible.length / pageSize)),
    currentPage = Math.min(page, pages),
    shown = visible.slice((currentPage - 1) * pageSize, currentPage * pageSize);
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
      notify(`Đã bỏ lưu “${job.title}”.`);
    } catch (err) {
      setActionError(err.message);
    } finally {
      requestBusy.current = false;
      setBusyId(null);
    }
  }
  return (
    <section className="candidate-page cp-saved">
      <div className="cp-banner">
        <div>
          <span className="eyebrow">DANH SÁCH CƠ HỘI</span>
          <h2>Giữ lại những công việc bạn quan tâm</h2>
          <p>
            So sánh yêu cầu, mức lương và hạn nộp để chọn cơ hội phù hợp với
            bạn.
          </p>
        </div>
        <Link className="button cp-banner-button" to="/jobs">
          Khám phá việc làm
          <ArrowRight size={17} />
        </Link>
      </div>
      <div className="cp-saved-summary">
        <div>
          <span className="cp-summary-icon">
            <Bookmark size={22} />
          </span>
          <div>
            <strong>{rows?.length ?? "—"}</strong>
            <span>việc đã lưu</span>
          </div>
        </div>
        <div>
          <span className="cp-summary-icon">
            <BriefcaseBusiness size={22} />
          </span>
          <div>
            <strong>{active ?? "—"}</strong>
            <span>còn nhận hồ sơ</span>
          </div>
        </div>
        <p>
          <Info size={18} />
          Tin hết hạn hoặc đã đóng vẫn nằm trong danh sách để bạn xem lại và bỏ
          lưu khi cần.
        </p>
      </div>
      <div className="cp-toolbar cp-saved-toolbar">
        <SearchField
          label="Tìm việc đã lưu"
          value={keyword}
          change={(value) => {
            setKeyword(value);
            setPage(1);
          }}
          placeholder="Vị trí, công ty hoặc địa điểm…"
        />
        <select
          aria-label="Địa điểm việc đã lưu"
          value={location}
          onChange={(event) => {
            setLocation(event.target.value);
            setPage(1);
          }}
        >
          <option value="">Tất cả địa điểm</option>
          {cities.map((city) => (
            <option key={city}>{city}</option>
          ))}
        </select>
        <select
          aria-label="Sắp xếp việc đã lưu"
          value={sort}
          onChange={(event) => {
            setSort(event.target.value);
            setPage(1);
          }}
        >
          <option value="saved">Lưu gần đây nhất</option>
          <option value="deadline">Hạn nộp gần nhất</option>
          <option value="salary">Mức lương cao nhất</option>
        </select>
        <button
          className="cp-refresh"
          aria-label="Làm mới việc đã lưu"
          disabled={busyId !== null || (!rows && !error)}
          onClick={reload}
        >
          <RefreshCw size={18} />
        </button>
      </div>
      <div
        className="cp-status-filters"
        aria-label="Lọc tình trạng việc đã lưu"
      >
        {[
          ["", "Tất cả", rows?.length],
          ["OPEN", "Đang tuyển", active],
          [
            "INACTIVE",
            "Không còn nhận hồ sơ",
            rows ? rows.length - active : undefined,
          ],
        ].map(([value, label, count]) => (
          <button
            key={value}
            aria-pressed={availability === value}
            className={availability === value ? "is-active" : ""}
            onClick={() => {
              setAvailability(value);
              setPage(1);
            }}
          >
            {label}
            <span>{count ?? "—"}</span>
          </button>
        ))}
      </div>
      {actionError && (
        <p className="cp-action-error" role="alert">
          {actionError} Việc vẫn được giữ trong danh sách; bạn có thể thử bỏ lưu
          lại.
        </p>
      )}
      <LoadState rows={rows} error={error} reload={reload}>
        <div className="cp-results">
          <span>
            {visible.length} việc phù hợp{location ? ` · ${location}` : ""}
            {sort === "deadline" && " · Ưu tiên tin đang tuyển"}
          </span>
          {filtered && (
            <button className="text-button" onClick={reset}>
              Xóa bộ lọc
            </button>
          )}
        </div>
        {visible.length ? (
          <div className="cp-saved-layout">
            <div>
              <div className="cp-saved-list">
                {shown.map((job) => (
                  <article
                    className={`cp-saved-card ${job.availability !== "OPEN" ? "is-inactive" : ""}`}
                    key={job.id}
                  >
                    <div className="cp-card-top">
                      <CompanyLogo companyName={job.company_name} logo={job.company_logo} size={44} className="cp-company-logo" />
                      <div className="cp-card-title">
                        <h3>
                          {job.availability === "OPEN" ? (
                            <Link to={`/jobs/${job.id}`}>{job.title}</Link>
                          ) : (
                            job.title
                          )}
                        </h3>
                        {job.company_id ? (
                          <Link to={`/companies/${job.company_id}`}>
                            {job.company_name}
                          </Link>
                        ) : (
                          <p>{job.company_name}</p>
                        )}
                      </div>
                      <button
                        className="cp-unbookmark"
                        aria-label={`Bỏ lưu việc làm ${job.title}`}
                        title="Bỏ lưu việc làm"
                        disabled={busyId !== null}
                        onClick={() => remove(job)}
                      >
                        <Bookmark size={20} fill="currentColor" />
                      </button>
                    </div>
                    {job.description && (
                      <p className="cp-saved-excerpt">{job.description}</p>
                    )}
                    <div className="cp-saved-salary">
                      {money(job.salary_min, job.salary_max)}
                    </div>
                    <JobMeta job={job} />
                    <div className="cp-job-tags">
                      {[job.category, job.level].filter(Boolean).map((tag) => (
                        <span key={tag}>{tag}</span>
                      ))}
                      <Availability value={job.availability} />
                    </div>
                    <div className="cp-saved-dates">
                      <span>
                        <CalendarDays size={14} />
                        Hạn nộp: <strong>{date(job.expires_at)}</strong>
                      </span>
                      <small>Lưu ngày {date(job.saved_at)}</small>
                    </div>
                    <div className="cp-saved-card-bottom">
                      {job.availability === "OPEN" ? (
                        <>
                          <span>Đọc kỹ yêu cầu trước khi chọn hồ sơ.</span>
                          <Link
                            className="button button-outline"
                            to={`/jobs/${job.id}`}
                          >
                            Xem & ứng tuyển
                            <ArrowRight size={14} />
                          </Link>
                        </>
                      ) : (
                        <>
                          <span>
                            {job.availability === "EXPIRED"
                              ? "Tin đã qua hạn nộp hồ sơ."
                              : job.availability === "CLOSED"
                                ? "Nhà tuyển dụng đã đóng tin này."
                                : "Tin hiện không được hiển thị công khai."}
                          </span>
                          <Link
                            className="cp-find-similar"
                            to={`/jobs?keyword=${encodeURIComponent(job.title)}`}
                          >
                            Tìm việc tương tự
                            <ArrowRight size={14} />
                          </Link>
                        </>
                      )}
                      {busyId === job.id && (
                        <span className="cp-removing" role="status">
                          Đang bỏ lưu…
                        </span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
              <Pagination page={currentPage} pages={pages} change={setPage} />
            </div>
            <aside className="cp-saved-guide">
              <span className="cp-guide-icon">
                <FileCheck2 size={25} />
              </span>
              <span className="eyebrow">CHỌN CƠ HỘI CÓ CHỦ ĐÍCH</span>
              <h3>Trước khi bấm ứng tuyển</h3>
              <ol>
                <li>
                  <strong>Đối chiếu công việc</strong>
                  <p>
                    Ưu tiên vị trí có nhiệm vụ, kỹ năng và cấp bậc phù hợp với
                    kinh nghiệm của bạn.
                  </p>
                </li>
                <li>
                  <strong>Kiểm tra điều kiện</strong>
                  <p>
                    Xem mức lương, địa điểm, loại hình làm việc và hạn nộp hồ
                    sơ.
                  </p>
                </li>
                <li>
                  <strong>Chọn CV phù hợp</strong>
                  <p>
                    Làm rõ những dự án và kết quả liên quan đến yêu cầu của vị
                    trí.
                  </p>
                </li>
              </ol>
              <Link
                className="button cp-banner-button"
                to="/dashboard?tab=resumes"
              >
                Chuẩn bị hồ sơ
                <ArrowRight size={15} />
              </Link>
              <p className="cp-guide-note">
                Lưu việc giúp bạn xem lại cơ hội. Đơn chỉ được tạo khi bạn chọn
                hồ sơ và gửi ứng tuyển.
              </p>
            </aside>
          </div>
        ) : (
          <Empty
            filtered={filtered}
            reset={reset}
            title="Lưu lại một cơ hội bạn thích"
            description="Bấm biểu tượng lưu ở trang việc làm để đưa vị trí vào danh sách và xem lại sau."
            icon={Bookmark}
          />
        )}
      </LoadState>
    </section>
  );
}
