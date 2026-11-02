import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";

const base = process.env.WEB_BASE || "http://localhost:5174";
let jobId = Number(process.env.LEGACY13_JOB_ID || 0);
if (!jobId) {
  try {
    const listRes = await fetch(`${base}/api/jobs`);
    if (listRes.ok) {
      const listJson = await listRes.json();
      jobId = Number(listJson.data?.items?.[0]?.id || 2);
    }
  } catch {}
}
if (!jobId) jobId = 2;
if (!Number.isInteger(jobId) || jobId <= 0) throw new Error("LEGACY13_JOB_ID must be a positive integer");
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ||
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true,
});
try {
  await mkdir("test-artifacts/job-detail", { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await context.newPage();
  const errors = [],
    blocked = [],
    bookmarks = [],
    applications = [];
  let applicationMode = "duplicate";
  let releaseApply;
  const envelope = (data) => ({
    success: true,
    message: "Thành công.",
    data,
    errorCode: null,
  });
  page.on("pageerror", (error) => errors.push(error.message));
  // Guard every API mutation; only memory-only login/logout reach the real server.
  await page.route("**/api/**", async (route) => {
    const request = route.request(),
      method = request.method(),
      path = new URL(request.url()).pathname;
    if (path === "/api/candidate/bookmarks" && method === "GET")
      return route.fulfill({ json: envelope([]) });
    if (
      method === "GET" ||
      ["/api/auth/login", "/api/auth/logout"].includes(path)
    )
      return route.continue();
    if (
      path.startsWith("/api/candidate/bookmarks/") &&
      ["POST", "DELETE"].includes(method)
    ) {
      bookmarks.push(method);
      return route.fulfill({ json: envelope({ message: "Đã cập nhật." }) });
    }
    if (path === "/api/candidate/applications" && method === "POST") {
      applications.push(request.postDataJSON());
      if (applicationMode === "duplicate")
        return route.fulfill({
          status: 409,
          json: {
            success: false,
            message: "Dữ liệu đã tồn tại.",
            data: null,
            errorCode: "DUPLICATE_DATA",
          },
        });
      await new Promise((resolve) => {
        releaseApply = resolve;
      });
      return route.fulfill({
        json: envelope({ message: "Ứng tuyển thành công." }),
      });
    }
    blocked.push(`${method} ${path}`);
    await route.abort("blockedbyclient");
  });

  const jobResponse = await fetch(`${base}/api/jobs/${jobId}`);
  if (!jobResponse.ok) {
    throw new Error(`Job ${jobId} is not available at ${base}; seed an active UAT job or set LEGACY13_JOB_ID.`);
  }
  const jobEnvelope = await jobResponse.json();
  const job = jobEnvelope.data ?? jobEnvelope;
  const deadline = String(job.expires_at || "").split("-");
  const expectedDeadline = deadline.length === 3 ? `${deadline[2]}/${deadline[1]}/${deadline[0]}` : null;

  await page.goto(`${base}/jobs/${jobId}`, { waitUntil: "domcontentloaded" });
  await page
    .getByRole("heading", { name: String(job.title), exact: true })
    .waitFor();
  if (expectedDeadline) assert.ok((await page.locator(".jd-hero-salary").innerText()).includes(expectedDeadline));
  if (Array.isArray(job.skills)) assert.equal(await page.locator(".jd-skills a").count(), job.skills.length);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "test-artifacts/job-detail/desktop.png" });
  await page.getByRole("button", { name: "Chia sẻ", exact: true }).click();
  await page
    .getByRole("status")
    .filter({ hasText: "Đã sao chép liên kết việc làm." })
    .waitFor();
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    `${base}/jobs/${jobId}`,
  );
  await page
    .getByRole("button", { name: "Ứng tuyển ngay", exact: true })
    .click();
  await page.waitForURL("**/login");
  await page
    .getByRole("button", { name: "Đăng nhập nhanh demo", exact: true })
    .click();
  await page
    .locator("#demo-login-options")
    .getByRole("button", { name: "Ứng viên", exact: true })
    .click();
  await page.waitForURL(`**/jobs/${jobId}`);
  await page.getByRole("button", { name: "Lưu tin", exact: true }).click();
  await page.getByRole("button", { name: "Đã lưu tin", exact: true }).click();
  await page.getByRole("button", { name: "Lưu tin", exact: true }).waitFor();
  assert.deepEqual(bookmarks, ["POST", "DELETE"]);

  await page
    .getByRole("button", { name: "Ứng tuyển ngay", exact: true })
    .click();
  await page.getByRole("dialog", { name: "Ứng tuyển", exact: true }).waitFor();
  await page.getByLabel("Chọn hồ sơ", { exact: true }).waitFor();
  const selected = await page
    .getByLabel("Chọn hồ sơ", { exact: true })
    .inputValue();
  await page
    .getByLabel("Lời nhắn cho nhà tuyển dụng", { exact: true })
    .fill("Ứng tuyển kiểm thử giao diện");
  assert.equal(
    await page
      .getByLabel("Lời nhắn cho nhà tuyển dụng", { exact: true })
      .getAttribute("maxlength"),
    "450",
  );
  await page
    .getByRole("button", { name: "Xác nhận ứng tuyển", exact: true })
    .click();
  await page
    .getByRole("alert")
    .filter({ hasText: "Hồ sơ này đã ứng tuyển" })
    .waitFor();
  assert.deepEqual(applications[0], {
    jobId,
    resumeId: Number(selected),
    message: "Ứng tuyển kiểm thử giao diện",
  });
  applicationMode = "success";
  await page
    .getByRole("button", { name: "Xác nhận ứng tuyển", exact: true })
    .click();
  await page.waitForFunction(
    () =>
      document.querySelector(".jd-apply-modal button[type='submit']")
        ?.disabled ||
      [...document.querySelectorAll(".jd-apply-modal button")].some(
        (button) =>
          button.textContent.includes("Đang gửi hồ sơ") && button.disabled,
      ),
  );
  assert.equal(
    await page
      .getByLabel("Lời nhắn cho nhà tuyển dụng", { exact: true })
      .isDisabled(),
    true,
  );
  await page
    .locator(".jd-apply-modal form")
    .evaluate((form) =>
      form.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      ),
    );
  assert.equal(
    applications.length,
    2,
    "Duplicate submit during an active request",
  );
  releaseApply();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await page
    .getByRole("status")
    .filter({ hasText: "Hồ sơ của bạn đã được gửi" })
    .waitFor();

  await page.locator(".jd-section-nav a[href='#jd-benefits']").click();
  await page.locator(".jd-sticky").waitFor();
  await page
    .locator(".jd-sticky")
    .getByRole("button", { name: "Ứng tuyển", exact: true })
    .click();
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await page.waitForFunction(
    () =>
      document.activeElement ===
      document.querySelector(".jd-sticky .button-primary"),
  );

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${base}/jobs/${jobId}`, { waitUntil: "domcontentloaded" });
  await page
    .getByRole("heading", { name: String(job.title), exact: true })
    .waitFor();
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  );
  await page.screenshot({
    path: "test-artifacts/job-detail/mobile.png",
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Ứng tuyển ngay", exact: true })
    .click();
  await page.getByLabel("Chọn hồ sơ", { exact: true }).waitFor();
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  );
  await page.screenshot({ path: "test-artifacts/job-detail/apply-mobile.png" });
  await page.keyboard.press("Escape");
  await page.goto(`${base}/jobs/99999999`, { waitUntil: "domcontentloaded" });
  await page
    .getByRole("heading", { name: "Việc làm không còn hiển thị", exact: true })
    .waitFor();
  assert.deepEqual(blocked, []);
  assert.deepEqual(errors, []);
  console.log(
    "PASS: job data/dates/skills, share, login return, simulated save/unsave/apply, duplicate-submit guard, sticky CTA, modal Escape, mobile and missing job. All database writes intercepted.",
  );
} finally {
  await browser.close();
}
