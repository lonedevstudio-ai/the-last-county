import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const url = process.env.TLC_XR_URL || 'http://127.0.0.1:8080/tests/xr-session.html';
const outDir = process.env.TLC_SHOTS || '/opt/cursor/artifacts';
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
  if (msg.type() === 'error' && !/404/.test(msg.text())) errors.push(msg.text());
});

const failures = [];
function check(name, ok, detail) {
  if (!ok) failures.push(`${name}: ${detail}`);
}

await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForFunction(() => window.__LAST_COUNTY__?.ready && window.__XR_DEVICE__, { timeout: 20000 });
await page.click('#btn-vr');
await page.waitForFunction(() => window.__LAST_COUNTY__.xrState().presenting, { timeout: 8000 });
await page.evaluate(() => {
  const g = window.__LAST_COUNTY__.game;
  const hideCloseupOccluders = () => {
    g.onboarding.hide();
    g.vrMenu.setVisible(false);
    if (g.inventory?.backpack?.mesh) g.inventory.backpack.mesh.visible = false;
    for (const hand of g.player.hands) hand.visible = false;
    for (const grip of g.player.grips) grip.visible = false;
    for (const ik of g.player.iks) ik.group.visible = false;
    document.getElementById('hud')?.classList.add('hidden');
    document.getElementById('diag')?.classList.add('hidden');
    document.getElementById('boot')?.classList.add('hidden');
  };
  hideCloseupOccluders();
  if (!g.player._closeupHideWrapped) {
    const update = g.player.update.bind(g.player);
    g.player.update = (...args) => {
      update(...args);
      hideCloseupOccluders();
    };
    g.player._closeupHideWrapped = true;
  }
});
await new Promise((r) => setTimeout(r, 1000));

const worldLod = await page.evaluate(() => {
  const g = window.__LAST_COUNTY__.game;
  const cam = g.camera.getWorldPosition(g.camera.position.clone());
  const zombies = g.zombies.zombies.map((z) => ({
    id: z.id,
    lod: z.lod,
    lodDist: z.lodDist,
    distWorld: Math.hypot(z.x - cam.x, z.z - cam.z),
    distLocal: Math.hypot(z.x - g.camera.position.x, z.z - g.camera.position.z),
    y: z.y,
    triangles: g.zombies.model.report().find((r) => r.lod === z.lod && r.appearance === ['civilian-torn-shirt', 'construction-worker', 'office-worker', 'hooded-civilian', 'heavyset-civilian', 'gaunt-civilian'][z.appearance])?.triangles
  })).sort((a, b) => a.distWorld - b.distWorld);
  const nearest = zombies[0];
  const close = zombies.filter((z) => z.distWorld <= 12);
  return {
    presenting: g.renderer.xr.isPresenting,
    camera: { x: cam.x, y: cam.y, z: cam.z },
    cameraLocal: { x: g.camera.position.x, y: g.camera.position.y, z: g.camera.position.z },
    lodHud: g.zombies.stats().lod,
    nearest,
    close: close.map((z) => ({ id: z.id, lod: z.lod, distWorld: +z.distWorld.toFixed(2), triangles: z.triangles })),
    lod0Triangles: g.zombies.model.report().filter((r) => r.lod === 0).map((r) => r.triangles)
  };
});

check('county VR presenting', worldLod.presenting, 'not presenting');
check('LOD uses world distance', worldLod.nearest && Math.abs((worldLod.nearest.lodDist ?? 0) - worldLod.nearest.distWorld) < 0.6,
  JSON.stringify(worldLod.nearest));

