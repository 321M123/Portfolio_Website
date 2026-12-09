// Stress test for the skills cube. Usage: node scripts/cube-stress.js <baseUrl> <label> [dev] [repoRoot]
// Needs Playwright with Chromium; uses SwiftShader. Screenshots go to SHOTS below.
const { chromium } = require('playwright');
const base = process.argv[2], label = process.argv[3], dev = process.argv[4] === 'dev';
const SHOTS = process.env.SHOTS || require('os').tmpdir();
const NOISE = /ERR_TUNNEL|GSUB|GL Driver|React DevTools|Download the React|\[HMR\]|\[Fast Refresh\]|median frame|fresh canvas|falling back|Failed to load resource/;
const results = [];
const ok = (name, pass, info = '') => { results.push({ name, pass }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${info ? '  ' + info : ''}`); };
const rnd = (a, b) => a + Math.random() * (b - a);

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !NOISE.test(m.text())) logs.push(`${m.type()}: ${m.text().slice(0, 200)}`); });
  page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  await page.goto(base + '/?cube=force', { timeout: 120000 });
  const stage = page.locator('[role=application]');
  const center = async () => { await stage.evaluate((el) => el.scrollIntoView({ block: 'center' })); await page.waitForTimeout(300); return stage.boundingBox(); };
  let box = await center();
  await page.waitForTimeout(8000);
  const hasProbe = await page.evaluate(() => !!window.__skillsCube);
  const snap = () => page.evaluate(() => window.__skillsCube?.snapshot());
  const status = () => page.locator('[aria-live=polite]').innerText().catch(() => '');
  const waitIdle = async (ms = 90000) => {
    if (!hasProbe) { await page.waitForTimeout(12000); return true; }
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { const s = await snap(); if (s && !s.busy && !s.queue && !s.dragging) return true; await page.waitForTimeout(250); }
    return false;
  };
  const nonBlank = async (tag) => {
    box = await center(); await page.waitForTimeout(1200);
    const png = await page.screenshot({ clip: box });
    const n = await page.evaluate(async (b64) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data; let k = 0;
      for (let i = 0; i < d.length; i += 4 * 7) if (d[i] < 200 && d[i + 1] < 200) k++;
      return k;
    }, png.toString('base64'));
    if (n < 200) await page.screenshot({ path: `${SHOTS}/${label}-blank-${tag}.png` });
    return n >= 200;
  };
  const consistent = async (name) => {
    const idle = await waitIdle();
    let bad = [];
    if (!idle) bad.push('never idle (stuck)');
    if (hasProbe) {
      const s = await snap();
      for (const p of s.pieces) {
        if ([...p.meshPos, ...p.meshQuat].some((v) => !Number.isFinite(v))) { bad.push(`NaN on ${p.id}`); continue; }
        if (p.meshPos.some((v, i) => Math.abs(v - p.pos[i]) > 1e-3)) bad.push(`mesh ${p.id} at ${p.meshPos.map((v) => v.toFixed(2))} vs ${p.pos}`);
        const dot = Math.abs(p.meshQuat.reduce((a, v, i) => a + v * p.expectQuat[i], 0));
        if (dot < 0.9999) bad.push(`rot ${p.id}`);
        if (p.pos.some((v) => ![-1, 0, 1].includes(v)) || p.rot.some((v) => ![-1, 0, 1].includes(v))) bad.push(`non-integer ${p.id}`);
      }
      const seen = new Set(s.pieces.map((p) => p.pos.join())); if (seen.size !== 27) bad.push('two pieces share a cell');
    }
    if (!(await nonBlank(name))) bad.push('canvas blank');
    ok(`${name}: state consistent`, bad.length === 0, bad.slice(0, 4).join('; '));
  };
  const sortAndCheck = async (name) => {
    await page.getByRole('button', { name: 'Sort' }).click();
    await waitIdle();
    const s = hasProbe ? await snap() : null;
    const st = await status();
    ok(`${name}: Sort returns to sorted`, (s ? s.solved : true) && /sorted/i.test(st) && !/from sorted/i.test(st), st.replace(/\n/g, ' | ').slice(-60));
    await consistent(`${name} after sort`);
  };
  const keysTo = async (seq, gap) => { await stage.focus(); for (const k of seq) { await page.keyboard.press(k); await page.waitForTimeout(gap); } };

  // 0. parent's sequence
  await sortAndCheck('0 baseline');
  await keysTo(['r', 'u', 'Shift+R', 'f', 'l', 'm', 'e', 's', 'd', 'b'], 60);
  await waitIdle();
  { const st = await status(); const s = hasProbe ? await snap() : null; ok('0 ten keys -> 10 moves', /10 moves/i.test(st) && (!s || s.history === 10), `${st.replace(/\n/g, ' | ').slice(-40)} history=${s?.history}`); }
  await consistent('0 ten keys');
  await sortAndCheck('0 ten keys');

  // 1. random drags (short, fast, slow, released outside)
  box = await center();
  for (let i = 0; i < 30; i++) {
    const x = box.x + rnd(0.25, 0.75) * box.width, y = box.y + rnd(0.25, 0.8) * box.height;
    const len = [3, 6, 9, 40, 120, 260][i % 6], ang = rnd(0, Math.PI * 2), steps = [1, 2, 8][i % 3];
    await page.mouse.move(x, y); await page.mouse.down();
    await page.mouse.move(x + Math.cos(ang) * len, y + Math.sin(ang) * len, { steps });
    if (i % 5 === 4) await page.mouse.move(5, 5, { steps: 3 }); // leave the canvas, release outside
    if (i % 7 === 6) await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await page.mouse.up();
    await page.waitForTimeout(i % 4 === 0 ? 0 : 120);
  }
  await consistent('1 random drags');
  await sortAndCheck('1 random drags');

  // 2. key mashing during turns, with Shift
  const keys = ['r', 'l', 'u', 'd', 'f', 'b', 'm', 'e', 's'];
  await keysTo(Array.from({ length: 40 }, () => (Math.random() < 0.4 ? 'Shift+' : '') + keys[(Math.random() * 9) | 0]), 15);
  await consistent('2 key mashing');
  await sortAndCheck('2 key mashing');

  // 3. scramble then sort spam, scramble during sort
  const btn = (n) => page.getByRole('button', { name: n }).click();
  await btn('Scramble'); await page.waitForTimeout(300);
  for (let i = 0; i < 5; i++) { await btn('Sort'); await page.waitForTimeout(80); }
  await btn('Scramble'); await page.waitForTimeout(150); await btn('Scramble');
  await consistent('3 scramble/sort spam');
  await sortAndCheck('3 scramble/sort spam');

  // 4. hover through the centre piece
  box = await center();
  const cx = box.x + box.width / 2, cy = box.y + box.height * 0.44;
  await page.mouse.move(cx - 4, cy); await page.mouse.move(cx, cy);
  const seen = new Set();
  for (let i = 0; i < 6; i++) { await page.waitForTimeout(700); seen.add((await page.locator('[aria-live=polite] p.text-xl').innerText().catch(() => '')).trim()); }
  ok('4 hover reaches the centre piece (Langfuse)', seen.has('Langfuse'), [...seen].join(' > '));
  await page.mouse.move(5, 5);

  // 5. scroll off-screen and back mid-turn
  await keysTo(['r', 'u', 'f'], 20);
  await page.evaluate(() => window.scrollBy(0, 3000)); await page.waitForTimeout(1500);
  box = await center();
  await consistent('5 scroll away mid-turn');

  // 6. tab hidden mid-turn
  await keysTo(['l', 'd'], 20);
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); });
  await consistent('6 tab hidden mid-turn');

  // 7. resize mid-turn
  await keysTo(['b', 'Shift+M'], 20);
  await page.setViewportSize({ width: 800, height: 700 }); await page.waitForTimeout(600);
  await page.setViewportSize({ width: 1440, height: 900 }); box = await center();
  await consistent('7 resize mid-turn');
  await sortAndCheck('7 after scroll/tab/resize');

  // 8. dev only: Fast Refresh and client navigation
  if (dev) {
    const fs = require('fs'); const f = (process.argv[5] || process.cwd()) + '/src/components/skills/SkillsSection.tsx';
    await btn('Scramble'); await waitIdle();
    const before = fs.readFileSync(f, 'utf8');
    fs.writeFileSync(f, before + '\n// fast-refresh probe\n'); await page.waitForTimeout(6000);
    fs.writeFileSync(f, before); await page.waitForTimeout(6000);
    await consistent('8 fast refresh');
    await sortAndCheck('8 fast refresh');
    await page.evaluate(() => window.next?.router?.push('/supportPage')); await page.waitForTimeout(5000);
    await page.evaluate(() => window.next?.router?.back()); await page.waitForTimeout(9000);
    box = await center(); await page.waitForTimeout(3000);
    const canvases = await page.locator('[role=application] canvas').count();
    ok('8 navigate away and back: one canvas', canvases === 1, `canvases=${canvases}`);
    await consistent('8 navigate back');
    await keysTo(['r'], 10); await consistent('8 turn after navigation');
    await sortAndCheck('8 navigation');
  }

  await page.screenshot({ path: `${SHOTS}/${label}-final.png` });
  ok('no console errors/warnings from our code', logs.length === 0, logs.slice(0, 6).join(' || '));
  console.log(`\n${label}: ${results.filter((r) => r.pass).length}/${results.length} passed`);
  await browser.close();
})().catch((e) => { console.log('SCRIPT ERROR', e.message); process.exit(1); });
