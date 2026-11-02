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
try {
  await mkdir("test-artifacts/candidate-pages", { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage(),
    errors = [],
    blocked = [],
    deletes = [];
  const envelope = (data) => ({
    success: true,
    message: "Thành công.",
    data,
    errorCode: null,
  });
  const failure = (message) => ({
    success: false,
    message,
    data: null,
    errorCode: "TEST_ERROR",
  });
  let applications = [
    "NEW",
    "VIEWED",
    "INTERVIEW",
    "HIRED",
    "REJECTED",
    "NEW",
    "VIEWED",
  ].map((status, index) => ({
    id: 501 + index,
    job_id: index < 2 ? 2 : 100 + index,
    resume_id: 901 + index,
    job_title:
      index < 2
        ? "Lập trình viên Frontend"
        : [
            "",
            "",
            "Kỹ sư kiểm thử",
            "Chuyên viên dữ liệu",
            "Nhân viên Marketing",
            "Chuyên viên thiết kế",
            "Data Analyst",
          ][index],
    company_id: 1,
    company_name: index < 2 ? "Công ty Ánh Dương" : "Công ty Công nghệ Xanh",
    resume_title: `Hồ sơ chuyên môn ${index + 1}`,
    file_path: index % 2 ? null : "fixture.pdf",
    created_at: `2026-10-${String(13 - index).padStart(2, "0")}T09:00:00`,
    status,
    job_availability: [
      "OPEN",
      "OPEN",
      "OPEN",
      "CLOSED",
      "EXPIRED",
      "UNAVAILABLE",
      "CLOSED",
    ][index],
    location: "TP. Hồ Chí Minh",
    district: "Quận 7",
    work_type: "Toan thoi gian",
    salary_min: 20000000,
    salary_max: 35000000,
    expires_at: "2026-10-20",
    note:
      index === 4
        ? '<img src=x onerror="window.fixtureXss=true">'
        : index === 2
          ? "Chuẩn bị giới thiệu dự án và kinh nghiệm kiểm thử."
          : "",
  }));
  let saved = [
    [
      1001,
      "Lập trình viên Frontend",
      "OPEN",
      "TP. Hồ Chí Minh",
      "2026-10-14",
      35,
    ],
    [1002, "Chuyên viên thiết kế UX", "OPEN", "Hà Nội", "2026-11-02", 50],
    [
      1003,
      "Nhân viên Marketing",
      "EXPIRED",
      "TP. Hồ Chí Minh",
      "2026-10-01",
      80,
    ],
    [1004, "Backend Developer", "CLOSED", "Đà Nẵng", "2026-11-20", 100],
    [1005, "Chuyên viên vận hành", "UNAVAILABLE", "Hà Nội", "2026-10-25", 0],
    [1006, "Kỹ sư dữ liệu", "OPEN", "TP. Hồ Chí Minh", "2026-10-20", 40],
    [1007, "Chuyên viên QA", "OPEN", "Đà Nẵng", "2026-10-22", 30],
    [
      1008,
      "Chuyên viên kinh doanh",
      "EXPIRED",
      "TP. Hồ Chí Minh",
      "2026-10-08",
      20,
    ],
  ].map(([id, title, availability, location, expires_at, salary], index) => ({
    id,
    title,
    availability,
    location,
    expires_at,
    saved_at: `2026-10-${String(13 - index).padStart(2, "0")}T10:00:00`,
    salary_min: salary ? salary * 500000 : null,
    salary_max: salary ? salary * 1000000 : null,
    company_id: 1,
    company_name: "Công ty Công nghệ Xanh",
    district: "Trung tâm",
    category: "Công nghệ thông tin",
    level: "Nhân viên",
    work_type: "Toan thoi gian",
    description:
      "Tham gia xây dựng sản phẩm, phối hợp với đội ngũ chuyên môn và cải thiện trải nghiệm của người dùng.",
  }));
  let applicationsFail = false,
    savedFail = false,
    removeMode = "failure",
    releaseRemove;
  page.on("pageerror", (error) => errors.push(error.message));
  // ALL database mutations are intercepted. Only login/logout reach the real memory session service.
  await context.route("**/api/**", async (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      path = url.pathname,
      method = request.method();
    if (path === "/api/candidate/applications" && method === "GET")
      return applicationsFail
        ? route.fulfill({
            status: 503,
            json: failure("Không tải được đơn ứng tuyển."),
          })
        : route.fulfill({ json: envelope(applications) });
    if (path === "/api/candidate/bookmarks" && method === "GET") {
      if (url.searchParams.get("includeUnavailable") !== "true")
        return route.fulfill({
          json: envelope(saved.filter((job) => job.availability === "OPEN")),
        });
      return savedFail
        ? route.fulfill({
            status: 503,
            json: failure("Không tải được việc đã lưu."),
          })
        : route.fulfill({ json: envelope(saved) });
    }
    if (
      /^\/api\/candidate\/bookmarks\/\d+$/.test(path) &&
      method === "DELETE"
    ) {
      deletes.push(Number(path.split("/").at(-1)));
      if (removeMode === "failure")
        return route.fulfill({
          status: 503,
          json: failure("Bỏ lưu chưa thành công."),
        });
      if (removeMode === "held")
        await new Promise((resolve) => {
          releaseRemove = resolve;
        });
      saved = saved.filter((job) => job.id !== deletes.at(-1));
      return route.fulfill({ json: envelope({ message: "Đã bỏ lưu." }) });
    }
    if (
      method === "GET" ||
      ["/api/auth/login", "/api/auth/logout"].includes(path)
    )
      return route.continue();
    blocked.push(`${method} ${path}`);
    return route.abort("blockedbyclient");
  });
  const login = await context.request.post(`${base}/api/auth/login`, {
    data: { email: "an@gmail.com", password: "123456" },
  });
  assert.equal(login.status(), 200);
  await page.goto(`${base}/dashboard?tab=applications`);
  await page.locator(".cp-application-card").first().waitFor();
  assert.deepEqual(await page.locator(".cp-metric strong").allTextContents(), [
    "7",
    "4",
    "1",
    "2",
  ]);
  assert.equal(await page.locator(".cp-application-card").count(), 6);
  assert.equal(
    await page
      .getByRole("heading", { name: "Lập trình viên Frontend", exact: true })
      .count(),
    3,
  );
  assert.ok(
    (await page.locator(".cp-application-detail").innerText()).includes(
      "Hiện tại: Chờ duyệt",
    ),
  );
  assert.equal(
    await page
      .locator(".cp-application-detail")
      .getByRole("link", { name: "Xem tin tuyển dụng", exact: true })
      .getAttribute("href"),
    "/jobs/2",
  );
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: "test-artifacts/candidate-pages/applications-desktop.png",
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Xem chi tiết đơn #502", exact: true })
    .click();
  assert.equal(
    await page.locator(".cp-resume-link a").getAttribute("href"),
    "/resumes/902",
  );
  assert.ok(
    (await page.locator(".cp-evidence").innerText()).includes(
      "Hiện tại: Đã xem",
    ),
  );
  assert.ok(
    (await page.locator(".cp-next-step").innerText()).includes(
      "Chuẩn bị phần giới thiệu bản thân",
    ),
  );
  const statuses = page.locator(".cp-status-filters");
  for (const [label, expected, guidance] of [
    ["Phỏng vấn", 1, "xác nhận thời gian"],
    ["Trúng tuyển", 1, "điều kiện nhận việc"],
    ["Từ chối", 1, "tiếp tục tìm vị trí phù hợp"],
  ]) {
    await statuses
      .getByRole("button", { name: new RegExp(`^${label}`) })
      .click();
    assert.equal(await page.locator(".cp-application-card").count(), expected);
    assert.ok(
      (await page.locator(".cp-next-step").innerText()).includes(guidance),
    );
  }
  assert.equal(await page.locator(".cp-note img").count(), 0);
  assert.ok(
    (await page.locator(".cp-note").innerText()).includes("<img src=x"),
  );
  assert.equal(await page.evaluate(() => Boolean(window.fixtureXss)), false);
  assert.equal(
    await page
      .locator(".cp-application-detail")
      .getByRole("link", { name: "Xem tin tuyển dụng", exact: true })
      .count(),
    0,
  );
  assert.ok(
    (await page.locator(".cp-unavailable-note").innerText()).includes(
      "đã hết hạn",
    ),
  );
  await statuses.getByRole("button", { name: /^Tất cả/ }).click();
  await page.getByLabel("Tìm đơn ứng tuyển", { exact: true }).fill("anh duong");
  assert.equal(await page.locator(".cp-application-card").count(), 2);
  await page
    .getByLabel("Tìm đơn ứng tuyển", { exact: true })
    .fill("Hồ sơ chuyên môn 7");
  assert.equal(await page.locator(".cp-application-card").count(), 1);
  await page
    .getByLabel("Tìm đơn ứng tuyển", { exact: true })
    .fill("missing keyword");
  await page
    .getByRole("heading", { name: "Không có kết quả phù hợp", exact: true })
    .waitFor();
  assert.equal(await page.locator(".cp-application-detail").count(), 0);
  await page
    .locator(".cp-empty")
    .getByRole("button", { name: "Xóa bộ lọc", exact: true })
    .click();
  await page
    .getByLabel("Sắp xếp đơn ứng tuyển", { exact: true })
    .selectOption("oldest");
  assert.ok(
    (await page.locator(".cp-application-card").first().innerText()).includes(
      "Đơn #507",
    ),
  );
  await page
    .getByRole("button", { name: "Trang kết quả tiếp", exact: true })
    .click();
  assert.equal(await page.locator(".cp-application-card").count(), 1);
  assert.ok(
    (await page.locator(".cp-application-card").innerText()).includes(
      "Đơn #501",
    ),
  );
  applicationsFail = true;
  await page
    .getByRole("button", { name: "Làm mới đơn ứng tuyển", exact: true })
    .click();
  await page
    .getByRole("alert")
    .filter({ hasText: "Không tải được đơn ứng tuyển." })
    .waitFor();
  applicationsFail = false;
  await page
    .locator(".cp-load-error")
    .getByRole("button", { name: "Thử lại", exact: true })
    .click();
  await page.locator(".cp-application-card").waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${base}/dashboard?tab=applications`);
  await page.locator(".cp-application-card").first().waitFor();
  await page
    .getByRole("button", { name: "Xem chi tiết đơn #503", exact: true })
    .click();
  assert.ok(
    (await page.locator(".cp-application-detail").innerText()).includes(
      "Hiện tại: Phỏng vấn",
    ),
  );
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  );
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.waitForFunction(() => window.scrollY === 0);
  await page.screenshot({
    path: "test-artifacts/candidate-pages/applications-mobile.png",
    fullPage: true,
  });
  applications = [];
  await page.reload();
  await page
    .getByRole("heading", { name: "Cơ hội tiếp theo đang chờ bạn" })
    .waitFor();

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`${base}/dashboard?tab=saved`);
  await page.locator(".cp-saved-card").first().waitFor();
  assert.deepEqual(
    await page.locator(".cp-saved-summary strong").allTextContents(),
    ["8", "4"],
  );
  await page.screenshot({
    path: "test-artifacts/candidate-pages/saved-desktop.png",
    fullPage: true,
  });
  await page
    .locator(".cp-status-filters")
    .getByRole("button", { name: /^Không còn nhận hồ sơ/ })
    .click();
  assert.equal(await page.locator(".cp-saved-card").count(), 4);
  assert.equal(
    await page
      .getByRole("link", { name: "Xem & ứng tuyển", exact: true })
      .count(),
    0,
  );
  assert.equal(
    await page
      .getByRole("link", { name: "Tìm việc tương tự", exact: true })
      .count(),
    4,
  );
  await page
    .locator(".cp-status-filters")
    .getByRole("button", { name: /^Đang tuyển/ })
    .click();
  await page
    .getByLabel("Địa điểm việc đã lưu", { exact: true })
    .selectOption("Hà Nội");
  assert.equal(await page.locator(".cp-saved-card").count(), 1);
  await page
    .getByLabel("Địa điểm việc đã lưu", { exact: true })
    .selectOption("");
  await page
    .getByLabel("Sắp xếp việc đã lưu", { exact: true })
    .selectOption("salary");
  assert.ok(
    (await page.locator(".cp-saved-card").first().innerText()).includes(
      "Chuyên viên thiết kế UX",
    ),
  );
  await page
    .getByLabel("Sắp xếp việc đã lưu", { exact: true })
    .selectOption("deadline");
  assert.ok(
    (await page.locator(".cp-saved-card").first().innerText()).includes(
      "Lập trình viên Frontend",
    ),
  );
  await page
    .locator(".cp-status-filters")
    .getByRole("button", { name: /^Tất cả/ })
    .click();
  await page.getByLabel("Tìm việc đã lưu", { exact: true }).fill("da nang");
  assert.equal(await page.locator(".cp-saved-card").count(), 2);
  await page
    .getByLabel("Tìm việc đã lưu", { exact: true })
    .fill("missing keyword");
  await page
    .getByRole("heading", { name: "Không có kết quả phù hợp" })
    .waitFor();
  await page
    .locator(".cp-empty")
    .getByRole("button", { name: "Xóa bộ lọc", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Trang kết quả tiếp", exact: true })
    .click();
  assert.equal(await page.locator(".cp-saved-card").count(), 2);
  await page
    .getByRole("button", { name: "Trang kết quả trước", exact: true })
    .click();
  const remove = page.getByRole("button", {
    name: "Bỏ lưu việc làm Lập trình viên Frontend",
    exact: true,
  });
  await remove.click();
  await page
    .getByRole("alert")
    .filter({ hasText: "Bỏ lưu chưa thành công." })
    .waitFor();
  assert.equal(saved.length, 8);
  assert.equal(await remove.count(), 1);
  removeMode = "held";
  await remove.evaluate((button) => {
    button.click();
    button.click();
  });
  await page.getByRole("status").filter({ hasText: "Đang bỏ lưu…" }).waitFor();
  assert.equal(deletes.length, 2);
  assert.equal(
    await page
      .getByRole("button", { name: "Làm mới việc đã lưu", exact: true })
      .isDisabled(),
    true,
  );
  assert.ok(releaseRemove);
  releaseRemove();
  await page.waitForFunction(
    () =>
      document.querySelector(".cp-saved-summary strong")?.textContent === "7",
  );
  assert.equal(await remove.count(), 0);
  assert.equal(saved.length, 7);
  removeMode = "success";
  // Expired saved jobs can be removed too; their public job page is not linked.
  await page
    .getByRole("button", {
      name: "Bỏ lưu việc làm Nhân viên Marketing",
      exact: true,
    })
    .click();
  await page.waitForFunction(
    () =>
      document.querySelector(".cp-saved-summary strong")?.textContent === "6",
  );
  savedFail = true;
  await page
    .getByRole("button", { name: "Làm mới việc đã lưu", exact: true })
    .click();
  await page
    .getByRole("alert")
    .filter({ hasText: "Không tải được việc đã lưu." })
    .waitFor();
  savedFail = false;
  await page
    .locator(".cp-load-error")
    .getByRole("button", { name: "Thử lại", exact: true })
    .click();
  await page.locator(".cp-saved-card").first().waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  );
  await page.screenshot({
    path: "test-artifacts/candidate-pages/saved-mobile.png",
    fullPage: true,
  });
  await page.getByLabel("Tìm việc đã lưu", { exact: true }).focus();
  await page.keyboard.press("Tab");
  assert.equal(
    await page
      .getByLabel("Địa điểm việc đã lưu", { exact: true })
      .evaluate((element) => element === document.activeElement),
    true,
  );
  saved = saved.filter((job) => job.id === 1002);
  await page.reload();
  await page.locator(".cp-saved-card").waitFor();
  await page
    .getByLabel("Địa điểm việc đã lưu", { exact: true })
    .selectOption("Hà Nội");
  await page
    .getByRole("button", {
      name: "Bỏ lưu việc làm Chuyên viên thiết kế UX",
      exact: true,
    })
    .click();
  await page
    .getByRole("heading", { name: "Không có kết quả phù hợp", exact: true })
    .waitFor();
  assert.equal(
    await page.getByLabel("Địa điểm việc đã lưu", { exact: true }).inputValue(),
    "Hà Nội",
  );
  await page
    .locator(".cp-empty")
    .getByRole("button", { name: "Xóa bộ lọc", exact: true })
    .click();
  await page
    .getByRole("heading", { name: "Lưu lại một cơ hội bạn thích" })
    .waitFor();
  assert.deepEqual(blocked, []);
  assert.deepEqual(errors, []);
  console.log(
    JSON.stringify({
      status: "PASS",
      scenarios: [
        "application metrics and distinct resumes",
        "status guidance",
        "note as plain text",
        "inactive job history",
        "normalized search",
        "sort and pagination",
        "application errors and empty list",
        "saved availability counts",
        "saved filters",
        "deadline and salary sorting",
        "remove failure preserves record",
        "remove duplicate guard",
        "remove expired job",
        "saved errors and empty list",
        "mobile and keyboard",
        "remove last city item keeps filter visible",
      ],
      mockDeletes: deletes.length,
      databaseWrites: 0,
    }),
  );
} finally {
  await browser.close();
}
