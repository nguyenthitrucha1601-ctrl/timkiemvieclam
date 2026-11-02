import { chromium } from 'playwright-core';

const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1200, height: 760 } });
  const login = await context.request.post('http://localhost:5174/api/auth/login', {
    data: { email: process.env.EMPLOYER_EMAIL || 'nam@trucha.local', password: process.env.EMPLOYER_PASSWORD || '123456' },
  });
  if (!login.ok()) throw new Error(`Employer login failed: ${login.status()}`);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const [width, height, suffix] of [[1200, 760, 'desktop'], [390, 844, 'mobile']]) {
    await page.setViewportSize({ width, height });
    for (const tab of ['overview', 'company', 'jobs', 'applications', 'notifications', 'account']) {
      await page.goto(`http://localhost:5174/dashboard${tab === 'overview' ? '' : `?tab=${tab}`}`, { waitUntil: 'networkidle' });
      await page.screenshot({ path: `test-artifacts/employer-${tab}-${suffix}.png` });
      const size = await page.evaluate(() => document.documentElement.scrollWidth);
      if (size > width + 1) throw new Error(`${tab} ${suffix}: horizontal overflow ${size}`);
    }
  }
  await page.locator('.mobile-dash-menu').click();
  await page.getByRole('button', { name: 'Tin tuyển dụng' }).click();
  if (!page.url().includes('tab=jobs')) throw new Error('Employer sidebar navigation failed');
  await page.setViewportSize({ width: 1200, height: 760 });
  await page.goto('http://localhost:5174/dashboard?tab=jobs', { waitUntil: 'networkidle' });
  const expiredFilter = page.getByRole('button', { name: /Hết hạn/ });
  const expiredCount = Number((await expiredFilter.textContent()).match(/\d+/)?.[0] || 0);
  await expiredFilter.click();
  if (await page.locator('.employer-job-card').count() !== expiredCount) throw new Error('Expired job filter failed');
  if (expiredCount) {
    await page.getByRole('button', { name: 'Gia hạn tin' }).first().click();
    await page.getByRole('dialog', { name: 'Sửa tin tuyển dụng' }).waitFor();
    await page.getByRole('button', { name: 'Đóng', exact: true }).click();
  }
  await page.goto('http://localhost:5174/dashboard?tab=company', { waitUntil: 'networkidle' });
  await page.getByLabel('Tên công ty', { exact: true }).fill('Công ty thử bản xem trước');
  await page.locator('.employer-company-preview h3').getByText('Công ty thử bản xem trước').waitFor();
  for (const width of [901, 1000, 1100, 1280]) {
    await page.setViewportSize({ width, height: 760 });
    const size = await page.evaluate(() => document.documentElement.scrollWidth);
    if (size > width + 1) throw new Error(`Intermediate width ${width}: horizontal overflow ${size}`);
  }
  if (errors.length) throw new Error(errors.join('\n'));
  console.log('Employer pages loaded.');
} finally {
  await browser.close();
}
