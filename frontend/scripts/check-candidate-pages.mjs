import { chromium } from 'playwright-core';

const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1200, height: 760 } });
  const login = await context.request.post('http://localhost:5174/api/auth/login', {
    data: { email: process.env.CANDIDATE_EMAIL || 'an@gmail.com', password: process.env.CANDIDATE_PASSWORD || '123456' },
  });
  if (!login.ok()) throw new Error(`Candidate login failed: ${login.status()}`);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const tab of ['overview', 'resumes', 'applications', 'saved', 'notifications', 'account']) {
    await page.goto(`http://localhost:5174/dashboard${tab === 'overview' ? '' : `?tab=${tab}`}`, { waitUntil: 'networkidle' });
    await page.screenshot({ path: `test-artifacts/candidate-${tab}-after.png` });
    const overflow = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, viewport: window.innerWidth, offenders: [...document.querySelectorAll('*')].filter((node) => node.getBoundingClientRect().right > window.innerWidth + 2).slice(0, 5).map((node) => node.className?.baseVal ?? node.className) }));
    if (overflow.width > overflow.viewport + 1) throw new Error(`${tab}: horizontal overflow ${JSON.stringify(overflow)}`);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  for (const tab of ['overview', 'resumes', 'applications', 'saved', 'notifications', 'account']) {
    await page.goto(`http://localhost:5174/dashboard${tab === 'overview' ? '' : `?tab=${tab}`}`, { waitUntil: 'networkidle' });
    await page.screenshot({ path: `test-artifacts/candidate-${tab}-mobile.png` });
    const overflow = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, viewport: window.innerWidth, offenders: [...document.querySelectorAll('*')].filter((node) => node.getBoundingClientRect().right > window.innerWidth + 2).slice(0, 5).map((node) => node.className?.baseVal ?? node.className) }));
    if (overflow.width > overflow.viewport + 1) throw new Error(`${tab} mobile: horizontal overflow ${JSON.stringify(overflow)}`);
  }
  await page.locator('.mobile-dash-menu').click();
  await page.getByRole('button', { name: 'Hồ sơ & CV' }).click();
  if (!page.url().includes('tab=resumes')) throw new Error('Candidate sidebar navigation failed');
  for (const width of [901, 1000, 1100, 1280]) {
    await page.setViewportSize({ width, height: 760 });
    const layout = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, offenders: [...document.querySelectorAll('*')].filter((node) => node.getBoundingClientRect().right > window.innerWidth + 2).slice(0, 8).map((node) => node.className?.baseVal ?? node.className) }));
    if (layout.width > width + 1) throw new Error(`Intermediate width ${width}: horizontal overflow ${JSON.stringify(layout)}`);
  }
  if (errors.length) throw new Error(errors.join('\n'));
  console.log('Candidate pages loaded.');
} finally {
  await browser.close();
}
