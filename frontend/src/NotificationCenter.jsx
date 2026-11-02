import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bell,
  BellDot,
  Bookmark,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  FileText,
  Inbox,
  Info,
  ListChecks,
  RefreshCw,
  Search,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { api } from "./api";

const types = {
  UngTuyen: { label: "Ứng tuyển", icon: FileText },
  PhongVan: { label: "Phỏng vấn", icon: CalendarDays },
  TuyenDung: { label: "Tuyển dụng", icon: BriefcaseBusiness },
  HeThong: { label: "Hệ thống", icon: Info },
  TaiKhoan: { label: "Tài khoản", icon: UserRound },
};
const isSeen = (item) =>
  item.seen === true || item.seen === 1 || item.seen === "1";
const fold = (value) =>
  String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .trim();
const time = (value) => Date.parse(value) || 0;
function dateLabel(value) {
  const match = String(value || "").match(
    /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/,
  );
  return match
    ? `${match[3]}/${match[2]}/${match[1]}${match[4] ? ` · ${match[4]}:${match[5]}` : ""}`
    : "Chưa cập nhật thời gian";
}
function groupLabel(value) {
  const day = String(value || "").slice(0, 10);
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (name) => parts.find((entry) => entry.type === name).value;
  const today = `${part("year")}-${part("month")}-${part("day")}`;
  if (day === today) return "Hôm nay";
  const previous = new Date(`${today}T00:00:00Z`);
  previous.setUTCDate(previous.getUTCDate() - 1);
  if (day === previous.toISOString().slice(0, 10)) return "Hôm qua";
  return dateLabel(day);
}
function destination(item, role) {
  if (["UngTuyen", "PhongVan"].includes(item.title) && role !== "ADMIN")
    return {
      to: "/dashboard?tab=applications",
      label:
        role === "EMPLOYER" ? "Xem danh sách ứng viên" : "Xem đơn ứng tuyển",
    };
  if (item.title === "TuyenDung")
    return role === "CANDIDATE"
      ? { to: "/jobs", label: "Khám phá việc làm" }
      : { to: "/dashboard?tab=jobs", label: "Quản lý tin tuyển dụng" };
  if (item.title === "TaiKhoan")
    return { to: "/dashboard?tab=account", label: "Xem tài khoản" };
  return null;
}

