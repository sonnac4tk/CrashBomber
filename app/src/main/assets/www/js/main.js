/* CrashBomber - telas, controles e o laço principal */
(function (G) {
  'use strict';
  const CB = G.CB;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const Save = CB.Save, Audio = CB.Audio;
  const save = Save.load();
  Audio.setEnabled(save.sound); Audio.setMusic(save.music);

  const cv = $('#game'), ctx = cv.getContext('2d');
  let screen = 'menu', history = [];
  let game = null, paused = false, levelN = 1, viewWorld = 0, shopTab = 'up';
  let lastT = performance.now(), clock = 0;

  // ---------------- utilidades ----------------
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 1800);
  }
  function fmtTime(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function lvLabel(n) { return (CB.worldOf(n) + 1) + '-' + (((n - 1) % 10) + 1); }
  function updateCoins() { $$('.coin-val').forEach(e => { if (e.id !== 'hudCoins') e.textContent = save.coins; }); }
  function drawTo(canvas, img) {
    const x = canvas.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.clearRect(0, 0, canvas.width, canvas.height);
    x.drawImage(img, 0, 0, canvas.width, canvas.height);
  }
  const HEART = [CB.Px.heart(false), CB.Px.heart(true)];

  // ---------------- telas ----------------
  function show(id, push) {
    if (push !== false && screen !== id) history.push(screen);
    $$('.screen').forEach(s => s.classList.toggle('active', s.id === id));
    screen = id;
    cv.style.display = id === 'hud' ? 'block' : 'none';
    if (id === 'menu') { history = []; Audio.playMusic('musica_menu'); drawHero(); }
    if (id === 'levels') { Audio.playMusic('musica_menu'); renderLevels(); }
    if (id === 'shop') { Audio.playMusic('musica_menu'); renderShop(); }
    updateCoins();
  }
  function back() {
    const prev = history.pop() || 'menu';
    show(prev, false);
  }
  function overlay(id, on) { $('#' + id).classList.toggle('active', on); }

  $$('[data-go]').forEach(b => b.addEventListener('click', () => {
    Audio.init(); Audio.resume(); Audio.on('click');
    const go = b.dataset.go;
    if (go === 'back') back(); else show(go);
  }));

  // ---------------- menu ----------------
  function drawHero() {
    const c = $('#menuHero'), x = c.getContext('2d');
    x.imageSmoothingEnabled = true;
    x.clearRect(0, 0, c.width, c.height);
    const bob = Math.abs(Math.sin(clock * 4)) * 8;
    x.drawImage(CB.Px.player(Save.skin(), 0, Math.floor(clock * 3) % 2), 10, 30 - bob, 160, 160);
    x.drawImage(CB.Px.bomb(Math.floor(clock * 4) % 3), 160, 80, 110, 110);
    CB.Render.spark(x, 160 + 110 * 0.76, 80 + 110 * 0.13, 15, clock);
  }
  function refreshSettings() {
    $('#soundBtn').textContent = 'Som: ' + (save.sound ? 'sim' : 'não');
    $('#musicBtn').textContent = 'Música: ' + (save.music ? 'sim' : 'não');
  }
  $('#soundBtn').addEventListener('click', () => { save.sound = !save.sound; Audio.init(); Audio.setEnabled(save.sound); Save.save(); refreshSettings(); Audio.on('click'); });
  $('#musicBtn').addEventListener('click', () => { save.music = !save.music; Audio.init(); Audio.setMusic(save.music); Save.save(); refreshSettings(); Audio.on('click'); });
  $('#helpBtn').addEventListener('click', () => { Audio.init(); Audio.on('click'); overlay('help', true); });
  // fechar a ajuda (botão, voltar do Android ou toque fora do painel) sempre libera a fase
  function closeHelp() {
    if (!$('#help').classList.contains('active')) return;
    overlay('help', false);
    if (!save.seenHelp) { save.seenHelp = true; Save.save(); }
    if (pendingStart) { const n = pendingStart; pendingStart = 0; startLevel(n); }
  }
  $('#helpClose').addEventListener('click', () => { Audio.on('click'); closeHelp(); });
  $('#help').addEventListener('click', (e) => { if (e.target.id === 'help') closeHelp(); });
  refreshSettings();

  if (G.AndroidApp) {
    try { $('#version').textContent = 'v' + G.AndroidApp.getVersion(); } catch (e) { /* sem versão */ }
    $('#updateBtn').style.display = '';
    $('#updateBtn').addEventListener('click', () => { Audio.on('click'); try { G.AndroidApp.checkUpdate(); } catch (e) { /* ignora */ } });
  } else $('#version').textContent = 'versão web';

  // ---------------- mapa das fases ----------------
  viewWorld = CB.worldOf(save.unlocked);
  function renderLevels() {
    viewWorld = Math.max(0, Math.min(9, viewWorld));
    const w = CB.WORLDS[viewWorld];
    $('#worldTitle').textContent = 'Mundo ' + (viewWorld + 1) + ': ' + w.name;
    $('#starsTotal').textContent = '★ ' + Save.totalStars() + '/300';
    $('#worldPrev').disabled = viewWorld === 0;
    $('#worldNext').disabled = viewWorld === 9;
    const dots = $('#worldDots'); dots.innerHTML = '';
    for (let k = 0; k < 10; k++) {
      const i = document.createElement('i');
      if (save.stars[(k + 1) * 10]) i.className = 'done';
      if (k * 10 + 1 > save.unlocked) i.className = 'lock';
      if (k === viewWorld) i.classList.add('cur');
      i.addEventListener('click', () => { viewWorld = k; Audio.on('click'); renderLevels(); });
      dots.appendChild(i);
    }
    const grid = $('#levelGrid'); grid.innerHTML = '';
    for (let k = 1; k <= 10; k++) {
      const n = viewWorld * 10 + k, b = document.createElement('button');
      const lock = n > save.unlocked, boss = CB.isBoss(n);
      b.className = 'btn lv' + (lock ? ' lock' : '') + (boss ? ' boss' : '') + (n === save.unlocked && !save.stars[n] ? ' next' : '');
      if (boss) {
        const c = document.createElement('canvas'); c.width = 128; c.height = 128;
        drawTo(c, CB.Px.boss(CB.BOSSES[viewWorld].id, 0));
        if (lock) c.style.filter = 'brightness(0)';
        b.appendChild(c);
      } else {
        const s = document.createElement('span'); s.textContent = lock ? '🔒' : lvLabel(n); b.appendChild(s);
      }
      const st = document.createElement('span'); st.className = 'st';
      const got = save.stars[n] || 0;
      st.innerHTML = lock ? '&nbsp;' : '★'.repeat(got) + '<i>' + '★'.repeat(3 - got) + '</i>';
      b.appendChild(st);
      b.addEventListener('click', () => {
        Audio.init(); Audio.resume();
        if (lock) { Audio.on('error'); toast('Passe a fase ' + lvLabel(n - 1) + ' primeiro'); return; }
        Audio.on('click');
        startLevel(n);
      });
      grid.appendChild(b);
    }
    const done = Array.from({ length: 10 }, (_, k) => save.stars[viewWorld * 10 + k + 1] ? 1 : 0).reduce((a, b) => a + b, 0);
    const lvl = CB.buildLevel(viewWorld * 10 + 1);
    $('#worldInfo').innerHTML = 'Fases concluídas: <b>' + done + '/10</b> · Chefão: <b>' + CB.BOSSES[viewWorld].name + '</b>' +
      (CB.WORLDS[viewWorld].dark ? ' · <b>mundo escuro</b>' : '') + '<br>⏱ 3ª estrela: termine em até ' + fmtTime(lvl.par) + ' (chefão: ' + fmtTime(110) + ')';
  }
  $('#worldPrev').addEventListener('click', () => { viewWorld--; Audio.on('click'); renderLevels(); });
  $('#worldNext').addEventListener('click', () => { viewWorld++; Audio.on('click'); renderLevels(); });

  // ---------------- loja ----------------
  const UP_ICON = { bombas: 'bomba', fogo: 'fogo', velocidade: 'patins', coracoes: 'coracao', chute: 'chute', ima: 'moeda' };
  function renderShop() {
    $('#tabUp').classList.toggle('on', shopTab === 'up');
    $('#tabSkin').classList.toggle('on', shopTab === 'skin');
    const list = $('#shopList'); list.innerHTML = '';
    if (shopTab === 'up') {
      for (const u of CB.UPGRADES) {
        const have = save.upgrades[u.id] || 0, maxed = u.base + have >= u.max;
        const card = document.createElement('div'); card.className = 'card';
        const c = document.createElement('canvas'); c.width = 112; c.height = 112;
        drawTo(c, UP_ICON[u.id] === 'moeda' ? CB.Px.coin(0) : CB.Px.item(UP_ICON[u.id]));
        const info = document.createElement('div'); info.className = 'info';
        const steps = u.max - u.base;
        info.innerHTML = '<b>' + u.name + (u.max > 1 ? ': ' + (u.base + have) : '') + '</b><small>' + u.desc + '</small><div class="lvbar">' +
          Array.from({ length: steps }, (_, k) => '<i class="' + (k < have ? 'on' : '') + '"></i>').join('') + '</div>';
        const btn = document.createElement('button'); btn.className = 'btn' + (maxed ? '' : ' primary');
        if (maxed) { btn.textContent = 'MÁX'; btn.disabled = true; }
        else {
          const cost = u.cost[have];
          btn.innerHTML = '<span class="coin-ico sm"></span> ' + cost;
          btn.addEventListener('click', () => {
            if (save.coins < cost) { Audio.on('error'); toast('Faltam ' + (cost - save.coins) + ' moedas'); return; }
            save.coins -= cost; save.upgrades[u.id] = have + 1; Save.save();
            Audio.on('buy'); toast(u.name + ' melhorado!'); renderShop(); updateCoins();
          });
        }
        card.append(c, info, btn); list.appendChild(card);
      }
    } else {
      for (const s of CB.SKINS) {
        const owned = save.skins.indexOf(s.id) >= 0, sel = save.skin === s.id;
        const card = document.createElement('div'); card.className = 'card' + (sel ? ' sel' : '');
        const c = document.createElement('canvas'); c.width = 112; c.height = 112;
        drawTo(c, CB.Px.player(s, 0, 0));
        const info = document.createElement('div'); info.className = 'info';
        info.innerHTML = '<b>' + s.name + '</b><small>' + (sel ? 'Em uso' : owned ? 'Comprado' : 'Roupa nova') + '</small>';
        const btn = document.createElement('button');
        if (sel) { btn.className = 'btn'; btn.textContent = 'USANDO'; btn.disabled = true; }
        else if (owned) { btn.className = 'btn primary'; btn.textContent = 'USAR'; btn.addEventListener('click', () => { save.skin = s.id; Save.save(); Audio.on('click'); renderShop(); }); }
        else {
          btn.className = 'btn primary'; btn.innerHTML = '<span class="coin-ico sm"></span> ' + s.cost;
          btn.addEventListener('click', () => {
            if (save.coins < s.cost) { Audio.on('error'); toast('Faltam ' + (s.cost - save.coins) + ' moedas'); return; }
            save.coins -= s.cost; save.skins.push(s.id); save.skin = s.id; Save.save();
            Audio.on('buy'); renderShop(); updateCoins();
          });
        }
        card.append(c, info, btn); list.appendChild(card);
      }
    }
  }
  $('#tabUp').addEventListener('click', () => { shopTab = 'up'; Audio.on('click'); renderShop(); });
  $('#tabSkin').addEventListener('click', () => { shopTab = 'skin'; Audio.on('click'); renderShop(); });

  // ---------------- fase ----------------
  let pendingStart = 0, bannerT = 0;
  function banner(html, secs) {
    const b = $('#banner'); b.innerHTML = html; b.classList.add('show'); bannerT = secs;
  }
  function startLevel(n) {
    if (!save.seenHelp) { pendingStart = n; overlay('help', true); return; }
    levelN = n;
    overlay('result', false); overlay('pause', false);
    game = new CB.Game(n, save, (ev) => onEvent(ev));
    paused = false;
    save.plays++; Save.save();
    if (screen !== 'hud') show('hud');
    resize();
    Audio.levelMusic(n);
    const w = CB.WORLDS[game.lv.world];
    if (game.lv.boss) banner('CHEFÃO!<small>' + game.lv.bossDef.name + '</small>', 2.2);
    else banner('Fase ' + lvLabel(n) + '<small>' + w.name + '</small>', 1.8);
    $('#hudLevel').textContent = game.lv.boss ? '☠ ' + lvLabel(n) : lvLabel(n);
    hudCache = {};
    inputState.bomb = false;
  }

  function onEvent(ev) {
    Audio.on(ev);
    if (ev === 'hurt' && G.navigator.vibrate) { try { G.navigator.vibrate(80); } catch (e) { /* sem vibração */ } }
    if (ev === 'doorOpen' && game && game.doorShown) banner('Saída aberta!', 1.4);
    if (ev === 'door' && game && game.lv.boss) banner('Vitória!<small>Entre no portal</small>', 2);
    if (ev === 'win') setTimeout(finishWin, 900);
    if (ev === 'lose') setTimeout(finishLose, 1500);
  }

  function finishWin() {
    if (!game || game.state !== 'won') return;
    const g = game, n = g.n, first = !save.stars[n];
    const stars = g.stars(), old = save.stars[n] || 0;
    const base = first ? g.lv.reward : Math.round(g.lv.reward * 0.3);
    const starBonus = Math.max(0, stars - old) * 15;
    const total = base + g.coins + starBonus;
    save.coins += total;
    save.stars[n] = Math.max(old, stars);
    if (!save.best[n] || g.elapsed < save.best[n]) save.best[n] = Math.round(g.elapsed * 10) / 10;
    if (n < CB.TOTAL_LEVELS) save.unlocked = Math.max(save.unlocked, n + 1);
    Save.save();
    const titles = g.lv.boss ? (n === 100 ? 'VOCÊ ZEROU O JOGO!' : 'Chefão derrotado!') : 'Fase concluída!';
    $('#resTitle').textContent = titles;
    $('#resStars').innerHTML = Array.from({ length: 3 }, (_, k) => k < stars ? '<b style="animation-delay:' + (k * 0.25) + 's">★</b>' : '★').join('');
    $('#resReason').textContent = g.lv.boss && n < 100 ? 'Mundo ' + (g.lv.world + 2) + ' liberado: ' + CB.WORLDS[g.lv.world + 1].name + '!' :
      n === 100 ? 'O Rei das Bombas caiu! Você é a lenda do CrashBomber.' : '';
    $('#resRows').innerHTML =
      row('★ Passou', '✓') + row('★ Sem levar dano', g.hits === 0 ? '✓' : g.hits + ' golpe(s)') +
      row('★ Tempo (até ' + fmtTime(g.lv.par) + ')', fmtTime(g.elapsed)) +
      row(first ? 'Prêmio da fase' : 'Prêmio (repetição)', '+' + base) + row('Moedas coletadas', '+' + g.coins) +
      (starBonus ? row('Estrelas novas', '+' + starBonus) : '') + '<div class="tot"><span>Total</span><span>+' + total + '</span></div>';
    $('#resNext').style.display = n < CB.TOTAL_LEVELS ? '' : 'none';
    overlay('result', true);
    updateCoins();
  }
  function finishLose() {
    if (!game || game.state !== 'lost') return;
    const g = game;
    save.coins += g.coins; Save.save();
    $('#resTitle').textContent = 'Ops!';
    $('#resStars').innerHTML = '';
    $('#resReason').textContent = g.reason || '';
    $('#resRows').innerHTML = row('Moedas coletadas', '+' + g.coins) + row('Dica', tip());
    $('#resNext').style.display = 'none';
    overlay('result', true);
    updateCoins();
  }
  function row(a, b) { return '<div><span>' + a + '</span><span>' + b + '</span></div>'; }
  function tip() {
    const t = ['Use a Loja para começar mais forte', 'Bombas explodem em cadeia!', 'Não fique na linha da sua bomba', 'Chefões avisam antes: fuja do vermelho', 'Os ninjas fogem das bombas: encurrale-os', 'O chute empurra bombas até os monstros'];
    return t[Math.floor(Math.random() * t.length)];
  }

  $('#resNext').addEventListener('click', () => { Audio.on('click'); startLevel(Math.min(CB.TOTAL_LEVELS, levelN + 1)); });
  $('#resRetry').addEventListener('click', () => { Audio.on('click'); startLevel(levelN); });
  $('#resMenu').addEventListener('click', () => { Audio.on('click'); overlay('result', false); game = null; viewWorld = CB.worldOf(Math.min(save.unlocked, levelN + (CB.isBoss(levelN) ? 1 : 0))); history = ['menu']; show('levels', false); });
  $('#pauseBtn').addEventListener('click', () => { Audio.on('click'); setPause(true); });
  $('#resumeBtn').addEventListener('click', () => { Audio.on('click'); setPause(false); });
  $('#restartBtn').addEventListener('click', () => { Audio.on('click'); startLevel(levelN); });
  $('#quitBtn').addEventListener('click', () => { Audio.on('click'); overlay('pause', false); paused = false; if (game) save.coins += game.coins; Save.save(); game = null; history = ['menu']; show('levels', false); });
  function setPause(on) {
    if (!game || game.state !== 'play') on = false;
    paused = on; overlay('pause', on);
    if (on) Audio.stopMusic(true); else if (game) Audio.levelMusic(levelN);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden && screen === 'hud' && game && game.state === 'play') setPause(true); });

  // ---------------- controles ----------------
  const inputState = { dirs: [], bomb: false };
  const stick = { id: null, x0: 0, y0: 0, dx: 0, dy: 0 };
  const stickEl = $('#stick'), knob = $('#stickKnob'), touchL = $('#touchLeft');
  touchL.addEventListener('pointerdown', (e) => {
    Audio.init(); Audio.resume();
    stick.id = e.pointerId; stick.x0 = e.clientX; stick.y0 = e.clientY; stick.dx = stick.dy = 0;
    stickEl.style.left = e.clientX + 'px'; stickEl.style.top = e.clientY + 'px';
    stickEl.classList.add('on'); knob.style.transform = '';
    try { touchL.setPointerCapture(e.pointerId); } catch (er) { /* ok */ }
  });
  touchL.addEventListener('pointermove', (e) => {
    if (e.pointerId !== stick.id) return;
    let dx = e.clientX - stick.x0, dy = e.clientY - stick.y0;
    const len = Math.hypot(dx, dy), max = 50;
    if (len > max) { // a base acompanha o dedo
      stick.x0 += dx * (1 - max / len); stick.y0 += dy * (1 - max / len);
      dx = e.clientX - stick.x0; dy = e.clientY - stick.y0;
      stickEl.style.left = stick.x0 + 'px'; stickEl.style.top = stick.y0 + 'px';
    }
    stick.dx = dx; stick.dy = dy;
    knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
  });
  const endStick = (e) => {
    if (e.pointerId !== stick.id) return;
    stick.id = null; stick.dx = stick.dy = 0; knob.style.transform = ''; stickEl.classList.remove('on');
  };
  touchL.addEventListener('pointerup', endStick);
  touchL.addEventListener('pointercancel', endStick);

  const bombEl = $('#bombBtn');
  bombEl.addEventListener('pointerdown', (e) => { e.preventDefault(); Audio.init(); Audio.resume(); inputState.bomb = true; bombEl.classList.add('down'); });
  const bombUp = () => bombEl.classList.remove('down');
  bombEl.addEventListener('pointerup', bombUp); bombEl.addEventListener('pointercancel', bombUp); bombEl.addEventListener('pointerleave', bombUp);

  const KEYDIR = { ArrowDown: 0, KeyS: 0, ArrowUp: 1, KeyW: 1, ArrowLeft: 2, KeyA: 2, ArrowRight: 3, KeyD: 3 };
  let keys = [];
  G.addEventListener('keydown', (e) => {
    Audio.init(); Audio.resume();
    if (e.code in KEYDIR) { const d = KEYDIR[e.code]; keys = keys.filter(k => k !== d); keys.unshift(d); e.preventDefault(); }
    else if ((e.code === 'Space' || e.code === 'KeyX' || e.code === 'Enter') && !e.repeat) { if (screen === 'hud') { inputState.bomb = true; e.preventDefault(); } }
    else if (e.code === 'Escape' || e.code === 'KeyP') { handleBack(); }
  });
  G.addEventListener('keyup', (e) => { if (e.code in KEYDIR) { const d = KEYDIR[e.code]; keys = keys.filter(k => k !== d); } });
  G.addEventListener('blur', () => { keys = []; });

  function readDirs() {
    if (keys.length) return keys.slice(0, 2);
    const dx = stick.dx, dy = stick.dy, len = Math.hypot(dx, dy);
    if (stick.id === null || len < 12) return [];
    const h = dx > 0 ? 3 : 2, v = dy > 0 ? 0 : 1;
    const out = Math.abs(dx) >= Math.abs(dy) ? [h, v] : [v, h];
    const minor = Math.min(Math.abs(dx), Math.abs(dy));
    if (minor < len * 0.3) out.length = 1;
    return out;
  }

  // ---------------- botão voltar do Android ----------------
  function handleBack() {
    if ($('#help').classList.contains('active')) { closeHelp(); return true; }
    if (screen === 'hud') {
      if ($('#result').classList.contains('active')) { $('#resMenu').click(); return true; }
      if (game && game.state === 'play') { setPause(!paused); return true; }
      return true;
    }
    if (screen !== 'menu') { back(); return true; }
    return false;
  }
  CB.handleBack = handleBack;

  // ---------------- HUD ----------------
  let hudCache = {};
  function setText(id, v) { if (hudCache[id] !== v) { hudCache[id] = v; $(id).textContent = v; } }
  function updateHud() {
    const g = game, p = g.player;
    const hk = p.hearts + '/' + p.maxHearts;
    if (hudCache.hearts !== hk) {
      hudCache.hearts = hk;
      const box = $('#hudHearts'); box.innerHTML = '';
      for (let k = 0; k < Math.max(p.maxHearts, p.hearts); k++) {
        const c = document.createElement('canvas'); c.width = 64; c.height = 64;
        drawTo(c, HEART[k < p.hearts ? 1 : 0]); box.appendChild(c);
      }
    }
    setText('#stBomb', String(p.bombs)); setText('#stFire', String(p.fire)); setText('#stSpeed', String(p.speedLv));
    const kick = p.kick ? '' : 'none';
    if (hudCache.kick !== kick) { hudCache.kick = kick; $('#stKickRow').style.display = kick; }
    setText('#hudTime', fmtTime(g.time));
    const hurry = g.time < 30;
    if (hudCache.hurry !== hurry) { hudCache.hurry = hurry; $('#hudTime').classList.toggle('hurry', hurry); }
    setText('#hudCoins', String(g.coins));
    const left = g.enemies.length;
    setText('#hudEnemies', g.boss ? 'Chefão: ' + Math.max(0, g.boss.hp) + ' ❤' : left ? 'Monstros: ' + left : (g.doorShown ? 'Vá para a saída!' : 'Ache a saída!'));
  }
  $$('.stat-ico').forEach(c => drawTo(c, CB.Px.icon(c.dataset.ico)));

  // ---------------- tamanho da tela ----------------
  function resize() {
    const dpr = Math.min(2, G.devicePixelRatio || 1);
    cv.width = Math.round(G.innerWidth * dpr); cv.height = Math.round(G.innerHeight * dpr);
    const mb = $('#menuBg'); mb.width = Math.round(G.innerWidth); mb.height = Math.round(G.innerHeight);
  }
  G.addEventListener('resize', resize);
  resize();

  // ---------------- laço ----------------
  let frameErrors = 0;
  function frame(now) {
    // agenda o próximo quadro antes de tudo: um erro num quadro não pode parar o jogo
    requestAnimationFrame(frame);
    // o relógio do quadro pode vir um pouco antes do horário de abertura: nunca deixa o tempo andar para trás
    const dt = Math.max(0, Math.min(0.05, (now - lastT) / 1000));
    lastT = Math.max(lastT, now); clock += dt;
    try {
      if (screen === 'menu') {
        CB.Render.menuBg($('#menuBg'), clock);
        drawHero();
      }
      if (screen === 'hud' && game) {
        if (!paused) {
          inputState.dirs = readDirs();
          // uma bomba por toque, mesmo que o quadro demore
          game.update(dt, inputState);
          inputState.bomb = false;
        }
        CB.Render.draw(ctx, game, Save.skin(), clock);
        updateHud();
        if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) $('#banner').classList.remove('show'); }
      }
    } catch (e) {
      if (frameErrors++ < 3 && G.console) G.console.error('Erro no quadro:', e);
    }
  }
  requestAnimationFrame(frame);

  // primeiro toque destrava o áudio
  G.addEventListener('pointerdown', () => { Audio.init(); Audio.resume(); }, { once: true });
  show('menu', false);
  CB.debug = { get game() { return game; }, startLevel, save };
})(typeof window !== 'undefined' ? window : globalThis);
