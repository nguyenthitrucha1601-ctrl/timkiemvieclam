import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const base = process.env.WEB_BASE || "http://localhost:5174";
const wrap = (data) => ({ success: true, message: "OK", data, errorCode: null });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  assert.equal((await context.request.post(`${base}/api/auth/login`, { data: { email: "nam@trucha.local", password: "123456" } })).status(), 200);
  const names = ["Ứng viên Mới 1", "Ứng viên Mới 2", "Ứng viên Đã xem", "Ứng viên Phỏng vấn", "Ứng viên Trúng tuyển", "Ứng viên Từ chối"];
  const applications = ["NEW", "NEW", "VIEWED", "INTERVIEW", "HIRED", "REJECTED"].map((status, index) => ({
    id: 501 + index, job_id: 999001, resume_id: 999101 + index, title: "Tin kiểm thử", job_title: "Tin kiểm thử",
    full_name: names[index], email: `candidate-${index}@test.local`, status, created_at: "2026-11-30T09:00:00",
    message: "Lời nhắn gốc cần được giữ nguyên.", note: "Lời nhắn gốc cần được giữ nguyên.",
  }));
  const allowed = { NEW: ["VIEWED"], VIEWED: ["INTERVIEW", "REJECTED"], INTERVIEW: ["HIRED", "REJECTED"] };
  const patches = [], errors = [];
  let failNext = false, conflictNext = false;
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/api/**", async (route) => {
    const request = route.request(), method = request.method(), path = new URL(request.url()).pathname;
    if (path === "/api/employer/applications" && method === "GET") return route.fulfill({ json: wrap(applications) });
    if (path === "/api/employer/jobs" && method === "GET") return route.fulfill({ json: wrap([{ id: 999001, title: "Tin kiểm thử" }]) });
    if (path.startsWith("/api/employer/applications/") && method === "PATCH") {
      const app = applications.find((item) => item.id === Number(path.split("/").at(-1)));
      const body = request.postDataJSON();
      assert.ok(allowed[app.status]?.includes(body.status), `Invalid UI transition ${app.status} -> ${body.status}`);
      assert.deepEqual(Object.keys(body), ["status"], "Status buttons must preserve the application note");
      patches.push({ id: app.id, status: body.status });
      await new Promise((resolve) => setTimeout(resolve, 100));
      if (failNext) {
        failNext = false;
        return route.fulfill({ status: 500, json: { success: false, message: "Lỗi cập nhật thử nghiệm.", data: null, errorCode: "TEST" } });
      }
      if (conflictNext) {
        conflictNext = false;
        app.status = "HIRED";
        return route.fulfill({ status: 409, json: { success: false, message: "Đơn vừa được cập nhật.", data: null, errorCode: "CONFLICT" } });
      }
      app.status = body.status;
      return route.fulfill({ json: wrap({}) });
    }
    assert.equal(method, "GET", `Unexpected real write: ${method} ${path}`);
    return route.continue();
  });
  await page.goto(`${base}/dashboard?tab=applications`);
  const table = page.locator(".employer-apps-table");
  await table.locator("tbody tr").first().waitFor();
  const row = (index) => table.locator("tbody tr").filter({ hasText: names[index] });
  const action = (index, name) => row(index).getByRole("button", { name, exact: true });
  const status = (index) => row(index).locator(".employer-app-status-badge");
  const eye = (index) => action(index, "Xem hồ sơ ứng viên");
  const interview = (index) => action(index, "Hẹn phỏng vấn");
  const hire = (index) => action(index, "Đồng ý trúng tuyển");
  const reject = (index) => action(index, "Từ chối hồ sơ");
  const modal = page.locator(".employer-modal-card");
  async function waitStatus(index, value) {
    await page.waitForFunction(({ name, value }) => [...document.querySelectorAll('.employer-apps-table tbody tr')].some((node) => node.textContent.includes(name) && node.querySelector('.employer-app-status-badge')?.textContent.trim() === value), { name: names[index], value });
  }
  async function checkActions(index, expected) {
    assert.deepEqual(await Promise.all([interview(index), hire(index), reject(index)].map((button) => button.isEnabled())), expected, names[index]);
  }
  assert.equal((await status(0).innerText()).trim(), "Mới ứng tuyển");
  assert.equal((await status(1).innerText()).trim(), "Mới ứng tuyển");
  await checkActions(0, [false, false, false]);
  await checkActions(2, [true, false, true]);
  await checkActions(3, [false, true, true]);
  await checkActions(4, [false, false, false]);
  assert.equal(await eye(4).isEnabled(), true);
  console.log("PASS correct labels for odd/even IDs and allowed buttons at each status");

  await eye(0).evaluate((button) => { button.click(); button.click(); });
  await modal.waitFor();
  await modal.locator('.employer-app-status-badge').getByText("Đã xem", { exact: true }).waitFor();
  assert.ok((await modal.innerText()).includes(applications[0].message));
  await modal.locator(".employer-modal-close-btn").click();
  await waitStatus(0, "Đã xem");
  assert.equal(patches.length, 1);
  await checkActions(0, [true, false, true]);
  await interview(0).click();
  await waitStatus(0, "Hẹn phỏng vấn");
  await checkActions(0, [false, true, true]);
  await hire(0).click();
  await waitStatus(0, "Trúng tuyển");
  await checkActions(0, [false, false, false]);
  const beforeView = patches.length;
  await eye(0).click();
  await modal.waitFor();
  await modal.locator(".employer-modal-close-btn").click();
  assert.equal(patches.length, beforeView);
  assert.deepEqual(patches.slice(0, 3).map((item) => item.status), ["VIEWED", "INTERVIEW", "HIRED"]);
  console.log("PASS new -> viewed -> interview -> hired; repeated view sends no extra status update");

  await reject(2).click();
  await waitStatus(2, "Từ chối");
  await checkActions(2, [false, false, false]);
  await reject(3).click();
  await waitStatus(3, "Từ chối");
  await checkActions(3, [false, false, false]);
  const filter = page.locator(".employer-apps-filter-item select").nth(1);
  await filter.selectOption("REJECTED");
  assert.equal(await table.locator("tbody .employer-app-status-badge").count(), 3);
  await checkActions(5, [false, false, false]);
  await filter.selectOption("NEW");
  assert.equal(await table.locator("tbody .employer-app-status-badge").count(), 1);
  assert.equal((await status(1).innerText()).trim(), "Mới ứng tuyển");
  await filter.selectOption("ALL");
  console.log("PASS rejection paths and filters match real status values");

  failNext = true;
  await eye(1).click();
  await modal.waitFor();
  await page.getByRole("status").filter({ hasText: "Lỗi cập nhật thử nghiệm" }).waitFor();
  await modal.locator(".employer-modal-close-btn").click();
  await checkActions(1, [false, false, false]);
  await eye(1).click();
  await modal.locator('.employer-app-status-badge').getByText("Đã xem", { exact: true }).waitFor();
  await modal.locator(".employer-modal-close-btn").click();
  await waitStatus(1, "Đã xem");
  conflictNext = true;
  await interview(1).click();
  await waitStatus(1, "Trúng tuyển");
  await checkActions(1, [false, false, false]);
  await page.getByRole("status").filter({ hasText: "Trạng thái hồ sơ đã thay đổi" }).waitFor();
  assert.ok(applications.every((app) => app.message === "Lời nhắn gốc cần được giữ nguyên."));
  assert.deepEqual(errors, []);
  console.log("PASS failure/retry, concurrent-update refresh and preserved messages; all status writes mocked");
} finally {
  await browser.close();
}
