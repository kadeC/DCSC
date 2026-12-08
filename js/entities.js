// DCSC // UPTIME 1337 — Player, Weapon-Mod Projectiles, Enemies, 4 Bosses, Pickups, Particles

import { PHYSICS, GROUND_Y, COLORS } from './constants.js';

let NEXT_ENTITY_ID = 1;

export class Player {
  constructor(x, y) {
    this.id = NEXT_ENTITY_ID++;
    this.x = x;
    this.y = y;
    this.w = 28;
    this.h = 46;
    this.standH = 46;
    this.slideH = 26;

    this.vx = 0;
    this.vy = 0;
    this.facing = 1;

    this.onGround = false;
    this.coyoteTimer = 0;
    this.jumpBuffer = 0;
    this.jumpsLeft = 2;

    this.sliding = false;
    this.slideTimer = 0;

    this.dashing = false;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.dashTrail = [];

    this.fireCooldown = 0;
    this.muzzleFlash = 0;

    this.integrity = 100;
    this.maxIntegrity = 100;
    this.invulnTimer = 0;
    this.hasShield = false;
    this.godMode = false;

    // Weapon Mod Inventory (0 = locked, 1..3 = MK-I..MK-III)
    this.activeWeapon = 'ping';
    this.modLevels = {
      ping: 1,
      syn: 0,
      trace: 0,
      ddos: 0,
    };

    // Power-up & debuff timers
    this.coffeeTimer = 0;
    this.sudoTimer = 0;
    this.otterSlowTimer = 0;

    // Animation state
    this.runCycle = 0;
    this.squashX = 1;
    this.squashY = 1;
  }

  get isSudo() {
    return this.sudoTimer > 0;
  }

  get isOverclocked() {
    return this.coffeeTimer > 0 || this.godMode;
  }

  get centerX() {
    return this.x + this.w * 0.5;
  }

  get centerY() {
    return this.y + this.h * 0.5;
  }

  requestJump() {
    this.jumpBuffer = PHYSICS.JUMP_BUFFER;
  }

  cutJump() {
    if (this.vy < -140) {
      this.vy *= PHYSICS.JUMP_CUT;
    }
  }

  triggerDash(dir, sound, particles) {
    if (this.dashCooldown > 0 || this.dashing) return false;
    this.dashing = true;
    this.dashTimer = PHYSICS.DASH_DURATION;
    this.dashCooldown = this.godMode
      ? PHYSICS.DASH_COOLDOWN * 0.32
      : this.isOverclocked
      ? PHYSICS.DASH_COOLDOWN * 0.55
      : PHYSICS.DASH_COOLDOWN;
    this.facing = dir || this.facing;
    this.vx = this.facing * PHYSICS.DASH_SPEED;
    this.vy = 0;
    this.invulnTimer = Math.max(this.invulnTimer, PHYSICS.DASH_DURATION + 0.08);
    this.squashX = 1.35;
    this.squashY = 0.72;
    sound.sfxDash();
    for (let i = 0; i < 10; i++) {
      particles.push(new Particle(
        this.centerX,
        this.centerY + (Math.random() - 0.5) * 24,
        -this.facing * (80 + Math.random() * 180),
        (Math.random() - 0.5) * 90,
        this.godMode ? COLORS.gold : COLORS.cyan,
        0.28 + Math.random() * 0.16,
        3
      ));
    }
    return true;
  }

  update(dt, input, platforms, gaps, cameraX, cameraWidth, sound, particles) {
    if (this.coyoteTimer > 0) this.coyoteTimer -= dt;
    if (this.jumpBuffer > 0) this.jumpBuffer -= dt;
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.muzzleFlash > 0) this.muzzleFlash = Math.max(0, this.muzzleFlash - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.coffeeTimer > 0) this.coffeeTimer = Math.max(0, this.coffeeTimer - dt);
    if (this.sudoTimer > 0) this.sudoTimer = Math.max(0, this.sudoTimer - dt);
    if (this.otterSlowTimer > 0) this.otterSlowTimer = Math.max(0, this.otterSlowTimer - dt);

    this.squashX += (1 - this.squashX) * Math.min(1, dt * 14);
    this.squashY += (1 - this.squashY) * Math.min(1, dt * 14);

    for (let i = this.dashTrail.length - 1; i >= 0; i--) {
      this.dashTrail[i].alpha -= dt * 4.5;
      if (this.dashTrail[i].alpha <= 0) this.dashTrail.splice(i, 1);
    }

