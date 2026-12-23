import { useContext } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bookmark,
  BriefcaseBusiness,
  Check,
  CircleDollarSign,
  Clock,
  MapPin,
  Sparkles,
} from "lucide-react";
import { money, workTypes } from "./api";
import { CompanyLogo } from "./CompanyLogo";
import { JobPreviewContext } from "./JobPreviewContext";

function formatPostedTime(value) {
  if (!value) return "Chưa có ngày đăng";
  const date = new Date(value);
  const timestamp = date.getTime();
  if (!Number.isFinite(timestamp)) return "Chưa có ngày đăng";
  const diffMinutes = Math.floor((Date.now() - timestamp) / 60000);
  if (diffMinutes === 0) return "Vừa đăng";
  if (diffMinutes < 60 && diffMinutes > 0)
    return `Đăng ${diffMinutes} phút trước`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24 && diffHours > 0) return `Đăng ${diffHours} giờ trước`;
  const days = Math.floor(diffHours / 24);
  if (days > 0 && days < 30) return `Đăng ${days} ngày trước`;
  return `Đăng ngày ${date.toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}`;
}

export function JobCard({ job, onSave, saved = false, busy = false }) {
  const openPreview = useContext(JobPreviewContext);
  if (!job) return null;

  function showDetails(event) {
    if (
      !openPreview ||
      event.button !== 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    openPreview(job.id);
  }
  const detailLink = {
    to: `/jobs/${job.id}`,
    onClick: showDetails,
    "aria-haspopup": openPreview ? "dialog" : undefined,
  };

  const rawSkills = Array.isArray(job.skills)
    ? job.skills
    : typeof job.skills === "string"
      ? job.skills.split(",")
      : [];
  const tagList = [
    ...new Set(
      [job.category, job.level, ...rawSkills]
        .filter((tag) => typeof tag === "string" && tag.trim())
        .map((tag) => tag.trim()),
    ),
  ].slice(0, 5);
  const timeText = formatPostedTime(job.created_at);
  const locationText =
    job.address ||
    [job.district, job.location].filter(Boolean).join(", ") ||
    "Chưa cập nhật địa điểm";
  const companyName = job.company_name || "Chưa cập nhật doanh nghiệp";
  const workTypeText =
    workTypes[job.work_type] || job.work_type || "Chưa cập nhật hình thức";
  const salaryText = money(job.salary_min, job.salary_max);

  return (
    <article className="jobs-card-v2">
      <div className="jobs-card-left">
        <Link {...detailLink} className="jobs-card-logo-wrap">
          <CompanyLogo
            companyName={companyName}
            logo={job.company_logo}
            className="company-logo"
            showSubText={false}
          />
        </Link>

        <div className="jobs-card-details">
          <h3 className="jobs-card-title">
            <Link {...detailLink}>{job.title}</Link>
            {!!job.is_vip && (
              <span className="priority-label" style={{ marginLeft: 8 }}>
                <Sparkles size={11} />
                {Number(job.is_vip) >= 2 ? "VIP" : "Ưu tiên"}
              </span>
            )}
          </h3>

          <div className="jobs-card-company">
            <span>{companyName}</span>
            <span
              className="job-verified-badge"
              title="Doanh nghiệp đã xác thực"
            >
              <Check size={9} strokeWidth={3.5} />
            </span>
          </div>

          <div className="jobs-card-meta">
            <span className="jobs-card-meta-item">
              <MapPin size={14} />
              <span>{locationText}</span>
            </span>
            <span className="jobs-card-meta-item">
              <BriefcaseBusiness size={14} />
              <span>{workTypeText}</span>
            </span>
            <span className="jobs-card-meta-item">
              <CircleDollarSign size={14} />
              <span>{salaryText}</span>
            </span>
          </div>

          <div className="jobs-card-tags">
            {tagList.map((tag) => (
              <span key={tag} className="jobs-card-tag-pill">
                {tag}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="jobs-card-right">
        <div className="jobs-card-top-action">
          <span className="jobs-card-updated">
            <Clock size={12} />
            <span>{timeText}</span>
          </span>
          <button
            type="button"
            className={`jobs-card-save-btn ${saved ? "saved" : ""}`}
            aria-label={`${saved ? "Bỏ lưu" : "Lưu"} việc làm ${job.title}`}
            aria-pressed={saved}
            disabled={busy}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onSave && onSave(job.id);
            }}
          >
            <Bookmark size={16} fill={saved ? "currentColor" : "none"} />
          </button>
        </div>

        <Link {...detailLink} className="jobs-card-detail-btn">
          <span>Xem chi tiết</span>
          <ArrowRight size={14} />
        </Link>
      </div>
    </article>
  );
}
