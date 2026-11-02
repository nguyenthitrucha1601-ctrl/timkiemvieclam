import { chromium } from "playwright-core";
import { mkdir } from "node:fs/promises";

await mkdir("test-artifacts/logos-check", { recursive: true });
const browser = await chromium.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true,
});

const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

console.log("Capturing Home Page...");
await page.goto("http://localhost:5174/", { waitUntil: "networkidle" });
await page.screenshot({ path: "test-artifacts/logos-check/01_home_logos.png" });

console.log("Capturing Jobs Page...");
await page.goto("http://localhost:5174/jobs", { waitUntil: "networkidle" });
await page.screenshot({ path: "test-artifacts/logos-check/02_jobs_logos.png" });

console.log("Capturing Companies Page...");
await page.goto("http://localhost:5174/companies", { waitUntil: "networkidle" });
await page.screenshot({ path: "test-artifacts/logos-check/03_companies_logos.png" });

// Find first company link
const companyLink = await page.$("a.company-card");
if (companyLink) {
  console.log("Capturing Company Profile...");
  await companyLink.click();
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: "test-artifacts/logos-check/04_company_profile_logo.png" });
}

await browser.close();
console.log("All screenshots saved in test-artifacts/logos-check");
