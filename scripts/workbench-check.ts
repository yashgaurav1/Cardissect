/**
 * Behaviour check: "Sit inside" on a fleet car and the 911, the address bar, Escape and the Tools panel.
 *   npx tsx scripts/workbench-check.ts [--out=<dir>]     (needs a QA build on ACCEPTANCE_URL)
 */
import { launchQaBrowser } from './acceptanceChecks';

const BASE = process.env.ACCEPTANCE_URL ?? 'http://localhost:3100';
const out = process.argv.find((a) => a.startsWith('--out='))?.slice(6);
let failed = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`); if (!ok) failed++; };

(async () => {
  const browser = await launchQaBrowser();
  await Promise.all([['ferrari-f40', 1], ['porsche-911-gt3-rs-992', 0]].map(async ([slug, cabinLevel]) => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(`${BASE}/car/${slug}`, { waitUntil: 'load' });
    await page.waitForTimeout(4000);
    const state = () => page.evaluate(() => {
      const w = window as any;
      const cam = w.__cardissect_controls.camera;
      const v = w.__cardissectStores.vehicle.getState();
      return { fov: cam.fov as number, at: cam.position.toArray() as number[], yaw: w.__cardissect_controls.azimuthAngle as number, level: v.dissectionLevel, selected: v.selectedPartId, preset: w.__cardissectStores.ui.getState().cameraPreset };
    });
    const isInside = (s: Awaited<ReturnType<typeof state>>) => s.fov > 60 && Math.abs(s.at[0]) < 0.6 && s.at[1] < 1.9 && Math.abs(s.at[2]) < 1.6;
    const before = await state();
    await page.getByRole('button', { name: 'Sit inside' }).click();
    await page.waitForTimeout(3500);
    const seated = await state();
    check(isInside(seated) && seated.level === cabinLevel, `${slug}: camera is in the driver's seat with the wide lens (${JSON.stringify(seated.at.map((n) => +n.toFixed(2)))}, ${seated.fov.toFixed(0)} deg)`);
    await page.mouse.move(700, 400);
    await page.mouse.down();
    await page.mouse.move(450, 400, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(900);
    const turned = await state();
    check(Math.abs(turned.yaw - seated.yaw) > 0.2 && isInside(turned), `${slug}: dragging turns the head (${(turned.yaw - seated.yaw).toFixed(2)} rad) and stays inside`);
    if (out) await page.screenshot({ path: `${out}/${slug}-turned.png` });
    const part = slug === 'ferrari-f40' ? await page.evaluate(() => (window as any).__cardissect_fleet_model.parts.find((p: any) => p.shape.kind === 'dash').id) : '60-10-C-central-racing-radiator';
    await page.evaluate((id) => (window as any).__cardissectStores.vehicle.getState().selectPart(id), part);
    await page.waitForTimeout(3500);
    check(Math.round((await state()).fov) === 27, `${slug}: a picked part is framed with the studio lens`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(3500);
    check(isInside(await state()), `${slug}: closing the part returns to the seat`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(3500);
    const after = await state();
    const away = Math.hypot(...after.at.map((n, i) => n - before.at[i]));
    check(after.preset === 'three_quarter' && Math.round(after.fov) === 27 && Math.hypot(...after.at) > 5, `${slug}: Escape steps out to the studio view (${away.toFixed(1)} m from the first view)`);
    await page.close();
  }));
  // The address follows the view, and a shared address restores it
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(`${BASE}/car/ferrari-f40?level=2`, { waitUntil: 'load' });
  await page.waitForTimeout(3000);
  const view = () => page.evaluate(() => { const v = (window as any).__cardissectStores.vehicle.getState(); return `${v.dissectionLevel} ${v.selectedPartId}`; });
  check((await view()) === '2 null', 'a shared address opens at its level');
  await page.getByRole('tab', { name: 'Parts' }).click();
  await page.waitForTimeout(800);
  check(/level=3/.test(page.url()), 'changing level updates the address');
  await page.goto(`${BASE}/car/ferrari-f40?level=3&part=80-20-C-dashboard`, { waitUntil: 'load' });
  await page.waitForTimeout(3000);
  check((await view()) === '3 80-20-C-dashboard', 'a shared part opens selected');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(800);
  check((await view()) === '3 null' && !/part=/.test(page.url()), 'closing the part keeps the level and clears the address');
  await page.evaluate(() => (window as any).__cardissectStores.vehicle.getState().selectPart('80-20-C-dashboard'));
  await page.waitForTimeout(500);
  await page.getByRole('tab', { name: 'Outside' }).click();
  await page.waitForTimeout(1200);
  check((await view()) === '0 null', 'Outside lets go of a selected inner part');
  await page.evaluate(() => (window as any).__cardissectStores.vehicle.getState().selectPart('80-20-C-dashboard'));
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: 'Sit inside' }).click();
  await page.waitForTimeout(3000);
  check((await view()) === '1 null' && await page.evaluate(() => (window as any).__cardissect_controls.camera.fov > 60), 'Sit inside works with a part selected');
  await page.getByRole('button', { name: 'Open specialist tools' }).click();
  await page.getByRole('button', { name: 'Open specialist tools' }).click();
  check(!(await page.getByText('Reset all').isVisible()), 'the Tools button closes its own panel');
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
