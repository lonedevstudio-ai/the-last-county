import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const url = process.env.TLC_XR_URL || 'http://127.0.0.1:8080/tests/xr-session.html';
const outDir = process.env.TLC_SHOTS || resolve('docs/screenshots');
mkdirSync(outDir, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || '/usr/local/bin/google-chrome',
  headless: 'new',
  args: [
    '--no-sandbox',
    '--disable-gpu-sandbox',
    '--use-gl=angle',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--enable-unsafe-swiftshader',
    '--window-size=1280,720'
  ]
});

const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
const errors = [];
page.on('pageerror', (err) => errors.push(String(err)));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text());
});

const failures = [];
function check(name, ok, detail) {
  if (!ok) failures.push(`${name}: ${detail}`);
}

await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForFunction(() => window.__LAST_COUNTY__?.ready && window.__XR_DEVICE__, { timeout: 20000 });

const supported = await page.evaluate(() => navigator.xr.isSessionSupported('immersive-vr'));
check('immersive-vr supported', supported, 'IWER did not expose immersive-vr');

await page.click('#btn-vr');
await page.waitForFunction(() => window.__LAST_COUNTY__.xrState().presenting, { timeout: 8000 });
await new Promise((r) => setTimeout(r, 900));

let state = await page.evaluate(() => window.__LAST_COUNTY__.xrState());
check('starts in county', state.mode === 'county', `mode ${state.mode}`);
check('version label', !!state.version, 'missing version');
check('hands visible', state.hands.every((h) => h.visible), JSON.stringify(state.hands));
check('hands tracked', state.hands.every((h) => h.y > 0.6), JSON.stringify(state.hands));
check('onboarding shown', state.onboarding, 'controls card hidden');
await page.screenshot({ path: resolve(outDir, 'xr-county-start.png') });

const watch = await page.evaluate(async () => {
  const game = window.__LAST_COUNTY__.game;
  const device = window.__XR_DEVICE__;
  device.controllers.left.position.y = 1.72;
  device.controllers.left.position.z = -0.18;
  await new Promise((r) => setTimeout(r, 250));
  return { visible: game.watch.visible, width: game.watch.mesh.geometry.parameters.width };
});
check('wristwatch readable', watch.visible && watch.width >= 0.12, JSON.stringify(watch));
await page.screenshot({ path: resolve(outDir, 'xr-wristwatch.png') });

const beforeMove = state.rig.slice();
await page.evaluate(() => {
  window.__XR_DEVICE__.controllers.left.updateAxes('thumbstick', 0, -1);
});
await new Promise((r) => setTimeout(r, 700));
state = await page.evaluate(() => window.__LAST_COUNTY__.xrState());
const moved = Math.hypot(state.rig[0] - beforeMove[0], state.rig[2] - beforeMove[2]);
check('thumbstick walk', moved > 0.25, `moved ${moved.toFixed(3)} from ${beforeMove} to ${state.rig}`);
await page.evaluate(() => window.__XR_DEVICE__.controllers.left.updateAxes('thumbstick', 0, 0));

const yawBefore = state.yaw;
await page.evaluate(() => window.__XR_DEVICE__.controllers.right.updateAxes('thumbstick', 1, 0));
await new Promise((r) => setTimeout(r, 250));
await page.evaluate(() => window.__XR_DEVICE__.controllers.right.updateAxes('thumbstick', 0, 0));
await new Promise((r) => setTimeout(r, 150));
state = await page.evaluate(() => window.__LAST_COUNTY__.xrState());
check('thumbstick turn', Math.abs(state.yaw - yawBefore) > 0.2, `yaw ${yawBefore} -> ${state.yaw}`);

await page.evaluate(() => window.__XR_DEVICE__.controllers.left.updateButtonValue('thumbstick', 1));
await new Promise((r) => setTimeout(r, 120));
await page.evaluate(() => window.__XR_DEVICE__.controllers.left.updateButtonValue('thumbstick', 0));
await new Promise((r) => setTimeout(r, 120));
state = await page.evaluate(() => window.__LAST_COUNTY__.xrState());
check('toggle sprint', state.sprinting, 'left stick click did not sprint');

await page.evaluate(() => window.__XR_DEVICE__.controllers.right.updateButtonValue('thumbstick', 1));
await new Promise((r) => setTimeout(r, 120));
await page.evaluate(() => window.__XR_DEVICE__.controllers.right.updateButtonValue('thumbstick', 0));
await new Promise((r) => setTimeout(r, 120));
state = await page.evaluate(() => window.__LAST_COUNTY__.xrState());
check('toggle crouch', state.crouching, 'right stick click did not crouch');

const grabbed = await page.evaluate(async () => {
  const game = window.__LAST_COUNTY__.game;
  const hand = game.player.handWorldPosition(1, true, game.camera.position.clone());
  let item = null;
  let best = Infinity;
  for (const rec of game.inventory.records) {
    if (rec.stored || !rec.mesh.visible) continue;
    const d = rec.mesh.position.distanceTo(hand);
    if (d < best) {
      best = d;
      item = rec;
    }
  }
  if (!item) return { ok: false, reason: 'no loose item' };
  const rig = game.player.rig;
  const device = window.__XR_DEVICE__;
  const dx = item.mesh.position.x - rig.position.x;
  const dz = item.mesh.position.z - rig.position.z;
  const yaw = rig.rotation.y;
  const lx = dx * Math.cos(yaw) - dz * Math.sin(yaw);
  const lz = dx * Math.sin(yaw) + dz * Math.cos(yaw);
  device.controllers.right.position.set(lx, item.mesh.position.y - rig.position.y + 0.04, lz);
  await new Promise((r) => setTimeout(r, 250));
  device.controllers.right.updateButtonValue('squeeze', 1);
  await new Promise((r) => setTimeout(r, 350));
  const heldMesh = game.grab.held[1] || game.grab.held[0];
  const held = heldMesh?.userData.item?.type || (heldMesh ? 'prop' : null);
  const after = game.player.handWorldPosition(1, true, game.camera.position.clone());
  return {
    ok: !!heldMesh,
    held,
    item: item.type,
    dist: after.distanceTo(item.mesh.position),
    grip: game.input.right.grip
  };
});
check('grip grab', grabbed.ok, JSON.stringify(grabbed));
await page.screenshot({ path: resolve(outDir, 'xr-grab.png') });
await page.evaluate(() => window.__XR_DEVICE__.controllers.right.updateButtonValue('squeeze', 0));