    const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (moveDir !== 0 && !this.dashing) {
      this.facing = moveDir;
    }

    const wantSlide = input.down && this.onGround && !this.dashing;
    if (wantSlide && !this.sliding) {
      this.sliding = true;
      this.slideTimer = PHYSICS.SLIDE_DURATION;
      const oldBottom = this.y + this.h;
      this.h = this.slideH;
      this.y = oldBottom - this.h;
      if (Math.abs(this.vx) > 60 || moveDir !== 0) {
        this.vx = (moveDir || this.facing) * PHYSICS.SLIDE_BOOST;
        sound.sfxSlide();
        for (let i = 0; i < 6; i++) {
          particles.push(new Particle(
            this.x + this.w * 0.5,
            this.y + this.h - 2,
            -this.facing * (60 + Math.random() * 100),
            -20 - Math.random() * 50,
            COLORS.amber,
            0.25,
            2.5
          ));
        }
      }
    } else if (!input.down && this.sliding) {
      this.standUp();
    } else if (this.sliding) {
      this.slideTimer -= dt;
      if (this.slideTimer <= 0 && !input.down) {
        this.standUp();
      }
    }

    if (this.dashing) {
      this.dashTimer -= dt;
      this.dashTrail.push({
        x: this.x,
        y: this.y,
        w: this.w,
        h: this.h,
        facing: this.facing,
        alpha: 0.72,
      });
      this.vx = this.facing * PHYSICS.DASH_SPEED;
      this.vy = 0;
      if (this.dashTimer <= 0) {
        this.dashing = false;
        this.vx *= 0.48;
      }
    } else {
      const speedMult = this.godMode ? 1.32 : this.isOverclocked ? 1.24 : 1.0;
      const maxSpeed = PHYSICS.MOVE_SPEED * speedMult;
      const accel = this.onGround ? PHYSICS.GROUND_ACCEL : PHYSICS.AIR_ACCEL;

      if (moveDir !== 0 && (!this.sliding || this.slideTimer <= 0)) {
        this.vx += moveDir * accel * dt;
        if (Math.abs(this.vx) > maxSpeed) {
          this.vx = Math.sign(this.vx) * maxSpeed;
        }
      } else {
        const decel = this.sliding ? PHYSICS.FRICTION * 0.45 : PHYSICS.FRICTION;
        if (Math.abs(this.vx) <= decel * dt) {
          this.vx = 0;
        } else {
          this.vx -= Math.sign(this.vx) * decel * dt;
        }
      }

      this.vy = Math.min(PHYSICS.MAX_FALL_SPEED, this.vy + PHYSICS.GRAVITY * dt);
    }

    if (this.jumpBuffer > 0 && !this.dashing) {
      const canGroundJump = this.onGround || this.coyoteTimer > 0;
      if (canGroundJump) {
        if (this.sliding) this.standUp();
        this.vy = PHYSICS.JUMP_VEL;
        this.onGround = false;
        this.coyoteTimer = 0;
        this.jumpBuffer = 0;
        this.jumpsLeft = this.godMode ? 3 : 1;
        this.squashX = 0.78;
        this.squashY = 1.26;
        sound.sfxJump();
        for (let i = 0; i < 6; i++) {
          particles.push(new Particle(
            this.centerX + (Math.random() - 0.5) * 18,
            this.y + this.h,
            (Math.random() - 0.5) * 90,
            -10 - Math.random() * 40,
            this.godMode ? COLORS.gold : COLORS.cyan,
            0.22,
            2.5
          ));
        }
      } else if (this.jumpsLeft > 0) {
        if (this.sliding) this.standUp();
        this.vy = PHYSICS.DOUBLE_JUMP_VEL;
        this.jumpsLeft--;
        this.jumpBuffer = 0;
        this.squashX = 0.75;
        this.squashY = 1.28;
        sound.sfxDoubleJump();
        for (let i = 0; i < 12; i++) {
          const angle = (Math.PI * 2 * i) / 12;
          particles.push(new Particle(
            this.centerX,
            this.y + this.h - 4,
            Math.cos(angle) * 110,
            Math.sin(angle) * 35 + 20,
            this.godMode ? COLORS.gold : COLORS.cyan,
            0.28,
            2.8
          ));
        }
      }
    }

