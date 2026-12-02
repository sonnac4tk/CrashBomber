/* CrashBomber - dados do jogo: mundos, inimigos, chefões, poderes, loja e geração das fases */
(function (G) {
  'use strict';
  const CB = (G.CB = G.CB || {});

  CB.COLS = 15;
  CB.ROWS = 13;
  CB.TOTAL_LEVELS = 100;

  // ---------- 10 mundos de 10 fases (a 10ª de cada um é o chefão) ----------
  CB.WORLDS = [
    { id: 'jardim', name: 'Jardim Bombástico', floor: ['#5fa84a', '#56993f'], det: '#7cc35d', wall: '#3d5a3a', wallHi: '#5f7f55', soft: 'arbusto', softC: ['#2f8a3a', '#43b54c', '#1d5e29'], sky: '#38b764' },
    { id: 'deserto', name: 'Deserto Escaldante', floor: ['#e2bb72', '#d6ad62'], det: '#f0d090', wall: '#8a5a32', wallHi: '#b07a45', soft: 'arenito', softC: ['#c98a4b', '#e0a865', '#9b6636'], sky: '#ef7d57' },
    { id: 'gelo', name: 'Picos Gelados', floor: ['#cfe6f2', '#bcd9ea'], det: '#ffffff', wall: '#4a6f99', wallHi: '#6f95bf', soft: 'gelo', softC: ['#8ccdf0', '#c6ecff', '#5aa2d0'], sky: '#73eff7' },
    { id: 'floresta', name: 'Floresta Sombria', floor: ['#3f6b3a', '#375f33'], det: '#4f8547', wall: '#2c2a24', wallHi: '#4a4536', soft: 'tronco', softC: ['#8a5a32', '#b07a45', '#5e3b20'], sky: '#257179' },
    { id: 'fabrica', name: 'Fábrica Maluca', floor: ['#8b93a6', '#7d8598'], det: '#a6aebf', wall: '#333c57', wallHi: '#566c86', soft: 'caixote', softC: ['#d0a050', '#e8c070', '#9a7030'], sky: '#566c86' },
    { id: 'vulcao', name: 'Vulcão Furioso', floor: ['#5a3a3a', '#4d3030'], det: '#7a4040', wall: '#2a1a1a', wallHi: '#4a2a2a', soft: 'magma', softC: ['#5a4040', '#7a5a50', '#ff6a2a'], sky: '#b13e53' },
    { id: 'cemiterio', name: 'Cemitério Assombrado', floor: ['#4b4a63', '#424058'], det: '#5d5c7a', wall: '#22202f', wallHi: '#3a3850', soft: 'lapide', softC: ['#8b8fa6', '#b4b8cc', '#5d6075'], sky: '#5d275d', dark: 0.55 },
    { id: 'caverna', name: 'Caverna de Cristal', floor: ['#3a3550', '#332f47'], det: '#4a4466', wall: '#1d1a2b', wallHi: '#363050', soft: 'cristal', softC: ['#7a5ac9', '#b48cff', '#4a3490'], sky: '#41a6f6', dark: 0.42 },
    { id: 'ceu', name: 'Reino das Nuvens', floor: ['#8fb8e8', '#82acdd'], det: '#a8ccf2', wall: '#e0b040', wallHi: '#ffd86a', soft: 'nuvem', softC: ['#f4f4f4', '#ffffff', '#c2cfe0'], sky: '#a7f070' },
    { id: 'fortaleza', name: 'Fortaleza do Crash', floor: ['#3a2f3f', '#332936'], det: '#4a3d50', wall: '#120d14', wallHi: '#2a2030', soft: 'tijolo', softC: ['#a0403a', '#c55a4a', '#6a2a28'], sky: '#ffcd38' }
  ];

  // ---------- poderes (escondidos debaixo dos blocos) ----------
  CB.ITEMS = {
    bomba: { name: 'Bomba +1', desc: 'Coloca mais uma bomba de cada vez' },
    fogo: { name: 'Fogo +1', desc: 'Explosão vai um quadrado mais longe' },
    patins: { name: 'Patins', desc: 'Anda mais rápido' },
    chute: { name: 'Chute', desc: 'Encoste numa bomba para chutá-la' },
    escudo: { name: 'Escudo', desc: 'Invencível por 10 segundos' },
    coracao: { name: 'Coração', desc: 'Recupera 1 coração' },
    superfogo: { name: 'Superfogo', desc: 'Explosão no máximo' },
    fantasma: { name: 'Atravessa', desc: 'Passa por dentro dos blocos por 15 s' },
    relogio: { name: 'Relógio', desc: 'Congela os inimigos por 6 s' },
    moeda: { name: 'Moeda', desc: '' }
  };

  // ---------- inimigos ----------
  // ai: random (anda e vira), chase (persegue), smart (persegue e foge de bombas), shooter (atira alinhado), bomber (explode perto)
  CB.ENEMIES = {
    gosma: { name: 'Gosma', hp: 1, speed: 1.4, ai: 'random', coins: 1, from: 1 },
    morcego: { name: 'Morcego', hp: 1, speed: 2.4, ai: 'random', coins: 1, from: 4 },
    fantasma: { name: 'Fantasminha', hp: 1, speed: 1.3, ai: 'chase', wallpass: true, coins: 2, from: 12 },
    cuspidor: { name: 'Cuspidor', hp: 1, speed: 1.2, ai: 'shooter', coins: 2, from: 17 },
    cacador: { name: 'Caçador', hp: 1, speed: 2.0, ai: 'chase', coins: 2, from: 23 },
    bombinha: { name: 'Bombinha', hp: 1, speed: 1.8, ai: 'bomber', coins: 3, from: 32 },
    tanque: { name: 'Besouro Tanque', hp: 3, speed: 1.3, ai: 'chase', coins: 4, from: 42 },
    ninja: { name: 'Ninja', hp: 1, speed: 2.8, ai: 'smart', coins: 4, from: 56 }
  };

  // ---------- chefões (um a cada 10 fases) ----------
  // move: hop, chase, wander, teleport, fly, roll
  CB.BOSSES = [
    { id: 'gosmarei', name: 'Rei Gosma', hp: 6, speed: 2.2, move: 'hop', color: '#38b764',
      attacks: [{ t: 'stomp', cd: 0 }], splits: 'gosma' },
    { id: 'escorpiao', name: 'Escorpião Rei', hp: 8, speed: 1.6, move: 'chase', color: '#c98a4b',
      attacks: [{ t: 'aimed', cd: 2.6, n: 3 }, { t: 'charge', cd: 5.5 }] },
    { id: 'yeti', name: 'Yeti Glacial', hp: 9, speed: 1.5, move: 'wander', color: '#e8f4ff',
      attacks: [{ t: 'spread', cd: 3.2, n: 8 }, { t: 'stomp', cd: 6 }] },
    { id: 'planta', name: 'Planta Devoradora', hp: 10, speed: 0, move: 'teleport', color: '#7a3fa0',
      attacks: [{ t: 'spread', cd: 2.4, n: 12 }, { t: 'summon', cd: 9, e: 'cuspidor', n: 1 }] },
    { id: 'prensa', name: 'Robô Prensa', hp: 11, speed: 1.6, move: 'chase', color: '#8b93a6',
      attacks: [{ t: 'cross', cd: 3.6 }, { t: 'rows', cd: 5.5 }] },
    { id: 'dragao', name: 'Dragão de Magma', hp: 12, speed: 2.0, move: 'fly', color: '#e04a2a',
      attacks: [{ t: 'rain', cd: 2.8, n: 7 }, { t: 'aimed', cd: 2.2, n: 1 }] },
    { id: 'reifantasma', name: 'Rei Fantasma', hp: 13, speed: 1.7, move: 'fly', color: '#c6c0ff', ghost: true,
      attacks: [{ t: 'aimed', cd: 2.0, n: 3 }, { t: 'summon', cd: 8, e: 'fantasma', n: 2 }] },
    { id: 'tatu', name: 'Tatu de Cristal', hp: 14, speed: 4.2, move: 'roll', color: '#7a5ac9',
      attacks: [{ t: 'stomp', cd: 6 }, { t: 'spread', cd: 4.5, n: 6 }] },
    { id: 'mago', name: 'Mago Trovão', hp: 15, speed: 0, move: 'teleport', color: '#ffcd38',
      attacks: [{ t: 'cross', cd: 3.0 }, { t: 'rain', cd: 3.4, n: 8 }, { t: 'summon', cd: 11, e: 'morcego', n: 2 }] },
    { id: 'crash', name: 'CRASH, o Rei das Bombas', hp: 20, speed: 1.8, move: 'chase', color: '#b13e53',
      attacks: [{ t: 'bombs', cd: 3.2 }, { t: 'spread', cd: 3.6, n: 10 }, { t: 'rain', cd: 4.4, n: 8 }, { t: 'summon', cd: 10, e: 'ninja', n: 2 }] }
  ];

  // ---------- loja: melhorias permanentes ----------
  CB.UPGRADES = [
    { id: 'bombas', name: 'Bombas iniciais', desc: 'Quantas bombas você começa podendo pôr', base: 1, max: 5, cost: [150, 400, 900, 1800] },
    { id: 'fogo', name: 'Fogo inicial', desc: 'Alcance da explosão no começo da fase', base: 1, max: 5, cost: [150, 400, 900, 1800] },
    { id: 'velocidade', name: 'Velocidade', desc: 'Começa cada fase mais rápido', base: 0, max: 3, cost: [300, 800, 1600] },
    { id: 'coracoes', name: 'Corações', desc: 'Quantos golpes você aguenta por fase', base: 3, max: 6, cost: [250, 700, 1500] },
    { id: 'chute', name: 'Chute de fábrica', desc: 'Começa toda fase já sabendo chutar bombas', base: 0, max: 1, cost: [1200] },
    { id: 'ima', name: 'Ímã de moedas', desc: 'Puxa moedas e poderes de perto', base: 0, max: 2, cost: [500, 1400] }
  ];

  CB.SKINS = [
    { id: 'classico', name: 'Clássico', body: '#3b6ee8', acc: '#ff8a3a', hair: '#5a341c', cost: 0 },
    { id: 'fogo', name: 'Brasa', body: '#d8334a', acc: '#ffcd38', hair: '#ff6a1f', cost: 300 },
    { id: 'mato', name: 'Mato', body: '#3aa848', acc: '#a7f070', hair: '#2a5a1c', skin1: '#f6d2b0', skin2: '#d89a6a', cost: 300 },
    { id: 'noite', name: 'Noite', body: '#29366f', acc: '#73eff7', hair: '#e8ecff', cost: 600 },
    { id: 'ouro', name: 'Ouro', body: '#f5b700', acc: '#ffffff', hair: '#ffe36a', skin1: '#ffe9d6', skin2: '#f2b892', cost: 1500 },
    { id: 'sombra', name: 'Sombra', body: '#2a2438', acc: '#e8445a', hair: '#1d1b2a', skin1: '#d9a27a', skin2: '#9a5e3a', cost: 3000 }
  ];

  // ---------- gerador pseudoaleatório com semente (fases sempre iguais) ----------
  function rng(seed) {
    let s = (seed * 2654435761) >>> 0 || 1;
    return function () {
      s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  }
  CB.rng = rng;

  CB.worldOf = (n) => Math.floor((n - 1) / 10);
  CB.isBoss = (n) => n % 10 === 0;

  // tiles: 0 chão, 1 parede (indestrutível), 2 bloco (destrutível)
  CB.T = { FLOOR: 0, WALL: 1, SOFT: 2 };

  /** Monta a fase n (1..100). Sempre a mesma para o mesmo n. */
  CB.buildLevel = function (n) {
    const R = rng(n * 7919 + 13);
    const W = CB.COLS, H = CB.ROWS, w = CB.worldOf(n), idx = (n - 1) % 10;
    const boss = CB.isBoss(n);
    const grid = new Array(W * H).fill(0);
    const at = (x, y) => y * W + x;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) grid[at(x, y)] = 1;
      else if (!boss && x % 2 === 0 && y % 2 === 0) grid[at(x, y)] = 1;
    }

    // variações de parede por mundo (simétricas)
    if (!boss) {
      const variant = (w + idx) % 4;
      if (variant === 1 && w > 0) { // tira alguns pilares do meio
        for (let k = 0; k < 3; k++) { const x = 2 + 2 * Math.floor(R() * 6), y = 2 + 2 * Math.floor(R() * 5); grid[at(x, y)] = 0; grid[at(W - 1 - x, y)] = 0; }
      } else if (variant === 2 && w > 1) { // paredes extras em pares
        for (let k = 0; k < 4; k++) {
          const x = 1 + 2 * Math.floor(R() * 3) + 2, y = 1 + 2 * Math.floor(R() * 5) + 1;
          if (y < H - 1 && x < W - 1 && !(x <= 3 && y <= 3)) { grid[at(x, y)] = 1; grid[at(W - 1 - x, y)] = 1; }
        }
      }
    } else {
      // arena do chefão: alguns pilares para se esconder
      for (const [x, y] of [[3, 3], [11, 3], [3, 9], [11, 9]]) grid[at(x, y)] = 1;
    }

    const safe = new Set([at(1, 1), at(2, 1), at(1, 2), at(3, 1), at(1, 3)]);
    // garante que as paredes extras não tranquem o início
    for (const i of safe) grid[i] = 0;

    // blocos destrutíveis
    const density = boss ? 0.16 : Math.min(0.62, 0.38 + w * 0.02 + idx * 0.008);
    const softs = [];
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = at(x, y);
      if (grid[i] !== 0 || safe.has(i)) continue;
      if (boss && Math.abs(x - 7) < 3 && Math.abs(y - 6) < 3) continue;
      if (R() < density) { grid[i] = 2; softs.push(i); }
    }

    // poderes debaixo dos blocos
    const items = {};
    const pool = softs.slice();
    function take() { if (!pool.length) return -1; const k = Math.floor(R() * pool.length); return pool.splice(k, 1)[0]; }
    let door = -1;
    if (!boss) door = take();
    const list = [];
    if (boss) list.push('coracao', 'bomba', 'fogo');
    else {
      list.push('bomba', 'fogo');
      if (idx % 2 === 0) list.push('bomba'); else list.push('fogo');
      if (R() < 0.6) list.push('patins');
      if (n >= 6 && R() < 0.35) list.push('chute');
      if (n >= 8 && R() < 0.3) list.push('escudo');
      if (n >= 3 && R() < 0.4) list.push('coracao');
      if (n >= 15 && R() < 0.12) list.push('superfogo');
      if (n >= 20 && R() < 0.18) list.push('fantasma');
      if (n >= 10 && R() < 0.2) list.push('relogio');
    }
    for (const it of list) { const i = take(); if (i >= 0) items[i] = it; }
    // moedas
    for (const i of pool) if (R() < 0.18) items[i] = 'moeda';

    // inimigos
    const enemies = [];
    if (!boss) {
      const avail = Object.keys(CB.ENEMIES).filter(k => CB.ENEMIES[k].from <= n);
      const count = Math.min(11, 3 + Math.floor(n / 7) + (idx >= 5 ? 1 : 0));
      const free = [];
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (grid[at(x, y)] === 0 && x + y > 6) free.push([x, y]);
      // os mais novos aparecem com mais frequência no mundo em que estreiam
      const newest = avail.filter(k => CB.ENEMIES[k].from > n - 12);
      for (let k = 0; k < count && free.length; k++) {
        const j = Math.floor(R() * free.length);
        const [x, y] = free.splice(j, 1)[0];
        let type = (newest.length && R() < 0.4) ? newest[Math.floor(R() * newest.length)] : avail[Math.floor(R() * avail.length)];
        enemies.push({ type, x, y });
      }
    }

    const bossDef = boss ? CB.BOSSES[w] : null;
    return {
      n, world: w, idx, boss, bossDef, grid, items, door, enemies,
      time: boss ? 240 : 200,
      par: boss ? 110 : 75 + Math.floor(n / 4),
      speedMul: 1 + w * 0.06,
      reward: (boss ? 120 : 20) + n * 2
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
