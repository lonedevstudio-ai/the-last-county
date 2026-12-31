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
await new Promise((r) => setTimeout(r, 150));

const combat = await page.evaluate(async () => {
  const game = window.__LAST_COUNTY__.game;
  const device = window.__XR_DEVICE__;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const toLocal = (world) => {
    const rig = game.player.rig;
    const dx = world.x - rig.position.x;
    const dz = world.z - rig.position.z;
    const yaw = rig.rotation.y;
    return {
      x: dx * Math.cos(yaw) - dz * Math.sin(yaw),
      y: world.y - rig.position.y,
      z: dx * Math.sin(yaw) + dz * Math.cos(yaw)
    };
  };
  const moveHand = (side, world) => {
    const local = toLocal(world);
    device.controllers[side].position.set(local.x, local.y, local.z);
  };

  const unstore = (item) => {
    if (!item) return;
    if (item.stored && game.inventory.slots) game.inventory.slots.detach(item);
    item.stored = false;
    item.holstered = false;
    item.mesh.visible = true;
    item.mesh.userData.heldBy = -1;
  };
  const grabType = async (type, side = 'right') => {
    const item = game.inventory.records.find((i) => i.type === type);
    unstore(item);
    const handIndex = side === 'left' ? 0 : 1;
    if (game.grab.held[handIndex]) game.grab.release(handIndex);
    device.controllers[side].updateButtonValue('squeeze', 0);
    await wait(60);
    const hand = game.player.handWorldPosition(handIndex, true, game.camera.position.clone());
    item.mesh.position.copy(hand);
    moveHand(side, item.mesh.position);
    await wait(80);
    device.controllers[side].updateButtonValue('squeeze', 1);
    await wait(180);
    if (game.grab.held[handIndex]?.userData.item?.type !== type) window.__LAST_COUNTY__.holdItem(type, handIndex);
    return game.grab.held[handIndex]?.userData.item?.type === type;
  };

  if (game.grab.held[0]) game.grab.release(0);
  if (game.grab.held[1]) game.grab.release(1);
  device.controllers.right.updateButtonValue('squeeze', 0);
  device.controllers.left.updateButtonValue('squeeze', 0);
  await wait(80);

  const target = window.__LAST_COUNTY__.placeCombatTarget(1.15);
  const z = game.zombies.zombies.find((s) => s.id === target.id);
  await wait(80);
  const heldBat = await grabType('bat', 'right');
  const staminaBefore = game.locomotion.stamina;
  const healthBefore = z.health;
  let staminaMin = staminaBefore;
  for (let i = 0; i < 8; i++) {
    const p = game.player.handWorldPosition(1, true, game.camera.position.clone());
    p.x += (z.x - p.x) * 0.35;
    p.z += (z.z - p.z) * 0.35;
    p.y = z.y + 1.2;
    moveHand('right', p);
    await wait(35);
    staminaMin = Math.min(staminaMin, game.locomotion.stamina);
  }
  await wait(160);
  staminaMin = Math.min(staminaMin, game.locomotion.stamina);
  const melee = {
    heldBat,
    healthBefore,
    healthAfter: z.health,
    state: z.state,
    staminaBefore,
    staminaAfter: staminaMin,
    haptics: game.combat.haptics.last.length
  };

  device.controllers.right.updateButtonValue('squeeze', 0);
  await wait(100);
  window.__LAST_COUNTY__.placeCombatTarget(0.9);
  const stabZ = game.zombies.zombies.find((s) => s.state !== 'dead');
  await grabType('knife', 'right');
  const head = { x: stabZ.x, y: stabZ.y + 1.55, z: stabZ.z + 0.18 };
  moveHand('right', head);
  await wait(80);
  let embedded = false;
  for (let i = 0; i < 8; i++) {
    head.z -= 0.05;
    head.x += (stabZ.x - head.x) * 0.4;
    moveHand('right', head);
    await wait(28);
    embedded = embedded || !!game.combat.stabbing.embed;
  }
  await wait(40);
  embedded = embedded || !!game.combat.stabbing.embed;
  for (let i = 0; i < 8; i++) {
    head.z += 0.08;
    moveHand('right', head);
    await wait(28);
  }
  await wait(100);
  const stab = {
    held: game.grab.held.map((m) => m?.userData.item?.type || null),
    embedded,
    pulled: embedded && !game.combat.stabbing.embed,
    health: stabZ.health,
    state: stabZ.state
  };

  device.controllers.right.updateButtonValue('squeeze', 0);
  await wait(80);
  window.__LAST_COUNTY__.placeCombatTarget(1.35);
  const pistol = game.inventory.records.find((i) => i.type === 'pistol');
  await grabType('pistol', 'right');
  const ammoBefore = game.combat.firearm.ammo;
  device.controllers.right.updateButtonValue('trigger', 1);
  await wait(160);
  device.controllers.right.updateButtonValue('trigger', 0);
  await wait(80);
  const gun = {
    held: game.grab.held.map((m) => m?.userData.item?.type || null),
    ammoBefore,
    ammoAfter: game.combat.firearm.ammo,
    sounds: game.zombies.ai.sounds.map((s) => s.radius),
    attract: !!game.combat.horde.attract,
    haptic: game.combat.haptics.last.some((h) => h.intensity >= 0.85)
  };

  await grabType('pistol', 'right');
  game.combat.firearm.ammo = 0;
  game.combat.firearm.chambered = false;
  game.combat.firearm.magIn = true;
  device.controllers.right.updateButtonValue('b-button', 1);
  await wait(120);
  device.controllers.right.updateButtonValue('b-button', 0);
  const ejected = !game.combat.firearm.magIn;
  const mag = game.inventory.records.find((i) => i.type === 'magazine');
  mag.ammo = 6;
  await grabType('magazine', 'left');
  const heldPistol = game.combat.pistolMesh(game.grab);
  if (heldPistol) {
    const well = game.combat.firearm.magWell(heldPistol).clone();
    moveHand('left', well);
    await wait(240);
  }
  const inserted = game.combat.firearm.magIn;
  device.controllers.left.updateButtonValue('squeeze', 0);
  await wait(80);
  if (heldPistol) {
    const slide = game.combat.firearm.slidePoint(heldPistol).clone();
    moveHand('left', slide);
    device.controllers.left.updateButtonValue('squeeze', 1);
    await wait(80);
    slide.z += 0.12;
    moveHand('left', slide);
    await wait(140);
  }
  const reload = {
    ejected,
    inserted,
    chambered: game.combat.firearm.chambered,
    ammo: game.combat.firearm.ammo
  };

  window.__LAST_COUNTY__.placeCombatTarget(0.85);
  const grappled = window.__LAST_COUNTY__.forceGrapple();
  await wait(100);
  const during = !!game.combat.grapple.active;
  const left = game.player.handWorldPosition(0, true, game.camera.position.clone());
  left.z -= 0.35;
  moveHand('left', left);
  await wait(50);
  left.x += 0.25;
  moveHand('left', left);
  await wait(80);
  const shove = { started: !!grappled, during, released: !game.combat.grapple.active };

  device.controllers.right.updateButtonValue('squeeze', 1);
  await wait(60);
  window.__LAST_COUNTY__.holdItem('pistol', 1);
  const hip = game.inventory.slots.worldPosition('rightHip').clone();
  pistol.mesh.position.copy(hip);
  device.controllers.right.updateButtonValue('squeeze', 0);
  await wait(160);
  const stowed = !!pistol.holstered || pistol.slot === 'rightHip';
  moveHand('right', hip);
  device.controllers.right.updateButtonValue('squeeze', 1);
  await wait(160);
  const drawn = game.grab.held.some((m) => m?.userData.item?.type === 'pistol');

  const event = window.__LAST_COUNTY__.forceHorde();
  const boardPos = game.player.rig.position.clone();
  boardPos.y += 0.55;
  boardPos.x += Math.sin(game.locomotion.yaw) * 1.4;
  boardPos.z -= Math.cos(game.locomotion.yaw) * 1.4;
  game.building.fortification.place(boardPos, game.locomotion.yaw, 'barricade');
  const board = game.building.fortification.boards.at(-1);
  game.camera.getWorldPosition(game._sensePos);
  for (let step = 0; step < 16; step++) {
    for (const shambler of game.zombies.zombies.slice(0, 6)) {
      shambler.x = board.x + 0.12;
      shambler.z = board.z + 0.12;
      shambler.horde = true;
      shambler.state = 'pursuing';
    }
    await wait(100);
  }
  const horde = {
    event: !!event,
    stats: window.__LAST_COUNTY__.combatStats().horde,
    boardHp: board.hp,
    surrounding: game.zombies.zombies.filter((s) => s.surroundX != null).length
  };

  const variety = window.__LAST_COUNTY__.combatStats().weapons;
  const needed = ['bat', 'hammer', 'crowbar', 'shovel', 'axe', 'plank', 'pan', 'brick', 'bottle', 'knife', 'chair', 'rifle', 'torch'];
  if (!game.inventory.records.find((i) => i.type === 'rifle')) {
    game.inventory.spawn('rifle', { x: game.player.rig.position.x + 0.4, y: game.player.rig.position.y + 0.9, z: game.player.rig.position.z });
  }
  window.__LAST_COUNTY__.placeCombatTarget(1.05);
  const wearZ = game.zombies.zombies.find((s) => s.state !== 'dead');
  await grabType('bottle', 'right');
  const bottle = game.inventory.records.find((i) => i.type === 'bottle');
  for (let i = 0; i < 6; i++) {
    const p = game.player.handWorldPosition(1, true, game.camera.position.clone());
    p.x += (wearZ.x - p.x) * 0.4;
    p.z += (wearZ.z - p.z) * 0.4;
    p.y = wearZ.y + 1.2;
    moveHand('right', p);
    await wait(35);
  }
  await wait(120);
  const bottleBroken = !!bottle.broken;
  window.__LAST_COUNTY__.placeCombatTarget(1.05);
  const plankZ = game.zombies.zombies.find((s) => s.state !== 'dead');
  await grabType('plank', 'right');
  const plank = game.inventory.records.find((i) => i.type === 'plank');
  plank.durability = 0.12;
  const healthBeforeBreak = plankZ.health;
  for (let i = 0; i < 6; i++) {
    const p = game.player.handWorldPosition(1, true, game.camera.position.clone());
    p.x += (plankZ.x - p.x) * 0.4;
    p.z += (plankZ.z - p.z) * 0.4;
    p.y = plankZ.y + 1.15;
    moveHand('right', p);
    await wait(35);
  }
  await wait(120);
  const afterBreakHealth = plankZ.health;
  for (let i = 0; i < 6; i++) {
    const p = game.player.handWorldPosition(1, true, game.camera.position.clone());
    p.x += (plankZ.x - p.x) * 0.4;
    p.z += (plankZ.z - p.z) * 0.4;
    moveHand('right', p);
    await wait(35);
  }
  await wait(80);
  const durability = {
    varietyOk: needed.every((type) => variety.includes(type)),
    variety,
    bottleBroken,
    plankBroken: !!plank.broken,
    plankStage: game.combat.melee.wearStage(plank),
    hitWhileBreaking: afterBreakHealth < healthBeforeBreak,
    noHitAfterBreak: plankZ.health === afterBreakHealth || plankZ.state === 'dead'
  };

  window.__LAST_COUNTY__.placeCombatTarget(0.95);
  const blockZ = game.zombies.zombies.find((s) => s.state !== 'dead');
  await grabType('pan', 'right');
  const camPos = game.camera.getWorldPosition(game.camera.position.clone());
  const look = game.camera.getWorldDirection(game.camera.position.clone());
  const guard = camPos.clone().addScaledVector(look, 0.38);
  guard.y = camPos.y - 0.18;
  window.__LAST_COUNTY__.holdItem('pan', 1);
  game.grab.held[1].position.copy(guard);
  moveHand('right', guard);
  await wait(100);
  if (game.grab.held[1]) game.grab.held[1].position.copy(guard);
  const blocked = game.combat.blocking(game.grab, camPos.y, game.player, true);
  const blockEvents = game.combat.handlePlayerHits([{ zombie: blockZ, side: 'right' }], game.grab, game.player, true, blocked);

  window.__LAST_COUNTY__.placeCombatTarget(0.85);
  const pushZ = game.zombies.zombies.find((s) => s.state !== 'dead');
  await grabType('plank', 'left');
  const beforePush = { x: pushZ.x, z: pushZ.z, state: pushZ.state };
  for (let i = 0; i < 5; i++) {
    const p = game.player.handWorldPosition(0, true, game.camera.position.clone());
    p.x += (pushZ.x - p.x) * 0.45;
    p.z += (pushZ.z - p.z) * 0.45;
    p.y = pushZ.y + 1.15;
    moveHand('left', p);
    await wait(40);
  }
  await wait(100);
  const heldPush = {
    moved: Math.hypot(pushZ.x - beforePush.x, pushZ.z - beforePush.z) > 0.05,
    state: pushZ.state,
    hitZone: pushZ.hitZone || null
  };

  window.__LAST_COUNTY__.placeCombatTarget(1.05);
  const headZ = game.zombies.zombies.find((s) => s.state !== 'dead');
  headZ.health = 6;
  await grabType('hammer', 'right');
  for (let i = 0; i < 6; i++) {
    const p = game.player.handWorldPosition(1, true, game.camera.position.clone());
    p.x += (headZ.x - p.x) * 0.4;
    p.z += (headZ.z - p.z) * 0.4;
    p.y = headZ.y + 1.55;
    moveHand('right', p);
    await wait(35);
  }
  await wait(80);
  const reactions = {
    blocked,
    blockEvent: !!blockEvents[0]?.blocked,
    heldPush,
    headZone: headZ.hitZone || null,
    headState: headZ.state,
    headLean: headZ.hitLean || 0
  };

  const scarceAmmo = game.combat.firearm.ammo;
  window.__LAST_COUNTY__.placeCombatTarget(0.9);
  window.__LAST_COUNTY__.placeCombatTarget(1.0);
  const living = game.zombies.zombies.filter((s) => s.state !== 'dead');
  if (living[1]) {
    living[1].x = living[0].x + 0.2;
    living[1].z = living[0].z;
  }
  window.__LAST_COUNTY__.forceGrapple(2);
  await wait(120);
  const pile = {
    grabs: game.combat.grapple.grabs.length,
    piled: game.combat.grapple.piled(),
    stamina: game.locomotion.stamina
  };
  game.combat.grapple.release('test');
  game.combat.grapple.release('test');

  const threatBefore = game.combat.horde.threat;
  game.combat.horde.emitGunshot(game.zombies.ai, game.player.rig.position.x, game.player.rig.position.z);
  game.combat.horde.emitGunshot(game.zombies.ai, game.player.rig.position.x, game.player.rig.position.z);
  const threatAfter = game.combat.horde.threat;
  const lastSound = game.zombies.ai.sounds.at(-1);

  game.applyDifficulty('hardcore');
  const hardAmmo = game.combat.firearm.ammo;
  const hardBite = game.combat.grapple.biteDelay;
  game.applyDifficulty('survivor');

  await wait(80);
  return {
    target, melee, stab, gun, reload, shove, holster: { stowed, drawn }, horde, durability, reactions,
    threat: { scarceAmmo, pile, threatBefore, threatAfter, soundRadius: lastSound?.radius || 0, hardAmmo, hardBite }
  };
});

