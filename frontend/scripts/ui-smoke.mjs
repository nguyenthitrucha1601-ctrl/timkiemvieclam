import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";

const base = process.env.WEB_BASE || "http://localhost:5174";
const executablePath =
  process.env.CHROME_PATH ||
  "C:/Program Files/Google/Chrome/Application/chrome.exe";
const browser = await chromium.launch({ executablePath, headless: true });
const errors = [];
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${base}/register`);
  const suffix = Date.now();
  await page
    .getByLabel("Họ và tên", { exact: true })
    .fill(`UI Candidate ${suffix}`);
  await page
    .getByLabel("Email", { exact: true })
    .fill(`ui-${suffix}@example.test`);
  await page.getByLabel("Mật khẩu", { exact: true }).fill("BrowserTest123!");
  await page
    .getByRole("button", { name: "Tạo tài khoản", exact: true })
    .click();
  await page.waitForURL("**/dashboard");
  await page.getByRole("button", { name: "Hồ sơ & CV", exact: true }).click();
  await page
    .getByLabel("Tên hồ sơ", { exact: true })
    .fill("CV kiểm thử giao diện");
  await page
    .getByLabel("Giới thiệu ngắn", { exact: true })
    .fill("Ứng viên kiểm thử với hồ sơ trực tuyến.");
  await page
    .getByLabel("Kỹ năng", { exact: true })
    .fill("React, Java, kiểm thử");
  await page.getByRole("button", { name: "Tạo hồ sơ", exact: true }).click();
  await page
    .getByRole("heading", { name: "CV kiểm thử giao diện", exact: true })
    .waitFor();
  await page.getByRole("link", { name: "Xem / In CV", exact: true }).click();
  await page
    .locator(".cv-sheet")
    .filter({ hasText: "React, Java, kiểm thử" })
    .waitFor();
  await mkdir("test-artifacts", { recursive: true });
  const exportedCv = await page.pdf({
    path: "test-artifacts/resume.pdf",
    format: "A4",
    printBackground: true,
  });
  assert.equal(exportedCv.subarray(0, 4).toString(), "%PDF");
  await page
    .getByRole("link", { name: "Việc làm", exact: true })
    .first()
    .click();
  const listingSave = page.locator(".job-save").first();
  await listingSave.click();
  await page
    .getByRole("status")
    .filter({ hasText: "Đã lưu công việc" })
    .waitFor();
  assert.equal(await listingSave.getAttribute("aria-pressed"), "true");
  await page.locator(".job-main-link").first().click();
  await page.getByRole("button", { name: "Lưu tin", exact: true }).click();
  await page
    .getByRole("status")
    .filter({ hasText: "Đã lưu công việc" })
    .waitFor();
  await page
    .getByRole("button", { name: "Ứng tuyển ngay", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Xác nhận ứng tuyển", exact: true })
    .click();
  await page
    .getByRole("status")
    .filter({ hasText: "Ứng tuyển thành công" })
    .waitFor();
  await page.goto(`${base}/dashboard?tab=applications`);
  await page.locator(".status-new").waitFor();
  await page.getByRole("button", { name: "Tài khoản", exact: true }).click();
  await page
    .getByLabel("Họ và tên", { exact: true })
    .fill(`Updated UI Candidate ${suffix}`);
  await page
    .getByRole("button", { name: "Lưu thông tin", exact: true })
    .click();
  await page
    .locator(".user-pill")
    .filter({ hasText: `Updated UI Candidate ${suffix}` })
    .waitFor();
  await page
    .getByLabel("Mật khẩu hiện tại", { exact: true })
    .fill("BrowserTest123!");
  await page
    .getByLabel("Mật khẩu mới", { exact: true })
    .fill("BrowserTest456!");
  await page
    .getByLabel("Xác nhận mật khẩu mới", { exact: true })
    .fill("BrowserTest456!");
  await page.getByRole("button", { name: "Đổi mật khẩu", exact: true }).click();
  await page
    .getByRole("status")
    .filter({ hasText: "Đã đổi mật khẩu" })
    .waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Mở menu", exact: true }).click();
  const loggedMobileSize = await page.evaluate(() => ({
    viewport: innerWidth,
    document: document.documentElement.scrollWidth,
  }));
  assert.ok(
    loggedMobileSize.document <= loggedMobileSize.viewport,
    `Logged mobile overflow: ${JSON.stringify(loggedMobileSize)}`,
  );
  await page.getByRole("button", { name: "Đóng menu", exact: true }).click();
  await page.setViewportSize({ width: 1440, height: 900 });

  if (process.env.DEMO_PASSWORD) {
    const admin = await browser.newPage({
      viewport: { width: 1440, height: 900 },
    });
    admin.on("pageerror", (error) => errors.push(error.message));
    await admin.goto(`${base}/login`);
    await admin.getByLabel("Email", { exact: true }).fill("admin@demo.local");
    await admin
      .getByLabel("Mật khẩu", { exact: true })
      .fill(process.env.DEMO_PASSWORD);
    await admin.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await admin.waitForURL("**/dashboard");
    await admin
      .getByRole("button", { name: "Nội dung & Banner", exact: true })
      .click();
    const title = `UI Article ${suffix}`;
    await admin.getByLabel("Tiêu đề", { exact: true }).fill(title);
    await admin
      .getByLabel("Tóm tắt", { exact: true })
      .fill("Tóm tắt kiểm thử giao diện.");
    await admin
      .getByLabel("Nội dung", { exact: true })
      .fill("Nội dung bài viết được tạo từ trình duyệt.");
    await admin.getByLabel("Xuất bản bài viết", { exact: true }).check();
    await admin
      .getByRole("button", { name: "Lưu nội dung", exact: true })
      .click();
    const articleRow = admin.locator(".compact-job").filter({ hasText: title });
    await articleRow.waitFor();
    await page.goto(`${base}/articles`);
    await page.locator(".article-card").filter({ hasText: title }).click();
    await page
      .locator(".article-body")
      .filter({ hasText: "Nội dung bài viết được tạo từ trình duyệt." })
      .waitFor();
    await articleRow.getByRole("button", { name: "Xóa", exact: true }).click();
    await articleRow.waitFor({ state: "detached" });
    await admin
      .getByRole("button", { name: "Banner quảng cáo", exact: true })
      .click();
    const bannerTitle = `UI Banner ${suffix}`;
    await admin.getByLabel("Tiêu đề", { exact: true }).fill(bannerTitle);
    await admin.getByLabel("Mô tả", { exact: true }).fill("Banner kiểm thử.");
    await admin
      .getByRole("button", { name: "Lưu nội dung", exact: true })
      .click();
    const bannerRow = admin
      .locator(".compact-job")
      .filter({ hasText: bannerTitle });
    await bannerRow.waitFor();
    await page.goto(base);
    await page
      .locator(".promo-banner")
      .filter({ hasText: bannerTitle })
      .waitFor();
    await bannerRow.getByRole("button", { name: "Xóa", exact: true }).click();
    await bannerRow.waitFor({ state: "detached" });
    await admin.getByRole("button", { name: "Mẫu email", exact: true }).click();
    await admin
      .getByRole("heading", { name: "Mẫu thông báo email", exact: true })
      .waitFor();
    await admin
      .getByRole("button", { name: "Gói & Thanh toán", exact: true })
      .click();
    await admin
      .getByRole("heading", { name: "Danh sách gói", exact: true })
      .waitFor();
    const employer = await browser.newPage();
    employer.on("pageerror", (error) => errors.push(error.message));
    await employer.goto(`${base}/login`);
    await employer.getByLabel("Email", { exact: true }).fill("hr@demo.local");
    await employer
      .getByLabel("Mật khẩu", { exact: true })
      .fill(process.env.DEMO_PASSWORD);
    await employer
      .getByRole("button", { name: "Đăng nhập", exact: true })
      .click();
    await employer.waitForURL("**/dashboard");
    await employer
      .getByRole("button", { name: "Gói dịch vụ", exact: true })
      .click();
    await employer
      .getByRole("heading", { name: "Gói đang sử dụng", exact: true })
      .waitFor();
    assert.equal(
      await employer
        .getByRole("button", { name: "Chưa mở thanh toán", exact: true })
        .isDisabled(),
      true,
    );
  }

  const mobile = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  mobile.on("pageerror", (error) => errors.push(error.message));
  await mobile.goto(base);
  await mobile.getByRole("heading", { name: /Tìm việc làm phù hợp/ }).waitFor();
  const size = await mobile.evaluate(() => ({
    viewport: innerWidth,
    document: document.documentElement.scrollWidth,
  }));
  assert.ok(
    size.document <= size.viewport,
    `Mobile overflow: ${JSON.stringify(size)}`,
  );
  await mobile.getByRole("button", { name: "Mở menu", exact: true }).click();
  await mobile
    .getByRole("link", { name: "Việc làm", exact: true })
    .first()
    .click();
  await mobile.waitForURL("**/jobs");
  await mobile.locator(".job-card").first().waitFor();
  await mkdir("test-artifacts", { recursive: true });
  await mobile.screenshot({
    path: "test-artifacts/jobs-mobile.png",
    fullPage: true,
  });
  await mobile.getByRole("button", { name: "Bộ lọc", exact: true }).click();
  await mobile.getByLabel("Từ xa", { exact: true }).check();
  await mobile
    .getByRole("button", { name: "Áp dụng bộ lọc", exact: true })
    .click();
  await mobile.waitForURL("**/jobs?workType=REMOTE");
  await mobile.locator(".job-row .job-location").first().waitFor();
  assert.ok(
    (await mobile.locator(".job-row .job-location").allTextContents()).every(
      (text) => text.includes("Từ xa"),
    ),
  );
  await page.goto(base);
  await page.getByRole("heading", { name: /Tìm việc làm phù hợp/ }).waitFor();
  await page.screenshot({
    path: "test-artifacts/home-desktop.png",
    fullPage: true,
  });
  await page.goto(`${base}/companies`);
  await page.locator(".company-card").first().click();
  await page.locator(".company-hero h1").waitFor();
  assert.deepEqual(errors, [], `Browser errors: ${errors.join("; ")}`);
  console.log(
    "PASS: browser candidate workflow, admin article/banner publishing, template and plan panels, payment disabled, mobile menu, no horizontal overflow or React errors",
  );
} finally {
  await browser.close();
}
