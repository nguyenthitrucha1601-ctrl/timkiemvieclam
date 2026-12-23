import { useId, useRef, useState } from "react";
import { legacyWorkTypes } from "./SchemaContext";

const STEPS = ["Thông tin công việc", "Mô tả & kỹ năng", "Quyền lợi & hạn nộp"];

function Control({
  label,
  ariaLabel,
  name,
  form,
  change,
  error,
  required,
  type = "text",
  rows,
  options,
  hint,
  ...inputProps
}) {
  const id = useId();
  const props = {
    ...inputProps,
    id,
    name,
    value: form[name] ?? "",
    required,
    onChange: (event) => change(name, event.target.value),
    "aria-label": ariaLabel || label,
    "aria-invalid": Boolean(error),
    "aria-describedby": error || hint ? `${id}-message` : undefined,
  };

  return (
    <div
      className={`job-editor-field ${rows || name === "title" || name === "address" ? "is-wide" : ""}`}
    >
      <label htmlFor={id}>
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </label>
      {options ? (
        <select {...props}>
          <option value="">Chọn {label.toLowerCase()}</option>
          {options.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      ) : rows ? (
        <textarea {...props} rows={rows} />
      ) : (
        <input
          {...props}
          type={type}
          step={type === "number" ? "1" : undefined}
        />
      )}
      {error ? (
        <p id={`${id}-message`} className="job-editor-error" role="alert">
          {error}
        </p>
      ) : hint ? (
        <small id={`${id}-message`} className="job-editor-helper">
          {hint}
        </small>
      ) : null}
    </div>
  );
}

export function EmployerJobEditor({
  form,
  setForm,
  catalogs,
  busy,
  error,
  save,
}) {
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState({});
  const [skillKeyword, setSkillKeyword] = useState("");
  const [negotiable, setNegotiable] = useState(() =>
    Boolean(
      form.id &&
      (form.salaryMin == null || form.salaryMin === "") &&
      (form.salaryMax == null || form.salaryMax === ""),
    ),
  );
  const salaryRange = useRef({
    salaryMin: form.salaryMin ?? "",
    salaryMax: form.salaryMax ?? "",
  });
  const element = useRef(null);
  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
  });
  const skillIds = form.skillIds || [];

  function change(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
  }

  function toggleNegotiable() {
    if (busy) return;
    if (!negotiable) {
      salaryRange.current = {
        salaryMin: form.salaryMin ?? "",
        salaryMax: form.salaryMax ?? "",
      };
    }
    setForm((current) => ({
      ...current,
      ...(negotiable ? salaryRange.current : { salaryMin: "", salaryMax: "" }),
    }));
    setErrors((current) => ({ ...current, salaryMin: "", salaryMax: "" }));
    setNegotiable(!negotiable);
  }

  function validate(target) {
    const found = {};
    if (target === 0) {
      if (!form.title?.trim()) found.title = "Nhập tiêu đề vị trí tuyển dụng.";
      if (!form.categoryId) found.categoryId = "Chọn ngành nghề.";
      if (!form.locationId) found.locationId = "Chọn địa điểm làm việc.";
      if (!legacyWorkTypes[form.workType])
        found.workType = "Chọn hình thức làm việc.";
      if (
        !Number.isInteger(Number(form.headcount)) ||
        Number(form.headcount) < 1 ||
        Number(form.headcount) > 2147483647
      )
        found.headcount = "Số lượng tuyển cần là số nguyên từ 1.";
      for (const key of ["salaryMin", "salaryMax"]) {
        if (
          form[key] !== "" &&
          form[key] != null &&
          (!Number.isSafeInteger(Number(form[key])) ||
            Number(form[key]) < 0 ||
            Number(form[key]) > 999999999999)
        )
          found[key] =
            "Mức lương cần là số nguyên không âm, tối đa 999.999.999.999 VNĐ.";
      }
      if (
        form.salaryMin !== "" &&
        form.salaryMin != null &&
        form.salaryMax !== "" &&
        form.salaryMax != null &&
        Number(form.salaryMin) > Number(form.salaryMax)
      )
        found.salaryMax = "Lương tối đa cần lớn hơn hoặc bằng lương tối thiểu.";
    }
    if (target === 2 && (!form.expiresAt || form.expiresAt < today))
      found.expiresAt = "Chọn hạn tuyển dụng từ hôm nay trở đi.";
    return found;
  }

  function showErrors(target, found) {
    setStep(target);
    setErrors(found);
    requestAnimationFrame(() =>
      element.current
        ?.querySelector(`[name="${Object.keys(found)[0]}"]`)
        ?.focus(),
    );
  }

  function go(target) {
    if (busy) return;
    if (target > step) {
      for (let index = 0; index < target; index++) {
        const found = validate(index);
        if (Object.keys(found).length) {
          showErrors(index, found);
          return;
        }
      }
    }
    setErrors({});
    setStep(target);
    requestAnimationFrame(() =>
      element.current
        ?.closest(".job-editor-modal")
        ?.scrollTo({ top: 0, behavior: "instant" }),
    );
  }

  function submit(event) {
    event.preventDefault();
    if (busy) return;
    if (step < 2) {
      go(step + 1);
      return;
    }
    for (let index = 0; index < STEPS.length; index++) {
      const found = validate(index);
      if (Object.keys(found).length) {
        showErrors(index, found);
        return;
      }
    }
    save(event);
  }

  const fold = (value) =>
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase();
  const visibleSkills = catalogs.skills.filter((skill) =>
    fold(skill.name).includes(fold(skillKeyword.trim())),
  );
  const controlProps = { form, change };

  return (
    <div className="job-editor">
      <header className="job-editor-heading">
        <h2>{form.id ? "Sửa tin tuyển dụng" : "Đăng tin tuyển dụng"}</h2>
        <p>Nhập thông tin để ứng viên tìm hiểu và nộp hồ sơ.</p>
      </header>

      <nav className="job-editor-steps" aria-label="Các bước đăng tin">
        {STEPS.map((title, index) => (
          <button
            key={title}
            type="button"
            className={step === index ? "is-active" : ""}
            aria-current={step === index ? "step" : undefined}
            disabled={busy || index > step + 1}
            onClick={() => go(index)}
          >
            <span aria-hidden="true">{index + 1}</span>
            <strong>{title}</strong>
          </button>
        ))}
      </nav>

      <form
        ref={element}
        className="job-editor-form"
        noValidate
        onSubmit={submit}
      >
        <fieldset disabled={busy}>
          <legend className="job-editor-step-heading">{STEPS[step]}</legend>
          <p className="job-editor-required-note">
            Các mục có dấu * là bắt buộc.
          </p>

          {step === 0 && (
            <div className="job-editor-fields">
              <Control
                {...controlProps}
                label="Tiêu đề tuyển dụng"
                ariaLabel="Tiêu đề"
                name="title"
                required
                maxLength={190}
                placeholder="Ví dụ: Thực tập sinh lập trình Java"
                error={errors.title}
              />
              <Control
                {...controlProps}
                label="Ngành nghề"
                name="categoryId"
                required
                options={catalogs.categories}
                error={errors.categoryId}
              />
              <Control
                {...controlProps}
                label="Hình thức làm việc"
                name="workType"
                required
                options={Object.entries(legacyWorkTypes).map(([id, name]) => ({
                  id,
                  name,
                }))}
                error={errors.workType}
              />
              <Control
                {...controlProps}
                label="Địa điểm"
                name="locationId"
                required
                error={errors.locationId}
                options={catalogs.locations.map((item) => ({
                  id: item.id,
                  name: `${item.name}${item.district ? ` · ${item.district}` : ""}`,
                }))}
              />
              <Control
                {...controlProps}
                label="Cấp bậc"
                name="level"
                maxLength={25}
                placeholder="Ví dụ: Thực tập sinh"
              />
              <Control
                {...controlProps}
                label="Địa chỉ chi tiết"
                name="address"
                maxLength={190}
                placeholder="Số nhà, tên đường, phường/xã"
              />
              <div className="job-editor-numbers is-wide">
                <Control
                  {...controlProps}
                  label="Số lượng tuyển"
                  name="headcount"
                  type="number"
                  min={1}
                  max={2147483647}
                  required
                  error={errors.headcount}
                />
                <Control
                  {...controlProps}
                  label="Lương tối thiểu (VNĐ/tháng)"
                  ariaLabel="Lương tối thiểu"
                  name="salaryMin"
                  disabled={negotiable}
                  type="number"
                  min={0}
                  max={999999999999}
                  error={errors.salaryMin}
                />
                <Control
                  {...controlProps}
                  label="Lương tối đa (VNĐ/tháng)"
                  ariaLabel="Lương tối đa"
                  name="salaryMax"
                  disabled={negotiable}
                  type="number"
                  min={0}
                  max={999999999999}
                  error={errors.salaryMax}
                />
              </div>
              <div className="job-editor-salary-options is-wide">
                <button
                  type="button"
                  className="job-editor-negotiable-button"
                  aria-pressed={negotiable}
                  onClick={toggleNegotiable}
                >
                  Lương thỏa thuận
                </button>
                <p className="job-editor-helper">
                  {negotiable
                    ? "Mức lương sẽ hiển thị là “Thỏa thuận”."
                    : "Chọn nếu không muốn nhập khoảng lương."}
                </p>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="job-editor-fields">
              <Control
                {...controlProps}
                label="Mô tả công việc"
                name="description"
                rows={4}
                maxLength={3000}
                placeholder="Những công việc ứng viên sẽ thực hiện."
              />
              <Control
                {...controlProps}
                label="Yêu cầu ứng viên"
                ariaLabel="Yêu cầu"
                name="requirements"
                rows={4}
                maxLength={2500}
                placeholder="Kinh nghiệm, trình độ hoặc yêu cầu khác."
              />
              <section
                className="job-editor-skills is-wide"
                aria-label="Kỹ năng yêu cầu"
              >
                <div className="job-editor-skills-heading">
                  <h3>Kỹ năng</h3>
                  <span>{skillIds.length} đã chọn</span>
                </div>
                <input
                  className="job-editor-skill-search"
                  aria-label="Tìm kỹ năng"
                  value={skillKeyword}
                  onChange={(event) => setSkillKeyword(event.target.value)}
                  placeholder="Tìm kỹ năng..."
                />
                <div className="job-editor-skill-options">
                  {visibleSkills.map((skill) => (
                    <label key={skill.id}>
                      <input
                        type="checkbox"
                        checked={skillIds.includes(skill.id)}
                        onChange={(event) =>
                          change(
                            "skillIds",
                            event.target.checked
                              ? [...skillIds, skill.id]
                              : skillIds.filter((id) => id !== skill.id),
                          )
                        }
                      />
                      {skill.name}
                    </label>
                  ))}
                  {!visibleSkills.length && (
                    <p className="job-editor-helper">
                      {catalogs.skills.length
                        ? "Không tìm thấy kỹ năng phù hợp."
                        : "Chưa có kỹ năng trong danh mục."}
                    </p>
                  )}
                </div>
              </section>
            </div>
          )}

          {step === 2 && (
            <div className="job-editor-fields">
              <Control
                {...controlProps}
                label="Quyền lợi"
                name="benefits"
                rows={5}
                maxLength={2000}
                placeholder="Ví dụ: Được đào tạo, hỗ trợ chi phí đi lại, nghỉ phép theo quy định."
              />
              <Control
                {...controlProps}
                label="Hạn nộp hồ sơ"
                ariaLabel="Hạn tuyển dụng"
                name="expiresAt"
                type="date"
                required
                min={today}
                error={errors.expiresAt}
              />
            </div>
          )}
        </fieldset>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <footer className="job-editor-footer">
          <span className="job-editor-step-count">
            Bước {step + 1} / {STEPS.length}
          </span>
          <div className="job-editor-buttons">
            {step > 0 && (
              <button
                type="button"
                className="button button-outline"
                disabled={busy}
                onClick={() => go(step - 1)}
              >
                Quay lại
              </button>
            )}
            <button
              type="submit"
              className="button button-primary"
              disabled={busy}
              aria-label={
                busy
                  ? "Đang lưu tin…"
                  : step < 2
                    ? "Tiếp tục"
                    : "Lưu tin tuyển dụng"
              }
            >
              {busy
                ? "Đang lưu tin…"
                : step < 2
                  ? "Tiếp tục"
                  : form.id
                    ? "Lưu thay đổi"
                    : "Đăng tin"}
            </button>
          </div>
        </footer>
      </form>
    </div>
  );
}
