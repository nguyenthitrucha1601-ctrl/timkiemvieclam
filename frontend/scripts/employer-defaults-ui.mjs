import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";
const base = process.env.WEB_BASE || "http://localhost:5174";
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1050 } });
  assert.equal((await context.request.post(`${base}/api/auth/login`, { data: { email: "nam@trucha.local", password: "123456" } })).status(), 200);
  const page = await context.newPage(), errors = [], writes = [];
  const plans = [
    { id: 1, name: "Gói Đăng Tin Cơ Bản", price: 0, duration_days: 30, featured: false },
    { id: 2, name: "Gói Tuyển Dụng Nổi Bật", price: 1500000, duration_days: 30, featured: true },
    { id: 3, name: "Gói Doanh Nghiệp VIP", price: 3200000, duration_days: 60, featured: true },
  ];
  const company = { id: 101, name: "Doanh nghiệp mới", size: "10-50" };
  let items = [], orders = [], failLoad = false, logoutMode = "offline";
  page.on("pageerror", err => errors.push(err.message));
  await page.route("**/api/**", async route => {
    const request = route.request(), path = new URL(request.url()).pathname;
    if (path === "/api/auth/logout") {
      if (logoutMode === "success") return route.fulfill({ json: {} });
      return route.fulfill({ status: 503, json: { message: "Offline" } });
    }
    if (path === "/api/auth/me" && logoutMode === "verify-offline") return route.fulfill({ status: 503, json: { message: "Offline" } });
    if (path === "/api/employer/subscriptions") return failLoad
      ? route.fulfill({ status: 503, json: { message: "Chưa tải được gói dịch vụ." } })
      : route.fulfill({ json: { items, orders, payment: { available: true } } });
    if (path === "/api/plans") return route.fulfill({ json: { items: plans } });
    if (path === "/api/employer/company") return route.fulfill({ json: company });
    if (path === "/api/employer/companies") return route.fulfill({ json: [company] });
    if (path === "/api/employer/jobs") return route.fulfill({ json: [] });
    if (path === "/api/employer/orders" && request.method() === "POST") {
      const body = request.postDataJSON(); writes.push(body);
      orders = [{ id: 1, plan_id: body.planId, plan_name: plans.find(plan => plan.id === body.planId).name, reference: "TEST-ORDER", status: "PENDING" }];
      return route.fulfill({ json: { id: 1, status: "PENDING" } });
    }
    assert.equal(request.method(), "GET", `Unexpected real mutation ${path}`);
    return route.continue();
  });
  const card = id => page.locator(`[data-plan-id="${id}"]`);
  async function ready() {
    await page.goto(`${base}/dashboard?tab=subscriptions`);
    await card(1).waitFor();
  }
  async function current(id) {
    assert.equal(await page.locator(".employer-subs-card-badge").count(), 1);
    assert.equal(await card(id).locator(".employer-subs-card-badge").count(), 1);
  }
  await ready(); await current(1);
  assert.equal(await page.locator(".employer-subs-registered-card").count(), 0);
  assert.equal(await page.locator(".employer-subs-validity-banner").count(), 0);
  await mkdir("test-artifacts/employer-defaults", { recursive: true });
  await page.screenshot({ path: "test-artifacts/employer-defaults/basic.png", fullPage: true });
  await card(3).getByRole("button", { name: "Nâng cấp ngay" }).click();
  await card(3).getByRole("button", { name: "Chờ thanh toán" }).waitFor();
  await current(1);
  assert.deepEqual(writes, [{ planId: 3, method: "BANK" }]);
  orders = [];
  for (const [status, tier] of [["EXPIRED", 1], ["SCHEDULED", 1], ["ACTIVE", 3]]) {
    items = [{ id: 50, plan_id: 3, name: plans[2].name, status, starts_at: "2026-11-01T10:00:00", ends_at: "2027-01-01T10:00:00" }];
    await ready(); await current(tier);
  }
  items = [{ id: 51, plan_id: "2", name: plans[1].name, status: "ACTIVE", starts_at: "2026-11-01T10:00:00", ends_at: "2027-01-01T10:00:00" }];
  await ready(); await current(2);
  failLoad = true;
  await page.goto(`${base}/dashboard?tab=subscriptions`);
  await page.getByRole("alert").waitFor();
  assert.equal(await page.locator(".employer-subs-card-badge").count(), 0);
  failLoad = false; items = [];
  await page.getByRole("button", { name: "Thử lại", exact: true }).click();
  await card(1).waitFor(); await current(1);
  await page.goto(`${base}/dashboard`);
  await page.locator(".employer-plan-name-wrap").getByText(plans[0].name, { exact: true }).waitFor();
  assert.deepEqual(await page.locator(".employer-stat-value").allTextContents(), ["0", "0", "0", "0"]);
  assert.equal(await page.locator(".employer-job-item-row").count(), 0);
  await page.goto(`${base}/dashboard?tab=company`);
  await page.locator(".employer-company-item-card").waitFor();
  assert.equal(await page.getByRole("button", { name: "Thêm doanh nghiệp", exact: true }).count(), 0);
  assert.equal(await page.locator(".employer-company-icon-btn.delete").count(), 0);
  assert.equal(await page.locator(".employer-company-item-card").count(), 1);
  logoutMode = "verify-offline";
  await page.locator(".site-header .header-logout").click();
  await page.getByRole("status").filter({ hasText: "Chưa xác minh" }).waitFor();
  assert.ok(page.url().includes("/dashboard"));
  assert.equal(await page.locator(".site-header .user-pill").count(), 1);
  logoutMode = "success";
  await page.locator(".site-header .header-logout").click();
  await page.waitForURL("**/login");
  assert.deepEqual(errors, []);
  console.log("PASS basic default, expired/scheduled/paid plans, pending orders stay basic, retry, zero new-account stats, own-company controls, offline logout and confirmed logout. Business writes mocked.");
} finally { await browser.close(); }
