import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  BriefcaseBusiness,
  Building2,
  CheckCircle2,
  Globe,
  ImagePlus,
  MapPin,
  RotateCcw,
  Save,
  Trash2,
  UploadCloud,
  Users,
} from "lucide-react";
import { api } from "./api";
import { CompanyLogo } from "./CompanyLogo";

const emptyForm = {
  name: "",
  size: "",
  location: "",
  industry: "",
  website: "",
  description: "",
  logo: "",
};

function toForm(comp) {
  if (!comp) return emptyForm;
  return {
    name: comp.name || "",
    size: comp.size || comp.scale || "",
    location: comp.location || "",
    industry: comp.industry || "",
    website: comp.website || "",
    description: comp.description || "",
    logo: comp.logo || "",
  };
}

export function EmployerCompanyWorkspace({ notify, setParams }) {
  const [company, setCompany] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [localPreview, setLocalPreview] = useState("");
  const [error, setError] = useState("");
  const fileInputRef = useRef(null);
  const formId = useId();

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        setLoading(true);
        const res = await api("/employer/companies");
        const list = Array.isArray(res) ? res : res?.data || [];
        const first = list[0] || null;
        if (active) {
          setCompany(first);
          setForm(toForm(first));
        }
      } catch (e) {
        if (active) {
          setError(e.message || "Không tải được thông tin doanh nghiệp.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (localPreview) URL.revokeObjectURL(localPreview);
    };
  }, [localPreview]);

  const savedForm = toForm(company);
  const dirty =
    company &&
    Object.keys(emptyForm).some((key) => form[key] !== savedForm[key]);

  const openFilePicker = () => {
    if (!uploading) fileInputRef.current?.click();
  };

  async function handleLogoFiles(files) {
    if (uploading || !files?.length) return;
    setDragging(false);
    setError("");
    const file = files[0];
    if (!/\.(png|jpe?g|webp)$/i.test(file.name)) {
      setError("Chỉ hỗ trợ ảnh PNG, JPG, JPEG hoặc WEBP.");
      return;
    }
    if (!file.size || file.size > 5 * 1024 * 1024) {
      setError("Ảnh logo phải có dung lượng tối đa 5 MB.");
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    setLocalPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return previewUrl;
    });
    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await api("/files/company/logo", { method: "POST", body });
      const uploadedLogo = res?.logo || "";
      setForm((curr) => ({ ...curr, logo: uploadedLogo }));
      setCompany((curr) => (curr ? { ...curr, logo: uploadedLogo } : curr));
      setLocalPreview((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return "";
      });
      notify?.(res?.message || "Đã tải ảnh logo lên.");
    } catch (err) {
      setError(err.message || "Không thể tải ảnh logo lên.");
      setLocalPreview((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return "";
      });
    } finally {
      setUploading(false);
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!company || saving) return;
    if (!form.name.trim()) {
      setError("Vui lòng nhập tên doanh nghiệp.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      await api(`/employer/companies/${company.id}`, {
        method: "PUT",
        body: {
          name: form.name.trim(),
          size: form.size.trim(),
          location: form.location.trim(),
          industry: form.industry.trim(),
          website: form.website.trim(),
          description: form.description.trim(),
          logo: form.logo || "",
        },
      });
      const updated = {
        ...company,
        name: form.name.trim(),
        size: form.size.trim(),
        location: form.location.trim(),
        industry: form.industry.trim(),
        website: form.website.trim(),
        description: form.description.trim(),
        logo: form.logo || "",
      };
      setCompany(updated);
      setForm(toForm(updated));
      notify?.("Đã lưu thông tin doanh nghiệp.");
    } catch (err) {
      setError(err.message || "Không thể lưu thông tin doanh nghiệp.");
    } finally {
      setSaving(false);
    }
  }

  const resetForm = () => {
    setForm(toForm(company));
    setError("");
  };

  if (loading && !company) {
    return (
      <section className="emp-co-onescreen emp-co-loading">
        <Building2 size={36} strokeWidth={1.4} />
        <p>Đang tải hồ sơ doanh nghiệp…</p>
      </section>
    );
  }

  if (!company) {
    return (
      <section className="emp-co-onescreen emp-co-loading">
        <Building2 size={36} strokeWidth={1.4} />
        <p>{error || "Chưa có thông tin doanh nghiệp."}</p>
      </section>
    );
  }

  const jobsCount = company.jobs_count ?? 0;
  const appsCount = company.applicants_count ?? 0;
  const displayedLogo = localPreview || form.logo;

  return (
    <section className="emp-co-onescreen">
      {/* Compact Header Strip */}
      <header className="emp-co-topbar">
        <div className="emp-co-heading">
          <h1>Hồ sơ doanh nghiệp</h1>
          <p>Quản lý thương hiệu, logo và thông tin hiển thị với ứng viên.</p>
        </div>
        <div className="emp-co-top-actions">
          <Link
            className="emp-co-btn-ghost"
            to={`/companies/${company.id}`}
            target="_blank"
            rel="noreferrer"
          >
            <span>Trang công khai</span>
            <ArrowUpRight size={15} />
          </Link>
          <button
            type="button"
            className="emp-co-btn-soft"
            onClick={() => setParams?.({ tab: "jobs" })}
          >
            <BriefcaseBusiness size={15} />
            <span>Quản lý tin ({jobsCount})</span>
          </button>
        </div>
      </header>

      {/* Main 2-Column One-Screen Workspace */}
      <div className="emp-co-grid">
        {/* Left Column: Brand Preview & Direct Image Upload */}
        <aside className="emp-co-brand-card">
          <div className="emp-co-preview-head">
            <div className="emp-co-logo-frame">
              <CompanyLogo
                companyName={form.name || company.name}
                logo={displayedLogo}
                size={76}
              />
            </div>
            <div className="emp-co-preview-id">
              <span className="emp-co-status-pill">
                <CheckCircle2 size={12} />
                {company.status === "INACTIVE" ? "Tạm dừng" : "Đang hoạt động"}
              </span>
              <h2>{form.name || "Tên doanh nghiệp"}</h2>
              <p>{form.industry || "Chưa cập nhật ngành nghề"}</p>
            </div>
          </div>

          {/* Direct Image Dropzone (No URL input) */}
          <div className="emp-co-upload-block">
            <div className="emp-co-upload-label-row">
              <span>Logo doanh nghiệp</span>
              {form.logo && (
                <button
                  type="button"
                  className="emp-co-remove-logo"
                  disabled={uploading || saving}
                  onClick={() => setForm((curr) => ({ ...curr, logo: "" }))}
                >
                  <Trash2 size={12} />
                  <span>Gỡ ảnh</span>
                </button>
              )}
            </div>

            <div
              role="button"
              tabIndex={0}
              className={`emp-co-dropzone ${dragging ? "is-dragging" : ""} ${
                uploading ? "is-uploading" : ""
              }`}
              onClick={openFilePicker}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  openFilePicker();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) {
                  setDragging(false);
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                if (e.dataTransfer.files?.length) {
                  handleLogoFiles(e.dataTransfer.files);
                }
              }}
            >
              <div className="emp-co-drop-icon">
                {uploading ? <UploadCloud size={22} /> : <ImagePlus size={22} />}
              </div>
              <div className="emp-co-drop-text">
                <strong>
                  {uploading
                    ? "Đang tải ảnh lên…"
                    : form.logo
                      ? "Đổi ảnh logo từ máy"
                      : "Tải ảnh logo từ máy"}
                </strong>
                <span>Kéo thả hoặc nhấn chọn · PNG, JPG, WEBP (≤ 5 MB)</span>
              </div>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              aria-label="Tải ảnh logo doanh nghiệp"
              style={{ display: "none" }}
              onChange={(e) => {
                if (e.target.files?.length) handleLogoFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </div>

          {/* Live Meta Summary */}
          <ul className="emp-co-meta-list">
            <li>
              <Users size={15} />
              <span>{form.size || "Chưa cập nhật quy mô"}</span>
            </li>
            <li>
              <MapPin size={15} />
              <span>{form.location || "Chưa cập nhật địa chỉ"}</span>
            </li>
            <li>
              <Globe size={15} />
              {form.website ? (
                <a href={form.website} target="_blank" rel="noreferrer">
                  {form.website.replace(/^https?:\/\//i, "")}
                </a>
              ) : (
                <span>Chưa cập nhật website</span>
              )}
            </li>
          </ul>

          {/* Bottom KPI Strip */}
          <div className="emp-co-kpis">
            <div className="emp-co-kpi">
              <strong>{jobsCount}</strong>
              <span>Tin tuyển dụng</span>
            </div>
            <div className="emp-co-kpi">
              <strong>{appsCount}</strong>
              <span>Hồ sơ ứng tuyển</span>
            </div>
          </div>
        </aside>

        {/* Right Column: Editable Company Form */}
        <form
          id={formId}
          className="emp-co-form-card"
          onSubmit={handleSave}
          noValidate
        >
          <div className="emp-co-form-head">
            <h3>Thông tin chi tiết</h3>
            <span>Hiển thị trực tiếp trên trang doanh nghiệp và tin tuyển dụng</span>
          </div>

          <div className="emp-co-fields">
            <div className="emp-co-field-row">
              <div className="emp-co-field">
                <label htmlFor={`${formId}-name`}>Tên doanh nghiệp *</label>
                <input
                  id={`${formId}-name`}
                  type="text"
                  required
                  maxLength={140}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Ví dụ: Công ty TNHH Giải pháp Phần mềm..."
                  disabled={saving}
                />
              </div>
              <div className="emp-co-field">
                <label htmlFor={`${formId}-industry`}>Ngành nghề</label>
                <input
                  id={`${formId}-industry`}
                  type="text"
                  maxLength={90}
                  value={form.industry}
                  onChange={(e) =>
                    setForm({ ...form, industry: e.target.value })
                  }
                  placeholder="Ví dụ: Công nghệ thông tin"
                  disabled={saving}
                />
              </div>
            </div>

            <div className="emp-co-field-row">
              <div className="emp-co-field">
                <label htmlFor={`${formId}-size`}>Quy mô nhân sự</label>
                <input
                  id={`${formId}-size`}
                  type="text"
                  maxLength={45}
                  value={form.size}
                  onChange={(e) => setForm({ ...form, size: e.target.value })}
                  placeholder="Ví dụ: 100 – 500 nhân viên"
                  disabled={saving}
                />
              </div>
              <div className="emp-co-field">
                <label htmlFor={`${formId}-website`}>Website</label>
                <input
                  id={`${formId}-website`}
                  type="url"
                  maxLength={190}
                  value={form.website}
                  onChange={(e) =>
                    setForm({ ...form, website: e.target.value })
                  }
                  placeholder="https://example.com"
                  disabled={saving}
                />
              </div>
            </div>

            <div className="emp-co-field">
              <label htmlFor={`${formId}-location`}>Địa chỉ trụ sở</label>
              <input
                id={`${formId}-location`}
                type="text"
                maxLength={190}
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="Số nhà, đường, quận/huyện, tỉnh/thành phố..."
                disabled={saving}
              />
            </div>

            <div className="emp-co-field emp-co-field-grow">
              <label htmlFor={`${formId}-desc`}>Giới thiệu doanh nghiệp</label>
              <textarea
                id={`${formId}-desc`}
                maxLength={3000}
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                placeholder="Mô tả ngắn gọn về lĩnh vực hoạt động, văn hóa làm việc và sứ mệnh của doanh nghiệp..."
                disabled={saving}
              />
            </div>
          </div>

          {error && (
            <p className="emp-co-error" role="alert">
              {error}
            </p>
          )}

          <div className="emp-co-form-footer">
            <span className={`emp-co-sync ${dirty ? "is-dirty" : ""}`}>
              {dirty ? "Có thay đổi chưa lưu" : "Thông tin đã đồng bộ"}
            </span>
            <div className="emp-co-footer-btns">
              {dirty && (
                <button
                  type="button"
                  className="emp-co-btn-ghost"
                  onClick={resetForm}
                  disabled={saving}
                >
                  <RotateCcw size={14} />
                  <span>Khôi phục</span>
                </button>
              )}
              <button
                type="submit"
                className="emp-co-btn-primary"
                disabled={saving || uploading}
              >
                <Save size={15} />
                <span>{saving ? "Đang lưu…" : "Lưu thay đổi"}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </section>
  );
}
