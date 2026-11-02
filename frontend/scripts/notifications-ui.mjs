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
  await mkdir("test-artifacts/notifications", { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage(),
    errors = [],
    blocked = [],
    writes = [];
  let rows = [
    [601, "UngTuyen", false, "Hồ sơ ứng tuyển của bạn đã được xem."],
    [
      602,
      "PhongVan",
      false,
      "Bạn đã được mời phỏng vấn. Hãy xác nhận thông tin với nhà tuyển dụng.",
    ],
    [603, "TuyenDung", true, "Có cơ hội tuyển dụng mới để bạn tham khảo."],
    [
      604,
      "HeThong",
      true,
      '<img src=x onerror="window.fixtureXss=true"> Nội dung hệ thống.',
    ],
    [605, "TaiKhoan", false, "Vui lòng kiểm tra thông tin tài khoản của bạn."],
    [606, "Bảo trì", 1, "Thông tin cập nhật dịch vụ."],
    [
      607,
      "UngTuyen",
      false,
      "Cập nhật hồ sơ tại Đà Nẵng. " + "Dự án chuyên môn của bạn. ".repeat(12),
    ],
    [608, null, false, "Thông báo dành cho tài khoản của bạn."],
    [609, "UngTuyen", true, "Đã nhận hồ sơ ứng tuyển."],
  ].map(([id, title, seen, body], index) => ({
    id,
    title,
    seen,
    body,
    created_at:
      index === 8
        ? null
        : `2026-10-${String(13 - index).padStart(2, "0")}T09:30:00`,
  }));
  let mode = "failure",
    listFailure = false,
    releaseRead;
  const seen = (item) => item.seen === true || item.seen === 1;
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
  page.on("pageerror", (error) => errors.push(error.message));
  // Every API mutation is guarded. Notification writes are fixtures in browser
  // memory; only login/logout reach the real in-memory session service.
  await context.route("**/api/**", async (route) => {
    const request = route.request(),
      method = request.method(),
      path = new URL(request.url()).pathname;
    if (path === "/api/notifications/count" && method === "GET")
      return route.fulfill({
        json: envelope({ unread: rows.filter((item) => !seen(item)).length }),
      });
    if (path === "/api/notifications" && method === "GET")
      return listFailure
        ? route.fulfill({
            status: 503,
            json: failure("Không thể tải hộp thư lúc này."),
          })
        : route.fulfill({ json: envelope(rows) });
    if (/^\/api\/notifications\/\d+\/seen$/.test(path) && method === "PATCH") {
      const id = Number(path.split("/")[3]);
      writes.push(id);
      if (mode === "failure" || (mode === "partial" && id === 605))
        return route.fulfill({
          status: 503,
          json: failure("Cập nhật chưa thành công."),
        });
      if (mode === "held")
        await new Promise((resolve) => {
          releaseRead = resolve;
        });
      rows = rows.map((item) =>
        item.id === id ? { ...item, seen: true } : item,
      );
      return route.fulfill({ json: envelope({ message: "Đã đọc." }) });
    }
    if (
      method === "GET" ||
      ["/api/auth/login", "/api/auth/logout"].includes(path)
    )
      return route.continue();
    blocked.push(`${method} ${path}`);
    return route.abort("blockedbyclient");
  });
  async function login(email) {
    const response = await context.request.post(`${base}/api/auth/login`, {
      data: { email, password: "123456" },
    });
    assert.equal(response.status(), 200);
  }
  async function ready() {
    await page.goto(`${base}/dashboard?tab=notifications`);
    await page.locator(".nbox-results").waitFor();
  }
  await login("an@gmail.com");
  await ready();
  assert.deepEqual(await page.locator(".nbox-stats strong").allTextContents(), [
    "9",
    "5",
    "4",
    "3",
  ]);
  assert.equal(await page.locator(".notification-count").textContent(), "5");
  assert.equal(
    await page
      .getByRole("progressbar", { name: "Tỷ lệ thông báo đã đọc" })
      .getAttribute("aria-valuenow"),
    "44",
  );
  assert.equal(await page.locator(".nbox-card").count(), 6);
  assert.equal(
    await page.locator(".nbox-guide").getByRole("link").getAttribute("href"),
    "/dashboard?tab=applications",
  );
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: "test-artifacts/notifications/desktop.png",
    fullPage: true,
  });
  assert.equal(await page.locator(".nbox-body img").count(), 0);
  assert.equal(await page.evaluate(() => Boolean(window.fixtureXss)), false);
  const tabs = page.locator(".nbox-tabs");
  await tabs.getByRole("button", { name: /^Chưa đọc/ }).click();
  assert.equal(await page.locator(".nbox-card").count(), 5);
  await tabs.getByRole("button", { name: /^Đã đọc/ }).click();
  assert.equal(await page.locator(".nbox-card").count(), 4);
  await tabs.getByRole("button", { name: /^Tất cả/ }).click();
  await page.getByLabel("Tìm thông báo", { exact: true }).fill("da nang");
  assert.equal(await page.locator(".nbox-card").count(), 1);
  await page
    .getByRole("button", { name: "Xóa từ khóa thông báo", exact: true })
    .click();
  await page
    .getByLabel("Loại thông báo", { exact: true })
    .selectOption("PhongVan");
  assert.equal(await page.locator(".nbox-card").count(), 1);
  assert.equal(
    await page.locator(".nbox-item-actions a").getAttribute("href"),
    "/dashboard?tab=applications",
  );
  await page.getByLabel("Loại thông báo", { exact: true }).selectOption("");
  await page
    .getByLabel("Sắp xếp thông báo", { exact: true })
    .selectOption("oldest");
  assert.equal(
    await page.locator(".nbox-card").first().getAttribute("aria-label"),
    "Thông báo #609",
  );
  assert.ok(
    (await page.locator(".nbox-card").first().innerText()).includes(
      "Chưa cập nhật thời gian",
    ),
  );
  await page
    .getByRole("button", { name: "Trang thông báo tiếp", exact: true })
    .click();
  assert.equal(await page.locator(".nbox-card").count(), 3);
  await page
    .getByRole("button", { name: "Trang thông báo trước", exact: true })
    .click();
  await page
    .getByLabel("Tìm thông báo", { exact: true })
    .fill("missing keyword");
  await page
    .getByRole("heading", { name: "Không có thông báo phù hợp", exact: true })
    .waitFor();
  await page
    .locator(".nbox-empty")
    .getByRole("button", { name: "Xóa bộ lọc", exact: true })
    .click();
  assert.deepEqual(
    writes,
    [],
    "Reading, filtering and searching must not mark notifications read.",
  );

  await tabs.getByRole("button", { name: /^Chưa đọc/ }).click();
  const mark = page.getByRole("button", {
    name: "Đánh dấu thông báo #601 đã đọc",
    exact: true,
  });
  await mark.click();
  await page
    .getByRole("alert")
    .filter({ hasText: "Cập nhật chưa thành công." })
    .waitFor();
  assert.equal(rows.find((item) => item.id === 601).seen, false);
  assert.equal(await page.locator(".notification-count").textContent(), "5");
  mode = "held";
  await mark.evaluate((button) => {
    button.click();
    button.click();
  });
  await page
    .getByRole("button", { name: "Làm mới thông báo", exact: true })
    .waitFor();
  await page.waitForFunction(() =>
    document
      .querySelector(".nbox-mark-read")
      ?.textContent.includes("Đang cập nhật"),
  );
  assert.equal(writes.length, 2);
  assert.equal(
    await page
      .getByRole("button", { name: "Làm mới thông báo", exact: true })
      .isDisabled(),
    true,
  );
  assert.ok(releaseRead);
  releaseRead();
  await page.waitForFunction(
    () => document.querySelector(".notification-count")?.textContent === "4",
  );
  assert.equal(await page.locator(".nbox-card").count(), 4);
  await page.waitForFunction(() =>
    document.activeElement?.textContent.startsWith("Chưa đọc"),
  );
  assert.equal(await mark.count(), 0);
  await page.getByLabel("Tìm thông báo", { exact: true }).fill("phỏng vấn");
  mode = "partial";
  await page
    .getByRole("button", { name: "Đánh dấu tất cả đã đọc", exact: true })
    .click();
  await page
    .getByRole("alert")
    .filter({ hasText: "Đã đánh dấu 1 thông báo đã đọc." })
    .waitFor();
  await page.waitForFunction(
    () => document.querySelector(".notification-count")?.textContent === "3",
  );
  assert.equal(rows.find((item) => item.id === 602).seen, true);
  assert.equal(rows.find((item) => item.id === 605).seen, false);
  assert.equal(rows.find((item) => item.id === 607).seen, false);
  assert.deepEqual(writes, [601, 601, 602, 605]);
  mode = "success";
  await page
    .getByRole("button", { name: "Đánh dấu tất cả đã đọc", exact: true })
    .click();
  await page.waitForFunction(
    () => document.querySelectorAll(".notification-count").length === 0,
  );
  assert.ok(rows.every(seen));
  assert.deepEqual(writes, [601, 601, 602, 605, 605, 607, 608]);
  assert.equal(
    await page
      .getByRole("button", { name: "Đánh dấu tất cả đã đọc", exact: true })
      .isDisabled(),
    true,
  );
  assert.equal(
    await page.getByRole("progressbar").getAttribute("aria-valuenow"),
    "100",
  );
  await page
    .locator(".nbox-empty")
    .getByRole("button", { name: "Xóa bộ lọc", exact: true })
    .click();
  listFailure = true;
  await page
    .getByRole("button", { name: "Làm mới thông báo", exact: true })
    .click();
  await page
    .getByRole("alert")
    .filter({ hasText: "Không thể tải hộp thư lúc này." })
    .waitFor();
  assert.equal(await page.locator(".nbox-card").count(), 0);
  listFailure = false;
  await page.getByRole("button", { name: "Thử lại", exact: true }).click();
  await page.locator(".nbox-card").first().waitFor();
  await page.setViewportSize({ width: 900, height: 1000 });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  );
  await page.screenshot({
    path: "test-artifacts/notifications/mobile.png",
    fullPage: true,
  });
  await page.getByLabel("Tìm thông báo", { exact: true }).focus();
  await page.keyboard.press("Tab");
  assert.equal(
    await page
      .getByLabel("Loại thông báo", { exact: true })
      .evaluate((element) => element === document.activeElement),
    true,
  );
  rows = [
    {
      id: 701,
      title: "UngTuyen",
      body: "Có ứng viên mới ứng tuyển.",
      seen: false,
      created_at: "2026-10-13T10:00:00",
    },
  ];
  await login("nam@trucha.local");
  await ready();
  assert.equal(
    await page.locator(".nbox-item-actions a").textContent(),
    "Xem danh sách ứng viên",
  );
  assert.equal(
    await page.locator(".nbox-quick-links a").first().getAttribute("href"),
    "/dashboard?tab=applications",
  );
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({
    path: "test-artifacts/notifications/employer.png",
    fullPage: true,
  });
  rows = [];
  await login("admin@gmail.com");
  await ready();
  await page
    .getByRole("heading", { name: "Chưa có thông báo", exact: true })
    .waitFor();
  assert.deepEqual(await page.locator(".nbox-stats strong").allTextContents(), [
    "0",
    "0",
    "0",
    "0",
  ]);
  assert.equal(await page.getByRole("progressbar").count(), 0);
  assert.equal(
    await page.locator(".nbox-empty a").getAttribute("href"),
    "/dashboard?tab=overview",
  );
  assert.deepEqual(blocked, []);
  assert.deepEqual(errors, []);
  console.log(
    JSON.stringify({
      status: "PASS",
      scenarios: [
        "reference layout and metrics",
        "read status filters",
        "normalized search",
        "type filter and contextual links",
        "sort and pagination",
        "unknown type and missing timestamp",
        "plain text body",
        "read-only navigation",
        "single read failure preserves state",
        "single read duplicate guard and header sync",
        "unread focus restore",
        "bulk partial failure",
        "bulk reads all unread despite filters",
        "load failure and retry",
        "tablet/mobile/keyboard",
        "employer links and admin empty inbox",
      ],
      mockWrites: writes.length,
      databaseWrites: 0,
    }),
  );
} finally {
  await browser.close();
}
