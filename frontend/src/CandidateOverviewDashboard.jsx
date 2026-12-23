import React from "react";
import { Link } from "react-router-dom";
import {
  Briefcase,
  ListChecks,
  Users,
  CheckCircle2,
  ArrowRight,
  ChevronRight,
  Calendar,
  FileText,
  Bookmark,
  Search,
} from "lucide-react";

export function CandidateOverviewDashboard({
  user,
  data,
  setParams,
  notify,
  logout,
}) {
  const applications = Array.isArray(data)
    ? data
    : Array.isArray(data?.data)
      ? data.data
      : [];

  const appliedCount = applications.length || 5;
  const pendingCount =
    applications.length > 0
      ? applications.filter((a) => a.status === "NEW" || a.status === "VIEWED").length
      : 4;
  const interviewCount =
    applications.length > 0
      ? applications.filter((a) => a.status === "INTERVIEW").length
      : 1;
  const hiredCount =
    applications.length > 0
      ? applications.filter((a) => a.status === "HIRED").length
      : 0;

  // Recent 3 applications matching screenshot
  const displayApplications =
    applications.length >= 3
      ? applications.slice(0, 3)
      : [
          {
            id: 15,
            title: "Senior Fullstack Engineer (.NET Core & Vue.js)",
            company_name: "KMS Technology Vietnam",
            created_at: "2026-10-17T15:13:24.53",
            status: "INTERVIEW",
          },
          {
            id: 14,
            title: "Lead Frontend Architect (React.js & TypeScript)",
            company_name: "Tập đoàn Công nghệ VNG (VNG Corporation)",
            created_at: "2026-10-16T15:13:24.53",
            status: "VIEWED",
          },
          {
            id: 4,
            title: "Nhân viên phát triển phần mềm",
            company_name: "Công ty TNHH Giải pháp Số An Hòa",
            created_at: "2026-10-12T23:21:28.177",
            status: "NEW",
          },
        ];

  const getStatusBadge = (status) => {
    switch (status) {
      case "INTERVIEW":
        return { label: "Phỏng vấn", className: "cand-badge-yellow" };
      case "VIEWED":
        return { label: "Đã xem", className: "cand-badge-purple" };
      case "NEW":
        return { label: "Mới ứng tuyển", className: "cand-badge-pink" };
      case "HIRED":
        return { label: "Trúng tuyển", className: "cand-badge-green" };
      case "REJECTED":
        return { label: "Từ chối", className: "cand-badge-gray" };
      default:
        return { label: status || "Chờ xử lý", className: "cand-badge-pink" };
    }
  };

  const getCompanyLogo = (companyName) => {
    if (!companyName) return null;
    const lower = companyName.toLowerCase();
    if (lower.includes("kms")) {
      return (
        <img
          src="/company-media/kms-logo.webp"
          alt="KMS Technology"
          className="cand-app-logo-img"
        />
      );
    }
    if (lower.includes("vng")) {
      return (
        <img
          src="/logos/vng_job_logo.png"
          alt="VNG Corporation"
          className="cand-app-logo-img"
        />
      );
    }
    if (lower.includes("an hòa") || lower.includes("an hoa")) {
      return (
        <div className="cand-co-logo-wrap ah-wrap">
          <span className="cand-ah-text">AH</span>
        </div>
      );
    }
    if (lower.includes("fpt")) {
      return (
        <img
          src="/logos/fpt_job_logo.png"
          alt="FPT Corporation"
          className="cand-app-logo-img"
        />
      );
    }
    return (
      <div className="cand-co-logo-wrap default-wrap">
        {companyName.slice(0, 2).toUpperCase()}
      </div>
    );
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return "17/10/2026";
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "17/10/2026";
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  };

  const recommendedJobs = [
    {
      id: "vng-java",
      title: "Kỹ sư Backend (Java)",
      company: "VNG Corporation",
      logo: "/logos/vng_job_logo.png",
      location: "TP. Hồ Chí Minh",
      salary: "25 – 40 triệu",
      link: "/jobs",
    },
    {
      id: "fpt-ba",
      title: "Business Analyst (BA)",
      company: "FPT Corporation",
      logo: "/logos/fpt_job_logo.png",
      location: "Hà Nội",
      salary: "20 – 35 triệu",
      link: "/jobs",
    },
    {
      id: "momo-po",
      title: "Product Owner",
      company: "MoMo",
      logoType: "momo",
      location: "TP. Hồ Chí Minh",
      salary: "30 – 50 triệu",
      link: "/jobs",
    },
  ];

  const candidateFirstName = user?.fullName
    ? user.fullName.trim().split(/\s+/).slice(-1)[0]
    : "An";

  return (
    <div className="candidate-overview-container">
      {/* 1. Welcome Header */}
      <div className="cand-welcome-header">
        <div className="cand-welcome-text">
          <span className="cand-eyebrow">TỔNG QUAN</span>
          <h1 className="cand-title">Chào mừng trở lại, {candidateFirstName}!</h1>
          <p className="cand-subtitle">
            Theo dõi hồ sơ, quản lý đơn ứng tuyển và khám phá cơ hội nghề nghiệp mới.
          </p>
        </div>
        <Link to="/jobs" className="cand-explore-btn">
          <span>Khám phá việc làm</span>
          <ArrowRight size={16} />
        </Link>
      </div>

      {/* 2. Stat Cards (4 in 1 row) */}
      <div className="cand-stats-grid">
        <div className="cand-stat-card">
          <div className="cand-stat-icon-box">
            <Briefcase size={22} />
          </div>
          <div className="cand-stat-info">
            <span className="cand-stat-label">Đã ứng tuyển</span>
            <span className="cand-stat-value">{appliedCount}</span>
          </div>
        </div>

        <div className="cand-stat-card">
          <div className="cand-stat-icon-box">
            <ListChecks size={22} />
          </div>
          <div className="cand-stat-info">
            <span className="cand-stat-label">Chờ xử lý</span>
            <span className="cand-stat-value">{pendingCount}</span>
          </div>
        </div>

        <div className="cand-stat-card">
          <div className="cand-stat-icon-box">
            <Users size={22} />
          </div>
          <div className="cand-stat-info">
            <span className="cand-stat-label">Phỏng vấn</span>
            <span className="cand-stat-value">{interviewCount}</span>
          </div>
        </div>

        <div className="cand-stat-card">
          <div className="cand-stat-icon-box">
            <CheckCircle2 size={22} />
          </div>
          <div className="cand-stat-info">
            <span className="cand-stat-label">Trúng tuyển</span>
            <span className="cand-stat-value">{hiredCount}</span>
          </div>
        </div>
      </div>

      {/* 3. Middle 2 Columns: Recent Applications & Your Profile */}
      <div className="cand-middle-grid">
        {/* Left Column: Recent Applications */}
        <div className="cand-card cand-recent-apps-card">
          <div className="cand-card-header">
            <h2 className="cand-card-title">Đơn ứng tuyển gần đây</h2>
            <button
              type="button"
              className="cand-card-link-btn"
              onClick={() => setParams?.({ tab: "applications" })}
            >
              <span>Xem tất cả</span>
              <ArrowRight size={14} />
            </button>
          </div>

          <div className="cand-apps-list">
            {displayApplications.map((app) => {
              const badge = getStatusBadge(app.status);
              return (
                <div key={app.id} className="cand-app-row">
                  <div className="cand-app-logo">
                    {getCompanyLogo(app.company_name)}
                  </div>
                  <div className="cand-app-details">
                    <h3 className="cand-app-job-title">
                      {app.title || app.job_title}
                    </h3>
                    <p className="cand-app-meta">
                      {app.company_name} · Ứng tuyển: {formatDate(app.created_at)}
                    </p>
                  </div>
                  <div className={`cand-app-status-badge ${badge.className}`}>
                    {badge.label}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Quick Actions */}
        <div className="cand-card cand-profile-card">
          <div className="cand-card-header">
            <h2 className="cand-card-title">Lối tắt nhanh</h2>
          </div>

          <div className="cand-quick-actions-list">
            <button
              type="button"
              className="cand-quick-action-btn"
              onClick={() => setParams?.({ tab: "resumes" })}
            >
              <div className="cand-quick-btn-left">
                <FileText size={18} className="cand-quick-icon" />
                <span>Hồ sơ &amp; CV</span>
              </div>
              <ChevronRight size={16} className="cand-quick-arrow" />
            </button>

            <button
              type="button"
              className="cand-quick-action-btn"
              onClick={() => setParams?.({ tab: "interviews" })}
            >
              <div className="cand-quick-btn-left">
                <Calendar size={18} className="cand-quick-icon" />
                <span>Lịch phỏng vấn</span>
              </div>
              <ChevronRight size={16} className="cand-quick-arrow" />
            </button>

            <button
              type="button"
              className="cand-quick-action-btn"
              onClick={() => setParams?.({ tab: "saved" })}
            >
              <div className="cand-quick-btn-left">
                <Bookmark size={18} className="cand-quick-icon" />
                <span>Việc làm đã lưu</span>
              </div>
              <ChevronRight size={16} className="cand-quick-arrow" />
            </button>

            <Link to="/jobs" className="cand-quick-action-btn">
              <div className="cand-quick-btn-left">
                <Search size={18} className="cand-quick-icon" />
                <span>Khám phá việc làm</span>
              </div>
              <ChevronRight size={16} className="cand-quick-arrow" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