await page.evaluate(() => window.__XR_DEVICE__.controllers.left.updateButtonValue('y-button', 1));
await new Promise((r) => setTimeout(r, 250));
state = await page.evaluate(() => window.__LAST_COUNTY__.xrState());
check('Y pause', state.pause && state.vrMenu, JSON.stringify({ pause: state.pause, vrMenu: state.vrMenu }));
await page.screenshot({ path: resolve(outDir, 'xr-pause-menu.png') });
const comfort = await page.evaluate(async () => {
  const game = window.__LAST_COUNTY__.game;
  game.vrMenu.setVisible(true, 'settings');
  game.vrMenu.hover = 2;
  game.input.right.trigger = 1;
  game.vrMenu.point(0, 1, game);
  game.vrMenu.hover = 3;
  game.vrMenu.point(0, 1, game);
  game.vrMenu.hover = 4;
  game.vrMenu.point(0, 1, game);
  return {
    snap: game.locomotion.snapTurnDeg,
    vignette: game.vignette.enabled,
    seated: game.seated,
    mode: game.vrMenu.mode
  };
});
check('VR comfort menu', comfort.snap === 0 && comfort.vignette && comfort.seated, JSON.stringify(comfort));
await page.evaluate(() => window.__XR_DEVICE__.controllers.left.updateButtonValue('y-button', 0));
await new Promise((r) => setTimeout(r, 200));
await page.evaluate(() => window.__XR_DEVICE__.controllers.left.updateButtonValue('y-button', 1));
await new Promise((r) => setTimeout(r, 200));
await page.evaluate(() => window.__XR_DEVICE__.controllers.left.updateButtonValue('y-button', 0));

await page.evaluate(() => {
  const game = window.__LAST_COUNTY__.game;
  game.pause.setOpen(false);
  game.vrMenu.setVisible(false);
  game.locomotion.crouching = false;
  game.locomotion.sprinting = false;
  game.locomotion.moveSpeed = 18;
  game.locomotion.sprintSpeed = 18;
  game.locomotion.crouchSpeed = 18;
});

async function walkTo(x, z) {
  const started = Date.now();
  while (Date.now() - started < 35000) {
    const step = await page.evaluate((tx, tz) => {
      const game = window.__LAST_COUNTY__.game;
      const pos = game.player.rig.position;
      const dx = tx - pos.x;
      const dz = tz - pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 10) {
        window.__XR_DEVICE__.controllers.left.updateAxes('thumbstick', 0, 0);
        return { dist, x: pos.x, z: pos.z, chunks: game.world.chunks.stats().loaded };
      }
      game.locomotion.yaw = Math.atan2(-dx, -dz);
      window.__XR_DEVICE__.controllers.left.updateAxes('thumbstick', 0, -1);
      return { dist, x: pos.x, z: pos.z, chunks: game.world.chunks.stats().loaded };
    }, x, z);
    if (step.dist < 10) return step;
    await new Promise((r) => setTimeout(r, 80));
  }
  return page.evaluate((tx, tz) => {
    const pos = window.__LAST_COUNTY__.game.player.rig.position;
    window.__XR_DEVICE__.controllers.left.updateAxes('thumbstick', 0, 0);
    return {
      dist: Math.hypot(tx - pos.x, tz - pos.z),
      x: pos.x,
      z: pos.z,
      chunks: window.__LAST_COUNTY__.game.world.chunks.stats().loaded
    };
  }, x, z);
}

const routes = [
  { name: 'harrow-street', points: [[0, -28]] },
  { name: 'ashford', points: [[0, 0], [120, -88], [200, -150]] },
  { name: 'wold-newton', points: [[0, 0], [-160, 150], [-300, 260], [-400, 340]] },
  { name: 'north-farm', points: [[0, 0], [-70, -190], [-180, -400]] }
];
const reached = [];
for (const route of routes) {
  let last = null;
  for (const [x, z] of route.points) last = await walkTo(x, z);
  reached.push({ name: route.name, ...last });
}
const mapWalk = {
  courtyardVisible: await page.evaluate(() => window.__LAST_COUNTY__.game.world.courtyard.visible),
  reached
};
check('courtyard hidden', mapWalk.courtyardVisible === false, 'test courtyard still visible in the county');
for (const stop of mapWalk.reached) {
  check(`walk ${stop.name}`, stop.dist < 14 && stop.chunks > 0, JSON.stringify(stop));
}
await page.screenshot({ path: resolve(outDir, 'xr-map-walk.png') });

const versionText = await page.$eval('#build-version', (el) => el.textContent);
check('on-screen version', /2026\.12\.29-vr3/.test(versionText), versionText);

await browser.close();

const result = { errors, failures, grabbed, mapWalk, versionText, state };
writeFileSync(resolve(outDir, 'xr-emulation-result.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
if (errors.length || failures.length) process.exit(1);
