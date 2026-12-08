// Aether Defense: two additional towers and global map leaderboards.
(function () {
  // 7 original towers + Rockets + Plasma = 9.
  TOWER_DEFS.Rockets = {
    cost: 145, damage: 68, fireRate: 0.55, range: 3.2,
    color: '#ff7043', projColor: '#ff5722', aoe: 1.15, slow: 0,
    projSpeed: 185, label: 'Rk', desc: 'Explosive rockets. Area damage.',
    hint: 'Explodes on impact and damages groups of enemies.'
  };
  TOWER_DEFS.Plasma = {
    cost: 135, damage: 48, fireRate: 1.15, range: 2.8,
    color: '#bd75ff', projColor: '#d8a4ff', aoe: 0.35, slow: 0,
    projSpeed: 310, label: 'Pl', desc: 'Fast plasma shots. Small splash.',
    hint: 'Fast energy shots with a small area effect.'
  };

  // Give the new towers their own 3D models in the original renderer.
  TYPE_COL.Rockets = TOWER_DEFS.Rockets.color;
  TYPE_COL.Plasma = TOWER_DEFS.Plasma.color;
  BUILD.Rockets = function (head, v, lv) {
    const yaw = new THREE.Group(); yaw.position.y = 0.2; head.add(yaw);
    yaw.add(mesh(G('rocketPod', () => new THREE.BoxGeometry(0.42, 0.22, 0.32)), phong('#454b55', { shininess: 65 }), 0, 0, 0));
    for (const z of [-0.105, 0.105]) {
      yaw.add(mesh(G('rocketTube', () => new THREE.CylinderGeometry(0.07, 0.07, 0.48, 10)), phong(lv >= 3 ? '#d6a52f' : '#9aa5b1', { shininess: 80 }), 0.24, 0.02, z).rotateZ(Math.PI / 2));
      yaw.add(mesh(G('rocketTip', () => new THREE.ConeGeometry(0.07, 0.13, 10)), phong('#ff7043', { emissive: '#7a2410', emissiveIntensity: 0.35 }), 0.52, 0.02, z).rotateZ(-Math.PI / 2));
    }
    const rec = new THREE.Group(); yaw.add(rec);
    v.tip.position.set(0.62, 0.02, 0); rec.add(v.tip);
    Object.assign(v, { yaw, recoil: rec, recoilDist: 0.04 });
  };
  BUILD.Plasma = function (head, v, lv) {
    const yaw = new THREE.Group(); yaw.position.y = 0.2; head.add(yaw);
    yaw.add(mesh(G('plasmaCore', () => new THREE.SphereGeometry(0.19, 14, 10)), phong('#633b91', { emissive: '#8c45d1', emissiveIntensity: 0.65 }), 0, 0, 0));
    for (const z of [-1, 1]) {
      const coil = mesh(G('plasmaCoil', () => new THREE.TorusGeometry(0.15, 0.035, 8, 18)), phong('#d8a4ff', { emissive: '#8d3dd0', emissiveIntensity: 0.55 }), 0.1, 0, z * 0.12);
      coil.rotation.y = Math.PI / 2; yaw.add(coil);
    }
    const rec = new THREE.Group(); yaw.add(rec);
    rec.add(mesh(G('plasmaBarrel', () => new THREE.CylinderGeometry(0.065, 0.09, 0.5, 10)), phong('#b68ce0', { emissive: '#7038a8', emissiveIntensity: 0.35 }), 0.3, 0, 0).rotateZ(Math.PI / 2));
    v.tip.position.set(0.58, 0, 0); rec.add(v.tip);
    Object.assign(v, { yaw, recoil: rec, recoilDist: 0.035 });
  };

  // Nine compact tower rows fit above the original selected-tower panel.
  drawTowerButtons = function (ctx, x, startY, s) {
    Object.keys(TOWER_DEFS).forEach((type, i) => {
      const def = TOWER_DEFS[type], y = startY + i * 27;
      const selected = s.selectedTowerType === type;
      const affordable = s.gold >= def.cost;
      btn(ctx, x + 8, y + 1, UI_WIDTH - 16, 25,
        selected ? '#1a3a5c' : (affordable ? '#1e2a45' : '#161b2e'),
        selected ? '#3498db' : '#2d3d60', 4);
      const icon = Render3D.towerIcon(type, !affordable);
      if (icon) ctx.drawImage(icon, x + 10, y + 1, 25, 25);
      else { ctx.fillStyle = def.color; ctx.fillRect(x + 14, y + 6, 14, 14); }
      ctx.textAlign = 'left'; ctx.font = 'bold 10px Arial';
      ctx.fillStyle = affordable ? '#ecf0f1' : '#66717e';
      ctx.fillText(type, x + 40, y + 11);
      ctx.font = '9px Arial'; ctx.fillStyle = affordable ? '#f1c40f' : '#555';
      ctx.fillText(def.cost + 'g', x + 40, y + 21);
      ctx.textAlign = 'right'; ctx.font = '9px Arial';
      ctx.fillStyle = affordable ? '#9aabba' : '#4a5562';
      ctx.fillText(Math.round(def.damage) + ' dmg · ' + def.range + ' rng', x + UI_WIDTH - 13, y + 16);
    });
    ctx.textAlign = 'left';
  };

  const previousSidebarClick = handleSidebarClick;
  handleSidebarClick = function (mx, my) {
    const x0 = UI_X + 8, y0 = TOWER_BTNS_Y + 26, rowH = 27;
    const types = Object.keys(TOWER_DEFS);
    if (mx >= x0 && mx <= UI_X + UI_WIDTH - 8 && my >= y0 && my < y0 + types.length * rowH) {
      const index = Math.floor((my - y0) / rowH);
      const type = types[index];
      state.selectedTowerType = state.selectedTowerType === type ? null : type;
      state.selectedTower = null;
      state.sellConfirm = false;
      state.sellConfirmTimer = 0;
      return;
    }
    // Ignore gaps between compact rows instead of letting the old 38px hitboxes select the wrong tower.
    if (mx >= x0 && mx <= UI_X + UI_WIDTH - 8 && my >= y0 && my < y0 + types.length * TOWER_BTN_H) return;
    previousSidebarClick(mx, my);
  };

  // Supabase auth is shared with the LernCampus parent page on the same origin.
  const sb = window.supabase?.createClient
    ? window.supabase.createClient('https://mnquvazmphzrzkozqqql.supabase.co', 'sb_publishable_uRgpNfVBgpv2FASaHeCnGw_BqMjHlMg')
    : null;
  let observedState = null, lastSavedWave = 0, saving = false;

  async function submitBestWave(mapIndex, wave) {
    if (!sb || saving || wave <= 0) return;
    saving = true;
    try {
      const { data: { user }, error: authError } = await sb.auth.getUser();
      if (authError || !user) return;
      const { data: oldRow, error: readError } = await sb
        .from('aether_defense_highscores')
        .select('best_wave')
        .eq('user_id', user.id)
        .eq('map_index', mapIndex)
        .maybeSingle();
      if (readError) throw readError;
      if (Number(oldRow?.best_wave || 0) >= wave) return;
      const mapName = MAP_CONFIGS[mapIndex]?.name || ('Map ' + (mapIndex + 1));
      const playerName = user.user_metadata?.username || user.user_metadata?.name || user.email?.split('@')[0] || 'Spieler';
      const { error } = await sb.from('aether_defense_highscores').upsert({
        user_id: user.id, player_name: playerName, map_index: mapIndex,
        map_name: mapName, best_wave: wave, updated_at: new Date().toISOString()
      }, { onConflict: 'user_id,map_index' });
      if (error) throw error;
      refreshLeaderboard();
    } catch (error) {
      console.warn('Aether Defense highscore could not be saved:', error);
    } finally {
      saving = false;
    }
  }

  const originalUpdate = update;
  update = function (dt) {
    if (observedState !== state) {
      observedState = state;
      lastSavedWave = 0;
    }
    originalUpdate(dt);
    if (state.waveIndex > lastSavedWave) {
      lastSavedWave = state.waveIndex;
      submitBestWave(state.mapIndex, lastSavedWave);
    }
  };

  const style = document.createElement('style');
  style.textContent = `
    #aetherLbButton{position:fixed;z-index:10000;right:12px;top:12px;border:1px solid #7d8cff88;border-radius:9px;padding:9px 12px;background:#17243beF;color:#fff;font:800 11px Arial;letter-spacing:.5px}
    #aetherLbPanel{display:none;position:fixed;z-index:10001;right:12px;top:54px;width:min(340px,calc(100vw - 24px));max-height:72vh;overflow:auto;padding:15px;border:1px solid #7286bd88;border-radius:13px;background:#101b2af5;color:#f4f6ff;font:12px Arial;box-shadow:0 12px 45px #000a}
    #aetherLbPanel h2{margin:0 0 10px;font-size:16px}#aetherLbPanel .lbRow{display:grid;grid-template-columns:1fr auto;gap:8px;padding:8px 0;border-bottom:1px solid #ffffff18}
    #aetherLbPanel .lbMap{font-weight:700}#aetherLbPanel .lbPlayer{display:block;color:#aab8d0;margin-top:3px;font-size:11px}
    #aetherLbPanel .lbWave{font-weight:900;color:#f3cf64;white-space:nowrap}#aetherLbPanel button{float:right;border:0;background:transparent;color:#fff;font-size:18px}
  `;
  document.head.appendChild(style);
  const openButton = document.createElement('button');
  openButton.id = 'aetherLbButton'; openButton.type = 'button'; openButton.textContent = 'ALL-TIME HIGHSCORES';
  const panel = document.createElement('section');
  panel.id = 'aetherLbPanel';
  panel.innerHTML = '<button type="button" aria-label="Schließen">×</button><h2>All-Time Highscores</h2><div id="aetherLbRows">Lade Rangliste …</div>';
  document.body.append(openButton, panel);
  openButton.addEventListener('click', () => {
    panel.style.display = panel.style.display === 'block' ? 'none' : 'block';
    if (panel.style.display === 'block') refreshLeaderboard();
  });
  panel.querySelector('button').addEventListener('click', () => { panel.style.display = 'none'; });

  async function refreshLeaderboard() {
    const wrap = document.getElementById('aetherLbRows');
    if (!wrap || !sb) { if (wrap) wrap.textContent = 'Rangliste gerade nicht verfügbar.'; return; }
    wrap.textContent = 'Lade Rangliste …';
    const { data, error } = await sb.from('aether_defense_highscores')
      .select('map_index,map_name,player_name,best_wave,updated_at')
      .order('map_index', { ascending: true })
      .order('best_wave', { ascending: false });
    if (error) { wrap.textContent = 'Highscores konnten nicht geladen werden.'; console.warn(error); return; }
    const best = new Map();
    for (const row of (data || [])) if (!best.has(row.map_index)) best.set(row.map_index, row);
    wrap.replaceChildren();
    MAP_CONFIGS.forEach((map, index) => {
      const row = best.get(index);
      const line = document.createElement('div'); line.className = 'lbRow';
      const left = document.createElement('div');
      const mapLabel = document.createElement('span'); mapLabel.className = 'lbMap'; mapLabel.textContent = map.name;
      const player = document.createElement('span'); player.className = 'lbPlayer'; player.textContent = row ? row.player_name : 'Noch kein Rekord';
      left.append(mapLabel, player);
      const wave = document.createElement('span'); wave.className = 'lbWave'; wave.textContent = row ? row.best_wave + ' Wellen' : '–';
      line.append(left, wave); wrap.appendChild(line);
    });
  }
  refreshLeaderboard();
})();