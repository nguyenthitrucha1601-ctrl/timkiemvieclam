import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BriefcaseBusiness, UserRound } from "lucide-react";
import { api } from "./api";
import "./admin-activity-chart.css";

const periods = [
  ["month", "Tháng", "6 tháng gần đây"],
  ["quarter", "Quý", "4 quý gần đây"],
  ["year", "Năm", "5 năm gần đây"],
];

const series = [
  { key: "users", label: "Người dùng mới", color: "#a77b4f" },
  { key: "jobs", label: "Tin tuyển dụng mới", color: "#d97706" },
  { key: "applications", label: "Đơn ứng tuyển mới", color: "#30251d" },
];

const format = (value) => Number(value || 0).toLocaleString("vi-VN");
const barColor = "#30251d";

export function AdminActivityChart({ compact = false }) {
  const [period, setPeriod] = useState("month");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setError("");
    api(`/admin/activity?period=${period}`, { signal: controller.signal })
      .then(setData)
      .catch((requestError) => {
        if (!controller.signal.aborted) setError(requestError.message);
      });
    return () => controller.abort();
  }, [period]);

  const currentData = data?.period === period ? data : null;
  const points = period === "month" ? currentData?.points?.slice(-6) || [] : currentData?.points || [];
  const totals = Object.fromEntries(
    series.map(({ key }) => [key, points.reduce((sum, point) => sum + Number(point[key] || 0), 0)]),
  );
  const pointTotal = (point) => series.reduce((sum, { key }) => sum + Number(point[key] || 0), 0);
  const total = Object.values(totals).reduce((sum, value) => sum + value, 0);
  const observedMax = Math.max(0, ...points.map(pointTotal));
  const max = Math.max(2, Math.ceil(observedMax / 2) * 2);
  const width = compact ? 520 : 900;
  const height = compact ? 215 : 260;
  const left = compact ? 30 : 48;
  const right = compact ? 6 : 20;
  const top = compact ? 8 : 20;
  const bottom = compact ? 24 : 38;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const groupWidth = plotWidth / Math.max(1, points.length);
  const barWidth = Math.min(24, groupWidth * 0.58);
  const x = (index) => left + (index + 0.5) * groupWidth;
  const y = (value) => top + plotHeight * (1 - Number(value || 0) / max);

  return (
    <section className={`admin-activity-card${compact ? " compact" : ""}`} aria-labelledby="admin-activity-title">
      <div className="admin-activity-header">
        <div>
          <span className="eyebrow">HOẠT ĐỘNG NỀN TẢNG</span>
          <h2 id="admin-activity-title">Biểu đồ hoạt động</h2>
          <p>{periods.find(([value]) => value === period)?.[2]} · múi giờ Việt Nam</p>
        </div>
        <div className="admin-activity-periods" role="group" aria-label="Khoảng thời gian biểu đồ">
          {periods.map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={period === value}
              className={period === value ? "active" : ""}
              onClick={() => setPeriod(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <p className="inline-error" role="alert">{error}</p>
      ) : !currentData ? (
        <p className="admin-activity-loading" role="status">Đang tải biểu đồ…</p>
      ) : (
        <>
          <div className="admin-activity-legend">
            <span className="admin-activity-legend-item">
              <i style={{ backgroundColor: barColor }} />
              <span>Tổng hoạt động</span>
              <strong>{format(total)}</strong>
            </span>
          </div>
          <div className="admin-activity-scroll">
            <svg
              className="admin-activity-svg"
              viewBox={`0 0 ${width} ${height}`}
              role="img"
              aria-label={`Biểu đồ cột ${periods.find(([value]) => value === period)?.[2]}: tổng ${format(total)} hoạt động; ${series.map(({ key, label }) => `${label} ${format(totals[key])}`).join(", ")}`}
            >
              {[0, 0.5, 1].map((fraction) => {
                const value = max * fraction;
                const ordinate = y(value);
                return (
                  <g key={fraction}>
                    <line x1={left} x2={width - right} y1={ordinate} y2={ordinate} className="admin-activity-gridline" />
                    <text x={left - 11} y={ordinate + 4} textAnchor="end" className="admin-activity-axis">{format(Math.round(value))}</text>
                  </g>
                );
              })}
              {points.map((point, index) => (
                <text key={point.key} x={x(index)} y={height - 8} textAnchor="middle" className="admin-activity-axis">{point.label}</text>
              ))}
              {points.map((point, index) => (
                <rect
                  key={point.key}
                  className="admin-activity-bar"
                  x={x(index) - barWidth / 2}
                  y={y(pointTotal(point))}
                  width={barWidth}
                  height={Math.max(0, top + plotHeight - y(pointTotal(point)))}
                  rx="4"
                  fill={barColor}
                  tabIndex="0"
                >
                  <title>{`${point.label}: tổng ${format(pointTotal(point))}; ${series.map(({ key, label }) => `${label} ${format(point[key])}`).join(", ")}`}</title>
                </rect>
              ))}
            </svg>
            {total === 0 && (
              <p className="admin-activity-empty">Chưa có hoạt động trong khoảng thời gian này.</p>
            )}
          </div>
          <details className="admin-activity-details">
            <summary>Xem số liệu chi tiết</summary>
            <div className="admin-activity-table-wrap">
              <table>
                <thead><tr><th>Thời gian</th>{series.map(({ key, label }) => <th key={key}>{label}</th>)}</tr></thead>
                <tbody>{points.map((point) => <tr key={point.key}><th>{point.label}</th>{series.map(({ key }) => <td key={key}>{format(point[key])}</td>)}</tr>)}</tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </section>
  );
}

export function AdminOverviewPanels() {
  const [recent, setRecent] = useState([]);
  const [recentError, setRecentError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      api("/admin/users", { signal: controller.signal }),
      api("/admin/jobs", { signal: controller.signal }),
    ]).then(([users, jobs]) => {
      const events = [
        ...users.map((user) => ({
          type: "user", title: user.full_name || user.email,
          detail: "Người dùng mới", at: user.created_at, target: "users",
        })),
        ...jobs.map((job) => ({
          type: "job", title: job.title,
          detail: job.company_name || "Tin tuyển dụng mới",
          at: job.created_at || job.posted_at, target: "jobs",
        })),
      ];
      events.sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0));
      setRecent(events.slice(0, 4));
    }).catch((error) => {
      if (!controller.signal.aborted) setRecentError(error.message);
    });
    return () => controller.abort();
  }, []);

  return (
    <div className="admin-overview-panels">
      <AdminActivityChart />
      <aside className="admin-overview-links">
        <div className="admin-overview-recent-header">
          <h2>Hoạt động gần đây</h2>
        </div>
        <div className="admin-overview-recent-list">
          {recentError && <p className="inline-error" role="alert">{recentError}</p>}
          {!recentError && recent.length === 0 && <p className="admin-overview-recent-empty">Chưa có hoạt động mới.</p>}
          {recent.map((event, index) => (
            <Link key={`${event.type}-${event.title}-${index}`} to={`/dashboard?tab=${event.target}`} className="admin-overview-recent-item">
              <span className={`admin-overview-event-icon ${event.type}`}>
                {event.type === "user" ? <UserRound size={15} /> : <BriefcaseBusiness size={15} />}
              </span>
              <span className="admin-overview-event-copy">
                <strong>{event.title}</strong>
                <small>{event.detail}</small>
              </span>
            </Link>
          ))}
        </div>
      </aside>
    </div>
  );
}
