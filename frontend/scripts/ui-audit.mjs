import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";

const base = process.env.WEB_BASE || "http://localhost:5174";
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ||
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true,
});
const wrap = (data) => ({
  success: true,
  message: "Thành công.",
  data,
  errorCode: null,
});
const fail = (message) => ({
  success: false,
  message,
  data: null,
  errorCode: "TEST_ERROR",
});
let auditPage;
try {
  await mkdir("test-artifacts/ui-audit", { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: "reduce",
  });
  let actor,
    job,
    jobs = [],
    applications = [],
    notificationRows = [],
    mode = "failure",
    releaseJob,
    releaseStatus;
  const errors = [],
    blocked = [],
    writes = [];
  async function login(email) {
    const response = await context.request.post(`${base}/api/auth/login`, {
      data: { email, password: "123456" },
    });
    assert.equal(response.status(), 200);
    actor = (await response.json()).data;
  }
  await login("nam@trucha.local");
  const catalogs = (
    await (await context.request.get(`${base}/api/employer/catalogs`)).json()
  ).data;
  const company = (
    await (await context.request.get(`${base}/api/employer/company`)).json()
  ).data;
  const template = (
    await (await context.request.get(`${base}/api/employer/jobs`)).json()
  ).data[0];
  const document = await context.newPage();
  await document.setContent(
    "<h1>CV pipeline fixture</h1><p>Frontend Developer</p>",
  );
  const pdf = await document.pdf({ format: "A4" });
  await document.close();
  const page = await context.newPage();
  auditPage = page;
  page.on("pageerror", (error) => {
    errors.push(error.message);
    console.log("BROWSER ERROR", error.message);
  });
  page.on("dialog", (dialog) => dialog.accept());
  const users = [
    {
      id: 501,
      full_name: "Ứng viên kiểm thử",
      email: "candidate@fixture.test",
      role: "CANDIDATE",
      status: "ACTIVE",
    },
    {
      id: 502,
      full_name: "Nhà tuyển dụng kiểm thử",
      email: "employer@fixture.test",
      role: "EMPLOYER",
      status: "ACTIVE",
    },
    {
      id: 503,
      full_name: "Quản trị viên",
      email: "admin@fixture.test",
      role: "ADMIN",
      status: "ACTIVE",
    },
  ];
  // Every mutation is intercepted. Real requests are limited to reads and
  // login/logout (server memory). No registration, posting or hiring writes touch SQL.
  await context.route("**/api/**", async (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname,
      method = request.method();
    if (method === "GET") {
      if (path === "/api/employer/catalogs")
        return route.fulfill({ json: wrap(catalogs) });
      if (path === "/api/employer/company")
        return route.fulfill({ json: wrap(company) });
      if (path === "/api/employer/jobs" || path === "/api/admin/jobs")
        return route.fulfill({ json: wrap(jobs) });
      if (
        path === "/api/employer/applications" ||
        path === "/api/candidate/applications"
      )
        return route.fulfill({ json: wrap(applications) });
      if (path === "/api/candidate/resumes")
        return route.fulfill({
          json: wrap([
            {
              id: 901,
              title: "CV Frontend",
              file_path: "fixture.pdf",
              visibility: "Cong khai",
            },
          ]),
        });
      if (path === "/api/candidate/bookmarks")
        return route.fulfill({ json: wrap([]) });
      if (
        path === "/api/notifications" ||
        path === "/api/notifications/count"
      ) {
        const own = notificationRows.filter((item) => item.role === actor.role);
        return route.fulfill({
          json: wrap(
            path.endsWith("/count")
              ? { unread: own.filter((item) => !item.seen).length }
              : own,
          ),
        });
      }
      if (path === "/api/jobs")
        return route.fulfill({
          json: wrap({ items: jobs, total: jobs.length, page: 1, pages: 1 }),
        });
      if (/^\/api\/jobs\/\d+$/.test(path) && job)
        return route.fulfill({ json: wrap(job) });
      if (/^\/api\/companies\/\d+$/.test(path))
        return route.fulfill({ json: wrap({ company, jobs }) });
      if (path === "/api/resumes/901")
        return route.fulfill({
          json: wrap({
            id: 901,
            user_id: 1,
            title: "CV Frontend",
            full_name: "Nguyễn Văn An",
            email: "an@gmail.com",
            phone: "0901234567",
            file_path: "fixture.pdf",
          }),
        });
      if (path === "/api/files/resumes/901")
        return route.fulfill({
          contentType: "application/octet-stream",
          body: pdf,
        });
      if (path === "/api/admin/users")
        return route.fulfill({ json: wrap(users) });
      if (path.startsWith("/api/admin/catalogs/"))
        return route.fulfill({
          json: wrap(catalogs[path.split("/").at(-1)] || []),
        });
      return route.continue();
    }
    if (["/api/auth/login", "/api/auth/logout"].includes(path))
      return route.continue();
    writes.push(`${method} ${path}`);
    if (path === "/api/employer/jobs" && method === "POST") {
      const data = request.postDataJSON();
      assert.equal(typeof data.categoryId, "number");
      assert.equal(typeof data.salaryMax, "number");
      assert.equal(data.address, "141/15 đường số 17, phường 11, quận Gò Vấp");
      if (mode === "failure")
        return route.fulfill({
          status: 400,
          json: fail("Chưa lưu được tin. Kiểm tra và thử lại."),
        });
      await new Promise((resolve) => {
        releaseJob = resolve;
      });
      const place = catalogs.locations.find(
        (item) => item.id === data.locationId,
      );
      job = {
        ...template,
        id: 904,
        title: data.title,
        description: data.description,
        requirements: data.requirements,
        benefits: data.benefits,
        status: "OPEN",
        category_id: data.categoryId,
        category: catalogs.categories.find(
          (item) => item.id === data.categoryId,
        ).name,
        location: place.name,
        district: place.district,
        location_id: data.locationId,
        address: data.address,
        work_type: data.workType,
        salary_min: data.salaryMin,
        salary_max: data.salaryMax,
        expires_at: data.expiresAt,
        skill_ids: data.skillIds,
        skills: catalogs.skills
          .filter((item) => data.skillIds.includes(item.id))
          .map((item) => item.name),
        application_count: 0,
      };
      jobs = [job];
      return route.fulfill({ json: wrap({ id: 904 }) });
    }
    if (path === "/api/candidate/applications" && method === "POST") {
      const data = request.postDataJSON();
      assert.equal(data.jobId, 904);
      assert.equal(data.resumeId, 901);
      applications = [
        {
          id: 950,
          job_id: 904,
          resume_id: 901,
          status: "NEW",
          created_at: "2026-10-13T12:00:00",
          full_name: "Nguyễn Văn An",
          email: "an@gmail.com",
          resume_title: "CV Frontend",
          file_path: "fixture.pdf",
          job_title: job.title,
          company_name: company.name,
          company_id: company.id,
          note: data.message,
          job_availability: "OPEN",
          expires_at: job.expires_at,
          salary_min: job.salary_min,
          salary_max: job.salary_max,
        },
      ];
      notificationRows.push({
        id: 1001,
        role: "EMPLOYER",
        title: "UngTuyen",
        body: `Có ứng viên mới ứng tuyển: ${job.title}`,
        seen: false,
        created_at: "2026-10-13T12:00:00",
      });
      return route.fulfill({
        json: wrap({ message: "Ứng tuyển thành công." }),
      });
    }
    if (path === "/api/employer/applications/950" && method === "PATCH") {
      const data = request.postDataJSON(),
        entry = applications[0],
        allowed = {
          NEW: ["VIEWED"],
          VIEWED: ["INTERVIEW", "REJECTED"],
          INTERVIEW: ["HIRED", "REJECTED"],
        };
      assert.ok(
        data.status === entry.status ||
          allowed[entry.status]?.includes(data.status),
      );
      if (mode === "status-held")
        await new Promise((resolve) => {
          releaseStatus = resolve;
        });
      entry.status = data.status;
      entry.note = data.note;
      notificationRows.push({
        id: 1000 + notificationRows.length + 1,
        role: "CANDIDATE",
        title: "UngTuyen",
        body: `Hồ sơ đã cập nhật: ${data.status === "VIEWED" ? "Đã xem" : "Phỏng vấn"}`,
        seen: false,
        created_at: "2026-10-13T12:30:00",
      });
      return route.fulfill({ json: wrap({}) });
    }
    if (/^\/api\/notifications\/\d+\/seen$/.test(path) && method === "PATCH") {
      notificationRows.find(
        (item) => item.id === Number(path.split("/")[3]),
      ).seen = true;
      return route.fulfill({ json: wrap({}) });
    }
    if (/^\/api\/admin\/users\/\d+\/status$/.test(path) && method === "PATCH") {
      users.find((item) => item.id === Number(path.split("/")[4])).status =
        request.postDataJSON().value;
      return route.fulfill({ json: wrap({}) });
    }
    if (path === "/api/admin/jobs/904" && method === "DELETE")
      return route.fulfill({
        status: 409,
        json: fail("Tin đã có hồ sơ ứng tuyển. Hãy đóng tin để giữ lịch sử."),
      });
    if (path === "/api/admin/jobs/904/close" && method === "PATCH") {
      job.status = "CLOSED";
      return route.fulfill({ json: wrap({}) });
    }
    if (path.startsWith("/api/admin/catalogs/") && method === "DELETE")
      return route.fulfill({
        status: 409,
        json: fail("Danh mục đang được sử dụng, không thể xóa."),
      });
    blocked.push(`${method} ${path}`);
    return route.abort("blockedbyclient");
  });
  await page.goto(`${base}/dashboard?tab=jobs`);
  const create = page.getByRole("button", {
    name: "Đăng tin tuyển dụng",
    exact: true,
  });
  await create.click();
  const dialog = page.getByRole("dialog", {
    name: "Đăng tin tuyển dụng",
    exact: true,
  });
  await page.getByLabel("Tiêu đề", { exact: true }).waitFor();
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  assert.equal(
    await create.evaluate((element) => element === document.activeElement),
    true,
  );
  await create.click();
  await page.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await page
    .getByRole("alert")
    .filter({ hasText: "Nhập tiêu đề vị trí tuyển dụng." })
    .waitFor();
  await page
    .getByLabel("Tiêu đề", { exact: true })
    .fill("Frontend Developer TRUCHA");
  await page
    .getByLabel("Ngành nghề", { exact: true })
    .selectOption(String(catalogs.categories[0].id));
  await page
    .getByLabel("Địa điểm", { exact: true })
    .selectOption(String(catalogs.locations[0].id));
  await page
    .getByLabel("Địa chỉ chi tiết", { exact: true })
    .fill("141/15 đường số 17, phường 11, quận Gò Vấp");
  await page.getByLabel("Lương tối thiểu", { exact: true }).fill("30000000");
  await page.getByLabel("Lương tối đa", { exact: true }).fill("20000000");
  await page.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await page
    .getByRole("alert")
    .filter({ hasText: "Lương tối đa cần lớn hơn" })
    .waitFor();
  await page.getByLabel("Lương tối đa", { exact: true }).fill("40000000");
  assert.ok(
    (await page.locator(".job-editor-preview-card").innerText()).includes(
      "Frontend Developer TRUCHA",
    ),
  );
  await page.evaluate(() => document.fonts.ready);
  assert.ok(
    await page
      .locator(".job-editor-form")
      .evaluate((element) => element.getBoundingClientRect().width > 400),
    "Desktop form must have a readable width beside the preview",
  );
  await dialog.evaluate((element) => {
    element.scrollTo({ top: 0, behavior: "instant" });
  });
  await page.screenshot({
    path: "test-artifacts/ui-audit/job-editor-desktop.png",
  });
  await page.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await page
    .getByLabel("Mô tả công việc", { exact: true })
    .fill("Xây dựng sản phẩm web và cải thiện trải nghiệm người dùng.");
  await page
    .getByLabel("Yêu cầu", { exact: true })
    .fill("Có kinh nghiệm React và làm việc nhóm.");
  await page.getByRole("button", { name: "Quay lại", exact: true }).click();
  assert.equal(
    await page.getByLabel("Tiêu đề", { exact: true }).inputValue(),
    "Frontend Developer TRUCHA",
  );
  await page.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  assert.ok(
    (
      await page.getByLabel("Mô tả công việc", { exact: true }).inputValue()
    ).includes("Xây dựng"),
  );
  await page.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await page
    .getByRole("button", { name: "Lưu tin tuyển dụng", exact: true })
    .click();
  await page
    .getByRole("alert")
    .filter({ hasText: "Chọn hạn tuyển dụng" })
    .waitFor();
  await page.getByLabel("Hạn tuyển dụng", { exact: true }).fill("2030-12-31");
  await page.getByLabel("Tìm kỹ năng", { exact: true }).fill("java");
  assert.ok(await page.getByLabel("Tìm kỹ năng", { exact: true }).isVisible());
  assert.ok(
    (await page.locator(".job-editor-skills label:visible").count()) <=
      catalogs.skills.length,
  );
  await page
    .locator(".job-editor-skills label:visible")
    .first()
    .locator("input")
    .check();
  assert.equal(
    await page.locator(".job-editor-skills-heading").getByText(/đã chọn/).count(),
    1,
  );
  await page
    .getByLabel("Quyền lợi", { exact: true })
    .fill("Đào tạo kỹ năng và môi trường cộng tác rõ ràng.");
  await page.getByLabel("Tìm kỹ năng", { exact: true }).fill("");
  await page
    .getByRole("checkbox", { name: catalogs.skills[0].name, exact: true })
    .check();
  await page
    .getByRole("button", { name: "Lưu tin tuyển dụng", exact: true })
    .click();
  await page
    .getByRole("alert")
    .filter({ hasText: "Chưa lưu được tin." })
    .waitFor();
  mode = "held";
  await page
    .getByRole("button", { name: "Lưu tin tuyển dụng", exact: true })
    .evaluate((button) => {
      button.click();
      button.click();
    });
  await page
    .getByRole("button", { name: "Đang lưu tin…", exact: true })
    .waitFor();
  assert.equal(
    writes.filter((item) => item === "POST /api/employer/jobs").length,
    2,
  );
  assert.equal(
    await page.getByLabel("Quyền lợi", { exact: true }).isDisabled(),
    true,
  );
  await page.keyboard.press("Escape");
  assert.equal(await dialog.count(), 1);
  assert.ok(releaseJob);
  releaseJob();
  await dialog.waitFor({ state: "hidden" });
  await page.getByRole("heading", { name: job.title, exact: true }).waitFor();
  await login("an@gmail.com");
  await page.goto(`${base}/jobs/904`);
  await page
    .getByRole("button", { name: "Ứng tuyển ngay", exact: true })
    .click();
  await page.getByLabel("Chọn hồ sơ", { exact: true }).waitFor();
  await page
    .getByLabel("Lời nhắn cho nhà tuyển dụng", { exact: true })
    .fill("Kinh nghiệm React phù hợp với vị trí.");
  await page
    .getByRole("button", { name: "Xác nhận ứng tuyển", exact: true })
    .click();
  await page
    .getByRole("status")
    .filter({ hasText: "Ứng tuyển thành công." })
    .waitFor();
  await page.goto(`${base}/dashboard?tab=applications`);
  await page.locator(".cp-application-card").waitFor();
  assert.equal(applications[0].status, "NEW");
  assert.ok(
    (await page.locator(".cp-evidence").innerText()).includes("Chờ duyệt"),
  );
  await login("nam@trucha.local");
  await page.goto(`${base}/dashboard?tab=applications`);
  await page
    .getByRole("button", { name: "Cập nhật hồ sơ", exact: true })
    .click();
  const update = page.getByRole("dialog", {
    name: "Cập nhật hồ sơ ứng tuyển",
    exact: true,
  });
  assert.deepEqual(
    await update
      .getByLabel("Trạng thái", { exact: true })
      .locator("option")
      .evaluateAll((items) => items.map((item) => item.value)),
    ["", "VIEWED"],
  );
  await update.getByLabel("Trạng thái", { exact: true }).selectOption("VIEWED");
  await update
    .getByRole("button", { name: "Lưu cập nhật", exact: true })
    .click();
  await update.waitFor({ state: "hidden" });
  await page
    .getByRole("button", { name: "Cập nhật hồ sơ", exact: true })
    .click();
  await update
    .getByLabel("Trạng thái", { exact: true })
    .selectOption("INTERVIEW");
  await update
    .getByLabel("Ghi chú", { exact: true })
    .fill(
      "Chuẩn bị giới thiệu dự án React. Xác nhận thời gian với nhà tuyển dụng.",
    );
  mode = "status-held";
  await update
    .getByRole("button", { name: "Lưu cập nhật", exact: true })
    .evaluate((button) => {
      button.click();
      button.click();
    });
  await page.waitForFunction(() =>
    document
      .querySelector(
        '[aria-label="Cập nhật hồ sơ ứng tuyển"] input, [aria-label="Cập nhật hồ sơ ứng tuyển"] select',
      )
      ?.matches(":disabled"),
  );
  assert.equal(
    writes.filter((item) =>
      item.startsWith("PATCH /api/employer/applications/"),
    ).length,
    2,
  );
  assert.ok(releaseStatus);
  releaseStatus();
  await update.waitFor({ state: "hidden" });
  await page.getByRole("link", { name: "Xem hồ sơ", exact: true }).click();
  await page.locator('.resume-pdf-canvas[data-rendered="true"]').waitFor();
  await login("an@gmail.com");
  await page.goto(`${base}/dashboard?tab=applications`);
  await page.locator(".cp-application-card").waitFor();
  assert.ok(
    (await page.locator(".cp-evidence").innerText()).includes("Phỏng vấn"),
  );
  assert.ok(
    (await page.locator(".cp-note").innerText()).includes("dự án React"),
  );
  await page.goto(`${base}/dashboard?tab=notifications`);
  await page.locator(".nbox-card").first().waitFor();
  assert.equal(await page.locator(".nbox-card").count(), 2);
  await page
    .getByRole("button", {
      name: "Đánh dấu thông báo #1003 đã đọc",
      exact: true,
    })
    .click();
  await page.waitForFunction(
    () => document.querySelector(".notification-count")?.textContent === "1",
  );
  await login("admin@gmail.com");
  await page.goto(`${base}/dashboard?tab=users`);
  await page.locator(".management-row").first().waitFor();
  await page.getByLabel("Tìm người dùng", { exact: true }).fill("ung vien");
  assert.equal(await page.locator(".management-row").count(), 1);
  await page.getByRole("button", { name: "Khóa", exact: true }).click();
  await page.getByRole("button", { name: "Mở khóa", exact: true }).waitFor();
  assert.equal(users[0].status, "LOCKED");
  await page.screenshot({
    path: "test-artifacts/ui-audit/admin-users-desktop.png",
    fullPage: true,
  });
  await page.goto(`${base}/dashboard?tab=jobs`);
  await page.locator(".management-row").waitFor();
  await page.getByRole("button", { name: "Xóa tin", exact: true }).click();
  await page
    .getByRole("status")
    .filter({ hasText: "Tin đã có hồ sơ ứng tuyển." })
    .waitFor();
  assert.equal(jobs.length, 1);
  await page.getByRole("button", { name: "Đóng tin", exact: true }).click();
  await page.waitForFunction(() =>
    document.querySelector(".management-row")?.textContent.includes("Đã đóng"),
  );
  await page.goto(`${base}/dashboard?tab=skills`);
  await page.locator(".management-row").first().waitFor();
  await page.getByRole("button", { name: "Xóa", exact: true }).first().click();
  await page
    .getByRole("status")
    .filter({ hasText: "Danh mục đang được sử dụng" })
    .waitFor();
  await page.getByRole("button", { name: "Sửa", exact: true }).first().click();
  await page.getByRole("dialog", { name: "Danh mục", exact: true }).waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  );
  await page.screenshot({
    path: "test-artifacts/ui-audit/admin-mobile.png",
    fullPage: true,
  });
  await login("nam@trucha.local");
  await page.goto(`${base}/dashboard?tab=jobs`);
  await create.click();
  await page.getByLabel("Tiêu đề", { exact: true }).waitFor();
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  );
  await page.screenshot({
    path: "test-artifacts/ui-audit/job-editor-mobile.png",
  });
  await page.keyboard.press("Escape");
  assert.deepEqual(blocked, []);
  assert.deepEqual(errors, []);
  console.log(
    JSON.stringify({
      status: "PASS",
      scenarios: [
        "job wizard and live preview",
        "required/salary/deadline validation",
        "step changes preserve draft",
        "save failure and duplicate guard",
        "modal keyboard and pending close guard",
        "candidate applies with selected CV",
        "employer views and advances permitted stages",
        "protected PDF view",
        "candidate receives status/note/notifications",
        "header unread sync",
        "admin search and lock",
        "delete conflict and close",
        "catalogue conflict and modal",
        "mobile",
      ],
      mockWrites: writes.length,
      databaseWrites: 0,
    }),
  );
} catch (error) {
  if (auditPage) {
    await auditPage.screenshot({
      path: "test-artifacts/ui-audit/failure.png",
      fullPage: true,
    });
    console.log((await auditPage.locator("body").innerText()).slice(0, 3000));
  }
  throw error;
} finally {
  await browser.close();
}
