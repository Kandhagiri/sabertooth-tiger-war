(function (root) {
  function createJungleWarGame(options) {
    const canvas = options.canvas;
    const ctx = canvas.getContext('2d');
    const audio = options.audio || (root.createJungleAudio ? root.createJungleAudio() : null);
    const onHudUpdate = options.onHudUpdate || function () {};
    const fixedHeight = options.height || null;

    let W = 900;
    let H = fixedHeight || 540;
    let groundY = H - 46;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    // Load photorealistic transparent PNG sprites & stage rainforest plates
    const spriteUrls = Object.assign({
      bg: 'assets/sprites/jungle_bg.jpg',
      bg2: 'assets/sprites/jungle_bg_2.jpg',
      bg3: 'assets/sprites/jungle_bg_3.jpg',
      hero: 'assets/sprites/hero_tiger.png',
      stalker: 'assets/sprites/dragon_stalker.png',
      wyvern: 'assets/sprites/dragon_wyvern.png',
      phantom: 'assets/sprites/dragon_phantom.png',
      brute: 'assets/sprites/dragon_brute.png',
      boss: 'assets/sprites/dragon_boss.png'
    }, options.sprites || {});

    const sprites = {};
    for (const key in spriteUrls) {
      const img = new Image();
      img.src = spriteUrls[key];
      sprites[key] = img;
    }
    function isReady(img) {
      return img && img.complete && img.naturalWidth > 0;
    }

    // Lighting / atmosphere palette (live theme sync without resetting state)
    let isLight = Boolean(options.isLight);
    let pal = {};
    function applyTheme(light) {
      isLight = Boolean(light);
      if (isLight) {
        pal = {
          ambientTint: 'rgba(255, 244, 210, 0.06)',
          vignette: 'rgba(8, 22, 16, 0.36)',
          mistColor: 'rgba(220, 240, 228, 0.14)',
          groundShade: 'rgba(10, 24, 14, 0.32)',
          lightningOuter: 'rgba(6, 182, 212, 0.92)',
          lightningCore: '#f0fdff',
          hintBg: 'rgba(8, 22, 18, 0.78)',
          hintText: '#ecfeff',
          overlayBg: 'rgba(8, 18, 16, 0.80)',
          overlayText: '#f8fafc',
          overlaySub: '#bbf7d0'
        };
      } else {
        pal = {
          ambientTint: 'rgba(8, 24, 34, 0.30)',
          vignette: 'rgba(2, 8, 10, 0.56)',
          mistColor: 'rgba(120, 180, 165, 0.11)',
          groundShade: 'rgba(4, 12, 8, 0.48)',
          lightningOuter: 'rgba(34, 211, 238, 0.96)',
          lightningCore: '#ffffff',
          hintBg: 'rgba(4, 12, 12, 0.80)',
          hintText: '#cffafe',
          overlayBg: 'rgba(3, 9, 10, 0.84)',
          overlayText: '#f8fafc',
          overlaySub: '#a7f3d0'
        };
      }
    }
    applyTheme(isLight);

    const STAGES = [
      { name: 'Emerald Canopy Front', bossName: 'Venomclaw Rex', bossTint: 'rgba(132, 204, 22, 0.28)', bossColor: '#84cc16' },
      { name: 'Ancient Temple Ruins', bossName: 'Twinfang Hydra-Drake', bossTint: 'rgba(168, 85, 247, 0.30)', bossColor: '#c084fc' },
      { name: 'Mutagen Volcano Clearing', bossName: 'Apex Dreadwing', bossTint: 'rgba(249, 115, 22, 0.34)', bossColor: '#f97316' }
    ];

    const UPGRADE_POOL = [
      { id: 'spread', title: '7-Gun Mega Spread', desc: 'Expands your 5-gun laser array to 7 barrels', tag: 'SPREAD' },
      { id: 'pierce', title: 'Piercing Spread Bolts', desc: 'Laser bolts pierce through +1 extra dragon', tag: 'PIERCE' },
      { id: 'beam', title: 'Supercharged Beam', desc: '+45% 5-beam fan power & faster charge', tag: 'BEAM' },
      { id: 'wings', title: 'High-Voltage Wings', desc: 'Wider Wing Burst & faster cooldown', tag: 'WINGS' },
      { id: 'fangs', title: 'Titanium Saber Fangs', desc: 'Stronger Scratch/Pounce + charge', tag: 'FANGS' },
      { id: 'armor', title: 'Jungle Armor', desc: '+6 Max HP and restores full health', tag: 'ARMOR' },
      { id: 'rapid', title: 'Overclocked Core', desc: '+35% 5-gun turret fire rate', tag: 'CORE' }
    ];

    // Game state
    let mode = 'playing';
    let endless = false;
    let stage = 1;
    let stageWave = 1;
    let waveSpawnLeft = 0;
    let waveSpawnsDone = 0;
    let spawnCd = 0.7;
    let bossSpawned = false;
    let bannerText = '';
    let bannerTimer = 0;
    let score = 0;
    let koCount = 0;
    let time = 0;
    let scrollX = 0;
    let crackleTick = 0;
    let shakeTime = 0;
    let shakeMag = 0;
    let hitStop = 0;
    let hintAlpha = 1;
    let userActed = false;
    let spreadMode = true;
    let nextDragonId = 1;

    const upgrades = { spread: false, pierce: 0, beam: 0, wings: 0, fangs: 0, rapid: 0 };
    let upgradeChoices = [];
    let upgradeRects = [];
    let pauseRects = [];
    const keys = Object.create(null);
    const vInput = { move: 0, jumpHeld: false, fireHeld: false };
    const pointer = { x: 0, y: 0, active: false, down: false, lastMove: -10 };

    const hero = {
      x: 140,
      y: 280,
      vx: 0,
      vy: 0,
      facing: 1,
      grounded: false,
      jumpsLeft: 2,
      hp: 30,
      maxHp: 30,
      invuln: 0,
      laserCharge: 100,
      ultCharge: 100,
      ultFlash: 0,
      shieldTimer: 0,
      shieldCd: 0,
      shieldBlockFlash: 0,
      freezeTimer: 0,
      freezeCd: 0,
      fireCd: 0,
      turretAngle: 0,
      turretRecoil: 0,
      muzzleFlash: 0,
      beamActive: 0,
      beamDamageCd: 0,
      pounceCd: 0,
      pounceTime: 0,
      scratchCd: 0,
      scratchTime: 0,
      wingCd: 0,
      wingFlash: 0,
      poisonTimer: 0,
      poisonTickCd: 0,
      bloodFlash: 0,
      stride: 0,
      wingPhase: 0
    };

    let platforms = [];
    let dragons = [];
    let projectiles = [];
    let acidPools = [];
    let poisonClouds = [];
    let enemyProjectiles = [];
    let drops = [];
    let particles = [];
    let bloodSplashes = [];
    let bolts = [];
    let shockwaves = [];
    let floats = [];
    let wingArcs = [];
    let dustMotes = [];
    let mistBands = [];

    function heroSize() {
      const s = Math.max(0.76, Math.min(1.42, H / 520));
      const w = Math.round(168 * s);
      const h = Math.round(w * (286 / 480));
      return { w: w, h: h };
    }

    function getGunCount() {
      return upgrades.spread ? 7 : 5;
    }

    function dragonSize(d) {
      const s = Math.max(0.76, Math.min(1.42, H / 520));
      if (d.isBoss) {
        const w = Math.round(252 * s);
        return { w: w, h: Math.round(w * (404 / 520)) };
      }
      if (d.kind === 'brute') {
        const w = Math.round(162 * s);
        return { w: w, h: Math.round(w * (186 / 400)) };
      }
      if (d.kind === 'wyvern') {
        const w = Math.round(152 * s);
        return { w: w, h: Math.round(w * (223 / 400)) };
      }
      if (d.kind === 'phantom') {
        const w = Math.round(150 * s);
        return { w: w, h: Math.round(w * (208 / 380)) };
      }
      // stalker
      const w = Math.round(130 * s);
      return { w: w, h: Math.round(w * (158 / 340)) };
    }

    function buildLayout() {
      const prevGroundY = groundY;
      groundY = H - Math.round(H * 0.11);
      const deltaY = groundY - prevGroundY;
      if (W < 560) {
        platforms = [
          { x: W * 0.19, y: groundY - 76, w: Math.min(130, W * 0.28), h: 15 },
          { x: W * 0.60, y: groundY - 108, w: Math.min(130, W * 0.28), h: 15 }
        ];
      } else {
        const pScale = Math.max(0.95, Math.min(1.38, H / 520));
        platforms = [
          { x: W * 0.13, y: groundY - Math.round(82 * pScale), w: Math.round(148 * pScale), h: 16 },
          { x: W * 0.43, y: groundY - Math.round(126 * pScale), w: Math.round(168 * pScale), h: 16 },
          { x: W * 0.72, y: groundY - Math.round(86 * pScale), w: Math.round(148 * pScale), h: 16 }
        ];
      }
      if (prevGroundY > 0 && Math.abs(deltaY) > 1) {
        hero.y = Math.min(Math.max(hero.y + deltaY, 40), groundY - 24);
        for (const d of dragons) {
          d.y = Math.min(Math.max(d.y + deltaY, 40), groundY - 12);
          if (d.baseY != null) d.baseY = Math.min(Math.max(d.baseY + deltaY, 48), groundY - 40);
          if (d.targetY != null) d.targetY = Math.min(Math.max(d.targetY + deltaY, 48), groundY - 48);
        }
        for (const dr of drops) dr.y = Math.min(Math.max(dr.y + deltaY, 40), groundY - 14);
        for (const pc of poisonClouds) pc.y = Math.min(Math.max(pc.y + deltaY, 40), groundY - 12);
        for (const ep of enemyProjectiles) ep.y = Math.min(Math.max(ep.y + deltaY, 20), groundY - 8);
        for (const bs of bloodSplashes) bs.y = Math.min(Math.max(bs.y + deltaY, 20), groundY - 8);
      }
      hero.x = Math.min(Math.max(hero.x, 48), W - 48);
      if (hero.y > groundY - 24) hero.y = groundY - 24;
    }

    function initAtmosphere() {
      dustMotes = [];
      for (let i = 0; i < 34; i++) {
        dustMotes.push({
          x: Math.random() * 1200,
          y: Math.random() * Math.max(120, groundY),
          r: 0.9 + Math.random() * 1.9,
          spX: 8 + Math.random() * 18,
          spY: -6 + Math.random() * 12,
          ph: Math.random() * Math.PI * 2,
          hue: Math.random() < 0.7 ? 'rgba(224, 242, 185,' : 'rgba(125, 211, 252,'
        });
      }
      mistBands = [];
      for (let i = 0; i < 5; i++) {
        mistBands.push({
          x: i * 280,
          y: groundY - 20 - Math.random() * 64,
          w: 260 + Math.random() * 160,
          h: 34 + Math.random() * 26,
          sp: 14 + Math.random() * 16
        });
      }
    }

    function resize() {
      const rect = canvas.getBoundingClientRect();
      W = Math.max(300, Math.round(rect.width || 800));
      const measuredH = Math.round(rect.height || 0);
      H = (fixedHeight && !(document.fullscreenElement || document.webkitFullscreenElement))
        ? fixedHeight
        : Math.max(340, measuredH || fixedHeight || 540);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      buildLayout();
    }

    function genBolt(x1, y1, x2, y2, segs, jitter) {
      const pts = [{ x: x1, y: y1 }];
      const dx = x2 - x1, dy = y2 - y1;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      for (let i = 1; i < segs; i++) {
        const t = i / segs;
        const off = (Math.random() - 0.5) * 2 * jitter * Math.sin(Math.PI * t);
        pts.push({ x: x1 + dx * t + nx * off, y: y1 + dy * t + ny * off });
      }
      pts.push({ x: x2, y: y2 });
      return pts;
    }

    function refreshWingArcs() {
      wingArcs = [];
      const sz = heroSize();
      for (let i = 0; i < 3; i++) {
        wingArcs.push(genBolt(
          -sz.w * 0.04, -sz.h * 0.64,
          -sz.w * (0.28 + Math.random() * 0.14),
          -sz.h * (0.76 + (Math.random() - 0.5) * 0.28),
          5, 8
        ));
      }
    }
    refreshWingArcs();

    function drawBolt(pts, width, outerColor, coreColor) {
      if (!pts || pts.length < 2) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.strokeStyle = outerColor;
      ctx.lineWidth = width * 2.8;
      ctx.stroke();
      ctx.strokeStyle = coreColor;
      ctx.lineWidth = width;
      ctx.stroke();
      ctx.restore();
    }

    function spawnSparks(x, y, count, color, speed, gravity) {
      if (particles.length > 240) particles.splice(0, particles.length - 200);
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.3 + Math.random() * 0.95);
        particles.push({
          x: x, y: y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - (gravity ? 60 : 18),
          grav: gravity || 0,
          life: 0.22 + Math.random() * 0.36,
          maxLife: 0.58,
          r: 1.3 + Math.random() * 2.6,
          color: color
        });
      }
    }

    function spawnDust(x, y, count, dir) {
      if (particles.length > 240) particles.splice(0, particles.length - 200);
      for (let i = 0; i < count; i++) {
        particles.push({
          x: x + (Math.random() - 0.5) * 18,
          y: y - Math.random() * 4,
          vx: (dir || 0) * (20 + Math.random() * 40) + (Math.random() - 0.5) * 45,
          vy: -18 - Math.random() * 38,
          grav: 110,
          life: 0.38 + Math.random() * 0.35,
          maxLife: 0.72,
          r: 3 + Math.random() * 4.5,
          color: 'rgba(118, 102, 78, 0.55)',
          dust: true
        });
      }
    }

    function spawnBloodSplash(x, y) {
      if (particles.length > 260) particles.splice(0, particles.length - 200);
      // Dynamic spray of crimson droplets with gravity
      const shades = ['#ef4444', '#dc2626', '#b91c1c', '#7f1d1d'];
      for (let i = 0; i < 22; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 75 + Math.random() * 215;
        particles.push({
          x: x + (Math.random() - 0.5) * 16,
          y: y + (Math.random() - 0.5) * 14,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 95,
          grav: 520,
          life: 0.36 + Math.random() * 0.38,
          maxLife: 0.74,
          r: 2.2 + Math.random() * 4.4,
          color: shades[i % shades.length],
          blood: true
        });
      }
      // Expanding crimson splatter decal burst centered on impact
      const dropsArr = [];
      for (let k = 0; k < 10; k++) {
        const ang = (k / 10) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
        const dist = 10 + Math.random() * 34;
        dropsArr.push({
          ang: ang,
          dist: dist,
          r: 4 + Math.random() * 8,
          stretch: 1.2 + Math.random() * 0.9
        });
      }
      bloodSplashes.push({
        x: x,
        y: y,
        r: 16,
        maxR: 48,
        life: 0.58,
        maxLife: 0.58,
        drops: dropsArr
      });
    }

    function showBanner(text, dur) {
      bannerText = text;
      bannerTimer = dur || 2.2;
    }

    function pushHud() {
      const meta = STAGES[Math.min(stage - 1, STAGES.length - 1)];
      const boss = dragons.find(function (d) { return d.isBoss; });
      onHudUpdate({
        mode: mode, paused: mode === 'paused',
        stage: stage, stageName: endless ? 'Endless Mutant War' : meta.name,
        wave: stageWave, score: score, ko: koCount, hp: hero.hp, maxHp: hero.maxHp,
        laserCharge: Math.round(hero.laserCharge),
        beamReady: hero.laserCharge >= 35 && hero.beamActive <= 0,
        beamActive: hero.beamActive > 0,
        wingReady: hero.wingCd <= 0,
        scratchReady: hero.scratchCd <= 0,
        ultReady: hero.ultCharge >= 100,
        ultCharge: Math.round(hero.ultCharge),
        shieldReady: hero.shieldCd <= 0 && hero.shieldTimer <= 0,
        shieldActive: hero.shieldTimer > 0,
        shieldLeft: Math.ceil(hero.shieldTimer),
        shieldCdLeft: Math.ceil(hero.shieldCd),
        freezeReady: hero.freezeCd <= 0 && hero.freezeTimer <= 0,
        freezeActive: hero.freezeTimer > 0,
        freezeLeft: Math.ceil(hero.freezeTimer),
        freezeCdLeft: Math.ceil(hero.freezeCd),
        spreadMode: spreadMode,
        gunCount: getGunCount(),
        poisoned: hero.poisonTimer > 0,
        endless: endless,
        bossName: boss ? boss.name : null
      });
    }

    function startStageWave() {
      bossSpawned = false;
      stageWave = 1;
      waveSpawnsDone = 0;
      waveSpawnLeft = endless ? 14 : (10 + stage * 2);
      spawnCd = 0.42;
      const meta = STAGES[Math.min(stage - 1, STAGES.length - 1)];
      showBanner(endless ? 'Endless Mutant War!' : ('Stage ' + stage + ': ' + meta.name), 2.2);
    }

    function resetGame(keepEndless) {
      endless = Boolean(keepEndless);
      mode = 'playing';
      stage = endless ? 4 : 1;
      if (!endless) {
        score = 0; koCount = 0;
        upgrades.spread = false; upgrades.pierce = 0; upgrades.beam = 0; upgrades.wings = 0; upgrades.fangs = 0; upgrades.rapid = 0;
        hero.maxHp = 30;
        spreadMode = true;
      }
      hero.hp = hero.maxHp;
      hero.x = Math.min(260, Math.max(150, W * 0.30));
      hero.y = groundY - 24;
      hero.vx = 0; hero.vy = 0; hero.facing = 1; hero.grounded = true; hero.jumpsLeft = 2;
      hero.invuln = 0.8; hero.laserCharge = 100; hero.ultCharge = 100; hero.ultFlash = 0;
      hero.shieldTimer = 0; hero.shieldCd = 0; hero.shieldBlockFlash = 0;
      hero.freezeTimer = 0; hero.freezeCd = 0;
      hero.fireCd = 0; hero.turretRecoil = 0; hero.muzzleFlash = 0;
      vInput.move = 0; vInput.jumpHeld = false; vInput.fireHeld = false;
      hero.beamActive = 0; hero.pounceCd = 0; hero.pounceTime = 0;
      hero.scratchCd = 0; hero.scratchTime = 0;
      hero.wingCd = 0; hero.wingFlash = 0;
      hero.poisonTimer = 0; hero.poisonTickCd = 0; hero.bloodFlash = 0;
      dragons = []; projectiles = []; acidPools = []; poisonClouds = []; enemyProjectiles = [];
      drops = []; particles = []; bloodSplashes = []; bolts = []; shockwaves = []; floats = [];
      lastTs = performance.now();
      startStageWave();
      pushHud();
    }

    // Calibrated precisely to the actual titanium barrel muzzle tip on hero_tiger.png (x=0.89, y=0.20)
    function turretAnchor() {
      const sz = heroSize();
      const footY = hero.y + 24;
      return {
        x: hero.x + hero.facing * (sz.w * 0.39 - hero.turretRecoil),
        y: footY - sz.h * 0.80
      };
    }

    function computeAimAngle() {
      const a = turretAnchor();
      if (pointer.active && time - pointer.lastMove < 4.5) {
        const ang = Math.atan2(pointer.y - a.y, pointer.x - a.x);
        hero.facing = Math.cos(ang) >= -0.08 ? 1 : -1;
        return ang;
      }
      let best = null, bestDist = Infinity;
      for (const d of dragons) {
        const dist = Math.hypot(d.x - a.x, d.y - a.y);
        if (dist < bestDist) { bestDist = dist; best = d; }
      }
      if (best) {
        hero.facing = best.x >= hero.x - 16 ? 1 : -1;
        return Math.atan2((best.y - best.r * 0.25) - a.y, best.x - a.x);
      }
      return hero.facing >= 0 ? 0 : Math.PI;
    }

    function toggleSpreadMode() {
      if (mode !== 'playing' && mode !== 'paused') return;
      userActed = true;
      spreadMode = !spreadMode;
      if (audio) audio.modeSwitch();
      floats.push({
        x: hero.x,
        y: hero.y - 60,
        text: getGunCount() + '-GUN ' + (spreadMode ? 'SPREAD!' : 'FOCUS!'),
        color: '#67e8f9',
        life: 0.9,
        maxLife: 0.9
      });
      pushHud();
    }

    function setPaused(nextPaused) {
      if (nextPaused && mode === 'playing') {
        mode = 'paused';
        pointer.down = false;
        vInput.move = 0; vInput.jumpHeld = false; vInput.fireHeld = false;
        ['a', 'd', 'w', 's', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' ', 'j', 'z'].forEach(function (k) {
          keys[k] = false;
        });
        if (audio) audio.pause();
        pushHud();
      } else if (!nextPaused && mode === 'paused') {
        mode = 'playing';
        lastTs = performance.now();
        if (audio) audio.resume();
        pushHud();
      }
    }

    function togglePause() {
      if (mode === 'playing') setPaused(true);
      else if (mode === 'paused') setPaused(false);
    }

    function fireLaserBolt() {
      if (mode !== 'playing' || hero.fireCd > 0 || hero.beamActive > 0) return;
      userActed = true;
      hero.fireCd = 0.17 * (1 - Math.min(0.45, upgrades.rapid * 0.22));
      hero.turretRecoil = 6;
      hero.muzzleFlash = 0.09;
      const anchor = turretAnchor();
      const ang = hero.turretAngle;
      const count = getGunCount();
      const mid = (count - 1) / 2;
      const nx = -Math.sin(ang), ny = Math.cos(ang);
      const step = spreadMode ? (upgrades.spread ? 0.14 : 0.16) : 0.014;
      const offStep = spreadMode ? 2.6 : 6.5;
      for (let i = 0; i < count; i++) {
        const idx = i - mid;
        const boltAng = ang + idx * step;
        const off = idx * offStep;
        projectiles.push({
          x: anchor.x + nx * off,
          y: anchor.y + ny * off,
          vx: Math.cos(boltAng) * 840,
          vy: Math.sin(boltAng) * 840,
          ang: boltAng,
          dmg: spreadMode ? 0.78 : 0.82,
          hitsLeft: 1 + upgrades.pierce,
          hitIds: [],
          life: 1.4
        });
      }
      spawnSparks(anchor.x, anchor.y, 10, '#a5f3fc', 210);
      if (audio) audio.laser();
    }

    function fireBeam() {
      if (mode !== 'playing' || hero.beamActive > 0 || hero.laserCharge < 35) return;
      userActed = true;
      hero.beamActive = 0.95 + upgrades.beam * 0.2;
      hero.beamDamageCd = 0;
      hero.laserCharge = Math.max(0, hero.laserCharge - 35);
      hero.turretRecoil = 9;
      hero.muzzleFlash = 0.35;
      shakeTime = 0.22; shakeMag = 5.5;
      if (audio) audio.beam();
      pushHud();
    }

    function triggerPounce() {
      if (mode !== 'playing' || hero.pounceCd > 0) return;
      userActed = true;
      hero.pounceCd = 0.58; hero.pounceTime = 0.25; hero.vx = hero.facing * 450;
      if (hero.grounded) {
        hero.vy = -180;
        spawnDust(hero.x, groundY + 2, 10, -hero.facing);
      }
      if (audio) audio.pounce();
      spawnSparks(hero.x + hero.facing * 36, hero.y - 4, 14, '#fef08a', 220);
    }

    function applyPoison(duration) {
      if (mode !== 'playing' || hero.shieldTimer > 0) return;
      const already = hero.poisonTimer > 0;
      hero.poisonTimer = Math.max(hero.poisonTimer, duration || 3.2);
      if (!already) {
        hero.poisonTickCd = 1.6;
        floats.push({ x: hero.x, y: hero.y - 52, text: 'POISONED!', color: '#bef264', life: 0.95, maxLife: 0.95 });
      }
      spawnSparks(hero.x, hero.y - 6, 10, '#a855f7', 135);
      spawnSparks(hero.x, hero.y - 6, 8, '#84cc16', 135);
      pushHud();
    }

    function knockdownDragon(d, knockDir, duration) {
      if (d.frozen) {
        d.fallVelX = 0;
        d.fallVelY = 0;
        return;
      }
      if (d.isBoss) {
        d.knockdownTimer = Math.max(d.knockdownTimer || 0, 0.45);
        d.x = Math.min(Math.max(d.x + knockDir * 18, 48), W - 48);
        return;
      }
      d.knockdownTimer = Math.max(d.knockdownTimer || 0, duration || 1.7);
      d.fallVelX = knockDir * 210;
      d.fallVelY = -220;
      if (d.kind === 'phantom') {
        d.revealTimer = Math.max(d.revealTimer || 0, 3.4);
        d.cloakAlpha = 1;
        d.cloakState = 'visible';
      }
      if (d.charging) d.charging = 0;
      if (d.telegraph) d.telegraph = 0;
      spawnDust(d.x, Math.min(d.y + 18, groundY + 2), 9, knockDir);
      spawnSparks(d.x, d.y, 10, '#fde047', 165, 220);
      if (audio) audio.knockdown();
    }

    function triggerScratch() {
      if (mode !== 'playing' || hero.scratchCd > 0) return;
      userActed = true;
      hero.scratchCd = 0.38; hero.scratchTime = 0.24; hero.vx = hero.facing * 220;
      if (audio) audio.scratch();
      spawnSparks(hero.x + hero.facing * 52, hero.y - 6, 14, '#67e8f9', 210);
      let hit = 0;
      for (let i = dragons.length - 1; i >= 0; i--) {
        const d = dragons[i], dx = d.x - hero.x;
        const inFront = hero.facing > 0 ? (dx > -22 && dx < 116 + d.r) : (dx < 22 && dx > -116 - d.r);
        if (inFront && Math.abs(d.y - hero.y) < 70 + d.r) {
          hit++;
          hero.laserCharge = Math.min(100, hero.laserCharge + 10);
          hero.ultCharge = Math.min(100, hero.ultCharge + 2);
          const wasCloaked = d.kind === 'phantom' && d.cloakAlpha < 0.7;
          knockdownDragon(d, hero.facing, 1.8);
          damageDragon(d, i, 2.9 + upgrades.fangs * 1.15, true, wasCloaked ? 'REVEALED!' : 'SCRATCH!');
        }
      }
      if (hit > 0) {
        hitStop = 0.032;
        shakeTime = 0.18; shakeMag = 6.5;
      }
      pushHud();
    }

    function triggerWingBurst() {
      if (mode !== 'playing' || hero.wingCd > 0) return;
      userActed = true;
      hero.wingCd = Math.max(1.4, 2.5 - upgrades.wings * 0.45);
      hero.wingFlash = 0.46;
      hero.vy = hero.grounded ? -220 : Math.min(hero.vy, -260);
      hero.grounded = false;
      spawnDust(hero.x, groundY + 2, 12, 0);

      if (hero.poisonTimer > 0) {
        hero.poisonTimer = 0; hero.poisonTickCd = 0;
        spawnSparks(hero.x, hero.y - 12, 16, '#4ade80', 190);
        floats.push({ x: hero.x, y: hero.y - 52, text: 'CURED!', color: '#4ade80', life: 0.95, maxLife: 0.95 });
        if (audio) audio.poisonCure();
      }

      const range = 185 + upgrades.wings * 38;
      shockwaves.push({ x: hero.x, y: hero.y - 16, r: 22, maxR: range, life: 0.36, maxLife: 0.36 });

      for (let i = enemyProjectiles.length - 1; i >= 0; i--) {
        const ep = enemyProjectiles[i];
        if (Math.hypot(ep.x - hero.x, ep.y - hero.y) <= range) {
          bolts.push({ pts: genBolt(hero.x, hero.y - 20, ep.x, ep.y, 5, 14), life: 0.18, maxLife: 0.18, w: 2.2 });
          spawnSparks(ep.x, ep.y, 8, '#67e8f9', 180);
          enemyProjectiles.splice(i, 1);
        }
      }

      const dmg = 2.6 + upgrades.wings * 1.25;
      let hit = 0;
      for (let i = dragons.length - 1; i >= 0; i--) {
        const d = dragons[i];
        if (Math.hypot(d.x - hero.x, d.y - hero.y) <= range + d.r) {
          hit++;
          bolts.push({ pts: genBolt(hero.x, hero.y - 22, d.x, d.y, 7, 20), life: 0.24, maxLife: 0.24, w: 3.2 });
          d.x += (d.x >= hero.x ? 1 : -1) * (d.isBoss ? 14 : 38);
          let lbl = 'ZAP!';
          if (d.kind === 'phantom') {
            d.revealTimer = 3.4; d.cloakAlpha = 1; d.cloakState = 'visible'; lbl = 'REVEALED!';
          }
          damageDragon(d, i, dmg, true, lbl);
        }
      }
      if (hit > 0) {
        hitStop = 0.025;
        shakeTime = 0.22; shakeMag = 7;
      }
      spawnSparks(hero.x, hero.y - 18, 22, '#7dd3fc', 240);
      if (audio) audio.wingBurst();
      pushHud();
    }

    function triggerUltimate() {
      if (mode !== 'playing' || hero.ultCharge < 100) return;
      userActed = true;
      hero.ultCharge = 0;
      hero.ultFlash = 0.55;
      hero.wingFlash = 0.7;
      hitStop = 0.06;
      shakeTime = 0.45;
      shakeMag = 11;
      if (audio) audio.ultimate();

      if (hero.poisonTimer > 0) {
        hero.poisonTimer = 0;
        hero.poisonTickCd = 0;
        floats.push({ x: hero.x, y: hero.y - 58, text: 'CURED!', color: '#4ade80', life: 0.95, maxLife: 0.95 });
      }

      // Vaporize all enemy projectiles, acid puddles, and poison clouds across the jungle!
      for (const ep of enemyProjectiles) spawnSparks(ep.x, ep.y, 7, '#67e8f9', 190);
      for (const ap of acidPools) spawnSparks(ap.x, groundY - 4, 8, '#fde047', 170);
      for (const pc of poisonClouds) spawnSparks(pc.x, pc.y, 10, '#67e8f9', 180);
      enemyProjectiles = [];
      acidPools = [];
      poisonClouds = [];

      // Full-screen expanding shockwave rings
      const fullR = Math.hypot(W, H);
      shockwaves.push({ x: hero.x, y: hero.y - 16, r: 28, maxR: fullR, life: 0.52, maxLife: 0.52 });
      shockwaves.push({ x: hero.x, y: hero.y - 16, r: 10, maxR: fullR * 0.75, life: 0.38, maxLife: 0.38 });

      // Call down sky-to-ground thunderbolts + wing chain-lightning on EVERY dragon on screen
      let wiped = 0;
      const targets = dragons.slice();
      for (let i = dragons.length - 1; i >= 0; i--) {
        const d = dragons[i];
        if (d.kind === 'phantom') {
          d.revealTimer = 3.4;
          d.cloakAlpha = 1;
          d.cloakState = 'visible';
        }
        bolts.push({ pts: genBolt(d.x + (Math.random() - 0.5) * 40, 0, d.x, d.y, 8, 26), life: 0.44, maxLife: 0.44, w: 5.2 });
        bolts.push({ pts: genBolt(hero.x, hero.y - 26, d.x, d.y, 7, 22), life: 0.34, maxLife: 0.34, w: 3.4 });
        if (d.isBoss) {
          const bDmg = Math.max(10, Math.round(d.maxHp * 0.4));
          knockdownDragon(d, d.x >= hero.x ? 1 : -1, 0.85);
          damageDragon(d, i, bDmg, true, 'NOVA -' + bDmg, true);
        } else {
          wiped++;
          damageDragon(d, i, 999, true, 'OBLITERATED!', true);
        }
      }

      // Dramatic extra sky thunderbolts if fewer than 5 dragons were active
      const extra = Math.max(0, 5 - targets.length);
      for (let k = 0; k < extra; k++) {
        const bx = 60 + Math.random() * Math.max(120, W - 120);
        bolts.push({ pts: genBolt(bx + (Math.random() - 0.5) * 35, 0, bx, groundY - 6, 8, 24), life: 0.4, maxLife: 0.4, w: 4.4 });
        spawnSparks(bx, groundY - 4, 14, '#7dd3fc', 220, 200);
        spawnDust(bx, groundY + 2, 6, 0);
      }

      showBanner(wiped >= 2 ? ('STORM NOVA! ' + wiped + 'x WIPEOUT!') : 'STORM NOVA!', 2.2);
      pushHud();
    }

    function triggerShield() {
      if (mode !== 'playing' || hero.shieldTimer > 0 || hero.shieldCd > 0) return;
      userActed = true;
      hero.shieldTimer = 6.0;
      hero.shieldCd = 0;
      hero.shieldBlockFlash = 0.25;
      hero.poisonTimer = 0;
      hero.poisonTickCd = 0;
      shockwaves.push({ x: hero.x, y: hero.y - 16, r: 18, maxR: 145, life: 0.34, maxLife: 0.34 });
      // Gently push very close non-boss dragons back so you can break free cleanly!
      for (const d of dragons) {
        if (d.isBoss) continue;
        const dx = d.x - hero.x;
        const dist = Math.hypot(dx, d.y - hero.y);
        if (dist < 115) {
          const pushDir = dx >= 0 ? 1 : -1;
          d.x = Math.min(Math.max(d.x + pushDir * 48, 36), W - 36);
        }
      }
      spawnSparks(hero.x, hero.y - 14, 16, '#bae6fd', 190);
      floats.push({ x: hero.x, y: hero.y - 58, text: 'SHIELD ACTIVE!', color: '#7dd3fc', life: 0.95, maxLife: 0.95 });
      if (audio) audio.shieldOn();
      pushHud();
    }

    function freezeDragon(d) {
      d.frozen = true;
      d.charging = 0;
      d.telegraph = 0;
      d.breathTimer = 0;
      d.breathTelegraph = 0;
      d.fallVelX = 0;
      d.fallVelY = 0;
      if (d.kind === 'phantom') {
        d.revealTimer = Math.max(d.revealTimer || 0, 29.0);
        d.cloakAlpha = 1;
        d.cloakState = 'visible';
      }
    }

    function triggerFreeze() {
      if (mode !== 'playing' || hero.freezeTimer > 0 || hero.freezeCd > 0) return;
      userActed = true;
      hero.freezeTimer = 29.0;
      hero.freezeCd = 0;
      shockwaves.push({ x: hero.x, y: hero.y - 16, r: 22, maxR: Math.hypot(W, H), life: 0.45, maxLife: 0.45 });
      for (const ep of enemyProjectiles) spawnSparks(ep.x, ep.y, 7, '#e0f2fe', 170);
      enemyProjectiles = [];
      for (const d of dragons) {
        freezeDragon(d);
        spawnSparks(d.x, d.y, 12, '#bae6fd', 175);
      }
      spawnSparks(hero.x, hero.y - 16, 20, '#e0f2fe', 230);
      showBanner('FREEZE! 29s', 2.2);
      floats.push({ x: hero.x, y: hero.y - 62, text: 'FREEZE 29s!', color: '#e0f2fe', life: 1.0, maxLife: 1.0 });
      if (audio) audio.freezeOn();
      pushHud();
    }

    function damageDragon(d, idx, amt, ignoreArmor, label, fromUlt) {
      const armored = d.kind === 'brute' && !ignoreArmor;
      d.hp -= armored ? amt * 0.5 : amt;
      d.hitFlash = 0.13;
      spawnSparks(d.x, d.y, armored ? 6 : 8, d.frozen ? '#bae6fd' : (armored ? '#e2e8f0' : '#a3e635'), armored ? 150 : 185, 220);
      if (label) floats.push({ x: d.x, y: d.y - d.r - 14, text: label, color: fromUlt ? '#fde047' : '#67e8f9', life: 0.72, maxLife: 0.72 });
      if (d.hp <= 0) defeatDragon(d, idx, fromUlt);
      else if (audio && Math.random() < 0.5) audio.dragonHit();
    }

    function defeatDragon(d, idx, fromUlt) {
      dragons.splice(idx, 1);
      koCount += 1;
      score += d.isBoss ? 500 : (d.kind === 'phantom' ? 75 : (d.kind === 'brute' ? 65 : (d.kind === 'wyvern' ? 50 : 30)));
      hero.laserCharge = Math.min(100, hero.laserCharge + (d.isBoss ? 50 : 12));
      if (!fromUlt) {
        hero.ultCharge = Math.min(100, hero.ultCharge + (d.isBoss ? 40 : 14));
      }
      if (d.kind === 'phantom') {
        poisonClouds.push({ x: d.x, y: Math.min(d.y, groundY - 22), r: 46, life: 2.6, maxLife: 2.6 });
      }
      spawnDust(d.x, Math.min(d.y + 10, groundY + 2), d.isBoss ? 24 : 10, 0);
      if (d.frozen) {
        spawnSparks(d.x, d.y, d.isBoss ? 44 : 20, '#e0f2fe', d.isBoss ? 290 : 230, 210);
        if (audio) audio.iceShatter();
      }
      spawnSparks(d.x, d.y, d.isBoss ? 50 : 20, '#84cc16', d.isBoss ? 300 : 220, 180);
      spawnSparks(d.x, d.y, d.isBoss ? 34 : 12, '#67e8f9', 240);
      floats.push({
        x: d.x, y: d.y - d.r - 14,
        text: d.isBoss ? 'BOSS DEFEATED!' : '+KO',
        color: d.isBoss ? '#fde047' : '#a3e635',
        life: d.isBoss ? 1.3 : 0.7, maxLife: d.isBoss ? 1.3 : 0.7
      });
      if (audio) { if (d.isBoss) audio.victory(); else audio.dragonKo(); }
      if (d.isBoss || Math.random() < 0.42) {
        drops.push({
          kind: (hero.hp < hero.maxHp && (d.isBoss || Math.random() < 0.45)) ? 'med' : 'cell',
          x: d.x, y: Math.min(d.y, groundY - 22), vy: -165, life: 10
        });
      }
      if (d.isBoss) {
        hitStop = 0.06;
        shakeTime = 0.42; shakeMag = 9;
        if (!endless && stage < STAGES.length) {
          mode = 'upgrade';
          const avail = UPGRADE_POOL.filter(function (u) { return !(u.id === 'spread' && upgrades.spread); });
          upgradeChoices = avail.slice().sort(function () { return Math.random() - 0.5; }).slice(0, 3);
        } else if (!endless && stage >= STAGES.length) {
          mode = 'victory';
        } else {
          stage += 1; startStageWave();
        }
      }
      pushHud();
    }

    function applyUpgrade(choice) {
      if (!choice) return;
      if (choice.id === 'spread') upgrades.spread = true;
      else if (choice.id === 'pierce') upgrades.pierce += 1;
      else if (choice.id === 'beam') upgrades.beam += 1;
      else if (choice.id === 'wings') upgrades.wings += 1;
      else if (choice.id === 'fangs') upgrades.fangs += 1;
      else if (choice.id === 'rapid') upgrades.rapid += 1;
      else if (choice.id === 'armor') { hero.maxHp += 6; hero.hp = hero.maxHp; }
      if (choice.id !== 'armor') hero.hp = Math.min(hero.maxHp, hero.hp + 6);
      hero.laserCharge = 100;
      hero.shieldCd = 0;
      hero.freezeTimer = 0;
      hero.freezeCd = 0;
      if (audio) audio.upgrade();
      stage += 1; mode = 'playing';
      dragons = []; enemyProjectiles = []; acidPools = []; poisonClouds = [];
      startStageWave(); pushHud();
    }

    function spawnDragon() {
      waveSpawnsDone++;
      const fromRight = Math.random() < 0.85;
      const sx = fromRight ? W + 46 : -46;
      const hpScale = endless ? (1 + (stage - 3) * 0.25) : (1 + (stage - 1) * 0.18);
      const forcePhantom = stage === 1 && stageWave === 1 && waveSpawnsDone === 2 && !dragons.some(function (d) { return d.kind === 'phantom'; });
      const phantomChance = 0.26, bruteChance = stage >= 2 ? 0.28 : 0.12;
      const roll = Math.random();

      if (forcePhantom || roll < phantomChance) {
        const py = groundY - 62 - Math.random() * 52;
        dragons.push({
          id: nextDragonId++, kind: 'phantom', x: W + 42, y: py, baseY: py, r: 28,
          hp: Math.round(4.5 * hpScale), maxHp: Math.round(4.5 * hpScale), sp: 112 + stage * 7,
          phase: Math.random() * 6, cloakState: 'visible', stateTimer: 0.9, cloakAlpha: 1,
          revealTimer: 0, beamAngle: Math.PI, beamDmgCd: 0, beamCloudSpawned: false,
          hitFlash: 0, knockdownTimer: 0, facing: -1
        });
      } else if (roll < phantomChance + bruteChance) {
        dragons.push({
          id: nextDragonId++, kind: 'brute', x: sx, y: groundY - 30, r: 34,
          hp: Math.round(7 * hpScale), maxHp: Math.round(7 * hpScale), sp: 68 + stage * 6,
          phase: Math.random() * 6, attackCd: 2.2, charging: 0, telegraph: 0,
          hitFlash: 0, knockdownTimer: 0, facing: fromRight ? -1 : 1
        });
      } else if (roll < phantomChance + bruteChance + 0.24) {
        const wy = groundY - 122 - Math.random() * Math.min(82, Math.max(30, H * 0.16));
        dragons.push({
          id: nextDragonId++, kind: 'wyvern', x: sx, y: wy, baseY: wy, r: 28,
          hp: Math.round(3.5 * hpScale), maxHp: Math.round(3.5 * hpScale), sp: 82 + stage * 6,
          phase: Math.random() * 6, attackCd: 1.6 + Math.random() * 0.8, telegraph: 0,
          hitFlash: 0, knockdownTimer: 0, facing: fromRight ? -1 : 1
        });
      } else {
        dragons.push({
          id: nextDragonId++, kind: 'stalker', x: sx, y: groundY - 22, r: 25,
          hp: Math.round(3 * hpScale), maxHp: Math.round(3 * hpScale), sp: 118 + Math.random() * 34 + stage * 8,
          phase: Math.random() * 6, hitFlash: 0, knockdownTimer: 0, facing: fromRight ? -1 : 1
        });
      }
      if (hero.freezeTimer > 0 && dragons.length > 0) {
        const nd = dragons[dragons.length - 1];
        nd.x = Math.min(Math.max(nd.x, 72), W - 72);
        freezeDragon(nd);
      }
    }

    function spawnBoss() {
      bossSpawned = true;
      const meta = STAGES[Math.min(stage - 1, STAGES.length - 1)];
      const kind = endless ? (['rex', 'hydra', 'dreadwing'][(stage - 1) % 3]) : (stage === 1 ? 'rex' : (stage === 2 ? 'hydra' : 'dreadwing'));
      const hpMult = endless ? (1.25 + (stage - 3) * 0.25) : 1;
      const baseHp = kind === 'rex' ? 52 : (kind === 'hydra' ? 72 : 95);
      const b = {
        id: nextDragonId++, kind: kind, name: endless ? ('Apex ' + meta.bossName) : meta.bossName,
        tint: meta.bossTint, barColor: meta.bossColor,
        isBoss: true, x: W + 86, y: groundY - 72, r: 62,
        hp: Math.round(baseHp * hpMult), maxHp: Math.round(baseHp * hpMult), sp: 62,
        attackCd: 1.8, breathTimer: 0, breathTelegraph: 0, hitFlash: 0, knockdownTimer: 0, facing: -1
      };
      if (hero.freezeTimer > 0) {
        b.x = Math.max(W * 0.65, W - 135);
        freezeDragon(b);
      }
      dragons.push(b);
      showBanner('BOSS: ' + b.name + '!', 2.6);
      shakeTime = 0.34; shakeMag = 6;
      if (audio) audio.bossRoar();
      pushHud();
    }

    function damageHero(fx, fy) {
      if (mode !== 'playing') return;
      if (hero.shieldTimer > 0) {
        if (hero.shieldBlockFlash <= 0 && audio) audio.shieldBlock();
        hero.shieldBlockFlash = 0.16;
        spawnSparks(fx, fy, 8, '#bae6fd', 180);
        return;
      }
      if (hero.invuln > 0 || hero.pounceTime > 0) return;
      hero.hp -= 1; hero.invuln = 1.05; hero.bloodFlash = 0.48;
      shakeTime = 0.22; shakeMag = 7;
      spawnBloodSplash(fx, fy - 10);
      floats.push({ x: hero.x, y: hero.y - 52, text: '-1', color: '#f87171', life: 0.72, maxLife: 0.72 });
      if (audio) audio.heroHit();
      if (hero.hp <= 0) { hero.hp = 0; mode = 'gameover'; }
      pushHud();
    }

    // Input handlers
    function updatePointer(e) {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left; pointer.y = e.clientY - rect.top;
      pointer.active = true; pointer.lastMove = time;
    }
    canvas.addEventListener('pointermove', updatePointer);
    canvas.addEventListener('pointerdown', function (e) {
      canvas.focus(); updatePointer(e);
      if (mode === 'paused') {
        for (let i = 0; i < pauseRects.length; i++) {
          const r = pauseRects[i];
          if (pointer.x >= r.x && pointer.x <= r.x + r.w && pointer.y >= r.y && pointer.y <= r.y + r.h) {
            if (r.id === 'resume') setPaused(false);
            else if (r.id === 'restart') resetGame(false);
            return;
          }
        }
        return;
      }
      if (mode === 'upgrade') {
        for (let i = 0; i < upgradeRects.length; i++) {
          const r = upgradeRects[i];
          if (pointer.x >= r.x && pointer.x <= r.x + r.w && pointer.y >= r.y && pointer.y <= r.y + r.h) {
            applyUpgrade(upgradeChoices[i]); return;
          }
        }
        return;
      }
      if (mode === 'gameover' || mode === 'victory') { resetGame(mode === 'victory'); return; }
      if (e.button === 2) fireBeam();
      else { pointer.down = true; fireLaserBolt(); }
    });
    canvas.addEventListener('pointerup', function () { pointer.down = false; });
    canvas.addEventListener('pointerleave', function () { pointer.down = false; });
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    function performJump() {
      if (mode !== 'playing') return;
      userActed = true;
      if (keys['s'] || keys['arrowdown']) {
        if (hero.y < groundY - 26) { hero.y += 10; hero.grounded = false; }
      } else {
        if (hero.grounded) {
          hero.vy = -520; hero.grounded = false; hero.jumpsLeft = 1;
          spawnDust(hero.x, groundY + 2, 7, 0);
        } else if (hero.jumpsLeft > 0) {
          hero.vy = -480; hero.jumpsLeft -= 1; hero.wingFlash = 0.28;
          spawnSparks(hero.x - hero.facing * 24, hero.y - 26, 14, '#7dd3fc', 180);
        }
      }
    }

    function onVisibilityChange() {
      if (document.hidden && mode === 'playing') setPaused(true);
    }

    function onKeyDown(e) {
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'arrowdown' || k === 'arrowleft' || k === 'arrowright' || k === ' ') e.preventDefault();
      if ((k === 'p' || k === 'escape') && !keys[k]) {
        if (mode === 'playing' || mode === 'paused') {
          togglePause();
          keys[k] = true;
          return;
        }
      }
      if (mode === 'paused') {
        if (!keys[k] && (k === 'enter' || k === ' ')) setPaused(false);
        keys[k] = true;
        return;
      }
      if (mode === 'upgrade') {
        if (k === '1' && upgradeChoices[0]) applyUpgrade(upgradeChoices[0]);
        if (k === '2' && upgradeChoices[1]) applyUpgrade(upgradeChoices[1]);
        if (k === '3' && upgradeChoices[2]) applyUpgrade(upgradeChoices[2]);
        if ((k === ' ' || k === 'enter') && upgradeChoices[0]) applyUpgrade(upgradeChoices[0]);
        return;
      }
      if ((mode === 'gameover' || mode === 'victory') && (k === ' ' || k === 'enter')) { resetGame(mode === 'victory'); return; }
      if (!keys[k]) {
        if (k === 'w' || k === 'arrowup' || k === ' ') {
          performJump();
        }
        if (k === 't') toggleSpreadMode();
        if (k === 'e' || k === 'shift') fireBeam();
        if (k === 'q' || k === 'c') triggerWingBurst();
        if (k === 'x' || k === 'k') triggerPounce();
        if (k === 'f' || k === 'v') triggerScratch();
        if (k === 'r') triggerUltimate();
        if (k === 'g') triggerShield();
        if (k === 'b') triggerFreeze();
      }
      keys[k] = true;
    }
    function onKeyUp(e) { keys[e.key.toLowerCase()] = false; }
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    document.addEventListener('visibilitychange', onVisibilityChange);

    // Photorealistic stage backdrop renderer (seamless mirrored parallax + stage-matched platforms & atmosphere!)
    function drawRealisticJungle() {
      const stageIdx = (stage - 1) % 3;
      const bgCandidates = [sprites.bg, sprites.bg2, sprites.bg3];
      const bg = isReady(bgCandidates[stageIdx]) ? bgCandidates[stageIdx] : sprites.bg;
      if (isReady(bg)) {
        const aspect = bg.naturalWidth / bg.naturalHeight;
        const tileH = H;
        const tileW = Math.max(W, Math.round(tileH * aspect));
        const shift = ((scrollX * 0.42) % (tileW * 2) + tileW * 2) % (tileW * 2);
        for (let t = -1; t <= 2; t++) {
          const dx = t * tileW - shift;
          if (dx + tileW < 0 || dx > W) continue;
          const mirror = Math.abs(t) % 2 === 1;
          ctx.save();
          if (mirror) {
            ctx.translate(dx + tileW, 0);
            ctx.scale(-1, 1);
            ctx.drawImage(bg, 0, 0, tileW, tileH);
          } else {
            ctx.drawImage(bg, dx, 0, tileW, tileH);
          }
          ctx.restore();
        }
      } else {
        const grad = ctx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, '#071a18'); grad.addColorStop(1, '#163526');
        ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
      }

      // Theme grading + subtle stage atmosphere tint
      ctx.fillStyle = pal.ambientTint;
      ctx.fillRect(0, 0, W, H);
      if (stageIdx === 1) {
        ctx.fillStyle = 'rgba(20, 28, 52, 0.16)';
        ctx.fillRect(0, 0, W, H);
      } else if (stageIdx === 2) {
        ctx.fillStyle = 'rgba(48, 16, 8, 0.16)';
        ctx.fillRect(0, 0, W, H);
      }

      // Stage-specific rolling mist / smoke ribbons
      const mistCol = stageIdx === 1
        ? 'rgba(130, 185, 215, 0.12)'
        : (stageIdx === 2 ? 'rgba(215, 130, 88, 0.11)' : pal.mistColor);
      for (const m of mistBands) {
        const mx = ((m.x - scrollX * 0.28 + time * m.sp) % (W + m.w * 1.5) + (W + m.w * 1.5)) % (W + m.w * 1.5) - m.w * 0.5;
        const mg = ctx.createRadialGradient(mx, m.y, 12, mx, m.y, m.w * 0.55);
        mg.addColorStop(0, mistCol);
        mg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = mg;
        ctx.fillRect(mx - m.w * 0.6, m.y - m.h, m.w * 1.2, m.h * 2);
      }

      // Realistic grounded ambient-occlusion darkening strip near bottom edge
      const gAO = ctx.createLinearGradient(0, groundY - 10, 0, H);
      gAO.addColorStop(0, 'rgba(0,0,0,0)');
      gAO.addColorStop(0.28, pal.groundShade);
      gAO.addColorStop(1, stageIdx === 2 ? 'rgba(16, 6, 4, 0.78)' : 'rgba(4, 10, 6, 0.72)');
      ctx.fillStyle = gAO;
      ctx.fillRect(0, groundY - 10, W, H - groundY + 10);

      // Stage-matched realistic platforms:
      // 0: mossy fallen logs | 1: carved ancient mossy stone blocks | 2: volcanic obsidian ledges with molten cracks
      for (const p of platforms) {
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.40)';
        ctx.beginPath();
        ctx.ellipse(p.x + p.w * 0.5, p.y + p.h + 5, p.w * 0.48, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        if (stageIdx === 1) {
          // Ancient carved stone temple ledge
          const sg = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
          sg.addColorStop(0, '#5a666b');
          sg.addColorStop(0.55, '#343e42');
          sg.addColorStop(1, '#1c2326');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.roundRect(p.x, p.y + 3, p.w, p.h, 4);
          ctx.fill();
          ctx.strokeStyle = 'rgba(16, 22, 24, 0.7)';
          ctx.lineWidth = 1.4;
          for (let bx = p.x + 28; bx < p.x + p.w - 14; bx += 32) {
            ctx.beginPath(); ctx.moveTo(bx, p.y + 4); ctx.lineTo(bx, p.y + p.h + 2); ctx.stroke();
          }
          const mg = ctx.createLinearGradient(p.x, p.y, p.x, p.y + 6);
          mg.addColorStop(0, '#4d7c5f');
          mg.addColorStop(1, '#234232');
          ctx.fillStyle = mg;
          ctx.beginPath(); ctx.roundRect(p.x - 1, p.y, p.w + 2, 6, 4); ctx.fill();
        } else if (stageIdx === 2) {
          // Cracked volcanic obsidian/basalt ledge with glowing magma seam
          const vg = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
          vg.addColorStop(0, '#3a2a26');
          vg.addColorStop(0.5, '#1e1615');
          vg.addColorStop(1, '#100a0a');
          ctx.fillStyle = vg;
          ctx.beginPath();
          ctx.roundRect(p.x, p.y + 2, p.w, p.h, 5);
          ctx.fill();
          ctx.strokeStyle = 'rgba(249, 115, 22, 0.55)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          for (let bx = p.x + 12; bx < p.x + p.w - 14; bx += 28) {
            ctx.moveTo(bx, p.y + 9);
            ctx.lineTo(bx + 10, p.y + 13);
            ctx.lineTo(bx + 18, p.y + 8);
          }
          ctx.stroke();
          ctx.fillStyle = '#573f35';
          ctx.beginPath(); ctx.roundRect(p.x - 1, p.y, p.w + 2, 5.5, 4); ctx.fill();
        } else {
          // Wet mossy fallen rainforest log
          const lg = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
          lg.addColorStop(0, '#4a3727');
          lg.addColorStop(0.55, '#2b1e14');
          lg.addColorStop(1, '#1a110b');
          ctx.fillStyle = lg;
          ctx.beginPath();
          ctx.roundRect(p.x, p.y + 3, p.w, p.h, 7);
          ctx.fill();
          ctx.strokeStyle = 'rgba(18, 11, 7, 0.55)';
          ctx.lineWidth = 1.2;
          for (let bx = p.x + 12; bx < p.x + p.w - 10; bx += 22) {
            ctx.beginPath(); ctx.moveTo(bx, p.y + 8); ctx.lineTo(bx + 12, p.y + 11); ctx.stroke();
          }
          const mg = ctx.createLinearGradient(p.x, p.y, p.x, p.y + 7);
          mg.addColorStop(0, '#4e7c3e');
          mg.addColorStop(1, '#26421d');
          ctx.fillStyle = mg;
          ctx.beginPath(); ctx.roundRect(p.x - 1, p.y, p.w + 2, 7.5, 5); ctx.fill();
        }
        ctx.restore();
      }

      // Stage-specific ambient particles (rainforest spores | twilight fireflies | rising volcano embers)
      for (const dm of dustMotes) {
        const mx = ((dm.x - scrollX * 0.3 + time * dm.spX) % W + W) % W;
        const my = stageIdx === 2
          ? ((groundY - ((dm.y + time * 32) % groundY)) + groundY) % groundY
          : ((dm.y + Math.sin(time * 1.4 + dm.ph) * 14) % groundY + groundY) % groundY;
        const alpha = 0.28 + 0.58 * (0.5 + 0.5 * Math.sin(time * 2.5 + dm.ph));
        const col = stageIdx === 2
          ? 'rgba(251, 146, 60,'
          : (stageIdx === 1 ? 'rgba(103, 232, 249,' : dm.hue);
        ctx.fillStyle = col + alpha.toFixed(2) + ')';
        ctx.beginPath();
        ctx.arc(mx, my, stageIdx === 2 ? dm.r * 1.15 : dm.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function drawHero() {
      const sz = heroSize();
      const footY = hero.y + 24;
      const running = Math.abs(hero.vx) > 25 && hero.grounded;
      const bob = running ? Math.sin(hero.stride * 1.25) * 3.5 : Math.sin(time * 2.6) * 1.2;
      const pitch = running ? hero.facing * 0.04 : (hero.grounded ? 0 : Math.max(-0.18, Math.min(0.18, hero.vy * 0.00032 * hero.facing)));

      // Ground contact AO shadow & subtle electric reflection beneath the solo hero
      const sScale = Math.max(0.32, 1 - (groundY - 24 - hero.y) / 240);
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
      ctx.beginPath();
      ctx.ellipse(hero.x, groundY + 3, sz.w * 0.40 * sScale, 9 * sScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      const eg = ctx.createRadialGradient(hero.x - hero.facing * 12, groundY + 2, 4, hero.x - hero.facing * 12, groundY + 2, sz.w * 0.45 * sScale);
      eg.addColorStop(0, hero.wingFlash > 0 ? 'rgba(125, 211, 252, 0.42)' : 'rgba(56, 189, 248, 0.22)');
      eg.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.ellipse(hero.x - hero.facing * 12, groundY + 2, sz.w * 0.45 * sScale, 14 * sScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(hero.x, footY + bob);
      ctx.rotate(pitch);
      // Always render the tiger at full solid opacity (damage shows via blood splash instead of transparency!)

      // Subtle glowing aura behind electric wings when bursting/gliding
      if (!hero.grounded || hero.wingFlash > 0 || hero.beamActive > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const ag = ctx.createRadialGradient(-hero.facing * sz.w * 0.14, -sz.h * 0.65, 6, -hero.facing * sz.w * 0.14, -sz.h * 0.65, sz.w * 0.5);
        ag.addColorStop(0, hero.beamActive > 0 ? 'rgba(254, 240, 138, 0.26)' : 'rgba(56, 189, 248, 0.30)');
        ag.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = ag;
        ctx.beginPath();
        ctx.arc(-hero.facing * sz.w * 0.14, -sz.h * 0.65, sz.w * 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Photorealistic Blue Saber-Toothed Tiger cutout PNG!
      ctx.save();
      ctx.scale(hero.facing, 1);
      if (hero.turretRecoil > 0) ctx.translate(-hero.turretRecoil * 0.35, 0);
      if (isReady(sprites.hero)) {
        ctx.drawImage(sprites.hero, -sz.w * 0.5, -sz.h + 4, sz.w, sz.h);
      }

      // Live crackling Tesla lightning arcs riding the realistic electric wings
      for (const pts of wingArcs) {
        drawBolt(
          pts,
          hero.wingFlash > 0 ? 2.1 : 1.25,
          pal.lightningOuter,
          hero.wingFlash > 0 ? '#fef08a' : pal.lightningCore
        );
      }

      // Big 3-slash volumetric plasma claw scratch arc when pressing F!
      if (hero.scratchTime > 0) {
        const p = 1 - hero.scratchTime / 0.24;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 1 - p * 0.68;
        ctx.lineCap = 'round';
        for (let k = -1; k <= 1; k++) {
          const rad = sz.w * (0.28 + p * 0.22);
          ctx.strokeStyle = 'rgba(34, 211, 238, 0.85)';
          ctx.lineWidth = 8 - p * 4;
          ctx.beginPath();
          ctx.arc(sz.w * 0.28, -sz.h * 0.32 + k * 11, rad, -0.82, 0.72);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3 - p * 1.6;
          ctx.beginPath();
          ctx.arc(sz.w * 0.28, -sz.h * 0.32 + k * 11, rad, -0.76, 0.64);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();

      // Subtle crimson under-attack aura wash while blood splash is active (keeps tiger 100% opaque)
      if (hero.bloodFlash > 0) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.65, hero.bloodFlash * 1.4);
        const bg = ctx.createRadialGradient(0, -sz.h * 0.42, sz.w * 0.08, 0, -sz.h * 0.42, sz.w * 0.48);
        bg.addColorStop(0, 'rgba(220, 38, 38, 0.58)');
        bg.addColorStop(0.55, 'rgba(153, 27, 27, 0.28)');
        bg.addColorStop(1, 'rgba(127, 29, 29, 0)');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(0, -sz.h * 0.42, sz.w * 0.48, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Poison mist aura on tiger when poisoned
      if (hero.poisonTimer > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const pg = ctx.createRadialGradient(0, -sz.h * 0.42, 8, 0, -sz.h * 0.42, sz.w * 0.42);
        pg.addColorStop(0, 'rgba(132, 204, 22, 0.30)');
        pg.addColorStop(0.6, 'rgba(168, 85, 247, 0.18)');
        pg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(0, -sz.h * 0.42, sz.w * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Invisible Armor Shield shimmering refractive shell!
      if (hero.shieldTimer > 0) {
        const blink = hero.shieldTimer < 1.2 && Math.floor(hero.shieldTimer * 10) % 2 === 0;
        const alpha = blink ? 0.35 : (hero.shieldBlockFlash > 0 ? 0.98 : 0.78);
        const rx = sz.w * 0.54;
        const ry = sz.h * 0.56;
        const cy = -sz.h * 0.48;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha;
        const sf = ctx.createRadialGradient(0, cy, rx * 0.25, 0, cy, rx);
        sf.addColorStop(0, 'rgba(125, 211, 252, 0.03)');
        sf.addColorStop(0.75, 'rgba(56, 189, 248, ' + (hero.shieldBlockFlash > 0 ? '0.28' : '0.11') + ')');
        sf.addColorStop(1, 'rgba(186, 230, 253, 0.42)');
        ctx.fillStyle = sf;
        ctx.beginPath(); ctx.ellipse(0, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = hero.shieldBlockFlash > 0 ? '#ffffff' : 'rgba(186, 230, 253, 0.78)';
        ctx.lineWidth = hero.shieldBlockFlash > 0 ? 3.2 : 2.0;
        ctx.beginPath(); ctx.ellipse(0, cy, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
        // Rotating optical glint arcs
        const ga = time * 2.8;
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.9)';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.ellipse(0, cy, rx - 3, ry - 3, 0, ga, ga + 0.8); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(0, cy, rx - 3, ry - 3, 0, ga + Math.PI, ga + Math.PI + 0.7); ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      const anchor = turretAnchor();
      if (mode === 'playing' && hero.beamActive <= 0) {
        const count = getGunCount();
        const mid = (count - 1) / 2;
        const step = spreadMode ? (upgrades.spread ? 0.14 : 0.16) : 0.014;
        ctx.save();
        ctx.lineWidth = 1.2;
        ctx.setLineDash([7, 7]);
        for (let i = 0; i < count; i++) {
          const idx = i - mid;
          const rayAng = hero.turretAngle + idx * step;
          ctx.strokeStyle = idx === 0 ? 'rgba(56, 189, 248, 0.30)' : 'rgba(56, 189, 248, 0.18)';
          ctx.beginPath();
          ctx.moveTo(anchor.x, anchor.y);
          ctx.lineTo(anchor.x + Math.cos(rayAng) * 155, anchor.y + Math.sin(rayAng) * 155);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.restore();
      }
      if (hero.muzzleFlash > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const r = hero.beamActive > 0 ? 36 : 22;
        const mg = ctx.createRadialGradient(anchor.x, anchor.y, 1, anchor.x, anchor.y, r);
        mg.addColorStop(0, '#ffffff');
        mg.addColorStop(0.35, 'rgba(103, 232, 249, 0.9)');
        mg.addColorStop(1, 'rgba(14, 165, 233, 0)');
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(anchor.x, anchor.y, r, 0, Math.PI * 2);
        ctx.fill();
        // 5-way muzzle flare spikes matching the multi-gun turret array
        const count = getGunCount();
        const mid = (count - 1) / 2;
        const step = spreadMode ? (upgrades.spread ? 0.14 : 0.16) : 0.06;
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        for (let i = 0; i < count; i++) {
          const rayAng = hero.turretAngle + (i - mid) * step;
          ctx.beginPath();
          ctx.moveTo(anchor.x, anchor.y);
          ctx.lineTo(anchor.x + Math.cos(rayAng) * (r * 1.15), anchor.y + Math.sin(rayAng) * (r * 1.15));
          ctx.stroke();
        }
        ctx.restore();
      }

      if (hero.poisonTimer > 0) {
        ctx.save();
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(18, 36, 12, 0.86)';
        ctx.beginPath();
        ctx.roundRect(hero.x - 62, footY - sz.h - 24, 124, 20, 10);
        ctx.fill();
        ctx.fillStyle = '#bef264';
        ctx.fillText('POISONED • Q cure', hero.x, footY - sz.h - 10);
        ctx.restore();
      }
      if (hero.shieldTimer > 0) {
        ctx.save();
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(8, 36, 52, 0.86)';
        ctx.beginPath();
        ctx.roundRect(hero.x - 42, footY - sz.h - (hero.poisonTimer > 0 ? 48 : 24), 84, 20, 10);
        ctx.fill();
        ctx.fillStyle = '#bae6fd';
        ctx.fillText('🛡 ' + hero.shieldTimer.toFixed(1) + 's', hero.x, footY - sz.h - (hero.poisonTimer > 0 ? 34 : 10));
        ctx.restore();
      }
    }

    function drawBloodSplashes() {
      for (const bs of bloodSplashes) {
        const t = 1 - bs.life / bs.maxLife;
        const a = Math.max(0, 1 - Math.pow(t, 1.35));
        ctx.save();
        ctx.globalAlpha = a * 0.92;
        // Core crimson burst ring
        const grad = ctx.createRadialGradient(bs.x, bs.y, 2, bs.x, bs.y, bs.r * 1.15);
        grad.addColorStop(0, 'rgba(239, 68, 68, 0.92)');
        grad.addColorStop(0.5, 'rgba(185, 28, 28, 0.78)');
        grad.addColorStop(1, 'rgba(127, 29, 29, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(bs.x, bs.y, bs.r * 1.15, 0, Math.PI * 2);
        ctx.fill();
        // Radial ink-like blood splatter streaks & droplets
        for (const dr of bs.drops) {
          const d = dr.dist * (0.4 + t * 0.85);
          const dx = bs.x + Math.cos(dr.ang) * d;
          const dy = bs.y + Math.sin(dr.ang) * d + t * t * 18;
          ctx.save();
          ctx.translate(dx, dy);
          ctx.rotate(dr.ang);
          ctx.fillStyle = dr.r > 8 ? '#b91c1c' : '#dc2626';
          ctx.beginPath();
          ctx.ellipse(0, 0, dr.r * dr.stretch * (1 - t * 0.35), dr.r * (1 - t * 0.45), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }
    }

    function drawDragon(d) {
      const sz = dragonSize(d);
      const isFlyer = d.kind === 'wyvern';
      const knocked = d.knockdownTimer > 0 && !d.isBoss;
      const hoverBob = isFlyer && !knocked && !d.frozen ? Math.sin(time * 5 + d.phase) * 5 : 0;

      // Ground contact AO shadow scaled by altitude above jungle floor!
      const alt = Math.max(0, groundY - (d.y + d.r));
      const sScale = Math.max(0.28, 1 - alt / 260);
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.46)';
      ctx.beginPath();
      ctx.ellipse(d.x, groundY + 3, sz.w * 0.36 * sScale, (d.isBoss ? 12 : 8) * sScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(d.x, d.y + hoverBob);
      if (d.kind === 'phantom') {
        ctx.globalAlpha = Math.max(0.10, d.cloakAlpha == null ? 1 : d.cloakAlpha);
      }
      if (knocked && !d.frozen) {
        ctx.rotate(Math.PI * 0.92 * (d.facing < 0 ? 1 : -1));
      } else if (d.knockdownTimer > 0 && d.isBoss && !d.frozen) {
        ctx.rotate(0.10 * Math.sin(time * 34));
      } else if ((d.kind === 'stalker' || d.kind === 'brute') && !d.frozen) {
        // Subtle heavy stride tilt
        ctx.rotate(Math.sin(time * (d.charging > 0 ? 18 : 10) + d.phase) * 0.035);
      }

      // Dramatic stage-specific rim glow behind bosses & telegraphs
      if (d.isBoss && d.tint) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const bg = ctx.createRadialGradient(0, 0, 12, 0, 0, sz.w * 0.56);
        bg.addColorStop(0, d.tint);
        bg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(0, 0, sz.w * 0.56, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if ((d.telegraph > 0) || (d.kind === 'phantom' && (d.cloakState === 'telegraph' || d.cloakState === 'beam'))) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const tg = ctx.createRadialGradient(d.facing * sz.w * 0.35, -sz.h * 0.08, 4, d.facing * sz.w * 0.35, -sz.h * 0.08, 36);
        tg.addColorStop(0, d.kind === 'brute' ? 'rgba(251, 191, 36, 0.7)' : 'rgba(163, 230, 53, 0.85)');
        tg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.arc(d.facing * sz.w * 0.35, -sz.h * 0.08, 36, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // All dragon PNGs face LEFT by default -> flip when facing RIGHT
      ctx.save();
      ctx.scale(d.facing < 0 ? 1 : -1, 1);
      const img = d.isBoss ? sprites.boss : sprites[d.kind];
      if (isReady(img)) {
        ctx.drawImage(img, -sz.w * 0.5, -sz.h * 0.56, sz.w, sz.h);
        // Subtle crisp additive hit-flash on damage
        if (d.hitFlash > 0) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.55;
          ctx.drawImage(img, -sz.w * 0.5, -sz.h * 0.56, sz.w, sz.h);
        }
      }
      ctx.restore();

      // Optical-camouflage shimmer outline while Phantom Venom-Drake is invisible
      if (d.kind === 'phantom' && (d.cloakAlpha == null ? 1 : d.cloakAlpha) < 0.5) {
        ctx.save();
        ctx.globalAlpha = 0.38;
        ctx.strokeStyle = '#a3e635';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 6]);
        ctx.beginPath();
        ctx.ellipse(0, 0, sz.w * 0.42, sz.h * 0.40, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Translucent crystalline ice block encasing frozen opponents!
      if (d.frozen) {
        const iw = sz.w * 0.94;
        const ih = sz.h * 1.02;
        const blink = hero.freezeTimer < 3.0 && Math.floor(hero.freezeTimer * 8) % 2 === 0;
        ctx.save();
        ctx.globalAlpha = blink ? 0.55 : 0.85;
        const ig = ctx.createLinearGradient(-iw * 0.5, -ih * 0.56, iw * 0.5, ih * 0.46);
        ig.addColorStop(0, 'rgba(224, 242, 254, 0.50)');
        ig.addColorStop(0.45, 'rgba(125, 211, 252, 0.28)');
        ig.addColorStop(1, 'rgba(14, 165, 233, 0.44)');
        ctx.fillStyle = ig;
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.95)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.roundRect(-iw * 0.5, -ih * 0.56, iw, ih, 10);
        ctx.fill();
        ctx.stroke();
        // Diagonal specular crystal glint
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-iw * 0.34, -ih * 0.42);
        ctx.lineTo(-iw * 0.08, -ih * 0.14);
        ctx.moveTo(-iw * 0.24, -ih * 0.46);
        ctx.lineTo(iw * 0.14, -ih * 0.06);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      // Non-boss compact HP bar
      if (!d.isBoss && d.hp < d.maxHp && (d.kind !== 'phantom' || d.cloakAlpha > 0.35)) {
        const bw = d.kind === 'brute' ? 46 : 34;
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.68)';
        ctx.fillRect(d.x - bw / 2, d.y - sz.h * 0.58 - 8, bw, 4);
        ctx.fillStyle = d.kind === 'phantom' ? '#c084fc' : '#a3e635';
        ctx.fillRect(d.x - bw / 2, d.y - sz.h * 0.58 - 8, bw * Math.max(0, d.hp / d.maxHp), 4);
        ctx.restore();
      }

      // Spinning dizzy stars when knocked down flat on the jungle floor!
      if (knocked) {
        ctx.save();
        ctx.translate(d.x, d.y - sz.h * 0.42 - 8);
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        for (let s = 0; s < 3; s++) {
          const sa = time * 6 + s * (Math.PI * 2 / 3);
          ctx.fillText('★', Math.cos(sa) * 16, Math.sin(sa) * 5.5);
        }
        ctx.restore();
      }
    }

    function drawPhantomBeams() {
      for (const d of dragons) {
        if (d.kind !== 'phantom' || d.knockdownTimer > 0 || d.frozen) continue;
        const sz = dragonSize(d);
        const mx = d.x + d.facing * sz.w * 0.43;
        const my = d.y - sz.h * 0.10;
        const len = Math.hypot(W, H);
        if (d.cloakState === 'telegraph') {
          ctx.save();
          ctx.strokeStyle = 'rgba(163, 230, 53, 0.78)';
          ctx.lineWidth = 2.4;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.moveTo(mx, my);
          ctx.lineTo(mx + Math.cos(d.beamAngle) * len, my + Math.sin(d.beamAngle) * len);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalCompositeOperation = 'lighter';
          const g = ctx.createRadialGradient(mx, my, 1, mx, my, 14);
          g.addColorStop(0, '#f7fee7'); g.addColorStop(0.5, '#84cc16'); g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(mx, my, 14, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        } else if (d.cloakState === 'beam') {
          const w = 14 + Math.sin(time * 42) * 3;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(mx, my);
          ctx.lineTo(mx + Math.cos(d.beamAngle) * len, my + Math.sin(d.beamAngle) * len);
          ctx.strokeStyle = 'rgba(168, 85, 247, 0.55)'; ctx.lineWidth = w * 2.3; ctx.stroke();
          ctx.strokeStyle = 'rgba(132, 204, 22, 0.92)'; ctx.lineWidth = w * 1.15; ctx.stroke();
          ctx.strokeStyle = '#f7fee7'; ctx.lineWidth = w * 0.44; ctx.stroke();
          ctx.restore();
        }
      }
    }

    function drawBeam(dt) {
      if (hero.beamActive <= 0) return;
      const anchor = turretAnchor();
      const maxLen = Math.hypot(W, H);
      const count = getGunCount();
      const mid = (count - 1) / 2;
      const beams = [];

      if (spreadMode) {
        const step = upgrades.spread ? 0.105 : 0.125;
        for (let i = 0; i < count; i++) {
          const idx = i - mid;
          const ang = hero.turretAngle + idx * step;
          const width = idx === 0
            ? (14 + upgrades.beam * 3.5 + Math.sin(time * 52) * 2.5)
            : (8.5 + upgrades.beam * 2.2 + Math.sin(time * 52 + i) * 1.5);
          beams.push({ ang: ang, width: width });
        }
      } else {
        beams.push({
          ang: hero.turretAngle,
          width: 24 + upgrades.beam * 5.5 + Math.sin(time * 52) * 3.5
        });
      }

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (const b of beams) {
        const ex = anchor.x + Math.cos(b.ang) * maxLen;
        const ey = anchor.y + Math.sin(b.ang) * maxLen;
        ctx.beginPath(); ctx.moveTo(anchor.x, anchor.y); ctx.lineTo(ex, ey);
        ctx.strokeStyle = 'rgba(14, 165, 233, 0.40)'; ctx.lineWidth = b.width * 2.3; ctx.stroke();
        ctx.strokeStyle = 'rgba(103, 232, 249, 0.94)'; ctx.lineWidth = b.width; ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = b.width * 0.46; ctx.stroke();
      }
      ctx.restore();

      if (mode !== 'playing') return;
      hero.beamDamageCd -= dt;
      if (hero.beamDamageCd <= 0) {
        hero.beamDamageCd = 0.085;
        const baseDmg = spreadMode ? (1.7 + upgrades.beam * 0.65) : (2.35 + upgrades.beam * 0.85);
        for (let i = dragons.length - 1; i >= 0; i--) {
          const d = dragons[i];
          const px = d.x - anchor.x, py = d.y - anchor.y;
          let hits = 0;
          for (const b of beams) {
            const dx = Math.cos(b.ang), dy = Math.sin(b.ang);
            if (px * dx + py * dy >= 0 && Math.abs(px * dy - py * dx) <= d.r + b.width * 0.65) hits++;
          }
          if (hits > 0) {
            let lbl = null;
            if (d.kind === 'phantom' && d.cloakAlpha < 0.7) lbl = 'REVEALED!';
            if (d.kind === 'phantom') { d.revealTimer = 3.4; d.cloakAlpha = 1; d.cloakState = 'visible'; }
            damageDragon(d, i, baseDmg * (hits > 1 ? 1.3 : 1), true, lbl);
            spawnSparks(d.x, d.y, 5, '#fef08a', 175, 200);
          }
        }
        for (let i = enemyProjectiles.length - 1; i >= 0; i--) {
          const ep = enemyProjectiles[i];
          const px = ep.x - anchor.x, py = ep.y - anchor.y;
          let hit = false;
          for (const b of beams) {
            const dx = Math.cos(b.ang), dy = Math.sin(b.ang);
            if (px * dx + py * dy >= 0 && Math.abs(px * dy - py * dx) <= ep.r + b.width * 0.7) { hit = true; break; }
          }
          if (hit) {
            spawnSparks(ep.x, ep.y, 6, '#67e8f9', 150);
            enemyProjectiles.splice(i, 1);
          }
        }
      }
    }

    function wrapText(text, x, y, maxWidth, lineHeight) {
      const words = text.split(' '); let line = ''; let cy = y;
      for (let i = 0; i < words.length; i++) {
        const test = line + words[i] + ' ';
        if (ctx.measureText(test).width > maxWidth && i > 0) { ctx.fillText(line.trim(), x, cy); line = words[i] + ' '; cy += lineHeight; }
        else line = test;
      }
      ctx.fillText(line.trim(), x, cy);
    }

    function drawUpgradeOverlay() {
      ctx.save(); ctx.fillStyle = pal.overlayBg; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center'; ctx.fillStyle = '#fef08a'; ctx.font = 'bold 19px system-ui, sans-serif';
      ctx.fillText('Stage ' + stage + ' Cleared! Choose an Upgrade', W / 2, H * 0.18);
      upgradeRects = [];
      const count = upgradeChoices.length, gap = 12;
      const cw = Math.min(198, (W - 36 - gap * (count - 1)) / count);
      const ch = Math.min(138, H * 0.42);
      const sx = W / 2 - (cw * count + gap * (count - 1)) / 2, sy = H * 0.28;
      for (let i = 0; i < count; i++) {
        const u = upgradeChoices[i], rx = sx + i * (cw + gap);
        upgradeRects.push({ x: rx, y: sy, w: cw, h: ch });
        const hovered = pointer.active && pointer.x >= rx && pointer.x <= rx + cw && pointer.y >= sy && pointer.y <= sy + ch;
        ctx.fillStyle = hovered ? 'rgba(14, 48, 56, 0.96)' : 'rgba(8, 22, 24, 0.94)';
        ctx.strokeStyle = hovered ? '#fde047' : '#38bdf8';
        ctx.lineWidth = hovered ? 2.6 : 2;
        ctx.beginPath(); ctx.roundRect(rx, sy, cw, ch, 12); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#7dd3fc'; ctx.font = 'bold 12px system-ui, sans-serif'; ctx.fillText('[' + (i + 1) + '] ' + u.tag, rx + cw / 2, sy + 24);
        ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.fillText(u.title, rx + cw / 2, sy + 52, cw - 14);
        ctx.fillStyle = '#bbf7d0'; ctx.font = '12px system-ui, sans-serif'; wrapText(u.desc, rx + cw / 2, sy + 78, cw - 16, 16);
      }
      ctx.fillStyle = pal.overlaySub; ctx.font = '12px system-ui, sans-serif';
      ctx.fillText('Click a card, or press 1, 2, 3, or Space', W / 2, sy + ch + 26);
      ctx.restore();
    }

    function drawPauseOverlay() {
      ctx.save();
      ctx.fillStyle = pal.overlayBg;
      ctx.fillRect(0, 0, W, H);
      pauseRects = [];

      const cw = Math.min(360, W - 32);
      const ch = 222;
      const cx = W / 2 - cw / 2;
      const cy = H / 2 - ch / 2;
      ctx.fillStyle = 'rgba(7, 22, 26, 0.94)';
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(cx, cy, cw, ch, 16); ctx.fill(); ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.fillText('PAUSED', W / 2, cy + 44);

      ctx.fillStyle = '#d1fae5';
      ctx.font = '13px system-ui, sans-serif';
      ctx.fillText('Stage ' + stage + ' · Wave ' + stageWave + '  •  KO: ' + koCount + '  •  Score: ' + score, W / 2, cy + 72);

      // Weapon mode pill
      const modeText = getGunCount() + '-Gun ' + (spreadMode ? 'Spread Mode' : 'Focused Mode');
      const pw = Math.min(cw - 48, 210);
      ctx.fillStyle = 'rgba(8, 145, 178, 0.28)';
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.roundRect(W / 2 - pw / 2, cy + 88, pw, 26, 13); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#67e8f9';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillText(modeText, W / 2, cy + 105);

      // Resume & Restart buttons
      const bw = Math.min(138, (cw - 52) / 2);
      const bh = 40;
      const by = cy + 134;
      const gap = 14;
      const buttons = [
        { id: 'resume', label: '▶ Resume', x: W / 2 - bw - gap / 2, primary: true },
        { id: 'restart', label: '↺ Restart', x: W / 2 + gap / 2, primary: false }
      ];
      for (const btn of buttons) {
        pauseRects.push({ id: btn.id, x: btn.x, y: by, w: bw, h: bh });
        const hovered = pointer.active && pointer.x >= btn.x && pointer.x <= btn.x + bw && pointer.y >= by && pointer.y <= by + bh;
        ctx.fillStyle = btn.primary
          ? (hovered ? '#06b6d4' : '#0891b2')
          : (hovered ? 'rgba(51, 65, 85, 0.95)' : 'rgba(30, 41, 59, 0.9)');
        ctx.strokeStyle = hovered ? '#fde047' : (btn.primary ? '#a5f3fc' : 'rgba(148, 163, 184, 0.5)');
        ctx.lineWidth = hovered ? 2.2 : 1.5;
        ctx.beginPath(); ctx.roundRect(btn.x, by, bw, bh, 10); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 14px system-ui, sans-serif';
        ctx.fillText(btn.label, btn.x + bw / 2, by + 25);
      }

      ctx.fillStyle = pal.overlaySub;
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText('Press P or Esc to resume', W / 2, cy + 198);
      ctx.restore();
    }

    function scrollWorld(dx) {
      scrollX += dx;
      for (const p of platforms) {
        p.x -= dx;
        if (p.x + p.w < -24) p.x = W + 24 + Math.random() * 50;
        else if (p.x > W + 40) p.x = -p.w - 24 - Math.random() * 50;
      }
      for (const d of dragons) {
        d.x = Math.min(Math.max(d.x - dx, -110), W + 160);
        if (d.targetX != null) d.targetX = Math.min(Math.max(d.targetX - dx, 60), W - 50);
      }
      for (const dr of drops) dr.x -= dx;
      for (const ap of acidPools) ap.x -= dx;
      for (const pc of poisonClouds) pc.x -= dx;
      for (const pr of projectiles) pr.x -= dx;
      for (const ep of enemyProjectiles) ep.x -= dx;
      for (const pt of particles) pt.x -= dx;
      for (const bs of bloodSplashes) bs.x -= dx;
      for (const f of floats) f.x -= dx;
      for (const sw of shockwaves) sw.x -= dx;
      for (const b of bolts) {
        for (const pt of b.pts) pt.x -= dx;
      }
    }

    let lastTs = performance.now(), hudTick = 0, rafId = null;

    function tick(ts) {
      const rawDt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      if (mode !== 'paused' && hitStop > 0) {
        hitStop -= rawDt;
        rafId = requestAnimationFrame(tick);
        return;
      }
      const dt = mode === 'paused' ? 0 : rawDt;
      if (mode !== 'paused') {
        time += dt;
        crackleTick -= dt;
        if (crackleTick <= 0) { crackleTick = 0.065; refreshWingArcs(); }
      }

      if (mode === 'playing') {
        let moveX = 0;
        if (keys['a'] || keys['arrowleft']) moveX -= 1;
        if (keys['d'] || keys['arrowright']) moveX += 1;
        if (vInput.move !== 0) moveX = vInput.move;
        if (moveX !== 0) {
          userActed = true;
          hero.vx = moveX * (hero.poisonTimer > 0 ? 210 : 265);
          hero.facing = moveX > 0 ? 1 : -1;
          scrollX += moveX * 52 * dt;
          if (hero.grounded && Math.random() < 0.35) spawnDust(hero.x - hero.facing * 24, groundY + 2, 1, -hero.facing);
        } else if (hero.pounceTime <= 0 && hero.scratchTime <= 0) {
          hero.vx *= 0.8;
          scrollX += 14 * dt;
        }

        const holdingJump = keys['w'] || keys['arrowup'] || keys[' '] || vInput.jumpHeld;
        hero.vy = Math.min(620, hero.vy + ((holdingJump && hero.vy > 0 && !hero.grounded) ? 430 : 1280) * dt);
        const prevY = hero.y;
        const nextX = hero.x + hero.vx * dt;
        const bossActive = dragons.some(function (d) { return d.isBoss; });
        if (!bossActive && nextX > W * 0.64 && hero.vx > 0) {
          const shift = nextX - W * 0.64;
          hero.x = W * 0.64;
          scrollWorld(shift);
        } else if (!bossActive && nextX < W * 0.22 && hero.vx < 0) {
          const shift = nextX - W * 0.22;
          hero.x = W * 0.22;
          scrollWorld(shift);
        } else {
          hero.x = Math.min(Math.max(nextX, 42), W - 42);
        }
        hero.y += hero.vy * dt;
        hero.grounded = false;
        if (hero.vy >= 0 && !(keys['s'] || keys['arrowdown'])) {
          for (const p of platforms) {
            if (hero.x >= p.x - 10 && hero.x <= p.x + p.w + 10 && prevY + 24 <= p.y + 8 && hero.y + 24 >= p.y) {
              hero.y = p.y - 24; hero.vy = 0; hero.grounded = true; hero.jumpsLeft = 2;
            }
          }
        }
        if (hero.y >= groundY - 24) {
          if (prevY < groundY - 28 && hero.vy > 240) spawnDust(hero.x, groundY + 2, 8, 0);
          hero.y = groundY - 24; hero.vy = 0; hero.grounded = true; hero.jumpsLeft = 2;
        }

        hero.stride += dt * 16;
        hero.invuln = Math.max(0, hero.invuln - dt);
        hero.fireCd = Math.max(0, hero.fireCd - dt);
        hero.turretRecoil = Math.max(0, hero.turretRecoil - dt * 36);
        hero.muzzleFlash = Math.max(0, hero.muzzleFlash - dt);
        hero.beamActive = Math.max(0, hero.beamActive - dt);
        hero.pounceCd = Math.max(0, hero.pounceCd - dt);
        hero.pounceTime = Math.max(0, hero.pounceTime - dt);
        hero.scratchCd = Math.max(0, hero.scratchCd - dt);
        hero.scratchTime = Math.max(0, hero.scratchTime - dt);
        hero.wingCd = Math.max(0, hero.wingCd - dt);
        hero.wingFlash = Math.max(0, hero.wingFlash - dt);
        hero.ultFlash = Math.max(0, hero.ultFlash - dt);
        hero.bloodFlash = Math.max(0, hero.bloodFlash - dt);
        hero.shieldBlockFlash = Math.max(0, hero.shieldBlockFlash - dt);
        if (hero.shieldTimer > 0) {
          hero.shieldTimer -= dt;
          if (hero.shieldTimer <= 0) {
            hero.shieldTimer = 0;
            hero.shieldCd = 12.0;
            if (audio) audio.shieldOff();
            floats.push({ x: hero.x, y: hero.y - 46, text: 'SHIELD DOWN', color: '#94a3b8', life: 0.85, maxLife: 0.85 });
            pushHud();
          }
        } else if (hero.shieldCd > 0) {
          hero.shieldCd = Math.max(0, hero.shieldCd - dt);
        }
        if (hero.freezeTimer > 0) {
          hero.freezeTimer -= dt;
          if (hero.freezeTimer <= 0) {
            hero.freezeTimer = 0;
            hero.freezeCd = 18.0;
            for (const d of dragons) d.frozen = false;
            if (audio) audio.freezeOff();
            floats.push({ x: hero.x, y: hero.y - 54, text: 'FREEZE ENDED', color: '#bae6fd', life: 0.9, maxLife: 0.9 });
            pushHud();
          }
        } else if (hero.freezeCd > 0) {
          hero.freezeCd = Math.max(0, hero.freezeCd - dt);
        }
        hero.laserCharge = Math.min(100, hero.laserCharge + (6.5 + upgrades.beam * 3.5) * dt);
        hero.ultCharge = Math.min(100, hero.ultCharge + 3.2 * dt);

        if (hero.poisonTimer > 0) {
          hero.poisonTimer = Math.max(0, hero.poisonTimer - dt);
          if (Math.random() < 0.25) {
            particles.push({
              x: hero.x + (Math.random() - 0.5) * 38,
              y: hero.y + (Math.random() - 0.5) * 28,
              vx: (Math.random() - 0.5) * 24,
              vy: -38 - Math.random() * 28,
              life: 0.45, maxLife: 0.45, r: 2.2 + Math.random() * 2.2,
              color: Math.random() < 0.5 ? '#84cc16' : '#c084fc'
            });
          }
          hero.poisonTickCd -= dt;
          if (hero.poisonTickCd <= 0 && hero.poisonTimer > 0.1) {
            hero.poisonTickCd = 99; hero.hp = Math.max(0, hero.hp - 1);
            hero.bloodFlash = Math.max(hero.bloodFlash, 0.26);
            spawnSparks(hero.x, hero.y - 8, 12, '#84cc16', 145);
            floats.push({ x: hero.x, y: hero.y - 44, text: 'POISON -1', color: '#bef264', life: 0.85, maxLife: 0.85 });
            if (audio) audio.heroHit();
            if (hero.hp <= 0) mode = 'gameover';
            pushHud();
          }
        }

        hero.turretAngle = computeAimAngle();

        if (pointer.down || keys['j'] || keys['z'] || vInput.fireHeld) fireLaserBolt();

        if (hero.pounceTime > 0) {
          for (let i = dragons.length - 1; i >= 0; i--) {
            const d = dragons[i];
            if (Math.hypot(d.x - (hero.x + hero.facing * 24), d.y - hero.y) < d.r + 34) {
              hero.pounceTime = 0;
              hero.laserCharge = Math.min(100, hero.laserCharge + 18 + upgrades.fangs * 8);
              hero.ultCharge = Math.min(100, hero.ultCharge + 2);
              knockdownDragon(d, hero.facing, 1.55);
              damageDragon(d, i, 3.6 + upgrades.fangs * 1.6, true, 'FANG!');
              hitStop = 0.03; shakeTime = 0.16; shakeMag = 5; break;
            }
          }
        }

        if (bannerTimer > 0) bannerTimer = Math.max(0, bannerTimer - dt);
        if (waveSpawnLeft > 0) {
          const liveNonBoss = dragons.filter(function (d) { return !d.isBoss; }).length;
          spawnCd -= dt;
          if (spawnCd <= 0 && liveNonBoss < 11) {
            spawnDragon(); waveSpawnLeft--;
            if (waveSpawnLeft > 0 && liveNonBoss < 9 && Math.random() < 0.45) {
              spawnDragon(); waveSpawnLeft--;
            }
            spawnCd = Math.max(0.38, 0.85 - stage * 0.08);
          }
        } else if (dragons.length === 0 && !bossSpawned) {
          if (stageWave < 2) {
            stageWave += 1;
            waveSpawnLeft = endless ? 15 : (11 + stage * 2);
            spawnCd = 0.45;
            showBanner('Wave ' + stageWave + ' — Mutant Army!', 1.9);
          } else spawnBoss();
        }

        for (let i = projectiles.length - 1; i >= 0; i--) {
          const p = projectiles[i]; p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
          if (p.life <= 0 || p.x < -30 || p.x > W + 30 || p.y < -30 || p.y > groundY + 12) { projectiles.splice(i, 1); continue; }
          for (let j = dragons.length - 1; j >= 0; j--) {
            const d = dragons[j];
            if (p.hitIds && p.hitIds.indexOf(d.id) !== -1) continue;
            if (Math.hypot(p.x - d.x, p.y - d.y) < d.r + 12) {
              if (p.hitIds) p.hitIds.push(d.id);
              if (d.kind === 'phantom' && d.cloakAlpha < 0.5) d.cloakAlpha = 0.72;
              damageDragon(d, j, p.dmg, false, null);
              p.hitsLeft = (p.hitsLeft == null ? 1 : p.hitsLeft) - 1;
              if (p.hitsLeft <= 0) { projectiles.splice(i, 1); break; }
            }
          }
        }

        for (let i = dragons.length - 1; i >= 0; i--) {
          const d = dragons[i]; d.hitFlash = Math.max(0, d.hitFlash - dt);
          if (d.frozen) continue;
          if (d.knockdownTimer > 0) {
            d.knockdownTimer = Math.max(0, d.knockdownTimer - dt);
            if (!d.isBoss) {
              d.x = Math.min(Math.max(d.x + (d.fallVelX || 0) * dt, 34), W - 34);
              d.fallVelX = (d.fallVelX || 0) * 0.88;
              d.fallVelY = Math.min(480, (d.fallVelY || 0) + 920 * dt);
              d.y += d.fallVelY * dt;
              if (d.y > groundY - 14) { d.y = groundY - 14; d.fallVelY = 0; }
            }
            continue;
          }
          d.facing = hero.x < d.x ? -1 : 1;

          if (d.kind === 'phantom') {
            const sz = dragonSize(d);
            if (d.revealTimer > 0) d.revealTimer = Math.max(0, d.revealTimer - dt);
            if (d.cloakState === 'visible') {
              d.cloakAlpha = Math.min(1, d.cloakAlpha + dt * 3.5); d.stateTimer -= dt;
              const tx = W * 0.72 + Math.sin(time * 1.1 + d.phase) * 84;
              d.x += Math.sign(tx - d.x) * Math.min(Math.abs(tx - d.x), d.sp * dt);
              d.y += ((d.baseY + Math.sin(time * 2.2 + d.phase) * 18) - d.y) * Math.min(1, dt * 4);
              if (d.stateTimer <= 0) {
                if (d.revealTimer <= 0) {
                  d.cloakState = 'cloaked'; d.stateTimer = 1.45 + Math.random() * 0.5;
                  d.targetX = Math.max(W * 0.52, Math.min(W - 60, W * (0.55 + Math.random() * 0.34)));
                  d.targetY = Math.max(66, groundY - 58 - Math.random() * 82);
                  if (audio) audio.cloak();
                } else { d.cloakState = 'telegraph'; d.stateTimer = 0.68; }
              }
            } else if (d.cloakState === 'cloaked') {
              d.cloakAlpha = Math.max(0.11, d.cloakAlpha - dt * 2.8);
              const tdx = (d.targetX || W * 0.7) - d.x, tdy = (d.targetY || groundY - 90) - d.y, dist = Math.hypot(tdx, tdy) || 1;
              if (dist > 8) { d.x += (tdx / dist) * d.sp * 1.55 * dt; d.y += (tdy / dist) * d.sp * 1.55 * dt; }
              if (Math.random() < 0.28) particles.push({ x: d.x + (Math.random() - 0.5) * 32, y: d.y + (Math.random() - 0.5) * 20, vx: (Math.random() - 0.5) * 18, vy: -14 - Math.random() * 14, life: 0.35, maxLife: 0.35, r: 1.8, color: Math.random() < 0.5 ? '#a3e635' : '#a855f7' });
              d.stateTimer -= dt;
              if (d.stateTimer <= 0) { d.cloakState = 'telegraph'; d.stateTimer = 0.68; d.beamCloudSpawned = false; }
            } else if (d.cloakState === 'telegraph') {
              d.cloakAlpha = Math.min(1, d.cloakAlpha + dt * 4.5);
              if (d.stateTimer > 0.24) d.beamAngle = Math.atan2(hero.y - (d.y - sz.h * 0.10), hero.x - (d.x + d.facing * sz.w * 0.43));
              d.stateTimer -= dt;
              if (d.stateTimer <= 0) { d.cloakState = 'beam'; d.stateTimer = 0.68; d.beamDmgCd = 0; if (audio) audio.poisonBeam(); }
            } else if (d.cloakState === 'beam') {
              d.cloakAlpha = 1; d.stateTimer -= dt;
              const mx = d.x + d.facing * sz.w * 0.43, my = d.y - sz.h * 0.10;
              const bdx = Math.cos(d.beamAngle), bdy = Math.sin(d.beamAngle);
              if (!d.beamCloudSpawned && bdy > 0.08) {
                const tFloor = (groundY - 10 - my) / bdy;
                if (tFloor > 0) { poisonClouds.push({ x: Math.min(Math.max(mx + bdx * tFloor, 30), W - 30), y: groundY - 18, r: 44, life: 3.0, maxLife: 3.0 }); d.beamCloudSpawned = true; }
              }
              d.beamDmgCd -= dt;
              const px = hero.x - mx, py = hero.y - my;
              if (px * bdx + py * bdy >= 0 && Math.abs(px * bdy - py * bdx) <= 24 && d.beamDmgCd <= 0) {
                d.beamDmgCd = 0.45; damageHero(hero.x, hero.y); applyPoison(3.2);
              }
              if (d.stateTimer <= 0) { d.cloakState = 'visible'; d.stateTimer = 0.85; }
            }
          } else if (d.isBoss) {
            const stopX = W - 125;
            if (d.x > stopX) d.x -= d.sp * dt;
            else d.x += Math.sin(time * 1.2) * 28 * dt;
            d.attackCd -= dt;
            if (d.breathTelegraph > 0) {
              d.breathTelegraph -= dt;
              if (d.breathTelegraph <= 0) { d.breathTimer = 0.85; if (audio) audio.bossRoar(); }
            } else if (d.breathTimer > 0) {
              d.breathTimer -= dt;
              if (Math.random() < 0.28) {
                const ang = Math.atan2(hero.y - d.y, hero.x - (d.x - 45)) + (Math.random() - 0.5) * 0.2;
                enemyProjectiles.push({ x: d.x - 54, y: d.y - 10, vx: Math.cos(ang) * 275, vy: Math.sin(ang) * 275, r: 9, color: d.barColor || '#f97316' });
              }
            } else if (d.attackCd <= 0) {
              d.attackCd = d.kind === 'rex' ? 2.1 : 1.7;
              if (d.kind === 'dreadwing') d.breathTelegraph = 0.65;
              else {
                const shots = d.kind === 'hydra' ? 3 : 2;
                for (let s = 0; s < shots; s++) {
                  const ang = Math.atan2(hero.y - d.y, hero.x - (d.x - 48)) + (s - (shots - 1) / 2) * 0.22;
                  enemyProjectiles.push({ x: d.x - 52, y: d.y - 14, vx: Math.cos(ang) * 245, vy: Math.sin(ang) * 245, r: 8, color: d.barColor || '#a3e635' });
                }
              }
            }
          } else if (d.kind === 'wyvern') {
            const targetX = W * 0.72 + Math.sin(time * 0.9 + d.phase) * 86;
            d.x += Math.sign(targetX - d.x) * Math.min(Math.abs(targetX - d.x), d.sp * dt);
            d.y = d.baseY + Math.sin(time * 2.5 + d.phase) * 18;
            d.attackCd -= dt;
            if (d.telegraph > 0) {
              d.telegraph -= dt;
              if (d.telegraph <= 0) {
                const ang = Math.atan2(hero.y - d.y, hero.x - d.x);
                enemyProjectiles.push({ x: d.x + d.facing * 28, y: d.y + 4, vx: Math.cos(ang) * 215, vy: Math.sin(ang) * 215, r: 7, color: '#84cc16', acid: true });
                d.attackCd = 2.4 + Math.random() * 0.8;
              }
            } else if (d.attackCd <= 0) d.telegraph = 0.45;
          } else if (d.kind === 'brute') {
            if (d.telegraph > 0) { d.telegraph -= dt; if (d.telegraph <= 0) d.charging = 0.7; }
            else if (d.charging > 0) {
              d.charging -= dt; d.x += d.facing * d.sp * 2.35 * dt;
              if (Math.random() < 0.4) spawnDust(d.x, groundY + 2, 1, -d.facing);
            } else {
              d.x += d.facing * d.sp * dt; d.attackCd -= dt;
              if (d.attackCd <= 0 && Math.abs(d.x - hero.x) < 280) { d.telegraph = 0.48; d.attackCd = 2.8; }
            }
          } else {
            d.x += d.facing * d.sp * dt;
            if (Math.random() < 0.16) spawnDust(d.x, groundY + 2, 1, -d.facing);
          }

          if (Math.hypot(d.x - hero.x, d.y - hero.y) < d.r + 22) damageHero(hero.x, hero.y);
        }

        for (let i = enemyProjectiles.length - 1; i >= 0; i--) {
          const ep = enemyProjectiles[i]; ep.x += ep.vx * dt; ep.y += ep.vy * dt;
          if (ep.acid && ep.y >= groundY - 4) { acidPools.push({ x: ep.x, w: 50, life: 2.8 }); spawnSparks(ep.x, groundY - 4, 8, '#a3e635', 110); enemyProjectiles.splice(i, 1); continue; }
          if (ep.x < -30 || ep.x > W + 30 || ep.y < -30 || ep.y > H + 30) { enemyProjectiles.splice(i, 1); continue; }
          if (Math.hypot(ep.x - hero.x, ep.y - hero.y) < ep.r + 22) { damageHero(ep.x, ep.y); enemyProjectiles.splice(i, 1); continue; }
        }

        for (let i = acidPools.length - 1; i >= 0; i--) {
          const ap = acidPools[i]; ap.life -= dt;
          if (ap.life <= 0) { acidPools.splice(i, 1); continue; }
          if (hero.grounded && Math.abs(hero.x - ap.x) < ap.w * 0.48) damageHero(hero.x, groundY - 8);
        }

        for (let i = poisonClouds.length - 1; i >= 0; i--) {
          const pc = poisonClouds[i]; pc.life -= dt;
          if (pc.life <= 0) { poisonClouds.splice(i, 1); continue; }
          if (Math.hypot(hero.x - pc.x, hero.y - pc.y) < pc.r + 14) applyPoison(3.0);
        }

        for (let i = drops.length - 1; i >= 0; i--) {
          const dr = drops[i]; dr.life -= dt; dr.vy = Math.min(340, dr.vy + 700 * dt); dr.y += dr.vy * dt;
          if (dr.y > groundY - 14) { dr.y = groundY - 14; dr.vy = 0; }
          if (dr.life <= 0) { drops.splice(i, 1); continue; }
          if (Math.hypot(dr.x - hero.x, dr.y - hero.y) < 38) {
            if (dr.kind === 'med') {
              hero.hp = Math.min(hero.maxHp, hero.hp + 3);
              if (hero.poisonTimer > 0) { hero.poisonTimer = 0; if (audio) audio.poisonCure(); }
              floats.push({ x: dr.x, y: dr.y - 16, text: '+3 HP', color: '#4ade80', life: 0.75, maxLife: 0.75 });
            } else {
              hero.laserCharge = Math.min(100, hero.laserCharge + 30);
              hero.ultCharge = Math.min(100, hero.ultCharge + 18);
              score += 25;
              floats.push({ x: dr.x, y: dr.y - 16, text: '+CHARGE', color: '#67e8f9', life: 0.75, maxLife: 0.75 });
            }
            spawnSparks(dr.x, dr.y, 12, dr.kind === 'med' ? '#4ade80' : '#67e8f9', 150);
            if (audio) audio.pickup();
            drops.splice(i, 1); pushHud();
          }
        }
        if (userActed && hintAlpha > 0) hintAlpha = Math.max(0, hintAlpha - dt * 1.1);
      }

      // Effects update (frozen while paused)
      if (mode !== 'paused') {
        for (let i = shockwaves.length - 1; i >= 0; i--) { const sw = shockwaves[i]; sw.life -= dt; sw.r += (sw.maxR - sw.r) * Math.min(1, dt * 12); if (sw.life <= 0) shockwaves.splice(i, 1); }
        for (let i = bloodSplashes.length - 1; i >= 0; i--) {
          const bs = bloodSplashes[i]; bs.life -= dt;
          bs.r += (bs.maxR - bs.r) * Math.min(1, dt * 14);
          if (bs.life <= 0) bloodSplashes.splice(i, 1);
        }
        for (let i = bolts.length - 1; i >= 0; i--) { bolts[i].life -= dt; if (bolts[i].life <= 0) bolts.splice(i, 1); }
        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i]; p.life -= dt;
          p.x += p.vx * dt; p.y += p.vy * dt;
          if (p.grav) p.vy += p.grav * dt;
          p.vx *= 0.94;
          if (p.life <= 0) particles.splice(i, 1);
        }
        for (let i = floats.length - 1; i >= 0; i--) { const f = floats[i]; f.life -= dt; f.y -= 28 * dt; if (f.life <= 0) floats.splice(i, 1); }
      }

      // Render frame
      ctx.save();
      if (mode !== 'paused' && shakeTime > 0) {
        shakeTime -= dt;
        ctx.translate((Math.random() - 0.5) * shakeMag * 2, (Math.random() - 0.5) * shakeMag * 2);
      }

      drawRealisticJungle();

      // Sizzling acid puddles on wet jungle floor
      for (const ap of acidPools) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const ag = ctx.createRadialGradient(ap.x, groundY + 1, 2, ap.x, groundY + 1, ap.w * 0.55);
        ag.addColorStop(0, 'rgba(190, 242, 100, 0.85)');
        ag.addColorStop(0.6, 'rgba(101, 163, 13, 0.55)');
        ag.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = ag;
        ctx.beginPath(); ctx.ellipse(ap.x, groundY + 2, ap.w * 0.55, 7, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // Swirling toxic Poison Clouds
      for (const pc of poisonClouds) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, pc.life / 0.8) * 0.58;
        const pg = ctx.createRadialGradient(pc.x, pc.y, 4, pc.x, pc.y, pc.r);
        pg.addColorStop(0, 'rgba(163, 230, 53, 0.72)');
        pg.addColorStop(0.55, 'rgba(168, 85, 247, 0.45)');
        pg.addColorStop(1, 'rgba(88, 28, 135, 0)');
        ctx.fillStyle = pg;
        ctx.beginPath(); ctx.arc(pc.x, pc.y, pc.r + Math.sin(time * 4 + pc.x) * 5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // Energy / Med drops with realistic halo
      for (const dr of drops) {
        const by = dr.y + Math.sin(time * 5 + dr.x) * 4;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(dr.x, by, 1, dr.x, by, 18);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.4, dr.kind === 'med' ? 'rgba(34, 197, 94, 0.85)' : 'rgba(6, 182, 212, 0.85)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(dr.x, by, 18, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(dr.kind === 'med' ? '+' : '⚡', dr.x, by + 0.5);
      }

      // Shockwaves
      for (const sw of shockwaves) {
        const a = Math.max(0, sw.life / sw.maxLife);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(103, 232, 249, ' + (a * 0.92) + ')';
        ctx.lineWidth = 4.5 * a + 1.2;
        ctx.beginPath(); ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      // Photorealistic Mutant Dragons + Poison Beams
      for (const d of dragons) drawDragon(d);
      drawPhantomBeams();

      // Enemy projectiles (additive volumetric orbs)
      for (const ep of enemyProjectiles) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(ep.x, ep.y, 1, ep.x, ep.y, ep.r * 2.2);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, ep.color || '#a3e635'); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(ep.x, ep.y, ep.r * 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // Solo Photorealistic Blue Saber-Toothed Tiger + 5-Gun Spread Hyper Beams + Blood Splashes
      drawHero();
      drawBloodSplashes();
      drawBeam(mode === 'playing' ? dt : 0);

      // Laser bolts (volumetric glowing rounds)
      for (const p of projectiles) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(p.x, p.y); ctx.rotate(p.ang);
        ctx.fillStyle = 'rgba(34, 211, 238, 0.65)';
        ctx.beginPath(); ctx.roundRect(-18, -5.5, 36, 11, 5.5); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.roundRect(-12, -2, 24, 4, 2); ctx.fill();
        ctx.restore();
      }

      // Chain-lightning bolts
      for (const b of bolts) {
        ctx.save(); ctx.globalAlpha = Math.max(0, b.life / b.maxLife);
        drawBolt(b.pts, b.w, pal.lightningOuter, pal.lightningCore);
        ctx.restore();
      }

      // Dust & glowing sparks
      for (const p of particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        if (!p.dust) ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // Floating combat callouts
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      for (const f of floats) {
        ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
      }
      ctx.globalAlpha = 1;

      // Subtle cinema edge vignette
      const vig = ctx.createRadialGradient(W * 0.5, H * 0.5, W * 0.28, W * 0.5, H * 0.5, W * 0.72);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, pal.vignette);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);

      // Storm Nova Ultimate sky-flash overlay
      if (hero.ultFlash > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(125, 211, 252, ' + Math.min(0.45, hero.ultFlash * 0.72).toFixed(2) + ')';
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }

      // Subtle frost atmosphere wash while Freeze power is active
      if (hero.freezeTimer > 0) {
        ctx.save();
        const fV = ctx.createRadialGradient(W * 0.5, H * 0.5, W * 0.25, W * 0.5, H * 0.5, W * 0.72);
        fV.addColorStop(0, 'rgba(186, 230, 253, 0.04)');
        fV.addColorStop(1, 'rgba(56, 189, 248, 0.26)');
        ctx.fillStyle = fV;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }

      // Crimson edge pulse indicating the tiger is under attack (no tiger transparency)
      if (hero.bloodFlash > 0) {
        ctx.save();
        const redV = ctx.createRadialGradient(W * 0.5, H * 0.5, W * 0.24, W * 0.5, H * 0.5, W * 0.70);
        redV.addColorStop(0, 'rgba(220, 38, 38, 0)');
        redV.addColorStop(1, 'rgba(185, 28, 28, ' + Math.min(0.36, hero.bloodFlash * 0.72).toFixed(2) + ')');
        ctx.fillStyle = redV;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }

      // Boss health bar
      const boss = dragons.find(function (d) { return d.isBoss; });
      if (boss && mode === 'playing') {
        const bw = Math.min(340, W - 40), bx = W / 2 - bw / 2;
        ctx.fillStyle = pal.hintBg; ctx.beginPath(); ctx.roundRect(bx - 8, 10, bw + 16, 30, 8); ctx.fill();
        ctx.fillStyle = '#fef08a'; ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(boss.name, W / 2, 22);
        ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(bx, 28, bw, 7);
        ctx.fillStyle = boss.barColor || '#f97316';
        ctx.fillRect(bx, 28, bw * Math.max(0, boss.hp / boss.maxHp), 7);
      }

      if (hero.freezeTimer > 0 && mode === 'playing') {
        const fy = boss ? 46 : 12;
        ctx.save();
        ctx.font = 'bold 13px system-ui, sans-serif';
        const fTxt = '❄ FROZEN  ' + hero.freezeTimer.toFixed(1) + 's';
        const fw = Math.min(W - 24, ctx.measureText(fTxt).width + 28);
        ctx.fillStyle = 'rgba(8, 47, 73, 0.86)';
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.roundRect(W / 2 - fw / 2, fy, fw, 26, 13); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#e0f2fe'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(fTxt, W / 2, fy + 13);
        ctx.restore();
      }

      if (bannerTimer > 0 && mode === 'playing' && !boss && hero.freezeTimer <= 0) {
        ctx.save(); ctx.globalAlpha = Math.min(1, bannerTimer * 1.4);
        ctx.font = 'bold 14px system-ui, sans-serif';
        const tw = Math.min(W - 24, ctx.measureText(bannerText).width + 28);
        ctx.fillStyle = pal.hintBg; ctx.beginPath(); ctx.roundRect(W / 2 - tw / 2, 12, tw, 28, 14); ctx.fill();
        ctx.fillStyle = pal.hintText; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(bannerText, W / 2, 26); ctx.restore();
      }

      if (hintAlpha > 0.02 && mode === 'playing') {
        ctx.save(); ctx.globalAlpha = hintAlpha;
        const hint = 'A/D Move • W Jump • Click 5-Gun Laser • T Spread • E Beam • Q Wing • F Scratch • B Freeze • G Shield • R Nova • P Pause';
        ctx.font = '12px system-ui, sans-serif';
        const hw = Math.min(W - 14, ctx.measureText(hint).width + 20);
        ctx.fillStyle = pal.hintBg; ctx.beginPath(); ctx.roundRect(W / 2 - hw / 2, H - 28, hw, 22, 11); ctx.fill();
        ctx.fillStyle = pal.hintText; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(hint, W / 2, H - 17, hw - 12); ctx.restore();
      }

      if (mode === 'upgrade') drawUpgradeOverlay();
      if (mode === 'paused') drawPauseOverlay();

      if (mode === 'gameover' || mode === 'victory') {
        ctx.save(); ctx.fillStyle = pal.overlayBg; ctx.fillRect(0, 0, W, H);
        ctx.textAlign = 'center';
        ctx.fillStyle = mode === 'victory' ? '#fde047' : pal.overlayText;
        ctx.font = 'bold 24px system-ui, sans-serif';
        ctx.fillText(mode === 'victory' ? 'Jungle Victory!' : 'Tiger Down', W / 2, H / 2 - 22);
        ctx.fillStyle = pal.overlaySub; ctx.font = '14px system-ui, sans-serif';
        ctx.fillText('Stage ' + stage + '  •  ' + koCount + ' Mutant Dragons Defeated  •  Score ' + score, W / 2, H / 2 + 8);
        ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.fillText(mode === 'victory' ? 'Click or Space for Endless Mode' : 'Click or Space to fight again', W / 2, H / 2 + 38);
        ctx.restore();
      }

      ctx.restore();
      hudTick += dt;
      if (hudTick >= 0.1) { hudTick = 0; pushHud(); }
      rafId = requestAnimationFrame(tick);
    }

    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(resize).observe(canvas);
    else window.addEventListener('resize', resize);
    resize(); initAtmosphere(); startStageWave(); pushHud();
    rafId = requestAnimationFrame(tick);

    return {
      reset: function () { resetGame(false); },
      fireBeam: fireBeam,
      triggerWingBurst: triggerWingBurst,
      triggerPounce: triggerPounce,
      triggerScratch: triggerScratch,
      triggerUltimate: triggerUltimate,
      triggerShield: triggerShield,
      triggerFreeze: triggerFreeze,
      togglePause: togglePause,
      setPaused: setPaused,
      toggleSpreadMode: toggleSpreadMode,
      setMove: function (dir) { vInput.move = dir; if (dir !== 0) userActed = true; },
      setJumpHeld: function (held) {
        if (held && !vInput.jumpHeld) performJump();
        vInput.jumpHeld = Boolean(held);
      },
      setFireHeld: function (held) {
        vInput.fireHeld = Boolean(held);
        if (held) fireLaserBolt();
      },
      setTheme: applyTheme,
      setSoundEnabled: function (val) { if (audio) audio.setEnabled(val); },
      destroy: function () {
        if (rafId) cancelAnimationFrame(rafId);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
    };
  }

  root.createJungleWarGame = createJungleWarGame;
})(window);
