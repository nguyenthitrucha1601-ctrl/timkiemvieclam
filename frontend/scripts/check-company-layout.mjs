import { chromium } from 'playwright-core';

const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const [width, height, suffix] of [[1440, 900, 'desktop'], [390, 844, 'mobile']]) {
    await page.setViewportSize({ width, height });
    await page.goto('http://localhost:5174/companies', { waitUntil: 'networkidle' });
    await page.screenshot({ path: `test-artifacts/company-layout-${suffix}.png` });
    const layout = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      firstCardTop: document.querySelector('.company-card')?.getBoundingClientRect().top,
      resultsTop: document.querySelector('.results-heading')?.getBoundingClientRect().top,
    }));
    if (layout.width > width + 1) throw new Error(`${suffix}: horizontal overflow ${layout.width}`);
    if (layout.firstCardTop > (suffix === 'desktop' ? 400 : 450)) throw new Error(`${suffix}: company cards start too low at ${layout.firstCardTop}px`);
    console.log(suffix, layout);
  }
  if (errors.length) throw new Error(errors.join('\n'));
} finally {
  await browser.close();
}