    const prevBottom = this.y + this.h;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    const minX = cameraX + 26;
    const maxX = cameraX + cameraWidth - this.w - 36;
    if (this.x < minX) {
      this.x = minX;
      if (this.vx < 0) this.vx = 0;
    } else if (this.x > maxX) {
      this.x = maxX;
      if (this.vx > 0) this.vx = 0;
    }

    const wasOnGround = this.onGround;
    this.onGround = false;

    if (this.vy >= 0) {
      for (const p of platforms) {
        if (
          this.x + this.w - 4 > p.x &&
          this.x + 4 < p.x + p.w &&
          prevBottom <= p.y + 8 &&
          this.y + this.h >= p.y
        ) {
          this.y = p.y - this.h;
          this.vy = 0;
          this.onGround = true;
          this.jumpsLeft = this.godMode ? 3 : 2;
          break;
        }
      }
    }

    if (!this.onGround && this.vy >= 0 && this.y + this.h >= GROUND_Y && prevBottom <= GROUND_Y + 18) {
      const footLeft = this.x + 6;
      const footRight = this.x + this.w - 6;
      let overGap = false;
      for (const g of gaps) {
        if (footLeft >= g.x && footRight <= g.x + g.w) {
          overGap = true;
          break;
        }
      }
      if (!overGap) {
        this.y = GROUND_Y - this.h;
        this.vy = 0;
        this.onGround = true;
        this.jumpsLeft = this.godMode ? 3 : 2;
      }
    }

    if (!wasOnGround && this.onGround) {
      this.squashX = 1.24;
      this.squashY = 0.8;
    }
    if (wasOnGround && !this.onGround && this.vy >= 0) {
      this.coyoteTimer = PHYSICS.COYOTE_TIME;
    }

    if (this.onGround && !this.sliding) {
      const animSpeed = Math.abs(this.vx) > 20 ? Math.abs(this.vx) * 0.04 : 6.5;
      this.runCycle += dt * animSpeed;
    } else {
      this.runCycle += dt * 3;
    }
  }

  standUp() {
    if (!this.sliding) return;
    const oldBottom = this.y + this.h;
    this.h = this.standH;
    this.y = oldBottom - this.h;
    this.sliding = false;
  }

  damage(amount) {
    if (this.godMode) return 'god';
    if (this.invulnTimer > 0 || this.isSudo) return 'immune';
    if (this.hasShield) {
      this.hasShield = false;
      this.invulnTimer = 1.0;
      return 'shield';
    }
    this.integrity = Math.max(0, this.integrity - amount);
    this.invulnTimer = 1.25;
    return 'hit';
  }
}

export class Projectile {
  constructor(x, y, vx, vy, fromPlayer = true, label = 'SYN', color = COLORS.cyan, damage = 1, opts = {}) {
    this.id = NEXT_ENTITY_ID++;
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.fromPlayer = fromPlayer;
    this.label = label;
    this.color = color;
    this.damage = damage;

    this.kind = opts.kind || 'bolt'; // 'bolt' | 'rail' | 'mortar' | 'missile' | 'wave'
    this.w = opts.w || (this.kind === 'rail' ? 38 : this.kind === 'mortar' ? 14 : fromPlayer ? 18 : 14);
    this.h = opts.h || (this.kind === 'rail' ? 6 : this.kind === 'mortar' ? 14 : fromPlayer ? 7 : 10);
    this.life = opts.life || (this.kind === 'mortar' ? 2.6 : 2.1);
    this.dead = false;

    this.pierce = opts.pierce || 0;
    this.hitIds = new Set();
    this.bounces = opts.bounces || 0;
    this.gravity = opts.gravity || 0;
    this.aoe = opts.aoe || 0;
    this.homing = opts.homing || false;
    this.shootable = opts.shootable || false;
    this.waveAmp = opts.waveAmp || 0;
    this.waveFreq = opts.waveFreq || 0;
    this.age = 0;
    this.trail = [];
  }

