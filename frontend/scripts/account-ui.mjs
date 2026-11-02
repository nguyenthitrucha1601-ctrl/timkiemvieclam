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
  await mkdir("test-artifacts/account", { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage(),
    errors = [],
    blocked = [],
    profileWrites = [],
    passwordWrites = [];
  let session,
    profile,
    profileMode = "failure",
    passwordMode = "failure",
    loadFailure = false,
    releaseProfile,
    releasePassword;
  const envelope = (data) => ({
    success: true,
    message: "Thành công.",
    data,
    errorCode: null,
  });
  const failure = (message) => ({
    success: false,
    message,
    data: null,
    errorCode: "TEST_ERROR",
  });
  page.on("pageerror", (error) => errors.push(error.message));
  // Guard EVERY API mutation: profile/password changes are memory fixtures,
  // never the demo accounts. Only real login/logout affect server memory.
  await context.route("**/api/**", async (route) => {
    const request = route.request(),
      method = request.method(),
      path = new URL(request.url()).pathname;
    if (path === "/api/auth/me" && method === "GET")
      return route.fulfill({ json: envelope(session) });
    if (path === "/api/auth/profile" && method === "GET")
      return loadFailure
        ? route.fulfill({
            status: 503,
            json: failure("Không tải được thông tin liên hệ."),
          })
        : route.fulfill({ json: envelope(profile) });
    if (path === "/api/auth/profile" && method === "PATCH") {
      const body = request.postDataJSON();
      profileWrites.push(body);
      assert.deepEqual(Object.keys(body).sort(), [
        "address",
        "birthDate",
        "fullName",
        "gender",
        "phone",
      ]);
      if (profileMode === "failure")
        return route.fulfill({
          status: 503,
          json: failure("Lưu thông tin chưa thành công."),
        });
      if (profileMode === "held")
        await new Promise((resolve) => {
          releaseProfile = resolve;
        });
      profile = { ...profile, ...body };
      session = { ...session, fullName: body.fullName };
      return route.fulfill({ json: envelope(session) });
    }
    if (path === "/api/auth/password" && method === "POST") {
      const body = request.postDataJSON();
      passwordWrites.push(body);
      assert.deepEqual(Object.keys(body).sort(), [
        "currentPassword",
        "newPassword",
      ]);
      if (passwordMode === "failure")
        return route.fulfill({
          status: 400,
          json: failure("Mật khẩu hiện tại không đúng."),
        });
      if (passwordMode === "held")
        await new Promise((resolve) => {
          releasePassword = resolve;
        });
      return route.fulfill({
        json: envelope({
          message: "Đã đổi mật khẩu và đăng xuất các phiên khác.",
        }),
      });
    }
    if (
      method === "GET" ||
      ["/api/auth/login", "/api/auth/logout"].includes(path)
    )
      return route.continue();
    blocked.push(`${method} ${path}`);
    return route.abort("blockedbyclient");
  });
  async function login(email) {
    const response = await context.request.post(`${base}/api/auth/login`, {
      data: { email, password: "123456" },
    });
    assert.equal(response.status(), 200);
    session = (await response.json()).data;
    profile = {
      ...session,
      phone: "0901234567",
      birthDate: "1998-04-12",
      gender: "Nam",
      address: "Quận 1, TP. Hồ Chí Minh",
    };
  }
  async function ready() {
    await page.goto(`${base}/dashboard?tab=account`);
    await page.waitForFunction(
      () =>
        document.querySelector('input[name="fullName"]') &&
        !document.querySelector('input[name="fullName"]').disabled,
    );
  }
  await login("an@gmail.com");
  await ready();
  const name = page.getByLabel("Họ và tên", { exact: true }),
    phone = page.getByLabel("Số điện thoại", { exact: true }),
    birthDate = page.getByLabel("Ngày sinh", { exact: true }),
    gender = page.getByLabel("Giới tính", { exact: true }),
    address = page.getByLabel("Địa chỉ", { exact: true });
  const current = page.getByLabel("Mật khẩu hiện tại", { exact: true }),
    fresh = page.getByLabel("Mật khẩu mới", { exact: true }),
    confirm = page.getByLabel("Xác nhận mật khẩu mới", { exact: true });
  assert.equal(await phone.inputValue(), "0901234567");
  assert.equal(await birthDate.inputValue(), "1998-04-12");
  assert.equal(await gender.inputValue(), "Nam");
  assert.equal(await address.inputValue(), "Quận 1, TP. Hồ Chí Minh");
  assert.equal(
    await page
      .getByLabel("Email đăng nhập", { exact: true })
      .getAttribute("readonly"),
    "",
  );
  assert.equal(
    await page
      .getByRole("button", { name: "Lưu thông tin", exact: true })
      .isDisabled(),
    true,
  );
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: "test-artifacts/account/desktop.png",
    fullPage: true,
  });
  await name.fill("   ");
  await page
    .getByRole("button", { name: "Lưu thông tin", exact: true })
    .click();
  await page
    .getByRole("alert")
    .filter({ hasText: "Vui lòng nhập họ và tên." })
    .waitFor();
  assert.equal(await name.getAttribute("aria-invalid"), "true");
  assert.equal(
    await name.evaluate((element) => element === document.activeElement),
    true,
  );
  await name.fill("  Nguyễn Văn An Mới  ");
  await birthDate.fill("1999-05-10");
  await gender.selectOption("Nu");
  await address.fill("Quận 3, TP. Hồ Chí Minh");
  await phone.fill("abc");
  await page
    .getByRole("button", { name: "Lưu thông tin", exact: true })
    .click();
  await page
    .getByRole("alert")
    .filter({ hasText: "Số điện thoại chỉ gồm số" })
    .waitFor();
  assert.equal(profileWrites.length, 0);
  await phone.fill("+84912345678");
  assert.equal(
    await page.locator(".account-save-state").textContent(),
    "Chưa lưu",
  );
  await page
    .getByRole("button", { name: "Lưu thông tin", exact: true })
    .click();
  await page
    .getByRole("alert")
    .filter({ hasText: "Lưu thông tin chưa thành công." })
    .waitFor();
  assert.equal(await name.inputValue(), "  Nguyễn Văn An Mới  ");
  assert.equal(await phone.inputValue(), "+84912345678");
  assert.equal(await birthDate.inputValue(), "1999-05-10");
  assert.equal(await gender.inputValue(), "Nu");
  assert.equal(await address.inputValue(), "Quận 3, TP. Hồ Chí Minh");
  assert.equal(session.fullName, "Nguyễn Văn An");
  profileMode = "held";
  await page
    .getByRole("button", { name: "Lưu thông tin", exact: true })
    .evaluate((button) => {
      button.click();
      button.click();
    });
  await page
    .getByRole("button", { name: "Đang lưu thông tin…", exact: true })
    .waitFor();
  assert.equal(profileWrites.length, 2);
  assert.equal(await phone.isDisabled(), true);
  assert.equal(
    await page
      .getByRole("button", { name: "Đổi mật khẩu", exact: true })
      .isDisabled(),
    true,
  );
  assert.ok(releaseProfile);
  releaseProfile();
  await page.waitForFunction(
    () =>
      document.querySelector(".user-label strong")?.textContent ===
      "Nguyễn Văn An Mới",
  );
  assert.equal(
    (await page.locator(".sidebar-user strong").textContent()).trim(),
    "Nguyễn Văn An Mới",
  );
  assert.equal(await name.inputValue(), "Nguyễn Văn An Mới");
  assert.equal(
    await page.locator(".account-save-state").textContent(),
    "Đã lưu",
  );
  await name.fill("Thay đổi tạm thời");
  await phone.fill("0911111111");
  await page.getByRole("button", { name: "Hủy thay đổi", exact: true }).click();
  assert.equal(await phone.inputValue(), "+84912345678");
  assert.equal(await birthDate.inputValue(), "1999-05-10");
  assert.equal(await gender.inputValue(), "Nu");
  assert.equal(await address.inputValue(), "Quận 3, TP. Hồ Chí Minh");
  assert.equal(await name.inputValue(), "Nguyễn Văn An Mới");
  assert.equal(profileWrites.length, 2);
  profileMode = "success";
  await phone.fill("");
  await page
    .getByRole("button", { name: "Lưu thông tin", exact: true })
    .click();
  await page.waitForFunction(
    () =>
      document.querySelector(".account-save-state")?.textContent === "Đã lưu",
  );
  assert.equal(profile.phone, "");
  assert.equal(profile.birthDate, "1999-05-10");
  assert.equal(profile.gender, "Nu");
  assert.equal(profile.address, "Quận 3, TP. Hồ Chí Minh");
  assert.ok(
    (await page.locator(".account-preview-contact").innerText()).includes(
      "Chưa cập nhật số điện thoại",
    ),
  );
  await page.reload();
  await page.waitForFunction(
    () =>
      document.querySelector('input[name="fullName"]')?.value ===
      "Nguyễn Văn An Mới",
  );
  assert.equal(await phone.inputValue(), "");

  await page.getByRole("button", { name: "Đổi mật khẩu", exact: true }).click();
  await page
    .getByRole("alert")
    .filter({ hasText: "Nhập mật khẩu hiện tại." })
    .waitFor();
  assert.equal(
    await current.evaluate((element) => element === document.activeElement),
    true,
  );
  await current.fill("123456");
  await fresh.fill("short");
  await confirm.fill("short");
  await page.getByRole("button", { name: "Đổi mật khẩu", exact: true }).click();
  await page
    .getByRole("alert")
    .filter({ hasText: "ít nhất 8 ký tự" })
    .waitFor();
  await fresh.fill("NewPassword123!");
  await confirm.fill("Different123!");
  await page.getByRole("button", { name: "Đổi mật khẩu", exact: true }).click();
  await page
    .getByRole("alert")
    .filter({ hasText: "Mật khẩu xác nhận không khớp." })
    .waitFor();
  await fresh.fill("ấ".repeat(25));
  await confirm.fill("ấ".repeat(25));
  await page.getByRole("button", { name: "Đổi mật khẩu", exact: true }).click();
  await page
    .getByRole("alert")
    .filter({ hasText: "quá dài khi có tiếng Việt hoặc emoji" })
    .waitFor();
  assert.equal(passwordWrites.length, 0);
  await fresh.fill("NewPassword123!");
  await confirm.fill("NewPassword123!");
  await page
    .getByRole("button", { name: "Hiện mật khẩu mới", exact: true })
    .click();
  assert.equal(await fresh.getAttribute("type"), "text");
  await page
    .getByRole("button", { name: "Ẩn mật khẩu mới", exact: true })
    .click();
  assert.equal(await fresh.getAttribute("type"), "password");
  await page.getByRole("button", { name: "Đổi mật khẩu", exact: true }).click();
  await page
    .getByRole("alert")
    .filter({ hasText: "Mật khẩu hiện tại không đúng." })
    .waitFor();
  assert.equal(await fresh.inputValue(), "NewPassword123!");
  passwordMode = "held";
  await page
    .getByRole("button", { name: "Hiện mật khẩu hiện tại", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Đổi mật khẩu", exact: true })
    .evaluate((button) => {
      button.click();
      button.click();
    });
  await page
    .getByRole("button", { name: "Đang đổi mật khẩu…", exact: true })
    .waitFor();
  assert.equal(passwordWrites.length, 2);
  assert.equal(await name.isDisabled(), true);
  assert.ok(releasePassword);
  releasePassword();
  await page.locator(".account-success").waitFor();
  assert.equal(await current.inputValue(), "");
  assert.equal(await fresh.inputValue(), "");
  assert.equal(await confirm.inputValue(), "");
  assert.equal(await current.getAttribute("type"), "password");
  assert.equal(
    await page.locator(".user-label strong").textContent(),
    "Nguyễn Văn An Mới",
  );
  await page.setViewportSize({ width: 900, height: 1000 });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  );
  await page.screenshot({
    path: "test-artifacts/account/mobile.png",
    fullPage: true,
  });
  await name.focus();
  await page.keyboard.press("Tab");
  assert.equal(
    await page
      .getByLabel("Ngày sinh", { exact: true })
      .evaluate((element) => element === document.activeElement),
    true,
  );
  await page.setViewportSize({ width: 1440, height: 1000 });
  await name.fill("N".repeat(90));
  await page
    .getByRole("button", { name: "Lưu thông tin", exact: true })
    .click();
  await page.waitForFunction(
    () =>
      document.querySelector(".account-save-state")?.textContent === "Đã lưu",
  );
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
    "Long names must fit the header/sidebar/preview",
  );
  loadFailure = true;
  await page.reload();
  await page
    .getByRole("alert")
    .filter({ hasText: "Không tải được thông tin liên hệ." })
    .waitFor();
  assert.equal(await phone.isDisabled(), true);
  assert.equal(
    await page
      .getByRole("button", { name: "Lưu thông tin", exact: true })
      .isDisabled(),
    true,
  );
  loadFailure = false;
  await page.getByRole("button", { name: "Thử lại", exact: true }).click();
  await page.waitForFunction(
    () => !document.querySelector('input[name="phone"]').disabled,
  );
  for (const [email, roleLabel, target] of [
    ["nam@trucha.local", "Nhà tuyển dụng", "company"],
    ["admin@gmail.com", "Quản trị viên", "overview"],
  ]) {
    await login(email);
    await ready();
    assert.equal(
      await page.locator(".account-role-badge").textContent(),
      roleLabel,
    );
    assert.equal(
      await page.locator(".account-quick a").first().getAttribute("href"),
      `/dashboard?tab=${target}`,
    );
    await page.screenshot({
      path: `test-artifacts/account/${target}.png`,
      fullPage: true,
    });
  }
  assert.deepEqual(blocked, []);
  assert.deepEqual(errors, []);
  console.log(
    JSON.stringify({
      status: "PASS",
      scenarios: [
        "reference layout and prefilled phone",
        "readonly login email",
        "name and phone validation",
        "live preview and unsaved indicator",
        "failed save preserves draft",
        "save duplicate guard",
        "header and sidebar sync",
        "cancel edits",
        "clear phone and reload",
        "password required/minimum/confirmation/UTF-8 validation",
        "password visibility",
        "password failure preserves fields",
        "password duplicate guard and reset",
        "tablet/mobile/keyboard",
        "long names",
        "profile load failure and retry",
        "employer/admin role links",
      ],
      mockProfileWrites: profileWrites.length,
      mockPasswordWrites: passwordWrites.length,
      databaseWrites: 0,
    }),
  );
} finally {
  await browser.close();
}
