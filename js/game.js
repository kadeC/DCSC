// DCSC // UPTIME 1337 — Main Game Engine: 4 Bosses, Weapon Mods, Konami God Mode, HUD & Leaderboard

import {
  GAME_WIDTH,
  GAME_HEIGHT,
  GROUND_Y,
  PHYSICS,
  COLORS,
  SECTORS,
  WEAPON_MODS,
  SYSLOG_QUIPS,
  DEFAULT_HIGHSCORES,
} from './constants.js';
import { SoundEngine } from './audio.js';
import { Player, Projectile, Enemy, Boss, Pickup, Particle, FloatingText } from './entities.js';
import { LevelGenerator } from './level.js';
import { Renderer } from './renderer.js';

const STORAGE_KEY = 'dcsc_uptime_1337_scores_v1';
const PENDING_SCORES_KEY = 'dcsc_uptime_1337_pending_v1';
const HANDLE_KEY = 'dcsc_uptime_1337_handle_v1';
const API_LEADERBOARD = '/api/leaderboard';
const KONAMI_SEQ = ['up', 'up', 'down', 'down', 'left', 'right', 'left', 'right', 'b', 'a'];
const LOOP_BOSS_COUNT = 5;

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function overlaps(a, b, pad = 2) {
  return (
    a.x + pad < b.x + b.w - pad &&
    a.x + a.w - pad > b.x + pad &&
    a.y + pad < b.y + b.h - pad &&
    a.y + a.h - pad > b.y + pad
  );
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function formatSLA(integrity, godMode = false) {
  if (godMode) return '100.000%';
  if (integrity >= 100) return '99.999%';
  if (integrity >= 80) return '99.99' + Math.floor((integrity - 80) * 0.45) + '%';
  if (integrity >= 50) return '99.' + String(500 + Math.floor((integrity - 50) * 16)).padStart(3, '0') + '%';
  if (integrity > 0) return (90 + integrity * 0.18).toFixed(3) + '%';
  return '00.000%';
}

function romanTier(lvl) {
  return lvl === 1 ? 'I' : lvl === 2 ? 'II' : 'III';
}

export class Game {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.setupCanvasDpr();

    this.sound = new SoundEngine();
    this.level = new LevelGenerator();
    this.renderer = new Renderer(this.ctx);

    this.state = 'TITLE'; // TITLE | PLAYING | PAUSED | GAMEOVER
    this.time = 0;
    this.lastFrame = performance.now();
    this.hitStop = 0;

    this.cameraX = 0;
    this.distance = 0;
    this.score = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.racksFixed = 0;
    this.enemiesKilled = 0;
    this.sectorIndex = 0;
    this.loopCount = 1;
    this.nextBossDist = SECTORS[0].bossDist;
    this.ramCollected = 0;
    this.nextRamBossAt = 8;
    this.ramBossPending = false;
    this.ramBossDelay = 0;
    this.bossesDefeated = 0;

    this.shakeTimer = 0;
    this.shakeIntensity = 0;
    this.bossIntroTimer = 0;
    this.loopBannerTimer = 0;
    this.godBannerTimer = 0;
    this.matrixTimer = 0;
    this.matrixGlitchFlash = 0;
    this.ambientLogTimer = 9;

    // Konami Code God Mode state (persists if entered on Title Screen!)
    this.godModeEnabled = false;
    this.konamiProgress = 0;

    // Secret pause-menu cheat state (disabled by default, no UI hints)
    this.otterModeEnabled = false;
    this.otterCodeBuffer = '';

    // Mobile PWA & touch ergonomics state
    this.autoFire = false;
    this.deferredInstallPrompt = null;
    this.dpadPointerId = null;

    // Global cross-device leaderboard state
    this.leaderboardMode = 'syncing'; // syncing | global | local
    this.lastSubmittedId = null;
    this.submittingScore = false;

    this.player = new Player(120, GROUND_Y - 46);
    this.enemies = [];
    this.projectiles = [];
    this.pickups = [];
    this.particles = [];
    this.floatingTexts = [];
    this.boss = null;

    this.input = {
      left: false,
      right: false,
      up: false,
      down: false,
      shoot: false,
      mouseX: null,
      mouseY: null,
      mouseDown: false,
    };

    this.highScores = this.loadHighScores();
    this.cacheDom();
    this.initPwaAndTouch();
    this.bindEvents();
    this.renderLeaderboard();
    this.syncLeaderboard();
    this.logSys('INFO  boot: DCSC // UPTIME 1337 kernel initialized — press START');
    this.updateHud();

    requestAnimationFrame((t) => this.loop(t));
  }

  setupCanvasDpr() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = GAME_WIDTH * dpr;
    this.canvas.height = GAME_HEIGHT * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  haptic(ms = 10) {
    if (navigator.vibrate) {
      try { navigator.vibrate(ms); } catch {}
    }
  }

  initPwaAndTouch() {
    // Enable touch controls deck on touch-capable devices (or ?touch=1 preview)
    const params = new URLSearchParams(location.search);
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0 || params.get('touch') === '1';
    if (isTouch) {
      document.body.classList.add('touch-mode');
    }
    window.addEventListener('touchstart', () => {
      document.body.classList.add('touch-mode');
    }, { once: true, passive: true });

    // Register Service Worker for offline standalone PWA play (and auto-upgrade stale cached PWAs)
    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      const hadController = Boolean(navigator.serviceWorker.controller);
      let swReloading = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController || swReloading || this.state === 'PLAYING') return;
        swReloading = true;
        location.reload();
      });
      navigator.serviceWorker
        .register('/sw.js', { updateViaCache: 'none' })
        .then((reg) => reg.update().catch(() => {}))
        .catch(() => {});
    }

    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      window.navigator.standalone === true;

    const ua = navigator.userAgent || '';
    const isIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

    // Show iOS Add-to-Home-Screen install button if on iOS Safari and not yet installed
    if (isIos && !isStandalone && this.dom.btnInstall) {
      this.dom.btnInstall.classList.remove('hidden');
      this.dom.btnInstall.textContent = 'ADD TO HOME SCREEN';
    }

    // Android / Chromium native install prompt
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredInstallPrompt = e;
      if (!isStandalone && this.dom.btnInstall) {
        this.dom.btnInstall.classList.remove('hidden');
        this.dom.btnInstall.textContent = 'INSTALL APP';
      }
    });

    window.addEventListener('appinstalled', () => {
      this.deferredInstallPrompt = null;
      if (this.dom.btnInstall) this.dom.btnInstall.classList.add('hidden');
      this.logSys('OK    pwa: UPTIME 1337 installed to home screen!');
    });
  }

  cacheDom() {
    this.dom = {
      slaVal: document.getElementById('hud-sla-val'),
      slaBar: document.getElementById('hud-sla-bar'),
      scoreVal: document.getElementById('hud-score'),
      comboVal: document.getElementById('hud-combo'),
      sectorVal: document.getElementById('hud-sector'),
      distVal: document.getElementById('hud-dist'),
      dashBar: document.getElementById('hud-dash-bar'),
      dashLabel: document.getElementById('hud-dash-label'),
      modsStrip: document.getElementById('hud-mods'),
      buffsWrap: document.getElementById('hud-buffs'),
      syslogText: document.getElementById('syslog-text'),
      titleModal: document.getElementById('modal-title'),
      pauseModal: document.getElementById('modal-pause'),
      gameoverModal: document.getElementById('modal-gameover'),
      iosModal: document.getElementById('modal-install-ios'),
      btnStart: document.getElementById('btn-start'),
      btnInstall: document.getElementById('btn-install'),
      btnCloseIos: document.getElementById('btn-close-ios'),
      btnResume: document.getElementById('btn-resume'),
      btnRestartPause: document.getElementById('btn-restart-pause'),
      btnRestartOver: document.getElementById('btn-restart-over'),
      btnMute: document.getElementById('btn-mute'),
      btnCrt: document.getElementById('btn-crt'),
      btnPause: document.getElementById('btn-pause'),
      touchAuto: document.getElementById('touch-auto'),
      goScore: document.getElementById('go-score'),
      goDist: document.getElementById('go-dist'),
      goRacks: document.getElementById('go-racks'),
      goSector: document.getElementById('go-sector'),
      handleForm: document.getElementById('handle-form'),
      handleInput: document.getElementById('handle-input'),
      btnCommitScore: document.getElementById('btn-commit-score'),
      leaderboardList: document.getElementById('leaderboard-list'),
      titleLeaderboard: document.getElementById('title-leaderboard'),
      titleLbStatus: document.getElementById('title-lb-status'),
      goLbStatus: document.getElementById('go-lb-status'),
    };
  }

  checkKonamiInput(code) {
    const expected = KONAMI_SEQ[this.konamiProgress];
    let matched = false;

    if (expected === 'b') {
      matched = code === 'KeyB';
    } else if (expected === 'a') {
      matched = code === 'KeyA';
    } else if (expected === 'up') {
      matched = code === 'ArrowUp' || code === 'KeyW';
    } else if (expected === 'down') {
      matched = code === 'ArrowDown' || code === 'KeyS';
    } else if (expected === 'left') {
      matched = code === 'ArrowLeft' || code === 'KeyA';
    } else if (expected === 'right') {
      matched = code === 'ArrowRight' || code === 'KeyD';
    }

    if (matched) {
      this.konamiProgress++;
      if (this.konamiProgress >= KONAMI_SEQ.length) {
        this.konamiProgress = 0;
        this.toggleGodMode();
        return true;
      }
    } else {
      // Allow immediate restart of sequence on fresh 'up'
      if (code === 'ArrowUp' || code === 'KeyW') {
        this.konamiProgress = this.konamiProgress === 2 ? 2 : 1;
      } else {
        this.konamiProgress = 0;
      }
    }
    return false;
  }

  toggleGodMode() {
    this.sound.init();
    this.godModeEnabled = !this.godModeEnabled;
    this.player.godMode = this.godModeEnabled;
    this.godBannerTimer = 3.2;

    if (this.godModeEnabled) {
      this.player.integrity = 100;
      this.player.hasShield = true;
      this.player.modLevels = { ping: 3, syn: 3, trace: 3, ddos: 3 };
      this.sound.sfxGodMode();
      this.addShake(8, 0.28);
      this.spawnExplosion(this.player.centerX, this.player.centerY, COLORS.gold, 28);
      this.spawnFloatingText(this.player.centerX, this.player.y - 22, 'UID=0 GODMODE!', COLORS.gold, 16);
      this.logSys(SYSLOG_QUIPS.godModeOn);
    } else {
      this.sound.sfxPickup(false);
      this.spawnFloatingText(this.player.centerX, this.player.y - 16, 'UID=1000 MORTAL', COLORS.cyan, 14);
      this.logSys(SYSLOG_QUIPS.godModeOff);
    }
    this.updateHud();
  }

  checkOtterPauseCode(key) {
    if (this.state !== 'PAUSED' || !key || key.length !== 1) return false;
    const ch = key.toLowerCase();
    if (!/[a-z]/.test(ch)) {
      this.otterCodeBuffer = '';
      return false;
    }
    this.otterCodeBuffer = (this.otterCodeBuffer + ch).slice(-5);
    if (this.otterCodeBuffer === 'otter') {
      this.otterCodeBuffer = '';
      this.toggleOtterMode();
      return true;
    }
    return false;
  }

  toggleOtterMode() {
    this.sound.init();
    this.otterModeEnabled = !this.otterModeEnabled;
    if (this.otterModeEnabled) {
      this.sound.sfxOtterChomp();
      this.spawnFloatingText(this.player.centerX, this.player.y - 20, 'OTTER PROTOCOL ON!', COLORS.amber, 14);
      this.logSys('WARN  wildlife: OTTER PROTOCOL ENABLED — watch your fiber cords!');
    } else {
      this.sound.sfxPickup(false);
      this.spawnFloatingText(this.player.centerX, this.player.y - 16, 'OTTER PROTOCOL OFF', COLORS.cyan, 13);
      this.logSys('INFO  wildlife: OTTER PROTOCOL disabled — cooling pond secured');
    }
  }

  selectWeapon(modId) {
    if (!this.player.modLevels[modId]) return false;
    if (this.player.activeWeapon === modId) return true;
    this.player.activeWeapon = modId;
    const meta = WEAPON_MODS.find(m => m.id === modId);
    if (meta && this.state === 'PLAYING') {
      this.sound.sfxPickup(false);
      this.spawnFloatingText(
        this.player.centerX,
        this.player.y - 14,
        `${meta.name} MK-${romanTier(this.player.modLevels[modId])}`,
        meta.color,
        12
      );
    }
    this.updateHud();
    return true;
  }

  cycleWeapon() {
    const unlocked = WEAPON_MODS.filter(m => this.player.modLevels[m.id] > 0);
    if (unlocked.length <= 1) return;
    const idx = unlocked.findIndex(m => m.id === this.player.activeWeapon);
    const next = unlocked[(idx + 1) % unlocked.length];
    this.selectWeapon(next.id);
  }

  bindEvents() {
    window.addEventListener('resize', () => this.setupCanvasDpr());

    window.addEventListener('keydown', (e) => {
      if (document.activeElement === this.dom.handleInput) return;

      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }

      // Always check Konami Code first (works on Title, Pause, and Gameplay!)
      this.checkKonamiInput(code);

      // Secret pause-menu word code (only active while paused)
      if (this.state === 'PAUSED' && this.checkOtterPauseCode(e.key)) {
        return;
      }

      if (code === 'KeyM') {
        this.otterCodeBuffer = '';
        this.toggleMute();
        return;
      }
      if (code === 'KeyC') {
        this.otterCodeBuffer = '';
        this.toggleCrt();
        return;
      }
      if (code === 'KeyP' || code === 'Escape') {
        this.otterCodeBuffer = '';
        if (this.state === 'PLAYING') this.pauseGame();
        else if (this.state === 'PAUSED') this.resumeGame();
        return;
      }

      if (this.state === 'TITLE' && (code === 'Enter' || code === 'Space')) {
        this.startNewRun();
        return;
      }

      if (this.state !== 'PLAYING') return;

      // Weapon Mod hotkeys (1-4 or Q to cycle)
      if (code === 'Digit1') this.selectWeapon('ping');
      if (code === 'Digit2') this.selectWeapon('syn');
      if (code === 'Digit3') this.selectWeapon('trace');
      if (code === 'Digit4') this.selectWeapon('ddos');
      if (code === 'KeyQ') this.cycleWeapon();

      if (code === 'ArrowLeft' || code === 'KeyA') this.input.left = true;
      if (code === 'ArrowRight' || code === 'KeyD') this.input.right = true;
      if (code === 'ArrowDown' || code === 'KeyS') this.input.down = true;
      if (code === 'ArrowUp' || code === 'KeyW' || code === 'Space') {
        if (!this.input.up) this.player.requestJump();
        this.input.up = true;
      }
      if (code === 'KeyJ' || code === 'KeyZ' || code === 'KeyF') {
        this.input.shoot = true;
      }
      if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyK' || code === 'KeyX') {
        const dir = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
        this.player.triggerDash(dir, this.sound, this.particles);
      }
      if (code === 'KeyE') {
        this.tryInteractRack();
      }
    });

    window.addEventListener('keyup', (e) => {
      const code = e.code;
      if (code === 'ArrowLeft' || code === 'KeyA') this.input.left = false;
      if (code === 'ArrowRight' || code === 'KeyD') this.input.right = false;
      if (code === 'ArrowDown' || code === 'KeyS') this.input.down = false;
      if (code === 'ArrowUp' || code === 'KeyW' || code === 'Space') {
        this.input.up = false;
        this.player.cutJump();
      }
      if (code === 'KeyJ' || code === 'KeyZ' || code === 'KeyF') {
        this.input.shoot = false;
      }
    });

    // Clickable HUD Weapon Mod selector
    if (this.dom.modsStrip) {
      this.dom.modsStrip.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-mod]');
        if (btn) this.selectWeapon(btn.dataset.mod);
      });
    }

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.state !== 'PLAYING') return;
      this.sound.init();
      this.input.mouseDown = true;
      this.updateMouseCoords(e);
    });
    window.addEventListener('pointermove', (e) => {
      if (this.input.mouseDown) this.updateMouseCoords(e);
    });
    window.addEventListener('pointerup', () => {
      this.input.mouseDown = false;
    });

    this.dom.btnStart.addEventListener('click', () => this.startNewRun());
    if (this.dom.btnInstall) {
      this.dom.btnInstall.addEventListener('click', async () => {
        if (this.deferredInstallPrompt) {
          this.deferredInstallPrompt.prompt();
          await this.deferredInstallPrompt.userChoice.catch(() => {});
          this.deferredInstallPrompt = null;
        } else if (this.dom.iosModal) {
          this.dom.iosModal.classList.remove('hidden');
        }
      });
    }
    if (this.dom.btnCloseIos && this.dom.iosModal) {
      this.dom.btnCloseIos.addEventListener('click', () => {
        this.dom.iosModal.classList.add('hidden');
      });
    }
    this.dom.btnResume.addEventListener('click', () => this.resumeGame());
    this.dom.btnRestartPause.addEventListener('click', () => this.startNewRun());
    this.dom.btnRestartOver.addEventListener('click', () => this.startNewRun());
    this.dom.btnMute.addEventListener('click', () => this.toggleMute());
    this.dom.btnCrt.addEventListener('click', () => this.toggleCrt());
    this.dom.btnPause.addEventListener('click', () => {
      if (this.state === 'PLAYING') this.pauseGame();
      else if (this.state === 'PAUSED') this.resumeGame();
    });

    this.dom.handleForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (this.submittingScore) return;
      const raw = (this.dom.handleInput.value || 'SRE').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
      const handle = (raw || 'SRE').padEnd(3, 'X');
      try { localStorage.setItem(HANDLE_KEY, handle); } catch {}

      this.submittingScore = true;
      if (this.dom.btnCommitScore) {
        this.dom.btnCommitScore.disabled = true;
        this.dom.btnCommitScore.textContent = 'SYNCING...';
      }
      try {
        await this.saveHighScore(handle);
        this.dom.handleForm.classList.add('hidden');
        this.renderLeaderboard();
      } finally {
        this.submittingScore = false;
        if (this.dom.btnCommitScore) {
          this.dom.btnCommitScore.disabled = false;
          this.dom.btnCommitScore.textContent = 'COMMIT LOG';
        }
      }
    });

    // Re-sync global leaderboard automatically when returning online or switching back from another device
    const resyncIfIdle = () => {
      if (this.state !== 'PLAYING') this.syncLeaderboard();
    };
    window.addEventListener('online', () => this.syncLeaderboard());
    window.addEventListener('focus', resyncIfIdle);
    window.addEventListener('pageshow', resyncIfIdle);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') resyncIfIdle();
    });
    for (const el of [this.dom.titleLbStatus, this.dom.goLbStatus]) {
      if (!el) continue;
      el.style.cursor = 'pointer';
      el.title = 'Tap to refresh global leaderboard';
      el.addEventListener('click', () => this.syncLeaderboard());
    }

    // Slide-across multi-touch D-Pad (Left / Slide / Right with seamless thumb roll!)
    this.bindSlideDpad();

    // Multi-touch Action Deck (supports simultaneous Jump + Fire + Dash + Move!)
    this.bindTouchButton(
      'touch-jump',
      () => {
        this.haptic(10);
        if (this.state === 'PLAYING') {
          this.player.requestJump();
          this.input.up = true;
        }
        // Feed mobile Konami (JUMP maps to 'up' early, or 'a' at final step)
        this.checkKonamiInput(this.konamiProgress === 9 ? 'KeyA' : 'ArrowUp');
      },
      () => {
        this.input.up = false;
        this.player.cutJump();
      }
    );
    this.bindTouchButton(
      'touch-fire',
      () => {
        this.input.shoot = true;
        this.checkKonamiInput('KeyB');
      },
      () => {
        this.input.shoot = false;
      }
    );
    this.bindTouchButton(
      'touch-auto',
      () => {
        this.autoFire = !this.autoFire;
        this.haptic(8);
        if (this.dom.touchAuto) {
          this.dom.touchAuto.classList.toggle('auto-on', this.autoFire);
          this.dom.touchAuto.textContent = this.autoFire ? 'AUTO✓' : 'AUTO';
        }
      },
      () => {}
    );
    this.bindTouchButton(
      'touch-mod',
      () => {
        this.haptic(8);
        this.cycleWeapon();
      },
      () => {}
    );
    this.bindTouchButton(
      'touch-dash',
      () => {
        this.haptic(14);
        if (this.state === 'PLAYING') {
          const dir = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
          this.player.triggerDash(dir, this.sound, this.particles);
          this.tryInteractRack();
        }
      },
      () => {}
    );
  }

  bindSlideDpad() {
    const dpad = document.getElementById('touch-dpad');
    const bLeft = document.getElementById('touch-left');
    const bSlide = document.getElementById('touch-slide');
    const bRight = document.getElementById('touch-right');
    if (!dpad || !bLeft || !bSlide || !bRight) return;

    let lastZone = null;
    const applyZone = (clientX) => {
      const rect = dpad.getBoundingClientRect();
      const rel = (clientX - rect.left) / Math.max(1, rect.width);
      const zone = rel < 0.36 ? 'left' : rel > 0.64 ? 'right' : 'down';

      this.input.left = zone === 'left';
      this.input.down = zone === 'down';
      this.input.right = zone === 'right';

      bLeft.classList.toggle('active', zone === 'left');
      bSlide.classList.toggle('active', zone === 'down');
      bRight.classList.toggle('active', zone === 'right');

      if (zone !== lastZone) {
        lastZone = zone;
        this.haptic(6);
        this.checkKonamiInput(zone === 'left' ? 'ArrowLeft' : zone === 'right' ? 'ArrowRight' : 'ArrowDown');
      }
    };

    const clearDpad = () => {
      this.dpadPointerId = null;
      lastZone = null;
      this.input.left = false;
      this.input.down = false;
      this.input.right = false;
      bLeft.classList.remove('active');
      bSlide.classList.remove('active');
      bRight.classList.remove('active');
    };

    dpad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.sound.init();
      this.dpadPointerId = e.pointerId;
      try { dpad.setPointerCapture(e.pointerId); } catch {}
      applyZone(e.clientX);
    });
    dpad.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.dpadPointerId) return;
      e.preventDefault();
      applyZone(e.clientX);
    });
    dpad.addEventListener('pointerup', (e) => {
      if (e.pointerId !== this.dpadPointerId) return;
      e.preventDefault();
      clearDpad();
    });
    dpad.addEventListener('pointercancel', (e) => {
      if (e.pointerId !== this.dpadPointerId) return;
      clearDpad();
    });
  }

  bindTouchButton(id, onDown, onUp) {
    const el = document.getElementById(id);
    if (!el) return;
    let activePointer = null;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.sound.init();
      activePointer = e.pointerId;
      try { el.setPointerCapture(e.pointerId); } catch {}
      el.classList.add('active');
      onDown();
    });
    const release = (e) => {
      if (activePointer !== null && e.pointerId !== activePointer) return;
      e.preventDefault();
      activePointer = null;
      el.classList.remove('active');
      onUp();
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
  }

  updateMouseCoords(e) {
    const rect = this.canvas.getBoundingClientRect();
    this.input.mouseX = ((e.clientX - rect.left) / rect.width) * GAME_WIDTH;
    this.input.mouseY = ((e.clientY - rect.top) / rect.height) * GAME_HEIGHT;
  }

  toggleMute() {
    this.sound.init();
    const muted = this.sound.toggleMute();
    this.dom.btnMute.textContent = muted ? 'SFX: OFF' : 'SFX: ON';
    this.dom.btnMute.classList.toggle('muted', muted);
  }

  toggleCrt() {
    this.renderer.crtEnabled = !this.renderer.crtEnabled;
    this.dom.btnCrt.textContent = this.renderer.crtEnabled ? 'CRT: ON' : 'CRT: OFF';
  }

  get currentSector() {
    return SECTORS[Math.min(this.sectorIndex, LOOP_BOSS_COUNT - 1)];
  }

  get difficultyTier() {
    return Math.max(0, this.loopCount - 1);
  }

  get leaderboardSectorCode() {
    const sec = this.currentSector;
    return this.loopCount > 1 ? `L${Math.min(99, this.loopCount)}-S${sec.id}` : sec.code;
  }

  startNewRun() {
    this.sound.init();
    this.state = 'PLAYING';
    this.cameraX = 0;
    this.distance = 0;
    this.score = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.racksFixed = 0;
    this.enemiesKilled = 0;
    this.sectorIndex = 0;
    this.loopCount = 1;
    this.nextBossDist = SECTORS[0].bossDist;
    this.ramCollected = 0;
    this.nextRamBossAt = 8;
    this.ramBossPending = false;
    this.ramBossDelay = 0;
    this.bossesDefeated = 0;
    this.shakeTimer = 0;
    this.bossIntroTimer = 0;
    this.loopBannerTimer = 0;
    this.matrixTimer = 0;
    this.matrixGlitchFlash = 0;
    this.hitStop = 0;

    this.player = new Player(120, GROUND_Y - 46);
    if (this.godModeEnabled) {
      this.player.godMode = true;
      this.player.hasShield = true;
      this.player.modLevels = { ping: 3, syn: 3, trace: 3, ddos: 3 };
    }

    this.enemies = [];
    this.projectiles = [];
    this.pickups = [];
    this.particles = [];
    this.floatingTexts = [];
    this.boss = null;
    this.level.reset();

    this.input.left = false;
    this.input.right = false;
    this.input.up = false;
    this.input.down = false;
    this.input.shoot = false;
    this.input.mouseDown = false;

    this.dom.titleModal.classList.add('hidden');
    this.dom.pauseModal.classList.add('hidden');
    this.dom.gameoverModal.classList.add('hidden');
    this.dom.handleForm.classList.remove('hidden');

    this.sound.startMusic(false);
    this.logSys(this.godModeEnabled ? SYSLOG_QUIPS.godModeOn : pick(SYSLOG_QUIPS.start));
    this.spawnFloatingText(
      this.player.centerX,
      this.player.y - 12,
      this.godModeEnabled ? 'UID=0 GODMODE!' : 'UPTIME: 99.999%',
      this.godModeEnabled ? COLORS.gold : COLORS.cyan,
      14
    );
    this.updateHud();
  }

  pauseGame() {
    this.state = 'PAUSED';
    this.otterCodeBuffer = '';
    this.sound.stopMusic();
    this.dom.pauseModal.classList.remove('hidden');
  }

  resumeGame() {
    this.state = 'PLAYING';
    this.otterCodeBuffer = '';
    this.lastFrame = performance.now();
    this.dom.pauseModal.classList.add('hidden');
    this.sound.startMusic(Boolean(this.boss));
  }

  triggerGameOver() {
    this.state = 'GAMEOVER';
    this.sound.stopMusic();
    this.sound.sfxGameOver();
    this.logSys('CRIT  sev1: ALL NODES DOWN — post-mortem scheduled for Monday 08:00');

    this.lastSubmittedId = null;
    this.dom.goScore.textContent = this.score.toLocaleString();
    this.dom.goDist.textContent = `${Math.floor(this.distance)}m`;
    this.dom.goRacks.textContent = String(this.racksFixed);
    this.dom.goSector.textContent = this.leaderboardSectorCode;
    let savedHandle = '';
    try { savedHandle = localStorage.getItem(HANDLE_KEY) || ''; } catch {}
    this.dom.handleInput.value = savedHandle;
    if (this.score > 0) {
      this.dom.handleForm.classList.remove('hidden');
    } else {
      this.dom.handleForm.classList.add('hidden');
    }
    this.renderLeaderboard();
    this.dom.gameoverModal.classList.remove('hidden');
    this.syncLeaderboard();
    if (this.score > 0) {
      setTimeout(() => this.dom.handleInput.focus(), 80);
    }
  }

  logSys(message) {
    const now = new Date();
    const ts = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    if (this.dom.syslogText) {
      this.dom.syslogText.textContent = `[${ts}] ${message}`;
    }
  }

  addShake(intensity, duration = 0.22) {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  spawnFloatingText(x, y, text, color = COLORS.cyan, size = 12) {
    this.floatingTexts.push(new FloatingText(x, y, text, color, size));
  }

  spawnExplosion(x, y, color, count = 14) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 210;
      this.particles.push(new Particle(
        x,
        y,
        Math.cos(a) * spd,
        Math.sin(a) * spd - 45,
        color,
        0.3 + Math.random() * 0.3,
        2.5 + Math.random() * 2.5
      ));
    }
  }

  addScore(points) {
    const matrixMult = this.matrixTimer > 0 ? 2 : 1;
    const gained = Math.round(points * this.combo * matrixMult);
    this.score += gained;
    return gained;
  }

  bumpCombo() {
    this.combo = Math.min(8, +(this.combo + 0.5).toFixed(1));
    this.comboTimer = 4.2;
  }

  firePlayerWeapon() {
    const p = this.player;
    const modId = p.activeWeapon;
    const modMeta = WEAPON_MODS.find(m => m.id === modId) || WEAPON_MODS[0];
    const lvl = Math.max(1, p.modLevels[modId] || 1);

    let cd = modMeta.cooldown * (1 - (lvl - 1) * 0.12);
    if (p.isOverclocked) cd *= 0.6;
    if (p.isSudo) cd *= 0.72;
    if (p.otterSlowTimer > 0 && !p.godMode) cd *= 2.35;
    p.fireCooldown = Math.max(0.065, cd);
    p.muzzleFlash = 0.06;

    const muzzleX = p.facing === 1 ? p.x + p.w + 4 : p.x - 16;
    const muzzleY = p.sliding ? p.y + 8 : p.y + 18;

    let aimAngle = p.facing === 1 ? 0 : Math.PI;
    if (this.input.mouseDown && this.input.mouseX !== null) {
      const worldMouseX = this.cameraX + this.input.mouseX;
      const dx = worldMouseX - p.centerX;
      const dy = this.input.mouseY - muzzleY;
      p.facing = dx >= 0 ? 1 : -1;
      aimAngle = Math.atan2(dy, dx);
    }

    const dmgBoost = p.isSudo ? 1.5 : 1;

    if (modId === 'ping') {
      const spd = PHYSICS.BULLET_SPEED + (lvl - 1) * 70;
      const col = p.isSudo ? COLORS.emerald : p.isOverclocked ? COLORS.amber : COLORS.cyan;
      const lbl = p.isSudo ? 'SUDO' : lvl >= 3 ? 'PING!' : 'PING';
      if (lvl === 1 && !p.isSudo) {
        this.projectiles.push(new Projectile(muzzleX, muzzleY, Math.cos(aimAngle) * spd, Math.sin(aimAngle) * spd, true, lbl, col, 1 * dmgBoost));
      } else {
        // Twin parallel ICMP bolts for MK-II / MK-III / SUDO!
        const perpX = -Math.sin(aimAngle) * 5;
        const perpY = Math.cos(aimAngle) * 5;
        this.projectiles.push(new Projectile(muzzleX + perpX, muzzleY + perpY, Math.cos(aimAngle) * spd, Math.sin(aimAngle) * spd, true, lbl, col, (lvl >= 3 ? 1.3 : 1) * dmgBoost));
        this.projectiles.push(new Projectile(muzzleX - perpX, muzzleY - perpY, Math.cos(aimAngle) * spd, Math.sin(aimAngle) * spd, true, lbl, col, (lvl >= 3 ? 1.3 : 1) * dmgBoost));
      }
      this.sound.sfxShoot(p.isSudo ? 'sudo' : 'ping');
    } else if (modId === 'syn') {
      // SYN-FLOOD Spread Shotgun (3 / 4 / 5 bolts)
      const count = 2 + lvl + (p.isSudo ? 1 : 0);
      const spread = 0.24 + lvl * 0.06;
      const spd = 710;
      for (let i = 0; i < count; i++) {
        const off = (i / (count - 1) - 0.5) * spread;
        const a = aimAngle + off;
        this.projectiles.push(new Projectile(
          muzzleX,
          muzzleY,
          Math.cos(a) * spd,
          Math.sin(a) * spd,
          true,
          'SYN',
          COLORS.emerald,
          1 * dmgBoost,
          { life: 0.72 }
        ));
      }
      this.sound.sfxShoot('syn');
    } else if (modId === 'trace') {
      // TRACEROUTE Piercing High-Velocity Rail Beam
      const spd = 1120;
      const railDmg = (2.1 + (lvl - 1) * 0.85) * dmgBoost;
      this.projectiles.push(new Projectile(
        muzzleX,
        muzzleY - 1,
        Math.cos(aimAngle) * spd,
        Math.sin(aimAngle) * spd,
        true,
        `HOP+${lvl}`,
        COLORS.amber,
        railDmg,
        { kind: 'rail', pierce: 2 + lvl, w: 40 + lvl * 6, h: 6 }
      ));
      this.addShake(2.5, 0.08);
      this.sound.sfxShoot('trace');
    } else if (modId === 'ddos') {
      // DDoS BOUNCER Ricochet UDP Mortar with AoE Splash
      const count = lvl >= 2 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const spd = 480 + i * 95;
        const launchAngle = aimAngle - 0.28 - i * 0.1;
        this.projectiles.push(new Projectile(
          muzzleX,
          muzzleY - 4,
          Math.cos(launchAngle) * spd,
          Math.sin(launchAngle) * spd - 90,
          true,
          'UDP53',
          COLORS.orange,
          (1.6 + lvl * 0.55) * dmgBoost,
          { kind: 'mortar', gravity: 960, bounces: 3, aoe: 58 + lvl * 14, life: 2.5 }
        ));
      }
      this.sound.sfxShoot('ddos');
    }
  }

  detonateMortar(pr) {
    const cx = pr.x + pr.w * 0.5;
    const cy = pr.y + pr.h * 0.5;
    const rad = pr.aoe || 64;
    this.sound.sfxMortarBlast();
    this.addShake(5, 0.14);
    this.spawnExplosion(cx, cy, COLORS.orange, 18);
    this.spawnExplosion(cx, cy, COLORS.amber, 10);

    for (const e of this.enemies) {
      if (e.dead || pr.hitIds.has(e.id)) continue;
      if (Math.hypot(e.x + e.w * 0.5 - cx, e.y + e.h * 0.5 - cy) <= rad + 18) {
        pr.hitIds.add(e.id);
        this.hitEnemy(e, pr.damage);
      }
    }
    for (const r of this.level.racks503) {
      if (r.fixed || pr.hitIds.has(r.x)) continue;
      if (Math.hypot(r.x + r.w * 0.5 - cx, r.y + r.h * 0.5 - cy) <= rad + 22) {
        pr.hitIds.add(r.x);
        r.hp -= pr.damage;
        if (r.hp <= 0) this.fixRack(r);
      }
    }
    if (this.boss && !this.boss.dead && this.boss.entered && !pr.hitIds.has(this.boss.id)) {
      if (Math.hypot(this.boss.x + this.boss.w * 0.5 - cx, this.boss.y + this.boss.h * 0.5 - cy) <= rad + 65) {
        pr.hitIds.add(this.boss.id);
        this.damageBoss(pr.damage);
      }
    }
  }

  damageBoss(dmg) {
    if (!this.boss || this.boss.dead) return;
    this.boss.hp -= dmg;
    this.boss.hitFlash = 0.08;
    this.sound.sfxEnemyHit();
    if (this.boss.hp <= 0) {
      this.handleBossDefeated();
    }
  }

  tryInteractRack() {
    for (const r of this.level.racks503) {
      if (r.fixed) continue;
      const dist = Math.hypot(this.player.centerX - (r.x + r.w * 0.5), this.player.centerY - (r.y + r.h * 0.5));
      if (dist < 78) {
        this.fixRack(r);
        return;
      }
    }
  }

  fixRack(r) {
    if (r.fixed) return;
    r.fixed = true;
    this.racksFixed++;
    this.bumpCombo();
    const pts = this.addScore(500);
    this.player.integrity = Math.min(this.player.maxIntegrity, this.player.integrity + 10);
    this.sound.sfxRackFixed();
    this.spawnExplosion(r.x + r.w * 0.5, r.y + r.h * 0.4, COLORS.emerald, 18);
    this.spawnFloatingText(r.x + r.w * 0.5, r.y - 12, `200 OK +${pts}`, COLORS.emerald, 14);
    this.logSys(pick(SYSLOG_QUIPS.rackFixed));

    // Pop a guaranteed Weapon Mod crate or rare powerup from fixed 503 racks!
    const dropMod = Math.random() < 0.6;
    this.pickups.push(
      dropMod
        ? new Pickup('mod', r.x + 14, r.y - 34, this.level.randomModId())
        : this.level.makePickup(r.x + 14, r.y - 34, true)
    );
  }

  damagePlayer(amount, sourceText = 'SEGFAULT!') {
    const scaledAmount = Math.round(amount * (1 + Math.min(0.5, this.difficultyTier * 0.12)));
    const res = this.player.damage(scaledAmount);
    if (res === 'god') {
      // Cheeky UID=0 block feedback without taking any damage!
      if (Math.random() < 0.25) {
        this.spawnFloatingText(this.player.centerX, this.player.y - 12, 'UID=0 IMMUNE', COLORS.gold, 11);
      }
      return res;
    }
    if (res === 'immune') return res;
    if (res === 'shield') {
      this.sound.sfxShieldBreak();
      this.addShake(6, 0.2);
      this.spawnExplosion(this.player.centerX, this.player.centerY, '#60a5fa', 16);
      this.spawnFloatingText(this.player.centerX, this.player.y - 10, 'FIREWALL BLOCKED!', '#60a5fa', 13);
      this.logSys('INFO  sec: Air-Gapped Firewall absorbed malicious payload');
      return res;
    }

    this.combo = 1;
    this.comboTimer = 0;
    this.sound.sfxPlayerHit();
    this.addShake(9, 0.28);
    this.hitStop = 0.045;
    this.spawnExplosion(this.player.centerX, this.player.centerY, COLORS.crimson, 16);
    this.spawnFloatingText(this.player.centerX, this.player.y - 10, sourceText, COLORS.crimson, 14);
    this.logSys(pick(SYSLOG_QUIPS.hit));

    if (this.player.integrity <= 0) {
      this.triggerGameOver();
    }
    return res;
  }

  collectPickup(pk) {
    pk.collected = true;

    if (pk.type === 'mod') {
      const modId = pk.modId || this.level.randomModId();
      const meta = WEAPON_MODS.find(m => m.id === modId) || WEAPON_MODS[1];
      const cur = this.player.modLevels[modId] || 0;
      this.sound.sfxModUnlock();
      if (cur < 3) {
        this.player.modLevels[modId] = cur + 1;
        this.player.activeWeapon = modId;
        const label = cur === 0 ? `UNLOCKED ${meta.name}!` : `${meta.name} MK-${romanTier(cur + 1)}!`;
        this.spawnFloatingText(pk.x + 14, pk.y - 8, label, meta.color, 14);
        this.logSys(`OK    armory: ${meta.name} MK-${romanTier(cur + 1)} equipped (${meta.desc})`);
      } else {
        const pts = this.addScore(1337);
        this.spawnFloatingText(pk.x + 14, pk.y - 8, `${meta.short} MAX +${pts}`, meta.color, 13);
        this.logSys(SYSLOG_QUIPS.powerup.mod);
      }
      this.spawnExplosion(pk.x + 14, pk.y + 14, meta.color, 16);
      this.updateHud();
      return;
    }

    if (pk.type === 'matrix') {
      this.matrixTimer = 10.5;
      this.matrixGlitchFlash = 0.55;
      this.sound.sfxMatrixGlitch();
      this.addShake(7, 0.25);
      this.bumpCombo();
      this.logSys(SYSLOG_QUIPS.powerup.matrix);
      this.spawnExplosion(pk.x + 14, pk.y + 14, '#00ff66', 24);
      this.spawnFloatingText(this.player.centerX, this.player.y - 24, 'GLITCH IN THE MATRIX! (10s)', '#00ff66', 16);
      this.updateHud();
      return;
    }

    const isSpecial = pk.type === 'sudo' || pk.type === 'shield';
    this.sound.sfxPickup(isSpecial);
    this.logSys(SYSLOG_QUIPS.powerup[pk.type]);

    if (pk.type === 'coffee') {
      this.player.coffeeTimer = 8.5;
      this.spawnFloatingText(pk.x + 13, pk.y - 6, 'OVERCLOCK 200%!', COLORS.amber, 13);
      this.spawnExplosion(pk.x + 13, pk.y + 13, COLORS.amber, 12);
    } else if (pk.type === 'coolant') {
      this.player.integrity = Math.min(this.player.maxIntegrity, this.player.integrity + 25);
      this.spawnFloatingText(pk.x + 13, pk.y - 6, '+25% SLA COOLANT', COLORS.cyan, 13);
      this.spawnExplosion(pk.x + 13, pk.y + 13, COLORS.cyan, 12);
    } else if (pk.type === 'ram') {
      const pts = this.addScore(1337);
      this.bumpCombo();
      this.ramCollected++;
      this.spawnFloatingText(pk.x + 13, pk.y - 6, `+${pts} ECC RAM`, COLORS.emerald, 13);
      this.spawnExplosion(pk.x + 13, pk.y + 13, COLORS.emerald, 10);
      if (this.ramCollected >= this.nextRamBossAt) {
        this.nextRamBossAt += 10;
        this.ramBossPending = true;
        this.ramBossDelay = 0.65;
        if (!this.boss) {
          this.spawnFloatingText(this.player.centerX, this.player.y - 26, 'ECC HOARD DETECTED!', COLORS.gold, 14);
        }
      }
    } else if (pk.type === 'shield') {
      this.player.hasShield = true;
      this.spawnFloatingText(pk.x + 13, pk.y - 6, 'FIREWALL ONLINE', '#60a5fa', 13);
      this.spawnExplosion(pk.x + 13, pk.y + 13, '#60a5fa', 14);
    } else if (pk.type === 'sudo') {
      this.player.sudoTimer = 6.5;
      this.spawnFloatingText(pk.x + 13, pk.y - 6, 'SUDO ROOT SHELL!', COLORS.emerald, 15);
      this.spawnExplosion(pk.x + 13, pk.y + 13, COLORS.emerald, 20);
    }
  }

  spawnBossForCurrentSector() {
    const sec = this.currentSector;
    const bossType = sec.bossType;
    this.level.prepareBossArena(this.cameraX);
    this.boss = new Boss(bossType, this.cameraX, this.difficultyTier);
    this.bossIntroTimer = 2.6;
    this.sound.sfxBossAlarm();
    this.sound.startMusic(true);
    const loopTag = this.loopCount > 1 ? ` [LOOP ${this.loopCount}]` : '';
    this.logSys(`${SYSLOG_QUIPS.bossSpawn[bossType]}${loopTag}`);
  }

  spawnBonusBoss(bossType) {
    this.level.prepareBossArena(this.cameraX);
    this.boss = new Boss(bossType, this.cameraX, this.difficultyTier);
    this.bossIntroTimer = 2.8;
    this.sound.sfxBossAlarm();
    this.sound.startMusic(true);
    this.logSys(SYSLOG_QUIPS.bossSpawn[bossType]);
  }

  handleBossDefeated() {
    const b = this.boss;
    b.dead = true;
    this.bossesDefeated++;
    this.sound.sfxBossDefeat();
    this.addShake(14, 0.5);
    this.spawnExplosion(b.x + b.w * 0.5, b.y + b.h * 0.5, b.isBonus ? COLORS.emerald : COLORS.amber, 40);
    this.spawnExplosion(b.x + b.w * 0.5, b.y + b.h * 0.5, b.isBonus ? COLORS.gold : COLORS.cyan, 30);

    const baseBonus = b.isBonus ? 40960 : 31337;
    const bossBonus = Math.round(baseBonus * (1 + this.difficultyTier * 0.5));
    const pts = this.addScore(bossBonus);
    this.spawnFloatingText(
      b.x + b.w * 0.5,
      b.y + 20,
      b.isBonus ? `RAM RECLAIMED! +${pts}` : `PATCHED! +${pts}`,
      COLORS.emerald,
      18
    );
    this.logSys(SYSLOG_QUIPS.bossDefeat[b.type]);

    this.player.integrity = Math.min(this.player.maxIntegrity, this.player.integrity + (b.isBonus ? 40 : 35));
    this.pickups.push(new Pickup('coolant', this.cameraX + GAME_WIDTH * 0.56, 310));
    this.pickups.push(new Pickup('mod', this.cameraX + GAME_WIDTH * 0.68, 310, this.level.randomModId()));
    if (b.isBonus) {
      this.pickups.push(new Pickup(this.player.hasShield ? 'sudo' : 'shield', this.cameraX + GAME_WIDTH * 0.78, 310));
    }

    this.boss = null;
    this.level.resumeAfterBoss(this.cameraX + GAME_WIDTH);

    if (b.isBonus) {
      // Bonus ambush boss cleared — give breathing room before the current sector's boss
      this.nextBossDist = Math.max(this.nextBossDist, this.distance + 420);
      this.spawnFloatingText(this.player.centerX, this.player.y - 26, 'BONUS BOSS CLEARED!', COLORS.gold, 15);
    } else if (this.sectorIndex < LOOP_BOSS_COUNT - 1) {
      this.sectorIndex++;
      const nextSec = this.currentSector;
      const loopSpan = Math.max(850, 1100 - this.difficultyTier * 45);
      this.nextBossDist = this.loopCount === 1
        ? Math.max(this.distance + 450, nextSec.bossDist)
        : this.distance + loopSpan;
      const label = this.loopCount > 1 ? `ENTERING ${nextSec.code} [L${this.loopCount}]` : `ENTERING ${nextSec.code}`;
      this.spawnFloatingText(this.player.centerX, this.player.y - 26, label, nextSec.accent, 15);
    } else {
      // Passed all 5 bosses! Restart the boss roster from SEC-01 at progressively harder difficulty.
      this.loopCount++;
      this.sectorIndex = 0;
      const loopSpan = Math.max(850, 1100 - this.difficultyTier * 45);
      this.nextBossDist = this.distance + loopSpan;
      this.loopBannerTimer = 3.4;
      this.sound.sfxModUnlock();
      this.spawnFloatingText(
        this.player.centerX,
        this.player.y - 30,
        `LOOP ${this.loopCount} // OVERCLOCKED!`,
        COLORS.gold,
        17
      );
      this.logSys(
        `CRIT  overclock: ALL 5 BOSSES CLEARED! Restarting gauntlet at LOOP ${this.loopCount} — enemies & bosses escalated!`
      );
    }

    // Guaranteed Glitch in the Matrix token after every 2 bosses defeated!
    if (this.bossesDefeated > 0 && this.bossesDefeated % 2 === 0) {
      this.pickups.push(new Pickup('matrix', this.cameraX + GAME_WIDTH * 0.44, 295));
      this.spawnFloatingText(this.cameraX + GAME_WIDTH * 0.44 + 14, 276, 'GLITCH TOKEN DETECTED!', '#00ff66', 13);
    }

    this.sound.startMusic(false);
  }

  update(dt) {
    this.time += dt;

    if (this.godBannerTimer > 0) {
      this.godBannerTimer = Math.max(0, this.godBannerTimer - dt);
    }
    if (this.loopBannerTimer > 0) {
      this.loopBannerTimer = Math.max(0, this.loopBannerTimer - dt);
    }

    if (this.state === 'TITLE') {
      this.cameraX += 58 * dt;
      this.level.ensureBgRacks(this.cameraX + 1400);
      this.level.bgRacks = this.level.bgRacks.filter(r => r.x + r.w > this.cameraX - 400);
      return;
    }
    if (this.state !== 'PLAYING') return;

    if (this.hitStop > 0) {
      this.hitStop -= dt;
      return;
    }

    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.bossIntroTimer > 0) this.bossIntroTimer = Math.max(0, this.bossIntroTimer - dt);
    if (this.matrixTimer > 0) this.matrixTimer = Math.max(0, this.matrixTimer - dt);
    if (this.matrixGlitchFlash > 0) this.matrixGlitchFlash = Math.max(0, this.matrixGlitchFlash - dt);

    // Neo bullet-time during Glitch in the Matrix: enemies & enemy shots run at 0.65x while you stay full speed!
    const enemyDt = this.matrixTimer > 0 ? dt * 0.65 : dt;

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 1;
    }

    this.ambientLogTimer -= dt;
    if (this.ambientLogTimer <= 0) {
      this.ambientLogTimer = 11 + Math.random() * 7;
      this.logSys(pick(SYSLOG_QUIPS.ambient));
    }

    const sec = this.currentSector;
    if (!this.boss) {
      const loopSpeedMult = 1 + Math.min(0.45, this.difficultyTier * 0.12);
      let scroll = sec.scrollSpeed * loopSpeedMult;
      const leadX = this.cameraX + GAME_WIDTH * 0.46;
      if (this.player.x > leadX) {
        scroll += (this.player.x - leadX) * 2.6;
      }
      this.cameraX += scroll * dt;
      this.distance = this.cameraX / 12;

      if (this.ramBossPending) {
        this.ramBossDelay -= dt;
        if (this.ramBossDelay <= 0) {
          this.ramBossPending = false;
          this.spawnBonusBoss('ramaltman');
        }
      } else if (this.distance >= this.nextBossDist) {
        this.spawnBossForCurrentSector();
      }
    }

    this.level.update(this.cameraX, sec.id, this.enemies, this.pickups, {
      tier: this.difficultyTier,
      otterEnabled: this.otterModeEnabled,
      bossesDefeated: this.bossesDefeated,
    });

    this.player.update(
      dt,
      this.input,
      this.level.platforms,
      this.level.gaps,
      this.cameraX,
      GAME_WIDTH,
      this.sound,
      this.particles
    );

    if (this.player.y > GAME_HEIGHT - 16) {
      this.player.y = GROUND_Y - 80;
      this.player.vy = -540;
      this.player.jumpsLeft = this.player.godMode ? 3 : 1;
      if (!this.player.godMode) {
        this.logSys(pick(SYSLOG_QUIPS.pit));
        this.damagePlayer(15, 'SUBFLOOR ZAP!');
      } else {
        this.spawnFloatingText(this.player.centerX, this.player.y - 10, 'UID=0 LEVITATE', COLORS.gold, 12);
      }
    }

    if ((this.input.shoot || this.input.mouseDown || this.autoFire) && this.player.fireCooldown <= 0) {
      this.firePlayerWeapon();
    }

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.update(dt);
      if (overlaps(this.player, pk, 0)) {
        this.collectPickup(pk);
      }
      if (pk.collected || pk.x + pk.w < this.cameraX - 160) {
        this.pickups.splice(i, 1);
      }
    }

    // Update Projectiles & Collisions (including piercing rail, bouncing AoE mortar, shootable missiles!)
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.update(pr.fromPlayer ? dt : enemyDt, this.player, this.level.platforms);

      if (pr.x < this.cameraX - 90 || pr.x > this.cameraX + GAME_WIDTH + 140 || pr.y < -60 || pr.y > GAME_HEIGHT + 60) {
        pr.dead = true;
      }

      if (!pr.dead && pr.fromPlayer) {
        // Shoot down homing enemy missiles!
        for (const other of this.projectiles) {
          if (!other.dead && !other.fromPlayer && other.shootable && overlaps(pr, other, 0)) {
            other.dead = true;
            const pts = this.addScore(150);
            this.sound.sfxEnemyKill();
            this.spawnExplosion(other.x + 8, other.y + 6, COLORS.gold, 10);
            this.spawnFloatingText(other.x, other.y - 8, `SCALED DOWN +${pts}`, COLORS.gold, 11);
            if (pr.pierce > 0) pr.pierce--;
            else pr.dead = true;
            break;
          }
        }

        // Hit interactive 503 racks
        if (!pr.dead) {
          for (const r of this.level.racks503) {
            if (!r.fixed && !pr.hitIds.has(r.x) && overlaps(pr, r, 0)) {
              pr.hitIds.add(r.x);
              r.hp -= pr.damage;
              this.sound.sfxEnemyHit();
              this.spawnExplosion(pr.x, pr.y, COLORS.amber, 5);
              if (r.hp <= 0) this.fixRack(r);
              if (pr.aoe > 0) {
                this.detonateMortar(pr);
                pr.dead = true;
                break;
              }
              if (pr.pierce > 0) pr.pierce--;
              else {
                pr.dead = true;
                break;
              }
            }
          }
        }

        // Hit enemies
        if (!pr.dead) {
          for (const e of this.enemies) {
            if (!e.dead && !pr.hitIds.has(e.id) && overlaps(pr, e, 1)) {
              pr.hitIds.add(e.id);
              this.hitEnemy(e, pr.damage);
              if (pr.aoe > 0) {
                this.detonateMortar(pr);
                pr.dead = true;
                break;
              }
              if (pr.pierce > 0) {
                pr.pierce--;
              } else {
                pr.dead = true;
                break;
              }
            }
          }
        }

        // Hit boss
        if (!pr.dead && this.boss && !this.boss.dead && this.boss.entered && !pr.hitIds.has(this.boss.id) && overlaps(pr, this.boss, 4)) {
          pr.hitIds.add(this.boss.id);
          this.spawnExplosion(pr.x, pr.y, pr.color, 6);
          if (pr.aoe > 0) {
            this.detonateMortar(pr);
            pr.dead = true;
          } else {
            this.damageBoss(pr.damage);
            if (pr.pierce > 0) pr.pierce--;
            else pr.dead = true;
          }
        }
      } else if (!pr.dead && !pr.fromPlayer) {
        if (overlaps(pr, this.player, 4)) {
          pr.dead = true;
          const hitTxt =
            pr.kind === 'ramstick'
              ? 'RAM SLAMMED!'
              : pr.label === '$$$'
              ? 'EGRESS TAX!'
              : pr.label === 'RST'
              ? 'TCP RST!'
              : 'PACKET LOSS!';
          this.damagePlayer(18, hitTxt);
        }
      }

      if (pr.dead) this.projectiles.splice(i, 1);
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.update(enemyDt, this.player, this.projectiles, this.level.gaps);

      if (!e.dead && overlaps(this.player, e, 5)) {
        if (this.player.dashing || this.player.isSudo || this.player.godMode) {
          this.hitEnemy(e, 5);
          this.hitStop = 0.03;
          this.addShake(5, 0.14);
        } else if (e.type === 'otter') {
          const hitRes = this.damagePlayer(12, 'OTTER CHOMP!');
          if (hitRes === 'hit') {
            this.player.otterSlowTimer = 5.5;
            this.sound.sfxOtterChomp();
            this.spawnFloatingText(this.player.centerX, this.player.y - 26, 'FIRE RATE -55%!', COLORS.amber, 13);
            this.logSys(pick(SYSLOG_QUIPS.otterHit));
          }
        } else {
          this.damagePlayer(20, e.type === 'intern' ? 'FORCE PUSHED!' : 'SEGFAULT!');
        }
      }

      if (e.dead || e.x + e.w < this.cameraX - 240) {
        this.enemies.splice(i, 1);
      }
    }

    for (const v of this.level.vents) {
      if (v.state === 'fire') {
        const flameBox = { x: v.x + 6, y: v.y - v.flameH + 14, w: v.w - 12, h: v.flameH - 14 };
        if (overlaps(this.player, flameBox, 4)) {
          this.damagePlayer(20, 'THERMAL THROTTLE!');
        }
      }
    }
    for (const c of this.level.cables) {
      const cableBox = { x: c.x + 6, y: 56, w: c.w - 12, h: c.bottomY - 56 };
      if (overlaps(this.player, cableBox, 4)) {
        this.damagePlayer(18, '480V ZAP!');
      }
    }

    if (this.boss && !this.boss.dead) {
      this.boss.update(enemyDt, this.player, this.projectiles, this.enemies, this.particles, this.sound, {
        otterEnabled: this.otterModeEnabled,
      });
      if (overlaps(this.player, this.boss, 8)) {
        const contactTxt =
          this.boss.type === 'ramaltman'
            ? 'RAM ALTMAN!'
            : this.boss.type === 'lvv'
            ? 'UNBADGED VENDOR!'
            : 'KERNEL PANIC!';
        this.damagePlayer(22, contactTxt);
      }
      if (this.boss.beamActive > 0) {
        const beamBox = { x: this.cameraX, y: this.boss.beamY - 14, w: this.boss.x - this.cameraX, h: 28 };
        if (overlaps(this.player, beamBox, 4)) {
          this.damagePlayer(22, this.boss.type === 'cloudbill' ? 'EGRESS LASER!' : 'NXDOMAIN BEAM!');
        }
      }
      // Active vertical 502 / Egress invoice slam columns
      for (const col of this.boss.columns) {
        if (col.active > 0) {
          const colBox = { x: col.x + 6, y: 56, w: col.w - 12, h: GROUND_Y - 56 };
          if (overlaps(this.player, colBox, 4)) {
            this.damagePlayer(20, col.label + '!');
          }
        }
      }
      // Active LVV Fiber-Optic Cable Whips (sample along sinusoidal whip lash curve!)
      if (this.boss.whips && this.boss.whips.length) {
        const handX = this.boss.x + 10;
        const handY = this.boss.y + this.boss.h * 0.48;
        for (const w of this.boss.whips) {
          if (w.active <= 0) continue;
          const tipX = Math.max(this.cameraX + 18, handX - w.reach);
          for (let s = 1; s <= 18; s++) {
            const t = s / 18;
            const wx = handX + (tipX - handX) * t;
            const baseY = handY + (w.curY - handY) * t;
            const wave = Math.sin(t * Math.PI * 3 - this.time * 32 + w.phase) * (14 * Math.sin(t * Math.PI));
            const wy = baseY + wave;
            const segBox = { x: wx - 9, y: wy - 9, w: 18, h: 18 };
            if (overlaps(this.player, segBox, 2)) {
              this.damagePlayer(20, 'FIBER WHIPPED!');
              break;
            }
          }
        }
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      this.particles[i].update(dt);
      if (this.particles[i].life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      this.floatingTexts[i].update(dt);
      if (this.floatingTexts[i].life <= 0) this.floatingTexts.splice(i, 1);
    }

    this.updateHud();
  }

  hitEnemy(e, dmg) {
    e.hp -= dmg;
    e.hitFlash = 0.1;
    if (e.hp > 0) {
      this.sound.sfxEnemyHit();
      this.spawnExplosion(e.x + e.w * 0.5, e.y + e.h * 0.5, COLORS.cyan, 5);
      return;
    }

    e.dead = true;
    this.enemiesKilled++;
    this.bumpCombo();
    const pts = this.addScore(e.score);
    this.sound.sfxEnemyKill();

    const colorMap = {
      leak: COLORS.emerald,
      drone: COLORS.amber,
      fork: COLORS.crimson,
      miniFork: COLORS.crimson,
      intern: COLORS.orange,
      otter: COLORS.hazard,
    };
    const popColor = colorMap[e.type] || COLORS.cyan;
    this.spawnExplosion(e.x + e.w * 0.5, e.y + e.h * 0.5, popColor, 16);

    const tagMap = {
      leak: `FREED +${pts}`,
      drone: `DROPPED +${pts}`,
      fork: `REAPED +${pts}`,
      miniFork: `KILL -9 +${pts}`,
      intern: `PR REJECTED +${pts}`,
      otter: `OTTER SHUSHED +${pts}`,
    };
    this.spawnFloatingText(e.x + e.w * 0.5, e.y - 6, tagMap[e.type] || `+${pts}`, popColor, 12);

    if (e.type === 'fork' && dmg < 3) {
      this.enemies.push(new Enemy('miniFork', e.x - 8, e.y, { vx: -135, vy: -310, tier: this.difficultyTier }));
      this.enemies.push(new Enemy('miniFork', e.x + 10, e.y, { vx: 75, vy: -330, tier: this.difficultyTier }));
    }

    if (e.type === 'otter' || Math.random() < 0.42) {
      if (e.type === 'leak') this.logSys(pick(SYSLOG_QUIPS.killLeak));
      else if (e.type === 'drone') this.logSys(pick(SYSLOG_QUIPS.killDrone));
      else if (e.type === 'fork') this.logSys(pick(SYSLOG_QUIPS.killFork));
      else if (e.type === 'intern') this.logSys(pick(SYSLOG_QUIPS.killIntern));
      else if (e.type === 'otter') this.logSys(pick(SYSLOG_QUIPS.killOtter));
    }

    if (Math.random() < 0.24) {
      this.pickups.push(this.level.makePickup(e.x + 6, Math.min(GROUND_Y - 34, e.y), false));
    }
  }

  updateHud() {
    const p = this.player;
    const sec = this.currentSector;

    this.dom.slaVal.textContent = formatSLA(p.integrity, p.godMode);
    this.dom.slaBar.style.width = `${p.godMode ? 100 : Math.max(0, p.integrity)}%`;
    this.dom.slaBar.style.background = p.godMode
      ? COLORS.gold
      : p.integrity > 60
      ? COLORS.emerald
      : p.integrity > 30
      ? COLORS.amber
      : COLORS.crimson;

    this.dom.scoreVal.textContent = this.score.toLocaleString();
    this.dom.comboVal.textContent = `x${this.combo.toFixed(1)}`;
    this.dom.comboVal.classList.toggle('hot', this.combo >= 3);

    this.dom.sectorVal.textContent = this.loopCount > 1 ? `${sec.code} [L${this.loopCount}]` : sec.code;
    this.dom.distVal.textContent = `${Math.floor(this.distance)}m / ${Math.floor(this.nextBossDist)}m`;

    const dashReady = p.dashCooldown <= 0;
    const dashPct = dashReady ? 100 : Math.round((1 - p.dashCooldown / PHYSICS.DASH_COOLDOWN) * 100);
    this.dom.dashBar.style.width = `${Math.min(100, Math.max(0, dashPct))}%`;
    this.dom.dashLabel.textContent = dashReady ? 'kill -9 [READY]' : `kill -9 [${p.dashCooldown.toFixed(1)}s]`;

    // Render Weapon Mod selector slots
    if (this.dom.modsStrip) {
      this.dom.modsStrip.innerHTML = WEAPON_MODS.map((m) => {
        const lvl = p.modLevels[m.id] || 0;
        const active = p.activeWeapon === m.id;
        const cls = `mod-slot${active ? ' active' : ''}${lvl === 0 ? ' locked' : ''}`;
        const tier = lvl > 0 ? ` ${romanTier(lvl)}` : '';
        return `<button type="button" class="${cls}" data-mod="${m.id}" title="${m.name}: ${m.desc}" style="--mod-c:${m.color}"><span class="mod-k">${m.slot}</span><span>${m.short}${tier}</span></button>`;
      }).join('');
    }

    const buffs = [];
    if (this.loopCount > 1) buffs.push(`<span class="buff buff-loop">LOOP ${this.loopCount}</span>`);
    if (p.godMode) buffs.push('<span class="buff buff-god">UID=0 GOD</span>');
    if (this.matrixTimer > 0) buffs.push(`<span class="buff buff-matrix">MATRIX ${this.matrixTimer.toFixed(1)}s</span>`);
    if (p.hasShield) buffs.push('<span class="buff buff-fw">FIREWALL</span>');
    if (p.coffeeTimer > 0) buffs.push(`<span class="buff buff-mate">MATE ${p.coffeeTimer.toFixed(1)}s</span>`);
    if (p.otterSlowTimer > 0) buffs.push(`<span class="buff buff-otter">OTTER SLOW ${p.otterSlowTimer.toFixed(1)}s</span>`);
    if (p.isSudo) buffs.push(`<span class="buff buff-sudo">SUDO ${p.sudoTimer.toFixed(1)}s</span>`);
    this.dom.buffsWrap.innerHTML = buffs.join('');
  }

  loadHighScores() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [...DEFAULT_HIGHSCORES];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length ? parsed : [...DEFAULT_HIGHSCORES];
    } catch {
      return [...DEFAULT_HIGHSCORES];
    }
  }

  cacheHighScores(scores) {
    if (!Array.isArray(scores) || !scores.length) return;
    this.highScores = scores.slice(0, 8);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.highScores));
    } catch {
      // Ignore storage quota errors
    }
  }

  setLeaderboardStatus(mode) {
    this.leaderboardMode = mode;
    const label = mode === 'global' ? '● GLOBAL' : mode === 'syncing' ? 'SYNC...' : 'LOCAL';
    for (const el of [this.dom.titleLbStatus, this.dom.goLbStatus]) {
      if (!el) continue;
      el.textContent = label;
      el.className = `lb-status mono ${mode}`;
    }
  }

  async syncLeaderboard() {
    if (location.protocol === 'file:') {
      this.setLeaderboardStatus('local');
      return;
    }
    this.setLeaderboardStatus('syncing');
    await this.flushPendingScores();
    await this.fetchGlobalLeaderboard();
  }

  async fetchGlobalLeaderboard() {
    try {
      const res = await fetch(`${API_LEADERBOARD}?_t=${Date.now()}`, {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data && data.ok && Array.isArray(data.scores) && data.scores.length) {
        this.cacheHighScores(data.scores);
        this.setLeaderboardStatus('global');
        this.renderLeaderboard();
        return true;
      }
      throw new Error('Invalid leaderboard payload');
    } catch {
      this.setLeaderboardStatus('local');
      return false;
    }
  }

  queuePendingScore(entry) {
    try {
      const raw = localStorage.getItem(PENDING_SCORES_KEY);
      const list = raw ? JSON.parse(raw) : [];
      if (Array.isArray(list)) {
        list.push(entry);
        localStorage.setItem(PENDING_SCORES_KEY, JSON.stringify(list.slice(-10)));
      }
    } catch {
      // Ignore storage errors
    }
  }

  async flushPendingScores() {
    let pending = [];
    try {
      const raw = localStorage.getItem(PENDING_SCORES_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) pending = parsed;
    } catch {
      return;
    }
    if (!pending.length) return;

    const remaining = [];
    for (const item of pending) {
      try {
        const res = await fetch(API_LEADERBOARD, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(item),
        });
        if (!res.ok) remaining.push(item);
      } catch {
        remaining.push(item);
      }
    }
    try {
      if (remaining.length) localStorage.setItem(PENDING_SCORES_KEY, JSON.stringify(remaining));
      else localStorage.removeItem(PENDING_SCORES_KEY);
    } catch {}
  }

  async saveHighScore(handle) {
    const payload = {
      handle,
      score: Math.floor(this.score),
      sector: this.leaderboardSectorCode,
      dist: Math.floor(this.distance),
      racks: this.racksFixed,
      godMode: this.godModeEnabled ? 1 : 0,
    };

    // Attempt global Cloudflare D1 commit first
    if (location.protocol !== 'file:') {
      try {
        const res = await fetch(API_LEADERBOARD, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const data = await res.json();
          if (data && data.ok && Array.isArray(data.scores)) {
            this.lastSubmittedId = data.insertedId ?? null;
            this.cacheHighScores(data.scores);
            this.setLeaderboardStatus('global');
            const rankMsg = data.rank ? ` (#${data.rank} global!)` : '';
            this.logSys(`OK    d1: post-mortem committed by ${handle}${rankMsg}`);
            return;
          }
        }
      } catch {
        // Offline or local dev server — fall back to local cache + sync queue
      }
    }

    // Offline / local fallback + queue for automatic global sync once back online
    this.queuePendingScore(payload);
    this.highScores.push(payload);
    this.highScores.sort((a, b) => b.score - a.score);
    this.cacheHighScores(this.highScores);
    this.setLeaderboardStatus('local');
    this.logSys(`WARN  offline: ${handle} cached locally — will sync globally when online`);
  }

  renderLeaderboard() {
    const html = this.highScores
      .slice(0, 8)
      .map((entry, i) => {
        const isYou = this.lastSubmittedId !== null && entry.id === this.lastSubmittedId;
        const godMark = entry.godMode ? '<span class="lb-god" title="UID=0 God Mode">⚡</span>' : '';
        return `
      <li class="lb-row${isYou ? ' lb-row-you' : ''}">
        <span class="lb-rank">#${i + 1}</span>
        <span class="lb-handle">${escapeHtml(entry.handle)}${godMark}</span>
        <span class="lb-sector">${escapeHtml(entry.sector)}</span>
        <span class="lb-score">${Number(entry.score || 0).toLocaleString()}</span>
      </li>`;
      })
      .join('');
    if (this.dom.leaderboardList) this.dom.leaderboardList.innerHTML = html;
    if (this.dom.titleLeaderboard) this.dom.titleLeaderboard.innerHTML = html;
  }

  loop(now) {
    const rawDt = (now - this.lastFrame) / 1000;
    this.lastFrame = now;
    const dt = Math.min(rawDt, 0.05);

    this.update(dt);

    const shakeX = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeIntensity : 0;
    const shakeY = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeIntensity : 0;

    this.renderer.render({
      cameraX: this.cameraX,
      sector: this.currentSector,
      level: this.level,
      player: this.player,
      enemies: this.enemies,
      boss: this.boss,
      projectiles: this.projectiles,
      pickups: this.pickups,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      time: this.time,
      shakeX,
      shakeY,
      bossIntroTimer: this.bossIntroTimer,
      godBannerTimer: this.godBannerTimer,
      loopCount: this.loopCount,
      loopBannerTimer: this.loopBannerTimer,
      matrixTimer: this.matrixTimer,
      matrixGlitchFlash: this.matrixGlitchFlash,
    });

    requestAnimationFrame((t) => this.loop(t));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__dcscGame = new Game();
});
