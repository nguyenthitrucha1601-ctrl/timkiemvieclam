import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const { chromium } = require(path.resolve(__dirname, "../frontend/node_modules/playwright-core"));

const BASE = process.env.WEB_BASE || "http://localhost:5174";
const CHROME_PATH =
  process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const OUT_DIR = path.resolve(__dirname, "../.dev/baocao-screenshots");

fs.mkdirSync(OUT_DIR, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function snap(page, filename) {
  await sleep(700);
  const fullPath = path.join(OUT_DIR, filename);
  await page.screenshot({ path: fullPath, fullPage: false });
  console.log("Captured:", filename);
}

async function login(page, email) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await sleep(500);
  const demoBtn = page.locator(`.auth-demo-btn:has-text("${email}")`).first();
  if (await demoBtn.count()) {
    await demoBtn.click();
  } else {
    await page.fill('input[type="email"]', email);
    await page.fill('input[type="password"]', "123456");
    await page.locator('button[type="submit"]').first().click();
  }
  await page.waitForURL(/\/dashboard/, { timeout: 12000 }).catch(() => {});
  await sleep(900);
}

async function logout(page) {
  const btn = page.locator(".header-logout").first();
  if (await btn.count()) {
    await btn.click();
    await sleep(800);
  }
}

async function main() {
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ["--window-size=1440,900"],
  });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();

  // 3.1 Trang chu -> image24.png
  await page.goto(BASE, { waitUntil: "networkidle" });
  await snap(page, "image24.png");

  // 3.2 Dang ky -> image25.png
  await page.goto(`${BASE}/register`, { waitUntil: "networkidle" });
  await snap(page, "image25.png");

  // 3.3 Dang nhap -> image26.png
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await snap(page, "image26.png");

  // 3.4 Tim kiem viec lam -> image27.png
  await page.goto(`${BASE}/jobs`, { waitUntil: "networkidle" });
  await snap(page, "image27.png");

  // 3.5 Chi tiet viec lam -> image28.png
  const firstJobHref = await page.locator('a[href^="/jobs/"]').first().getAttribute("href");
  const jobUrl = firstJobHref ? `${BASE}${firstJobHref}` : `${BASE}/jobs`;
  await page.goto(jobUrl, { waitUntil: "networkidle" });
  await snap(page, "image28.png");

  // Login CANDIDATE
  await login(page, "an@gmail.com");

  // 3.6 Ho so & CV -> image29.png
  await page.goto(`${BASE}/dashboard?tab=resumes`, { waitUntil: "networkidle" });
  await snap(page, "image29.png");

  // 3.7 Hop thoai ung tuyen -> image30.png
  await page.goto(jobUrl, { waitUntil: "networkidle" });
  await sleep(600);
  const applyBtn = page.locator('button:has-text("Ứng tuyển ngay"), button:has-text("Ứng tuyển")').first();
  if (await applyBtn.count()) {
    await applyBtn.click();
    await sleep(700);
  }
  await snap(page, "image30.png");

  // 3.8 Da ung tuyen -> image31.png
  await page.goto(`${BASE}/dashboard?tab=applications`, { waitUntil: "networkidle" });
  await snap(page, "image31.png");

  // 3.9 Viec da luu -> image32.png
  await page.goto(`${BASE}/dashboard?tab=saved`, { waitUntil: "networkidle" });
  await snap(page, "image32.png");

  // 3.10 Thong bao ung vien -> image33.png
  await page.goto(`${BASE}/dashboard?tab=notifications`, { waitUntil: "networkidle" });
  await snap(page, "image33.png");

  await logout(page);

  // Login EMPLOYER
  await login(page, "nam@trucha.local");

  // 3.13 Quan ly doanh nghiep -> image36.png
  await page.goto(`${BASE}/dashboard?tab=company`, { waitUntil: "networkidle" });
  await snap(page, "image36.png");

  // 3.14 Quan ly tin tuyen dung NTD -> image37.png
  await page.goto(`${BASE}/dashboard?tab=jobs`, { waitUntil: "networkidle" });
  await snap(page, "image37.png");

  // 3.15 Dang tin tuyen dung (3 buoc -> image38.png, image39.png, image40.png)
  await page.goto(`${BASE}/dashboard?tab=jobs&create=1`, { waitUntil: "networkidle" });
  await sleep(900);
  await snap(page, "image38.png");

  const step2Btn = page.locator('button:has-text("Tiếp theo"), button:has-text("Bước 2"), button:has-text("Mô tả")').first();
  if (await step2Btn.count()) {
    await step2Btn.click().catch(() => {});
    await sleep(700);
  } else {
    await page.evaluate(() => window.scrollTo(0, 520));
  }
  await snap(page, "image39.png");

  const step3Btn = page.locator('button:has-text("Tiếp theo"), button:has-text("Bước 3"), button:has-text("Xem trước")').first();
  if (await step3Btn.count()) {
    await step3Btn.click().catch(() => {});
    await sleep(700);
  } else {
    await page.evaluate(() => window.scrollTo(0, 1040));
  }
  await snap(page, "image40.png");

  // 3.16 Quan ly ung vien cua NTD -> image41.png
  await page.goto(`${BASE}/dashboard?tab=pipeline`, { waitUntil: "networkidle" });
  await snap(page, "image41.png");

  await logout(page);

  // Login ADMIN
  await login(page, "admin@gmail.com");

  // 3.17 Tong quan Admin -> image42.png
  await page.goto(`${BASE}/dashboard?tab=overview`, { waitUntil: "networkidle" });
  await snap(page, "image42.png");

  // 3.18 Quan ly nguoi dung -> image43.png
  await page.goto(`${BASE}/dashboard?tab=users`, { waitUntil: "networkidle" });
  await snap(page, "image43.png");

  // 3.19 Quan ly tin tuyen dung Admin -> image44.png
  await page.goto(`${BASE}/dashboard?tab=jobs`, { waitUntil: "networkidle" });
  await snap(page, "image44.png");

  await browser.close();
  console.log("ALL 19 SCREENSHOTS CAPTURED!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
