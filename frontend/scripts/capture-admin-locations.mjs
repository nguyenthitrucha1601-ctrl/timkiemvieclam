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
  await page.getByLabel("Email", { exact: true }).fill("admin@gmail.com");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("123456");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await page.waitForURL("**/dashboard");

  await page.goto("http://localhost:5174/dashboard?tab=locations");
  await page.waitForSelector(".management-row");
  await page.waitForTimeout(600);

  await page.screenshot({
    path: "test-artifacts/admin_locations_verified.png",
    fullPage: true,
  });
  console.log("Screenshot saved to test-artifacts/admin_locations_verified.png");
} finally {
  await browser.close();
}
