import { chromium } from "playwright-core";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const base = process.env.WEB_BASE || "http://localhost:5174";
const output = path.resolve(process.env.REPORT_OUTPUT || "../bao-cao/anh-giao-dien-2026-11-30");
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const manifest = [], issues = [], blockedWrites = [];
const groups = { public: "01_cong_khai", candidate: "02_ung_vien", employer: "03_nha_tuyen_dung", admin: "04_quan_tri" };
let sequence = 0;
const escape = text => String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
async function persist() {
  await writeFile(path.join(output, "danh-sach-anh.json"), JSON.stringify({ capturedAt: new Date().toISOString(), source: base, viewport: "1440 × 1000; PNG 2x", images: manifest, issues, blockedWrites }, null, 2));
  const rows = manifest.map(item => `${item.number}. ${item.caption}\n   Tệp: ${item.file}\n   Trang: ${item.url}\n${item.note ? `   Ghi chú: ${item.note}\n` : ""}`).join("\n");
  await writeFile(path.join(output, "CHU_THICH_ANH.txt"), "ẢNH GIAO DIỆN WEBSITE TRUCHA\n\nCác ảnh chụp từ website đang chạy. Biểu mẫu được điền để minh họa, không gửi thay đổi.\nDùng ảnh PNG chính để chèn vào báo cáo. Thư mục toan_trang chứa ảnh dài tham khảo.\nCó thể thay số hình bên dưới theo chương của báo cáo.\n\n" + rows, "utf8");
  const cards = manifest.map(item => `<article><a href="${encodeURI(item.file)}"><img src="${encodeURI(item.file)}" alt="${escape(item.caption)}" loading="lazy"></a><h2>Hình ${item.number}. ${escape(item.caption)}</h2><p>${escape(item.file)}</p>${item.note ? `<p>${escape(item.note)}</p>` : ""}${item.fullFile ? `<a href="${encodeURI(item.fullFile)}">Xem ảnh toàn trang</a>` : ""}</article>`).join("\n");
  await writeFile(path.join(output, "XEM_ANH.html"), `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ảnh báo cáo TRUCHA</title><style>body{margin:0;background:#fdfafb;color:#2b141e;font:16px/1.5 system-ui}header{padding:32px 5%;background:#fff;border-bottom:1px solid #f0d8de}h1{color:#581c33;margin:0}main{padding:28px 5%;display:grid;grid-template-columns:repeat(auto-fit,minmax(360px,1fr));gap:24px}article{background:#fff;border:1px solid #f0d8de;border-radius:12px;padding:16px;min-width:0}img{width:100%;display:block;aspect-ratio:1.44;object-fit:contain;background:#fdfafb}h2{font-size:17px}p{font-size:13px;color:#7d5a67;overflow-wrap:anywhere}a{color:#a43b55}</style><header><h1>Ảnh giao diện TRUCHA</h1><p>${manifest.length} ảnh chính · Ảnh PNG độ phân giải cao · Bấm ảnh để mở bản đầy đủ</p><a href="CHU_THICH_ANH.txt">Danh sách chú thích để chèn vào báo cáo</a></header><main>${cards}</main></html>`, "utf8");
}
async function settle(page) {
  await page.waitForLoadState("networkidle", { timeout: 10000 }).catch(() => {});
  await page.locator(".boot-screen").waitFor({ state: "hidden", timeout: 10000 });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(async () => {
    await Promise.race([Promise.allSettled([...document.images].map(image => image.decode())), new Promise(resolve => setTimeout(resolve, 2500))]);
  });
  await page.waitForTimeout(250);
}
async function go(page, route) {
  await page.goto(`${base}${route}`, { waitUntil: "domcontentloaded" });
  if (route.startsWith("/dashboard")) await page.locator(".dashboard-shell").waitFor();
  await settle(page);
}
async function capture(page, group, name, caption, { full = false, note = "" } = {}) {
  await settle(page);
  await page.mouse.move(2, 2);
  const number = String(++sequence).padStart(2, "0"), file = `${groups[group]}/${number}_${name}.png`;
  await page.screenshot({ path: path.join(output, file), animations: "disabled", fullPage: false });
  let fullFile;
  if (full && await page.evaluate(() => document.documentElement.scrollHeight > innerHeight + 100)) {
    fullFile = `toan_trang/${number}_${name}_toan_trang.png`;
    await page.screenshot({ path: path.join(output, fullFile), animations: "disabled", fullPage: true });
  }
  manifest.push({ number, caption, file, fullFile, url: page.url(), note });
  await persist();
  console.log(`CAPTURE ${number} ${caption}`);
}
async function task(name, run) {
  try { await run(); } catch (error) {
    issues.push({ task: name, error: error.message });
    await persist();
    console.log(`ISSUE ${name}: ${error.message.split("\n")[0]}`);
  }
}
async function context(email) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2, reducedMotion: "reduce", locale: "vi-VN", timezoneId: "Asia/Ho_Chi_Minh" });
  await context.route("**/api/**", route => {
    const request = route.request(), url = new URL(request.url());
    if (request.method() === "GET" || url.pathname === "/api/auth/login") return route.continue();
    blockedWrites.push(`${request.method()} ${url.pathname}`);
    return route.abort();
  });
  if (email) {
    const response = await context.request.post(`${base}/api/auth/login`, { data: { email, password: "123456" } });
    if (!response.ok()) throw new Error(`Login failed: ${response.status()}`);
  }
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  page.on("pageerror", error => issues.push({ task: page.url(), error: error.message }));
  return { context, page };
}
async function get(context, route) {
  const response = await context.request.get(`${base}/api${route}`);
  if (!response.ok()) throw new Error(`GET ${route}: ${response.status()}`);
  const payload = await response.json(); return payload.data ?? payload;
}

