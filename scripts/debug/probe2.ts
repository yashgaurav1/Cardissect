import { chromium } from 'playwright';
const SP = process.argv[2];
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: false, args: ['--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto('http://localhost:3000/car/porsche-911-gt3-rs-992');
  await page.waitForTimeout(10000);
  const r = await page.evaluate(async () => {
    const s = (window as any).__cardissect;
    s.gl.info.autoReset = false; s.gl.info.reset();
    await new Promise((r) => setTimeout(r, 500));
    const multi = { calls: s.gl.info.render.calls, tris: s.gl.info.render.triangles, frame: s.gl.info.render.frame };
    // stop the composer loop and render directly
    s.setFrameloop('never');
    s.gl.info.reset();
    s.gl.setRenderTarget(null);
    s.gl.render(s.scene, s.camera);
    const direct = { calls: s.gl.info.render.calls, tris: s.gl.info.render.triangles };
    const box = new (s.scene.children[0].position.constructor)();
    // world bbox of model group
    const THREEBox = (s.scene.children[5].constructor);
    return { multi, direct, clear: s.gl.getClearAlpha(), tm: s.gl.toneMapping, autoClear: s.gl.autoClear };
  });
  console.log(JSON.stringify(r));
  await page.screenshot({ path: SP + '/wb_direct.png' });
  await browser.close();
})();
