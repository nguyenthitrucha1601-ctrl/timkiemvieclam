import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";

const base = process.env.WEB_BASE || "http://localhost:5174";
const wrap = (data) => ({ success: true, message: "OK", data, errorCode: null });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true,
});
try {
  await mkdir("test-artifacts/job-preview", { recursive: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const jobs = (await (await context.request.get(`${base}/api/jobs`)).json()).data.items;
  const job = jobs[0];
  assert.ok(job, "A public job is required for the preview checks");
  const page = await context.newPage(), errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const preview = page.locator(".public-job-preview-modal");
  const card = page.locator(".jobs-card-v2").filter({ has: page.locator(`.jobs-card-title a[href='/jobs/${job.id}']`) }).first();

  await page.goto(base);
  await card.waitFor();
  for (const selector of [".jobs-card-logo-wrap", ".jobs-card-title a", ".jobs-card-detail-btn"]) {
    const trigger = card.locator(selector);
    await trigger.scrollIntoViewIfNeeded();
    const url = page.url(), scroll = await page.evaluate(() => scrollY);
    await trigger.click();
    await preview.locator(".jd-hero").waitFor();
    assert.equal(page.url(), url);
    assert.equal(context.pages().length, 1);
    assert.equal(await preview.locator("iframe, .jd-sidebar, .jd-section-nav").count(), 0);
    await page.keyboard.press("Escape");
    await preview.waitFor({ state: "hidden" });
    assert.equal(await trigger.evaluate((node) => node === document.activeElement), true);
    assert.ok(Math.abs(await page.evaluate(() => scrollY) - scroll) <= 1);
    assert.notEqual(await page.evaluate(() => document.body.style.overflow), "hidden");
  }
  console.log("PASS logo/title/detail links open a dialog, preserve URL/scroll and restore focus");

  await card.locator(".jobs-card-title a").focus();
  await page.keyboard.press("Enter");
  await preview.locator(".jd-hero").waitFor();
  for (const width of [1440, 1050, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    assert.equal(await preview.evaluate((node) => node.scrollWidth > node.clientWidth + 1), false, `Preview overflow at ${width}px`);
    assert.equal(await preview.evaluate((node) => { const rect = node.getBoundingClientRect(); return rect.left >= 0 && rect.right <= innerWidth; }), true);
    if (width === 1440 || width === 390) await page.screenshot({ path: `test-artifacts/job-preview/dialog-${width}.png` });
  }
  await preview.getByRole("button", { name: "Đóng cửa sổ", exact: true }).click();
  await preview.waitFor({ state: "hidden" });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`${base}/jobs?keyword=${encodeURIComponent(job.title)}`);
  const filteredUrl = page.url();
  await card.locator(".jobs-card-detail-btn").click();
  await preview.locator(".jd-hero").waitFor();
  assert.equal(page.url(), filteredUrl);
  await preview.getByRole("button", { name: "Đóng", exact: true }).click();
  await preview.waitFor({ state: "hidden" });
  console.log("PASS keyboard opening, mobile layouts and search query preservation");

  await page.route(`**/api/jobs/${job.id}`, (route) => route.fulfill({ status: 404, json: { success: false, message: "Tin không còn hiển thị.", data: null, errorCode: "NOT_FOUND" } }));
  await card.locator(".jobs-card-detail-btn").click();
  await preview.getByRole("alert").waitFor();
  assert.equal(page.url(), filteredUrl);
  await page.keyboard.press("Escape");
  await preview.waitFor({ state: "hidden" });
  await page.unroute(`**/api/jobs/${job.id}`);
  await page.goto(`${base}/jobs/${job.id}`);
  await page.locator(".job-profile:not(.job-profile-preview) .jd-hero").waitFor();
  assert.equal(await preview.count(), 0);
  const related = page.locator(".jd-related .jobs-card-detail-btn").first();
  if (await related.count()) {
    const originalUrl = page.url();
    const href = await related.getAttribute("href");
    await related.click();
    await preview.locator(".jd-hero").waitFor();
    assert.equal(page.url(), originalUrl);
    assert.equal(await preview.locator(".jd-company-link").count(), 1);
    assert.ok(href.startsWith("/jobs/"));
    await page.keyboard.press("Escape");
  }
  console.log("PASS unavailable-job handling and direct job URLs remain supported");

  assert.equal((await context.request.post(`${base}/api/auth/login`, { data: { email: "an@gmail.com", password: "123456" } })).status(), 200);
  let bookmarked = false, applicationCount = 0, release, failApplication = true;
  const bookmarkMethods = [];
  await page.route("**/api/**", async (route) => {
    const request = route.request(), path = new URL(request.url()).pathname, method = request.method();
    if (path === "/api/candidate/bookmarks" && method === "GET") return route.fulfill({ json: wrap(bookmarked ? [job] : []) });
    if (path === "/api/candidate/resumes" && method === "GET") return route.fulfill({ json: wrap([{ id: 999001, title: "CV kiểm thử", status: "PUBLIC" }]) });
    if (path === `/api/candidate/bookmarks/${job.id}` && ["POST", "DELETE"].includes(method)) {
      bookmarkMethods.push(method);
      bookmarked = method === "POST";
      return route.fulfill({ json: wrap({}) });
    }
    if (path === "/api/candidate/applications" && method === "POST") {
      applicationCount++;
      assert.equal(request.postDataJSON().jobId, job.id);
      if (failApplication) {
        await new Promise((resolve) => { release = resolve; });
        failApplication = false;
        return route.fulfill({ status: 500, json: { success: false, message: "Lỗi thử nghiệm, vui lòng gửi lại.", data: null, errorCode: "TEST" } });
      }
      return route.fulfill({ json: wrap({ id: 999002 }) });
    }
    assert.equal(method, "GET", `Unexpected real write: ${method} ${path}`);
    return route.continue();
  });
  await page.goto(base);
  await card.locator(".jobs-card-detail-btn").click();
  await preview.locator(".jd-hero").waitFor();
  await preview.getByRole("button", { name: "Lưu tin", exact: true }).click();
  await preview.getByRole("button", { name: "Đã lưu tin", exact: true }).waitFor();
  assert.equal(await card.locator(".jobs-card-save-btn").getAttribute("aria-pressed"), "true");
  await page.keyboard.press("Escape");
  await preview.waitFor({ state: "hidden" });
  await card.locator(".jobs-card-save-btn").click();
  await page.waitForFunction(() => document.querySelector('.jobs-card-v2 .jobs-card-save-btn')?.getAttribute('aria-pressed') === 'false');
  assert.deepEqual(bookmarkMethods, ["POST", "DELETE"]);
  console.log("PASS bookmark changes in the dialog stay synchronized with the underlying card; writes mocked");

  await card.locator(".jobs-card-detail-btn").click();
  await preview.locator(".jd-hero").waitFor();
  const candidateUrl = page.url();
  await preview.getByRole("button", { name: "Ứng tuyển ngay", exact: true }).click();
  const application = preview.locator(".jd-apply-modal");
  await application.locator("#jd-resume-select").waitFor();
  await page.keyboard.press("Escape");
  await application.waitFor({ state: "hidden" });
  assert.equal(await preview.isVisible(), true);
  await preview.getByRole("button", { name: "Ứng tuyển ngay", exact: true }).click();
  await application.locator("#jd-apply-message").fill("Nội dung kiểm thử cần được giữ khi gửi lỗi.");
  await application.getByRole("button", { name: "Xác nhận ứng tuyển", exact: true }).evaluate((node) => { node.click(); node.click(); });
  await application.getByRole("button", { name: "Đang gửi hồ sơ…" }).waitFor();
  await page.keyboard.press("Escape");
  assert.equal(await application.isVisible(), true);
  assert.equal(await preview.isVisible(), true);
  assert.equal(applicationCount, 1);
  assert.ok(release);
  release();
  await application.getByRole("alert").waitFor();
  assert.equal(await application.locator("#jd-apply-message").inputValue(), "Nội dung kiểm thử cần được giữ khi gửi lỗi.");
  await application.getByRole("button", { name: "Xác nhận ứng tuyển", exact: true }).click();
  await application.waitFor({ state: "hidden" });
  await preview.locator(".jd-submit-success").waitFor();
  assert.equal(applicationCount, 2);
  assert.equal(page.url(), candidateUrl);
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (text) => { window.previewSharedUrl = text; } } });
  });
  await preview.locator(".jd-share").click();
  assert.equal(await page.evaluate(() => window.previewSharedUrl), `${base}/jobs/${job.id}`);
  await page.keyboard.press("Escape");
  await preview.waitFor({ state: "hidden" });
  assert.deepEqual(errors, []);
  console.log("PASS nested application dialog, pending guard, retry, success and correct share link; no business data written");
} finally {
  await browser.close();
}
