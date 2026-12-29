import * as THREE from 'three';
import { Melee } from './Melee.js';
import { FirearmGameplay } from './FirearmGameplay.js';
import { DamageSystem } from './DamageSystem.js';
import { ProtectiveEquipment } from './ProtectiveEquipment.js';
import { Stabbing } from './Stabbing.js';
import { Grapple } from './Grapple.js';
import { Holsters } from './Holsters.js';
import { Haptics } from './Haptics.js';
import { HordeDirector } from './HordeDirector.js';

export class CombatManager {
  constructor() {
    this.phase = 7;
    this.melee = new Melee();
    this.firearm = new FirearmGameplay();
    this.damage = new DamageSystem();
    this.armor = new ProtectiveEquipment();
    this.stabbing = new Stabbing();
    this.grapple = new Grapple();
    this.holsters = new Holsters();
    this.haptics = new Haptics();
    this.horde = new HordeDirector();
    this.firearm.giveStarter(3);
    this.difficulty = 'survivor';
    this._hand = new THREE.Vector3();
    this._other = new THREE.Vector3();
    this.triggerLatch = false;
    this.ejectLatch = false;
    this.lastHits = [];
  }

  holdingFirearm(grab) {
    return [grab.held[0], grab.held[1]].some((mesh) => mesh?.userData.item?.type === 'pistol');
  }

  pistolMesh(grab) {
    return [grab.held[0], grab.held[1]].find((mesh) => mesh?.userData.item?.type === 'pistol') || null;
  }

  pistolHand(grab) {
    if (grab.held[0]?.userData.item?.type === 'pistol') return 0;
    if (grab.held[1]?.userData.item?.type === 'pistol') return 1;
    return -1;
  }

  magazineMesh(grab) {
    return [grab.held[0], grab.held[1]].find((mesh) => mesh?.userData.item?.type === 'magazine' || mesh?.userData.item?.type === 'ammo') || null;
  }

  twoHanded(grab) {
    return !!(grab.support && grab.support.mesh);
  }

  blocking(grab, eyeY, player, presenting) {
    const pos = player?.rig?.position;
    if (this.melee.isBlocking(grab.held[0], eyeY, pos) || this.melee.isBlocking(grab.held[1], eyeY, pos)) return true;
    if (!player) return false;
    for (let i = 0; i < 2; i++) {
      if (grab.held[i]) continue;
      player.handWorldPosition(i, presenting, this._hand);
      if (this.melee.emptyHandBlock(this._hand, eyeY, pos)) return true;
    }
    return false;
  }

  bindSession(session) {
    this.haptics.bind(session);
  }

  applyDifficulty(name) {
    this.difficulty = name || 'survivor';
    if (name === 'casual') {
      this.firearm.giveStarter(5);
      this.grapple.biteDelay = 2.6;
    } else if (name === 'hardcore') {
      this.firearm.giveStarter(2);
      this.grapple.biteDelay = 1.55;
    } else {
      this.firearm.giveStarter(3);
      this.grapple.biteDelay = 2.15;
    }
  }

  handlePlayerHits(hits, grab, player, presenting, blocked) {
    const events = [];
    for (const hit of hits) {
      if (blocked) {
        this.haptics.pulse(hit.side === 'left' ? 'left' : 'right', 0.35, 30);
        events.push({ blocked: true, hit });
        continue;
      }
      const started = this.grapple.tryStart(hit, player.rig.position, grab);
      if (started) {
        this.haptics.pulse(started.hand === 0 ? 'left' : 'right', 0.75, 90);
        events.push({ grapple: true, hit });
      } else {
        events.push({ bite: true, hit });
      }
    }
    return events;
  }

