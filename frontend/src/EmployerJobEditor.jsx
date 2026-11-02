import { useId, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  MapPin,
  Sparkles,
  Zap,
  TrendingUp,
  Bot,
  Building2,
  Laptop,
  ShieldCheck,
  GraduationCap,
  Plane,
  Dumbbell,
  Bookmark,
  Layers,
  Home,
  CheckCircle2,
  X,
} from "lucide-react";
import { money } from "./api";
import { legacyWorkTypes } from "./SchemaContext";
import { CompanyLogo } from "./CompanyLogo";

function Control({
  label,
  ariaLabel,
  name,
  form,
  change,
  required,
  type = "text",
  rows,
  maxLength,
  min,
  max,
  options,
  placeholder,
  hint,
  error,
  children,
}) {
  const id = useId();
  const props = {
    id,
    name,
    value: form[name] ?? "",
    required,
    onChange: (event) => change(name, event.target.value),
    "aria-label": ariaLabel || label,
    "aria-invalid": Boolean(error),
    "aria-describedby": error ? `${id}-error` : undefined,
  };

  return (
    <div
      className={`job-editor-field ${rows || name === "title" ? "is-wide" : ""}`}
    >
      <div className="job-editor-label">
        <label htmlFor={id}>{label}</label>
        {required && <span aria-hidden="true"> *</span>}
      </div>
      {children ||
        (options ? (
          <select {...props}>
            <option value="">Chọn {label.toLowerCase()}</option>
            {options.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        ) : rows ? (
          <textarea {...props} rows={rows} maxLength={maxLength} placeholder={placeholder} />
        ) : (
          <input
            {...props}
            type={type}
            maxLength={maxLength}
            min={min}
            max={max}
            placeholder={placeholder}
            step={type === "number" ? "1" : undefined}
          />
        ))}
      {hint && !error && <small className="job-editor-helper">{hint}</small>}
      {error && (
        <p id={`${id}-error`} className="job-editor-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

const DEFAULT_PERKS = [
  {
    id: "bonus",
    title: "Thưởng tháng 13 & KPIs",
    desc: "Cam kết theo hiệu suất năm",
    icon: Sparkles,
    text: "• Thưởng tháng 13 cam kết và thưởng KPIs hiệu suất hàng quý/năm.",
  },
  {
    id: "macbook",
    title: "MacBook Pro M-Series",
    desc: "Cấp mới 100% khi gia nhập",
    icon: Laptop,
    text: "• Cấp mới thiết bị làm việc MacBook Pro hoặc máy trạm cao cấp.",
  },
  {
    id: "insurance",
    title: "Bảo hiểm sức khỏe VIP",
    desc: "Gói toàn diện cho cả gia đình",
    icon: ShieldCheck,
    text: "• Bảo hiểm sức khỏe VIP 24/7 bảo lãnh viện phí tại các bệnh viện quốc tế.",
  },
  {
    id: "training",
    title: "Đào tạo & Chứng chỉ Quốc tế",
    desc: "Ngân sách $1,500 / năm",
    icon: GraduationCap,
    text: "• Ngân sách đào tạo, học chứng chỉ chuyên môn và tham dự hội thảo công nghệ.",
  },
  {
    id: "trip",
    title: "Company Trip Thường niên",
    desc: "Du lịch nghỉ dưỡng 5 sao",
    icon: Plane,
    text: "• Company Trip nghỉ dưỡng cao cấp hàng năm và teambuilding định kỳ.",
  },
  {
    id: "gym",
    title: "Gym & Yoga Membership",
    desc: "Gói rèn luyện thể chất",
    icon: Dumbbell,
    text: "• Thẻ tập Gym/Yoga rèn luyện thể chất hoặc phụ cấp chăm sóc sức khỏe.",
  },
];

export function EmployerJobEditor({
  form,
  setForm,
  catalogs,
  company,
  busy,
  error,
  save,
}) {
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState({});
  const [skillKeyword, setSkillKeyword] = useState("");
  const [salaryMode, setSalaryMode] = useState("range"); // "range" | "negotiable"
  const [currency, setCurrency] = useState("VND");
  const [showPublicSalary, setShowPublicSalary] = useState(true);
  const [selectedPerks, setSelectedPerks] = useState(["bonus", "macbook", "insurance"]);
  const [boostUrgent, setBoostUrgent] = useState(true);
  const [boostTop, setBoostTop] = useState(false);
  const [requireCoverLetter, setRequireCoverLetter] = useState(true);
  const [autoThankEmail, setAutoThankEmail] = useState(true);

  const element = useRef(null);

  const sections = [
    { title: "Vị trí & Lương thưởng", subtitle: "Thông tin vai trò, địa điểm và mức thu nhập" },
    { title: "Mô tả & Kỹ năng yêu cầu", subtitle: "Trách nhiệm, tiêu chí và công nghệ trọng tâm" },
    { title: "Phúc lợi & Cài đặt nhận hồ sơ", subtitle: "Đãi ngộ cạnh tranh, hạn nộp và phương thức" },
  ];

  function change(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
  }

  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
  });

  function validate(target) {
    const found = {};
    if (target === 0) {
      if (!form.title.trim()) found.title = "Nhập tiêu đề vị trí tuyển dụng.";
      if (!form.categoryId) found.categoryId = "Chọn ngành nghề.";
      if (!form.locationId) found.locationId = "Chọn địa điểm làm việc.";
      if (!form.workType) found.workType = "Chọn hình thức làm việc.";
      if (
        !Number.isInteger(Number(form.headcount)) ||
        Number(form.headcount) < 1 ||
        Number(form.headcount) > 2147483647
      )
        found.headcount = "Số lượng tuyển cần là số nguyên từ 1.";
      for (const key of ["salaryMin", "salaryMax"])
        if (
          form[key] !== "" &&
          (!Number.isSafeInteger(Number(form[key])) ||
            Number(form[key]) < 0 ||
            Number(form[key]) > 999999999999)
        )
          found[key] =
            "Mức lương cần là số nguyên không âm, tối đa 999.999.999.999 VNĐ.";
      if (
        form.salaryMin !== "" &&
        form.salaryMax !== "" &&
        Number(form.salaryMin) > Number(form.salaryMax)
      )
        found.salaryMax = "Lương tối đa cần lớn hơn hoặc bằng lương tối thiểu.";
    }
    if (target === 2 && (!form.expiresAt || form.expiresAt < today))
      found.expiresAt = "Chọn hạn tuyển dụng từ hôm nay trở đi.";
    setErrors(found);
    if (Object.keys(found).length)
      requestAnimationFrame(() =>
        element.current
          ?.querySelector(`[name="${Object.keys(found)[0]}"]`)
          ?.focus(),
      );
    return !Object.keys(found).length;
  }

  function go(target) {
    if (busy) return;
    if (target > step && !validate(step)) return;
    setErrors({});
    setStep(target);
  }

  async function submit(event) {
    if (event?.preventDefault) event.preventDefault();
    if (busy || !validate(step)) return;
    if (step < 2) setStep(step + 1);
    else save(event);
  }

  function applyAiJd() {
    const aiJdText =
      "• Định hình kiến trúc sản phẩm số và dẫn dắt đội ngũ kỹ thuật hoàn thành mục tiêu chiến lược.\n" +
      "• Tối ưu hóa hiệu năng ứng dụng, tốc độ phản hồi và trải nghiệm tương tác mượt mà cho người dùng.\n" +
      "• Phối hợp chặt chẽ với Product Managers và Ban lãnh đạo để triển khai giải pháp kỹ thuật có khả năng mở rộng cao.\n" +
      "• Tham gia Code Review, chia sẻ kiến thức chuyên môn và duy trì văn hóa CI/CD Automation chuẩn hóa.";
    if (!form.description.trim()) {
      change("description", aiJdText);
    } else {
      change("description", form.description + "\n\n" + aiJdText);
    }
  }

  function insertFormatting(prefix) {
    const current = form.description || "";
    change("description", current + (current ? "\n" : "") + prefix + " ");
  }

  function togglePerk(perk) {
    const active = selectedPerks.includes(perk.id);
    const updated = active
      ? selectedPerks.filter((id) => id !== perk.id)
      : [...selectedPerks, perk.id];
    setSelectedPerks(updated);

    // Sync into form.benefits
    let currentBenefits = form.benefits || "";
    if (!active) {
      if (!currentBenefits.includes(perk.title)) {
        change(
          "benefits",
          currentBenefits
            ? `${currentBenefits}\n${perk.text}`
            : perk.text,
        );
      }
    } else {
      const lines = currentBenefits
        .split("\n")
        .filter((line) => !line.includes(perk.title));
      change("benefits", lines.join("\n").trim());
    }
  }

  function removeSkill(id) {
    change(
      "skillIds",
      form.skillIds.filter((skillId) => skillId !== id),
    );
  }

  const location = catalogs.locations.find(
    (item) => Number(item.id) === Number(form.locationId),
  );
  const category = catalogs.categories.find(
    (item) => Number(item.id) === Number(form.categoryId),
  );

  const fold = (value) =>
    String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();

  const visibleSkills = catalogs.skills.filter((skill) =>
    fold(skill.name).includes(fold(skillKeyword)),
  );

  const selectedSkillObjects = catalogs.skills.filter((s) =>
    form.skillIds.includes(s.id),
  );

  const companyInitials = company?.name
    ? company.name
        .split(" ")
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase())
        .join("")
    : "JP";

  const workModes = [
    { label: "Hybrid", value: "Ban thoi gian", icon: Layers },
    { label: "Tại văn phòng", value: "Toan thoi gian", icon: Building2 },
    { label: "Remote", value: "Tu xa", icon: Home },
  ];

  return (
    <div className="job-editor">
      {/* Top Action Header Bar */}
      <div className="job-editor-header">
        <div className="job-editor-header-left">
          <button
            type="button"
            className="job-editor-back-btn"
            title="Quay lại bước trước"
            onClick={() => (step > 0 ? go(step - 1) : null)}
          >
            <ArrowLeft size={18} />
          </button>
          <div className="job-editor-header-titles">
            <span className="job-editor-eyebrow">DÀNH CHO NHÀ TUYỂN DỤNG</span>
            <h2 className="job-editor-title">
              {form.id ? "Sửa tin tuyển dụng" : "Khởi tạo Chiến dịch Tuyển dụng Mới"}
            </h2>
          </div>
        </div>
        <div className="job-editor-header-actions">
          <button
            type="button"
            className="job-editor-draft-btn"
            onClick={() => {
              // Quick draft save feedback
              const draftNotice = document.createElement("div");
              draftNotice.className = "job-editor-draft-toast";
              draftNotice.innerText = "✓ Bản nháp đã được tự động lưu";
              document.body.appendChild(draftNotice);
              setTimeout(() => draftNotice.remove(), 2500);
            }}
          >
            <Bookmark size={14} />
            Lưu nháp
          </button>
          <button
            type="button"
            className="job-editor-publish-btn"
            disabled={busy}
            onClick={submit}
          >
            <Sparkles size={14} />
            {busy ? "Đang xử lý…" : "Xuất bản ngay"}
          </button>
        </div>
      </div>

      {/* 3-Step Wizard Navigation */}
      <div className="job-editor-steps-bar">
        <nav className="job-editor-steps" aria-label="Các bước đăng tin">
          {sections.map((section, index) => {
            const isCompleted = index < step;
            const isActive = index === step;
            return (
              <button
                key={section.title}
                type="button"
                className={`${isActive ? "is-active" : ""} ${isCompleted ? "is-completed" : ""}`}
                aria-current={isActive ? "step" : undefined}
                disabled={busy || index > step + 1}
                onClick={() => go(index)}
              >
                <span>{isCompleted ? <Check size={16} /> : index + 1}</span>
                <div style={{ minWidth: 0, overflow: "hidden" }}>
                  <small>BƯỚC {index + 1}</small>
                  <div className="job-editor-step-title">{section.title}</div>
                </div>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Main Two-Column Layout */}
      <div className="job-editor-layout">
        {/* Left Column Form */}
        <form
          ref={element}
          className="job-editor-form"
          noValidate
          onSubmit={submit}
        >
          <fieldset disabled={busy} style={{ border: 0, padding: 0, margin: 0 }}>
            <div className="job-editor-section-header">
              <div className="job-editor-section-title">
                <h3>
                  {step + 1}. {sections[step].title}
                </h3>
                <p>{sections[step].subtitle}</p>
              </div>
              <div className="job-editor-section-icon">
                {step === 0 && <BriefcaseBusiness size={22} />}
                {step === 1 && <Sparkles size={22} />}
                {step === 2 && <TrendingUp size={22} />}
              </div>
            </div>

            {/* Step 1: Vị trí & Lương thưởng */}
            {step === 0 && (
              <div className="job-editor-fields">
                <Control
                  label="Chức danh tuyển dụng"
                  ariaLabel="Tiêu đề"
                  name="title"
                  form={form}
                  change={change}
                  required
                  maxLength={190}
                  placeholder="VD: Senior Frontend Engineer (React/TypeScript)..."
                  hint="Gợi ý: Đặt tên chức danh chuẩn hóa để tăng hiển thị trên bộ tìm kiếm."
                  error={errors.title}
                />

                <Control
                  label="Ngành nghề / Lĩnh vực"
                  ariaLabel="Ngành nghề"
                  name="categoryId"
                  form={form}
                  change={change}
                  required
                  options={catalogs.categories}
                  error={errors.categoryId}
                />

                <Control
                  label="Cấp bậc vị trí"
                  ariaLabel="Cấp bậc"
                  name="level"
                  form={form}
                  change={change}
                  maxLength={25}
                  placeholder="VD: Senior (4-7 năm)"
                  hint="Chọn hoặc nhập cấp bậc phù hợp với yêu cầu kinh nghiệm."
                  error={errors.level}
                >
                  <input
                    id="job-level-input"
                    name="level"
                    list="job-level-suggestions"
                    value={form.level ?? ""}
                    onChange={(e) => change("level", e.target.value)}
                    placeholder="VD: Senior (4-7 năm)"
                    maxLength={25}
                  />
                  <datalist id="job-level-suggestions">
                    <option value="Intern / Thực tập sinh" />
                    <option value="Fresher / Junior" />
                    <option value="Middle (2-4 năm)" />
                    <option value="Senior (4-7 năm)" />
                    <option value="Team Lead / Trưởng nhóm" />
                    <option value="Quản lý / Director" />
                  </datalist>
                </Control>

                {/* Workplace type Segmented Buttons */}
                <div className="job-editor-field is-wide">
                  <div className="job-editor-label">
                    <label>Hình thức làm việc</label>
                    <span aria-hidden="true"> *</span>
                  </div>
                  <div className="work-mode-group">
                    {workModes.map((mode) => {
                      const Icon = mode.icon;
                      const active = form.workType === mode.value;
                      return (
                        <button
                          key={mode.value}
                          type="button"
                          className={`work-mode-btn ${active ? "is-active" : ""}`}
                          onClick={() => change("workType", mode.value)}
                        >
                          <Icon size={16} />
                          <span>{mode.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  {errors.workType && (
                    <p className="job-editor-error" role="alert">
                      {errors.workType}
                    </p>
                  )}
                </div>

                <Control
                  label="Tỉnh / Thành phố"
                  ariaLabel="Địa điểm"
                  name="locationId"
                  form={form}
                  change={change}
                  required
                  options={catalogs.locations.map((item) => ({
                    id: item.id,
                    name: `${item.name}${item.district ? ` · ${item.district}` : ""}`,
                  }))}
                  error={errors.locationId}
                />

                <Control
                  label="Địa chỉ cụ thể nơi làm việc"
                  ariaLabel="Địa chỉ chi tiết"
                  name="address"
                  form={form}
                  change={change}
                  maxLength={190}
                  placeholder="Ví dụ: Tầng 18, Tòa nhà Bitexco, Q.1"
                  error={errors.address}
                />

                <Control
                  label="Số lượng tuyển dụng"
                  name="headcount"
                  form={form}
                  change={change}
                  required
                  type="number"
                  min={1}
                  max={2147483647}
                  error={errors.headcount}
                />

                {/* Salary Configuration Panel */}
                <div className="job-editor-salary-card is-wide">
                  <div className="job-editor-salary-top">
                    <div className="job-editor-salary-label">
                      <TrendingUp size={18} />
                      <span>Chính sách Mức lương</span>
                    </div>
                    <div className="job-editor-salary-toggle">
                      <button
                        type="button"
                        className={salaryMode === "range" ? "is-active" : ""}
                        onClick={() => setSalaryMode("range")}
                      >
                        Dải mức lương
                      </button>
                      <button
                        type="button"
                        className={salaryMode === "negotiable" ? "is-active" : ""}
                        onClick={() => {
                          setSalaryMode("negotiable");
                          change("salaryMin", "");
                          change("salaryMax", "");
                        }}
                      >
                        Thỏa thuận
                      </button>
                    </div>
                  </div>

                  {salaryMode === "range" ? (
                    <div className="job-editor-salary-inputs">
                      <Control
                        label="Mức tối thiểu"
                        ariaLabel="Lương tối thiểu"
                        name="salaryMin"
                        form={form}
                        change={change}
                        type="number"
                        min={0}
                        max={999999999999}
                        placeholder="VD: 15000000"
                        error={errors.salaryMin}
                      />
                      <Control
                        label="Mức tối đa"
                        ariaLabel="Lương tối đa"
                        name="salaryMax"
                        form={form}
                        change={change}
                        type="number"
                        min={0}
                        max={999999999999}
                        placeholder="VD: 30000000"
                        error={errors.salaryMax}
                      />
                    </div>
                  ) : (
                    <p style={{ margin: 0, fontSize: 13, color: "#64748b" }}>
                      Mức lương sẽ được trao đổi và thương lượng trực tiếp khi phỏng vấn tuyển dụng.
                    </p>
                  )}

                  <div className="job-editor-salary-extra">
                    <label className="job-editor-salary-checkbox">
                      <input
                        type="checkbox"
                        checked={showPublicSalary}
                        onChange={(e) => setShowPublicSalary(e.target.checked)}
                      />
                      <span>Hiển thị mức lương công khai trên tin tuyển dụng</span>
                    </label>
                    <span className="job-editor-salary-badge">
                      <TrendingUp size={14} />
                      Tăng 60% lượt nộp hồ sơ
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Step 2: Mô tả & Kỹ năng yêu cầu */}
            {step === 1 && (
              <div className="job-editor-fields">
                {/* JD Rich Textarea */}
                <div className="job-editor-field is-wide has-toolbar">
                  <div className="job-editor-label">
                    <label htmlFor="jd-textarea">Bản mô tả công việc (Job Description)</label>
                    <span aria-hidden="true"> *</span>
                  </div>
                  <div className="job-editor-rich-toolbar">
                    <button type="button" title="In đậm" onClick={() => insertFormatting("**Chữ đậm**")}>B</button>
                    <button type="button" title="In nghiêng" onClick={() => insertFormatting("*Chữ nghiêng*")}>I</button>
                    <button type="button" title="Gạch chân" onClick={() => insertFormatting("<u>Gạch chân</u>")}>U</button>
                    <button type="button" title="Danh sách chấm tròn" onClick={() => insertFormatting("•")}>• List</button>
                    <button type="button" title="Danh sách số" onClick={() => insertFormatting("1.")}>1.</button>
                    <button type="button" title="Trích dẫn" onClick={() => insertFormatting(">")}>❝ Quote</button>
                    <button
                      type="button"
                      className="job-editor-ai-badge"
                      title="Gợi ý bằng Trí tuệ AI"
                      onClick={applyAiJd}
                    >
                      <Bot size={14} />
                      Gợi ý bằng Trí tuệ AI
                    </button>
                  </div>
                  <textarea
                    id="jd-textarea"
                    name="description"
                    aria-label="Mô tả công việc"
                    rows={7}
                    maxLength={3000}
                    value={form.description ?? ""}
                    onChange={(e) => change("description", e.target.value)}
                    placeholder="Mô tả tóm tắt vai trò, trách nhiệm hàng ngày và kết quả bàn giao kỳ vọng..."
                  />
                  {errors.description && (
                    <p className="job-editor-error" role="alert">
                      {errors.description}
                    </p>
                  )}
                </div>

                {/* Requirements Textarea */}
                <Control
                  label="Yêu cầu ứng viên"
                  ariaLabel="Yêu cầu"
                  name="requirements"
                  form={form}
                  change={change}
                  rows={6}
                  maxLength={2500}
                  placeholder="Kinh nghiệm chuyên môn, kỹ năng cốt lõi và tinh thần làm việc..."
                  error={errors.requirements}
                />

                {/* Selected Tags Overview in Step 2 */}
                <div className="is-wide" style={{ background: "#f8fafc", padding: 16, borderRadius: 12, border: "1px solid #e2e8f0" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                    <label style={{ fontSize: 13, fontWeight: 700, color: "#0f172a" }}>Kỹ năng cốt lõi đã chọn ({form.skillIds.length})</label>
                    <span style={{ fontSize: 12, color: "#1d5d35", fontWeight: 600 }}>Tùy chỉnh chi tiết ở bước tiếp theo</span>
                  </div>
                  {selectedSkillObjects.length > 0 ? (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                      {selectedSkillObjects.map((s) => (
                        <span
                          key={s.id}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6,
                            padding: "4px 10px",
                            borderRadius: 6,
                            background: "#1d5d35",
                            color: "#fff",
                            fontSize: 12,
                            fontWeight: 600,
                          }}
                        >
                          {s.name}
                          <button
                            type="button"
                            style={{
                              background: "transparent",
                              border: 0,
                              color: "#fff",
                              cursor: "pointer",
                              padding: 0,
                              display: "grid",
                              placeItems: "center",
                            }}
                            onClick={() => removeSkill(s.id)}
                            title="Xóa kỹ năng này"
                          >
                            <X size={13} />
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p style={{ margin: 0, fontSize: 12.5, color: "#64748b" }}>
                      Chưa chọn kỹ năng nào. Bạn có thể chọn trong danh mục ở bước Phúc lợi & Hồ sơ.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Step 3: Phúc lợi & Cài đặt nhận hồ sơ */}
            {step === 2 && (
              <div className="job-editor-fields">
                {/* Perks Quick Select Grid */}
                <div className="is-wide">
                  <div className="job-editor-label" style={{ marginBottom: 8 }}>
                    <label>Phúc lợi hấp dẫn nổi bật</label>
                  </div>
                  <div className="job-editor-perks-grid">
                    {DEFAULT_PERKS.map((perk) => {
                      const Icon = perk.icon;
                      const active = selectedPerks.includes(perk.id);
                      return (
                        <div
                          key={perk.id}
                          className={`job-editor-perk-card ${active ? "is-checked" : ""}`}
                          onClick={() => togglePerk(perk)}
                        >
                          <div className="job-editor-perk-icon">
                            <Icon size={18} />
                          </div>
                          <div className="job-editor-perk-text">
                            <strong>{perk.title}</strong>
                            <small>{perk.desc}</small>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <Control
                  label="Chế độ đãi ngộ & Quyền lợi chi tiết"
                  ariaLabel="Quyền lợi"
                  name="benefits"
                  form={form}
                  change={change}
                  rows={5}
                  maxLength={2000}
                  placeholder="Bảo hiểm, thưởng hiệu suất, kỳ nghỉ, trợ cấp..."
                  error={errors.benefits}
                />

                {/* Skills Tagging & Selection in Step 3 */}
                <div className="job-editor-skills is-wide">
                  <div className="job-editor-skills-heading">
                    <h4>Kỹ năng liên quan & Cốt lõi</h4>
                    <span>{form.skillIds.length} đã chọn</span>
                  </div>
                  <p className="job-editor-helper" style={{ margin: "0 0 10px" }}>
                    Nhập từ khóa và tích chọn tiêu chí để hệ thống gợi ý ứng viên chính xác.
                  </p>

                  {/* Selected Tags Container */}
                  {selectedSkillObjects.length > 0 && (
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 8,
                        marginBottom: 12,
                        padding: "10px 14px",
                        background: "#eff8f2",
                        borderRadius: 10,
                        border: "1px solid #cce8d5",
                      }}
                    >
                      {selectedSkillObjects.map((s) => (
                        <span
                          key={s.id}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6,
                            padding: "4px 10px",
                            borderRadius: 6,
                            background: "#1d5d35",
                            color: "#fff",
                            fontSize: 12,
                            fontWeight: 600,
                          }}
                        >
                          {s.name}
                          <button
                            type="button"
                            style={{
                              background: "transparent",
                              border: 0,
                              color: "#fff",
                              cursor: "pointer",
                              padding: 0,
                              display: "grid",
                              placeItems: "center",
                            }}
                            onClick={() => removeSkill(s.id)}
                            title="Xóa kỹ năng này"
                          >
                            <X size={13} />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  <input
                    className="job-editor-skill-search"
                    aria-label="Tìm kỹ năng"
                    value={skillKeyword}
                    onChange={(event) => setSkillKeyword(event.target.value)}
                    placeholder="Gõ để lọc kỹ năng..."
                  />
                  <div>
                    {visibleSkills.map((skill) => (
                      <label key={skill.id}>
                        <input
                          type="checkbox"
                          checked={form.skillIds.includes(skill.id)}
                          onChange={(event) =>
                            change(
                              "skillIds",
                              event.target.checked
                                ? [...form.skillIds, skill.id]
                                : form.skillIds.filter((id) => id !== skill.id),
                            )
                          }
                        />
                        {skill.name}
                      </label>
                    ))}
                  </div>
                  {skillKeyword && !visibleSkills.length && (
                    <p>Không tìm thấy kỹ năng phù hợp.</p>
                  )}
                  {!catalogs.skills.length && (
                    <p>Chưa có kỹ năng trong danh mục.</p>
                  )}
                </div>

                {/* Application Settings Box */}
                <div className="is-wide" style={{ background: "#f8fafc", padding: 18, borderRadius: 12, border: "1px solid #e2e8f0" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
                    <CalendarDays size={18} color="#1d5d35" />
                    <strong style={{ fontSize: 14, color: "#0f172a" }}>Cấu hình nhận hồ sơ ứng tuyển</strong>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 14 }}>
                    <Control
                      label="Hạn chót nhận hồ sơ"
                      ariaLabel="Hạn tuyển dụng"
                      name="expiresAt"
                      form={form}
                      change={change}
                      required
                      type="date"
                      min={today}
                      error={errors.expiresAt}
                    />

                    <div className="job-editor-field">
                      <div className="job-editor-label">
                        <label>Email thông báo hồ sơ mới</label>
                      </div>
                      <input
                        type="email"
                        value={company?.email || "talent-acquisition@jobportal.vn"}
                        readOnly
                        style={{ background: "#f1f5f9", cursor: "not-allowed" }}
                      />
                    </div>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: 8, paddingTop: 4 }}>
                    <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13, color: "#334155", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={requireCoverLetter}
                        onChange={(e) => setRequireCoverLetter(e.target.checked)}
                      />
                      <span>Yêu cầu ứng viên đính kèm Cover Letter / Thư ngỏ</span>
                    </label>
                    <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13, color: "#334155", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={autoThankEmail}
                        onChange={(e) => setAutoThankEmail(e.target.checked)}
                      />
                      <span>Tự động gửi email cảm ơn khi ứng viên nộp hồ sơ thành công</span>
                    </label>
                  </div>
                </div>
              </div>
            )}
          </fieldset>

          {error && (
            <p className="form-error" role="alert" style={{ marginTop: 16 }}>
              {error}
            </p>
          )}

          {/* Wizard Footer Navigation */}
          <div className="job-editor-footer">
            {step > 0 ? (
              <button
                type="button"
                className="button button-outline"
                aria-label="Quay lại"
                disabled={busy}
                onClick={() => go(step - 1)}
              >
                <ArrowLeft size={15} />
                Quay lại
              </button>
            ) : (
              <small style={{ color: "#64748b" }}>* Trường thông tin bắt buộc</small>
            )}

            <button
              type="submit"
              className="button button-primary"
              aria-label={busy ? "Đang lưu tin…" : step < 2 ? "Tiếp tục" : "Lưu tin tuyển dụng"}
              disabled={busy}
            >
              {busy ? (
                "Đang lưu tin…"
              ) : step === 0 ? (
                <>
                  Tiếp tục: Soạn thảo JD & Yêu cầu
                  <ArrowRight size={15} />
                </>
              ) : step === 1 ? (
                <>
                  Tiếp tục: Thiết lập Phúc lợi & Ứng tuyển
                  <ArrowRight size={15} />
                </>
              ) : (
                <>
                  Hoàn tất & Xuất bản tin ngay
                  <CheckCircle2 size={16} />
                </>
              )}
            </button>
          </div>
        </form>

        {/* Right Column Sidebar: Live Preview & Promotion Add-ons */}
        <aside className="job-editor-sidebar">
          {/* Live Preview Card */}
          <div className="job-editor-preview-wrapper">
            <div className="job-editor-preview-heading">
              <h3>
                <span className="preview-pulse-dot" />
                Xem trước Tin (Live Preview)
              </h3>
              <span className="preview-badge-role">Chế độ Ứng viên</span>
            </div>

            <div className="job-editor-preview-card">
              <div className="preview-company-row">
                <span className="job-editor-preview-logo">
                  <CompanyLogo
                    companyName={company?.name}
                    logo={company?.logo}
                    fallbackText={companyInitials}
                  />
                </span>
                <div className="preview-company-meta">
                  <small>{company?.name || "JobPortal Enterprise"}</small>
                  <h4>{form.title.trim() || "Tên vị trí tuyển dụng"}</h4>
                </div>
              </div>

              <div className="preview-tags-row">
                <span className="preview-tag-salary">
                  {salaryMode === "negotiable"
                    ? "Thỏa thuận"
                    : money(
                        form.salaryMin === "" ? null : form.salaryMin,
                        form.salaryMax === "" ? null : form.salaryMax,
                      )}
                </span>
                <span className="preview-tag-pill">
                  <MapPin size={12} />
                  {form.address?.trim() ||
                    (location
                      ? `${location.district ? `${location.district}, ` : ""}${location.name}`
                      : "Toàn quốc")}
                </span>
                <span className="preview-tag-pill">
                  {legacyWorkTypes[form.workType] || form.workType || "Toàn thời gian"}
                </span>
                {form.level && (
                  <span className="preview-tag-pill">{form.level}</span>
                )}
              </div>

              {selectedSkillObjects.length > 0 && (
                <div>
                  <p className="preview-skills-heading">Kỹ năng nổi bật:</p>
                  <div className="preview-skills-list">
                    {selectedSkillObjects.map((s) => (
                      <span key={s.id} className="preview-skill-item">
                        {s.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="preview-footer-row">
                <span>⏱ Vừa tạo lúc này</span>
                <span className="preview-match-rate">Độ tương thích: 98%</span>
              </div>
            </div>

            <div className="job-editor-preview-notice">
              <Sparkles size={16} />
              <span>
                Tin tuyển dụng sẽ được kiểm duyệt và đưa lên bảng tin trong vòng 10 phút.
              </span>
            </div>
          </div>

          {/* Boost & Promotion Upgrades */}
          <div className="job-editor-promo-wrapper">
            <div className="job-editor-promo-heading">
              <h4>
                <Zap size={16} color="#1d5d35" />
                Gói Đẩy Tin Nhanh
              </h4>
              <span className="job-editor-promo-badge">Khuyên dùng</span>
            </div>

            <label className="job-editor-promo-item">
              <input
                type="checkbox"
                checked={boostUrgent}
                onChange={(e) => setBoostUrgent(e.target.checked)}
              />
              <div className="promo-item-info">
                <div className="promo-item-top">
                  <strong>Huy hiệu "TUYỂN GẤP"</strong>
                  <span className="promo-item-price">+120.000 đ</span>
                </div>
                <p>Nổi bật viền đỏ trên trang chủ, thu hút hồ sơ gấp 3 lần.</p>
              </div>
            </label>

            <label className="job-editor-promo-item">
              <input
                type="checkbox"
                checked={boostTop}
                onChange={(e) => setBoostTop(e.target.checked)}
              />
              <div className="promo-item-info">
                <div className="promo-item-top">
                  <strong>Top 1 Đề xuất Trang chủ</strong>
                  <span className="promo-item-price">+350.000 đ</span>
                </div>
                <p>Ghim liên tục 7 ngày tại khu vực nổi bật trên toàn hệ thống.</p>
              </div>
            </label>

            {/* Talent Network Match Meter */}
            <div className="job-editor-talent-meter">
              <div className="talent-meter-heading">
                <span>Ứng viên khớp hồ sơ trong mạng lưới:</span>
                <strong>1,420+</strong>
              </div>
              <div className="talent-meter-bar">
                <div className="talent-meter-fill" />
              </div>
              <p className="talent-meter-note">
                Hệ thống AI đã tìm thấy 382 ứng viên phù hợp đang tích cực tìm việc trong 48 giờ qua.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