  update(dt, player, platforms) {
    this.age += dt;
    if (this.kind === 'rail' || this.kind === 'mortar' || this.kind === 'missile') {
      this.trail.push({ x: this.x + this.w * 0.5, y: this.y + this.h * 0.5 });
      if (this.trail.length > 7) this.trail.shift();
    }

    if (this.homing && player && !this.fromPlayer) {
      const dx = player.centerX - (this.x + this.w * 0.5);
      const dy = player.centerY - (this.y + this.h * 0.5);
      const targetAngle = Math.atan2(dy, dx);
      const curAngle = Math.atan2(this.vy, this.vx);
      const speed = Math.hypot(this.vx, this.vy) || 220;
      let diff = targetAngle - curAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const newAngle = curAngle + Math.max(-2.1 * dt, Math.min(2.1 * dt, diff));
      this.vx = Math.cos(newAngle) * speed;
      this.vy = Math.sin(newAngle) * speed;
    }

    if (this.gravity) {
      this.vy += this.gravity * dt;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.waveAmp) {
      this.y += Math.sin(this.age * this.waveFreq) * this.waveAmp * dt;
    }

    // Bouncing DDoS Mortar off floor & platforms
    if (this.bounces > 0 && this.vy > 0) {
      if (this.y + this.h >= GROUND_Y) {
        this.y = GROUND_Y - this.h;
        this.vy = -Math.abs(this.vy) * 0.78 - 90;
        this.bounces--;
      } else if (platforms) {
        for (const p of platforms) {
          if (
            this.x + this.w > p.x &&
            this.x < p.x + p.w &&
            this.y + this.h >= p.y &&
            this.y + this.h <= p.y + 14
          ) {
            this.y = p.y - this.h;
            this.vy = -Math.abs(this.vy) * 0.78 - 70;
            this.bounces--;
            break;
          }
        }
      }
    }

    this.life -= dt;
    if (this.life <= 0) this.dead = true;
  }
}

export class Enemy {
  constructor(type, x, y, extra = {}) {
    this.id = NEXT_ENTITY_ID++;
    this.type = type;
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.dead = false;
    this.hitFlash = 0;
    this.timer = Math.random() * 2;
    this.fireTimer = 1.2 + Math.random() * 1.1;
    this.baseY = y;

    if (type === 'leak') {
      this.w = 38;
      this.h = 26;
      this.hp = 2;
      this.maxHp = 2;
      this.score = 180;
      this.vx = -42;
      this.tag = '0xLEAK';
    } else if (type === 'drone') {
      this.w = 38;
      this.h = 26;
      this.hp = 3;
      this.maxHp = 3;
      this.score = 260;
      this.vx = -55;
      this.tag = 'AS64512';
    } else if (type === 'fork') {
      this.w = 32;
      this.h = 32;
      this.hp = 2;
      this.maxHp = 2;
      this.score = 240;
      this.vx = -85;
      this.vy = -260;
      this.tag = ':(){ :|:& };:';
    } else if (type === 'miniFork') {
      this.w = 20;
      this.h = 20;
      this.hp = 1;
      this.maxHp = 1;
      this.score = 120;
      this.vx = extra.vx ?? -120;
      this.vy = extra.vy ?? -300;
      this.tag = 'fork()';
    } else if (type === 'intern') {
      this.w = 34;
      this.h = 46;
      this.hp = 3;
      this.maxHp = 3;
      this.score = 350;
      this.vx = -175;
      this.tag = 'git push -f';
    } else if (type === 'otter') {
      this.w = 40;
      this.h = 24;
      this.hp = 2;
      this.maxHp = 2;
      this.score = 320;
      this.vx = extra.vx ?? -128;
      this.vy = 0;
      this.hopTimer = 0.6 + Math.random() * 0.9;
      this.tag = 'OTTER // SLOW';
    }
  }

