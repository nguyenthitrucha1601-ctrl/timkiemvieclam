import { Link } from "react-router-dom";
import {
  Bookmark,
  BriefcaseBusiness,
  MapPin,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { money, workTypes } from "./api";
import { CompanyLogo } from "./CompanyLogo";

function updated(value) {
  if (!value) return "Thông tin việc làm";
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return "Thông tin việc làm";
  const days = Math.max(0, Math.floor((Date.now() - timestamp) / 86400000));
  return days === 0 ? "Mới đăng" : `Cập nhật ${days} ngày trước`;
}

export function JobCard({ job, onSave, saved = false, busy = false }) {
  return (
    <article
      className={`job-card job-row${job.is_vip ? " job-row-featured" : ""}`}
    >
      <Link to={`/jobs/${job.id}`} className="job-main-link">
        <CompanyLogo
          companyName={job.company_name}
          logo={job.company_logo}
          className="company-logo"
          showSubText={true}
        />
        <div className="job-row-body">
          <h3>
            {job.title}
            {!!job.is_vip && (
              <span className="priority-label">
                <Sparkles size={11} />
                {Number(job.is_vip) >= 2 ? "VIP" : "Ưu tiên"}
              </span>
            )}
          </h3>
          <div className="job-company-name">
            {job.company_name}
            {job.company_verification === "APPROVED" && (
              <ShieldCheck size={14} className="verified" />
            )}
          </div>
          <div className="job-location">
            <MapPin size={13} />
            {job.address || [job.district, job.location].filter(Boolean).join(", ")}
            <span>·</span>
            <BriefcaseBusiness size={13} />
            {workTypes[job.work_type] || job.work_type}
          </div>
          <div className="job-tags">
            {job.category && <span>{job.category}</span>}
            {(job.level || job.experience) && (
              <span>{job.level || job.experience}</span>
            )}
            {(job.skills || []).slice(0, 3).map((skill) => (
              <span key={skill}>{skill}</span>
            ))}
            {onSave && <span>Đang tuyển</span>}
          </div>
        </div>
      </Link>
      <div className="job-row-side">
        <strong className="job-row-salary">
          {money(job.salary_min, job.salary_max)}
        </strong>
        <div className="job-row-actions">
          <span className="job-updated">{updated(job.created_at)}</span>
          {onSave && (
            <button
              className={saved ? "job-save saved" : "job-save"}
              aria-label={`${saved ? "Bỏ lưu" : "Lưu"} việc làm ${job.title}`}
              aria-pressed={saved}
              disabled={busy}
              onClick={() => onSave(job.id)}
            >
              <Bookmark size={17} fill={saved ? "currentColor" : "none"} />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
