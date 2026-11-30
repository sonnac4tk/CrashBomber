/* CrashBomber - regras do jogo: movimento em grade, bombas, explosões, inimigos e chefões */
(function (G) {
  'use strict';
  const CB = (G.CB = G.CB || {});
  const DX = [0, 0, -1, 1], DY = [1, -1, 0, 0], OPP = [1, 0, 3, 2];
  const FLAME_TIME = 0.55, FUSE = 2.4;

  class Game {
    constructor(n, save, emit) {
      const lv = CB.buildLevel(n);
      this.lv = lv; this.n = n;
      this.W = CB.COLS; this.H = CB.ROWS;
      this.emit = emit || (() => {});
      this.grid = lv.grid.slice();
      this.hidden = Object.assign({}, lv.items); // poderes ainda debaixo dos blocos
      this.items = {};                           // poderes à mostra no chão: i -> {type, safe, t}
      this.door = lv.door; this.doorShown = false; this.doorOpen = false;
      this.bombs = []; this.flames = {}; this.breaking = []; this.enemies = []; this.projectiles = [];
      this.warnings = []; this.particles = []; this.texts = [];
      this.time = lv.time; this.elapsed = 0; this.coins = 0; this.hits = 0;
      this.state = 'play'; this.stateT = 0; this.freeze = 0; this.shake = 0;
      this.flash = 0;

      const up = save.upgrades || {};
      const lvl = (id) => (up[id] || 0);
      const U = (id) => CB.UPGRADES.find(u => u.id === id);
      this.player = {
        x: 1.5, y: 1.5, dir: 0, anim: 0, moving: false,
        bombs: U('bombas').base + lvl('bombas'), fire: U('fogo').base + lvl('fogo'),
        speedLv: lvl('velocidade'), kick: lvl('chute') > 0, magnet: lvl('ima'),
        hearts: U('coracoes').base + lvl('coracoes'), inv: 1.5, shield: 0, ghost: 0, dead: 0
      };
      this.player.maxHearts = this.player.hearts;

      for (const e of lv.enemies) this.addEnemy(e.type, e.x, e.y);
      this.boss = null;
      if (lv.boss) this.setupBoss(lv.bossDef);
    }

    // ---------------- utilidades da grade ----------------
    idx(x, y) { return y * this.W + x; }
    inside(x, y) { return x >= 0 && y >= 0 && x < this.W && y < this.H; }
    tile(x, y) { return this.inside(x, y) ? this.grid[this.idx(x, y)] : 1; }
    bombAt(x, y) { for (const b of this.bombs) if (b.tx === x && b.ty === y) return b; return null; }
    playerSpeed() { return 3.3 + this.player.speedLv * 0.45; }

    canEnterPlayer(x, y) {
      const t = this.tile(x, y);
      if (t === 1) return false;
      if (t === 2 && !(this.player.ghost > 0)) return false;
      if (this.bombAt(x, y)) return false;
      return true;
    }
    canEnterEnemy(e, x, y) {
      const t = this.tile(x, y);
      if (t === 1) return false;
      if (t === 2 && !e.def.wallpass) return false;
      if (this.bombAt(x, y)) return false;
      return true;
    }

    // movimento em "trilhos" (como os clássicos): alinha no eixo de lado antes de virar
    moveLane(e, dir, d, can) {
      const dx = DX[dir], dy = DY[dir];
      const cx = Math.floor(e.x), cy = Math.floor(e.y);
      const along = dx !== 0 ? 'x' : 'y', side = dx !== 0 ? 'y' : 'x';
      const sideC = dx !== 0 ? cy : cx;
      const fwd = (sx, sy) => can(sx + dx, sy + dy);
      const off = e[side] - (sideC + 0.5);
      let moved = false;
      if (Math.abs(off) > 0.001) {
        let target = sideC;
        if (!fwd(cx, cy)) {
          // ajuda na curva: se a outra faixa estiver livre, escorrega até ela
          const other = sideC + Math.sign(off);
          const ox = dx !== 0 ? cx : other, oy = dx !== 0 ? other : cy;
          if (Math.abs(off) > 0.12 && can(ox, oy) && fwd(ox, oy)) target = other;
          else return false;
        }
        const goal = target + 0.5, diff = goal - e[side];
        const m = Math.min(Math.abs(diff), d);
        e[side] += Math.sign(diff) * m; d -= m; moved = m > 0;
        if (Math.abs(goal - e[side]) > 0.001) return moved;
        if (target !== sideC) return moved;
      }
      if (d <= 0) return moved;
      const cur = dx !== 0 ? cx : cy;
      let n = e[along] + (dx || dy) * d;
      if (!fwd(cx, cy)) {
        const lim = cur + 0.5;
        n = (dx || dy) > 0 ? Math.min(n, lim) : Math.max(n, lim);
      }
      if (Math.abs(n - e[along]) > 1e-6) moved = true;
      e[along] = n;
      return moved;
    }

    // ---------------- jogador ----------------
    updatePlayer(dt, input) {
      const p = this.player;
      if (p.dead) return;
      if (p.inv > 0) p.inv -= dt;
      if (p.shield > 0) p.shield -= dt;
      if (p.ghost > 0) {
        p.ghost -= dt;
        if (p.ghost <= 0 && this.tile(Math.floor(p.x), Math.floor(p.y)) === 2) p.ghost = 0.05; // não fica preso dentro do bloco
      }
      p.moving = false;
      const sp = this.playerSpeed() * dt;
      const can = (x, y) => this.canEnterPlayer(x, y);
      const dirs = input.dirs || [];
      for (let k = 0; k < dirs.length; k++) {
        const d = dirs[k];
        if (d < 0) continue;
        if (this.moveLane(p, d, sp, can)) { p.moving = true; p.dir = d; break; }
        if (k === 0) {
          p.dir = d;
          this.tryKick(d);
        }
      }
      if (p.moving) p.anim += dt * 8;
      if (input.bomb) this.placeBomb();
      // pegar poderes
      const tx = Math.floor(p.x), ty = Math.floor(p.y), i = this.idx(tx, ty);
      const it = this.items[i];
      if (it && it.safe <= 0.4) this.collect(i, it.type);
      // ímã
      if (p.magnet) {
        const r = 1 + p.magnet;
        for (const k in this.items) {
          const ii = +k, ix = ii % this.W + 0.5, iy = Math.floor(ii / this.W) + 0.5;
          if (Math.hypot(ix - p.x, iy - p.y) <= r && this.items[k].type !== 'door') this.collect(ii, this.items[k].type);
        }
      }
      // porta
      if (this.doorShown && this.doorOpen && i === this.door && Math.hypot(p.x - (tx + 0.5), p.y - (ty + 0.5)) < 0.35) this.win();
    }

    tryKick(dir) {
      const p = this.player;
      if (!p.kick) return;
      const tx = Math.floor(p.x), ty = Math.floor(p.y);
      const b = this.bombAt(tx + DX[dir], ty + DY[dir]);
      if (!b || b.slide >= 0) return;
      const off = dir < 2 ? Math.abs(p.x - (tx + 0.5)) : Math.abs(p.y - (ty + 0.5));
      if (off > 0.2) return;
      const nx = b.tx + DX[dir], ny = b.ty + DY[dir];
      if (!this.bombFree(nx, ny)) return;
      b.slide = dir;
      this.emit('kick');
    }

    bombFree(x, y) {
      if (this.tile(x, y) !== 0 || this.bombAt(x, y)) return false;
      for (const e of this.enemies) if (Math.floor(e.x) === x && Math.floor(e.y) === y) return false;
      const it = this.items[this.idx(x, y)];
      if (it) return false;
      return true;
    }

    placeBomb() {
      const p = this.player;
      const tx = Math.floor(p.x), ty = Math.floor(p.y);
      if (this.tile(tx, ty) !== 0 || this.bombAt(tx, ty)) return;
      if (this.bombs.filter(b => b.owner === 'p').length >= p.bombs) return;
      this.bombs.push({ tx, ty, x: tx + 0.5, y: ty + 0.5, t: FUSE, range: p.fire, owner: 'p', slide: -1, age: 0 });
      this.emit('place');
    }

    collect(i, type) {
      const p = this.player;
      delete this.items[i];
      const x = i % this.W + 0.5, y = Math.floor(i / this.W) + 0.5;
      let txt = CB.ITEMS[type] ? CB.ITEMS[type].name : '';
      switch (type) {
        case 'bomba': p.bombs = Math.min(9, p.bombs + 1); break;
        case 'fogo': p.fire = Math.min(10, p.fire + 1); break;
        case 'superfogo': p.fire = 10; break;
        case 'patins': p.speedLv = Math.min(6, p.speedLv + 1); break;
        case 'chute': p.kick = true; break;
        case 'escudo': p.shield = 10; break;
        case 'coracao': p.hearts = Math.min(p.maxHearts + 2, p.hearts + 1); break;
        case 'fantasma': p.ghost = 15; break;
        case 'relogio': this.freeze = 6; break;
        case 'moeda': this.coins += 5; txt = '+5'; this.emit('coin'); this.text(x, y, txt, '#ffcd38'); return;
      }
      this.text(x, y, txt, '#ffffff');
      this.emit('powerup');
    }

    hurtPlayer(src) {
      const p = this.player;
      if (p.dead || p.inv > 0 || p.shield > 0 || this.state !== 'play') return;
      p.hearts -= 1; this.hits++;
      p.inv = 2;
      this.shake = 0.3; this.flash = 0.25;
      this.emit('hurt');
      if (p.hearts <= 0) {
        p.dead = 1;
        this.lose(src === 'time' ? 'O tempo acabou!' : 'Você foi pelos ares!');
      }
    }

    // ---------------- bombas e explosões ----------------
    updateBombs(dt) {
      for (const b of this.bombs) {
        b.t -= dt; b.age += dt;
        if (b.slide >= 0) {
          const d = 7 * dt, dx = DX[b.slide], dy = DY[b.slide];
          const nx = b.tx + dx, ny = b.ty + dy;
          const cx = b.tx + 0.5, cy = b.ty + 0.5;
          const free = this.bombFree(nx, ny) && !this.playerOn(nx, ny);
          b.x += dx * d; b.y += dy * d;
          if (!free) {
            // para no centro do quadrado atual
            if ((dx > 0 && b.x >= cx) || (dx < 0 && b.x <= cx) || (dy > 0 && b.y >= cy) || (dy < 0 && b.y <= cy)) {
              b.x = cx; b.y = cy; b.slide = -1;
            }
          } else {
            const ntx = Math.floor(b.x), nty = Math.floor(b.y);
            if (ntx !== b.tx || nty !== b.ty) { b.tx = ntx; b.ty = nty; }
          }
        }
      }
      for (let k = 0; k < this.bombs.length; k++) {
        const b = this.bombs[k];
        if (b.t <= 0) { this.bombs.splice(k, 1); k--; this.explode(b); k = -1; }
      }
    }
    playerOn(x, y) { const p = this.player; return Math.floor(p.x) === x && Math.floor(p.y) === y; }

    explode(b) {
      const x0 = b.tx, y0 = b.ty;
      this.flameAt(x0, y0, 'c', b.owner);
      for (let d = 0; d < 4; d++) {
        for (let k = 1; k <= b.range; k++) {
          const x = x0 + DX[d] * k, y = y0 + DY[d] * k, t = this.tile(x, y);
          if (t === 1) break;
          const end = k === b.range;
          if (t === 2) { this.breakSoft(x, y); this.flameAt(x, y, 'e' + d, b.owner); break; }
          const other = this.bombAt(x, y);
          if (other) { other.t = Math.min(other.t, 0.06); }
          const i = this.idx(x, y);
          if (this.items[i] && this.items[i].safe <= 0) {
            delete this.items[i]; this.flameAt(x, y, 'e' + d, b.owner); this.puff(x + 0.5, y + 0.5, '#ffcd38', 6); break;
          }
          this.flameAt(x, y, end ? 'e' + d : (d < 2 ? 'v' : 'h'), b.owner);
        }
      }
      this.shake = Math.max(this.shake, 0.18);
      this.emit('boom');
    }

    flameAt(x, y, kind, owner) {
      const i = this.idx(x, y), f = this.flames[i];
      if (f && f.t > 0.15) {
        if (f.kind !== kind && kind !== 'c' && f.kind !== 'c') {
          const hv = (k) => k === 'h' || k[1] === '2' || k[1] === '3';
          f.kind = hv(f.kind) === hv(kind) ? (hv(kind) ? 'h' : 'v') : 'c';
        } else if (kind === 'c') f.kind = 'c';
        f.t = FLAME_TIME; if (owner !== 'b') f.owner = owner;
        return;
      }
      this.flames[i] = { kind, t: FLAME_TIME, owner };
    }

    breakSoft(x, y) {
      const i = this.idx(x, y);
      if (this.grid[i] !== 2) return;
      this.grid[i] = 0;
      this.breaking.push({ x, y, t: 0.4 });
      for (let k = 0; k < 5; k++) this.particles.push({ x: x + 0.5, y: y + 0.5, vx: (Math.random() - 0.5) * 5, vy: -Math.random() * 4 - 1, t: 0.6, col: CB.WORLDS[this.lv.world].softC[k % 3], g: 12, s: 0.18 });
      if (i === this.door) { this.doorShown = true; this.emit('door'); }
      else if (this.hidden[i]) { this.items[i] = { type: this.hidden[i], safe: 0.7, t: 0 }; delete this.hidden[i]; }
      this.emit('break');
    }

    // ---------------- inimigos ----------------
    addEnemy(type, x, y) {
      const def = CB.ENEMIES[type];
      const e = { type, def, x: x + 0.5, y: y + 0.5, tx: x, ty: y, dir: Math.floor(Math.random() * 4), hp: def.hp, inv: 0, anim: Math.random() * 4,
        speed: def.speed * this.lv.speedMul * (0.92 + Math.random() * 0.16), cool: 1 + Math.random() * 2, fuse: 0, stop: 0, spawn: 0.6 };
      this.enemies.push(e);
      return e;
    }

    bfs(sx, sy, can, goal, maxD) {
      const W = this.W, prev = new Int16Array(W * this.H).fill(-1), q = [sx + sy * W];
      prev[sx + sy * W] = sx + sy * W;
      for (let h = 0; h < q.length; h++) {
        const cur = q[h], cx = cur % W, cy = (cur / W) | 0;
        if (goal(cx, cy) && cur !== q[0]) {
          let c = cur; while (prev[c] !== q[0]) c = prev[c];
          const nx = c % W, ny = (c / W) | 0;
          for (let d = 0; d < 4; d++) if (sx + DX[d] === nx && sy + DY[d] === ny) return d;
        }
        if (maxD && h > maxD) break;
        for (let d = 0; d < 4; d++) {
          const nx = cx + DX[d], ny = cy + DY[d], ni = nx + ny * W;
          if (!this.inside(nx, ny) || prev[ni] >= 0 || !can(nx, ny)) continue;
          prev[ni] = cur; q.push(ni);
        }
      }
      return -1;
    }

    computeDanger() {
      const dz = new Uint8Array(this.W * this.H);
      for (const k in this.flames) dz[k] = 1;
      for (const b of this.bombs) {
        dz[this.idx(b.tx, b.ty)] = 1;
        for (let d = 0; d < 4; d++) for (let k = 1; k <= b.range; k++) {
          const x = b.tx + DX[d] * k, y = b.ty + DY[d] * k, t = this.tile(x, y);
          if (t === 1) break;
          dz[this.idx(x, y)] = 1;
          if (t === 2) break;
        }
      }
      for (const w of this.warnings) for (const i of w.tiles) dz[i] = 1;
      this.danger = dz;
    }

    chooseDir(e) {
      const p = this.player, can = (x, y) => this.canEnterEnemy(e, x, y);
      const opts = [];
      for (let d = 0; d < 4; d++) if (can(e.tx + DX[d], e.ty + DY[d])) opts.push(d);
      if (!opts.length) return -1;
      const ptx = Math.floor(p.x), pty = Math.floor(p.y);
      const dist = Math.abs(ptx - e.tx) + Math.abs(pty - e.ty);
      const ai = e.def.ai;
      if (ai === 'smart') {
        const dz = this.danger;
        const safe = (x, y) => can(x, y);
        if (dz[this.idx(e.tx, e.ty)]) {
          const d = this.bfs(e.tx, e.ty, safe, (x, y) => !dz[this.idx(x, y)], 120);
          if (d >= 0) return d;
        }
        const ok = opts.filter(d => !dz[this.idx(e.tx + DX[d], e.ty + DY[d])]);
        if (!p.dead && dist < 12) {
          const d = this.bfs(e.tx, e.ty, (x, y) => can(x, y) && !dz[this.idx(x, y)], (x, y) => x === ptx && y === pty, 200);
          if (d >= 0) return d;
        }
        const pool = ok.length ? ok : opts;
        return pool[Math.floor(Math.random() * pool.length)];
      }
      if ((ai === 'chase' || ai === 'bomber') && !p.dead && dist < (e.def.wallpass ? 14 : 9) && Math.random() < 0.85) {
        const d = this.bfs(e.tx, e.ty, can, (x, y) => x === ptx && y === pty, 200);
        if (d >= 0) return d;
      }
      // anda reto e às vezes vira; evita dar meia-volta
      if (opts.indexOf(e.dir) >= 0 && Math.random() < 0.7) return e.dir;
      const noBack = opts.filter(d => d !== OPP[e.dir]);
      const pool = noBack.length ? noBack : opts;
      return pool[Math.floor(Math.random() * pool.length)];
    }

    updateEnemies(dt) {
      const p = this.player;
      const anySmart = this.enemies.some(e => e.def.ai === 'smart');
      if (anySmart) this.computeDanger();
      for (const e of this.enemies) {
        e.anim += dt * 6;
        if (e.inv > 0) e.inv -= dt;
        if (e.spawn > 0) { e.spawn -= dt; continue; }
        if (this.freeze > 0) continue;
        if (e.stop > 0) { e.stop -= dt; continue; }
        // bombinha: acende o pavio perto do jogador
        if (e.def.ai === 'bomber') {
          if (e.fuse > 0) {
            e.fuse -= dt;
            if (e.fuse <= 0) { e.hp = 0; e.dead = true; this.explode({ tx: Math.floor(e.x), ty: Math.floor(e.y), range: 2, owner: 'e' }); }
            continue;
          }
          if (!p.dead && Math.hypot(p.x - e.x, p.y - e.y) < 1.6) { e.fuse = 1.1; this.emit('fuse'); continue; }
        }
        // cuspidor: atira quando estiver alinhado
        if (e.def.ai === 'shooter') {
          e.cool -= dt;
          if (e.cool <= 0 && !p.dead) {
            const ex = Math.floor(e.x), ey = Math.floor(e.y), px = Math.floor(p.x), py = Math.floor(p.y);
            let d = -1;
            if (ex === px && Math.abs(ey - py) <= 7) d = py > ey ? 0 : 1;
            else if (ey === py && Math.abs(ex - px) <= 7) d = px > ex ? 3 : 2;
            if (d >= 0 && this.clearLine(ex, ey, px, py)) {
              e.dir = d; e.stop = 0.45; e.cool = 2.4;
              this.projectiles.push({ x: e.x, y: e.y, vx: DX[d] * 5, vy: DY[d] * 5, r: 0.22, col: '#a7f070', owner: 'e', t: 4 });
              this.emit('shoot');
              continue;
            }
          }
        }
        // anda de quadrado em quadrado
        const gx = e.tx + 0.5, gy = e.ty + 0.5;
        let rem = e.speed * dt;
        const atCenter = Math.abs(e.x - gx) < 1e-4 && Math.abs(e.y - gy) < 1e-4;
        if (atCenter) {
          const d = this.chooseDir(e);
          if (d < 0) continue;
          e.dir = d; e.tx += DX[d]; e.ty += DY[d];
        } else if (!this.canEnterEnemy(e, e.tx, e.ty) && !(this.tile(e.tx, e.ty) === 0 && !this.bombAt(e.tx, e.ty))) {
          // o destino ficou bloqueado (bomba nova): volta
          e.tx -= DX[e.dir]; e.ty -= DY[e.dir]; e.dir = OPP[e.dir];
        }
        const tx = e.tx + 0.5, ty = e.ty + 0.5;
        const dx = tx - e.x, dy = ty - e.y, dd = Math.abs(dx) + Math.abs(dy);
        if (dd <= rem) { e.x = tx; e.y = ty; } else { e.x += Math.sign(dx) * Math.min(Math.abs(dx), rem); e.y += Math.sign(dy) * Math.min(Math.abs(dy), rem); }
      }
      // encostar no inimigo machuca
      for (const e of this.enemies) {
        if (e.dead || e.spawn > 0) continue;
        if (Math.abs(e.x - p.x) < 0.68 && Math.abs(e.y - p.y) < 0.68) this.hurtPlayer('enemy');
      }
    }

    clearLine(x0, y0, x1, y1) {
      const sx = Math.sign(x1 - x0), sy = Math.sign(y1 - y0);
      let x = x0, y = y0;
      while (x !== x1 || y !== y1) { x += sx; y += sy; if (this.tile(x, y) !== 0) return false; }
      return true;
    }

    hitEnemy(e) {
      if (e.inv > 0 || e.dead || e.spawn > 0) return;
      e.hp -= 1; e.inv = 0.7;
      if (e.hp <= 0) {
        e.dead = true;
        const c = e.def.coins * 5;
        this.coins += c;
        this.text(e.x, e.y - 0.3, '+' + c, '#ffcd38');
        this.puff(e.x, e.y, '#f4f4f4', 10);
        this.emit('enemyDie');
      } else this.emit('enemyHit');
    }

    // ---------------- chefão ----------------
    setupBoss(def) {
      const hpMul = 1;
      this.boss = { def, x: 7.5, y: 4.5, hp: def.hp * hpMul, maxHp: def.hp * hpMul, inv: 0, anim: 0, state: 'intro', t: 1.8,
        vx: 0, vy: 0, cds: def.attacks.map((a, k) => 2 + k * 1.3), alpha: 1, air: 0, tx: 7.5, ty: 4.5, phase: 1, splitAt: [0.66, 0.33], dying: 0 };
      if (def.move === 'roll') { this.boss.vx = 1; this.boss.vy = 0.7; }
    }

    bossTiles(b) {
      const out = [];
      for (let y = Math.floor(b.y - 0.9); y <= Math.floor(b.y + 0.9); y++) for (let x = Math.floor(b.x - 0.9); x <= Math.floor(b.x + 0.9); x++) if (this.inside(x, y)) out.push(this.idx(x, y));
      return out;
    }

    clampBoss(b) {
      b.x = Math.max(2, Math.min(this.W - 2, b.x));
      b.y = Math.max(2, Math.min(this.H - 2, b.y));
    }

    updateBoss(dt) {
      const b = this.boss, p = this.player, def = b.def;
      b.anim += dt * 4;
      if (b.inv > 0) b.inv -= dt;
      if (b.dying > 0) {
        b.dying -= dt;
        if (Math.random() < dt * 14) this.puff(b.x + (Math.random() - 0.5) * 2, b.y + (Math.random() - 0.5) * 2, Math.random() < 0.5 ? '#ffcd38' : '#ef7d57', 6);
        if (Math.random() < dt * 5) this.emit('boom');
        if (b.dying <= 0) {
          this.boss = null;
          for (const e of this.enemies) if (!e.dead) { e.dead = true; this.puff(e.x, e.y, '#f4f4f4', 8); }
          this.door = this.idx(7, 6); this.grid[this.door] = 0; this.doorShown = true;
          delete this.items[this.door];
          this.emit('door');
        }
        return;
      }
      if (b.state === 'intro') { b.t -= dt; if (b.t <= 0) b.state = 'move'; return; }
      if (this.freeze > 0) return;
      const fast = b.phase === 2 ? 1.3 : 1;
      if (b.hp <= b.maxHp / 2 && b.phase === 1) { b.phase = 2; this.text(b.x, b.y - 1.5, 'FURIOSO!', '#ff4040'); this.emit('roar'); }

      // movimento
      const toP = Math.atan2(p.y - b.y, p.x - b.x);
      switch (def.move) {
        case 'chase': case 'fly': {
          if (b.state === 'charge') break;
          const wob = def.move === 'fly' ? Math.sin(b.anim * 0.7) * 0.8 : 0;
          const s = def.speed * fast * dt;
          if (Math.hypot(p.x - b.x, p.y - b.y) > 0.6) { b.x += Math.cos(toP) * s - Math.sin(toP) * wob * dt; b.y += Math.sin(toP) * s + Math.cos(toP) * wob * dt; }
          break;
        }
        case 'wander': {
          if (Math.hypot(b.tx - b.x, b.ty - b.y) < 0.2) { b.tx = 2.5 + Math.random() * 10; b.ty = 2.5 + Math.random() * 8; if (Math.random() < 0.5) { b.tx = p.x; b.ty = p.y; } }
          const a = Math.atan2(b.ty - b.y, b.tx - b.x), s = def.speed * fast * dt;
          b.x += Math.cos(a) * s; b.y += Math.sin(a) * s;
          break;
        }
        case 'hop': {
          b.t -= dt;
          if (b.state === 'move' && b.t <= 0) { b.state = 'jump'; b.t = 0.95 / fast; b.sx = b.x; b.sy = b.y; b.tx = Math.max(2, Math.min(13, p.x)); b.ty = Math.max(2, Math.min(11, p.y)); this.emit('jump'); }
          if (b.state === 'jump') {
            const k = 1 - Math.max(0, b.t) / (0.95 / fast);
            b.x = b.sx + (b.tx - b.sx) * k; b.y = b.sy + (b.ty - b.sy) * k; b.air = Math.sin(k * Math.PI) * 2.5;
            if (b.t <= 0) { b.air = 0; b.state = 'move'; b.t = 1.0 / fast; this.stomp(b, 1); }
          }
          break;
        }
        case 'teleport': {
          b.t -= dt;
          if (b.state === 'move' && b.t <= 0) { b.state = 'fadeout'; b.t = 0.5; }
          else if (b.state === 'fadeout') { b.alpha = Math.max(0, b.t / 0.5); if (b.t <= 0) { this.teleportBoss(b); b.state = 'fadein'; b.t = 0.5; this.emit('teleport'); } }
          else if (b.state === 'fadein') { b.alpha = 1 - Math.max(0, b.t / 0.5); if (b.t <= 0) { b.alpha = 1; b.state = 'move'; b.t = 4.2 / fast; } }
          break;
        }
        case 'roll': {
          b.t -= dt;
          if (b.state === 'rest') { if (b.t <= 0) { b.state = 'move'; b.t = 5; const a = toP + (Math.random() - 0.5) * 0.8; b.vx = Math.cos(a); b.vy = Math.sin(a); } break; }
          if (b.state === 'move' && b.t <= 0) { b.state = 'rest'; b.t = 1.6; break; }
          const s = def.speed * fast * dt;
          b.x += b.vx * s; b.y += b.vy * s;
          if (b.x <= 2 || b.x >= this.W - 2) { b.vx = -b.vx; this.shake = 0.12; this.emit('thud'); }
          if (b.y <= 2 || b.y >= this.H - 2) { b.vy = -b.vy; this.shake = 0.12; this.emit('thud'); }
          for (const i of this.bossTiles(b)) if (this.grid[i] === 2) this.breakSoft(i % this.W, Math.floor(i / this.W));
          break;
        }
      }
      if (b.state === 'charge') {
        b.t -= dt;
        if (b.t <= 0) {
          const s = 9 * dt; b.x += b.vx * s; b.y += b.vy * s;
          if (b.x <= 2 || b.x >= this.W - 2 || b.y <= 2 || b.y >= this.H - 2) { b.state = 'move'; this.shake = 0.25; this.emit('thud'); }
        }
      }
      if (b.state === 'ghost') { b.t -= dt; b.alpha = 0.3; if (b.t <= 0) { b.state = 'move'; b.alpha = 1; } }
      this.clampBoss(b);

      // ataques
      const busy = b.state !== 'move';
      for (let k = 0; k < def.attacks.length; k++) {
        const a = def.attacks[k];
        if (!a.cd) continue;
        b.cds[k] -= dt * fast;
        if (b.cds[k] <= 0 && !busy) { b.cds[k] = a.cd * (0.85 + Math.random() * 0.3); this.bossAttack(b, a); break; }
      }
      if (def.ghost && b.state === 'move' && Math.random() < dt * 0.12) { b.state = 'ghost'; b.t = 2.2; }

      // encostar no chefão machuca
      if (b.air < 0.5 && b.alpha > 0.5 && Math.abs(p.x - b.x) < 1.25 && Math.abs(p.y - b.y) < 1.25) this.hurtPlayer('boss');
    }

    teleportBoss(b) {
      const p = this.player;
      for (let tries = 0; tries < 30; tries++) {
        const x = 2.5 + Math.floor(Math.random() * 10), y = 2.5 + Math.floor(Math.random() * 8);
        if (Math.hypot(x - p.x, y - p.y) > 4) { b.x = x; b.y = y; return; }
      }
    }

    bossAttack(b, a) {
      const p = this.player, W = this.W;
      const free = (x, y) => this.inside(x, y) && this.tile(x, y) !== 1;
      switch (a.t) {
        case 'aimed': {
          const base = Math.atan2(p.y - b.y, p.x - b.x), n = a.n || 1;
          for (let k = 0; k < n; k++) { const ang = base + (k - (n - 1) / 2) * 0.28; this.shoot(b.x, b.y, ang, 5.2); }
          this.emit('shoot');
          break;
        }
        case 'spread': {
          const n = a.n || 8, off = Math.random() * Math.PI;
          for (let k = 0; k < n; k++) this.shoot(b.x, b.y, off + k * Math.PI * 2 / n, 3.8);
          this.emit('shoot');
          break;
        }
        case 'stomp': this.stomp(b, 2); break;
        case 'charge': {
          const dx = p.x - b.x, dy = p.y - b.y;
          if (Math.abs(dx) > Math.abs(dy)) { b.vx = Math.sign(dx); b.vy = 0; } else { b.vx = 0; b.vy = Math.sign(dy); }
          b.state = 'charge'; b.t = 0.7;
          const tiles = [];
          let x = b.x, y = b.y;
          for (let k = 0; k < 14; k++) { x += b.vx; y += b.vy; if (x < 1 || y < 1 || x > W - 1 || y > this.H - 1) break; tiles.push(this.idx(Math.floor(x), Math.floor(y))); }
          this.warnings.push({ tiles, t: 0.7, total: 0.7, fx: false });
          this.emit('roar');
          break;
        }
        case 'cross': {
          const tx = Math.floor(b.x), ty = Math.floor(b.y), tiles = [];
          for (let x = 1; x < W - 1; x++) if (free(x, ty)) tiles.push(this.idx(x, ty));
          for (let y = 1; y < this.H - 1; y++) if (free(tx, y)) tiles.push(this.idx(tx, y));
          this.warnings.push({ tiles, t: 1.0, total: 1.0, fx: true });
          this.emit('charge');
          break;
        }
        case 'rows': {
          const rows = new Set([Math.floor(p.y)]);
          while (rows.size < 2) rows.add(1 + Math.floor(Math.random() * (this.H - 2)));
          const tiles = [];
          for (const y of rows) for (let x = 1; x < W - 1; x++) if (free(x, y)) tiles.push(this.idx(x, y));
          this.warnings.push({ tiles, t: 1.1, total: 1.1, fx: true });
          this.emit('charge');
          break;
        }
        case 'rain': {
          const set = new Set([this.idx(Math.floor(p.x), Math.floor(p.y))]);
          let tries = 0;
          while (set.size < (a.n || 6) + (b.phase === 2 ? 3 : 0) && tries++ < 200) {
            const x = 1 + Math.floor(Math.random() * (W - 2)), y = 1 + Math.floor(Math.random() * (this.H - 2));
            if (free(x, y)) set.add(this.idx(x, y));
          }
          this.warnings.push({ tiles: [...set], t: 1.1, total: 1.1, fx: true });
          this.emit('charge');
          break;
        }
        case 'summon': {
          const alive = this.enemies.filter(e => !e.dead).length;
          if (alive >= 6) break;
          for (let k = 0; k < (a.n || 1); k++) this.spawnNear(a.e, b.x, b.y);
          this.emit('summon');
          break;
        }
        case 'bombs': {
          const spots = [[Math.floor(p.x), Math.floor(p.y)]];
          for (let k = 0; k < 2; k++) spots.push([Math.floor(p.x) + Math.floor(Math.random() * 5) - 2, Math.floor(p.y) + Math.floor(Math.random() * 5) - 2]);
          for (const [x, y] of spots) if (this.tile(x, y) === 0 && !this.bombAt(x, y)) this.bombs.push({ tx: x, ty: y, x: x + 0.5, y: y + 0.5, t: 2.0, range: 3, owner: 'b', slide: -1, age: 0 });
          this.emit('place');
          break;
        }
      }
    }

    spawnNear(type, bx, by) {
      for (let tries = 0; tries < 40; tries++) {
        const x = Math.floor(bx) + Math.floor(Math.random() * 7) - 3, y = Math.floor(by) + Math.floor(Math.random() * 7) - 3;
        if (this.tile(x, y) !== 0 || this.bombAt(x, y)) continue;
        if (Math.hypot(x + 0.5 - this.player.x, y + 0.5 - this.player.y) < 2.5) continue;
        this.addEnemy(type, x, y);
        return;
      }
    }

    stomp(b, r) {
      const tx = Math.floor(b.x), ty = Math.floor(b.y), tiles = [];
      for (let y = ty - r; y <= ty + r + 1; y++) for (let x = tx - r; x <= tx + r + 1; x++) if (this.inside(x, y) && this.tile(x, y) !== 1) tiles.push(this.idx(x, y));
      if (b.def.move === 'hop' && r === 1) {
        // aterrissagem: dano na hora
        for (const i of tiles) this.flameAt(i % this.W, Math.floor(i / this.W), 'c', 'b');
        this.shake = 0.35; this.emit('thud');
        return;
      }
      this.warnings.push({ tiles, t: 0.8, total: 0.8, fx: true });
      this.emit('charge');
    }

    shoot(x, y, ang, sp) {
      this.projectiles.push({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, r: 0.25, col: this.boss ? this.boss.def.color : '#ff4040', owner: 'b', t: 6 });
    }

    hitBoss() {
      const b = this.boss;
      if (!b || b.inv > 0 || b.dying > 0 || b.air > 0.4 || b.alpha < 0.6 || b.state === 'intro') return;
      b.hp -= 1; b.inv = 0.9;
      this.emit('bossHit');
      this.shake = 0.2;
      if (b.def.splits) for (const s of b.splitAt) if (b.hp / b.maxHp <= s && !b['split' + s]) { b['split' + s] = 1; this.spawnNear(b.def.splits, b.x, b.y); this.spawnNear(b.def.splits, b.x, b.y); }
      if (b.hp <= 0) {
        b.dying = 2.2; this.coins += 50;
        this.text(b.x, b.y - 1, '+50', '#ffcd38');
        this.warnings = [];
        this.emit('bossDie');
      }
    }

    // ---------------- efeitos ----------------
    puff(x, y, col, n) {
      for (let k = 0; k < n; k++) {
        const a = Math.random() * Math.PI * 2, s = 1 + Math.random() * 3;
        this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0.4 + Math.random() * 0.3, col, g: 0, s: 0.14 + Math.random() * 0.1 });
      }
    }
    text(x, y, s, col) { this.texts.push({ x, y, s, col, t: 1.1 }); }

    win() {
      if (this.state !== 'play') return;
      this.state = 'won'; this.stateT = 0;
      this.emit('win');
    }
    lose(reason) {
      if (this.state !== 'play') return;
      this.state = 'lost'; this.stateT = 0; this.reason = reason;
      this.emit('lose');
    }

    // ---------------- passo da simulação ----------------
    update(dt, input) {
      dt = Math.min(dt, 1 / 30);
      this.stateT += dt;
      if (this.shake > 0) this.shake -= dt;
      if (this.flash > 0) this.flash -= dt;
      for (const pa of this.particles) { pa.t -= dt; pa.x += pa.vx * dt; pa.y += pa.vy * dt; pa.vy += pa.g * dt; }
      this.particles = this.particles.filter(pa => pa.t > 0);
      for (const t of this.texts) { t.t -= dt; t.y -= dt * 0.8; }
      this.texts = this.texts.filter(t => t.t > 0);
      for (const br of this.breaking) br.t -= dt;
      this.breaking = this.breaking.filter(br => br.t > 0);
      if (this.state !== 'play') { this.player.anim += dt * 4; return; }

      this.elapsed += dt;
      this.time -= dt;
      if (this.time <= 0) { this.time = 0; this.player.inv = 0; this.player.shield = 0; this.player.hearts = 1; this.hurtPlayer('time'); return; }
      if (this.freeze > 0) this.freeze -= dt;
      for (const k in this.items) this.items[k].safe -= dt;

      this.updatePlayer(dt, input);
      this.updateBombs(dt);
      this.updateEnemies(dt);
      if (this.boss) this.updateBoss(dt);

      // projéteis
      for (const pr of this.projectiles) {
        pr.t -= dt; pr.x += pr.vx * dt; pr.y += pr.vy * dt;
        const t = this.tile(Math.floor(pr.x), Math.floor(pr.y));
        if (t === 1 || (t === 2 && pr.owner === 'e')) { pr.t = 0; this.puff(pr.x, pr.y, pr.col, 4); continue; }
        const p = this.player;
        if (Math.abs(pr.x - p.x) < 0.45 && Math.abs(pr.y - p.y) < 0.45) { pr.t = 0; this.hurtPlayer('shot'); }
      }
      this.projectiles = this.projectiles.filter(pr => pr.t > 0);

      // avisos do chefão viram fogo
      for (const w of this.warnings) {
        w.t -= dt;
        if (w.t <= 0 && w.fx) {
          for (const i of w.tiles) {
            const x = i % this.W, y = Math.floor(i / this.W);
            if (this.grid[i] === 2) this.breakSoft(x, y);
            const bb = this.bombAt(x, y); if (bb) bb.t = Math.min(bb.t, 0.06);
            this.flameAt(x, y, 'c', 'b');
          }
          this.emit('boom'); this.shake = Math.max(this.shake, 0.2);
        }
      }
      this.warnings = this.warnings.filter(w => w.t > 0);

      // fogo: dano em tudo que estiver nele
      const p = this.player;
      for (const k in this.flames) {
        const f = this.flames[k];
        f.t -= dt;
        if (f.t <= 0) { delete this.flames[k]; continue; }
        const i = +k, x = i % this.W, y = Math.floor(i / this.W);
        if (Math.floor(p.x) === x && Math.floor(p.y) === y) this.hurtPlayer('fire');
        for (const e of this.enemies) if (!e.dead && Math.floor(e.x) === x && Math.floor(e.y) === y) this.hitEnemy(e);
        if (this.boss && f.owner !== 'b' && this.bossTiles(this.boss).indexOf(i) >= 0) this.hitBoss();
      }
      this.enemies = this.enemies.filter(e => !e.dead);

      // porta abre quando não sobra ninguém
      const open = this.enemies.length === 0 && !this.boss;
      if (open && !this.doorOpen) { this.doorOpen = true; if (this.doorShown) this.emit('doorOpen'); }
      if (!open) this.doorOpen = false;
    }

    stars() {
      return 1 + (this.hits === 0 ? 1 : 0) + (this.elapsed <= this.lv.par ? 1 : 0);
    }
  }

  CB.Game = Game;
  CB.DX = DX; CB.DY = DY;
})(typeof window !== 'undefined' ? window : globalThis);
