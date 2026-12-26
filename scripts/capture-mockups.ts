import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const OUT = path.resolve(__dirname, '..', 'docs', 'mockups', 'v3', 'screenshots');
fs.mkdirSync(OUT, { recursive: true });

const files = ['home.html', 'workbench.html', 'car-data-only.html', 'garage.html'];

async function capture() {
  const args = ['--ignore-gpu-blocklist', '--enable-gpu-rasterization'];
  const launch = () =>
    chromium.launch({ channel: 'msedge', headless: true, args }).catch(() =>
      chromium.launch({ headless: true, args })
    );

  const browser = await launch();

  for (const file of files) {
    const fullPath = path.resolve(__dirname, '..', 'docs', 'mockups', 'v3', file);
    const fileUrl = `file://${fullPath.replace(/\\/g, '/')}`;

    // Desktop: 1440x900
    const pageDesk = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await pageDesk.goto(fileUrl, { waitUntil: 'load' });
    await pageDesk.evaluate(() => (window as any).setViewport?.('desktop'));
    await pageDesk.waitForTimeout(500);
    const deskPng = path.join(OUT, `${path.parse(file).name}_1440x900.png`);
    await pageDesk.screenshot({ path: deskPng, fullPage: true });
    await pageDesk.close();

    // Mobile: 390x844
    const pagePhone = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await pagePhone.goto(fileUrl, { waitUntil: 'load' });
    await pagePhone.evaluate(() => (window as any).setViewport?.('phone'));
    await pagePhone.waitForTimeout(500);
    const phonePng = path.join(OUT, `${path.parse(file).name}_390x844.png`);
    await pagePhone.screenshot({ path: phonePng, fullPage: true });
    await pagePhone.close();

    console.log(`Captured ${file} -> desktop & phone`);
  }

  await browser.close();
  console.log('All mockups captured successfully.');
}

capture().catch((e) => {
  console.error(e);
  process.exit(1);
});
