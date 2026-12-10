// DCSC // UPTIME 1337 — Procedural + Hand-Crafted Datacenter Corridor Chunk Generator

import { GROUND_Y, RACK_LABELS } from './constants.js';
import { Enemy, Pickup } from './entities.js';

const MOD_POOL = ['syn', 'trace', 'ddos', 'ping'];

export class LevelGenerator {
  constructor() {
    this.reset();
  }

  reset() {
    this.nextChunkX = 520;
    this.chunkCount = 0;
    this.platforms = [];
    this.gaps = [];
    this.racks503 = [];
    this.vents = [];
    this.cables = [];
    this.bgRacks = [];
    this.nextBgRackX = -100;
    this.bossArenaActive = false;
    this.starterModSpawned = false;

    this.platforms.push({ x: 340, y: 368, w: 120, h: 14, kind: 'crate', label: 'UPS-01' });
    this.ensureBgRacks(1800);
  }

  ensureBgRacks(upToX) {
    while (this.nextBgRackX < upToX) {
      const w = 86 + Math.floor(Math.random() * 24);
      const label = RACK_LABELS[Math.floor(Math.random() * RACK_LABELS.length)];
      const ledSeed = Math.floor(Math.random() * 10000);
      const hasCableLoop = Math.random() < 0.55;
      this.bgRacks.push({
        x: this.nextBgRackX,
        w,
        label,
        ledSeed,
        hasCableLoop,
        units: 10 + Math.floor(Math.random() * 4),
      });
      this.nextBgRackX += w + 16 + Math.floor(Math.random() * 14);
    }
  }

  prepareBossArena(arenaX) {
    this.bossArenaActive = true;
    this.gaps = this.gaps.filter(g => g.x + g.w < arenaX - 20);
    this.vents = this.vents.filter(v => v.x < arenaX - 20);
    this.cables = this.cables.filter(c => c.x < arenaX - 20);
    this.platforms = this.platforms.filter(p => p.x + p.w < arenaX + 20);

    this.platforms.push(
      { x: arenaX + 130, y: 356, w: 150, h: 14, kind: 'tray', label: 'CAT6-TRAY' },
      { x: arenaX + 350, y: 274, w: 165, h: 14, kind: 'tray', label: 'FIBER-TRUNK' },
      { x: arenaX + 170, y: 210, w: 120, h: 14, kind: 'busbar', label: 'BUSBAR-480V' }
    );
    this.nextChunkX = arenaX + 1060;
  }

  resumeAfterBoss(fromX) {
    this.bossArenaActive = false;
    this.nextChunkX = Math.max(this.nextChunkX, fromX + 300);
  }

  update(cameraX, sectorId, enemies, pickups, opts = {}) {
    this.ensureBgRacks(cameraX + 1600);

    // Spawn an early starter Weapon Mod crate right above UPS-01 so players try mods within seconds!
    if (!this.starterModSpawned) {
      this.starterModSpawned = true;
      pickups.push(new Pickup('mod', 386, 326, 'syn'));
    }

    if (!this.bossArenaActive) {
      while (this.nextChunkX < cameraX + 1350) {
        this.spawnChunk(this.nextChunkX, sectorId, enemies, pickups, opts);
      }
    }

    const now = performance.now() / 1000;
    for (const v of this.vents) {
      const cycle = (now + v.phase) % v.period;
      if (cycle < v.period - 1.7) {
        v.state = 'idle';
      } else if (cycle < v.period - 0.85) {
        v.state = 'warn';
      } else {
        v.state = 'fire';
      }
    }
    for (const c of this.cables) {
      c.spark = Math.sin(now * 8 + c.phase) > 0.65;
    }

    const cullX = cameraX - 380;
    this.platforms = this.platforms.filter(p => p.x + p.w > cullX);
    this.gaps = this.gaps.filter(g => g.x + g.w > cullX);
    this.racks503 = this.racks503.filter(r => r.x + r.w > cullX);
    this.vents = this.vents.filter(v => v.x + v.w > cullX);
    this.cables = this.cables.filter(c => c.x + c.w > cullX);
    this.bgRacks = this.bgRacks.filter(r => r.x + r.w > cullX - 200);
  }

  randomModId() {
    return MOD_POOL[Math.floor(Math.random() * MOD_POOL.length)];
  }

  makePickup(x, y, allowRare = false) {
    const type = this.randomPowerup(allowRare);
    return new Pickup(type, x, y, type === 'mod' ? this.randomModId() : null);
  }

