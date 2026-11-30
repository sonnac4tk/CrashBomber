/* CrashBomber - desenho da arena */
(function (G) {
  'use strict';
  const CB = (G.CB = G.CB || {});

  const R = {
    layout(cv) {
      const W = cv.width, H = cv.height;
      const T = Math.max(8, Math.floor(Math.min(W / CB.COLS, H / CB.ROWS)));
      return { T, ox: Math.floor((W - T * CB.COLS) / 2), oy: Math.floor((H - T * CB.ROWS) / 2), W, H };
    },

    draw(ctx, g, skin, time) {
      const cv = ctx.canvas, L = this.layout(cv), T = L.T, u = T / 16;
      const world = CB.WORLDS[g.lv.world], tl = CB.Px.tiles(g.lv.world);
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = CB.Px.shade(world.wall, -0.55);
      ctx.fillRect(0, 0, L.W, L.H);
      // listras decorativas nas laterais
      ctx.fillStyle = CB.Px.shade(world.wall, -0.45);
      for (let x = -L.H; x < L.W; x += T) { ctx.beginPath(); ctx.moveTo(x, L.H); ctx.lineTo(x + L.H, 0); ctx.lineTo(x + L.H + T / 2, 0); ctx.lineTo(x + T / 2, L.H); ctx.fill(); }

      ctx.save();
      let sx = 0, sy = 0;
      if (g.shake > 0) { sx = (Math.random() - 0.5) * T * 0.25; sy = (Math.random() - 0.5) * T * 0.25; }
      ctx.translate(L.ox + Math.round(sx), L.oy + Math.round(sy));
      const px = (v) => Math.round(v * T);

      // chão e paredes
      for (let y = 0; y < g.H; y++) for (let x = 0; x < g.W; x++) {
        const t = g.grid[y * g.W + x];
        const X = x * T, Y = y * T;
        if (t === 1) {
          const border = x === 0 || y === 0 || x === g.W - 1 || y === g.H - 1;
          ctx.drawImage(border ? tl.wall : tl.pillar, X, Y, T, T);
        } else {
          ctx.drawImage(tl.floor[(x + y) & 1], X, Y, T, T);
          // sombra embaixo das paredes
          if (g.tile(x, y - 1) !== 0) { ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(X, Y, T, Math.round(T * 0.2)); }
        }
      }

      // porta
      if (g.doorShown && g.door >= 0) {
        const x = g.door % g.W, y = Math.floor(g.door / g.W);
        ctx.drawImage(CB.Px.door(g.doorOpen), x * T, y * T, T, T);
        if (g.doorOpen) { ctx.globalAlpha = 0.25 + 0.2 * Math.sin(time * 6); ctx.fillStyle = '#73eff7'; ctx.fillRect(x * T, y * T, T, T); ctx.globalAlpha = 1; }
      }

      // poderes no chão
      for (const k in g.items) {
        const i = +k, x = i % g.W, y = Math.floor(i / g.W), it = g.items[k];
        const bob = Math.round(Math.sin(time * 5 + i) * u);
        if (it.type === 'moeda') ctx.drawImage(CB.Px.coin(Math.floor(time * 8 + i) % 4), x * T, y * T + bob, T, T);
        else {
          if (it.safe > 0.4 && Math.floor(time * 16) % 2) continue;
          ctx.drawImage(CB.Px.item(it.type), x * T, y * T + bob, T, T);
        }
      }

      // blocos destrutíveis
      for (let y = 0; y < g.H; y++) for (let x = 0; x < g.W; x++) if (g.grid[y * g.W + x] === 2) {
        ctx.drawImage(tl.soft, x * T, y * T, T, T);
        if (g.player.ghost > 0 && Math.floor(g.player.x) === x && Math.floor(g.player.y) === y) { /* jogador dentro: desenhado depois */ }
      }
      for (const br of g.breaking) {
        const k = br.t / 0.4, s = T * (0.4 + 0.6 * k);
        ctx.globalAlpha = k;
        ctx.drawImage(tl.soft, br.x * T + (T - s) / 2, br.y * T + (T - s) / 2, s, s);
        ctx.fillStyle = '#ffcd38'; ctx.globalAlpha = k * 0.5; ctx.fillRect(br.x * T, br.y * T, T, T);
        ctx.globalAlpha = 1;
      }

      // avisos (quadrados piscando em vermelho)
      for (const w of g.warnings) {
        const k = 1 - w.t / w.total, blink = Math.floor(time * (8 + k * 16)) % 2;
        ctx.fillStyle = blink ? 'rgba(255,64,64,0.55)' : 'rgba(255,205,56,0.35)';
        for (const i of w.tiles) { const x = i % g.W, y = Math.floor(i / g.W); ctx.fillRect(x * T + u, y * T + u, T - 2 * u, T - 2 * u); }
      }

      // bombas
      for (const b of g.bombs) {
        const f = b.t < 0.7 ? Math.floor(time * 14) % 3 : Math.floor(time * 4) % 3;
        const img = CB.Px.bomb(f);
        const X = (b.x - 0.5) * T, Y = (b.y - 0.5) * T;
        ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(X + 3 * u, Y + 13 * u, 10 * u, 2 * u);
        if (b.owner === 'b') { ctx.fillStyle = 'rgba(255,64,64,0.35)'; ctx.fillRect(X, Y, T, T); }
        ctx.drawImage(img, X, Y, T, T);
        // faísca do pavio
        const sp = Math.floor(time * 20) % 2;
        ctx.fillStyle = sp ? '#ffcd38' : '#ffffff';
        ctx.fillRect(X + 11 * u, Y + (sp ? 0 : u), 2 * u, 2 * u);
        if (b.t < 0.6) { ctx.globalAlpha = 0.5; ctx.fillStyle = '#ff4040'; if (sp) ctx.fillRect(X + 2 * u, Y + 3 * u, 12 * u, 12 * u); ctx.globalAlpha = 1; }
      }

      // fogo
      for (const k in g.flames) this.flame(ctx, +k % g.W, Math.floor(+k / g.W), g.flames[k], T, time);

      // entidades (ordenadas pela altura)
      const ents = [];
      for (const e of g.enemies) ents.push({ y: e.y, f: () => this.enemy(ctx, e, T, time, g) });
      ents.push({ y: g.player.y, f: () => this.player(ctx, g, skin, T, time) });
      if (g.boss) ents.push({ y: g.boss.y + 0.5, f: () => this.boss(ctx, g.boss, T, time) });
      ents.sort((a, b) => a.y - b.y);
      for (const e of ents) e.f();

      // projéteis
      for (const p of g.projectiles) ctx.drawImage(CB.Px.projectile(p.col), (p.x - 0.25) * T, (p.y - 0.25) * T, T / 2, T / 2);

      // partículas
      for (const p of g.particles) {
        ctx.globalAlpha = Math.min(1, p.t * 3);
        ctx.fillStyle = p.col;
        const s = Math.max(u * 2, p.s * T);
        ctx.fillRect(px(p.x) - s / 2, px(p.y) - s / 2, s, s);
      }
      ctx.globalAlpha = 1;

      // escuridão (cemitério e caverna)
      if (world.dark) this.darkness(ctx, g, T, world.dark, time);

      // textos flutuantes
      ctx.textAlign = 'center';
      ctx.font = 'bold ' + Math.round(T * 0.42) + 'px Pixelify, monospace';
      for (const t of g.texts) {
        ctx.globalAlpha = Math.min(1, t.t * 2);
        ctx.fillStyle = '#0b0c14'; ctx.fillText(t.s, px(t.x) + 2, px(t.y) + 2);
        ctx.fillStyle = t.col; ctx.fillText(t.s, px(t.x), px(t.y));
      }
      ctx.globalAlpha = 1;

      // barra de vida do chefão
      if (g.boss && g.boss.state !== 'intro' || (g.boss && g.boss.state === 'intro' && g.boss.t < 1)) {
        const b = g.boss, bw = T * 9, bx = (g.W * T - bw) / 2, by = T * 0.18, bh = T * 0.42;
        ctx.fillStyle = '#0b0c14'; ctx.fillRect(bx - 3, by - 3, bw + 6, bh + 6);
        ctx.fillStyle = '#333c57'; ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = b.phase === 2 ? '#ff4040' : '#e43b44';
        ctx.fillRect(bx, by, bw * Math.max(0, b.hp / b.maxHp), bh);
        ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(bx, by, bw * Math.max(0, b.hp / b.maxHp), bh / 3);
        ctx.font = 'bold ' + Math.round(T * 0.34) + 'px Pixelify, monospace';
        ctx.fillStyle = '#ffffff'; ctx.fillText(b.def.name, g.W * T / 2, by + bh * 0.8);
      }
      ctx.restore();

      if (g.flash > 0) { ctx.fillStyle = 'rgba(228,59,68,' + (g.flash * 1.4).toFixed(2) + ')'; ctx.fillRect(0, 0, L.W, L.H); }
      if (g.freeze > 0) { ctx.fillStyle = 'rgba(115,239,247,0.12)'; ctx.fillRect(0, 0, L.W, L.H); }
    },

    flame(ctx, x, y, f, T, time) {
      const k = Math.min(1, f.t / 0.55), grow = k > 0.8 ? (1 - k) * 5 : 1, w = 0.85 * grow * (0.6 + 0.4 * k);
      const X = x * T, Y = y * T, u = T / 16;
      const layers = [[w, '#b13e53'], [w * 0.75, '#ef7d57'], [w * 0.5, '#ffcd38'], [w * 0.22, '#ffffff']];
      const wob = Math.floor(time * 20 + x + y) % 2 ? u : 0;
      for (const [s, col] of layers) {
        ctx.fillStyle = col;
        const h = Math.round(T * s / 2 + wob * (s > 0.5 ? 1 : 0));
        const kind = f.kind;
        if (kind === 'c') {
          ctx.fillRect(X + T / 2 - h, Y + T / 2 - h, 2 * h, 2 * h);
          ctx.fillRect(X, Y + T / 2 - h * 0.7, T, 1.4 * h); ctx.fillRect(X + T / 2 - h * 0.7, Y, 1.4 * h, T);
        } else if (kind === 'h') ctx.fillRect(X, Y + T / 2 - h, T, 2 * h);
        else if (kind === 'v') ctx.fillRect(X + T / 2 - h, Y, 2 * h, T);
        else {
          const d = +kind[1];
          // pedaço da ponta: liga no lado de onde veio a explosão
          const len = T * 0.78;
          if (d === 0) ctx.fillRect(X + T / 2 - h, Y, 2 * h, len);
          else if (d === 1) ctx.fillRect(X + T / 2 - h, Y + T - len, 2 * h, len);
          else if (d === 2) ctx.fillRect(X + T - len, Y + T / 2 - h, len, 2 * h);
          else ctx.fillRect(X, Y + T / 2 - h, len, 2 * h);
          const cx = d === 2 ? X + T - len : d === 3 ? X + len : X + T / 2;
          const cy = d === 0 ? Y + len : d === 1 ? Y + T - len : Y + T / 2;
          ctx.fillRect(cx - h * 0.7, cy - h * 0.7, 1.4 * h, 1.4 * h);
        }
      }
    },

    player(ctx, g, skin, T, time) {
      const p = g.player, u = T / 16;
      const X = (p.x - 0.5) * T, Y = (p.y - 0.5) * T;
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(X + 4 * u, Y + 14 * u, 8 * u, 2 * u);
      if (p.dead) {
        // giro de derrota
        const k = Math.min(1, g.stateT / 1.2);
        ctx.save(); ctx.translate(X + T / 2, Y + T / 2); ctx.rotate(k * Math.PI * 4); ctx.scale(1 - k * 0.7, 1 - k * 0.7);
        ctx.drawImage(CB.Px.playerWhite(skin, 0, 0), -T / 2, -T / 2, T, T); ctx.restore();
        return;
      }
      if (g.state === 'won') {
        const k = Math.min(1, g.stateT / 0.8);
        ctx.save(); ctx.globalAlpha = 1 - k; ctx.translate(X + T / 2, Y + T / 2); ctx.scale(1 - k * 0.8, 1 + k); ctx.drawImage(CB.Px.player(skin, 0, 0), -T / 2, -T / 2, T, T); ctx.restore();
        return;
      }
      if (p.inv > 0 && p.shield <= 0 && Math.floor(time * 14) % 2) return;
      const fr = p.moving ? Math.floor(p.anim) % 2 : 0;
      const bob = p.moving && fr ? -u : 0;
      if (p.ghost > 0) ctx.globalAlpha = p.ghost < 2 && Math.floor(time * 10) % 2 ? 0.3 : 0.6;
      ctx.drawImage(CB.Px.player(skin, p.dir, fr), X, Y + bob - u, T, T);
      ctx.globalAlpha = 1;
      if (p.shield > 0 && !(p.shield < 2 && Math.floor(time * 10) % 2)) {
        ctx.strokeStyle = 'rgba(115,239,247,0.85)'; ctx.lineWidth = Math.max(2, u * 1.5);
        ctx.beginPath(); ctx.arc(X + T / 2, Y + T / 2, T * 0.58 + Math.sin(time * 8) * u, 0, Math.PI * 2); ctx.stroke();
      }
    },

    enemy(ctx, e, T, time, g) {
      const u = T / 16, X = (e.x - 0.5) * T, Y = (e.y - 0.5) * T;
      const fr = Math.floor(e.anim) % 2;
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(X + 4 * u, Y + 14 * u, 8 * u, 2 * u);
      let img = CB.Px.enemy(e.type, fr);
      if ((e.inv > 0 && Math.floor(time * 16) % 2) || (e.fuse > 0 && Math.floor(time * 12) % 2)) img = CB.Px.enemyWhite(e.type, fr);
      ctx.save();
      if (e.def.wallpass) ctx.globalAlpha = 0.78;
      if (e.spawn > 0) { const k = 1 - e.spawn / 0.6; ctx.translate(X + T / 2, Y + T); ctx.scale(k, k); ctx.translate(-T / 2, -T); ctx.drawImage(img, 0, 0, T, T); }
      else {
        const flip = e.dir === 2;
        if (flip) { ctx.translate(X + T, Y); ctx.scale(-1, 1); ctx.drawImage(img, 0, 0, T, T); }
        else ctx.drawImage(img, X, Y, T, T);
      }
      ctx.restore();
      if (e.def.hp > 1 && e.hp > 0) {
        for (let k = 0; k < e.hp; k++) { ctx.fillStyle = '#0b0c14'; ctx.fillRect(X + 2 * u + k * 4 * u, Y - 2 * u, 3.5 * u, 2 * u); ctx.fillStyle = '#e43b44'; ctx.fillRect(X + 2.5 * u + k * 4 * u, Y - 1.5 * u, 2.5 * u, u); }
      }
      if (g.freeze > 0) { ctx.fillStyle = 'rgba(115,239,247,0.45)'; ctx.fillRect(X + 2 * u, Y + 2 * u, 12 * u, 13 * u); }
    },

    boss(ctx, b, T, time) {
      const fr = Math.floor(b.anim) % 2, S = T * 2.2;
      const X = b.x * T, Y = b.y * T;
      // sombra
      ctx.fillStyle = 'rgba(0,0,0,' + (0.3 - Math.min(0.2, b.air * 0.06)) + ')';
      const sw = S * (0.8 - Math.min(0.3, b.air * 0.1));
      ctx.beginPath(); ctx.ellipse(X, Y + S * 0.42, sw / 2, S * 0.12, 0, 0, Math.PI * 2); ctx.fill();
      let img = CB.Px.boss(b.def.id, fr);
      if ((b.inv > 0 && Math.floor(time * 18) % 2) || (b.dying > 0 && Math.floor(time * 10) % 2)) img = CB.Px.bossWhite(b.def.id, fr);
      ctx.save();
      ctx.globalAlpha = b.alpha;
      ctx.translate(X, Y - b.air * T);
      if (b.def.move === 'roll' && b.state === 'move') ctx.rotate(b.anim * 2 * (b.vx >= 0 ? 1 : -1));
      if (b.dying > 0) { const k = b.dying / 2.2; ctx.scale(0.6 + 0.4 * k, 0.6 + 0.4 * k); }
      if (b.state === 'intro') { const k = Math.min(1, (1.8 - b.t) / 0.8); ctx.scale(k, k); }
      if (b.state === 'charge' && b.t > 0) ctx.translate((Math.random() - 0.5) * T * 0.15, 0);
      ctx.drawImage(img, -S / 2, -S / 2 - T * 0.1, S, S);
      ctx.restore();
    },

    darkness(ctx, g, T, amount, time) {
      const W = g.W * T, H = g.H * T;
      let c = this._dark;
      if (!c || c.width !== W || c.height !== H) { c = this._dark = document.createElement('canvas'); c.width = W; c.height = H; }
      const x = c.getContext('2d');
      x.globalCompositeOperation = 'source-over';
      x.clearRect(0, 0, W, H);
      x.fillStyle = 'rgba(5,5,15,' + amount + ')';
      x.fillRect(0, 0, W, H);
      x.globalCompositeOperation = 'destination-out';
      const hole = (cx, cy, r) => {
        const gr = x.createRadialGradient(cx, cy, r * 0.25, cx, cy, r);
        gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = gr; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
      };
      hole(g.player.x * T, g.player.y * T, T * (3.4 + Math.sin(time * 3) * 0.1));
      for (const k in g.flames) hole((+k % g.W + 0.5) * T, (Math.floor(+k / g.W) + 0.5) * T, T * 1.6);
      for (const b of g.bombs) hole(b.x * T, b.y * T, T * 0.9);
      if (g.boss) hole(g.boss.x * T, g.boss.y * T, T * 2);
      if (g.doorShown && g.doorOpen) hole((g.door % g.W + 0.5) * T, (Math.floor(g.door / g.W) + 0.5) * T, T * 1.2);
      ctx.drawImage(c, 0, 0);
    },

    // fundo animado do menu
    menuBg(cv, time) {
      const ctx = cv.getContext('2d');
      const W = cv.width, H = cv.height, T = Math.max(24, Math.round(H / 9));
      ctx.imageSmoothingEnabled = false;
      const w = Math.floor(time / 6) % CB.WORLDS.length, tl = CB.Px.tiles(w);
      const off = (time * T * 0.5) % (T * 2);
      for (let y = -1; y * T < H + T; y++) for (let x = -2; x * T < W + T; x++) {
        const X = x * T + off, Y = y * T;
        const solid = ((x + 100) % 2 === 0 && (y + 100) % 2 === 0);
        ctx.drawImage(solid ? tl.pillar : tl.floor[(x + y + 200) & 1], X, Y, T, T);
        const h = ((x * 73856093) ^ (y * 19349663)) >>> 0;
        if (!solid && h % 5 === 0) ctx.drawImage(tl.soft, X, Y, T, T);
      }
      ctx.fillStyle = 'rgba(26,28,44,0.55)'; ctx.fillRect(0, 0, W, H);
    }
  };

  CB.Render = R;
})(typeof window !== 'undefined' ? window : globalThis);
