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
  await mkdir("test-artifacts/resumes", { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1050 },
  });
  const document = await context.newPage();
  await document.setContent(
    '<h1>CV TEST</h1><p>Frontend Developer - PDF preview fixture</p><div style="break-before:page"><h2>PAGE TWO</h2><p>Experience and skills</p></div>',
  );
  const pdf = await document.pdf({ format: "A4" });
  await document.close();
  const page = await context.newPage(),
    errors = [],
    blocked = [],
    writes = [];
  let rows = [
    {
      id: 901,
      title: "CV Frontend Developer",
      visibility: "Cong khai",
      file_path: "fixture.pdf",
    },
    {
      id: 902,
      title: "CV Marketing",
      visibility: "An",
      file_path: "fixture.docx",
    },
  ];
  let missingFile = false,
    malformedPdf = false,
    listFailure = false,
    failUpload = false,
    releaseUpload,
    holdUpload = false;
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
  page.on("dialog", (dialog) => dialog.accept());
  // No database writes are allowed through this guard. Only login/logout change real memory sessions.
  await context.route("**/api/**", async (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname,
      method = request.method();
    if (path === "/api/candidate/resumes" && method === "GET")
      return listFailure
        ? route.fulfill({
            status: 503,
            json: failure("Không tải được danh sách hồ sơ."),
          })
        : route.fulfill({ json: envelope(rows) });
    if (/^\/api\/resumes\/\d+$/.test(path) && method === "GET") {
      const id = Number(path.split("/").at(-1)),
        row = rows.find((item) => item.id === id);
      if (!row)
        return route.fulfill({
          status: 403,
          json: failure("Bạn không có quyền xem hồ sơ này."),
        });
      return route.fulfill({
        json: envelope({
          ...row,
          full_name: "Ứng viên Demo",
          email: "an@gmail.com",
          phone: "0900000000",
          address: "TP. Hồ Chí Minh",
        }),
      });
    }
    if (/^\/api\/files\/resumes\/\d+$/.test(path)) {
      const id = Number(path.split("/").at(-1)),
        row = rows.find((item) => item.id === id);
      if (method === "GET") {
        if (missingFile)
          return route.fulfill({
            status: 404,
            json: failure("Tệp không còn tồn tại."),
          });
        // Match the real backend's attachment/octet-stream response.
        return route.fulfill({
          contentType: "application/octet-stream",
          headers: {
            "Content-Disposition": 'attachment; filename="document.pdf"',
          },
          body: malformedPdf
            ? Buffer.from("%PDF-broken fixture")
            : row?.file_path.endsWith(".pdf")
              ? pdf
              : Buffer.from("Word fixture"),
        });
      }
      if (method === "POST") {
        writes.push(`${method} ${path}`);
        if (failUpload)
          return route.fulfill({
            status: 400,
            json: failure("Nội dung file không hợp lệ."),
          });
        if (holdUpload)
          await new Promise((resolve) => {
            releaseUpload = resolve;
          });
        row.file_path = "uploaded.pdf";
        return route.fulfill({ json: envelope({ message: "Đã tải CV lên." }) });
      }
    }
    if (path === "/api/candidate/resumes" && method === "POST") {
      const body = request.postDataJSON();
      assert.ok(body.title.trim());
      writes.push(`${method} ${path}`);
      rows = [{ id: 903, ...body, file_path: null }, ...rows];
      return route.fulfill({ json: envelope({ id: 903 }) });
    }
    if (/^\/api\/candidate\/resumes\/\d+$/.test(path)) {
      const id = Number(path.split("/").at(-1));
      writes.push(`${method} ${path}`);
      if (method === "PUT") {
        rows = rows.map((row) =>
          row.id === id ? { ...row, ...request.postDataJSON() } : row,
        );
        return route.fulfill({ json: envelope({}) });
      }
      if (method === "DELETE") {
        if (id === 901)
          return route.fulfill({
            status: 409,
            json: failure("Không thể xóa hồ sơ đã ứng tuyển."),
          });
        rows = rows.filter((row) => row.id !== id);
        return route.fulfill({ json: envelope({}) });
      }
    }
    if (
      method === "GET" ||
      ["/api/auth/login", "/api/auth/logout"].includes(path)
    )
      return route.continue();
    blocked.push(`${method} ${path}`);
    return route.abort("blockedbyclient");
  });
  // Authentication changes only the backend's in-memory session. Also works
  // against the production preview, where demo buttons are intentionally off.
  const login = await context.request.post(`${base}/api/auth/login`, {
    data: { email: "an@gmail.com", password: "123456" },
  });
  assert.equal(login.status(), 200);
  await page.goto(`${base}/dashboard?tab=resumes`);
  await page
    .getByRole("heading", { name: "Hồ sơ & CV", exact: true })
    .waitFor();
  await page.evaluate(() => document.fonts.ready);
  const frame = page.locator('.resume-pdf-canvas[data-rendered="true"]');
  await frame.waitFor();
  assert.ok(
    (
      await page
        .getByRole("link", { name: "Tải CV", exact: true })
        .getAttribute("href")
    ).startsWith("blob:"),
  );
  assert.ok(
    (await page.locator(".resume-pdf-text").textContent()).includes(
      "Frontend Developer",
    ),
  );
  assert.ok(
    await frame.evaluate((canvas) => {
      const pixels = canvas
        .getContext("2d")
        .getImageData(0, 0, canvas.width, canvas.height).data;
      let dark = 0;
      for (let index = 0; index < pixels.length; index += 4)
        if (pixels[index] < 100 && pixels[index + 3] > 200) dark++;
      return dark > 100 && dark < (canvas.width * canvas.height) / 2;
    }),
  );
  await page
    .getByRole("button", { name: "Trang PDF tiếp", exact: true })
    .click();
  await page.waitForFunction(() =>
    document
      .querySelector(".resume-pdf-text")
      ?.textContent.includes("PAGE TWO"),
  );
  await frame.waitFor();
  assert.ok(
    (await page.locator(".resume-pdf-pagination").innerText()).includes(
      "Trang 2 / 2",
    ),
  );
  await page
    .getByRole("button", { name: "Trang PDF trước", exact: true })
    .click();
  await page.waitForFunction(() =>
    document
      .querySelector(".resume-pdf-text")
      ?.textContent.includes("Frontend Developer"),
  );
  await frame.waitFor();
  await page.screenshot({
    path: "test-artifacts/resumes/desktop.png",
    fullPage: true,
  });
  await page
    .getByLabel("Tên hồ sơ", { exact: true })
    .fill("CV Frontend đã cập nhật");
  await page.getByLabel("Trạng thái hồ sơ", { exact: true }).selectOption("An");
  await page.getByRole("button", { name: "Lưu hồ sơ", exact: true }).click();
  await page
    .getByRole("button", { name: /CV Frontend đã cập nhật.*Ẩn/ })
    .waitFor();
  assert.equal(rows.find((row) => row.id === 901).visibility, "An");

  await page.getByRole("button", { name: /CV Marketing.*Ẩn/ }).click();
  await page.getByRole("heading", { name: "Tệp Word đã sẵn sàng" }).waitFor();
  assert.equal(await frame.count(), 0);
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("link", { name: "Tải file Word", exact: true }).click();
  assert.equal((await downloadEvent).suggestedFilename(), "CV Marketing.docx");
  const fileInput = page.getByLabel("Tải file CV", { exact: true });
  const before = writes.length;
  await fileInput.setInputFiles({
    name: "CV.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("invalid"),
  });
  await page.getByRole("alert").filter({ hasText: "Chỉ chấp nhận" }).waitFor();
  await fileInput.setInputFiles({
    name: "large.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.alloc(5 * 1024 * 1024 + 1),
  });
  await page
    .getByRole("alert")
    .filter({ hasText: "không vượt quá 5 MB" })
    .waitFor();
  assert.equal(writes.length, before);
  failUpload = true;
  await fileInput.setInputFiles({
    name: "invalid-content.pdf",
    mimeType: "application/pdf",
    buffer: pdf,
  });
  await page
    .getByRole("alert")
    .filter({ hasText: "Nội dung file không hợp lệ." })
    .waitFor();
  assert.equal(rows.find((row) => row.id === 902).file_path, "fixture.docx");
  failUpload = false;

  await page.getByRole("button", { name: "Tạo hồ sơ", exact: true }).click();
  assert.equal(
    await page.getByRole("button", { name: "Chọn file CV" }).isDisabled(),
    true,
  );
  await page.getByLabel("Tên hồ sơ", { exact: true }).fill("   ");
  await page.getByRole("button", { name: "Lưu hồ sơ", exact: true }).click();
  await page
    .getByRole("alert")
    .filter({ hasText: "Vui lòng nhập tên hồ sơ." })
    .waitFor();
  await page.getByLabel("Tên hồ sơ", { exact: true }).fill("CV mới cho demo");
  await page.getByRole("button", { name: "Lưu hồ sơ", exact: true }).click();
  await page
    .getByRole("button", { name: /CV mới cho demo.*Chưa tải CV/ })
    .waitFor();
  assert.equal(rows.length, 3);
  holdUpload = true;
  await page.locator(".resume-dropzone").evaluate(
    (element, data) => {
      const transfer = new DataTransfer();
      transfer.items.add(
        new File([new Uint8Array(data)], "dragged-cv.pdf", {
          type: "application/pdf",
        }),
      );
      element.dispatchEvent(
        new DragEvent("drop", { bubbles: true, dataTransfer: transfer }),
      );
    },
    [...pdf],
  );
  await page
    .getByRole("button", { name: "Đang xử lý…", exact: true })
    .waitFor();
  assert.equal(
    await page
      .getByRole("button", { name: "Tạo hồ sơ", exact: true })
      .isDisabled(),
    true,
  );
  assert.equal(
    await page.getByRole("button", { name: "Chọn file CV" }).isDisabled(),
    true,
  );
  assert.ok(releaseUpload);
  releaseUpload();
  holdUpload = false;
  await frame.waitFor();
  await page
    .getByRole("button", { name: /CV mới cho demo.*Có CV đính kèm/ })
    .waitFor();
  await page.screenshot({
    path: "test-artifacts/resumes/uploaded.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Xóa hồ sơ", exact: true }).click();
  await page.getByRole("button", { name: /CV Frontend đã cập nhật/ }).waitFor();
  assert.equal(rows.length, 2);
  await page.getByRole("button", { name: /CV Frontend đã cập nhật/ }).click();
  await page.getByRole("button", { name: "Xóa hồ sơ", exact: true }).click();
  await page
    .getByRole("alert")
    .filter({ hasText: "Không thể xóa hồ sơ đã ứng tuyển." })
    .waitFor();
  assert.equal(rows.length, 2);

  missingFile = true;
  await page.goto(`${base}/resumes/901`);
  await page
    .getByRole("alert")
    .filter({ hasText: "Tệp không còn tồn tại." })
    .waitFor();
  assert.equal(await frame.count(), 0);
  missingFile = false;
  await page.getByRole("button", { name: "Thử lại", exact: true }).click();
  await frame.waitFor();
  malformedPdf = true;
  await page.reload();
  await page
    .getByRole("alert")
    .filter({ hasText: "Không thể đọc bản xem trước PDF." })
    .waitFor();
  assert.equal(
    await page.getByRole("link", { name: "Tải CV", exact: true }).count(),
    1,
  );
  malformedPdf = false;
  await page.reload();
  await frame.waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-artifacts/resumes/reader-mobile.png",
    fullPage: true,
  });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  );
  await page.goto(`${base}/resumes/904`);
  await page
    .getByRole("alert")
    .filter({ hasText: "Bạn không có quyền xem hồ sơ này." })
    .waitFor();
  assert.equal(await frame.count(), 0);
  await page.goto(`${base}/dashboard?tab=resumes`);
  await frame.waitFor();
  await page.screenshot({
    path: "test-artifacts/resumes/mobile.png",
    fullPage: true,
  });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  );
  rows = [];
  await page.reload();
  await page
    .getByText("Chưa có hồ sơ. Bắt đầu bằng việc tạo hồ sơ và tải CV của bạn.")
    .waitFor();
  assert.equal(
    await page.getByRole("button", { name: "Chọn file CV" }).isDisabled(),
    true,
  );
  listFailure = true;
  await page.reload();
  await page
    .getByRole("alert")
    .filter({ hasText: "Không tải được danh sách hồ sơ." })
    .waitFor();
  assert.equal(
    await page
      .getByRole("status")
      .filter({ hasText: "Đang tải hồ sơ…" })
      .count(),
    0,
  );
  listFailure = false;
  await page
    .getByRole("button", { name: "Tải lại danh sách", exact: true })
    .click();
  await page
    .getByText("Chưa có hồ sơ. Bắt đầu bằng việc tạo hồ sơ và tải CV của bạn.")
    .waitFor();
  assert.deepEqual(blocked, []);
  assert.deepEqual(errors, []);
  console.log(
    JSON.stringify({
      status: "PASS",
      scenarios: [
        "PDF canvas rendering and pagination",
        "edit",
        "Word download",
        "file validation",
        "upload failure",
        "create",
        "drag/drop upload and busy state",
        "delete",
        "delete conflict",
        "missing file and retry",
        "malformed PDF download fallback",
        "access denied",
        "mobile",
        "empty list",
        "list failure and retry",
      ],
      mockWrites: writes.length,
      databaseWrites: 0,
    }),
  );
} finally {
  await browser.close();
}