export function NotificationCenter({ user, notify }) {
  const [rows, setRows] = useState(null),
    [loadError, setLoadError] = useState(""),
    [revision, setRevision] = useState(0);
  const [filter, setFilter] = useState("all"),
    [keyword, setKeyword] = useState(""),
    [type, setType] = useState(""),
    [sort, setSort] = useState("newest"),
    [page, setPage] = useState(1);
  const [busy, setBusy] = useState(null),
    [actionError, setActionError] = useState("");
  const requestBusy = useRef(false),
    activeFilter = useRef(null);
  const candidate = user.role === "CANDIDATE",
    employer = user.role === "EMPLOYER";
  useEffect(() => {
    const controller = new AbortController();
    setRows(null);
    setLoadError("");
    api("/notifications", { signal: controller.signal })
      .then(setRows)
      .catch((err) => {
        if (!controller.signal.aborted) setLoadError(err.message);
      });
    return () => controller.abort();
  }, [revision]);
  const unread = rows?.filter((item) => !isSeen(item)).length;
  const read = rows ? rows.length - unread : undefined;
  const readPercent = rows?.length
    ? Math.round((read * 100) / rows.length)
    : null;
  const availableTypes = [
    ...new Set((rows || []).map((item) => item.title).filter(Boolean)),
  ];
  const visible = (rows || [])
    .filter(
      (item) =>
        (filter === "all" ||
          (filter === "unread" ? !isSeen(item) : isSeen(item))) &&
        (!type || item.title === type) &&
        fold(
          `${types[item.title]?.label || item.title || "Thông báo"} ${item.body}`,
        ).includes(fold(keyword)),
    )
    .sort(
      (a, b) =>
        (time(a.created_at) - time(b.created_at) || a.id - b.id) *
        (sort === "oldest" ? 1 : -1),
    );
  const pages = Math.max(1, Math.ceil(visible.length / 6)),
    currentPage = Math.min(page, pages),
    shown = visible.slice((currentPage - 1) * 6, currentPage * 6);
  const filtered = filter !== "all" || Boolean(type || fold(keyword));
  const quickLinks = candidate
    ? [
        ["Theo dõi đơn ứng tuyển", "applications", ListChecks],
        ["Hồ sơ & CV", "resumes", FileText],
        ["Việc đã lưu", "saved", Bookmark],
      ]
    : employer
      ? [
          ["Quản lý ứng viên", "applications", Users],
          ["Tin tuyển dụng", "jobs", BriefcaseBusiness],
          ["Hồ sơ doanh nghiệp", "company", Building2],
        ]
      : [
          ["Tổng quan quản trị", "overview", ListChecks],
          ["Quản lý người dùng", "users", Users],
          ["Quản lý tin tuyển dụng", "jobs", BriefcaseBusiness],
        ];
  function reset() {
    setFilter("all");
    setKeyword("");
    setType("");
    setSort("newest");
    setPage(1);
  }
  function refresh() {
    if (!requestBusy.current) {
      setActionError("");
      setRevision((value) => value + 1);
    }
  }
  async function markRead(ids, all = false) {
    if (requestBusy.current || !ids.length) return;
    requestBusy.current = true;
    setBusy(all ? "all" : ids[0]);
    setActionError("");
    let changed = 0,
      failed = false;
    try {
      // Reuse the existing ownership-checked endpoint. Confirm each write before
      // updating the list, so a partial failure keeps its unread records intact.
      for (const id of ids) {
        await api(`/notifications/${id}/seen`, { method: "PATCH" });
        setRows(
          (items) =>
            items?.map((item) =>
              item.id === id ? { ...item, seen: true } : item,
            ) ?? items,
        );
        changed++;
      }
    } catch (err) {
      failed = true;
      setActionError(
        `${changed ? `Đã đánh dấu ${changed} thông báo đã đọc. ` : ""}${err.message} Các mục chưa được xác nhận vẫn hiển thị là chưa đọc. Bạn có thể thử lại hoặc làm mới hộp thư.`,
      );
    } finally {
      if (changed) {
        window.dispatchEvent(new Event("jobportal-notifications"));
        if (!failed)
          notify(
            all
              ? `Đã đánh dấu ${changed} thông báo đã đọc.`
              : "Đã đánh dấu thông báo đã đọc.",
          );
      }
      requestBusy.current = false;
      setBusy(null);
      if (changed)
        requestAnimationFrame(() =>
          activeFilter.current?.focus({ preventScroll: true }),
        );
    }
  }
  return (
    <section className="notification-center">
      <section className="forest-dashboard-banner nbox-banner">
        <div className="forest-dashboard-person">
          <span className="forest-dashboard-avatar nbox-avatar">
            <Bell size={29} />
          </span>
          <div>
            <span className="eyebrow">
              {candidate
                ? "HÀNH TRÌNH SỰ NGHIỆP"
                : employer
                  ? "KHÔNG GIAN TUYỂN DỤNG"
                  : "KHÔNG GIAN QUẢN TRỊ"}
            </span>
            <h2>Mọi cập nhật, trong một hộp thư</h2>
            <p>
              {user.fullName} ·{" "}
              {candidate
                ? "Theo dõi hồ sơ và những cơ hội bạn quan tâm."
                : employer
                  ? "Theo dõi ứng viên và hoạt động tuyển dụng."
                  : "Theo dõi thông báo dành cho tài khoản của bạn."}
            </p>
          </div>
        </div>
        <button
          className="button button-white nbox-read-all"
          disabled={!unread || busy !== null || !rows}
          onClick={() =>
            markRead(
              rows.filter((item) => !isSeen(item)).map((item) => item.id),
              true,
            )
          }
        >
          <CheckCheck size={17} />
          {busy === "all" ? "Đang đánh dấu…" : "Đánh dấu tất cả đã đọc"}
        </button>
      </section>
      <div className="stats-grid nbox-stats">
        {[
          ["TẤT CẢ THÔNG BÁO", rows?.length, Bell],
          ["CHƯA ĐỌC", unread, BellDot],
          ["ĐÃ ĐỌC", read, CheckCheck],
          [
            "CẬP NHẬT ỨNG TUYỂN",
            rows?.filter((item) => item.title === "UngTuyen").length,
            FileText,
          ],
        ].map(([label, value, Icon]) => (
          <div className="stat-card" key={label}>
            <small>{label}</small>
            <Icon size={22} />
            <strong>{value ?? "—"}</strong>
          </div>
        ))}
      </div>
      <div className="forest-dashboard-grid nbox-grid">
        <section className="forest-panel nbox-feed">
          <div className="forest-panel-heading">
            <div>
              <h2>Hộp thư thông báo</h2>
              <p>Các cập nhật mới nhất dành cho bạn.</p>
            </div>
            <button
              className="nbox-refresh"
              aria-label="Làm mới thông báo"
              disabled={busy !== null || (!rows && !loadError)}
              onClick={refresh}
            >
              <RefreshCw size={17} />
            </button>
          </div>
          <div className="nbox-tabs" aria-label="Lọc trạng thái thông báo">
            {[
              ["all", "Tất cả", rows?.length],
              ["unread", "Chưa đọc", unread],
              ["read", "Đã đọc", read],
            ].map(([value, label, count]) => (
              <button
                key={value}
                ref={filter === value ? activeFilter : null}
                className={filter === value ? "is-active" : ""}
                aria-pressed={filter === value}
                onClick={() => {
                  setFilter(value);
                  setPage(1);
                }}
              >
                {label}
                <span>{count ?? "—"}</span>
              </button>
            ))}
          </div>
          <div className="nbox-search">
            <Search size={17} />
            <input
              aria-label="Tìm thông báo"
              placeholder="Tìm nội dung thông báo…"
              value={keyword}
              onChange={(event) => {
                setKeyword(event.target.value);
                setPage(1);
              }}
            />
            {keyword && (
              <button
                aria-label="Xóa từ khóa thông báo"
                onClick={() => {
                  setKeyword("");
                  setPage(1);
                }}
              >
                <X size={16} />
              </button>
            )}
          </div>
          <div className="nbox-options">
            <select
              aria-label="Loại thông báo"
              value={type}
              onChange={(event) => {
                setType(event.target.value);
                setPage(1);
              }}
            >
              <option value="">Tất cả loại thông báo</option>
              {availableTypes.map((value) => (
                <option key={value} value={value}>
                  {types[value]?.label || value}
                </option>
              ))}
            </select>
            <select
              aria-label="Sắp xếp thông báo"
              value={sort}
              onChange={(event) => {
                setSort(event.target.value);
                setPage(1);
              }}
            >
              <option value="newest">Mới nhất trước</option>
              <option value="oldest">Cũ nhất trước</option>
            </select>
          </div>
          {actionError && (
            <p className="nbox-action-error" role="alert">
              {actionError}
            </p>
          )}
          {loadError ? (
            <div className="nbox-load-error" role="alert">
              <Info size={25} />
              <h3>Chưa tải được thông báo</h3>
              <p>{loadError}</p>
              <button className="button button-outline" onClick={refresh}>
                Thử lại
              </button>
            </div>
          ) : !rows ? (
            <div className="nbox-loading" role="status">
              <RefreshCw size={23} />
              Đang tải thông báo…
            </div>
          ) : (
            <>
              <div className="nbox-results">
                <span>
                  {visible.length} thông báo
                  {filter === "unread"
                    ? " chưa đọc"
                    : filter === "read"
                      ? " đã đọc"
                      : ""}
                </span>
                {filtered && (
                  <button className="text-button" onClick={reset}>
                    Xóa bộ lọc
                  </button>
                )}
              </div>
              {shown.length ? (
                <div className="nbox-list">
                  {shown.map((item, index) => {
                    const Icon = types[item.title]?.icon || Bell,
                      action = destination(item, user.role),
                      seen = isSeen(item);
                    return (
                      <div key={item.id}>
                        {(!index ||
                          groupLabel(shown[index - 1].created_at) !==
                            groupLabel(item.created_at)) && (
                          <h3 className="nbox-day">
                            {groupLabel(item.created_at)}
                          </h3>
                        )}
                        <article
                          className={`nbox-card ${seen ? "is-read" : "is-unread"}`}
                          aria-label={`Thông báo #${item.id}`}
                        >
                          <span
                            className={`nbox-item-icon nbox-type-${Object.hasOwn(types, item.title) ? item.title.toLowerCase() : "other"}`}
                          >
                            <Icon size={20} />
                          </span>
                          <div className="nbox-item-content">
                            <div className="nbox-item-heading">
                              <h3>
                                {item.title === "UngTuyen"
                                  ? employer
                                    ? "Hoạt động ứng tuyển"
                                    : "Cập nhật hồ sơ ứng tuyển"
                                  : types[item.title]?.label ||
                                    item.title ||
                                    "Thông báo"}
                              </h3>
                              <span
                                className={`nbox-read-state ${seen ? "" : "unread"}`}
                              >
                                {seen ? (
                                  <>
                                    <Check size={11} />
                                    Đã đọc
                                  </>
                                ) : (
                                  <>
                                    <span />
                                    Chưa đọc
                                  </>
                                )}
                              </span>
                            </div>
                            <p className="nbox-body">
                              {item.body || "Thông báo chưa có nội dung."}
                            </p>
                            <time
                              className="nbox-time"
                              dateTime={item.created_at || undefined}
                            >
                              {dateLabel(item.created_at)}
                            </time>
                            <div className="nbox-item-actions">
                              {action && (
                                <Link to={action.to}>
                                  {action.label}
                                  <ArrowRight size={13} />
                                </Link>
                              )}
                              {!seen && (
                                <button
                                  className="nbox-mark-read"
                                  aria-label={`Đánh dấu thông báo #${item.id} đã đọc`}
                                  disabled={busy !== null}
                                  onClick={() => markRead([item.id])}
                                >
                                  <CheckCheck size={14} />
                                  {busy === item.id
                                    ? "Đang cập nhật…"
                                    : "Đánh dấu đã đọc"}
                                </button>
                              )}
                            </div>
                          </div>
                        </article>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="nbox-empty">
                  <span>
                    <Inbox size={34} />
                  </span>
                  <h3>
                    {filtered
                      ? "Không có thông báo phù hợp"
                      : "Chưa có thông báo"}
                  </h3>
                  <p>
                    {filtered
                      ? "Thử đổi từ khóa hoặc bộ lọc để xem những thông báo khác."
                      : "Những cập nhật liên quan đến tài khoản của bạn sẽ xuất hiện tại đây."}
                  </p>
                  {filtered ? (
                    <button className="button button-outline" onClick={reset}>
                      Xóa bộ lọc
                    </button>
                  ) : (
                    <Link
                      className="button button-primary"
                      to={`/dashboard?tab=${candidate || employer ? "applications" : "overview"}`}
                    >
                      {candidate
                        ? "Xem đơn ứng tuyển"
                        : employer
                          ? "Xem danh sách ứng viên"
                          : "Xem tổng quan"}
                      <ArrowRight size={15} />
                    </Link>
                  )}
                </div>
              )}
              {pages > 1 && (
                <nav
                  className="nbox-pagination"
                  aria-label="Phân trang thông báo"
                >
                  <button
                    aria-label="Trang thông báo trước"
                    disabled={currentPage <= 1}
                    onClick={() => setPage(currentPage - 1)}
                  >
                    <ChevronLeft size={17} />
                  </button>
                  <span>
                    Trang {currentPage} / {pages}
                  </span>
                  <button
                    aria-label="Trang thông báo tiếp"
                    disabled={currentPage >= pages}
                    onClick={() => setPage(currentPage + 1)}
                  >
                    <ChevronRight size={17} />
                  </button>
                </nav>
              )}
            </>
          )}
        </section>
        <aside className="nbox-sidebar">
          <section className="forest-panel nbox-summary">
            <div className="forest-panel-heading">
              <h2>Tình trạng hộp thư</h2>
              <Inbox size={18} />
            </div>
            <div className="nbox-read-ratio">
              <strong>{readPercent === null ? "—" : `${readPercent}%`}</strong>
              <span>thông báo đã đọc</span>
            </div>
            {readPercent !== null && (
              <div
                className="nbox-progress"
                role="progressbar"
                aria-label="Tỷ lệ thông báo đã đọc"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={readPercent}
              >
                <span style={{ width: `${readPercent}%` }} />
              </div>
            )}
            <p>
              {!rows
                ? "Tải hộp thư để xem các cập nhật."
                : !rows.length
                  ? "Hộp thư sẽ được cập nhật khi có thông báo mới."
                  : unread
                    ? `${unread} thông báo đang chờ bạn đọc. Ưu tiên những cập nhật liên quan đến hồ sơ và tuyển dụng.`
                    : "Bạn đã đọc toàn bộ thông báo hiện có. Có thể làm mới hộp thư để kiểm tra cập nhật."}
            </p>
          </section>
          <section className="forest-panel">
            <div className="forest-panel-heading">
              <h2>Đi nhanh đến</h2>
              <ArrowRight size={17} />
            </div>
            <div className="forest-action-list nbox-quick-links">
              {quickLinks.map(([label, tab, Icon]) => (
                <Link key={tab} to={`/dashboard?tab=${tab}`}>
                  <Icon size={17} />
                  {label}
                  <ChevronRight size={14} />
                </Link>
              ))}
            </div>
          </section>
          <section className="forest-mini-banner nbox-guide">
            <span className="eyebrow light">BƯỚC TIẾP THEO</span>
            <h3>
              {candidate
                ? "Chuẩn bị cho cơ hội tiếp theo"
                : employer
                  ? "Kết nối với ứng viên phù hợp"
                  : "Theo dõi hoạt động tài khoản"}
            </h3>
            <p>
              {candidate
                ? "Khi có cập nhật hồ sơ, mở danh sách đơn để xem trạng thái và ghi chú. Với thông báo phỏng vấn, xác nhận thông tin với nhà tuyển dụng trước khi chuẩn bị."
                : employer
                  ? "Từ thông báo ứng tuyển, mở danh sách ứng viên để xem CV, ghi chú và cập nhật trạng thái xử lý phù hợp."
                  : "Kiểm tra nội dung thông báo và mở mục quản lý liên quan để xem thông tin đầy đủ."}
            </p>
            <Link
              className="button button-white"
              to={`/dashboard?tab=${candidate || employer ? "applications" : "overview"}`}
            >
              {candidate
                ? "Theo dõi đơn ứng tuyển"
                : employer
                  ? "Quản lý ứng viên"
                  : "Về tổng quan"}
              <ArrowRight size={14} />
            </Link>
          </section>
        </aside>
      </div>
    </section>
  );
}
