import { chromium } from 'playwright-core';

const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1100 } });
  const login = await context.request.post('http://localhost:5174/api/auth/login', {
    data: { email: process.env.ADMIN_EMAIL || 'admin@gmail.com', password: process.env.ADMIN_PASSWORD || '123456' },
  });
  if (!login.ok()) throw new Error(`Admin login failed: ${login.status()}`);
  const page = await context.newPage();
  await page.goto('http://localhost:5174/dashboard', { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Biểu đồ hoạt động' }).waitFor();
  await page.locator('.admin-activity-loading').waitFor({ state: 'hidden' });
  if (await page.locator('.admin-activity-bar').count() !== 6) throw new Error('Month chart does not have 6 monthly bars');
  await page.getByRole('button', { name: 'Tuần', exact: true }).click();
  await page.locator('.admin-activity-loading').waitFor({ state: 'hidden' });
  await page.locator('.admin-activity-bar').first().waitFor({ state: 'attached' });
  if (await page.locator('.admin-activity-bar').count() !== 7) throw new Error('Week chart does not have 7 daily bars');
  await page.getByRole('button', { name: 'Năm', exact: true }).click();
  await page.locator('.admin-activity-loading').waitFor({ state: 'hidden' });
  await page.locator('.admin-activity-bar').first().waitFor({ state: 'attached' });
  if (await page.locator('.admin-activity-bar').count() !== 5) throw new Error('Year chart does not have 5 yearly bars');
  await page.getByRole('button', { name: 'Tháng', exact: true }).click();
  await page.locator('.admin-activity-loading').waitFor({ state: 'hidden' });
  if (await page.locator('.admin-activity-bar').count() !== 6) throw new Error('Month bars did not reload');
  await page.screenshot({ path: 'test-artifacts/admin-activity-chart.png', fullPage: true });
  await page.setViewportSize({ width: 945, height: 507 });
  const chart = await page.locator('.admin-activity-card').boundingBox();
  if (!chart || chart.y + chart.height > 507) throw new Error(`Chart does not fit in first screen: ${JSON.stringify(chart)}`);
  const visibleBarWidth = await page.locator('.admin-activity-bar').evaluateAll((bars) => Math.max(...bars.filter((bar) => Number(bar.getAttribute('height')) > 0).map((bar) => bar.getBoundingClientRect().width)));
  if (visibleBarWidth < 35) throw new Error(`Bars are still too narrow: ${visibleBarWidth}px`);
  if (await page.locator('.admin-overview-recent-item').count() === 0) throw new Error('Recent activity is missing');
  await page.screenshot({ path: 'test-artifacts/admin-activity-above-fold.png' });
  console.log('Admin chart: 7 days, 6 months, 5 years loaded successfully.');
} finally {
  await browser.close();
}
