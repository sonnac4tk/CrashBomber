/* CrashBomber - desenho da arena (estilo cartoon) */
(function (G) {
  'use strict';
  const CB = (G.CB = G.CB || {});
  const FONT = 'Fredoka, "Trebuchet MS", sans-serif';

  function rrect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function shadow(ctx, cx, cy, w, h, a) {
    ctx.fillStyle = 'rgba(0,0,0,' + (a || 0.25) + ')';
    ctx.beginPath(); ctx.ellipse(cx, cy, w, h, 0, 0, Math.PI * 2); ctx.fill();
  }

  const R = {
    // câmera aproximada (~9 fileiras na tela) que segue o herói; se a arena couber, fica centralizada
    layout(cv, g, time) {
      const W = cv.width, H = cv.height;
      const fit = Math.min(W / CB.COLS, H / CB.ROWS);
      const T = Math.max(8, Math.floor(Math.max(fit, Math.min(H / 9, W / 13))));
      const AW = T * CB.COLS, AH = T * CB.ROWS;
      const clampAxis = (view, size, focus) => size <= view ? (view - size) / 2 : Math.max(view - size, Math.min(0, view / 2 - focus));
      let tx = (W - AW) / 2, ty = (H - AH) / 2;
      if (g) {
        tx = clampAxis(W, AW, g.player.x * T);
        ty = clampAxis(H, AH, g.player.y * T);
        const c = this._cam;
        if (!c || c.g !== g || c.T !== T) this._cam = { g, T, x: tx, y: ty, t: time };
        else {
          const dt = Math.max(0, Math.min(0.1, time - c.t)), k = 1 - Math.exp(-dt * 8);
          c.x += (tx - c.x) * k; c.y += (ty - c.y) * k; c.t = time;
        }
        tx = this._cam.x; ty = this._cam.y;
      }
      return { T, ox: Math.round(tx), oy: Math.round(ty), W, H };
    },

    background(ctx, L, world) {
      const key = world.id + L.W + 'x' + L.H;
      if (this._bgKey !== key) {
        const c = this._bg || (this._bg = document.createElement('canvas'));
        c.width = L.W; c.height = L.H;
        const x = c.getContext('2d');
        const g = x.createRadialGradient(L.W / 2, L.H / 2, L.H * 0.2, L.W / 2, L.H / 2, L.W * 0.7);
        g.addColorStop(0, CB.Px.shade(world.sky, -0.25)); g.addColorStop(1, CB.Px.shade(world.wall, -0.6));
        x.fillStyle = g; x.fillRect(0, 0, L.W, L.H);
        // bolinhas decorativas
        x.fillStyle = 'rgba(255,255,255,0.05)';
        const s = L.T * 0.9;
        for (let yy = 0; yy < L.H + s; yy += s) for (let xx = (yy / s) % 2 ? s / 2 : 0; xx < L.W + s; xx += s) { x.beginPath(); x.arc(xx, yy, s * 0.18, 0, Math.PI * 2); x.fill(); }
        this._bgKey = key;
      }
      ctx.drawImage(this._bg, 0, 0);
    },

    draw(ctx, g, skin, time) {
      const cv = ctx.canvas, L = this.layout(cv, g, time), T = L.T;
      const world = CB.WORLDS[g.lv.world], tl = CB.Px.tiles(g.lv.world);
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      this.background(ctx, L, world);

      ctx.save();
      let sx = 0, sy = 0;
      if (g.shake > 0) { sx = (Math.random() - 0.5) * T * 0.25; sy = (Math.random() - 0.5) * T * 0.25; }
      ctx.translate(L.ox + Math.round(sx), L.oy + Math.round(sy));
      // sombra da arena
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; rrect(ctx, T * 0.15, T * 0.25, g.W * T, g.H * T, T * 0.4); ctx.fill();

      // chão e paredes
      for (let y = 0; y < g.H; y++) for (let x = 0; x < g.W; x++) {
        const t = g.grid[y * g.W + x];
        const X = x * T, Y = y * T;
        if (t === 1) {
          const border = x === 0 || y === 0 || x === g.W - 1 || y === g.H - 1;
          ctx.drawImage(border ? tl.wall : tl.pillar, X, Y, T, T);
        } else {
          ctx.drawImage(tl.floor[(x + y) & 1], X, Y, T, T);
          if (g.tile(x, y - 1) !== 0) {
            const gr = ctx.createLinearGradient(0, Y, 0, Y + T * 0.3);
            gr.addColorStop(0, 'rgba(0,0,0,0.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = gr; ctx.fillRect(X, Y, T, T * 0.3);
          }
        }
      }

      // porta
      if (g.doorShown && g.door >= 0) {
        const x = g.door % g.W, y = Math.floor(g.door / g.W);
        if (g.doorOpen) {
          const gl = ctx.createRadialGradient((x + 0.5) * T, (y + 0.5) * T, 0, (x + 0.5) * T, (y + 0.5) * T, T);
          gl.addColorStop(0, 'rgba(154,246,255,' + (0.5 + 0.2 * Math.sin(time * 6)) + ')'); gl.addColorStop(1, 'rgba(154,246,255,0)');
          ctx.fillStyle = gl; ctx.fillRect((x - 0.5) * T, (y - 0.5) * T, T * 2, T * 2);
        }
        ctx.drawImage(CB.Px.door(g.doorOpen), x * T, y * T, T, T);
      }

      // poderes no chão
      for (const k in g.items) {
        const i = +k, x = i % g.W, y = Math.floor(i / g.W), it = g.items[k];
        const bob = Math.sin(time * 5 + i) * T * 0.05;
        shadow(ctx, (x + 0.5) * T, (y + 0.88) * T, T * 0.3, T * 0.07, 0.2);
        if (it.type === 'moeda') ctx.drawImage(CB.Px.coin(Math.floor(time * 8 + i) % 4), x * T + T * 0.12, y * T + T * 0.08 + bob, T * 0.76, T * 0.76);
        else {
          if (it.safe > 0.4 && Math.floor(time * 16) % 2) continue;
          ctx.drawImage(CB.Px.item(it.type), x * T + T * 0.06, y * T + bob, T * 0.88, T * 0.88);
        }
      }

      // blocos destrutíveis
      for (let y = 0; y < g.H; y++) for (let x = 0; x < g.W; x++) if (g.grid[y * g.W + x] === 2) ctx.drawImage(tl.soft, x * T, y * T, T, T);
      for (const br of g.breaking) {
        const k = br.t / 0.4, s = T * (0.5 + 0.6 * (1 - k));
        ctx.globalAlpha = k;
        ctx.drawImage(tl.soft, br.x * T + (T - s) / 2, br.y * T + (T - s) / 2, s, s);
        ctx.globalAlpha = 1;
      }

      // avisos (quadrados piscando em vermelho)
      for (const w of g.warnings) {
        const k = 1 - w.t / w.total, blink = Math.floor(time * (8 + k * 16)) % 2;
        ctx.fillStyle = blink ? 'rgba(255,64,64,0.5)' : 'rgba(255,205,56,0.3)';
        ctx.strokeStyle = blink ? 'rgba(255,255,255,0.7)' : 'rgba(255,64,64,0.6)';
        ctx.lineWidth = Math.max(1.5, T * 0.05);
        for (const i of w.tiles) { const x = i % g.W, y = Math.floor(i / g.W); rrect(ctx, x * T + T * 0.08, y * T + T * 0.08, T * 0.84, T * 0.84, T * 0.18); ctx.fill(); ctx.stroke(); }
      }

      // bombas
      for (const b of g.bombs) {
        const f = b.t < 0.7 ? Math.floor(time * 14) % 3 : Math.floor(time * 4) % 3;
        const X = (b.x - 0.5) * T, Y = (b.y - 0.5) * T;
        shadow(ctx, X + T * 0.48, Y + T * 0.9, T * 0.3, T * 0.08);
        if (b.owner === 'b') { ctx.fillStyle = 'rgba(255,64,64,0.3)'; rrect(ctx, X + T * 0.05, Y + T * 0.05, T * 0.9, T * 0.9, T * 0.2); ctx.fill(); }
        ctx.drawImage(CB.Px.bomb(f), X, Y, T, T);
        if (b.t < 0.6 && Math.floor(time * 20) % 2) { ctx.drawImage(CB.Px.bombWhite ? CB.Px.bombWhite(f) : CB.Px.bomb(f), X, Y, T, T); }
        this.spark(ctx, X + T * 0.76, Y + T * 0.13, T * 0.14, time);
      }

      // fogo
      ctx.save();
      for (const k in g.flames) this.flame(ctx, +k % g.W, Math.floor(+k / g.W), g.flames[k], T, time, 0);
      for (const k in g.flames) this.flame(ctx, +k % g.W, Math.floor(+k / g.W), g.flames[k], T, time, 1);
      for (const k in g.flames) this.flame(ctx, +k % g.W, Math.floor(+k / g.W), g.flames[k], T, time, 2);
      ctx.restore();

      // entidades (ordenadas pela altura)
      const ents = [];
      for (const e of g.enemies) ents.push({ y: e.y, f: () => this.enemy(ctx, e, T, time, g) });
      ents.push({ y: g.player.y, f: () => this.player(ctx, g, skin, T, time) });
      if (g.boss) ents.push({ y: g.boss.y + 0.5, f: () => this.boss(ctx, g.boss, T, time) });
      ents.sort((a, b) => a.y - b.y);
      for (const e of ents) e.f();

      // projéteis
      for (const p of g.projectiles) ctx.drawImage(CB.Px.projectile(p.col), (p.x - 0.32) * T, (p.y - 0.32) * T, T * 0.64, T * 0.64);

      // partículas
      for (const p of g.particles) {
        ctx.globalAlpha = Math.min(1, p.t * 3);
        ctx.fillStyle = p.col;
        ctx.beginPath(); ctx.arc(p.x * T, p.y * T, Math.max(2, p.s * T * 0.6), 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (world.dark) this.darkness(ctx, g, T, world.dark, time);

      // textos flutuantes
      ctx.textAlign = 'center';
      ctx.font = '700 ' + Math.round(T * 0.46) + 'px ' + FONT;
      ctx.lineJoin = 'round';
      for (const t of g.texts) {
        ctx.globalAlpha = Math.min(1, t.t * 2);
        ctx.lineWidth = Math.max(3, T * 0.12); ctx.strokeStyle = '#1d1b2a'; ctx.strokeText(t.s, t.x * T, t.y * T);
        ctx.fillStyle = t.col; ctx.fillText(t.s, t.x * T, t.y * T);
      }
      ctx.globalAlpha = 1;

      ctx.restore();

      // barra de vida do chefão (fixa no topo da tela)
      if (g.boss && (g.boss.state !== 'intro' || g.boss.t < 1)) {
        const b = g.boss, bh = Math.max(14, T * 0.5), bw = Math.min(T * 9, L.W * 0.46), bx = (L.W - bw) / 2, by = bh * 0.5, k = Math.max(0, b.hp / b.maxHp);
        ctx.fillStyle = '#1d1b2a'; rrect(ctx, bx - 4, by - 4, bw + 8, bh + 8, bh); ctx.fill();
        ctx.fillStyle = '#3a3f5c'; rrect(ctx, bx, by, bw, bh, bh / 2); ctx.fill();
        if (k > 0) {
          const gr = ctx.createLinearGradient(0, by, 0, by + bh);
          gr.addColorStop(0, b.phase === 2 ? '#ff8a6a' : '#ff6a7a'); gr.addColorStop(1, b.phase === 2 ? '#c8231a' : '#b8233a');
          ctx.fillStyle = gr; rrect(ctx, bx, by, Math.max(bh, bw * k), bh, bh / 2); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.35)'; rrect(ctx, bx + bh * 0.3, by + bh * 0.12, Math.max(0, bw * k - bh * 0.6), bh * 0.25, bh * 0.12); ctx.fill();
        }
        ctx.font = '700 ' + Math.round(bh * 0.72) + 'px ' + FONT;
        ctx.textAlign = 'center';
        ctx.lineWidth = 3; ctx.strokeStyle = '#1d1b2a'; ctx.strokeText(b.def.name, L.W / 2, by + bh * 0.78);
        ctx.fillStyle = '#ffffff'; ctx.fillText(b.def.name, L.W / 2, by + bh * 0.78);
      }

      if (g.flash > 0) { ctx.fillStyle = 'rgba(228,59,68,' + (g.flash * 1.4).toFixed(2) + ')'; ctx.fillRect(0, 0, L.W, L.H); }
      if (g.freeze > 0) { ctx.fillStyle = 'rgba(115,239,247,0.12)'; ctx.fillRect(0, 0, L.W, L.H); }
    },

    spark(ctx, x, y, r, time) {
      const k = 0.7 + 0.3 * Math.sin(time * 40);
      const gl = ctx.createRadialGradient(x, y, 0, x, y, r * 1.6);
      gl.addColorStop(0, 'rgba(255,240,160,0.9)'); gl.addColorStop(1, 'rgba(255,140,40,0)');
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y, r * 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + time * 6, rr = i % 2 ? r * 0.3 : r * k; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill();
    },

    // fogo em 3 camadas (externa, meio, miolo), desenhadas em passadas para emendar bem
    flame(ctx, x, y, f, T, time, layer) {
      const k = Math.min(1, f.t / 0.55), grow = k > 0.82 ? (1 - k) * 5.5 : 1;
      const wob = 1 + 0.06 * Math.sin(time * 30 + x * 2 + y * 3);
      const w = T * 0.86 * grow * (0.55 + 0.45 * k) * wob * [1, 0.68, 0.32][layer];
      const col = [k > 0.3 ? '#ef4a2a' : '#b8233a', '#ffb03a', '#fff6c8'][layer];
      ctx.fillStyle = col;
      if (layer === 0) { ctx.shadowColor = 'rgba(255,120,40,0.8)'; ctx.shadowBlur = T * 0.3; } else ctx.shadowBlur = 0;
      const X = x * T, Y = y * T, cx = X + T / 2, cy = Y + T / 2, h = w / 2;
      const kind = f.kind;
      if (kind === 'c') {
        ctx.beginPath(); ctx.arc(cx, cy, h * 1.15, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(X, cy - h, T, 2 * h); ctx.fillRect(cx - h, Y, 2 * h, T);
      } else if (kind === 'h') ctx.fillRect(X - 1, cy - h, T + 2, 2 * h);
      else if (kind === 'v') ctx.fillRect(cx - h, Y - 1, 2 * h, T + 2);
      else {
        const d = +kind[1], len = T * 0.62;
        // ponta arredondada: liga no lado de onde veio a explosão
        if (d === 0) { ctx.fillRect(cx - h, Y - 1, 2 * h, len); rrect(ctx, cx - h, Y, 2 * h, T * 0.92, h); }
        else if (d === 1) { ctx.fillRect(cx - h, Y + T - len, 2 * h, len + 1); rrect(ctx, cx - h, Y + T * 0.08, 2 * h, T * 0.92, h); }
        else if (d === 2) { ctx.fillRect(X + T - len, cy - h, len + 1, 2 * h); rrect(ctx, X + T * 0.08, cy - h, T * 0.92, 2 * h, h); }
        else { ctx.fillRect(X - 1, cy - h, len, 2 * h); rrect(ctx, X, cy - h, T * 0.92, 2 * h, h); }
        ctx.fill();
      }
      ctx.shadowBlur = 0;
    },

    player(ctx, g, skin, T, time) {
      const p = g.player;
      const X = (p.x - 0.5) * T, Y = (p.y - 0.5) * T;
      shadow(ctx, X + T / 2, Y + T * 0.9, T * 0.3, T * 0.08);
      // o herói é desenhado maior que um quadrado, com os pés no chão do quadrado
      const S = T * 1.5, left = X + T / 2 - S / 2, top = Y + T * 0.97 - S * 0.95;
      if (p.dead) {
        const k = Math.min(1, g.stateT / 1.2);
        ctx.save(); ctx.translate(X + T / 2, Y + T / 2); ctx.rotate(k * Math.PI * 4); ctx.scale(1 - k * 0.7, 1 - k * 0.7);
        ctx.drawImage(CB.Px.playerWhite(skin, 0, 0), -S / 2, -S * 0.6, S, S); ctx.restore();
        return;
      }
      if (g.state === 'won') {
        const k = Math.min(1, g.stateT / 0.8);
        ctx.save(); ctx.globalAlpha = 1 - k; ctx.translate(X + T / 2, Y + T / 2); ctx.scale(1 - k * 0.8, 1 + k); ctx.drawImage(CB.Px.player(skin, 0, 0), -S / 2, -S * 0.6, S, S); ctx.restore();
        return;
      }
      if (p.inv > 0 && p.shield <= 0 && Math.floor(time * 14) % 2) return;
      const fr = p.moving ? Math.floor(p.anim * 1.2) % 4 : 0;
      if (p.ghost > 0) ctx.globalAlpha = p.ghost < 2 && Math.floor(time * 10) % 2 ? 0.3 : 0.6;
      // parado: respira (estica e encolhe de leve, preso nos pés)
      const br = p.moving ? 0 : Math.sin(time * 3.2) * 0.025;
      ctx.save();
      ctx.translate(X + T / 2, Y + T * 0.97);
      ctx.scale(1 - br * 0.6, 1 + br);
      ctx.drawImage(CB.Px.player(skin, p.dir, fr), left - X - T / 2, top - Y - T * 0.97, S, S);
      ctx.restore();
      ctx.globalAlpha = 1;
      if (p.shield > 0 && !(p.shield < 2 && Math.floor(time * 10) % 2)) {
        const r = T * 0.62 + Math.sin(time * 8) * T * 0.03;
        const gr = ctx.createRadialGradient(X + T / 2, Y + T / 2, r * 0.6, X + T / 2, Y + T / 2, r);
        gr.addColorStop(0, 'rgba(115,239,247,0)'); gr.addColorStop(1, 'rgba(115,239,247,0.45)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(X + T / 2, Y + T / 2, r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(200,250,255,0.9)'; ctx.lineWidth = Math.max(2, T * 0.05); ctx.stroke();
      }
    },

    enemy(ctx, e, T, time, g) {
      const X = (e.x - 0.5) * T, Y = (e.y - 0.5) * T;
      const fr = Math.floor(e.anim) % 2;
      shadow(ctx, X + T / 2, Y + T * 0.9, T * 0.3, T * 0.08, 0.22);
      let img = CB.Px.enemy(e.type, fr);
      if ((e.inv > 0 && Math.floor(time * 16) % 2) || (e.fuse > 0 && Math.floor(time * 12) % 2)) img = CB.Px.enemyWhite(e.type, fr);
      const bob = e.type === 'morcego' || e.type === 'fantasma' ? Math.sin(e.anim * 1.5) * T * 0.06 - T * 0.06 : 0;
      ctx.save();
      if (e.def.wallpass) ctx.globalAlpha = 0.8;
      // um pouco maiores que o quadrado, com os pés no chão
      const S = T * 1.22, k = e.spawn > 0 ? 1 - e.spawn / 0.6 : 1;
      ctx.translate(X + T / 2, Y + T * 0.97 + bob);
      ctx.scale(e.dir === 3 && e.spawn <= 0 ? -k : k, k);
      ctx.drawImage(img, -S / 2, -S * 0.95, S, S);
      ctx.restore();
      if (e.def.hp > 1 && e.hp > 0) {
        for (let k = 0; k < e.hp; k++) ctx.drawImage(CB.Px.heart(true), X + T * 0.12 + k * T * 0.26, Y - T * 0.2, T * 0.26, T * 0.26);
      }
      if (g.freeze > 0) {
        ctx.fillStyle = 'rgba(160,240,255,0.45)'; rrect(ctx, X + T * 0.1, Y + T * 0.1, T * 0.8, T * 0.85, T * 0.2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = Math.max(1.5, T * 0.04); ctx.stroke();
      }
    },

    boss(ctx, b, T, time) {
      const fr = Math.floor(b.anim) % 2, S = T * 2.5;
      const X = b.x * T, Y = b.y * T;
      shadow(ctx, X, Y + S * 0.36, S * (0.38 - Math.min(0.15, b.air * 0.05)), S * 0.08, 0.3 - Math.min(0.18, b.air * 0.06));
      let img = CB.Px.boss(b.def.id, fr);
      if ((b.inv > 0 && Math.floor(time * 18) % 2) || (b.dying > 0 && Math.floor(time * 10) % 2)) img = CB.Px.bossWhite(b.def.id, fr);
      ctx.save();
      ctx.globalAlpha = b.alpha;
      ctx.translate(X, Y - b.air * T);
      if (b.def.move === 'roll' && b.state === 'move') ctx.rotate(b.anim * 2 * (b.vx >= 0 ? 1 : -1));
      if (b.dying > 0) { const k = b.dying / 2.2; ctx.scale(0.6 + 0.4 * k, 0.6 + 0.4 * k); }
      if (b.state === 'intro') { const k = Math.min(1, (1.8 - b.t) / 0.8); ctx.scale(k, k); }
      if (b.state === 'charge' && b.t > 0) ctx.translate((Math.random() - 0.5) * T * 0.15, 0);
      // respirando
      const br = 1 + Math.sin(time * 4) * 0.025;
      ctx.scale(br, 2 - br);
      ctx.drawImage(img, -S / 2, -S / 2 - T * 0.15, S, S);
      ctx.restore();
    },

    darkness(ctx, g, T, amount, time) {
      const W = g.W * T, H = g.H * T;
      let c = this._dark;
      if (!c || c.width !== W || c.height !== H) { c = this._dark = document.createElement('canvas'); c.width = W; c.height = H; }
      const x = c.getContext('2d');
      x.globalCompositeOperation = 'source-over';
      x.clearRect(0, 0, W, H);
      x.fillStyle = 'rgba(8,6,22,' + amount + ')';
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
      const W = cv.width, H = cv.height, T = Math.max(32, Math.round(H / 7));
      ctx.imageSmoothingEnabled = true;
      const n = CB.WORLDS.length, w = ((Math.floor(time / 6) % n) + n) % n, tl = CB.Px.tiles(w);
      const off = (time * T * 0.4) % (T * 2);
      for (let y = -1; y * T < H + T; y++) for (let x = -2; x * T < W + T; x++) {
        const X = x * T + off, Y = y * T;
        const solid = ((x + 100) % 2 === 0 && (y + 100) % 2 === 0);
        ctx.drawImage(solid ? tl.pillar : tl.floor[(x + y + 200) & 1], X, Y, T, T);
        const h = ((x * 73856093) ^ (y * 19349663)) >>> 0;
        if (!solid && h % 5 === 0) ctx.drawImage(tl.soft, X, Y, T, T);
      }
      const gr = ctx.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, W * 0.75);
      gr.addColorStop(0, 'rgba(26,28,44,0.35)'); gr.addColorStop(1, 'rgba(26,28,44,0.8)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    }
  };

  CB.Render = R;
})(typeof window !== 'undefined' ? window : globalThis);
