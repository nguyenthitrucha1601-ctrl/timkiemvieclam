import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const base = process.env.WEB_BASE || "http://localhost:5174";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true,
});
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 840 });
    await page.goto(`${base}/pricing`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: "Phương thức thanh toán" }).waitFor();
    assert.equal(await page.getByText("Vietcombank · quét VietQR hoặc nhập số tài khoản").count(), 1);
    assert.equal(await page.getByText("Đang chờ kết nối cổng thanh toán thẻ").count(), 1);
    assert.ok((await page.evaluate(() => document.documentElement.scrollWidth)) <= width + 1);
  }
  const login = await context.request.post(`${base}/api/auth/login`, {
    data: { email: process.env.EMPLOYER_EMAIL || "nam@trucha.local", password: process.env.EMPLOYER_PASSWORD || "123456" },
  });
  assert.equal(login.ok(), true, `Employer login ${login.status()}`);
  const subscriptions = await context.request.get(`${base}/api/employer/subscriptions`);
  assert.equal(subscriptions.ok(), true);
  const payment = (await subscriptions.json()).data.payment;
  assert.equal(payment.bankName, "Vietcombank");
  assert.equal(payment.account, "1041847331");
  assert.equal(payment.owner, "NGUYEN THI TRUC HA");
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 840 });
    await page.goto(`${base}/dashboard?tab=subscriptions&plan=2`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: "Chọn gói dịch vụ" }).waitFor();
    await page.getByRole("button", { name: /MoMo Quét VietQR/ }).click();
    assert.equal(await page.getByText(/MoMo sẽ chuyển tiền vào tài khoản Vietcombank/).count(), 1);
    await page.getByRole("button", { name: /Visa Chưa kết nối/ }).click();
    assert.equal(await page.getByRole("button", { name: "Chưa hỗ trợ Visa" }).first().isDisabled(), true);
    assert.ok((await page.evaluate(() => document.documentElement.scrollWidth)) <= width + 1);
  }
  const adminContext = await browser.newContext({ viewport: { width: 1280, height: 840 } });
  const adminLogin = await adminContext.request.post(`${base}/api/auth/login`, {
    data: { email: process.env.ADMIN_EMAIL || "admin@gmail.com", password: process.env.ADMIN_PASSWORD || "123456" },
  });
  assert.equal(adminLogin.ok(), true, `Admin login ${adminLogin.status()}`);
  const adminPage = await adminContext.newPage();
  adminPage.on("pageerror", (error) => errors.push(error.message));
  await adminPage.goto(`${base}/dashboard?tab=payments`, { waitUntil: "networkidle" });
  await adminPage.getByRole("heading", { name: "Đối chiếu thanh toán" }).waitFor();
  assert.equal(await adminPage.locator(".inline-error").count(), 0);
  assert.equal(await adminPage.getByRole("link", { name: "Dịch vụ tuyển dụng", exact: true }).count(), 0);
  await adminContext.close();
  const candidateContext = await browser.newContext({ viewport: { width: 1280, height: 840 } });
  const candidatePage = await candidateContext.newPage();
  candidatePage.on("pageerror", (error) => errors.push(error.message));
  await candidatePage.goto(`${base}/login`, { waitUntil: "networkidle" });
  await candidatePage.getByLabel("Email", { exact: true }).fill(process.env.CANDIDATE_EMAIL || "an@gmail.com");
  await candidatePage.getByLabel("Mật khẩu", { exact: true }).fill(process.env.CANDIDATE_PASSWORD || "123456");
  await candidatePage.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await candidatePage.locator(".candidate-dashboard-shell").waitFor();
  await candidatePage.goto(`${base}/jobs`, { waitUntil: "networkidle" });
  assert.equal(await candidatePage.getByRole("link", { name: "Dịch vụ tuyển dụng", exact: true }).count(), 0);
  await candidatePage.goto(`${base}/pricing`, { waitUntil: "networkidle" });
  await candidatePage.waitForURL(`${base}/dashboard`);
  assert.equal(await candidatePage.getByRole("heading", { name: "Dịch vụ tuyển dụng" }).count(), 0);
  await candidateContext.close();
  assert.deepEqual(errors, []);
  console.log("PASS: pricing and employer payment choices at desktop/mobile widths.");
} finally {
  await browser.close();
}
