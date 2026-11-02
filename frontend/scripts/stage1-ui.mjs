import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const frontendRoot = fileURLToPath(new URL("../", import.meta.url));
const portProbe = createServer();
portProbe.listen(0, "127.0.0.1");
await once(portProbe, "listening");
const port = portProbe.address().port;
await new Promise((resolve, reject) =>
  portProbe.close((err) => (err ? reject(err) : resolve())),
);
const base = "http://127.0.0.1:" + port;
const vite = spawn(
  process.execPath,
  [
    fileURLToPath(new URL("../node_modules/vite/bin/vite.js", import.meta.url)),
    "--host",
    "127.0.0.1",
    "--port",
    String(port),
    "--strictPort",
  ],
  { cwd: frontendRoot, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] },
);
let serverOutput = "";
vite.stdout.on("data", (data) => {
  serverOutput += data.toString();
});
vite.stderr.on("data", (data) => {
  serverOutput += data.toString();
});
let serverError;
vite.on("error", (error) => {
  serverError = error;
});
let browser;
const errors = [];
let passed = 0;

async function fixturePage(role) {
  const context = await browser.newContext();
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on("pageerror", (error) => errors.push(error.message));
  const user = {
    id: role === "ADMIN" ? 1 : 2,
    email: "fixture@example.test",
    fullName: "Test " + role,
    role,
  };
  const job = {
    id: 1,
    title: "UI moderation test job",
    company_name: "Test company",
    status: "OPEN",
    moderation_status: "ALLOWED",
    moderation_reason: null,
    location: "Ha Noi",
    category: "IT",
    work_type: "REMOTE",
    description: "Test job",
    salary_min: 10000000,
    salary_max: 20000000,
    application_count: 1,
  };
  const application = {
    id: 1,
    status: "INTERVIEW",
    full_name: "UI Candidate",
    email: "candidate@example.test",
    job_title: job.title,
    resume_id: 1,
    resume_title: "Test CV",
    interview_at: "2027-01-10T09:00:00",
    interview_place: "Test online meeting",
  };
  const state = {
    user,
    job,
    application,
    history: [],
    mutations: [],
    logoutMode: "success",
    loggedOut: false,
  };
  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.slice(4);
    const method = request.method();
    let data;
    let status = 200;
    if (path === "/auth/me") {
      if (state.loggedOut) {
        status = 401;
        data = { message: "Phiên đã hết hạn." };
      } else data = user;
    } else if (path === "/auth/logout" && method === "POST") {
      if (state.logoutMode !== "success") {
        if (state.logoutMode === "lost-expired") state.loggedOut = true;
        return route.abort("failed");
      }
      state.loggedOut = true;
      data = { message: "Bạn đã đăng xuất." };
    } else if (path === "/notifications/count") data = { unread: 0 };
    else if (path === "/admin/jobs" && method === "GET") data = [job];
    else if (path === "/admin/jobs/1/moderation-history") data = state.history;
    else if (path === "/admin/jobs/1/moderation" && method === "PATCH") {
      const payload = request.postDataJSON();
      state.mutations.push({ path, payload });
      assert.ok(payload.reason.trim());
      job.moderation_status = payload.status;
      job.moderation_reason = payload.reason;
      state.history.unshift({
        id: state.history.length + 1,
        status: payload.status,
        reason: payload.reason,
        admin_name: user.fullName,
        created_at: "2026-10-12T20:00:00",
      });
      data = { message: "Đã cập nhật." };
    } else if (path === "/employer/company")
      data = { id: 1, name: "Test company", verification: "PENDING" };
    else if (path === "/employer/jobs") data = [job];
    else if (path === "/employer/applications" && method === "GET")
      data = [application];
    else if (path === "/employer/applications/1" && method === "PATCH") {
      const payload = request.postDataJSON();
      state.mutations.push({ path, payload });
      application.status = payload.status;
      data = { message: "Đã cập nhật." };
    } else {
      errors.push("Unexpected API request: " + method + " " + path);
      status = 501;
      data = { message: "Unsupported test fixture route." };
    }
    await route.fulfill({
      status,
      contentType: "application/json",
      body: JSON.stringify(data),
    });
  });
  return { context, page, state };
}