  update(dt, player, projectiles, gaps) {
    this.timer += dt;
    if (this.hitFlash > 0) this.hitFlash -= dt;

    if (this.type === 'leak') {
      this.x += this.vx * dt;
      const overGap = gaps.some(g => this.x + this.w * 0.5 > g.x && this.x + this.w * 0.5 < g.x + g.w);
      if (overGap) this.vx *= -1;
      this.y = GROUND_Y - this.h;
    } else if (this.type === 'drone') {
      this.x += this.vx * dt;
      this.y = this.baseY + Math.sin(this.timer * 3.6) * 26;
      this.fireTimer -= dt;
      if (this.fireTimer <= 0 && this.x - player.x < 560 && this.x > player.x - 40) {
        this.fireTimer = 1.9 + Math.random() * 0.7;
        const dx = player.centerX - (this.x + this.w * 0.5);
        const dy = player.centerY - (this.y + this.h * 0.5);
        const len = Math.hypot(dx, dy) || 1;
        const spd = 285;
        projectiles.push(new Projectile(
          this.x + 4,
          this.y + this.h * 0.5,
          (dx / len) * spd,
          (dy / len) * spd,
          false,
          'RST',
          COLORS.orange,
          1
        ));
      }
    } else if (this.type === 'fork' || this.type === 'miniFork') {
      this.vy += PHYSICS.GRAVITY * 0.72 * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      if (this.y + this.h >= GROUND_Y) {
        this.y = GROUND_Y - this.h;
        this.vy = this.type === 'fork' ? -360 : -290;
      }
    } else if (this.type === 'intern') {
      this.x += this.vx * dt;
      this.y = GROUND_Y - this.h;
    } else if (this.type === 'otter') {
      // Scurrying river otter with agile bounding hops & gap avoidance!
      this.vy += PHYSICS.GRAVITY * 0.85 * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      const aheadX = this.vx < 0 ? this.x - 6 : this.x + this.w + 6;
      const overGap = gaps.some(g => aheadX > g.x && aheadX < g.x + g.w);
      if (overGap && this.y + this.h >= GROUND_Y - 2) {
        this.vy = -340; // Otter playfully leaps across floor tile gaps!
      }
      if (this.y + this.h >= GROUND_Y) {
        this.y = GROUND_Y - this.h;
        this.vy = 0;
        this.hopTimer -= dt;
        if (this.hopTimer <= 0) {
          this.vy = -215 - Math.random() * 55;
          this.hopTimer = 0.85 + Math.random() * 0.85;
        }
      }
    }
  }
}

export class Boss {
  constructor(type, arenaX) {
    this.id = NEXT_ENTITY_ID++;
    this.type = type; // 'dns' | 'lvv' | 'kernel' | 'bgp' | 'cloudbill'
    this.arenaX = arenaX;
    this.x = arenaX + 860;
    this.targetX = arenaX + 740;
    this.y =
      type === 'dns' ? 160
      : type === 'lvv' ? 236
      : type === 'bgp' ? 140
      : type === 'cloudbill' ? 145
      : 210;
    this.w = type === 'kernel' ? 128 : type === 'cloudbill' ? 124 : type === 'lvv' ? 112 : 112;
    this.h = type === 'kernel' ? 170 : type === 'cloudbill' ? 148 : type === 'lvv' ? 144 : type === 'bgp' ? 116 : 132;

    const hpMap = { dns: 44, lvv: 58, kernel: 66, bgp: 78, cloudbill: 94 };
    this.maxHp = hpMap[type] || 60;
    this.hp = this.maxHp;
    this.phase = 1;
    this.timer = 0;
    this.attackTimer = 1.5;
    this.attackIndex = 0;
    this.hitFlash = 0;
    this.entered = false;
    this.dead = false;

    // Horizontal beam attack (DNS / Kernel / CloudBill)
    this.beamWarning = 0;
    this.beamActive = 0;
    this.beamY = 360;

    // Vertical falling columns / invoice slams (BGP / Cloud Bill)
    this.columns = []; // { x, w, warn, active, label, color }
    this.teleportTrail = null; // { fromX, fromY, toX, toY, alpha }

    // Fiber-optic cable whips (LVV — Low Voltage Vendor)
    this.whips = []; // { warn, maxWarn, active, maxActive, fromY, toY, curY, reach, color, label, phase, cracked }

    const names = {
      dns: "IT'S ALWAYS DNS",
      lvv: 'LVV // LOW VOLTAGE VENDOR',
      kernel: 'KERNEL PANIC 0xDEADBEEF',
      bgp: 'BGP HIJACKER // AS666',
      cloudbill: 'THE CLOUD BILL ($999K/MO)',
    };
    this.name = names[type] || 'SEV-1 ANOMALY';
  }