  update(dt, grab, zombies, react, camera, input, player, presenting, ctx = {}) {
    this.melee.update(dt);
    this.firearm.update(dt, grab);
    this.grapple.update(dt);
    this.bindSession(ctx.session || null);
    const hits = [];
    const two = this.twoHanded(grab);
    const stamina = ctx.stamina ?? 1;
    const slots = ctx.inventory?.slots;

    if (this.stabbing.embed) {
      const stab = this.stabbing.update(dt, grab, player, presenting, react);
      if (stab) {
        hits.push(stab);
        if (stab.pulled || stab.killed) this.haptics.pulse(this.stabbing.embed ? 'both' : (grab.held[0] ? 'left' : 'right'), 0.55, 45);
      }
    }

    if (this.grapple.grabs.length) {
      this.grapple.pullHands(player, presenting, grab);
      this.haptics.pulse(this.grapple.active.hand === 0 ? 'left' : 'right', 0.45, 28);
      if (this.grapple.piled()) {
        hits.push({ piled: true, knockdown: true, grabs: this.grapple.grabs.length });
        if (ctx.drainStamina) ctx.drainStamina(0.08);
      }
      const shoved = this.grapple.tryShove(grab, player, presenting);
      if (shoved) {
        hits.push({ shoveOff: true, zombie: shoved.zombie });
        this.haptics.pulse('both', 0.5, 40);
        react(shoved.zombie, 1, { zone: 'body', push: true });
      } else {
        const due = this.grapple.biteDue();
        if (due) {
          const bite = this.grapple.releaseOne(due, 'bite');
          hits.push({ bite: true, zombie: bite.zombie, hand: bite.hand });
        }
      }
    }

    for (let i = 0; i < 2; i++) {
      const grip = i === 0 ? input.left.grip : input.right.grip;
      player.handWorldPosition(i, presenting, this._hand);
      if (grip > 0.65) this.holsters.tryDraw(i, this._hand, grab, slots);

      const held = grab.held[i];
      if (held) {
        if (held.userData.item?.type === 'pistol' || held.userData.embedded) continue;
        held.userData.combatScale = grab.combatScale?.[i] ?? 1;
        if (!this.stabbing.embed && this.stabbing.canStab(held.userData.item)) {
          const embed = this.stabbing.tryEmbed(held, grab.handVel[i], zombies, i);
          if (embed) {
            hits.push(embed);
            this.haptics.pulse(i === 0 ? 'left' : 'right', 0.8, 55);
            react(embed.zombie, 1, { zone: 'head', dirX: grab.handVel[i].x, dirZ: grab.handVel[i].z });
            if (ctx.drainStamina) ctx.drainStamina(0.08);
            continue;
          }
          if (grab.handVel[i].length() > 1.35) continue;
        }
        const hit = this.melee.tryHit(held, grab.handVel[i], zombies, (z, force, extra) => this.damage.apply(z, force, react, extra), two, stamina);
        if (hit) {
          hits.push(hit);
          this.haptics.pulse(i === 0 ? 'left' : 'right', hit.broken ? 0.7 : Math.min(1, 0.35 + hit.energy * 0.06), hit.broken ? 55 : 36);
          if (ctx.drainStamina) ctx.drainStamina(hit.staminaCost || 0.06);
          if (ctx.onNoise) ctx.onNoise(held.position.x, held.position.z, 'melee');
        } else if (!this.grapple.active) {
          const shove = this.melee.tryPush(held.position, grab.handVel[i], zombies, (z, force, extra) => this.damage.apply(z, force, react, extra), held);
          if (shove) {
            hits.push(shove);
            this.haptics.pulse(i === 0 ? 'left' : 'right', 0.45, 32);
          }
        }
      } else if (!this.grapple.active) {
        const push = this.melee.tryPush(this._hand, grab.handVel[i], zombies, (z, force, extra) => this.damage.apply(z, force, react, extra));
        if (push) {
          hits.push(push);
          this.haptics.pulse(i === 0 ? 'left' : 'right', 0.4, 30);
        }
      }
    }

    const pistol = this.pistolMesh(grab);
    const mag = this.magazineMesh(grab);
    const pistolHand = this.pistolHand(grab);
    const trigger = input.right.trigger > 0.85 || input.left.trigger > 0.85 || input.keys?.has?.('KeyV');
    const eject = input.right.secondary || input.left.secondary || input.keys?.has?.('KeyB');

    if (pistol && mag) this.firearm.tryInsertFromHand(pistol, mag);
    if (pistol && pistolHand >= 0) {
      const other = pistolHand === 0 ? 1 : 0;
      player.handWorldPosition(other, presenting, this._other);
      if (this.firearm.tryChamber(pistol, this._other, grab.handVel[other])) {
        hits.push({ chamber: true, ammo: this.firearm.ammo });
        this.haptics.pulse(other === 0 ? 'left' : 'right', 0.4, 28);
        input.useConsumed = true;
      }
    }

    if (pistol && eject && !this.ejectLatch) {
      const ejected = this.firearm.ejectMagazine(mag?.userData.item);
      if (ejected) {
        hits.push({ eject: true, ammo: ejected.ammo });
        this.haptics.pulse(pistolHand === 0 ? 'left' : 'right', 0.3, 22);
      }
      this.ejectLatch = true;
      input.useConsumed = true;
    }
    if (!eject) this.ejectLatch = false;

    if (pistol && mag && this.firearm.tryInsertFromHand(pistol, mag) && trigger) {
      hits.push({ reload: true, ammo: this.firearm.ammo, magIn: true });
      input.useConsumed = true;
      this.haptics.pulse(pistolHand === 0 ? 'left' : 'right', 0.35, 24);
    } else if (pistol && trigger && !this.triggerLatch) {
      const shot = this.firearm.fire(pistol, camera, zombies, (z, force, extra) => this.damage.apply(z, force, react, extra));
      if (shot) {
        hits.push(shot);
        this.haptics.pulse(pistolHand === 0 ? 'left' : 'right', shot.dry ? 0.2 : 0.9, shot.dry ? 18 : 55);
        if (!shot.dry && ctx.onNoise) {
          const origin = pistol.position;
          ctx.onNoise(origin.x, origin.z, 'gunshot');
        }
      }
      input.useConsumed = true;
      this.triggerLatch = true;
    }
    if (!trigger) this.triggerLatch = false;

    const debugReload = input.keys?.has?.('KeyR') && pistol && input.right.grip < 0.4;
    if (debugReload) {
      input.keys.delete('KeyR');
      if (this.firearm.reload()) hits.push({ reload: true, ammo: this.firearm.ammo });
    }

    this.lastHits = hits;
    return hits;
  }
}
