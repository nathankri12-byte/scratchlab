"use strict";
/* Kingdom Guard — pure game rules (no DOM, no canvas).
   Shared by game.js (browser, global `KG`) and the node tests (require). */
const KG = (() => {
  // waves: 12 per level, scaled by level difficulty
  function makeWaves(lvl){
    const N=12, out=[];
    for (let w=1;w<=N;w++){
      const groups=[]; const diff=Math.pow(1.22,lvl)*(1+(w-1)*0.075);
      groups.push({t:"slime",n:Math.round((6+w*1.65)*diff),gap:Math.max(0.28,0.8-w*0.03)});
      if (w>=2) groups.push({t:"runner",n:Math.round((3+w*1.15)*diff),gap:0.4});
      if (w>=4 && w%2===0) groups.push({t:"tank",n:Math.round(1+w*0.48+lvl*0.35),gap:1.0});
      if (w>=5 && lvl>=1) groups.push({t:"shield",n:Math.round(w*0.65+lvl*0.4),gap:0.7});
      if (w>=6 && lvl>=2) groups.push({t:"flyer",n:Math.round(2+w*0.6),gap:0.4});
      if (w===N) groups.unshift({t:"boss",n:1+Math.floor(lvl/2),gap:2});
      out.push(groups);
    }
    return out;
  }
  // enemy hp scales with the current wave (1-based) and level (0-based)
  function enemyHp(baseHp, wave, lvl){ return baseHp*(1+(wave-1)*0.17+lvl*0.22); }
  // tower stats at a given upgrade level (1..4)
  function towerStats(d, lvl){ const m=1+(lvl-1)*0.45;
    return {range:d.range*(1+(lvl-1)*0.1),dmg:d.dmg*m,rate:d.rate,splash:d.splash,pspeed:d.pspeed,proj:d.proj,
      slow:d.slow,slowT:d.slowT,dot:d.dot,dotT:d.dotT,chain:d.chain,sfx:d.sfx}; }
  function upgradeCost(baseCost, lvl){ return Math.round(baseCost*(0.8+lvl*0.55)); }
  function sellValue(spent){ return Math.round(spent*0.6); }
  function waveBonus(wave){ return 25+wave*5; }
  function damageAfterArmor(dmg, armor){ return dmg*(1-(armor||0)); }
  function killScore(score, gold, combo){ return (score||0)+gold*10+combo*2; }
  function starsFor(leaks, lives){ if(leaks===0)return 3; if(lives>=12)return 2; return 1; }
  function finalScore(score, wave, lvl, win, stars){ return Math.round((score||0) + wave*120 + lvl*400 + (win?stars*500:0)); }
  return { makeWaves, enemyHp, towerStats, upgradeCost, sellValue, waveBonus, damageAfterArmor, killScore, starsFor, finalScore };
})();
if (typeof module !== "undefined" && module.exports) module.exports = KG;