try {
  for (const directory of [...Object.values(groups), "toan_trang"]) await mkdir(path.join(output, directory), { recursive: true });
  const publicSession = await context(), p = publicSession.page;
  const list = await get(publicSession.context, "/jobs?limit=100");
  const jobs = list.items || list;
  const job = jobs.find(item => item.id === 68) || jobs.find(item => item.title.length > 30) || jobs[0];
  console.log(`Using public job ${job.id}. Output: ${output}`);
  for (const [route, name, caption, full] of [
    ["/", "trang_chu", "Giao diện trang chủ", true],
    ["/login", "dang_nhap", "Giao diện đăng nhập", false],
    ["/register", "dang_ky_ung_vien", "Giao diện đăng ký tài khoản ứng viên", false],
  ]) await task(name, async () => { await go(p, route); await capture(p, "public", name, caption, { full }); });
  await task("dang_ky_nha_tuyen_dung", async () => {
    await go(p, "/register");
    await p.getByRole("button", { name: /Nhà tuyển dụng/ }).click();
    await capture(p, "public", "dang_ky_nha_tuyen_dung", "Giao diện đăng ký tài khoản nhà tuyển dụng");
  });
  for (const [route, name, caption, full] of [
    ["/jobs?keyword=phần%20mềm", "tim_kiem_viec_lam", "Giao diện tìm kiếm và lọc việc làm", true],
    [`/jobs/${job.id}`, "chi_tiet_viec_lam", "Giao diện chi tiết tin tuyển dụng", true],
    ["/companies", "danh_sach_doanh_nghiep", "Giao diện danh sách doanh nghiệp", true],
    [`/companies/${job.company_id}`, "ho_so_doanh_nghiep", "Giao diện hồ sơ doanh nghiệp", true],
    ["/articles", "goc_nghe_nghiep", "Giao diện góc nghề nghiệp", false],
    ["/pricing", "dich_vu_tuyen_dung", "Giao diện giới thiệu gói dịch vụ tuyển dụng", false],
  ]) await task(name, async () => { await go(p, route); await capture(p, "public", name, caption, { full }); });

  const candidateSession = await context("an@gmail.com"), c = candidateSession.page;
  await task("tong_quan_ung_vien", async () => { await go(c, "/dashboard"); await capture(c, "candidate", "tong_quan", "Giao diện tổng quan ứng viên"); });
  await task("ho_so_cv", async () => {
    await go(c, "/dashboard?tab=resumes");
    await c.locator('.resume-pdf-canvas[data-rendered="true"]').first().waitFor({ timeout: 20000 }).catch(() => {});
    await capture(c, "candidate", "ho_so_cv", "Giao diện quản lý hồ sơ và xem trước CV", { full: true });
  });
  await task("ung_tuyen", async () => {
    await go(c, `/jobs/${job.id}`);
    await c.getByRole("button", { name: "Ứng tuyển ngay", exact: true }).click();
    await c.getByRole("dialog").last().waitFor();
    await capture(c, "candidate", "hop_thoai_ung_tuyen", "Hộp thoại chọn hồ sơ và gửi đơn ứng tuyển", { note: "Chụp biểu mẫu trước khi gửi; không tạo thêm đơn ứng tuyển." });
  });
  await task("da_ung_tuyen", async () => {
    await go(c, "/dashboard?tab=applications");
    const search = c.locator('input[placeholder*="Tìm"]').first();
    if (await search.count()) await search.fill("phần mềm");
    await capture(c, "candidate", "da_ung_tuyen", "Giao diện theo dõi các đơn đã ứng tuyển");
  });
  for (const [tab, name, caption] of [
    ["saved", "viec_da_luu", "Giao diện việc làm đã lưu"],
    ["notifications", "thong_bao", "Giao diện thông báo của ứng viên"],
    ["account", "tai_khoan", "Giao diện cập nhật tài khoản ứng viên"],
  ]) await task(`candidate_${tab}`, async () => { await go(c, `/dashboard?tab=${tab}`); await capture(c, "candidate", name, caption, { full: tab === "account" }); });

  const employerSession = await context("nam@trucha.local"), e = employerSession.page;
  for (const [tab, name, caption] of [
    ["overview", "tong_quan", "Giao diện tổng quan nhà tuyển dụng"],
    ["company", "doanh_nghiep", "Giao diện quản lý doanh nghiệp của nhà tuyển dụng"],
  ]) await task(`employer_${tab}`, async () => { await go(e, `/dashboard?tab=${tab}`); await capture(e, "employer", name, caption); });
  await task("chinh_sua_cong_ty", async () => {
    await go(e, "/dashboard?tab=company");
    const edit = e.getByRole("button", { name: "Chỉnh sửa", exact: true }).first();
    // The current company workspace edits fields directly on the page.
    if (!await edit.count()) return;
    await edit.click();
    await e.locator(".employer-modal-card").waitFor();
    await capture(e, "employer", "chinh_sua_doanh_nghiep", "Hộp thoại cập nhật thông tin doanh nghiệp");
  });
  await task("quan_ly_tin", async () => {
    await go(e, "/dashboard?tab=jobs");
    await e.locator(".employer-jobs-search-box input").fill("viên");
    await capture(e, "employer", "tin_tuyen_dung", "Giao diện quản lý tin tuyển dụng");
    await e.locator(".employer-jobs-table tbody tr").filter({ hasText: "Nhân viên phát triển phần mềm" }).getByRole("button", { name: /Xem chi tiết tin/ }).click();
    await capture(e, "employer", "chi_tiet_tin", "Hộp thoại xem chi tiết tin của nhà tuyển dụng");
  });
  await task("dang_tin_3_buoc", async () => {
    await go(e, "/dashboard?tab=jobs&create=1");
    const modal = e.locator(".job-editor-modal");
    await modal.waitFor();
    await modal.getByLabel("Tiêu đề", { exact: true }).fill("Thực tập sinh Frontend React");
    const catalogs = await get(employerSession.context, "/employer/catalogs");
    const category = catalogs.categories.find(item => item.name.includes("Phần mềm")) || catalogs.categories[0];
    const location = catalogs.locations.find(item => item.name.includes("Cần Thơ")) || catalogs.locations[0];
    await modal.getByLabel("Ngành nghề", { exact: true }).selectOption(String(category.id));
    await modal.getByLabel("Địa điểm", { exact: true }).selectOption(String(location.id));
    await modal.getByLabel("Hình thức làm việc", { exact: true }).selectOption("Thuc tap");
    await modal.getByLabel("Cấp bậc", { exact: true }).fill("Thực tập sinh");
    await modal.getByLabel("Địa chỉ chi tiết", { exact: true }).fill("285 Đường 30 Tháng 4, Ninh Kiều, Cần Thơ");
    await modal.getByLabel("Số lượng tuyển", { exact: true }).fill("2");
    await modal.getByRole("button", { name: "Lương thỏa thuận", exact: true }).click();
    await capture(e, "employer", "dang_tin_buoc_1", "Đăng tin tuyển dụng – bước 1: Thông tin công việc", { note: "Biểu mẫu minh họa, chưa lưu tin." });
    await modal.getByRole("button", { name: /Tiếp/ }).click();
    await modal.getByLabel("Mô tả công việc", { exact: true }).fill("Tham gia xây dựng giao diện website bằng React.\nPhối hợp với nhóm phát triển để hoàn thiện chức năng và kiểm thử giao diện.");
    await modal.getByLabel("Yêu cầu", { exact: true }).fill("Có kiến thức HTML, CSS, JavaScript và React.\nCó tinh thần học hỏi và khả năng làm việc nhóm.");
    await capture(e, "employer", "dang_tin_buoc_2", "Đăng tin tuyển dụng – bước 2: Mô tả và kỹ năng yêu cầu", { note: "Biểu mẫu minh họa, chưa lưu tin." });
    await modal.getByRole("button", { name: /Tiếp/ }).click();
    const benefits = modal.locator('textarea[name="benefits"]');
    await benefits.fill("Được hướng dẫn bởi lập trình viên có kinh nghiệm.\nMôi trường làm việc thân thiện, có hỗ trợ thực tập.");
    await modal.locator('input[type="date"]').fill("2027-01-31");
    await capture(e, "employer", "dang_tin_buoc_3", "Đăng tin tuyển dụng – bước 3: Quyền lợi và hạn nộp", { note: "Biểu mẫu minh họa, chưa lưu tin." });
  });
  await task("quan_ly_ung_vien", async () => {
    await go(e, "/dashboard?tab=applications");
    const select = e.locator(".employer-apps-select").first();
    if (await select.count()) {
      const option = await select.locator("option").evaluateAll(options => options.find(option => option.textContent.includes("Thực tập sinh IT"))?.value);
      if (option) await select.selectOption(option);
    }
    await capture(e, "employer", "quan_ly_ung_vien", "Giao diện tiếp nhận hồ sơ và xử lý ứng viên");
  });
  for (const [tab, name, caption] of [
    ["subscriptions", "goi_dich_vu", "Giao diện gói dịch vụ và lịch sử đăng ký"],
    ["notifications", "thong_bao", "Giao diện thông báo của nhà tuyển dụng"],
    ["account", "tai_khoan", "Giao diện tài khoản nhà tuyển dụng"],
  ]) await task(`employer_${tab}`, async () => { await go(e, `/dashboard?tab=${tab}`); await capture(e, "employer", name, caption, { full: tab === "subscriptions" }); });

  const adminSession = await context("admin@gmail.com"), a = adminSession.page;
  for (const [tab, name, caption] of [
    ["overview", "tong_quan", "Giao diện tổng quan quản trị viên"],
    ["users", "nguoi_dung", "Giao diện quản lý người dùng"],
    ["jobs", "tin_tuyen_dung", "Giao diện quản lý tin tuyển dụng của quản trị viên"],
    ["categories", "nganh_nghe", "Giao diện quản lý ngành nghề"],
    ["locations", "dia_diem", "Giao diện quản lý địa điểm"],
    ["skills", "ky_nang", "Giao diện quản lý kỹ năng"],
    ["payments", "thanh_toan", "Giao diện quản lý đơn thanh toán"],
    ["notifications", "thong_bao", "Giao diện thông báo của quản trị viên"],
    ["account", "tai_khoan", "Giao diện quản lý tài khoản quản trị viên"],
  ]) await task(`admin_${tab}`, async () => { await go(a, `/dashboard?tab=${tab}`); await capture(a, "admin", name, caption); });
  await persist();
  console.log(JSON.stringify({ images: manifest.length, issues, blockedWrites, output }, null, 2));
} finally { await browser.close(); }
