import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";

const base = process.env.WEB_BASE || "http://localhost:5174";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true,
});
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage(), errors = [], writes = [], blocked = [];
  let fail = false;
  let rows = [
    { id: 701, title: "UngTuyen", body: "Hồ sơ ứng tuyển của bạn đã được xem.", seen: false },
    { id: 702, title: "HeThong", body: '<img src=x onerror="window.fixtureXss=true"> Thông tin hệ thống.', seen: true },
    { id: 703, title: "PhongVan", body: "Lời mời phỏng vấn.", seen: false },
  ].map(item => ({ ...item, created_at: "2026-11-30T16:18:00" }));
  page.on("pageerror", error => errors.push(error.message));
  await context.route("**/api/**", async route => {
    const req = route.request(), path = new URL(req.url()).pathname;
    if (path === "/api/notifications/count")
      return route.fulfill({ json: { unread: rows.filter(item => !item.seen).length } });
    if (path === "/api/notifications" && req.method() === "GET")
      return route.fulfill({ json: rows });
    if (/^\/api\/notifications\/\d+\/seen$/.test(path) && req.method() === "PATCH") {
      const id = Number(path.split("/")[3]);
      writes.push(id);
      if (fail) return route.fulfill({ status: 503, json: { message: "Cập nhật chưa thành công." } });
      rows = rows.map(item => item.id === id ? { ...item, seen: true } : item);
      return route.fulfill({ json: {} });
    }
    if (req.method() === "GET" || path === "/api/auth/login") return route.continue();
    blocked.push(`${req.method()} ${path}`);
    return route.abort();
  });
  const response = await context.request.post(`${base}/api/auth/login`, { data: { email: "an@gmail.com", password: "123456" } });
  assert.equal(response.status(), 200);
  await page.goto(`${base}/dashboard`);
  await page.locator(".candidate-dashboard-shell").waitFor();
  assert.equal(await page.locator(".site-header .brand").count(), 0);
  assert.equal(await page.locator(".candidate-sidebar-brand").count(), 1);
  await page.locator(".site-header .notification-link").click();
  await page.locator(".cand-notif-item").first().waitFor();
  assert.equal(new URL(page.url()).search, "?tab=notifications");
  assert.deepEqual(writes, []);
  const app = page.getByRole("button", { name: "Mở thông báo: Cập nhật hồ sơ ứng tuyển", exact: true });
  await app.click();
  const dialog = page.getByRole("dialog", { name: "Chi tiết thông báo" });
  await dialog.waitFor();
  await dialog.getByText("Đã đọc", { exact: true }).waitFor();
  assert.ok((await dialog.innerText()).includes(rows[0].body));
  assert.equal(await dialog.getByRole("link", { name: "Xem đơn ứng tuyển" }).getAttribute("href"), "/dashboard?tab=applications");
  assert.equal(new URL(page.url()).search, "?tab=notifications");
  await page.waitForFunction(() => document.querySelector(".notification-count")?.textContent === "1");
  await page.keyboard.press("Escape");
  assert.equal(await app.evaluate(el => el === document.activeElement), true);
  await app.press("Enter");
  await dialog.waitFor();
  assert.deepEqual(writes, [701], "Opening a read notification must not write again.");
  await dialog.getByRole("link", { name: "Xem đơn ứng tuyển" }).click();
  await page.waitForURL("**/dashboard?tab=applications");
  assert.equal(await dialog.count(), 0);
  await page.locator(".site-header .notification-link").click();
  const system = page.getByRole("button", { name: "Mở thông báo: Hồ sơ đã được lưu", exact: true });
  await system.focus();
  await system.press("Space");
  await dialog.waitFor();
  assert.ok((await dialog.innerText()).includes("<img src=x"));
  assert.equal(await dialog.locator("img").count(), 0);
  assert.equal(await dialog.getByRole("link").count(), 0);
  await dialog.getByRole("button", { name: "Đóng", exact: true }).click();
  fail = true;
  await page.getByRole("button", { name: "Mở thông báo: Phỏng vấn", exact: true }).click();
  await dialog.getByRole("alert").waitFor();
  await dialog.getByText("Chưa đọc", { exact: true }).waitFor();
  assert.equal(await page.locator(".notification-count").textContent(), "1");
  fail = false;
  await dialog.getByRole("button", { name: "Thử đánh dấu đã đọc lại" }).click();
  await dialog.getByText("Đã đọc", { exact: true }).waitFor();
  assert.deepEqual(writes, [701, 703, 703]);
  await page.waitForFunction(() => !document.querySelector(".notification-count"));
  await page.keyboard.press("Escape");
  await mkdir("test-artifacts/candidate-notifications", { recursive: true });
  await page.screenshot({ path: "test-artifacts/candidate-notifications/desktop.png", fullPage: true });
  await page.goto(`${base}/jobs`);
  await page.locator(".site-header .brand").waitFor();
  await page.goto(`${base}/dashboard?tab=notifications`);
  await page.locator(".cand-notif-item").first().waitFor();
  for (const width of [1024, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await app.click();
    await dialog.waitFor();
    const box = await dialog.boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= width + 1, `Dialog fits width ${width}`);
    await page.keyboard.press("Escape");
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(blocked, []);
  console.log("PASS candidate header, bell, notification details, keyboard, related link, badge sync, retry and responsive dialog. All writes mocked.");
} finally {
  await browser.close();
}
