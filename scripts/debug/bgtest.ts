import { chromium } from 'playwright';
const out = process.argv[2];
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: false });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto('http://localhost:3000/car/porsche-911-gt3-rs-992');
  await page.waitForTimeout(9000);
  const chain = await page.evaluate(() => {
    const d = [...document.querySelectorAll('div')].find((e) => e.className.toString().startsWith('h-screen w-screen'))!;
    const chain: string[] = []; let e: HTMLElement | null = d;
    while (e) { const cs = getComputedStyle(e); chain.push(`${e.tagName}.${e.className.toString().slice(0, 40)} pos=${cs.position} z=${cs.zIndex} bg=${cs.backgroundColor}`); e = e.parentElement; }
    const canvasWrap = document.querySelector('canvas')!.closest('.fixed')!;
    const order = canvasWrap.compareDocumentPosition(d) & Node.DOCUMENT_POSITION_FOLLOWING ? 'workbench div AFTER canvas' : 'before';
    (d as HTMLElement).style.background = 'transparent';
    return { chain, order };
  });
  console.log(JSON.stringify(chain, null, 1));
  await page.waitForTimeout(500);
  await page.screenshot({ path: out });
  await browser.close();
})();
