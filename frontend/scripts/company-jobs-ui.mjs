import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const base = process.env.WEB_BASE || "http://localhost:5174";
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  assert.equal((await context.request.post(`${base}/api/auth/login`, { data: { email: "nam@trucha.local", password: "123456" } })).status(), 200);
  const page = await context.newPage(), errors = [], blocked = [];
  const companies = [{ id: 101, name: "Công ty kiểm thử A" }, { id: 102, name: "Công ty kiểm thử B" }];
  const jobs = companies.map((company, index) => ({ id: 901 + index, company_id: company.id, company_name: company.name, title: `Tin kiểm thử ${index + 1}`, status: "OPEN", expires_at: "2027-12-03", work_type: "Toan thoi gian", description: "Mô tả công việc kiểm thử", category_id: 1, location_id: 1, skill_ids: [], headcount: 1 }));
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/api/**", route => {
    const req = route.request(), path = new URL(req.url()).pathname;
    if (req.method() !== "GET") { blocked.push(`${req.method()} ${path}`); return route.abort(); }
    if (path === "/api/employer/companies") return route.fulfill({ json: companies });
    if (path === "/api/employer/jobs") return route.fulfill({ json: jobs });
    if (path === "/api/employer/company") return route.fulfill({ json: companies[0] });
    if (path === "/api/employer/catalogs") return route.fulfill({ json: { categories: [{ id: 1, name: "IT" }], locations: [{ id: 1, name: "Hà Nội" }], skills: [] } });
    return route.continue();
  });
  await page.goto(`${base}/dashboard?tab=company`);
  const cards = page.locator(".employer-company-item-card");
  await cards.first().waitFor();
  const url = page.url();
  await cards.first().getByRole("button", { name: "Quản lý tin", exact: true }).click();
  const manager = page.locator(".employer-company-jobs-modal");
  const table = manager.locator(".employer-jobs-table");
  await table.getByText(jobs[0].title, { exact: true }).waitFor();
  assert.equal(await table.getByText(jobs[1].title, { exact: true }).count(), 0);
  assert.equal(page.url(), url);
  assert.equal(await manager.locator(".employer-job-pagination-bar").count(), 0);
  await manager.getByRole("button", { name: `Xem chi tiết tin ${jobs[0].title}`, exact: true }).click();
  const detail = page.getByRole("dialog", { name: "Chi tiết tin tuyển dụng", exact: true });
  await detail.waitFor();
  await page.keyboard.press("Tab");
  assert.equal(await detail.evaluate(el => el.contains(document.activeElement)), true);
  await page.keyboard.press("Escape");
  assert.equal(await detail.count(), 0);
  await manager.waitFor();
  await manager.getByRole("button", { name: "Chỉnh sửa tin", exact: true }).click();
  const editor = page.getByRole("dialog", { name: "Sửa tin tuyển dụng", exact: true });
  await editor.waitFor();
  await page.keyboard.press("Escape");
  assert.equal(await editor.count(), 0);
  await manager.waitFor();
  await page.keyboard.press("Escape");
  assert.equal(await manager.count(), 0);
  assert.equal(page.url(), url);
  await cards.last().getByRole("button", { name: "Quản lý tin", exact: true }).click();
  await table.getByText(jobs[1].title, { exact: true }).waitFor();
  assert.equal(await table.getByText(jobs[0].title, { exact: true }).count(), 0);
  assert.equal(await manager.getByRole("button", { name: "Đăng tin tuyển dụng", exact: true }).count(), 0);
  for (const width of [1024, 390]) {
    await page.setViewportSize({ width, height: 900 });
    const box = await manager.boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= width + 1, `Fits ${width}px`);
  }
  await page.keyboard.press("Escape");
  await page.goto(`${base}/dashboard?tab=jobs`);
  await page.locator(".employer-jobs-table").getByText(jobs[0].title, { exact: true }).waitFor();
  assert.equal(await page.locator(".employer-jobs-table tbody tr").count(), 2);
  assert.deepEqual(errors, []);
  assert.deepEqual(blocked, []);
  console.log("PASS company jobs open in place, filter company, nested view/edit and Escape, responsive width, main jobs view preserved. No business writes.");
} finally { await browser.close(); }
