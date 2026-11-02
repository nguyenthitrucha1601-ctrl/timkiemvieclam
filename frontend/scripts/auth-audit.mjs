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
  await mkdir("test-artifacts/ui-audit", { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage(),
    writes = [],
    blocked = [],
    errors = [];
  let registeredUser = null,
    mode = "failure",
    release;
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
  page.on("pageerror", (error) => errors.push(error.message));
  await context.route("**/api/**", async (route) => {
    const request = route.request(),
      method = request.method(),
      path = new URL(request.url()).pathname;
    if (method === "GET") {
      if (path === "/api/auth/me")
        return registeredUser
          ? route.fulfill({ json: wrap(registeredUser) })
          : route.fulfill({ status: 401, json: fail("Vui lòng đăng nhập.") });
      if (path === "/api/notifications/count")
        return route.fulfill({ json: wrap({ unread: 0 }) });
      if (path === "/api/employer/jobs")
        return route.fulfill({ json: wrap([]) });
      return route.continue();
    }
    if (path === "/api/auth/login" && method === "POST")
      return route.fulfill({
        status: 401,
        json: fail("Email hoặc mật khẩu không đúng."),
      });
    if (path === "/api/auth/register" && method === "POST") {
      const data = request.postDataJSON();
      writes.push(data);
      assert.equal(data.role, "EMPLOYER");
      assert.equal(data.companyName, "Công ty thử nghiệm");
      assert.ok(!Object.hasOwn(data, "confirm"));
      if (mode === "failure")
        return route.fulfill({
          status: 409,
          json: fail("Email này đã được sử dụng."),
        });
      await new Promise((resolve) => {
        release = resolve;
      });
      registeredUser = {
        id: 9501,
        email: data.email,
        fullName: data.fullName,
        role: data.role,
      };
      return route.fulfill({ status: 201, json: wrap(registeredUser) });
    }
    blocked.push(`${method} ${path}`);
    return route.abort("blockedbyclient");
  });
  await page.goto(`${base}/login`);
  await page.getByRole("heading", { name: "Đăng nhập", exact: true }).waitFor();
  await page.getByLabel("Email", { exact: true }).fill("missing@fixture.test");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("Password123!");
  await page
    .getByRole("button", { name: "Hiện mật khẩu", exact: true })
    .click();
  assert.equal(
    await page.getByLabel("Mật khẩu", { exact: true }).getAttribute("type"),
    "text",
  );
  await page.getByRole("button", { name: "Ẩn mật khẩu", exact: true }).click();
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await page
    .getByRole("alert")
    .filter({ hasText: "Email hoặc mật khẩu không đúng." })
    .waitFor();
  await page.getByRole("link", { name: "Đăng ký ngay", exact: true }).click();
  await page
    .getByRole("heading", { name: "Tạo tài khoản mới", exact: true })
    .waitFor();
  await page
    .getByRole("radio", { name: "Nhà tuyển dụng", exact: true })
    .check();
  await page
    .getByLabel("Họ và tên", { exact: true })
    .fill("Nhà tuyển dụng thử nghiệm");
  await page
    .getByLabel("Tên công ty", { exact: true })
    .fill("  Công ty thử nghiệm  ");
  await page
    .getByLabel("Email", { exact: true })
    .fill("registration@fixture.test");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("Password123!");
  await page
    .getByLabel("Xác nhận mật khẩu", { exact: true })
    .fill("Different123!");
  await page
    .locator(".auth-form")
    .getByRole("button", { name: "Tạo tài khoản", exact: true })
    .click();
  await page
    .getByRole("alert")
    .filter({ hasText: "Mật khẩu xác nhận không khớp." })
    .waitFor();
  assert.equal(writes.length, 0);
  await page.getByLabel("Mật khẩu", { exact: true }).fill("ấ".repeat(25));
  await page
    .getByLabel("Xác nhận mật khẩu", { exact: true })
    .fill("ấ".repeat(25));
  await page
    .locator(".auth-form")
    .getByRole("button", { name: "Tạo tài khoản", exact: true })
    .click();
  await page
    .getByRole("alert")
    .filter({ hasText: "Mật khẩu quá dài" })
    .waitFor();
  assert.equal(writes.length, 0);
  await page.getByLabel("Mật khẩu", { exact: true }).fill("Password123!");
  await page
    .getByLabel("Xác nhận mật khẩu", { exact: true })
    .fill("Password123!");
  await page
    .locator(".auth-form")
    .getByRole("button", { name: "Tạo tài khoản", exact: true })
    .click();
  await page
    .getByRole("alert")
    .filter({ hasText: "Email này đã được sử dụng." })
    .waitFor();
  assert.equal(
    await page.getByLabel("Tên công ty", { exact: true }).inputValue(),
    "  Công ty thử nghiệm  ",
  );
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: "test-artifacts/ui-audit/register-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  );
  await page.screenshot({
    path: "test-artifacts/ui-audit/register-mobile.png",
    fullPage: true,
  });
  mode = "held";
  await page
    .locator(".auth-form")
    .getByRole("button", { name: "Tạo tài khoản", exact: true })
    .evaluate((button) => {
      button.click();
      button.click();
    });
  await page
    .getByRole("button", { name: "Đang xử lý…", exact: true })
    .waitFor();
  assert.equal(writes.length, 2);
  assert.equal(
    await page.getByLabel("Email", { exact: true }).isDisabled(),
    true,
  );
  assert.ok(release);
  release();
  await page.waitForURL("**/dashboard");
  await page.getByRole("heading", { name: "Tổng quan", exact: true }).waitFor();
  assert.equal(registeredUser.role, "EMPLOYER");
  assert.deepEqual(blocked, []);
  assert.deepEqual(errors, []);
  console.log(
    JSON.stringify({
      status: "PASS",
      scenarios: [
        "login error and password reveal",
        "role selection",
        "registration confirmation",
        "UTF-8 length",
        "duplicate email keeps values",
        "pending fields and duplicate-submit guard",
        "mock registration reaches correct dashboard",
        "mobile",
      ],
      mockRegistrations: writes.length,
      databaseWrites: 0,
    }),
  );
} finally {
  await browser.close();
}
