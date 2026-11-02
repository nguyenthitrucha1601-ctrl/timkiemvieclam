import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});
try {
  const page = await browser.newPage({ viewport: { width: 1365, height: 900 } });
  await page.goto('http://localhost:5174/', { waitUntil: 'networkidle' });
  await page.locator('.featured-office-card img').first().waitFor();
  const featuredPhotos = await page.locator('.featured-office-card img').evaluateAll(
    (images) => images.filter((image) => image.naturalWidth > 0).length,
  );
  if (featuredPhotos !== 3) throw new Error(`Home: ${featuredPhotos}/3 office photos loaded`);
  await page.locator('.featured-offices-section').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'test-artifacts/home-real-media.png' });
  await page.goto('http://localhost:5174/#company-photos', { waitUntil: 'networkidle' });
  const anchorTop = await page.locator('#company-photos').evaluate((section) => section.getBoundingClientRect().top);
  console.log(`Photo anchor top: ${Math.round(anchorTop)}px`);
  if (anchorTop > 110 || anchorTop < 0) throw new Error('Photo anchor did not scroll into view');

  await page.goto('http://localhost:5174/companies', { waitUntil: 'networkidle' });
  await page.locator('.company-card-photo').first().waitFor();
  await page.locator('.company-card-photo').evaluateAll((images) => images.forEach((image) => { image.loading = 'eager'; }));
  await page.waitForFunction(() => [...document.querySelectorAll('.company-card-photo')].every((image) => image.complete));
  const directoryPhotos = await page.locator('.company-card-photo').evaluateAll(
    (images) => images.filter((image) => image.naturalWidth > 0).length,
  );
  if (directoryPhotos !== 12) throw new Error(`Directory page 1: ${directoryPhotos}/12 images loaded`);
  if (await page.getByText('Giải pháp Số An Hòa').count()) throw new Error('Sample company is visible');
  await page.goto('http://localhost:5174/companies?page=2', { waitUntil: 'networkidle' });
  await page.locator('.company-card-photo').first().waitFor();
  await page.locator('.company-card-photo').evaluateAll((images) => images.forEach((image) => { image.loading = 'eager'; }));
  await page.waitForFunction(() => [...document.querySelectorAll('.company-card-photo')].every((image) => image.complete));
  const secondPagePhotos = await page.locator('.company-card-photo').evaluateAll(
    (images) => images.filter((image) => image.naturalWidth > 0).length,
  );
  if (secondPagePhotos !== 5) throw new Error(`Directory page 2: ${secondPagePhotos}/5 images loaded`);
  console.log(`Home: ${featuredPhotos} photos; directory: ${directoryPhotos + secondPagePhotos}/17 images`);
  await page.screenshot({ path: 'test-artifacts/companies-real-media.png' });

  for (const id of [34, 35, 37, 42, 43, 44]) {
    await page.goto(`http://localhost:5174/companies/${id}`, { waitUntil: 'networkidle' });
    await page.locator('.company-profile-title h1').waitFor();
    const result = await page.evaluate(() => ({
      name: document.querySelector('.company-profile-title h1')?.textContent,
      address: document.querySelector('.company-address-item p')?.textContent,
      logo: document.querySelector('.company-profile-logo img')?.getAttribute('src'),
      logoLoaded: document.querySelector('.company-profile-logo img')?.naturalWidth > 0,
      cover: getComputedStyle(document.querySelector('.company-profile-cover')).backgroundImage,
      source: document.querySelector('.company-address-source')?.href,
    }));
    console.log(id, JSON.stringify(result));
    if (!result.logoLoaded || !result.source) throw new Error(`Company ${id}: logo or source missing`);
    if ([34, 35, 43].includes(id)) {
      await page.screenshot({ path: `test-artifacts/company-${id}-real-media.png`, fullPage: false });
    }
  }
} finally {
  await browser.close();
}