  spawnChunk(startX, sectorId, enemies, pickups, opts = {}) {
    const tier = Math.max(0, opts.tier || 0);
    const otterEnabled = Boolean(opts.otterEnabled);
    const eOpts = { tier };

    this.chunkCount++;
    const patterns = sectorId === 1 && tier === 0
      ? ['rackHop', 'gapJump', 'droneRun', 'cableSlide', 'hotSwapBay', 'internSprint']
      : ['rackHop', 'gapJump', 'droneRun', 'cableSlide', 'hotSwapBay', 'internSprint', 'ventGauntlet', 'forkChaos'];

    const pattern = patterns[Math.floor(Math.random() * patterns.length)];
    let chunkW = 460;

    if (pattern === 'rackHop') {
      chunkW = 500;
      this.platforms.push(
        { x: startX + 40, y: 368, w: 130, h: 14, kind: 'crate', label: 'SAN-ARRAY' },
        { x: startX + 215, y: 292, w: 145, h: 14, kind: 'tray', label: 'PATCH-TRAY' },
        { x: startX + 385, y: 368, w: 100, h: 14, kind: 'crate', label: 'PDU-04' }
      );
      enemies.push(new Enemy('leak', startX + 250, GROUND_Y - 26, eOpts));
      if (Math.random() < Math.min(0.95, 0.72 + tier * 0.1)) {
        enemies.push(new Enemy('drone', startX + 330, 215, eOpts));
      }
      pickups.push(new Pickup('ram', startX + 275, 250));
    } else if (pattern === 'gapJump') {
      chunkW = 470;
      const gapW = 122 + Math.min(46, sectorId * 8 + tier * 10);
      this.gaps.push({ x: startX + 150, w: gapW });
      this.platforms.push(
        { x: startX + 155, y: 318, w: 115, h: 14, kind: 'tray', label: 'BRIDGE-01' }
      );
      enemies.push(new Enemy('drone', startX + 340, 290, eOpts));
      if (Math.random() < 0.65) {
        pickups.push(this.makePickup(startX + 200, 276, false));
      }
    } else if (pattern === 'droneRun') {
      chunkW = 520;
      this.platforms.push(
        { x: startX + 80, y: 344, w: 140, h: 14, kind: 'tray', label: 'BGP-RACK' },
        { x: startX + 290, y: 266, w: 145, h: 14, kind: 'busbar', label: 'CORE-SW' }
      );
      enemies.push(new Enemy('drone', startX + 230, 230, eOpts));
      enemies.push(new Enemy('drone', startX + 420, 190, eOpts));
      if (sectorId >= 2 || tier >= 1) {
        enemies.push(new Enemy('leak', startX + 340, GROUND_Y - 26, eOpts));
      }
      pickups.push(new Pickup('ram', startX + 350, 224));
    } else if (pattern === 'cableSlide') {
      chunkW = 450;
      this.cables.push({
        x: startX + 175,
        y: 0,
        w: 38,
        bottomY: GROUND_Y - 38,
        phase: Math.random() * 6,
        spark: false,
      });
      this.platforms.push(
        { x: startX + 55, y: 340, w: 95, h: 14, kind: 'crate', label: 'CAT5E' },
        { x: startX + 255, y: 340, w: 120, h: 14, kind: 'crate', label: 'RJ45' }
      );
      enemies.push(new Enemy('leak', startX + 330, GROUND_Y - 26, eOpts));
      pickups.push(new Pickup('ram', startX + 181, GROUND_Y - 30));
    } else if (pattern === 'hotSwapBay') {
      chunkW = 470;
      this.racks503.push({
        x: startX + 185,
        y: GROUND_Y - 82,
        w: 54,
        h: 82,
        hp: 3 + Math.min(3, tier),
        fixed: false,
        label: 'NODE-503',
        pulse: Math.random() * 5,
      });
      this.platforms.push(
        { x: startX + 60, y: 332, w: 105, h: 14, kind: 'tray', label: 'KVM-TRAY' },
        { x: startX + 285, y: 312, w: 130, h: 14, kind: 'tray', label: 'HOT-SWAP' }
      );
      enemies.push(new Enemy('drone', startX + 320, 220, eOpts));
      if (Math.random() < 0.6) {
        pickups.push(this.makePickup(startX + 335, 270, true));
      }
    } else if (pattern === 'internSprint') {
      chunkW = 480;
      this.platforms.push(
        { x: startX + 110, y: 356, w: 150, h: 14, kind: 'crate', label: 'STAGING' },
        { x: startX + 305, y: 288, w: 120, h: 14, kind: 'tray', label: 'PROD' }
      );
      enemies.push(new Enemy('intern', startX + 430, GROUND_Y - 46, eOpts));
      if (tier >= 2) {
        enemies.push(new Enemy('intern', startX + 485, GROUND_Y - 46, eOpts));
      }
      if (Math.random() < 0.65) {
        pickups.push(new Pickup('coffee', startX + 175, 314));
      }
    } else if (pattern === 'ventGauntlet') {
      chunkW = 520;
      const ventPeriod = Math.max(1.85, 3.2 - tier * 0.35);
      this.vents.push(
        { x: startX + 120, y: GROUND_Y - 6, w: 48, h: 6, flameH: 92, period: ventPeriod, phase: 0, state: 'idle' },
        { x: startX + 310, y: GROUND_Y - 6, w: 48, h: 6, flameH: 92, period: ventPeriod, phase: ventPeriod * 0.47, state: 'idle' }
      );
      this.platforms.push(
        { x: startX + 185, y: 332, w: 110, h: 14, kind: 'tray', label: 'CRAC-DUCT' },
        { x: startX + 370, y: 290, w: 115, h: 14, kind: 'tray', label: 'EXHAUST' }
      );
      enemies.push(new Enemy('drone', startX + 270, 210, eOpts));
      pickups.push(new Pickup('coolant', startX + 225, 290));
    } else if (pattern === 'forkChaos') {
      chunkW = 510;
      this.platforms.push(
        { x: startX + 75, y: 348, w: 135, h: 14, kind: 'crate', label: 'PROC-01' },
        { x: startX + 260, y: 278, w: 155, h: 14, kind: 'tray', label: 'ULIMIT-U' }
      );
      enemies.push(new Enemy('fork', startX + 290, GROUND_Y - 40, eOpts));
      enemies.push(new Enemy('fork', startX + 420, GROUND_Y - 40, eOpts));
      pickups.push(this.makePickup(startX + 325, 236, false));
    }

    // Extra ambush pressure on Loop 2+ (escalating density per loop)
    if (tier >= 1 && Math.random() < Math.min(0.85, 0.35 + tier * 0.2)) {
      const ambushTypes = ['drone', 'intern', 'fork'];
      const ambushType = ambushTypes[Math.floor(Math.random() * ambushTypes.length)];
      const ax = startX + chunkW - 60;
      const ay = ambushType === 'drone' ? 205 : ambushType === 'intern' ? GROUND_Y - 46 : GROUND_Y - 40;
      enemies.push(new Enemy(ambushType, ax, ay, eOpts));
    }

    // Secret Otter Protocol (only spawns when enabled via the pause menu cheat code)
    if (otterEnabled) {
      const otterInterval = tier >= 1 ? 2 : sectorId >= 2 ? 3 : 4;
      if (this.chunkCount >= 2 && (this.chunkCount % otterInterval === 0 || (pattern === 'cableSlide' && Math.random() < 0.35))) {
        const otterX = pattern === 'gapJump' ? startX + chunkW - 70 : startX + Math.round(chunkW * 0.62);
        enemies.push(new Enemy('otter', otterX, GROUND_Y - 24, eOpts));
      }
    }

    // Occasional rare Glitch in the Matrix token in corridors after player has cleared at least 2 bosses
    if ((opts.bossesDefeated || 0) >= 2 && this.chunkCount % 9 === 0 && Math.random() < 0.45) {
      pickups.push(new Pickup('matrix', startX + Math.round(chunkW * 0.5), 278));
    }

    // Periodic guaranteed weapon mod crate every 3 chunks so players unlock & upgrade mods rapidly!
    if (this.chunkCount % 3 === 0) {
      pickups.push(new Pickup('mod', startX + chunkW - 86, 316, this.randomModId()));
    } else if (this.chunkCount % 4 === 0 && pattern !== 'hotSwapBay') {
      pickups.push(this.makePickup(startX + chunkW - 80, 326, true));
    }

    this.nextChunkX += cwOr(chunkW);
  }

  randomPowerup(allowRare = false) {
    const r = Math.random();
    if (allowRare && r < 0.16) return 'sudo';
    if (r < 0.34) return 'mod';
    if (r < 0.50) return 'coffee';
    if (r < 0.66) return 'coolant';
    if (r < 0.80) return 'shield';
    return 'ram';
  }
}

function cwOr(w) {
  return w;
}
