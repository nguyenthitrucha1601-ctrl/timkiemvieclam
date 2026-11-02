import { chromium } from 'playwright-core';

const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
try {
  for (const [email, label, href] of [
    ['admin@gmail.com', 'Bảng quản trị', '/dashboard'],
    ['nam@trucha.local', 'Đăng tin tuyển dụng', '/dashboard?tab=jobs&create=1'],
    ['an@gmail.com', 'Khám phá việc làm', '/jobs'],
  ]) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const login = await context.request.post('http://localhost:5174/api/auth/login', {
      data: { email, password: process.env.LEGACY13_DEMO_PASSWORD || '123456' },
    });
    if (!login.ok()) throw new Error(`Login failed for ${email}: ${login.status()}`);
    const page = await context.newPage();
    await page.goto('http://localhost:5174/companies', { waitUntil: 'networkidle' });
    const action = page.locator('.site-header .header-post');
    if (await action.textContent() !== label || await action.getAttribute('href') !== href) {
      throw new Error(`Wrong header action for ${email}`);
    }
    if (email === 'admin@gmail.com') {
      await page.goto('http://localhost:5174/dashboard?tab=jobs', { waitUntil: 'networkidle' });
      if (await page.getByRole('button', { name: 'Đăng tin tuyển dụng' }).count()) {
        throw new Error('Admin can see the employer post button');
      }
    }
    if (email === 'nam@trucha.local') {
      for (let attempt = 0; attempt < 2; attempt++) {
        await action.click();
        await page.getByRole('dialog', { name: 'Đăng tin tuyển dụng' }).waitFor();
        if (page.url().includes('create=1')) throw new Error('Create request was not consumed');
        await page.getByRole('button', { name: 'Đóng', exact: true }).click();
      }
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('http://localhost:5174/companies', { waitUntil: 'networkidle' });
      await page.getByRole('button', { name: 'Mở menu' }).click();
      await action.click();
      await page.getByRole('dialog', { name: 'Đăng tin tuyển dụng' }).waitFor();
      if (await page.locator('.site-header .header-menu.open').count()) throw new Error('Mobile menu stayed open');
    }
    await context.close();
  }
  console.log('Header actions match all three roles.');
} finally {
  await browser.close();
}