async function poseAndShoot(name, clip, view) {
  const fallenClip = clip === 'knockdown' || clip === 'death' || clip === 'recovery';
  if (fallenClip) {
    await page.evaluate(() => {
      const g = window.__LAST_COUNTY__.game;
      g.player.rig.position.set(-4, g.player.rig.position.y, -28);
      g.locomotion.yaw = 0;
      g.onboarding.hide();
      if (g.inventory?.backpack?.mesh) g.inventory.backpack.mesh.visible = false;
    });
    await new Promise((r) => setTimeout(r, 280));
  }
  await page.evaluate((clipName, viewName) => {
    const g = window.__LAST_COUNTY__.game;
    const cam = new g.camera.position.constructor();
    g.camera.getWorldPosition(cam);
    const forward = new g.camera.position.constructor();
    g.camera.getWorldDirection(forward);
    forward.y = 0;
    if (forward.lengthSq() < 1e-6) forward.set(0, 0, -1);
    forward.normalize();
    const right = new g.camera.position.constructor(-forward.z, 0, forward.x);

    g.hunt = false;
    g.zombies.setHunt(false);
    g.zombies.lineup = false;
    g.pause.setOpen(false);
    g.onboarding.hide();
    g.vrMenu.setVisible(false);
    if (g.inventory?.backpack?.mesh) g.inventory.backpack.mesh.visible = false;
    for (const hand of g.player.hands) hand.visible = false;
    for (const grip of g.player.grips) grip.visible = false;
    for (const ik of g.player.iks) ik.group.visible = false;
    document.getElementById('hud')?.classList.add('hidden');
    document.getElementById('diag')?.classList.add('hidden');
    document.getElementById('boot')?.classList.add('hidden');

    const hold = clipName.includes('Swipe') ? 0.48
      : clipName.includes('hamble') ? 0.55
      : clipName === 'knockdown' || clipName === 'death' ? 0.85
      : clipName === 'recovery' ? 0.45
      : clipName === 'stagger' ? 0.28
      : 0.4;

    const z = g.zombies.zombies[0];
    for (let i = 1; i < g.zombies.zombies.length; i++) {
      g.zombies.zombies[i].x = cam.x + 50 + i;
      g.zombies.zombies[i].z = cam.z + 50;
    }
    const fallen = clipName === 'knockdown' || clipName === 'death' || clipName === 'recovery';
    const dist = fallen ? 2.05 : 1.7;
    const sideSign = clipName === 'rightSwipe' ? -1 : 1;
    z.appearance = 0;
    z.state = 'idle';
    z.previewAnim = clipName;
    z.desiredAnim = clipName;
    z.anim = clipName;
    z.blend = 1;
    z.phase = 0;
    z.holdAnimTime = hold;
    z.animTime = hold;
    const lateral = fallen ? 0.15 : 0.28;
    z.x = cam.x + forward.x * dist + right.x * lateral;
    z.z = cam.z + forward.z * dist + right.z * lateral;
    const faceCam = Math.atan2(cam.x - z.x, cam.z - z.z);
    z.yaw = viewName === 'side' ? faceCam + sideSign * Math.PI / 2 : faceCam;

    const device = window.__XR_DEVICE__;
    const pitch = fallen ? -0.58 : -0.32;
    device.quaternion.set(Math.sin(pitch / 2), 0, 0, Math.cos(pitch / 2));
  }, clip, view);

  await new Promise((r) => setTimeout(r, 220));
  const shot = resolve(outDir, `${name}.png`);
  await page.screenshot({ path: shot });
  const info = await page.evaluate(() => {
    const g = window.__LAST_COUNTY__.game;
    const z = g.zombies.zombies[0];
    const cam = g.camera.getWorldPosition(g.camera.position.clone());
    return {
      lod: z.lod,
      anim: z.desiredAnim,
      dist: Math.hypot(z.x - cam.x, z.z - cam.z),
      y: z.y,
      triangles: g.zombies.model.report().find((r) => r.appearance === 'civilian-torn-shirt' && r.lod === z.lod)?.triangles,
      lUpperX: z.pose[7].x,
      rUpperX: z.pose[11].x,
      rootPitch: z.rootPitch
    };
  });
  check(`${name} LOD0`, info.lod === 0, JSON.stringify(info));
  check(`${name} close`, info.dist < 2.8, JSON.stringify(info));
  check(`${name} detailed mesh`, (info.triangles || 0) > 7000, JSON.stringify(info));
  return { shot, ...info };
}

const shots = [];
for (const [label, clip] of [
  ['idle', 'idle'],
  ['shamble', 'slowShamble'],
  ['left_swipe', 'leftSwipe'],
  ['right_swipe', 'rightSwipe']
]) {
  shots.push(await poseAndShoot(`vr_${label}_front`, clip, 'front'));
  shots.push(await poseAndShoot(`vr_${label}_side`, clip, 'side'));
}

const extra = [];
extra.push(await poseAndShoot('vr_stagger_front', 'stagger', 'front'));
extra.push(await poseAndShoot('vr_knockdown_front', 'knockdown', 'front'));
extra.push(await poseAndShoot('vr_knockdown_side', 'knockdown', 'side'));
extra.push(await poseAndShoot('vr_recovery_front', 'recovery', 'front'));
extra.push(await poseAndShoot('vr_recovery_side', 'recovery', 'side'));
extra.push(await poseAndShoot('vr_death_front', 'death', 'front'));
extra.push(await poseAndShoot('vr_death_side', 'death', 'side'));

const result = { errors, failures, worldLod, shots, extra };
writeFileSync(resolve(outDir, 'xr-zombie-closeups.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
await browser.close();
if (errors.length || failures.length) process.exit(1);
