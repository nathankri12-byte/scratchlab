// LernCampus gameplay extension. The original 3D renderer, models, maps and UI are retained.
(function () {
  const originalMakeState = makeState;
  makeState = function () {
    const next = originalMakeState.apply(this, arguments);
    next.selectedBuildLevel = 1;
    return next;
  };
  state.selectedBuildLevel = 1;

  window.towerBuildCost = function (type, level) {
    const base = TOWER_DEFS[type].cost;
    return Math.round(base * ([1, 2.5, 4.5][Math.max(0, Math.min(2, level - 1))]));
  };

  const originalCanPlace = canPlaceTower;
  canPlaceTower = function (col, row, type) {
    return col >= 0 && col < COLS && row >= 0 && row < ROWS &&
      !!TOWER_DEFS[type] && !isPathTile(col, row) &&
      !state.towers.some(t => t.col === col && t.row === row) &&
      state.gold >= towerBuildCost(type, state.selectedBuildLevel || 1);
  };

  placeTower = function (col, row) {
    if (!canPlaceTower(col, row, state.selectedTowerType)) return;
    const type = state.selectedTowerType;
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

  function partners(tower) {
    if (!tower || tower.level >= 3) return [];
    return state.towers.filter(other => other !== tower &&
      other.type === tower.type && other.level === tower.level);
  }
  function fuse() {
    const tower = state.selectedTower;
    if (!tower || tower.level >= 3) return;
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
    tower.level++;
    tower.cooldown = 0;
    Render3D.onUpgrade(tower);
    Audio.upgrade();
    state.banner = tower.type + ' fused to Level ' + tower.level;
    state.bannerTimer = 2.2;
  }

  document.addEventListener('keydown', function (e) {
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === '8') state.selectedBuildLevel = 1;
    if (e.key === '9') state.selectedBuildLevel = 2;
    if (e.key === '0') state.selectedBuildLevel = 3;
    if ((e.key === 'g' || e.key === 'G') && state.selectedTower) fuse();
  });

  // Preserve the original layout and styling, adding one compact build-level row.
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
      const iy = TOWER_INFO_Y + 26;
      drawTowerInfo(ctx, x, iy, s);
      const p = partners(s.selectedTower);
      const can = s.selectedTower.level < 3 && p.length >= 2;
      btn(ctx, x + 10, iy + 234, UI_WIDTH - 20, 28, can ? '#6745a3' : '#302b40', can ? '#a98be0' : null, 4);
      ctx.fillStyle = can ? '#fff' : '#777'; ctx.font = 'bold 11px Arial'; ctx.textAlign = 'center';
      ctx.fillText(s.selectedTower.level >= 3 ? 'MAX LEVEL' : (can ? 'FUSE → LEVEL ' + (s.selectedTower.level + 1) : 'FUSION · NEED ' + (2 - p.length) + ' MORE'), x + UI_WIDTH / 2, iy + 253);
      ctx.fillStyle = '#1e2a45'; ctx.fillRect(x + 8, iy + 276, UI_WIDTH - 16, 34);
      btn(ctx, x + 10, iy + 268, UI_WIDTH - 20, 28, s.sellConfirm && s.sellConfirmTimer > 0 ? '#e74c3c' : '#922b21', null, 4);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 11px Arial';
      ctx.fillText(s.sellConfirm && s.sellConfirmTimer > 0 ? 'Confirm sell?' : 'Sell  (+' + s.selectedTower.sellValue + 'g)', x + UI_WIDTH / 2, iy + 287);
      ctx.textAlign = 'left';
    }
    drawControls(ctx, x, CONTROLS_Y, s);
  };

  const oldSidebar = handleSidebarClick;
  handleSidebarClick = function (mx, my) {
    if (my >= 122 && my <= 148 && mx >= UI_X + 8 && mx <= UI_X + UI_WIDTH - 8) {
      const idx = Math.floor((mx - (UI_X + 8)) / ((UI_WIDTH - 16) / 3));
      state.selectedBuildLevel = Math.max(1, Math.min(3, idx + 1));
      return;
    }
    if (my >= TOWER_BTNS_Y + 26 && my < TOWER_BTNS_Y + 26 + Object.keys(TOWER_DEFS).length * TOWER_BTN_H) {
      oldSidebar(mx, my - 26);
      return;
    }
    if (state.selectedTower && my >= TOWER_INFO_Y + 26 && my <= TOWER_INFO_Y + 26 + 310) {
      const rel = my - 26;
      const fusionY = TOWER_INFO_Y + TOWER_INFO.fusionY;
      if (my >= fusionY && my <= fusionY + 28) { fuse(); return; }
      if (my >= TOWER_INFO_Y + TOWER_INFO.sellY + 26 && my <= TOWER_INFO_Y + TOWER_INFO.sellY + 54) {
        oldSidebar(mx, TOWER_INFO_Y + TOWER_INFO.sellY);
        return;
      }
      oldSidebar(mx, rel);
      return;
    }
    oldSidebar(mx, my);
  };
})();