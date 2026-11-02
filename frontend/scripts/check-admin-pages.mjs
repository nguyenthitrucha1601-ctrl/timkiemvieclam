import { chromium } from 'playwright-core';

const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1120, height: 720 } });
  const login = await context.request.post('http://localhost:5174/api/auth/login', {
    data: { email: process.env.ADMIN_EMAIL || 'admin@gmail.com', password: process.env.ADMIN_PASSWORD || '123456' },
  });
  if (!login.ok()) throw new Error(`Admin login failed: ${login.status()}`);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const tab of ['users', 'jobs', 'categories', 'locations', 'skills']) {
    await page.goto(`http://localhost:5174/dashboard?tab=${tab}`, { waitUntil: 'networkidle' });
    if (tab === 'categories') {
      await page.locator('.category-admin-card').first().waitFor();
      if (await page.locator('.skill-admin-top-card').count() !== 3) throw new Error('Category spotlight is missing');
      await page.screenshot({ path: 'test-artifacts/admin-categories-page.png' });
      await page.setViewportSize({ width: 945, height: 507 });
      await page.screenshot({ path: 'test-artifacts/admin-categories-compact.png' });
      await page.setViewportSize({ width: 390, height: 844 });
      if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) throw new Error('Categories page overflows mobile viewport');
      await page.screenshot({ path: 'test-artifacts/admin-categories-mobile.png' });
      await page.setViewportSize({ width: 1120, height: 720 });
      await page.getByLabel('Tìm ngành nghề').fill('Marketing');
      if (await page.locator('.category-admin-card').count() !== 1) throw new Error('Category search did not filter');
      await page.getByLabel('Tìm ngành nghề').fill('');
      await page.locator('.skill-admin-top-card').first().click();
      const categoryDialog = page.getByRole('dialog');
      await categoryDialog.locator('.skill-admin-related li').first().waitFor();
      await page.screenshot({ path: 'test-artifacts/admin-categories-detail.png' });
      await categoryDialog.getByRole('button', { name: 'Sửa ngành nghề' }).click();
      const editDialog = page.getByRole('dialog', { name: 'Chỉnh sửa ngành nghề' });
      await editDialog.waitFor();
      if (!await editDialog.getByLabel('Tên ngành nghề').inputValue()) throw new Error('Category edit form did not load');
      await editDialog.getByRole('button', { name: 'Đóng', exact: true }).click();
      continue;
    }
    if (tab === 'skills') {
      await page.locator('.skill-admin-card').first().waitFor();
      if (await page.locator('.skill-admin-top-card').count() !== 3) throw new Error('Skill spotlight is missing real usage data');
      await page.screenshot({ path: 'test-artifacts/admin-skills-page.png' });
      await page.setViewportSize({ width: 945, height: 507 });
      await page.screenshot({ path: 'test-artifacts/admin-skills-compact.png' });
      await page.setViewportSize({ width: 390, height: 844 });
      if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) throw new Error('Skills page overflows mobile viewport');
      await page.screenshot({ path: 'test-artifacts/admin-skills-mobile.png' });
      await page.setViewportSize({ width: 1120, height: 720 });
      await page.getByLabel('Lọc mức sử dụng kỹ năng').selectOption('used');
      if (await page.locator('.skill-admin-card').count() === 0) throw new Error('Used skills filter returned no results');
      await page.getByLabel('Lọc mức sử dụng kỹ năng').selectOption('all');
      await page.locator('.skill-admin-top-card').first().click();
      const skillDialog = page.getByRole('dialog');
      await skillDialog.locator('.skill-admin-related li').first().waitFor();
      await page.screenshot({ path: 'test-artifacts/admin-skills-detail.png' });
      await skillDialog.getByRole('button', { name: 'Sửa kỹ năng' }).click();
      const editDialog = page.getByRole('dialog', { name: 'Chỉnh sửa kỹ năng' });
      await editDialog.waitFor();
      if (!await editDialog.getByLabel('Tên kỹ năng').inputValue()) throw new Error('Skill edit form did not load');
      await editDialog.getByRole('button', { name: 'Đóng', exact: true }).click();
      continue;
    }
    const row = page.locator('.management-row').first();
    await row.waitFor();
    await row.getByRole('button', { name: 'Chi tiết' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.waitFor();
    if (await dialog.locator('.admin-detail-facts > div').count() < 2) throw new Error(`Missing details on ${tab}`);
    await page.screenshot({ path: `test-artifacts/admin-${tab}-detail.png` });
    if (tab === 'jobs') {
      const cover = dialog.locator('.admin-detail-cover');
      await cover.waitFor();
      if (!await cover.evaluate((img) => img.complete && img.naturalWidth > 0)) throw new Error('Company cover failed to load');
    }
    await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
    await dialog.waitFor({ state: 'hidden' });
  }
  if (errors.length) throw new Error(errors.join('\n'));
  console.log('Admin pages: users, jobs, categories, locations, skills detail dialogs passed.');
} finally {
  await browser.close();
}
