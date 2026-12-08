// Aether Defense gameplay extension. Original 3D maps, renderer and interface remain the base.
(function () {
  // Economy: tighter opening budget and lower rewards throughout the run.
  const originalMakeState = makeState;
  makeState = function () {
    const next = originalMakeState.apply(this, arguments);
    next.gold = Math.floor(next.gold * 0.75);
    next.selectedBuildLevel = 1;
    return next;
  };
  state.selectedBuildLevel = 1;

  const originalWaveIncome = waveIncome;
  waveIncome = function (waveIndex) {
    return Math.max(5, Math.floor(originalWaveIncome(waveIndex) * 0.65));
  };

  const originalStartWave = startWave;
  startWave = function () {
    // Early-send bonus is also reduced by half.
    if (state.phase === 'countdown') state.countdown *= 0.5;
    return originalStartWave.apply(this, arguments);
  };

  // Direct construction: level 1 = normal price, level 2 = 2.55x, level 3 = 4.95x.
  window.towerBuildCost = function (type, level) {
    const multipliers = { 1: 1, 2: 2.55, 3: 4.95 };
    return Math.round(TOWER_DEFS[type].cost * (multipliers[level] || 1));
  };

  const originalCanPlace = canPlaceTower;
  canPlaceTower = function (col, row, type) {
    const level = state.selectedBuildLevel || 1;
    return col >= 0 && col < COLS && row >= 0 && row < ROWS &&
      !!TOWER_DEFS[type] && !isPathTile(col, row) &&
      !state.towers.some(t => t.col === col && t.row === row) &&
      state.gold >= towerBuildCost(type, level);
  };

  placeTower = function (col, row) {
    const type = state.selectedTowerType;
    if (!type || !canPlaceTower(col, row, type)) return;
    const level = state.selectedBuildLevel || 1;
    const cost = towerBuildCost(type, level);
    state.gold -= cost;
    const tower = new Tower(type, col, row);
    tower.level = level;
    tower.invested = cost;
    state.towers.push(tower);
    Render3D.onPlace(tower);
    Audio.towerPlace(tower.x, tower.y);
  };

  // Unlimited tower levels with steadily increasing costs and diminishing range gains.
  Object.defineProperties(Tower.prototype, {
    damage: {
      configurable: true,
      get() {
        const mult = this.level <= 3 ? [1, 1.5, 2][this.level - 1] : 2 * Math.pow(1.3, this.level - 3);
        return this.baseDmg * mult;
      }
    },
    range: {
      configurable: true,
      get() {
        const mult = this.level <= 3 ? [1, 1.25, 1.5][this.level - 1] : Math.min(2.4, 1.5 + (this.level - 3) * 0.055);
        return this.baseRange * mult * TILE_SIZE;
      }
    },
    upgradeCost: {
      configurable: true,
      get() {
        if (this.level === 1) return Math.round(this.cost * 0.5);
        if (this.level === 2) return this.cost;
        return Math.round(this.cost * (1 + (this.level - 2) * 0.7));
      }
    }
  });
  Tower.prototype.upgrade = function () {
    const cost = this.upgradeCost;
    this.level += 1;
    this.invested += cost;
    return cost;
  };

  function partners(tower) {
    if (!tower) return [];
    return state.towers.filter(other => other !== tower &&
      other.type === tower.type && other.level === tower.level);
  }
  function fuse() {
    const tower = state.selectedTower;
    if (!tower) return;
    const others = partners(tower);
    if (others.length < 2) {
      state.banner = 'Need 3 matching towers of the same level';
      state.bannerTimer = 2.2;
      return;
    }
    const consumed = others.slice(0, 2);
    consumed.forEach(other => Render3D.onSell(other));
    tower.invested += consumed.reduce((sum, other) => sum + other.invested, 0);
    state.towers = state.towers.filter(other => !consumed.includes(other));
    tower.level += 1;
    tower.cooldown = 0;
    Render3D.onUpgrade(tower);
    Audio.upgrade();
    state.banner = tower.type + ' fused to Level ' + tower.level;
    state.bannerTimer = 2.2;
  }

  function upgradeSelected() {
    const tower = state.selectedTower;
    if (!tower) return;
    const cost = tower.upgradeCost;
    if (state.gold < cost) return;
    state.gold -= tower.upgrade();
    Audio.upgrade();
    Render3D.onUpgrade(tower);
  }

  // Elite every 5th wave; bosses only every 10th wave (including endless mode).
  const originalBuildSpawnQueue = buildSpawnQueue;
  buildSpawnQueue = function (waveIndex) {
    const waveNumber = waveIndex + 1;
    let queue = originalBuildSpawnQueue(waveIndex);
    if (waveNumber % 10 !== 0) queue = queue.filter(entry => entry.type !== 'Boss');
    const lastDelay = queue.reduce((max, entry) => Math.max(max, entry.delay), 0);
    if (waveNumber % 10 === 0 && !queue.some(entry => entry.type === 'Boss')) {
      queue.push({ type: 'Boss', delay: lastDelay + 2.5 });
    } else if (waveNumber % 5 === 0) {
      queue.push({ type: 'Elite', delay: lastDelay + 2.0 });
    }
    return queue.sort((a, b) => a.delay - b.delay);
  };
  const originalWavePreview = getWavePreview;
  getWavePreview = function (waveIndex) {
    const counts = {};
    for (const entry of buildSpawnQueue(waveIndex)) counts[entry.type] = (counts[entry.type] || 0) + 1;
    return Object.entries(counts).map(([type, count]) => ({ type, count }));
  };

  const OriginalEnemy = Enemy;
  Enemy = class AetherEnemy extends OriginalEnemy {
    constructor(type) {
      const elite = type === 'Elite';
      super(elite ? 'Tank' : type);
      this.type = elite ? 'Elite' : type;
      const wave = state.waveIndex + 1;
      const hpScale = Math.min(4.5, 1 + (wave - 1) * 0.12);
      const speedScale = Math.min(2.2, 1 + (wave - 1) * 0.025);
      this.hp = Math.round(this.hp * hpScale * (elite ? 4 : 1));
      this.maxHp = this.hp;
      this.displayHp = this.hp;
      this.speed *= speedScale * (elite ? 1.12 : 1);
      this.reward = Math.max(1, Math.round(this.reward * 0.65 * (elite ? 2 : 1)));
      if (elite) {
        this.special = 'armored';
        this.waveMod = 'Armored';
        this.label = 'EL';
        this.radius = Math.round(this.radius * 1.25);
      }
      this._escapeExtraApplied = false;
      this._escapeExtra = 1 + Math.floor((wave - 1) / 10);
    }
    update(dt, enemies) {
      super.update(dt, enemies);
      // Escaping enemies hit harder as the run progresses.
      if (this.escaped && !this._escapeExtraApplied) {
        this._escapeExtraApplied = true;
        const extra = this._escapeExtra - 1;
        if (extra > 0) {
          state.lives = Math.max(0, state.lives - extra);
          state.livesLost += extra;
          state._curWaveLifeLoss += extra;
        }
      }
    }
  };

  // Give elite units the original Tank 3D model and a gold elite outline.
  if (typeof MOD_COL !== 'undefined') MOD_COL.Elite = '#f1c40f';
  ['onSpawn', 'onDeath', 'onEscape'].forEach(method => {
    const original = Render3D[method];
    if (typeof original !== 'function') return;
    Render3D[method] = function (enemy) {
      if (!enemy || enemy.type !== 'Elite') return original.apply(this, arguments);
      enemy.type = 'Tank';
      try { return original.apply(this, arguments); }
      finally { enemy.type = 'Elite'; }
    };
  });
  const originalRender = Render3D.render;
  Render3D.render = function (gameState, dt) {
    const elites = [];
    for (const enemy of (gameState?.enemies || [])) {
      if (enemy.type === 'Elite') { elites.push(enemy); enemy.type = 'Tank'; }
    }
    const towers = [];
    for (const tower of (gameState?.towers || [])) {
      if (tower.level > 3) { towers.push([tower, tower.level]); tower.level = 3; }
    }
    try { return originalRender(gameState, dt); }
    finally {
      for (const enemy of elites) enemy.type = 'Elite';
      for (const [tower, level] of towers) tower.level = level;
    }
  };

  // Keyboard shortcuts for build levels, fusion and unlimited upgrades.
  document.addEventListener('keydown', function (e) {
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === '8') state.selectedBuildLevel = 1;
    if (e.key === '9') state.selectedBuildLevel = 2;
    if (e.key === '0') state.selectedBuildLevel = 3;
    if ((e.key === 'g' || e.key === 'G') && state.selectedTower) fuse();
    if ((e.key === 'u' || e.key === 'U') && state.selectedTower) upgradeSelected();
  });

  // Preserve the original UI and fit nine tower rows into the existing sidebar.
  drawUI = function (ctx, s) {
    const x = UI_X;
    ctx.fillStyle = '#16213e'; ctx.fillRect(x, 0, UI_WIDTH, CANVAS_H);
    ctx.strokeStyle = '#2d2d5e'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, CANVAS_H); ctx.stroke();
    drawStats(ctx, x, STATS_Y, s);
    const y = 123, gap = 4, w = (UI_WIDTH - 24 - gap * 2) / 3;
    for (let level = 1; level <= 3; level++) {
      const bx = x + 8 + (level - 1) * (w + gap);
      const active = (s.selectedBuildLevel || 1) === level;
      btn(ctx, bx, y, w, 24, active ? '#244f78' : '#1e2a45', active ? '#54a9ed' : '#2d3d60', 4);
      ctx.fillStyle = active ? '#fff' : '#9aabba';
      ctx.font = 'bold 10px Arial'; ctx.textAlign = 'center';
      ctx.fillText('BUILD LV.' + level, bx + w / 2, y + 15);
    }
    ctx.textAlign = 'left';
    drawTowerButtons(ctx, x, TOWER_BTNS_Y + 26, s);
    if (s.selectedTower) {
      const iy = TOWER_INFO_Y;
      drawTowerInfo(ctx, x, iy, s);
      const matching = partners(s.selectedTower).length;
      const canFuse = matching >= 2;
      btn(ctx, x + 10, iy + 234, UI_WIDTH - 20, 28, canFuse ? '#6745a3' : '#302b40', canFuse ? '#a98be0' : null, 4);
      ctx.fillStyle = canFuse ? '#fff' : '#777';
      ctx.font = 'bold 11px Arial'; ctx.textAlign = 'center';
      ctx.fillText(canFuse ? 'FUSE → LEVEL ' + (s.selectedTower.level + 1) : 'FUSION · NEED ' + Math.max(0, 2 - matching) + ' MORE', x + UI_WIDTH / 2, iy + 253);
      btn(ctx, x + 10, iy + 268, UI_WIDTH - 20, 28, s.sellConfirm && s.sellConfirmTimer > 0 ? '#e74c3c' : '#922b21', null, 4);
      ctx.fillStyle = '#fff';
      ctx.fillText(s.sellConfirm && s.sellConfirmTimer > 0 ? 'Confirm sell?' : 'Sell  (+' + s.selectedTower.sellValue + 'g)', x + UI_WIDTH / 2, iy + 287);
      ctx.textAlign = 'left';
    }
    drawControls(ctx, x, CONTROLS_Y, s);
  };

  const originalDrawTowerInfo = drawTowerInfo;
  drawTowerInfo = function (ctx, x, y, s) {
    originalDrawTowerInfo(ctx, x, y, s);
    const t = s.selectedTower;
    if (!t) return;
    const L = TOWER_INFO;
    const cost = t.upgradeCost;
    const can = s.gold >= cost;
    btn(ctx, x + 10, y + L.upY, UI_WIDTH - 20, 28, can ? '#1e8449' : '#2d3d40', null, 4);
    ctx.fillStyle = can ? '#fff' : '#777';
    ctx.font = 'bold 11px Arial'; ctx.textAlign = 'center';
    ctx.fillText('Upgrade Lv.' + (t.level + 1) + '  (' + cost + 'g)', x + UI_WIDTH / 2, y + L.upY + 19);
    ctx.textAlign = 'left';
  };

  const originalSidebar = handleSidebarClick;
  handleSidebarClick = function (mx, my) {
    if (my >= 122 && my <= 148 && mx >= UI_X + 8 && mx <= UI_X + UI_WIDTH - 8) {
      const idx = Math.floor((mx - (UI_X + 8)) / ((UI_WIDTH - 16) / 3));
      state.selectedBuildLevel = Math.max(1, Math.min(3, idx + 1));
      return;
    }
    if (state.selectedTower && my >= TOWER_INFO_Y && my <= TOWER_INFO_Y + 310) {
      handleTowerActionClick(mx, my);
      return;
    }
    originalSidebar(mx, my);
  };

  handleTowerActionClick = function (mx, my) {
    const t = state.selectedTower;
    if (!t) return;
    const L = TOWER_INFO, iy = TOWER_INFO_Y;
    const priorities = ['first', 'last', 'strongest', 'weakest'];
    for (let i = 0; i < priorities.length; i++) {
      const bx = UI_X + 10 + (i % 2) * 89;
      const by = iy + L.prioY + Math.floor(i / 2) * L.prioRowH;
      if (mx >= bx && mx <= bx + 84 && my >= by && my <= by + 22) {
        t.priority = priorities[i]; return;
      }
    }
    if (mx >= UI_X + 10 && mx <= UI_X + UI_WIDTH - 10 &&
        my >= iy + L.upY && my <= iy + L.upY + 28) { upgradeSelected(); return; }
    if (mx >= UI_X + 10 && mx <= UI_X + UI_WIDTH - 10 &&
        my >= iy + 234 && my <= iy + 262) { fuse(); return; }
    if (mx >= UI_X + 10 && mx <= UI_X + UI_WIDTH - 10 &&
        my >= iy + 268 && my <= iy + 296) {
      if (state.sellConfirm && state.sellConfirmTimer > 0) {
        Render3D.onSell(t);
        state.gold += t.sellValue;
        state.towers = state.towers.filter(other => other !== t);
        state.selectedTower = null;
        state.sellConfirm = false;
        state.sellConfirmTimer = 0;
        Audio.sell();
      } else {
        state.sellConfirm = true;
        state.sellConfirmTimer = 2.5;
      }
    }
  };
})();