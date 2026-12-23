import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bell,
  Bookmark,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  Info,
  ListChecks,
  RefreshCw,
  Search,
  Sparkles,
  Video,
} from "lucide-react";
import { api } from "./api";

const isSeen = (item) => item.seen === true || item.seen === 1 || item.seen === "1";

const fold = (v) =>
  String(v || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .trim();

function todayIsoVN() {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const get = (k) => parts.find((p) => p.type === k)?.value || "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function formatTimeShort(value) {
  if (!value) return "Vừa xong";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const dayIso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  if (dayIso === todayIsoVN()) return `${hh}:${mm}`;
  const dd = String(d.getDate()).padStart(2, "0");
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}/${mo}/${d.getFullYear()}, ${hh}:${mm}`;
}

function classifyNotif(item) {
  const txt = fold(`${item.title || ""} ${item.body || ""} ${item.message || ""} ${item.content || ""}`);
  if (txt.includes("trung tuyen")) return "hired";
  if (txt.includes("phong van") || item.title === "PhongVan" || item.title === "LichPhongVan") return "interview";
  if (item.title === "UngTuyen" || txt.includes("ung tuyen") || txt.includes("ho so")) return "application";
  return "system";
}

function displayTitle(item, kind) {
  if (kind === "hired") return "Chúc mừng! Bạn đã trúng tuyển";
  if (kind === "interview") return "Mời phỏng vấn";
  if (kind === "application") return "Cập nhật hồ sơ ứng tuyển";
  if (item.title && !["UngTuyen", "PhongVan", "LichPhongVan", "HeThong", "TuyenDung", "TaiKhoan"].includes(item.title)) {
    return item.title;
  }
  return "Thông báo từ hệ thống TRUCHA";
}

export function NotificationCenter({ user, notify }) {
  const [rows, setRows] = useState(null);
  const [interviews, setInterviews] = useState([]);
  const [loadError, setLoadError] = useState("");
  const [revision, setRevision] = useState(0);
  const [tab, setTab] = useState("all"); // all | unread | application | system
  const [keyword, setKeyword] = useState("");
  const [busyAll, setBusyAll] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoadError("");
    api("/notifications", { signal: controller.signal })
      .then((res) => setRows(Array.isArray(res) ? res : []))
      .catch((err) => {
        if (!controller.signal.aborted) {
          setLoadError(err.message || "Không tải được thông báo.");
          setRows([]);
        }
      });

    if (user?.role === "CANDIDATE") {
      api("/candidate/interviews", { signal: controller.signal })
        .then((res) => setInterviews(Array.isArray(res) ? res : []))
        .catch(() => setInterviews([]));
    }
    return () => controller.abort();
  }, [revision, user?.role]);

  async function markSeen(item) {
    if (isSeen(item)) return;
    setRows((prev) => (prev || []).map((r) => (r.id === item.id ? { ...r, seen: 1 } : r)));
    try {
      await api(`/notifications/${item.id}/seen`, { method: "PATCH" });
    } catch {}
  }

  async function markAllSeen() {
    if (!rows?.length || busyAll) return;
    setBusyAll(true);
    try {
      try {
        await api("/notifications/seen-all", { method: "PATCH" });
      } catch {
        await Promise.all(
          rows.filter((r) => !isSeen(r)).map((r) => api(`/notifications/${r.id}/seen`, { method: "PATCH" }))
        );
      }
      setRows((prev) => (prev || []).map((r) => ({ ...r, seen: 1 })));
      notify?.("Đã đánh dấu tất cả thông báo là đã đọc.");
    } catch (err) {
      notify?.(err.message || "Không thể cập nhật trạng thái thông báo.");
    } finally {
      setBusyAll(false);
    }
  }

  const all = rows || [];
  const unreadCount = all.filter((r) => !isSeen(r)).length;
  const appCount = all.filter((r) => {
    const k = classifyNotif(r);
    return k === "application" || k === "hired" || k === "interview";
  }).length;
  const ivCount = all.filter((r) => classifyNotif(r) === "interview").length;
  const sysCount = all.filter((r) => classifyNotif(r) === "system").length;
  const unreadPct = all.length ? Math.round((unreadCount / all.length) * 100) : 0;
  const readPct = all.length ? 100 - unreadPct : 0;

  const filtered = all.filter((r) => {
    const k = classifyNotif(r);
    if (tab === "unread" && isSeen(r)) return false;
    if (tab === "application" && !["application", "hired", "interview"].includes(k)) return false;
    if (tab === "system" && k !== "system") return false;
    if (keyword.trim()) {
      const q = fold(keyword);
      const hay = fold(`${r.title || ""} ${r.body || ""} ${r.message || ""} ${r.content || ""}`);
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const todayKey = todayIsoVN();
  const todayList = filtered.filter((r) => String(r.created_at || "").slice(0, 10) === todayKey);
  const earlierList = filtered.filter((r) => String(r.created_at || "").slice(0, 10) !== todayKey);

  const nextInterview =
    interviews.find((i) => i.status === "PENDING" || i.status === "CONFIRMED") || interviews[0] || null;

  const renderCard = (item) => {
    const seen = isSeen(item);
    const kind = classifyNotif(item);
    const body = item.body || item.message || item.content || "";
    return (
      <article
        key={item.id}
        className={`cn-card kind-${kind}${seen ? " is-read" : " is-unread"}`}
        onClick={() => markSeen(item)}
      >
        <div className="cn-card-left">
          {!seen && <span className="cn-dot" aria-label="Chưa đọc" />}
          <div className={`cn-icon kind-${kind}`}>
            {kind === "hired" ? (
              <Sparkles size={18} />
            ) : kind === "interview" ? (
              <CalendarDays size={18} />
            ) : kind === "application" ? (
              <FileText size={18} />
            ) : (
              <Bell size={18} />
            )}
          </div>
        </div>

        <div className="cn-card-body">
          <h3 className="cn-card-title">{displayTitle(item, kind)}</h3>
          {kind === "interview" ? (
            <div className="cn-interview-box">
              <p>{body}</p>
            </div>
          ) : (
            <p className="cn-card-desc">{body}</p>
          )}

          <div className="cn-card-footer">
            <span className="cn-card-time">
              <Clock size={13} />
              {formatTimeShort(item.created_at)} · {seen ? "Đã đọc" : "Chưa đọc"}
            </span>
            <div className="cn-card-actions" onClick={(e) => e.stopPropagation()}>
              {kind === "interview" ? (
                <Link to="/dashboard?tab=interviews" className="cn-btn-primary" onClick={() => markSeen(item)}>
                  Xem chi tiết lịch hẹn
                </Link>
              ) : kind === "hired" || kind === "application" ? (
                <Link to="/dashboard?tab=applications" className="cn-btn-primary" onClick={() => markSeen(item)}>
                  Xem đơn ứng tuyển
                </Link>
              ) : null}
              {!seen && (
                <button type="button" className="cn-btn-outline" onClick={() => markSeen(item)}>
                  Đánh dấu đã đọc
                </button>
              )}
            </div>
          </div>
        </div>
      </article>
    );
  };

  return (
    <section className="cn-page">
      <div className="cn-header">
        <h1>Thông báo</h1>
        <p>Nhận cập nhật mới nhất về hồ sơ, ứng tuyển và cơ hội phù hợp với bạn.</p>
      </div>

      {/* Top Toolbar */}
      <div className="cn-toolbar">
        <div className="cn-toolbar-right" style={{ width: "100%", justifyContent: "space-between" }}>
          <div className="cn-search" style={{ flex: "1 1 280px", maxWidth: 420 }}>
            <Search size={15} />
            <input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Tìm kiếm thông báo..."
              aria-label="Tìm kiếm thông báo"
            />
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button
              type="button"
              className="cn-mark-all"
              disabled={busyAll || unreadCount === 0}
              onClick={markAllSeen}
            >
              <Check size={15} />
              <span>Đánh dấu tất cả đã đọc</span>
            </button>
            <button
              type="button"
              className="cn-refresh"
              title="Làm mới"
              onClick={() => setRevision((v) => v + 1)}
            >
              <RefreshCw size={15} />
            </button>
          </div>
        </div>
      </div>

      {loadError && (
        <div className="inline-error" role="alert">
          {loadError}
        </div>
      )}

      {/* Main 2-column layout */}
      <div className="cn-layout">
        <div className="cn-main">
          <div className="cn-inbox-head">
            <h2>Hộp thư thông báo</h2>
          </div>

          {rows === null ? (
            <div className="cn-empty">Đang tải thông báo…</div>
          ) : filtered.length === 0 ? (
            <div className="cn-empty">
              <Bell size={26} color="#a77b4f" />
              <strong>Chưa có thông báo nào phù hợp</strong>
              <span>Các cập nhật về đơn ứng tuyển và lịch phỏng vấn sẽ xuất hiện tại đây.</span>
            </div>
          ) : (
            <>
              {todayList.length > 0 && (
                <div className="cn-group">
                  <div className="cn-group-head">
                    <span>Hôm nay</span>
                    {todayList.filter((i) => !isSeen(i)).length > 0 && (
                      <small className="cn-unread-pill">
                        ● {todayList.filter((i) => !isSeen(i)).length} thông báo chưa đọc
                      </small>
                    )}
                  </div>
                  <div className="cn-list">{todayList.map(renderCard)}</div>
                </div>
              )}

              {earlierList.length > 0 && (
                <div className="cn-group">
                  <div className="cn-group-head">
                    <span>Trước đó</span>
                  </div>
                  <div className="cn-list">{earlierList.map(renderCard)}</div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Right Sidebar */}
        <aside className="cn-aside">
          {nextInterview && (
            <div className="cn-side-card">
              <h3>Lịch phỏng vấn sắp tới</h3>
              <span className="cn-iv-pill">{nextInterview.scheduled_at || "Sắp diễn ra"}</span>
              <strong className="cn-iv-title">{nextInterview.job_title}</strong>
              <span className="cn-iv-meta">
                <Video size={14} />
                {nextInterview.mode === "ONLINE" ? "Trực tuyến (Google Meet)" : nextInterview.location || "Phỏng vấn trực tiếp"}
              </span>
              <Link to="/dashboard?tab=interviews" className="cn-side-btn">
                Xem lịch phỏng vấn <ArrowRight size={14} />
              </Link>
            </div>
          )}

          <div className="cn-side-card">
            <h3>Tình trạng hộp thư</h3>
            <div className="cn-status-top">
              <strong>
                {unreadCount}/{all.length} chưa đọc
              </strong>
              <span>
                {unreadPct}% chưa đọc · {readPct}% đã đọc
              </span>
            </div>
            <div className="cn-progress">
              <div style={{ width: `${unreadPct}%` }} />
            </div>
            <p className="cn-status-sub">
              {appCount} tin ứng tuyển · {ivCount} tin phỏng vấn · {sysCount} tin hệ thống
            </p>
          </div>

          <div className="cn-side-card">
            <h3>Đi nhanh đến</h3>
            <div className="cn-quick-links">
              <Link to="/dashboard?tab=applications">
                <span>
                  <ListChecks size={15} /> Theo dõi đơn ứng tuyển
                </span>
                <ChevronRight size={15} />
              </Link>
              <Link to="/dashboard?tab=saved">
                <span>
                  <Bookmark size={15} /> Việc làm đã lưu
                </span>
                <ChevronRight size={15} />
              </Link>
              <Link to="/dashboard?tab=resumes">
                <span>
                  <FileText size={15} /> Hồ sơ &amp; CV của bạn
                </span>
                <ChevronRight size={15} />
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