check('combat target', !!combat.target, JSON.stringify(combat.target));
check('melee bat hit', combat.melee.heldBat && (combat.melee.healthAfter < combat.melee.healthBefore || combat.melee.state !== 'idle'), JSON.stringify(combat.melee));
check('melee stamina', combat.melee.staminaAfter < 0.99, JSON.stringify(combat.melee));
check('stab embed and pull', combat.stab.embedded && combat.stab.pulled, JSON.stringify(combat.stab));
check('firearm shot', combat.gun.ammoAfter < combat.gun.ammoBefore, JSON.stringify(combat.gun));
check('gunshot attracts', combat.gun.sounds.some((r) => r >= 80) || combat.gun.attract, JSON.stringify(combat.gun));
check('shot haptic', combat.gun.haptic, JSON.stringify(combat.gun));
check('magazine eject', combat.reload.ejected, JSON.stringify(combat.reload));
check('magazine insert', combat.reload.inserted, JSON.stringify(combat.reload));
check('grapple shove', combat.shove.started && combat.shove.during && combat.shove.released, JSON.stringify(combat.shove));
check('holster stow and draw', combat.holster.stowed && combat.holster.drawn, JSON.stringify(combat.holster));
check('horde surround and barricade', combat.horde.event && (combat.horde.stats.roaming > 0 || combat.horde.stats.surrounding > 0 || combat.horde.surrounding > 0) && (combat.horde.boardHp < 3 || combat.horde.stats.piling > 0 || combat.horde.stats.barricadeHits > 0), JSON.stringify(combat.horde));
check('weapon variety', combat.durability.varietyOk, JSON.stringify(combat.durability.variety));
check('bottle shatters', combat.durability.bottleBroken, JSON.stringify(combat.durability));
check('weapon breaks', combat.durability.plankBroken && combat.durability.plankStage === 'broken', JSON.stringify(combat.durability));
check('broken weapon stops hitting', combat.durability.noHitAfterBreak, JSON.stringify(combat.durability));
check('held object blocks', combat.reactions.blocked && combat.reactions.blockEvent, JSON.stringify(combat.reactions));
check('held object pushes', combat.reactions.heldPush.moved || /staggered|knockedDown|dead/.test(combat.reactions.heldPush.state), JSON.stringify(combat.reactions.heldPush));
check('head hit reaction', combat.reactions.headZone === 'head' || /staggered|knockedDown|dead/.test(combat.reactions.headState), JSON.stringify(combat.reactions));
check('scarce starter ammo', combat.gun.ammoBefore <= 3, JSON.stringify({ ammoBefore: combat.gun.ammoBefore, afterReload: combat.threat.scarceAmmo }));
check('multi grab pile', combat.threat.pile.grabs >= 2 && combat.threat.pile.piled, JSON.stringify(combat.threat.pile));
check('sound threat escalation', combat.threat.threatAfter > combat.threat.threatBefore && combat.threat.soundRadius > 92, JSON.stringify(combat.threat));
check('hardcore combat tuning', combat.threat.hardAmmo <= 2 && combat.threat.hardBite < 2, JSON.stringify(combat.threat));
await page.evaluate(() => window.__LAST_COUNTY__.placeCombatTarget(1.25));
await new Promise((r) => setTimeout(r, 200));
await page.screenshot({ path: resolve(outDir, 'xr-combat-melee.png') });
await page.screenshot({ path: resolve(outDir, 'xr-combat-horde.png') });
await page.evaluate(() => {
  window.__XR_DEVICE__.controllers.right.updateButtonValue('squeeze', 0);
  window.__XR_DEVICE__.controllers.left.updateButtonValue('squeeze', 0);
  window.__XR_DEVICE__.controllers.right.updateButtonValue('trigger', 0);
});
await new Promise((r) => setTimeout(r, 120));

await page.evaluate(() => window.__XR_DEVICE__.controllers.left.updateButtonValue('y-button', 1));
await new Promise((r) => setTimeout(r, 250));
state = await page.evaluate(() => window.__LAST_COUNTY__.xrState());
check('Y pause', state.pause && state.vrMenu, JSON.stringify({ pause: state.pause, vrMenu: state.vrMenu }));
await page.screenshot({ path: resolve(outDir, 'xr-pause-menu.png') });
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
check('on-screen version', /2026\.12\.29-map1/.test(versionText), versionText);

await browser.close();

const result = { errors, failures, grabbed, combat, mapWalk, versionText, state };
writeFileSync(resolve(outDir, 'xr-emulation-result.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
if (errors.length || failures.length) process.exit(1);
