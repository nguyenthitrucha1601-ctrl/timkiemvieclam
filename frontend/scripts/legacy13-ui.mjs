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
const errors = [];
let screens = 0;
async function inspect(page, path, heading) {
  await page.goto(`${base}${path}`);
  if (heading)
    await page.getByRole("heading", { name: heading, exact: true, includeHidden: true }).waitFor({ state: "attached" });
  await page.waitForFunction(
    () =>
      ![...document.querySelectorAll('[role="status"]')].some((element) =>
        element.textContent.includes("Đang tải"),
      ),
  );
  await page.waitForTimeout(150);
  assert.equal(
    await page.locator(".inline-error, .form-error").count(),
    0,
    path,
  );
  screens++;
}
try {
  await mkdir("test-artifacts/legacy13", { recursive: true });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    if (response.url().includes("/api/") && response.status() >= 500)
      errors.push(`${response.status()} ${response.url()}`);
  });
  await page.goto(base);
  await page.locator(".job-card").first().waitFor();
  assert.equal(
    await page
      .locator(".nav-links")
      .getByRole("link", { name: "Dịch vụ tuyển dụng", exact: true })
      .count(),
    1,
  );
  assert.equal(
    await page
      .getByRole("link", { name: "Góc nghề nghiệp", exact: true })
      .count(),
    1,
  );
  await page.screenshot({
    path: "test-artifacts/legacy13/home-desktop.png",
    fullPage: true,
  });
  await page.locator(".job-main-link").first().click();
  await page.getByRole("button", { name: /Ứng tuyển ngay/ }).waitFor();
  assert.equal(
    await page
      .getByRole("button", { name: "Báo cáo tin không phù hợp" })
      .count(),
    0,
  );
  await inspect(page, "/login", "Đăng nhập");
  await page
    .getByLabel("Email", { exact: true })
    .fill(`missing-${Date.now()}@example.test`);
  await page.getByLabel("Mật khẩu", { exact: true }).fill("WrongPassword123!");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await page
    .getByRole("alert")
    .filter({ hasText: "Email hoặc mật khẩu không đúng." })
    .waitFor();
  for (const [email, tabs, screenshot] of [
    [
      "an@gmail.com",
      [
        ["resumes", "Hồ sơ & CV"],
        ["applications", "Đã ứng tuyển"],
        ["saved", "Việc đã lưu"],
        ["notifications", "Thông báo"],
        ["account", "Tài khoản"],
      ],
      "candidate",
    ],
    [
      "nam@trucha.local",
      [
        ["company", "Doanh nghiệp"],
        ["jobs", "Tin tuyển dụng"],
        ["applications", "Ứng viên"],
        ["notifications", "Thông báo"],
      ],
      "employer",
    ],
    [
      "admin@gmail.com",
      [
        ["users", "Người dùng"],
        ["jobs", "Tin tuyển dụng"],
        ["categories", "Ngành nghề"],
        ["locations", "Địa điểm"],
        ["skills", "Kỹ năng"],
      ],
      "admin",
    ],
  ]) {
    await inspect(page, "/login", "Đăng nhập");
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page
      .getByLabel("Mật khẩu", { exact: true })
      .fill(process.env.LEGACY13_DEMO_PASSWORD || "123456");
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await page.waitForURL("**/dashboard");
    await page
      .getByRole("heading", { name: "Tổng quan", exact: true, includeHidden: true })
      .waitFor({ state: "attached" });
    await page.screenshot({
      path: `test-artifacts/legacy13/${screenshot}.png`,
      fullPage: true,
    });
    for (const [tab, heading] of tabs)
      await inspect(page, `/dashboard?tab=${tab}`, heading);
    if (screenshot === "employer") {
      await inspect(page, "/dashboard?tab=jobs", "Tin tuyển dụng");
      await page
        .getByRole("button", { name: "Đăng tin tuyển dụng", exact: true })
        .click();
      await page.getByRole("dialog", { name: "Đăng tin tuyển dụng" }).waitFor();
      await page.getByLabel("Ngành nghề", { exact: true }).waitFor();
      assert.ok(
        (await page
          .getByLabel("Ngành nghề", { exact: true })
          .locator("option")
          .count()) > 1,
      );
      await page.getByRole("button", { name: "Đóng", exact: true }).click();
    }
    if (screenshot === "admin") {
      await page.request.post(`${base}/api/auth/logout`);
      await page.goto(`${base}/login`);
    } else {
      await page.getByRole("button", { name: "Đăng xuất", exact: true }).click();
    }
    await page.getByRole("link", { name: "Đăng nhập", exact: true }).waitFor();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${base}/jobs`);
  await page.locator(".job-card").first().waitFor();
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
    "Mobile overflow",
  );
  await page.screenshot({
    path: "test-artifacts/legacy13/jobs-mobile.png",
    fullPage: true,
  });
  assert.deepEqual(errors, []);
  console.log(
    `PASS: ${screens} screens across all three roles, employer form, desktop/mobile; database reads only.`,
  );
} finally {
  await browser.close();
}