  update(dt, player, projectiles, enemies, particles, sound) {
    this.timer += dt;
    if (this.hitFlash > 0) this.hitFlash -= dt;

    if (this.teleportTrail) {
      this.teleportTrail.alpha -= dt * 2.2;
      if (this.teleportTrail.alpha <= 0) this.teleportTrail = null;
    }

    // Update vertical slam columns
    for (let i = this.columns.length - 1; i >= 0; i--) {
      const col = this.columns[i];
      if (col.warn > 0) {
        col.warn -= dt;
        if (col.warn <= 0) {
          col.active = 0.55;
          sound.sfxBossAlarm();
        }
      } else if (col.active > 0) {
        col.active -= dt;
        if (col.active <= 0) {
          this.columns.splice(i, 1);
        }
      }
    }

    // Update LVV Fiber Optic Cable Whips
    for (let i = this.whips.length - 1; i >= 0; i--) {
      const w = this.whips[i];
      if (w.warn > 0) {
        w.warn -= dt;
        if (w.warn <= 0) {
          w.active = w.maxActive;
          w.curY = w.fromY;
          if (!w.cracked) {
            w.cracked = true;
            sound.sfxWhipCrack();
          }
        }
      } else if (w.active > 0) {
        w.active -= dt;
        const progress = 1 - Math.max(0, w.active) / w.maxActive;
        w.curY = w.fromY + (w.toY - w.fromY) * progress;
        if (w.active <= 0) {
          this.whips.splice(i, 1);
        }
      }
    }

    if (!this.entered) {
      this.x += (this.targetX - this.x) * Math.min(1, dt * 3.5);
      if (Math.abs(this.x - this.targetX) < 4) {
        this.x = this.targetX;
        this.entered = true;
      }
      return;
    }

    const enraged = this.hp <= this.maxHp * 0.45;
    this.phase = enraged ? 2 : 1;

    // Boss Movement Patterns
    if (this.type === 'dns') {
      this.y = 165 + Math.sin(this.timer * (enraged ? 2.5 : 1.7)) * 88;
      this.x = this.targetX + Math.cos(this.timer * 1.1) * 38;
    } else if (this.type === 'lvv') {
      // Strides & hovers on rolling fiber-reel cart along the right aisle
      this.y = 248 + Math.sin(this.timer * (enraged ? 2.6 : 1.7)) * 44;
      this.x = this.targetX + Math.sin(this.timer * (enraged ? 1.8 : 1.15)) * 68;
    } else if (this.type === 'kernel') {
      this.y = 225 + Math.sin(this.timer * (enraged ? 2.1 : 1.3)) * 55;
      this.x = this.targetX + Math.sin(this.timer * 0.9) * 44;
    } else if (this.type === 'bgp') {
      // Smoothly hover around current teleport anchor
      this.y += Math.sin(this.timer * 3.2) * 35 * dt;
      this.y = Math.max(96, Math.min(285, this.y));
    } else if (this.type === 'cloudbill') {
      this.y = 148 + Math.sin(this.timer * (enraged ? 2.2 : 1.4)) * 64;
      this.x = this.targetX + Math.sin(this.timer * 1.1) * 52;
    }

    if (this.beamWarning > 0) {
      this.beamWarning -= dt;
      if (this.beamWarning <= 0) {
        this.beamActive = 0.7;
        sound.sfxBossAlarm();
      }
      return;
    }
    if (this.beamActive > 0) {
      this.beamActive -= dt;
      return;
    }

    this.attackTimer -= dt;
    if (this.attackTimer > 0) return;

    this.attackIndex = (this.attackIndex + 1) % 3;
    this.attackTimer = enraged ? 1.35 : 1.85;

    const originX = this.x + 12;
    const originY = this.y + this.h * 0.5;

    if (this.type === 'lvv') {
      // LVV (LOW VOLTAGE VENDOR) — Glowing OS2/OM4 Fiber Optic Whip Specialist!
      this.attackTimer = enraged ? 1.45 : 1.95;
      if (this.attackIndex === 0) {
        // Horizontal OS2 Yellow Fiber Whip Lash aimed at player height (plus a 2nd staggered OM4 Aqua whip when enraged!)
        const targetY = Math.max(220, Math.min(GROUND_Y - 22, player.centerY));
        this.whips.push({
          warn: enraged ? 0.68 : 0.82,
          maxWarn: enraged ? 0.68 : 0.82,
          active: 0,
          maxActive: 0.42,
          fromY: targetY,
          toY: targetY,
          curY: targetY,
          reach: 740,
          color: COLORS.hazard, // OS2 Single-Mode Yellow Fiber!
          label: 'OS2 FIBER WHIP',
          phase: this.timer,
          cracked: false,
        });
        if (enraged) {
          const altY = targetY > 340 ? 255 : GROUND_Y - 24;
          this.whips.push({
            warn: 1.05,
            maxWarn: 1.05,
            active: 0,
            maxActive: 0.42,
            fromY: altY,
            toY: altY,
            curY: altY,
            reach: 740,
            color: COLORS.cyan, // OM4 Multimode Aqua Fiber!
            label: 'OM4 DOUBLE LASH',
            phase: this.timer + 1.9,
            cracked: false,
          });
        }
      } else if (this.attackIndex === 1) {
        // Sweeping OM4 Aqua Fiber Lasso arcing top-to-bottom or bottom-to-top across the aisle!
        const sweepDown = Math.random() < 0.5;
        const fromY = sweepDown ? 215 : GROUND_Y - 20;
        const toY = sweepDown ? GROUND_Y - 20 : 215;
        this.whips.push({
          warn: enraged ? 0.72 : 0.86,
          maxWarn: enraged ? 0.72 : 0.86,
          active: 0,
          maxActive: enraged ? 0.62 : 0.74,
          fromY,
          toY,
          curY: fromY,
          reach: 720,
          color: COLORS.cyan,
          label: 'OM4 FIBER SWEEP',
          phase: this.timer,
          cracked: false,
        });
      } else {
        // Toss bouncing unlabeled LC/SC fiber-spool bolts + occasionally release a roaming Otter!
        const count = enraged ? 4 : 3;
        for (let i = 0; i < count; i++) {
          projectiles.push(new Projectile(
            originX,
            originY - 12,
            -270 - i * 68,
            -210 - i * 45,
            false,
            i % 2 === 0 ? 'OS2' : 'OM4',
            i % 2 === 0 ? COLORS.hazard : COLORS.cyan,
            1,
            { kind: 'mortar', gravity: 880, bounces: 3, w: 15, h: 15, life: 3.0 }
          ));
        }
        sound.sfxWhipCrack();
        if (enemies.length < 2 && !enemies.some(e => e.type === 'otter')) {
          enemies.push(new Enemy('otter', this.x - 24, GROUND_Y - 24, { vx: -140 }));
        }
      }
      return;
    }

    if (this.type === 'dns' || this.type === 'kernel') {
      if (this.attackIndex === 0) {
        const count = enraged ? 5 : 3;
        const spread = enraged ? 0.58 : 0.42;
        const baseAngle = Math.atan2(player.centerY - originY, player.centerX - originX);
        for (let i = 0; i < count; i++) {
          const offset = (i / (count - 1) - 0.5) * spread;
          const a = baseAngle + offset;
          const spd = enraged ? 330 : 280;
          projectiles.push(new Projectile(
            originX,
            originY,
            Math.cos(a) * spd,
            Math.sin(a) * spd,
            false,
            this.type === 'dns' ? 'NXD' : '0x00',
            this.type === 'dns' ? COLORS.amber : COLORS.crimson,
            1
          ));
        }
        sound.sfxShoot('ping');
      } else if (this.attackIndex === 1) {
        this.beamY = Math.max(255, Math.min(GROUND_Y - 26, player.centerY));
        this.beamWarning = 0.85;
      } else if (enemies.length < 2) {
        const e = new Enemy(this.type === 'dns' ? 'drone' : 'fork', this.x - 16, this.y + 40);
        e.hp = 2;
        enemies.push(e);
      } else {
        const dx = player.centerX - originX;
        const dy = player.centerY - originY;
        const len = Math.hypot(dx, dy) || 1;
        projectiles.push(new Projectile(originX, originY - 18, (dx / len) * 340, (dy / len) * 340, false, '504', COLORS.crimson, 1));
        projectiles.push(new Projectile(originX, originY + 18, (dx / len) * 340, (dy / len) * 340, false, '504', COLORS.crimson, 1));
      }
    } else if (this.type === 'bgp') {
      // BGP HIJACKER // AS666
      if (this.attackIndex === 0) {
        // Teleport to a fresh routing node leaving a glowing fiber tether!
        const oldX = this.x + this.w * 0.5;
        const oldY = this.y + this.h * 0.5;
        const nodes = [
          { x: this.arenaX + 740, y: 120 },
          { x: this.arenaX + 680, y: 245 },
          { x: this.arenaX + 540, y: 130 },
          { x: this.arenaX + 755, y: 185 },
        ];
        const next = nodes[Math.floor(Math.random() * nodes.length)];
        this.x = next.x;
        this.y = next.y;
        this.teleportTrail = {
          fromX: oldX,
          fromY: oldY,
          toX: this.x + this.w * 0.5,
          toY: this.y + this.h * 0.5,
          alpha: 1,
        };
        sound.sfxBossTeleport();
        // Immediately fire sine-wave ROUTE LEAK stream
        const count = enraged ? 4 : 3;
        for (let i = 0; i < count; i++) {
          projectiles.push(new Projectile(
            this.x,
            this.y + 24 + i * 24,
            -275 - i * 20,
            0,
            false,
            'BGP/0',
            COLORS.cyan,
            1,
            { kind: 'wave', waveAmp: 150, waveFreq: 7.5 + i }
          ));
        }
      } else if (this.attackIndex === 1) {
        // Drop 3 falling 502 BAD GATEWAY vertical columns across the arena!
        const colCount = enraged ? 4 : 3;
        for (let i = 0; i < colCount; i++) {
          const cx = i === 0
            ? Math.max(this.arenaX + 60, Math.min(this.arenaX + 620, player.centerX - 28))
            : this.arenaX + 100 + Math.random() * 520;
          this.columns.push({
            x: cx,
            w: 54,
            warn: 0.95,
            active: 0,
            label: '502 GATEWAY',
            color: COLORS.amber,
          });
        }
      } else {
        // Spawn rogue BGP drone + aimed packet
        if (enemies.length < 2) {
          const e = new Enemy('drone', this.x - 20, this.y + 30);
          e.hp = 2;
          enemies.push(e);
        }
        const dx = player.centerX - originX;
        const dy = player.centerY - originY;
        const len = Math.hypot(dx, dy) || 1;
        projectiles.push(new Projectile(originX, originY, (dx / len) * 320, (dy / len) * 320, false, 'AS666', COLORS.amber, 1));
      }
    } else if (this.type === 'cloudbill') {
      // THE CLOUD BILL ($999K/MO)
      if (this.attackIndex === 0) {
        // Homing AUTO-SCALE missiles (can be shot down by player!)
        const mCount = enraged ? 3 : 2;
        for (let i = 0; i < mCount; i++) {
          projectiles.push(new Projectile(
            originX,
            originY + (i - 0.5) * 44,
            -210,
            (i - 0.5) * 80,
            false,
            '$$$',
            COLORS.gold,
            1,
            { kind: 'missile', homing: true, shootable: true, w: 20, h: 12, life: 4.0 }
          ));
        }
        sound.sfxShoot('ddos');
      } else if (this.attackIndex === 1) {
        // SURPRISE INVOICE vertical slam columns + EGRESS fan
        const colCount = enraged ? 4 : 3;
        for (let i = 0; i < colCount; i++) {
          const cx = this.arenaX + 80 + i * 165 + (Math.random() * 40 - 20);
          this.columns.push({
            x: cx,
            w: 58,
            warn: 0.9,
            active: 0,
            label: 'EGRESS FEE',
            color: COLORS.crimson,
          });
        }
      } else {
        // Sweeping NAT-GW Laser + EGRESS spread
        const count = enraged ? 6 : 4;
        const ba = Math.atan2(player.centerY - originY, player.centerX - originX);
        for (let i = 0; i < count; i++) {
          const a = ba + (i / (count - 1) - 0.5) * 0.72;
          projectiles.push(new Projectile(
            originX,
            originY,
            Math.cos(a) * 305,
            Math.sin(a) * 305,
            false,
            'NAT$',
            COLORS.gold,
            1
          ));
        }
        this.beamY = Math.max(255, Math.min(GROUND_Y - 28, player.centerY));
        this.beamWarning = 0.85;
      }
    }
  }
}

