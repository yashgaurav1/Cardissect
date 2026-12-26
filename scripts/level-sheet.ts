/**
 * Contact sheet of any dissection levels for any cars, at rest after the animation.
 *   npx tsx scripts/level-sheet.ts --out=<file.png> [--cars=a,b] [--levels=1,2,3,4] [--part=<id>] [--cols=2] [--size=1440x900] [--dark]
 * Needs a QA build on ACCEPTANCE_URL (npm run start:verify).
 */
import { launchQaBrowser } from './acceptanceChecks';

const arg = (n: string) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const BASE = process.env.ACCEPTANCE_URL ?? 'http://localhost:3100';
const cars = (arg('cars') ?? 'ferrari-f40').split(',');
const levels = (arg('levels') ?? '1,2,3,4').split(',');
const [w, h] = (arg('size') ?? '1440x900').split('x').map(Number);

(async () => {
  const browser = await launchQaBrowser();
  const jobs = cars.flatMap((c) => levels.map((l) => ({ c, l })));
  const shots: string[] = new Array(jobs.length);
  let next = 0;
  const worker = async () => {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    if (process.argv.includes('--dark')) await page.addInitScript(() => localStorage.setItem('cardissect-backdrop', 'dark'));
    while (next < jobs.length) {
      const i = next++;
      const { c, l } = jobs[i];
      await page.goto(`${BASE}/car/${c}?level=${l}${arg('part') ? `&part=${arg('part')}` : ''}`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => (window as any).__cardissect_render_info?.calls > 5, null, { timeout: 45000 });
      await page.waitForTimeout(c === 'porsche-911-gt3-rs-992' ? 5000 : 3000);
      shots[i] = (await page.screenshot({ type: 'jpeg', quality: 88 })).toString('base64');
    }
    await page.close();
  };
  await Promise.all(Array.from({ length: Math.min(3, jobs.length) }, worker));
  const sheet = await browser.newPage({ viewport: { width: 1600, height: 100 } });
  await sheet.setContent(`<style>body{margin:0;display:grid;grid-template-columns:repeat(${arg('cols') ?? 2},1fr);gap:4px;background:#444}img{width:100%;display:block}</style>${shots.map((s) => `<img src="data:image/jpeg;base64,${s}">`).join('')}`);
  await sheet.screenshot({ path: arg('out') ?? 'levels.png', fullPage: true });
  await browser.close();
})();
