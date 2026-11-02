import { chromium } from "playwright-core";

const browser = await chromium.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true,
});

try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });

  await page.goto("http://localhost:5174/login");
  await page.getByLabel("Email", { exact: true }).fill("an@gmail.com");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("123456");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await page.waitForURL("**/dashboard");
  await page.goto("http://localhost:5174/jobs");
  await page.waitForTimeout(600);

  // Take screenshot of top header
  const header = page.locator(".site-header");
  await header.screenshot({
    path: "test-artifacts/header_verified.png",
  });
  console.log("Header screenshot saved to test-artifacts/header_verified.png");
} finally {
  await browser.close();
}