try {
  const deadline = Date.now() + 30000;
  while (true) {
    if (serverError) throw serverError;
    if (vite.exitCode !== null)
      throw new Error("Isolated Vite server exited: " + serverOutput);
    try {
      const response = await fetch(base, { signal: AbortSignal.timeout(1000) });
      if (response.ok) break;
    } catch {}
    if (Date.now() > deadline)
      throw new Error("Vite startup timeout: " + serverOutput);
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  browser = await chromium.launch({
    executablePath:
      process.env.CHROME_PATH ||
      "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
  });

  {
    const { context, page, state } = await fixturePage("ADMIN");
    await page.goto(base + "/dashboard?tab=jobs");
    await page.getByRole("button", { name: "Chặn tin", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Chặn tin tuyển dụng" });
    await dialog.getByLabel("Lý do xử lý").fill("  Tin cần kiểm tra  ");
    await dialog.getByRole("button", { name: "Xác nhận chặn tin" }).click();
    await page.getByRole("button", { name: "Gỡ chặn", exact: true }).waitFor();
    assert.equal(state.job.moderation_status, "BLOCKED");
    assert.equal(state.mutations[0].payload.reason, "Tin cần kiểm tra");
    await page.getByRole("button", { name: "Gỡ chặn", exact: true }).click();
    const restore = page.getByRole("dialog", {
      name: "Gỡ chặn tin tuyển dụng",
    });
    await restore
      .locator(".moderation-history-item")
      .filter({ hasText: "Tin cần kiểm tra" })
      .waitFor();
    await restore.getByLabel("Lý do xử lý").fill("Đã kiểm tra nội dung");
    await restore.getByRole("button", { name: "Xác nhận gỡ chặn" }).click();
    await page.getByRole("button", { name: "Chặn tin", exact: true }).waitFor();
    assert.equal(state.job.moderation_status, "ALLOWED");
    assert.equal(state.history.length, 2);
    passed++;
    await context.close();
  }

  {
    const { context, page, state } = await fixturePage("EMPLOYER");
    state.job.status = "CLOSED";
    state.job.moderation_status = "BLOCKED";
    state.job.moderation_reason = "Admin yêu cầu chỉnh sửa";
    await page.goto(base + "/dashboard?tab=jobs");
    await page.getByRole("button", { name: "Mở lại", exact: true }).waitFor();
    assert.equal(
      await page
        .getByRole("button", { name: "Mở lại", exact: true })
        .isDisabled(),
      true,
    );
    await page
      .getByText("Lý do: Admin yêu cầu chỉnh sửa", { exact: true })
      .waitFor();
    assert.equal(state.mutations.length, 0);
    passed++;
    await context.close();
  }

  {
    const { context, page, state } = await fixturePage("EMPLOYER");
    await page.goto(base + "/dashboard?tab=applications");
    await page
      .getByRole("button", { name: "Cập nhật trạng thái", exact: true })
      .click();
    const dialog = page.getByRole("dialog", {
      name: "Cập nhật trạng thái ứng viên",
    });
    await dialog
      .getByRole("button", { name: "Lưu trạng thái", exact: true })
      .click();
    await page.locator(".status-hired").waitFor();
    assert.deepEqual(state.mutations[0].payload, { status: "HIRED" });
    await page.getByText(/Lịch phỏng vấn:/).waitFor();
    await page.getByText(/Test online meeting/).waitFor();
    passed++;
    await context.close();
  }

  for (const [mode, shouldStay] of [
    ["lost-active", true],
    ["lost-expired", false],
    ["success", false],
  ]) {
    const { context, page, state } = await fixturePage("CANDIDATE");
    state.logoutMode = mode;
    await page.goto(base + "/dashboard?tab=account");
    await page.locator(".user-pill").waitFor();
    await page.getByRole("button", { name: "Đăng xuất", exact: true }).click();
    if (shouldStay) {
      await page
        .getByRole("status")
        .filter({ hasText: "Phiên đăng nhập vẫn còn hiệu lực" })
        .waitFor();
      assert.equal(await page.locator(".user-pill").isVisible(), true);
      assert.equal(
        await page
          .getByRole("button", { name: "Đăng xuất", exact: true })
          .isEnabled(),
        true,
      );
    } else {
      await page.waitForURL("**/login");
      await page
        .getByRole("heading", { name: "Đăng nhập", exact: true })
        .waitFor();
      assert.equal(await page.locator(".user-pill").count(), 0);
    }
    passed++;
    await context.close();
  }

  assert.deepEqual(errors, []);
  console.log(
    "PASS: " +
      passed +
      " browser regression scenarios (moderation, interview payload, logout); every API request intercepted, no live database used.",
  );
} finally {
  if (browser) await browser.close();
  if (vite.exitCode === null && !serverError) {
    const stopped = once(vite, "exit");
    vite.kill();
    await stopped;
  }
}
