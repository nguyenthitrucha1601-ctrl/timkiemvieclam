import { chromium } from "playwright-core";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
const root = path.resolve("../bao-cao/anh-giao-dien-2026-11-30"), base = "http://localhost:5174";
const manifestPath = path.join(root, "danh-sach-anh.json");
const data = JSON.parse(await readFile(manifestPath, "utf8"));
const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const writes = [];
async function session(email) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2, reducedMotion: "reduce", locale: "vi-VN", timezoneId: "Asia/Ho_Chi_Minh" });
  await context.route("**/api/**", route => {
    if (route.request().method() === "GET") return route.continue();
    writes.push(`${route.request().method()} ${new URL(route.request().url()).pathname}`);
    return route.abort();
  });
  if (email) {
    const response = await context.request.post(`${base}/api/auth/login`, { data: { email, password: "123456" } });
    if (!response.ok()) throw new Error("Login failed");
  }
  const page = await context.newPage(); page.setDefaultTimeout(12000);
  return { page, context };
}
async function settle(page) {
  await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await page.locator(".boot-screen").waitFor({ state: "hidden" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
}
async function go(page, route) {
  await page.goto(`${base}${route}`);
  if (route.startsWith("/dashboard")) await page.locator(".dashboard-shell").waitFor();
  await settle(page);
}
async function shot(page, group, name, caption, note = "") {
  const existing = data.images.find(item => item.file.endsWith(`_${name}.png`));
  const number = existing?.number || String(data.images.length + 1).padStart(2, "0");
  const file = existing?.file || `${group}/${number}_${name}.png`;
  await settle(page); await page.mouse.move(1, 1);
  await page.screenshot({ path: path.join(root, file), animations: "disabled" });
  if (!existing) data.images.push({ number, file, caption, note, url: page.url() });
  else { existing.note = note; existing.url = page.url(); }
  await writeFile(manifestPath, JSON.stringify(data, null, 2));
  console.log(`CAPTURE ${number} ${caption}`);
}
try {
  const { page: c } = await session("an@gmail.com");
  await go(c, "/dashboard?tab=applications");
  await c.locator('.cand-app-card').first().waitFor().catch(() => {});
  const search = c.locator('input[placeholder*="Tìm"]').first();
  if (await search.count()) await search.fill("fff");
  const hired = c.locator(".cand-hired-banner").first();
  await hired.waitFor();
  await hired.scrollIntoViewIfNeeded();
  await shot(c, "02_ung_vien", "ket_qua_trung_tuyen", "Giao diện kết quả trúng tuyển và hướng dẫn liên hệ doanh nghiệp", "Hiển thị kết quả của đơn đã có sẵn; không thay đổi trạng thái hồ sơ.");
  const { page: p } = await session();
  await go(p, "/jobs/68");
  const overview = p.locator("#overview");
  if (await overview.count()) await overview.scrollIntoViewIfNeeded();
  else await p.evaluate(() => window.scrollTo(0, 600));
  await shot(p, "01_cong_khai", "noi_dung_cong_viec", "Giao diện mô tả công việc, yêu cầu và quyền lợi");
  const { page: e } = await session("nam@trucha.local");
  await go(e, "/dashboard?tab=applications");
  await e.locator(".employer-apps-table tbody tr").first().waitFor();
  const select = e.locator(".employer-apps-select").first();
  const option = await select.locator("option").evaluateAll(options => options.find(option => option.textContent.includes("Thực tập sinh IT"))?.value);
  if (option) await select.selectOption(option);
  await shot(e, "03_nha_tuyen_dung", "quan_ly_ung_vien", "Giao diện tiếp nhận hồ sơ và xử lý ứng viên", "Lọc theo tin Thực tập sinh IT để thể hiện các trạng thái hồ sơ.");
  await go(e, "/dashboard?tab=subscriptions&plan=3");
  await e.locator(".emp-qr-modal, .emp-checkout-modal, [role=dialog]").last().waitFor();
  await settle(e);
  await shot(e, "03_nha_tuyen_dung", "xem_truoc_thanh_toan", "Hộp thoại xem trước thông tin chuyển khoản gói dịch vụ", "Xem trước trên giao diện; không tạo đơn mới, không xác nhận hay thực hiện thanh toán.");
  data.issues = data.issues.filter(issue => issue.task !== "chinh_sua_cong_ty");
  data.captureNotes = ["Hồ sơ doanh nghiệp hiện chỉnh sửa trực tiếp tại trang; chức năng này đã được chụp trong ảnh 19."];
  data.blockedWrites.push(...writes);
  await writeFile(manifestPath, JSON.stringify(data, null, 2));
  console.log(JSON.stringify({ images: data.images.length, blockedWrites: writes, issues: data.issues }));
} finally { await browser.close(); }
