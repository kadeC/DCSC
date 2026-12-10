// DCSC // UPTIME 1337 — Multi-layer Parallax Datacenter Canvas Renderer (4 Bosses, Weapon Mods, God Mode)

import { GAME_WIDTH, GAME_HEIGHT, GROUND_Y, COLORS, WEAPON_MODS } from './constants.js';

const MATRIX_GLYPHS = '01ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0137ABCDEF$#';

export class Renderer {
  constructor(ctx) {
    this.ctx = ctx;
    this.crtEnabled = true;
    this.matrixCols = Array.from({ length: 60 }, (_, i) => ({
      x: i * 16 + 4,
      speed: 140 + ((i * 73) % 190),
      offset: (i * 197) % 540,
      len: 10 + (i % 12),
      seed: i * 31 + 7,
    }));
  }

  render(state) {
    const ctx = this.ctx;
    const {
      cameraX,
      sector,
      level,
      player,
      enemies,
      boss,
      projectiles,
      pickups,
      particles,
      floatingTexts,
      time,
      shakeX,
      shakeY,
      bossIntroTimer,
      godBannerTimer,
      loopCount = 1,
      loopBannerTimer = 0,
      matrixTimer = 0,
      matrixGlitchFlash = 0,
    } = state;

    const inMatrix = matrixTimer > 0;

    ctx.save();
    ctx.translate(shakeX, shakeY);

    if (inMatrix) {
      // GLITCH IN THE MATRIX — Cascading green digital rain + ghosted wireframe datacenter!
      this.drawMatrixRain(ctx, cameraX, level.bgRacks, time, matrixTimer, matrixGlitchFlash);
    } else {
      // 1. Background Hall Gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT);
      bgGrad.addColorStop(0, sector.ambientTop);
      bgGrad.addColorStop(0.72, sector.ambientBot);
      bgGrad.addColorStop(1, COLORS.subfloor);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(-20, -20, GAME_WIDTH + 40, GAME_HEIGHT + 40);

      // 2. Far Parallax Layer
      this.drawFarLayer(ctx, cameraX, sector, time);

      // 3. Mid Parallax Layer (42U Server Racks)
      this.drawMidRacks(ctx, cameraX, level.bgRacks, sector, time);
    }

    // 4. World Space Layer
    ctx.save();
    ctx.translate(-Math.floor(cameraX), 0);

    this.drawFloor(ctx, cameraX, level.gaps, sector, time);

    for (const v of level.vents) this.drawVent(ctx, v, time);
    for (const c of level.cables) this.drawCableWhip(ctx, c, time);
    for (const r of level.racks503) this.drawInteractiveRack(ctx, r, time);
    for (const p of level.platforms) this.drawPlatform(ctx, p, sector);
    for (const pk of pickups) this.drawPickup(ctx, pk, time);
    for (const e of enemies) this.drawEnemy(ctx, e, time);

    if (boss && !boss.dead) {
      this.drawBoss(ctx, boss, cameraX, time);
    }

    this.drawPlayer(ctx, player, time);

    for (const pr of projectiles) this.drawProjectile(ctx, pr, time);

    for (const pt of particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size * 0.5, pt.y - pt.size * 0.5, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    for (const ft of floatingTexts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `700 ${ft.size}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#05080c';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore(); // End world space

    // 5. Screen Space Boss HUD & Banners
    if (boss && !boss.dead) {
      this.drawBossHud(ctx, boss, sector);
    }
    if (bossIntroTimer > 0) {
      this.drawBossBanner(ctx, sector, boss, bossIntroTimer, time, loopCount);
    }
    if (loopBannerTimer > 0) {
      this.drawLoopBanner(ctx, loopCount, loopBannerTimer, time);
    }
    if (godBannerTimer > 0) {
      this.drawGodBanner(ctx, player.godMode, godBannerTimer, time);
    }

    // 6. Vignette, Matrix Glitch Scanlines & Optional CRT Scanlines
    this.drawAtmosphere(ctx, matrixTimer, matrixGlitchFlash, time);

    ctx.restore();
  }

  drawMatrixRain(ctx, cameraX, bgRacks, time, matrixTimer, glitchFlash) {
    const fadeEdge = Math.min(1, matrixTimer * 1.25);

    // Pitch-black emerald CRT void
    const grad = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT);
    grad.addColorStop(0, '#010703');
    grad.addColorStop(0.75, '#031509');
    grad.addColorStop(1, '#020b05');
    ctx.fillStyle = grad;
    ctx.fillRect(-20, -20, GAME_WIDTH + 40, GAME_HEIGHT + 40);

    // Ghosted green wireframe server racks dissolving into source code
    const offset = cameraX * 0.52;
    ctx.save();
    ctx.strokeStyle = `rgba(0, 255, 102, ${0.15 * fadeEdge})`;
    ctx.lineWidth = 1;
    for (const r of bgRacks) {
      const sx = r.x - offset;
      if (sx + r.w < -40 || sx > GAME_WIDTH + 40) continue;
      ctx.strokeRect(sx + 0.5, 132.5, r.w - 1, GROUND_Y - 133);
      for (let u = 0; u < r.units; u++) {
        const uy = 160 + u * 23;
        if (uy + 18 > GROUND_Y - 10) break;
        ctx.strokeRect(sx + 7, uy, r.w - 14, 16);
      }
    }
    ctx.restore();

    // Cascading green Matrix digital rain columns
    ctx.save();
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    const glyphCount = MATRIX_GLYPHS.length;
    const cellH = 15;
    const spanH = GAME_HEIGHT + 240;

    for (const col of this.matrixCols) {
      const headY = ((col.offset + time * col.speed) % spanH) - 40;
      const headRow = Math.floor(headY / cellH);
      for (let k = 0; k < col.len; k++) {
        const y = (headRow - k) * cellH;
        if (y < -10 || y > GAME_HEIGHT + 10) continue;
        const charIdx = Math.abs(Math.floor(col.seed + (headRow - k) * 7 + Math.floor(time * 9 + k))) % glyphCount;
        const ch = MATRIX_GLYPHS[charIdx];
        const ratio = 1 - k / col.len;

        if (k === 0) {
          ctx.fillStyle = `rgba(220, 255, 232, ${0.95 * fadeEdge})`;
        } else if (k === 1) {
          ctx.fillStyle = `rgba(74, 255, 145, ${0.88 * fadeEdge})`;
        } else {
          ctx.fillStyle = `rgba(0, 224, 92, ${(0.12 + ratio * 0.65) * fadeEdge})`;
        }
        ctx.fillText(ch, col.x, y);
      }
    }

    // Subtle background watermark
    ctx.font = '800 11px "JetBrains Mono", monospace';
    ctx.fillStyle = `rgba(0, 255, 102, ${0.28 * fadeEdge})`;
    ctx.textAlign = 'center';
    ctx.fillText(`// GLITCH IN THE MATRIX // BULLET-TIME 0.65x // 2x SCORE // ${matrixTimer.toFixed(1)}s //`, GAME_WIDTH * 0.5, 42);

    // Periodic glitch slice flashes
    if (glitchFlash > 0 || (Math.sin(time * 19) > 0.96 && Math.cos(time * 7) > 0.4)) {
      const slices = glitchFlash > 0 ? 7 : 3;
      for (let i = 0; i < slices; i++) {
        const gy = ((Math.floor(time * 90) * 67 + i * 97) % (GAME_HEIGHT - 40)) + 10;
        const gh = 3 + ((i * 5) % 10);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(0, 255, 102, 0.28)' : 'rgba(210, 255, 228, 0.24)';
        ctx.fillRect(0, gy, GAME_WIDTH, gh);
      }
    }
    ctx.restore();
  }

  drawFarLayer(ctx, cameraX, sector, time) {
    const px = -(cameraX * 0.22);

    ctx.fillStyle = '#0b1118';
    ctx.fillRect(0, 0, GAME_WIDTH, 56);
    ctx.fillStyle = '#182433';
    ctx.fillRect(0, 54, GAME_WIDTH, 4);

    const lightSpacing = 220;
    const startLight = Math.floor(-px / lightSpacing) * lightSpacing;
    for (let x = startLight - lightSpacing; x < startLight + GAME_WIDTH + lightSpacing; x += lightSpacing) {
      const sx = x + px;
      ctx.fillStyle = '#1c2b3a';
      ctx.fillRect(sx, 50, 96, 8);
      ctx.fillStyle = sector.accent;
      ctx.globalAlpha = 0.78;
      ctx.fillRect(sx + 8, 55, 80, 3);
      const coneGrad = ctx.createLinearGradient(0, 58, 0, 220);
      coneGrad.addColorStop(0, sector.floorGlow);
      coneGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = coneGrad;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.moveTo(sx + 10, 58);
      ctx.lineTo(sx + 86, 58);
      ctx.lineTo(sx + 140, 220);
      ctx.lineTo(sx - 44, 220);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    const fanSpacing = 360;
    const startFan = Math.floor(-px / fanSpacing) * fanSpacing;
    for (let x = startFan - fanSpacing; x < startFan + GAME_WIDTH + fanSpacing; x += fanSpacing) {
      const fx = x + px + 160;
      const fy = 152;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.fillStyle = '#0c131d';
      ctx.strokeStyle = '#1d2b3b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.rotate(time * 2.1 + x * 0.01);
      ctx.fillStyle = '#162230';
      for (let b = 0; b < 5; b++) {
        ctx.rotate((Math.PI * 2) / 5);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-9, -38);
        ctx.lineTo(10, -40);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#25374a';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const signSpacing = 620;
    const startSign = Math.floor(-px / signSpacing) * signSpacing;
    for (let x = startSign; x < startSign + GAME_WIDTH + signSpacing; x += signSpacing) {
      const sx = x + px + 60;
      ctx.strokeStyle = '#27384a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx + 16, 58);
      ctx.lineTo(sx + 16, 84);
      ctx.moveTo(sx + 164, 58);
      ctx.lineTo(sx + 164, 84);
      ctx.stroke();

      ctx.fillStyle = '#0e1722';
      ctx.fillRect(sx, 82, 180, 26);
      ctx.strokeStyle = sector.accent;
      ctx.globalAlpha = 0.55;
      ctx.strokeRect(sx + 0.5, 82.5, 179, 25);
      ctx.globalAlpha = 1;

      ctx.font = '700 9.5px "JetBrains Mono", monospace';
      ctx.fillStyle = sector.accent;
      ctx.textAlign = 'center';
      ctx.fillText(sector.code + ' // ' + sector.name.split('//')[0].trim(), sx + 90, 99);
    }
  }

  drawMidRacks(ctx, cameraX, bgRacks, sector, time) {
    const offset = cameraX * 0.52;

    for (const r of bgRacks) {
      const sx = r.x - offset;
      if (sx + r.w < -40 || sx > GAME_WIDTH + 40) continue;

      const rackTop = 132;
      const rackH = GROUND_Y - rackTop;

      ctx.fillStyle = '#111924';
      ctx.fillRect(sx, rackTop, r.w, rackH);
      ctx.strokeStyle = '#1e2c3d';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(sx + 0.5, rackTop + 0.5, r.w - 1, rackH - 1);

      ctx.fillStyle = '#192534';
      ctx.fillRect(sx + 4, rackTop + 5, r.w - 8, 16);
      ctx.font = '700 8px "JetBrains Mono", monospace';
      ctx.fillStyle = '#627994';
      ctx.textAlign = 'center';
      ctx.fillText(r.label, sx + r.w * 0.5, rackTop + 16);

      const slotTop = rackTop + 28;
      const slotH = 19;
      for (let u = 0; u < r.units; u++) {
        const uy = slotTop + u * (slotH + 4);
        if (uy + slotH > GROUND_Y - 10) break;

        ctx.fillStyle = '#0a1018';
        ctx.fillRect(sx + 6, uy, r.w - 12, slotH);

        ctx.fillStyle = '#162130';
        ctx.fillRect(sx + 10, uy + 5, r.w - 36, 2);
        ctx.fillRect(sx + 10, uy + 10, r.w - 36, 2);
        ctx.fillRect(sx + 10, uy + 14, r.w - 44, 2);

        const seed = r.ledSeed + u * 31;
        const blink1 = Math.sin(time * (3 + (seed % 5)) + seed) > -0.15;
        const blink2 = Math.sin(time * (6 + (seed % 7)) + seed * 1.7) > 0.2;

        ctx.fillStyle = blink1 ? COLORS.emerald : '#113025';
        ctx.fillRect(sx + r.w - 20, uy + 6, 4, 4);

        const secondColor = seed % 11 === 0 ? COLORS.amber : sector.accent;
        ctx.fillStyle = blink2 ? secondColor : '#12212c';
        ctx.fillRect(sx + r.w - 13, uy + 6, 4, 4);
      }

      if (r.hasCableLoop) {
        ctx.strokeStyle = r.ledSeed % 2 === 0 ? 'rgba(242, 201, 76, 0.35)' : 'rgba(46, 230, 214, 0.3)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx + r.w - 2, rackTop + 34);
        ctx.quadraticCurveTo(sx + r.w + 14, rackTop + 72, sx + r.w + 28, rackTop + 34);
        ctx.stroke();
      }
    }
  }

  drawFloor(ctx, cameraX, gaps, sector, time) {
    const startTile = Math.floor(cameraX / 64) * 64 - 64;
    const endTile = cameraX + GAME_WIDTH + 128;

    ctx.fillStyle = '#06090e';
    ctx.fillRect(cameraX - 20, GROUND_Y, GAME_WIDTH + 40, GAME_HEIGHT - GROUND_Y + 20);

    const pulse = 0.55 + Math.sin(time * 4) * 0.25;
    ctx.strokeStyle = `rgba(46, 230, 214, ${0.28 * pulse})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cameraX - 20, GROUND_Y + 34);
    ctx.lineTo(cameraX + GAME_WIDTH + 20, GROUND_Y + 34);
    ctx.stroke();

    ctx.strokeStyle = `rgba(245, 165, 36, ${0.24 * pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cameraX - 20, GROUND_Y + 52);
    ctx.lineTo(cameraX + GAME_WIDTH + 20, GROUND_Y + 52);
    ctx.stroke();

    for (let tx = startTile; tx < endTile; tx += 64) {
      const tileCenter = tx + 32;
      const inGap = gaps.some(g => tileCenter > g.x + 4 && tileCenter < g.x + g.w - 4);
      if (inGap) continue;

      ctx.fillStyle = '#182230';
      ctx.fillRect(tx + 28, GROUND_Y + 18, 8, GAME_HEIGHT - GROUND_Y);

      ctx.fillStyle = '#202d3e';
      ctx.fillRect(tx, GROUND_Y, 63, 20);
      ctx.fillStyle = '#33465e';
      ctx.fillRect(tx, GROUND_Y, 63, 3);
      ctx.fillStyle = sector.accent;
      ctx.globalAlpha = 0.22;
      ctx.fillRect(tx + 2, GROUND_Y + 3, 59, 1);
      ctx.globalAlpha = 1;

      ctx.fillStyle = '#121b26';
      for (let gx = 10; gx <= 50; gx += 10) {
        ctx.fillRect(tx + gx, GROUND_Y + 8, 4, 3);
        ctx.fillRect(tx + gx, GROUND_Y + 13, 4, 3);
      }
    }

    for (const g of gaps) {
      ctx.fillStyle = COLORS.hazard;
      ctx.fillRect(g.x - 6, GROUND_Y, 6, 18);
      ctx.fillRect(g.x + g.w, GROUND_Y, 6, 18);

      if (Math.sin(time * 12 + g.x) > 0.5) {
        ctx.strokeStyle = COLORS.cyan;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(g.x + 12, GROUND_Y + 34);
        ctx.lineTo(g.x + g.w * 0.5, GROUND_Y + 26 + Math.sin(time * 30) * 6);
        ctx.lineTo(g.x + g.w - 12, GROUND_Y + 34);
        ctx.stroke();
      }
    }
  }

  drawPlatform(ctx, p, sector) {
    ctx.fillStyle = '#141e2b';
    ctx.fillRect(p.x + 8, p.y + p.h, 6, 10);
    ctx.fillRect(p.x + p.w - 14, p.y + p.h, 6, 10);

    ctx.fillStyle = p.kind === 'busbar' ? '#2c2416' : '#1b2838';
    ctx.fillRect(p.x, p.y, p.w, p.h);

    const topColor = p.kind === 'busbar' ? COLORS.amber : p.kind === 'tray' ? sector.accent : '#5a7391';
    ctx.fillStyle = topColor;
    ctx.fillRect(p.x, p.y, p.w, 3);

    ctx.strokeStyle = '#334861';
    ctx.lineWidth = 1;
    ctx.strokeRect(p.x + 0.5, p.y + 0.5, p.w - 1, p.h - 1);

    ctx.font = '700 8px "JetBrains Mono", monospace';
    ctx.fillStyle = '#9bb0c9';
    ctx.textAlign = 'center';
    ctx.fillText(p.label, p.x + p.w * 0.5, p.y + 11);
  }

  drawInteractiveRack(ctx, r, time) {
    const fixed = r.fixed;
    const pulse = 0.55 + Math.sin(time * 9 + r.pulse) * 0.45;

    ctx.fillStyle = '#141d29';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = fixed ? COLORS.emerald : COLORS.crimson;
    ctx.lineWidth = 2;
    ctx.strokeRect(r.x, r.y, r.w, r.h);

    for (let i = 0; i < 4; i++) {
      const by = r.y + 18 + i * 14;
      ctx.fillStyle = '#0a1017';
      ctx.fillRect(r.x + 6, by, r.w - 12, 10);
      ctx.fillStyle = fixed ? COLORS.emerald : (i % 2 === 0 ? COLORS.crimson : COLORS.amber);
      ctx.globalAlpha = fixed ? 0.95 : pulse;
      ctx.fillRect(r.x + r.w - 15, by + 3, 6, 4);
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = fixed ? '#0b2b1e' : '#330c15';
    ctx.fillRect(r.x + 4, r.y + 4, r.w - 8, 11);
    ctx.font = '700 8px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = fixed ? COLORS.emerald : COLORS.crimson;
    ctx.fillText(fixed ? '200 OK' : 'ERR 503', r.x + r.w * 0.5, r.y + 12);

    if (!fixed) {
      const bob = Math.sin(time * 6) * 3;
      ctx.fillStyle = 'rgba(10, 15, 22, 0.88)';
      ctx.fillRect(r.x - 14, r.y - 26 + bob, r.w + 28, 17);
      ctx.strokeStyle = COLORS.crimson;
      ctx.lineWidth = 1;
      ctx.strokeRect(r.x - 14, r.y - 26 + bob, r.w + 28, 17);
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.fillStyle = '#ff99aa';
      ctx.fillText('[E] / SHOOT', r.x + r.w * 0.5, r.y - 14 + bob);
    }
  }

  drawVent(ctx, v, time) {
    ctx.fillStyle = '#2e221b';
    ctx.fillRect(v.x, v.y, v.w, v.h);
    ctx.fillStyle = v.state === 'fire' ? COLORS.orange : v.state === 'warn' ? COLORS.amber : '#574538';
    ctx.fillRect(v.x + 4, v.y + 1, v.w - 8, 3);

    if (v.state === 'warn') {
      for (let i = 0; i < 4; i++) {
        const sy = v.y - ((time * 90 + i * 24) % 52);
        ctx.fillStyle = 'rgba(245, 165, 36, 0.35)';
        ctx.beginPath();
        ctx.arc(v.x + 10 + i * 9, sy, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.font = '700 8px "JetBrains Mono", monospace';
      ctx.fillStyle = COLORS.amber;
      ctx.textAlign = 'center';
      ctx.fillText('104°C!', v.x + v.w * 0.5, v.y - 24);
    } else if (v.state === 'fire') {
      const flicker = Math.sin(time * 42) * 8;
      const grad = ctx.createLinearGradient(0, v.y, 0, v.y - v.flameH);
      grad.addColorStop(0, '#fff3b0');
      grad.addColorStop(0.35, COLORS.orange);
      grad.addColorStop(1, 'rgba(255, 59, 92, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(v.x + 3, v.y);
      ctx.lineTo(v.x + v.w - 3, v.y);
      ctx.lineTo(v.x + v.w * 0.72, v.y - v.flameH - flicker);
      ctx.lineTo(v.x + v.w * 0.5, v.y - v.flameH - 14 + flicker);
      ctx.lineTo(v.x + v.w * 0.28, v.y - v.flameH - flicker);
      ctx.closePath();
      ctx.fill();
    }
  }

  drawCableWhip(ctx, c, time) {
    const cx = c.x + c.w * 0.5;
    const sway = Math.sin(time * 3.5 + c.phase) * 5;

    ctx.fillStyle = '#202d3d';
    ctx.fillRect(c.x + 4, 54, c.w - 8, 12);

    const colors = [COLORS.hazard, COLORS.orange, '#3b82f6', '#e11d48'];
    for (let i = 0; i < 4; i++) {
      ctx.strokeStyle = colors[i];
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(c.x + 8 + i * 7, 66);
      ctx.bezierCurveTo(
        c.x + 4 + i * 7 + sway,
        c.bottomY * 0.45,
        c.x + 12 + i * 7 - sway,
        c.bottomY * 0.75,
        cx + (i - 1.5) * 6 + sway * 0.5,
        c.bottomY
      );
      ctx.stroke();
    }

    ctx.fillStyle = '#263447';
    ctx.fillRect(cx - 14, c.bottomY - 10, 28, 10);
    ctx.fillStyle = c.spark ? '#ffffff' : COLORS.amber;
    ctx.fillRect(cx - 10, c.bottomY - 3, 20, 4);

    if (c.spark) {
      ctx.strokeStyle = COLORS.cyan;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - 14, c.bottomY);
      ctx.lineTo(cx - 4, c.bottomY + 8);
      ctx.lineTo(cx + 4, c.bottomY + 2);
      ctx.lineTo(cx + 14, c.bottomY + 7);
      ctx.stroke();
    }

    const tagW = 84;
    const tagH = 15;
    const tagY = c.bottomY - 30;
    ctx.fillStyle = 'rgba(8, 12, 18, 0.9)';
    ctx.fillRect(cx - tagW * 0.5, tagY, tagW, tagH);
    ctx.strokeStyle = 'rgba(242, 201, 76, 0.7)';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - tagW * 0.5, tagY, tagW, tagH);
    ctx.font = '700 8.5px "JetBrains Mono", monospace';
    ctx.fillStyle = COLORS.hazard;
    ctx.textAlign = 'center';
    ctx.fillText('480V [↓ SLIDE]', cx, tagY + 10.5);
  }

  drawPlayer(ctx, p, time) {
    for (const t of p.dashTrail) {
      ctx.save();
      ctx.globalAlpha = t.alpha * 0.55;
      ctx.fillStyle = p.godMode ? COLORS.gold : COLORS.cyan;
      ctx.fillRect(t.x, t.y, t.w, t.h);
      ctx.restore();
    }

    if (p.invulnTimer > 0 && !p.isSudo && !p.godMode && Math.floor(time * 22) % 2 === 0) {
      return;
    }

    const modMeta = WEAPON_MODS.find(m => m.id === p.activeWeapon) || WEAPON_MODS[0];
    const visorColor = p.godMode
      ? (Math.floor(time * 10) % 2 === 0 ? COLORS.gold : COLORS.emerald)
      : p.isSudo
      ? COLORS.emerald
      : p.isOverclocked
      ? COLORS.amber
      : modMeta.color;

    ctx.save();
    const footX = p.x + p.w * 0.5;
    const footY = p.y + p.h;
    ctx.translate(footX, footY);
    ctx.scale(p.facing * p.squashX, p.squashY);

    // Konami GODMODE Golden Phosphor Halo & Pixel Crown
    if (p.godMode) {
      ctx.strokeStyle = Math.floor(time * 10) % 2 === 0 ? COLORS.gold : COLORS.cyan;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, -p.h * 0.5, 25, p.h * 0.64, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Floating pixel crown above hood
      const bob = Math.sin(time * 8) * 2;
      ctx.fillStyle = COLORS.gold;
      ctx.fillRect(-7, -p.h - 11 + bob, 14, 4);
      ctx.fillRect(-7, -p.h - 15 + bob, 3, 4);
      ctx.fillRect(-1.5, -p.h - 16 + bob, 3, 5);
      ctx.fillRect(4, -p.h - 15 + bob, 3, 4);
    } else if (p.isSudo) {
      const auraColor = Math.floor(time * 12) % 2 === 0 ? COLORS.emerald : COLORS.amber;
      ctx.strokeStyle = auraColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, -p.h * 0.5, 24, p.h * 0.62, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (p.sliding) {
      ctx.fillStyle = '#1b2636';
      ctx.fillRect(-16, -18, 32, 14);
      ctx.fillStyle = '#25354a';
      ctx.fillRect(-14, -25, 16, 13);
      ctx.fillStyle = visorColor;
      ctx.fillRect(-5, -21, 9, 4);
      ctx.fillStyle = '#0f1620';
      ctx.fillRect(10, -10, 10, 8);
      ctx.fillStyle = '#475f7b';
      ctx.fillRect(6, -16, 16, 5);
      ctx.fillStyle = modMeta.color;
      ctx.fillRect(17, -15, 6, 3);
    } else {
      const legSwing = p.onGround ? Math.sin(p.runCycle) * 7 : 5;

      ctx.fillStyle = '#141d29';
      ctx.fillRect(-6 - legSwing * 0.5, -15, 6, 15);
      ctx.fillStyle = '#1e2c3e';
      ctx.fillRect(0 + legSwing * 0.5, -15, 6, 15);
      ctx.fillStyle = visorColor;
      ctx.fillRect(-7 - legSwing * 0.5, -3, 8, 3);
      ctx.fillRect(0 + legSwing * 0.5, -3, 8, 3);

      ctx.fillStyle = p.godMode ? '#2b2410' : p.isOverclocked ? '#2a2216' : '#1b2738';
      ctx.fillRect(-10, -33, 20, 20);
      ctx.fillStyle = visorColor;
      ctx.fillRect(-10, -20, 20, 2);

      const flutter = Math.sin(time * 16) * 2;
      ctx.fillStyle = COLORS.amber;
      ctx.fillRect(-13, -30 + flutter, 4, 8);

      ctx.fillStyle = '#25354a';
      ctx.fillRect(-9, -46, 19, 15);
      ctx.fillStyle = '#070c12';
      ctx.fillRect(-2, -42, 13, 7);
      ctx.fillStyle = visorColor;
      ctx.fillRect(0, -40, 9, 3);

      // Weapon Blaster colored by active Mod (or sputtered amber-brown while Otter-throttled!)
      ctx.fillStyle = '#3c516b';
      ctx.fillRect(2, -29, 16, 6);
      ctx.fillStyle = p.otterSlowTimer > 0 ? '#d97706' : modMeta.color;
      ctx.fillRect(14, -28, 7, 4);
      if (p.otterSlowTimer > 0 && Math.floor(time * 12) % 2 === 0) {
        ctx.fillStyle = '#f2c94c';
        ctx.fillRect(18, -32, 3, 2);
        ctx.fillRect(21, -24, 3, 2);
      }

      if (p.muzzleFlash > 0) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(24, -26, 5 + Math.random() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();

    if (p.hasShield) {
      ctx.save();
      ctx.strokeStyle = COLORS.cyan;
      ctx.lineWidth = 2;
      ctx.fillStyle = 'rgba(46, 230, 214, 0.1)';
      ctx.beginPath();
      const cx = p.centerX;
      const cy = p.centerY;
      const rad = 30;
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i + time * 1.4;
        const hx = cx + Math.cos(a) * rad;
        const hy = cy + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  drawEnemy(ctx, e, time) {
    ctx.save();
    const flash = e.hitFlash > 0;

    if (e.type === 'leak') {
      const wobble = Math.sin(time * 9 + e.x * 0.05) * 3;
      ctx.fillStyle = flash ? '#ffffff' : '#1dd66f';
      ctx.beginPath();
      ctx.moveTo(e.x, e.y + e.h);
      ctx.quadraticCurveTo(e.x + 2, e.y + wobble, e.x + e.w * 0.5, e.y - wobble * 0.5);
      ctx.quadraticCurveTo(e.x + e.w - 2, e.y + wobble, e.x + e.w, e.y + e.h);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#0c2918';
      ctx.fillRect(e.x + 9, e.y + 10, 5, 5);
      ctx.fillRect(e.x + 21, e.y + 10, 5, 5);
      ctx.fillStyle = '#d9ff70';
      ctx.fillRect(e.x + 10, e.y + 11, 2, 2);
      ctx.fillRect(e.x + 22, e.y + 11, 2, 2);
    } else if (e.type === 'drone') {
      const cx = e.x + e.w * 0.5;
      const cy = e.y + e.h * 0.5;
      const rotorW = 10 + Math.sin(time * 48) * 5;
      ctx.fillStyle = '#6c85a3';
      ctx.fillRect(e.x - 2, e.y - 4, rotorW, 2);
      ctx.fillRect(e.x + e.w - rotorW + 2, e.y - 4, rotorW, 2);

      ctx.fillStyle = flash ? '#ffffff' : '#253347';
      ctx.fillRect(e.x, e.y + 2, e.w, e.h - 4);
      ctx.strokeStyle = COLORS.amber;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(e.x, e.y + 2, e.w, e.h - 4);

      ctx.fillStyle = COLORS.orange;
      ctx.beginPath();
      ctx.arc(cx - 6, cy + 1, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = Math.floor(time * 10) % 2 === 0 ? COLORS.crimson : COLORS.amber;
      ctx.fillRect(cx + 6, cy - 3, 4, 3);
      ctx.fillRect(cx + 12, cy - 3, 4, 3);
    } else if (e.type === 'fork' || e.type === 'miniFork') {
      const cx = e.x + e.w * 0.5;
      const cy = e.y + e.h * 0.5;
      const r = e.w * 0.45;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(time * 5.5);
      ctx.fillStyle = flash ? '#ffffff' : COLORS.crimson;
      for (let i = 0; i < 8; i++) {
        ctx.rotate(Math.PI / 4);
        ctx.beginPath();
        ctx.moveTo(-4, -r + 3);
        ctx.lineTo(0, -r - 6);
        ctx.lineTo(4, -r + 3);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = flash ? '#ffffff' : '#2b0f18';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = COLORS.amber;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = COLORS.amber;
      ctx.font = `700 ${e.type === 'fork' ? 10 : 8}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.fillText('&', 0, 4);
      ctx.restore();
    } else if (e.type === 'intern') {
      ctx.fillStyle = '#0e131a';
      ctx.beginPath();
      ctx.arc(e.x + 16, e.y + e.h - 7, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = COLORS.amber;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#6e849e';
      ctx.fillRect(e.x + 8, e.y + 18, 3, 22);

      ctx.fillStyle = flash ? '#ffffff' : '#d97706';
      ctx.fillRect(e.x + 12, e.y + 14, 15, 22);
      ctx.fillStyle = flash ? '#ffffff' : '#f1c29b';
      ctx.fillRect(e.x + 13, e.y + 2, 12, 11);
      ctx.fillStyle = COLORS.cyan;
      ctx.fillRect(e.x + 1, e.y + 14, 9, 7);
    } else if (e.type === 'otter') {
      // Cute sleek river Otter scurrying through the Cold Aisle chewing an OM4 fiber patch cord!
      const facing = e.vx <= 0 ? 1 : -1; // default sprites face left toward player
      const bob = Math.sin(time * 16 + e.id) * 1.6;
      const tailWag = Math.sin(time * 14 + e.id) * 3.5;

      ctx.save();
      ctx.translate(e.x + e.w * 0.5, e.y + e.h * 0.5);
      ctx.scale(facing, 1);

      // Sleek undulating tail (back right)
      ctx.strokeStyle = flash ? '#ffffff' : '#5e351e';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(12, 3);
      ctx.quadraticCurveTo(20, 4 + tailWag, 24, 1 + tailWag * 0.8);
      ctx.stroke();

      // Little paddling feet
      const pawStep = Math.sin(time * 22 + e.id) * 3;
      ctx.fillStyle = '#472515';
      ctx.fillRect(-10 + pawStep, 7, 5, 5);
      ctx.fillRect(5 - pawStep, 7, 5, 5);

      // Sleek chestnut torso
      ctx.fillStyle = flash ? '#ffffff' : '#7c4a2d';
      ctx.beginPath();
      ctx.ellipse(2, 2 + bob * 0.5, 14, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cream belly patch
      ctx.fillStyle = flash ? '#ffffff' : '#d6b08c';
      ctx.beginPath();
      ctx.ellipse(1, 5 + bob * 0.5, 9, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cute round head (facing left)
      ctx.fillStyle = flash ? '#ffffff' : '#8a5434';
      ctx.beginPath();
      ctx.arc(-11, -2 + bob, 8.5, 0, Math.PI * 2);
      ctx.fill();

      // Little rounded otter ears
      ctx.fillStyle = '#5e351e';
      ctx.beginPath();
      ctx.arc(-14, -9 + bob, 2.6, 0, Math.PI * 2);
      ctx.arc(-7, -9 + bob, 2.6, 0, Math.PI * 2);
      ctx.fill();

      // Cream snout & shiny dark nose
      ctx.fillStyle = '#e5c6a8';
      ctx.beginPath();
      ctx.ellipse(-16, 0 + bob, 4.5, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1b1310';
      ctx.beginPath();
      ctx.arc(-19, -1 + bob, 2, 0, Math.PI * 2);
      ctx.fill();

      // Bright expressive eye + white glint
      ctx.fillStyle = '#0d0907';
      ctx.fillRect(-14, -5 + bob, 3, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-13.5, -4.5 + bob, 1.2, 1.2);

      // Tiny whiskers
      ctx.strokeStyle = 'rgba(230, 241, 255, 0.75)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-17, 1 + bob);
      ctx.lineTo(-22, -0.5 + bob);
      ctx.moveTo(-17, 2 + bob);
      ctx.lineTo(-22, 3.5 + bob);
      ctx.stroke();

      // Glowing chewed aqua fiber cable clamped in its mouth!
      ctx.strokeStyle = Math.floor(time * 10) % 2 === 0 ? COLORS.cyan : COLORS.hazard;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-17, 2 + bob);
      ctx.quadraticCurveTo(-23, 8 + bob, -18, 11 + bob);
      ctx.stroke();

      ctx.restore();
    }

    ctx.font = '700 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = e.type === 'otter' ? COLORS.hazard : 'rgba(230, 241, 255, 0.85)';
    ctx.fillText(e.tag, e.x + e.w * 0.5, e.y - 7);
    ctx.restore();
  }

  drawBoss(ctx, boss, cameraX, time) {
    ctx.save();
    const cx = boss.x + boss.w * 0.5;
    const cy = boss.y + boss.h * 0.5;
    const flash = boss.hitFlash > 0;

    // Teleport Fiber Tether Trail (BGP Boss)
    if (boss.teleportTrail) {
      ctx.save();
      ctx.globalAlpha = boss.teleportTrail.alpha;
      ctx.strokeStyle = COLORS.cyan;
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 6]);
      ctx.beginPath();
      ctx.moveTo(boss.teleportTrail.fromX, boss.teleportTrail.fromY);
      ctx.lineTo(boss.teleportTrail.toX, boss.teleportTrail.toY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // LVV Glowing Fiber-Optic Cable Whips (Telegraph + Active Sinusoidal Lash)
    if (boss.whips && boss.whips.length) {
      const handX = boss.x + 10;
      const handY = boss.y + boss.h * 0.48;
      for (const w of boss.whips) {
        const tipX = Math.max(cameraX + 18, handX - w.reach);
        if (w.warn > 0) {
          // Flashing fiber trajectory warning
          ctx.save();
          ctx.strokeStyle = Math.floor(time * 24) % 2 === 0 ? w.color : '#ffffff';
          ctx.lineWidth = 2;
          ctx.setLineDash([10, 7]);
          ctx.beginPath();
          ctx.moveTo(handX, handY);
          ctx.lineTo(tipX, w.fromY);
          ctx.stroke();
          if (Math.abs(w.toY - w.fromY) > 10) {
            ctx.globalAlpha = 0.45;
            ctx.beginPath();
            ctx.moveTo(handX, handY);
            ctx.lineTo(tipX, w.toY);
            ctx.stroke();
            ctx.fillStyle = w.color;
            ctx.globalAlpha = 0.1;
            ctx.beginPath();
            ctx.moveTo(handX, handY);
            ctx.lineTo(tipX, w.fromY);
            ctx.lineTo(tipX, w.toY);
            ctx.closePath();
            ctx.fill();
          }
          ctx.setLineDash([]);
          ctx.globalAlpha = 1;
          ctx.font = '700 10.5px "JetBrains Mono", monospace';
          ctx.fillStyle = w.color;
          ctx.textAlign = 'right';
          ctx.fillText(`>> ${w.label} <<`, handX - 24, Math.min(w.fromY, w.toY) - 8);
          ctx.restore();
        } else if (w.active > 0) {
          // Dynamic cracking fiber-optic cable with outer laser glow + hot white core + LC spark tip
          const steps = 22;
          const pts = [];
          for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const px = handX + (tipX - handX) * t;
            const baseY = handY + (w.curY - handY) * t;
            const wave = Math.sin(t * Math.PI * 3 - time * 32 + w.phase) * (14 * Math.sin(t * Math.PI));
            pts.push({ x: px, y: baseY + wave });
          }

          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';

          // Outer neon cladding aura
          ctx.strokeStyle = w.color;
          ctx.globalAlpha = 0.32;
          ctx.lineWidth = 14;
          ctx.beginPath();
          pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
          ctx.stroke();

          // Main OS2 / OM4 jacket cable
          ctx.globalAlpha = 1;
          ctx.strokeStyle = w.color;
          ctx.lineWidth = 5.5;
          ctx.beginPath();
          pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
          ctx.stroke();

          // Inner coherent fiber-optic light core
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
          ctx.stroke();

          // Snapping LC Connector laser tip
          const tip = pts[pts.length - 1];
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(tip.x, tip.y, 7 + Math.sin(time * 40) * 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = w.color;
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // Vertical Falling 502 / Egress Slam Columns / Giant DDR5 RAM Stick Pillars
    for (const col of boss.columns) {
      if (col.warn > 0) {
        ctx.fillStyle = col.style === 'ram' ? 'rgba(34, 229, 139, 0.14)' : 'rgba(255, 59, 92, 0.14)';
        ctx.fillRect(col.x, 56, col.w, GROUND_Y - 56);
        ctx.strokeStyle = Math.floor(time * 22) % 2 === 0 ? col.color : '#ffffff';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.strokeRect(col.x, 56, col.w, GROUND_Y - 56);
        ctx.setLineDash([]);
        ctx.font = '700 9px "JetBrains Mono", monospace';
        ctx.fillStyle = col.color;
        ctx.textAlign = 'center';
        ctx.fillText(`▼ ${col.label} ▼`, col.x + col.w * 0.5, GROUND_Y - 12);
      } else if (col.active > 0) {
        if (col.style === 'ram') {
          // GIANT FALLING DDR5 ECC RAM STICK PILLAR!
          const rx = col.x + 8;
          const rw = col.w - 16;
          const rh = GROUND_Y - 56;
          // Emerald PCB body
          ctx.fillStyle = '#0d6e3f';
          ctx.fillRect(rx, 56, rw, rh);
          ctx.strokeStyle = '#34f59e';
          ctx.lineWidth = 2.5;
          ctx.strokeRect(rx, 56, rw, rh);
          // Gold edge connector pins running down the left side
          ctx.fillStyle = COLORS.gold;
          for (let py = 66; py < GROUND_Y - 14; py += 12) {
            ctx.fillRect(rx - 5, py, 5, 7);
          }
          // Black DRAM IC chips stacked vertically down the giant RAM stick
          ctx.fillStyle = '#0a1219';
          for (let cy2 = 72; cy2 < GROUND_Y - 26; cy2 += 34) {
            ctx.fillRect(rx + 8, cy2, rw - 14, 22);
            ctx.strokeStyle = '#22e58b';
            ctx.lineWidth = 1;
            ctx.strokeRect(rx + 8, cy2, rw - 14, 22);
          }
          // Bright center DDR5 power trace
          ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
          ctx.fillRect(rx + rw * 0.5 - 1.5, 58, 3, rh - 4);
        } else {
          const g = ctx.createLinearGradient(col.x, 0, col.x + col.w, 0);
          g.addColorStop(0, 'rgba(255,59,92,0)');
          g.addColorStop(0.25, col.color);
          g.addColorStop(0.5, '#ffffff');
          g.addColorStop(0.75, col.color);
          g.addColorStop(1, 'rgba(255,59,92,0)');
          ctx.fillStyle = g;
          ctx.fillRect(col.x, 56, col.w, GROUND_Y - 56);
        }
      }
    }

    // Horizontal Sweep Beam Telegraph / Active Laser
    if (boss.beamWarning > 0) {
      ctx.strokeStyle = Math.floor(time * 24) % 2 === 0 ? COLORS.crimson : COLORS.amber;
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.moveTo(cameraX, boss.beamY);
      ctx.lineTo(boss.x + 10, boss.beamY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillStyle = COLORS.crimson;
      ctx.textAlign = 'right';
      const label = boss.type === 'cloudbill' ? '>> NAT-GW EGRESS LASER <<' : '>> INCOMING NXDOMAIN BEAM <<';
      ctx.fillText(label, boss.x - 16, boss.beamY - 8);
    } else if (boss.beamActive > 0) {
      const beamH = 26;
      const grad = ctx.createLinearGradient(0, boss.beamY - beamH, 0, boss.beamY + beamH);
      grad.addColorStop(0, 'rgba(255, 59, 92, 0)');
      grad.addColorStop(0.3, boss.type === 'cloudbill' ? COLORS.gold : COLORS.crimson);
      grad.addColorStop(0.5, '#ffffff');
      grad.addColorStop(0.7, boss.type === 'cloudbill' ? COLORS.gold : COLORS.crimson);
      grad.addColorStop(1, 'rgba(255, 59, 92, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(cameraX, boss.beamY - beamH, boss.x - cameraX + 20, beamH * 2);
    }

    if (boss.type === 'dns') {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(time * (boss.phase === 2 ? 2.4 : 1.2));
      ctx.strokeStyle = boss.phase === 2 ? COLORS.crimson : COLORS.amber;
      ctx.lineWidth = 3;
      ctx.setLineDash([18, 10]);
      ctx.beginPath();
      ctx.arc(0, 0, 74, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      const records = ['A', 'AAAA', 'CNAME', 'SOA'];
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillStyle = COLORS.cyan;
      ctx.textAlign = 'center';
      records.forEach((rec, i) => {
        const a = (Math.PI / 2) * i;
        ctx.fillText(rec, Math.cos(a) * 62, Math.sin(a) * 62 + 4);
      });
      ctx.restore();

      ctx.fillStyle = flash ? '#ffffff' : '#151e2c';
      ctx.fillRect(boss.x + 12, boss.y + 8, boss.w - 24, boss.h - 16);
      ctx.strokeStyle = boss.phase === 2 ? COLORS.crimson : COLORS.amber;
      ctx.lineWidth = 3;
      ctx.strokeRect(boss.x + 12, boss.y + 8, boss.w - 24, boss.h - 16);

      ctx.fillStyle = boss.phase === 2 ? COLORS.crimson : COLORS.amber;
      ctx.beginPath();
      ctx.arc(cx - 10, cy, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#090d12';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(':53', cx - 10, cy + 4);
    } else if (boss.type === 'lvv') {
      // LVV // LOW VOLTAGE VENDOR — Hi-Vis Contractor with Spinning OS2/OM4 Fiber Spools & Whip Gauntlet
      ctx.save();
      ctx.translate(cx, cy);

      // Spinning Fiber-Optic Cable Reel Backpack (behind contractor, right side)
      ctx.save();
      ctx.translate(28, -2);
      ctx.rotate(time * (boss.phase === 2 ? 4.8 : 2.6));
      ctx.fillStyle = '#1c2633';
      ctx.strokeStyle = COLORS.hazard;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = COLORS.cyan;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI * 2);
      ctx.stroke();
      for (let s = 0; s < 4; s++) {
        const a = (Math.PI / 2) * s;
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 30, Math.sin(a) * 30);
        ctx.stroke();
      }
      ctx.restore();

      // Hovering rolling vendor cart base
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-38, 44, 72, 16);
      ctx.strokeStyle = COLORS.hazard;
      ctx.lineWidth = 2;
      ctx.strokeRect(-38, 44, 72, 16);
      ctx.fillStyle = boss.phase === 2 ? COLORS.crimson : COLORS.cyan;
      ctx.fillRect(-26, 60, 14, 5);
      ctx.fillRect(10, 60, 14, 5);

      // Hi-Vis Contractor Safety Vest Torso
      ctx.fillStyle = flash ? '#ffffff' : '#c4e829';
      ctx.fillRect(-30, -24, 56, 68);
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 2;
      ctx.strokeRect(-30, -24, 56, 68);

      // Reflective Silver Safety Stripes
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-30, -4, 56, 7);
      ctx.fillRect(-30, 16, 56, 7);
      ctx.fillRect(-16, -24, 6, 48);
      ctx.fillRect(6, -24, 6, 48);

      // LVV Contractor ID Badge
      ctx.fillStyle = '#090d12';
      ctx.fillRect(-15, -18, 28, 16);
      ctx.strokeStyle = boss.phase === 2 ? COLORS.crimson : COLORS.cyan;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-15, -18, 28, 16);
      ctx.font = '800 10px "JetBrains Mono", monospace';
      ctx.fillStyle = boss.phase === 2 ? COLORS.crimson : COLORS.hazard;
      ctx.textAlign = 'center';
      ctx.fillText('LVV', -1, -6.5);

      // Head + Visor + Yellow Hard Hat + LED Headlamp
      ctx.fillStyle = flash ? '#ffffff' : '#293548';
      ctx.fillRect(-20, -54, 38, 30);
      ctx.fillStyle = '#0a0f18';
      ctx.fillRect(-22, -46, 26, 11);
      ctx.fillStyle = boss.phase === 2 ? COLORS.crimson : COLORS.cyan;
      ctx.fillRect(-20, -43, 18, 5);

      // Hard Hat Dome & Brim
      ctx.fillStyle = flash ? '#ffffff' : COLORS.hazard;
      ctx.beginPath();
      ctx.arc(-1, -52, 23, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(-30, -54, 56, 6);

      // Headlamp glow
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-28, -60, 7, 6);
      ctx.fillStyle = 'rgba(242, 201, 76, 0.16)';
      ctx.beginPath();
      ctx.moveTo(-28, -57);
      ctx.lineTo(-95, -75);
      ctx.lineTo(-95, -36);
      ctx.closePath();
      ctx.fill();

      // Whip-wielding front gauntlet holding coiled glowing fiber cable
      ctx.fillStyle = '#334155';
      ctx.fillRect(-46, -8, 20, 14);
      ctx.strokeStyle = Math.floor(time * 12) % 2 === 0 ? COLORS.hazard : COLORS.cyan;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(-48, 0, 10, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    } else if (boss.type === 'kernel') {
      ctx.fillStyle = flash ? '#ffffff' : '#1a1419';
      ctx.fillRect(boss.x, boss.y, boss.w, boss.h);
      ctx.strokeStyle = COLORS.crimson;
      ctx.lineWidth = 3;
      ctx.strokeRect(boss.x, boss.y, boss.w, boss.h);

      for (let i = 0; i < 6; i++) {
        const fy = boss.y + 16 + i * 23;
        ctx.fillStyle = i % 2 === 0 ? '#381620' : '#261017';
        ctx.fillRect(boss.x + 10, fy, boss.w - 20, 14);
        ctx.fillStyle = Math.sin(time * 10 + i) > 0 ? COLORS.crimson : COLORS.orange;
        ctx.fillRect(boss.x + 14, fy + 4, boss.w - 44, 6);
      }

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx - 18, cy, 14 + Math.sin(time * 14) * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = COLORS.orange;
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillStyle = COLORS.white;
      ctx.textAlign = 'center';
      ctx.fillText('0xDEAD', cx, boss.y - 8);
    } else if (boss.type === 'bgp') {
      // BGP HIJACKER // AS666 — Octagonal Teleporting Core Router
      ctx.save();
      ctx.translate(cx, cy);

      // 4 glowing fiber-optic switch arms
      for (let i = 0; i < 4; i++) {
        const a = (Math.PI / 2) * i + Math.PI / 4 + Math.sin(time * 2) * 0.12;
        ctx.strokeStyle = COLORS.amber;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 66, Math.sin(a) * 66);
        ctx.stroke();
        ctx.fillStyle = COLORS.cyan;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 66, Math.sin(a) * 66, 7, 0, Math.PI * 2);
        ctx.fill();
      }

      // Octagonal Switch Body
      ctx.fillStyle = flash ? '#ffffff' : '#141f2d';
      ctx.strokeStyle = boss.phase === 2 ? COLORS.crimson : COLORS.cyan;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI / 4) * i + Math.PI / 8;
        const rx = Math.cos(a) * 52;
        const ry = Math.sin(a) * 52;
        if (i === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Blinking SFP+ Port Matrix
      for (let p = 0; p < 6; p++) {
        ctx.fillStyle = Math.sin(time * 14 + p * 1.4) > 0 ? COLORS.emerald : COLORS.amber;
        ctx.fillRect(-30 + p * 11, -20, 7, 6);
        ctx.fillRect(-30 + p * 11, 14, 7, 6);
      }

      ctx.fillStyle = boss.phase === 2 ? COLORS.crimson : COLORS.amber;
      ctx.font = '800 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('AS666', 0, 5);
      ctx.restore();
    } else if (boss.type === 'cloudbill') {
      // THE CLOUD BILL ($999K/MO) — Hyperscale Billing Monolith with Orbiting Fee Satellites
      ctx.save();
      ctx.translate(cx, cy);

      // Orbiting fee satellites
      const fees = ['$$$', 'EGRESS', 'NAT-GW', 'IOPS$'];
      fees.forEach((f, i) => {
        const a = time * (boss.phase === 2 ? 2.3 : 1.35) + (Math.PI / 2) * i;
        const ox = Math.cos(a) * 78;
        const oy = Math.sin(a) * 78;
        ctx.fillStyle = '#291015';
        ctx.strokeStyle = COLORS.gold;
        ctx.lineWidth = 1.5;
        ctx.fillRect(ox - 22, oy - 10, 44, 20);
        ctx.strokeRect(ox - 22, oy - 10, 44, 20);
        ctx.font = '700 8.5px "JetBrains Mono", monospace';
        ctx.fillStyle = COLORS.gold;
        ctx.textAlign = 'center';
        ctx.fillText(f, ox, oy + 3);
      });
      ctx.restore();

      // Monolith body
      ctx.fillStyle = flash ? '#ffffff' : '#211317';
      ctx.fillRect(boss.x + 8, boss.y + 6, boss.w - 16, boss.h - 12);
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 3;
      ctx.strokeRect(boss.x + 8, boss.y + 6, boss.w - 16, boss.h - 12);

      // Scrolling Invoice Header
      ctx.fillStyle = '#0d0709';
      ctx.fillRect(boss.x + 16, boss.y + 18, boss.w - 32, 34);
      ctx.strokeStyle = COLORS.crimson;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(boss.x + 16, boss.y + 18, boss.w - 32, 34);

      const tickerPrice = 999000 + Math.floor((time * 417) % 999);
      ctx.font = '800 12px "JetBrains Mono", monospace';
      ctx.fillStyle = COLORS.gold;
      ctx.textAlign = 'center';
      ctx.fillText(`$${tickerPrice.toLocaleString()}`, cx, boss.y + 39);

      // Glowing Dollar Core
      ctx.fillStyle = boss.phase === 2 ? COLORS.crimson : COLORS.gold;
      ctx.beginPath();
      ctx.arc(cx, cy + 20, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#12080a';
      ctx.font = '800 22px "JetBrains Mono", monospace';
      ctx.fillText('$', cx, cy + 28);
    } else if (boss.type === 'ramaltman') {
      // RAM ALTMAN — 7-Trillion-GB ECC DDR5 Overlord wielding Giant Sticks of RAM!
      ctx.save();
      ctx.translate(cx, cy);

      // Orbiting halo of glowing ECC DDR5 RAM sticks behind him
      for (let i = 0; i < 6; i++) {
        const a = time * (boss.phase === 2 ? 2.6 : 1.45) + (Math.PI * 2 * i) / 6;
        const ox = Math.cos(a) * 66;
        const oy = Math.sin(a) * 58;
        ctx.save();
        ctx.translate(ox, oy);
        ctx.rotate(a + Math.PI * 0.5);
        ctx.fillStyle = '#0f6e3f';
        ctx.fillRect(-16, -5, 32, 10);
        ctx.strokeStyle = COLORS.emerald;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-16, -5, 32, 10);
        ctx.fillStyle = COLORS.gold;
        ctx.fillRect(-14, 4, 28, 2.5);
        ctx.restore();
      }

      // Levitation ECC green thrust glow beneath blazer
      ctx.fillStyle = boss.phase === 2 ? 'rgba(255, 59, 92, 0.25)' : 'rgba(34, 229, 139, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 62, 34, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Silicon Valley Dark Hoodie / Tech Blazer Torso
      ctx.fillStyle = flash ? '#ffffff' : '#141d26';
      ctx.fillRect(-28, -16, 56, 72);
      ctx.strokeStyle = boss.phase === 2 ? COLORS.gold : COLORS.emerald;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-28, -16, 56, 72);

      // Crisp inner tech tee & emerald glowing circuit lapels
      ctx.fillStyle = '#0a1017';
      ctx.fillRect(-11, -14, 22, 66);
      ctx.fillStyle = COLORS.emerald;
      ctx.fillRect(-14, -14, 3, 66);
      ctx.fillRect(11, -14, 3, 66);

      // "$7T" / "DDR5" Chest Badge
      ctx.fillStyle = '#07120c';
      ctx.fillRect(-18, 6, 36, 18);
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-18, 6, 36, 18);
      ctx.font = '800 9px "JetBrains Mono", monospace';
      ctx.fillStyle = COLORS.gold;
      ctx.textAlign = 'center';
      ctx.fillText('$7T RAM', 0, 18);

      // Head & Stylized Hair
      ctx.fillStyle = flash ? '#ffffff' : '#f1c29b';
      ctx.fillRect(-18, -56, 36, 36);
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-18, -56, 36, 36);
      // Swept tech-founder hair
      ctx.fillStyle = '#3b2b20';
      ctx.fillRect(-20, -64, 40, 12);
      ctx.fillRect(-20, -56, 8, 8);
      ctx.fillRect(12, -58, 9, 10);

      // Glowing Emerald AI / ECC Visor Eyes (facing left toward player)
      ctx.fillStyle = '#07140d';
      ctx.fillRect(-16, -44, 24, 10);
      ctx.fillStyle = boss.phase === 2 ? COLORS.gold : '#22e58b';
      ctx.fillRect(-14, -42, 7, 5);
      ctx.fillRect(-3, -42, 7, 5);

      // GIANT ECC DDR5 RAM STICK WEAPON (held diagonally like a glowing broadsword!)
      ctx.save();
      ctx.translate(-34, 8);
      ctx.rotate(-0.42 + Math.sin(time * 4.5) * 0.14);
      // Giant emerald PCB blade
      ctx.fillStyle = '#0d7341';
      ctx.fillRect(-14, -64, 28, 128);
      ctx.strokeStyle = '#47ffaa';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-14, -64, 28, 128);
      // Gold connector pins running down the front edge
      ctx.fillStyle = COLORS.gold;
      for (let py = -58; py <= 54; py += 9) {
        ctx.fillRect(-18, py, 5, 5);
      }
      // Black DRAM memory chips down the giant stick
      ctx.fillStyle = '#091118';
      for (let dy = -54; dy <= 38; dy += 22) {
        ctx.fillRect(-7, dy, 16, 15);
        ctx.strokeStyle = '#22e58b';
        ctx.lineWidth = 1;
        ctx.strokeRect(-7, dy, 16, 15);
      }
      ctx.restore();

      ctx.restore();
    }

    ctx.restore();
  }

  drawPickup(ctx, pk, time) {
    ctx.save();
    const cx = pk.x + pk.w * 0.5;
    const cy = pk.y + pk.h * 0.5;

    let palette;
    if (pk.type === 'mod') {
      const m = WEAPON_MODS.find(x => x.id === pk.modId) || WEAPON_MODS[1];
      palette = { bg: '#131d2b', border: m.color, label: m.short };
    } else {
      palette = {
        coffee: { bg: '#2e1d08', border: COLORS.amber, label: 'MATE' },
        coolant: { bg: '#08252e', border: COLORS.cyan, label: 'LN2' },
        ram: { bg: '#0a291b', border: COLORS.emerald, label: 'RAM' },
        shield: { bg: '#0d2238', border: '#60a5fa', label: 'FW' },
        sudo: { bg: '#2b1018', border: COLORS.crimson, label: 'SUDO' },
        matrix: { bg: '#031c0a', border: '#00ff66', label: Math.floor(time * 8) % 2 === 0 ? '0101' : 'MTRX' },
      }[pk.type];
    }

    const glitchJitter = pk.type === 'matrix' && Math.sin(time * 24) > 0.72 ? (Math.sin(time * 90) * 2.5) : 0;

    ctx.fillStyle = palette.border;
    ctx.globalAlpha = pk.type === 'matrix' ? 0.28 + Math.sin(time * 11) * 0.12 : 0.18 + Math.sin(time * 7 + pk.timer) * 0.08;
    ctx.beginPath();
    ctx.arc(cx + glitchJitter, cy, pk.type === 'mod' || pk.type === 'matrix' ? 23 : 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.fillStyle = palette.bg;
    ctx.fillRect(pk.x + glitchJitter, pk.y, pk.w, pk.h);
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 2;
    ctx.strokeRect(pk.x + glitchJitter, pk.y, pk.w, pk.h);

    if (pk.type === 'mod') {
      ctx.font = '800 7px "JetBrains Mono", monospace';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText('MOD', cx, pk.y - 4);
    } else if (pk.type === 'matrix') {
      ctx.font = '800 7.5px "JetBrains Mono", monospace';
      ctx.fillStyle = '#86ffba';
      ctx.textAlign = 'center';
      ctx.fillText('GLITCH', cx, pk.y - 5);
    }

    ctx.font = '700 8px "JetBrains Mono", monospace';
    ctx.fillStyle = palette.border;
    ctx.textAlign = 'center';
    ctx.fillText(palette.label, cx + glitchJitter, cy + 3);
    ctx.restore();
  }

  drawProjectile(ctx, pr, time) {
    ctx.save();

    if (pr.kind === 'rail') {
      // Piercing TRACEROUTE Rail Beam Streak
      if (pr.trail.length > 1) {
        ctx.strokeStyle = pr.color;
        ctx.lineWidth = 4;
        ctx.globalAlpha = 0.5;
        ctx.beginPath();
        pr.trail.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = pr.color;
      ctx.fillRect(pr.x, pr.y, pr.w, pr.h);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(pr.x + 2, pr.y + 1.5, pr.w - 4, pr.h - 3);
    } else if (pr.kind === 'ramstick') {
      // GIANT DDR5 ECC RAM STICK PROJECTILE (thrown by RAM ALTMAN!)
      const cx = pr.x + pr.w * 0.5;
      const cy = pr.y + pr.h * 0.5;
      ctx.translate(cx, cy);
      if (pr.spin) {
        ctx.rotate(time * 9);
      }
      const hw = pr.w * 0.5;
      const hh = pr.h * 0.5;
      // Outer emerald glow
      ctx.fillStyle = pr.color;
      ctx.globalAlpha = 0.22;
      ctx.fillRect(-hw - 3, -hh - 3, pr.w + 6, pr.h + 6);
      ctx.globalAlpha = 1;
      // Emerald PCB body
      ctx.fillStyle = '#0d6e3f';
      ctx.fillRect(-hw, -hh, pr.w, pr.h - 3);
      ctx.strokeStyle = pr.color;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(-hw, -hh, pr.w, pr.h - 3);
      // Black DRAM memory chips across the stick
      const chips = Math.max(3, Math.floor(pr.w / 12));
      const chipW = (pr.w - 10) / chips - 2;
      ctx.fillStyle = '#091118';
      for (let i = 0; i < chips; i++) {
        ctx.fillRect(-hw + 5 + i * (chipW + 2), -hh + 3, chipW, pr.h - 9);
      }
      // Gleaming gold contact pins along the bottom edge (with center DDR5 key notch!)
      ctx.fillStyle = COLORS.gold;
      for (let px = -hw + 3; px < hw - 4; px += 5) {
        if (Math.abs(px + 1.5) < 3.5) continue; // DDR5 alignment notch
        ctx.fillRect(px, hh - 3, 3, 3.5);
      }
    } else if (pr.kind === 'mortar') {
      // Spinning DDoS Bouncer UDP Grenade
      const cx = pr.x + pr.w * 0.5;
      const cy = pr.y + pr.h * 0.5;
      ctx.translate(cx, cy);
      ctx.rotate(time * 12);
      ctx.fillStyle = pr.color;
      ctx.fillRect(-7, -7, 14, 14);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-7, -7, 14, 14);
    } else if (pr.kind === 'missile') {
      // Homing Shootable Cloud-Bill Missile
      const cx = pr.x + pr.w * 0.5;
      const cy = pr.y + pr.h * 0.5;
      const angle = Math.atan2(pr.vy, pr.vx);
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.fillStyle = COLORS.crimson;
      ctx.fillRect(-10, -5, 20, 10);
      ctx.fillStyle = COLORS.gold;
      ctx.fillRect(4, -4, 6, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-14, -2, 5, 4);
    } else {
      ctx.fillStyle = pr.color;
      ctx.fillRect(pr.x, pr.y, pr.w, pr.h);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(pr.x + 2, pr.y + 2, pr.w - 4, Math.max(2, pr.h - 4));
    }

    ctx.restore();
    ctx.save();
    ctx.font = '700 8px "JetBrains Mono", monospace';
    ctx.fillStyle = pr.color;
    ctx.textAlign = 'center';
    ctx.fillText(pr.label, pr.x + pr.w * 0.5, pr.y - 4);
    ctx.restore();
  }

  drawBossHud(ctx, boss, sector) {
    const barW = 440;
    const barX = (GAME_WIDTH - barW) * 0.5;
    const barY = 18;
    const ratio = Math.max(0, boss.hp / boss.maxHp);

    ctx.save();
    ctx.fillStyle = 'rgba(7, 11, 17, 0.88)';
    ctx.fillRect(barX - 10, barY - 6, barW + 20, 38);
    ctx.strokeStyle = boss.isBonus ? COLORS.emerald : COLORS.crimson;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(barX - 10, barY - 6, barW + 20, 38);

    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.fillStyle = boss.isBonus ? '#b8ffd9' : '#ffd1d9';
    ctx.textAlign = 'left';
    const prefix = boss.isBonus ? 'BONUS BOSS // ' : 'SEV-1 BOSS // ';
    ctx.fillText(`${prefix}${boss.name}`, barX, barY + 8);

    ctx.textAlign = 'right';
    ctx.fillStyle = COLORS.amber;
    ctx.fillText(`${Math.ceil(ratio * 100)}%`, barX + barW, barY + 8);

    ctx.fillStyle = '#1f1218';
    ctx.fillRect(barX, barY + 15, barW, 10);
    ctx.fillStyle = boss.phase === 2 ? COLORS.crimson : boss.isBonus ? COLORS.emerald : sector.accent;
    ctx.fillRect(barX, barY + 15, barW * ratio, 10);
    ctx.restore();
  }

  drawBossBanner(ctx, sector, boss, timer, time, loopCount = 1) {
    const alpha = Math.min(1, timer);
    const isBonus = Boolean(boss && boss.isBonus);
    ctx.save();
    ctx.globalAlpha = alpha * 0.92;
    ctx.fillStyle = isBonus ? '#071a11' : '#17080d';
    ctx.fillRect(0, GAME_HEIGHT * 0.36, GAME_WIDTH, 94);
    ctx.fillStyle = isBonus
      ? (Math.floor(time * 12) % 2 === 0 ? COLORS.emerald : COLORS.gold)
      : (Math.floor(time * 12) % 2 === 0 ? COLORS.crimson : COLORS.amber);
    ctx.fillRect(0, GAME_HEIGHT * 0.36, GAME_WIDTH, 4);
    ctx.fillRect(0, GAME_HEIGHT * 0.36 + 90, GAME_WIDTH, 4);

    ctx.textAlign = 'center';
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.fillStyle = isBonus ? COLORS.gold : COLORS.amber;
    const header = isBonus
      ? '⚠ ECC MEMORY HOARDING DETECTED // BONUS AMBUSH BOSS ⚠'
      : loopCount > 1
      ? `⚠ SEV-1 ESCALATION // LOOP ${loopCount} OVERCLOCK ⚠`
      : '⚠ SEV-1 INCIDENT ESCALATION ⚠';
    ctx.fillText(header, GAME_WIDTH * 0.5, GAME_HEIGHT * 0.36 + 28);

    ctx.font = '700 25px "JetBrains Mono", monospace';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(boss ? boss.name : sector.bossName, GAME_WIDTH * 0.5, GAME_HEIGHT * 0.36 + 58);

    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.fillStyle = isBonus ? '#86ffba' : '#ff99aa';
    ctx.fillText((boss && boss.subtitle) || sector.bossSubtitle, GAME_WIDTH * 0.5, GAME_HEIGHT * 0.36 + 78);
    ctx.restore();
  }

  drawLoopBanner(ctx, loopCount, timer, time) {
    const alpha = Math.min(1, timer);
    ctx.save();
    ctx.globalAlpha = alpha * 0.94;
    ctx.fillStyle = '#190b12';
    ctx.fillRect(0, 134, GAME_WIDTH, 66);
    ctx.fillStyle = Math.floor(time * 14) % 2 === 0 ? COLORS.crimson : COLORS.gold;
    ctx.fillRect(0, 134, GAME_WIDTH, 3);
    ctx.fillRect(0, 197, GAME_WIDTH, 3);

    ctx.textAlign = 'center';
    ctx.font = '800 17px "JetBrains Mono", monospace';
    ctx.fillStyle = COLORS.gold;
    ctx.fillText(`⚡ ALL 5 BOSSES CLEARED // GAUNTLET LOOP ${loopCount} ⚡`, GAME_WIDTH * 0.5, 162);

    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.fillStyle = '#ff99aa';
    ctx.fillText('BOSS ROSTER RESTARTING — SPEED, HAZARDS & BOSS OVERCLOCK ESCALATED!', GAME_WIDTH * 0.5, 183);
    ctx.restore();
  }

  drawGodBanner(ctx, isOn, timer, time) {
    const alpha = Math.min(1, timer);
    ctx.save();
    ctx.globalAlpha = alpha * 0.95;
    ctx.fillStyle = isOn ? '#121a0e' : '#111620';
    ctx.fillRect(0, 74, GAME_WIDTH, 54);
    ctx.fillStyle = isOn ? (Math.floor(time * 14) % 2 === 0 ? COLORS.gold : COLORS.emerald) : COLORS.cyan;
    ctx.fillRect(0, 74, GAME_WIDTH, 3);
    ctx.fillRect(0, 125, GAME_WIDTH, 3);

    ctx.textAlign = 'center';
    ctx.font = '800 16px "JetBrains Mono", monospace';
    ctx.fillStyle = isOn ? COLORS.gold : COLORS.cyan;
    ctx.fillText(
      isOn ? '★ KONAMI OVERRIDE: UID=0 GODMODE // ALL MODS MK-III ★' : 'UID=1000 RESTORED // MORTAL MODE ACTIVE',
      GAME_WIDTH * 0.5,
      106
    );
    ctx.restore();
  }

  drawAtmosphere(ctx, matrixTimer = 0, matrixGlitchFlash = 0, time = 0) {
    const vig = ctx.createRadialGradient(
      GAME_WIDTH * 0.5,
      GAME_HEIGHT * 0.5,
      GAME_WIDTH * 0.3,
      GAME_WIDTH * 0.5,
      GAME_HEIGHT * 0.5,
      GAME_WIDTH * 0.72
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, matrixTimer > 0 ? 'rgba(0, 32, 12, 0.55)' : 'rgba(3, 6, 10, 0.48)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    if (matrixGlitchFlash > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(0, 255, 102, ${Math.min(0.32, matrixGlitchFlash * 0.55)})`;
      ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
      ctx.restore();
    }

    if (this.crtEnabled || matrixTimer > 0) {
      ctx.fillStyle = matrixTimer > 0 ? 'rgba(0, 28, 10, 0.2)' : 'rgba(0, 0, 0, 0.14)';
      for (let y = 0; y < GAME_HEIGHT; y += 3) {
        ctx.fillRect(0, y, GAME_WIDTH, 1);
      }
    }
  }
}