export class Pickup {
  constructor(type, x, y, modId = null) {
    this.id = NEXT_ENTITY_ID++;
    this.type = type; // 'coffee' | 'coolant' | 'ram' | 'shield' | 'sudo' | 'mod'
    this.modId = modId; // 'syn' | 'trace' | 'ddos' | 'ping'
    this.x = x;
    this.y = y;
    this.baseY = y;
    this.w = 28;
    this.h = 28;
    this.timer = Math.random() * 6;
    this.collected = false;
  }

  update(dt) {
    this.timer += dt;
    this.y = this.baseY + Math.sin(this.timer * 4.5) * 6;
  }
}

export class Particle {
  constructor(x, y, vx, vy, color, life = 0.4, size = 3, gravity = 320) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.color = color;
    this.life = life;
    this.maxLife = life;
    this.size = size;
    this.gravity = gravity;
  }

  update(dt) {
    this.vy += this.gravity * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.life -= dt;
  }
}

export class FloatingText {
  constructor(x, y, text, color = COLORS.cyan, size = 13) {
    this.x = x;
    this.y = y;
    this.text = text;
    this.color = color;
    this.size = size;
    this.life = 0.95;
    this.maxLife = 0.95;
    this.vy = -52;
  }

  update(dt) {
    this.y += this.vy * dt;
    this.vy *= 0.95;
    this.life -= dt;
  }
}
