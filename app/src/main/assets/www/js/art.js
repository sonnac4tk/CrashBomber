/* CrashBomber - arte desenhada (estilo cartoon), toda feita no código com curvas, degradês e contornos.
 * Cada desenho é feito num espaço de 100x100 unidades e guardado em cache numa imagem de alta resolução. */
(function (G) {
  'use strict';
  const CB = (G.CB = G.CB || {});
  const INK = '#1d1b2a';
  const SPR = 112, BOSS = 240;

  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    if (f < 0) { r *= 1 + f; g *= 1 + f; b *= 1 + f; } else { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
    return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  }

  function mk(size) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const x = c.getContext('2d');
    x.scale(size / 100, size / 100);
    x.lineJoin = 'round'; x.lineCap = 'round';
    return { c, x };
  }

  // ---------- ferramentas de desenho ----------
  const D = {
    ell(x, cx, cy, rx, ry, rot) { x.beginPath(); x.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, Math.PI * 2); },
    circ(x, cx, cy, r) { D.ell(x, cx, cy, r, r); },
    rr(x, X, Y, W, H, r) {
      r = Math.min(r, W / 2, H / 2);
      x.beginPath();
      x.moveTo(X + r, Y); x.arcTo(X + W, Y, X + W, Y + H, r); x.arcTo(X + W, Y + H, X, Y + H, r);
      x.arcTo(X, Y + H, X, Y, r); x.arcTo(X, Y, X + W, Y, r); x.closePath();
    },
    poly(x, pts) { x.beginPath(); x.moveTo(pts[0][0], pts[0][1]); for (let k = 1; k < pts.length; k++) x.lineTo(pts[k][0], pts[k][1]); x.closePath(); },
    fs(x, fill, lw) {
      x.fillStyle = fill; x.fill();
      if (lw !== 0) { x.lineWidth = lw || 3.6; x.strokeStyle = INK; x.stroke(); }
    },
    // degradê redondo com luz vindo de cima à esquerda
    rg(x, cx, cy, r, light, dark) {
      const g = x.createRadialGradient(cx - r * 0.35, cy - r * 0.45, r * 0.08, cx, cy, r * 1.05);
      g.addColorStop(0, light); g.addColorStop(1, dark);
      return g;
    },
    lg(x, x0, y0, x1, y1, a, b, c) {
      const g = x.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, a); if (c) { g.addColorStop(0.55, b); g.addColorStop(1, c); } else g.addColorStop(1, b);
      return g;
    },
    shine(x, cx, cy, rx, ry, rot, a) {
      x.save(); x.globalAlpha = a || 0.55; D.ell(x, cx, cy, rx, ry, rot || -0.5); x.fillStyle = '#ffffff'; x.fill(); x.restore();
    },
    // olho de desenho animado
    eye(x, cx, cy, r, lx, ly, mood) {
      D.ell(x, cx, cy, r * 0.85, r); D.fs(x, '#ffffff', 2.6);
      const px = cx + (lx || 0) * r * 0.3, py = cy + (ly || 0) * r * 0.3;
      D.ell(x, px, py, r * 0.48, r * 0.6); x.fillStyle = INK; x.fill();
      D.circ(x, px - r * 0.18, py - r * 0.25, r * 0.18); x.fillStyle = '#ffffff'; x.fill();
      if (mood === 'angry' || mood === 'angryL' || mood === 'angryR') {
        // sobrancelha brava
        const dir = mood === 'angryR' ? -1 : 1;
        x.beginPath(); x.moveTo(cx - r * 1.1 * dir, cy - r * 1.25); x.lineTo(cx + r * 0.9 * dir, cy - r * 0.7);
        x.lineWidth = r * 0.5; x.strokeStyle = INK; x.stroke();
      }
    },
    star(x, cx, cy, r1, r2, n) {
      x.beginPath();
      for (let k = 0; k < n * 2; k++) {
        const r = k % 2 ? r2 : r1, a = -Math.PI / 2 + k * Math.PI / n;
        x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
      x.closePath();
    },
    heart(x, cx, cy, s) {
      x.beginPath();
      x.moveTo(cx, cy + s * 0.9);
      x.bezierCurveTo(cx - s * 1.4, cy, cx - s * 1.0, cy - s * 1.1, cx, cy - s * 0.45);
      x.bezierCurveTo(cx + s * 1.0, cy - s * 1.1, cx + s * 1.4, cy, cx, cy + s * 0.9);
      x.closePath();
    },
    flame(x, cx, cy, w, h) {
      x.beginPath();
      x.moveTo(cx, cy - h);
      x.bezierCurveTo(cx + w * 0.4, cy - h * 0.55, cx + w, cy - h * 0.2, cx + w * 0.8, cy + h * 0.35);
      x.bezierCurveTo(cx + w * 0.6, cy + h * 0.8, cx - w * 0.6, cy + h * 0.8, cx - w * 0.8, cy + h * 0.35);
      x.bezierCurveTo(cx - w, cy - h * 0.1, cx - w * 0.3, cy - h * 0.3, cx - w * 0.1, cy - h * 0.6);
      x.bezierCurveTo(cx + w * 0.05, cy - h * 0.7, cx - w * 0.05, cy - h * 0.85, cx, cy - h);
      x.closePath();
    },
    // bomba redonda clássica
    bombBody(x, cx, cy, r, col) {
      col = col || '#2b3150';
      D.rr(x, cx - r * 0.32, cy - r * 1.18, r * 0.64, r * 0.36, r * 0.08); D.fs(x, D.lg(x, 0, cy - r * 1.2, 0, cy - r * 0.8, '#8b93a6', '#4a5270'), 3);
      D.circ(x, cx, cy, r); D.fs(x, D.rg(x, cx, cy, r, shade(col, 0.45), shade(col, -0.35)), 3.8);
      D.shine(x, cx - r * 0.42, cy - r * 0.42, r * 0.28, r * 0.16, -0.7, 0.7);
      x.beginPath(); x.moveTo(cx + r * 0.05, cy - r * 1.15);
      x.quadraticCurveTo(cx + r * 0.3, cy - r * 1.6, cx + r * 0.75, cy - r * 1.45);
      x.lineWidth = 4.5; x.strokeStyle = INK; x.stroke();
      x.lineWidth = 2.4; x.strokeStyle = '#d9b77a'; x.stroke();
    }
  };

  function flipX(src) {
    const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    const x = c.getContext('2d'); x.translate(src.width, 0); x.scale(-1, 1); x.drawImage(src, 0, 0);
    return c;
  }
  function whiteOf(src) {
    const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    const x = c.getContext('2d'); x.drawImage(src, 0, 0);
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(255,255,255,0.88)'; x.fillRect(0, 0, c.width, c.height);
    return c;
  }

  // ================= JOGADOR =================
  // Herói chibi: cabeção, cabelo espetado, óculos de aviador na testa, macacão com bomba no peito e mochila-bomba.
  // dir: 0 baixo (frente), 1 cima (costas), 2 esquerda, 3 direita. frame: 0..3 (ciclo de caminhada)
  function player(skin, dir, frame) {
    if (dir === 3) return flipX(player(skin, 2, frame));
    const { c, x } = mk(SPR);
    const body = skin.body, acc = skin.acc, hair = skin.hair || '#4a2e1a';
    const SK1 = skin.skin1 || '#ffe2c8', SK2 = skin.skin2 || '#f0ac80';
    const s = [0, 1, 0, -1][frame % 4];        // passada: pé esquerdo / direito
    const bob = frame % 2 === 1 ? -2.2 : 0;    // sobe e desce ao andar
    const hy = 37 + bob;                       // centro da cabeça
    x.save(); x.translate(50, 0); x.scale(0.92, 0.92); x.translate(-50, 6);

    const boot = (bx, by, w) => {
      D.ell(x, bx, by, w || 9.5, 6.5); D.fs(x, D.lg(x, 0, by - 7, 0, by + 7, shade(acc, 0.25), shade(acc, -0.35)), 3.4);
      D.ell(x, bx - 2, by - 2.5, 3.5, 1.6); x.fillStyle = 'rgba(255,255,255,0.45)'; x.fill();
    };
    const glove = (gx, gy, r) => { D.circ(x, gx, gy, r || 6.8); D.fs(x, D.rg(x, gx, gy, r || 6.8, '#ffffff', '#c6cbe0'), 3.2); };
    const suitPath = (x0, x1, top, bot) => {
      x.beginPath();
      x.moveTo(x0 + 6, top); x.lineTo(x1 - 6, top);
      x.quadraticCurveTo(x1 + 1, top, x1 + 1, top + 8);
      x.lineTo(x1 + 2, bot - 5); x.quadraticCurveTo(x1 + 2, bot, x1 - 4, bot);
      x.lineTo(x0 + 4, bot); x.quadraticCurveTo(x0 - 2, bot, x0 - 2, bot - 5);
      x.lineTo(x0 - 1, top + 8); x.quadraticCurveTo(x0 - 1, top, x0 + 6, top);
      x.closePath();
    };
    const suitFill = () => D.lg(x, 0, 60, 0, 90, shade(body, 0.3), shade(body, -0.28));
    const bombBadge = (bx, by, r) => {
      D.circ(x, bx, by, r); D.fs(x, D.rg(x, bx, by, r, '#5a6290', '#1d1b2a'), 2.2);
      x.beginPath(); x.moveTo(bx + r * 0.4, by - r * 0.8); x.quadraticCurveTo(bx + r, by - r * 1.6, bx + r * 1.5, by - r * 1.3);
      x.lineWidth = 1.8; x.strokeStyle = '#ffcd38'; x.stroke();
      D.circ(x, bx - r * 0.35, by - r * 0.35, r * 0.25); x.fillStyle = 'rgba(255,255,255,0.7)'; x.fill();
    };
    const ear = (ex, ey) => { D.ell(x, ex, ey, 5, 6.5); D.fs(x, D.rg(x, ex, ey, 6, SK1, SK2), 3); D.ell(x, ex, ey, 2, 3); x.fillStyle = 'rgba(200,110,80,0.45)'; x.fill(); };
    const headBall = (cx) => { D.circ(x, cx, hy, 29); D.fs(x, D.rg(x, cx, hy, 29, SK1, SK2), 3.8); };
    // olho grande de anime: íris com degradê e dois brilhos
    const bigEye = (ex, ey, w, h) => {
      D.ell(x, ex, ey, w, h); x.fillStyle = '#ffffff'; x.fill();
      const g = x.createLinearGradient(0, ey - h, 0, ey + h); g.addColorStop(0, '#1d1b2a'); g.addColorStop(0.55, shade(acc, -0.45)); g.addColorStop(1, shade(acc, 0.1));
      D.ell(x, ex, ey + h * 0.08, w * 0.82, h * 0.88); x.fillStyle = g; x.fill();
      D.ell(x, ex, ey + h * 0.1, w * 0.38, h * 0.42); x.fillStyle = '#0e0c18'; x.fill();
      D.ell(x, ex - w * 0.35, ey - h * 0.38, w * 0.38, h * 0.3); x.fillStyle = '#ffffff'; x.fill();
      D.circ(x, ex + w * 0.35, ey + h * 0.4, w * 0.16); x.fill();
      D.ell(x, ex, ey, w, h); x.lineWidth = 2.8; x.strokeStyle = INK; x.stroke();
      // cílio de cima
      x.beginPath(); x.ellipse(ex, ey, w + 0.4, h + 0.4, 0, Math.PI * 1.08, Math.PI * 1.92); x.lineWidth = 3.6; x.stroke();
    };
    const goggleLens = (gx, gy, r) => {
      D.circ(x, gx, gy, r + 2.6); D.fs(x, D.lg(x, 0, gy - r, 0, gy + r, '#e8edf6', '#7a84a0'), 3);
      D.circ(x, gx, gy, r); D.fs(x, D.lg(x, gx - r, gy - r, gx + r, gy + r, '#c8f6ff', '#3a8ad8'), 2.2);
      D.ell(x, gx - r * 0.35, gy - r * 0.35, r * 0.4, r * 0.24, -0.6); x.fillStyle = 'rgba(255,255,255,0.85)'; x.fill();
    };
    // franja espetada por cima da cabeça
    const hairCap = (cx, side) => {
      const g = D.lg(x, 0, hy - 34, 0, hy + 4, shade(hair, 0.35), shade(hair, -0.3));
      x.beginPath();
      if (side === 0) { // frente
        x.moveTo(cx - 29, hy + 2);
        x.bezierCurveTo(cx - 32, hy - 22, cx - 18, hy - 34, cx - 2, hy - 33);
        x.lineTo(cx - 6, hy - 42); x.lineTo(cx + 6, hy - 33.5); x.lineTo(cx + 12, hy - 40); x.lineTo(cx + 15, hy - 30);
        x.bezierCurveTo(cx + 26, hy - 26, cx + 32, hy - 14, cx + 29, hy + 2);
        x.lineTo(cx + 24, hy - 6); x.lineTo(cx + 20, hy - 1); x.lineTo(cx + 15, hy - 10); x.lineTo(cx + 8, hy - 4);
        x.lineTo(cx + 2, hy - 12); x.lineTo(cx - 5, hy - 4); x.lineTo(cx - 12, hy - 11); x.lineTo(cx - 18, hy - 2);
        x.lineTo(cx - 23, hy - 8); x.closePath();
      } else if (side === 1) { // costas: cobre quase a cabeça toda
        x.moveTo(cx - 29, hy + 6);
        x.bezierCurveTo(cx - 33, hy - 22, cx - 18, hy - 34, cx - 2, hy - 33);
        x.lineTo(cx - 6, hy - 42); x.lineTo(cx + 6, hy - 33.5); x.lineTo(cx + 12, hy - 40); x.lineTo(cx + 15, hy - 30);
        x.bezierCurveTo(cx + 27, hy - 26, cx + 33, hy - 12, cx + 29, hy + 6);
        x.lineTo(cx + 22, hy + 18); x.lineTo(cx + 16, hy + 12); x.lineTo(cx + 8, hy + 22); x.lineTo(cx, hy + 14);
        x.lineTo(cx - 8, hy + 22); x.lineTo(cx - 16, hy + 12); x.lineTo(cx - 22, hy + 18); x.closePath();
      } else { // perfil virado para a esquerda: cabelo puxado para trás
        x.moveTo(cx - 27, hy - 4);
        x.bezierCurveTo(cx - 28, hy - 24, cx - 14, hy - 34, cx + 2, hy - 33);
        x.lineTo(cx + 4, hy - 42); x.lineTo(cx + 12, hy - 31); x.lineTo(cx + 22, hy - 36); x.lineTo(cx + 22, hy - 24);
        x.lineTo(cx + 34, hy - 22); x.lineTo(cx + 28, hy - 12); x.lineTo(cx + 36, hy - 4); x.lineTo(cx + 27, hy + 4);
        x.lineTo(cx + 30, hy + 14); x.lineTo(cx + 18, hy + 12); x.lineTo(cx + 10, hy + 4); x.lineTo(cx + 6, hy - 8);
        x.lineTo(cx - 4, hy - 4); x.lineTo(cx - 10, hy - 12); x.lineTo(cx - 17, hy - 4); x.closePath();
      }
      D.fs(x, g, 3.6);
      // brilho no cabelo
      x.beginPath(); x.moveTo(cx - 16, hy - 24); x.quadraticCurveTo(cx - 6, hy - 31, cx + 6, hy - 28);
      x.lineWidth = 3; x.strokeStyle = 'rgba(255,255,255,0.45)'; x.stroke();
    };

    if (dir === 0) {
      // ----- FRENTE -----
      boot(38, 91 + (s > 0 ? -3 : 0)); boot(62, 91 + (s < 0 ? -3 : 0));
      suitPath(33, 67, 60 + bob * 0.5, 88); D.fs(x, suitFill(), 3.6);
      x.beginPath(); x.moveTo(50, 64 + bob * 0.5); x.lineTo(50, 86); x.lineWidth = 1.8; x.strokeStyle = 'rgba(29,27,42,0.3)'; x.stroke();
      D.rr(x, 33, 78, 34, 5, 2); D.fs(x, shade(body, -0.45), 0);
      bombBadge(50, 71 + bob * 0.5, 5);
      glove(27, 73 - s * 3 + bob); glove(73, 73 + s * 3 + bob);
      ear(21, hy + 4); ear(79, hy + 4);
      headBall(50);
      hairCap(50, 0);
      // óculos na testa
      D.rr(x, 22, hy - 19, 56, 6, 3); D.fs(x, shade(acc, -0.4), 2.6);
      goggleLens(38, hy - 16, 7); goggleLens(62, hy - 16, 7);
      bigEye(38.5, hy + 7, 6.2, 8.2); bigEye(61.5, hy + 7, 6.2, 8.2);
      x.beginPath(); x.moveTo(33, hy - 4.5); x.quadraticCurveTo(38, hy - 7, 43, hy - 5); x.moveTo(57, hy - 5); x.quadraticCurveTo(62, hy - 7, 67, hy - 4.5);
      x.lineWidth = 2.6; x.strokeStyle = shade(hair, -0.3); x.stroke();
      x.save(); x.globalAlpha = 0.55; D.ell(x, 29, hy + 17, 5, 3); x.fillStyle = '#ff7a8a'; x.fill(); D.ell(x, 71, hy + 17, 5, 3); x.fill(); x.restore();
      // boca aberta sorrindo
      x.beginPath(); x.moveTo(44, hy + 17); x.quadraticCurveTo(50, hy + 19, 56, hy + 17); x.quadraticCurveTo(55, hy + 25, 50, hy + 25); x.quadraticCurveTo(45, hy + 25, 44, hy + 17); x.closePath();
      D.fs(x, '#8a2a3a', 2.4);
      D.ell(x, 50, hy + 22.5, 3.4, 2); x.fillStyle = '#ff8a9a'; x.fill();
      D.shine(x, 36, hy - 24, 6, 2.5, -0.4, 0.5);
    } else if (dir === 1) {
      // ----- COSTAS -----
      boot(38, 91 + (s > 0 ? -3 : 0)); boot(62, 91 + (s < 0 ? -3 : 0));
      glove(27, 73 + s * 3 + bob); glove(73, 73 - s * 3 + bob);
      suitPath(33, 67, 60 + bob * 0.5, 88); D.fs(x, suitFill(), 3.6);
      D.rr(x, 33, 78, 34, 5, 2); D.fs(x, shade(body, -0.45), 0);
      // mochila-bomba
      x.beginPath(); x.moveTo(40, 62 + bob); x.lineTo(40, 70 + bob); x.moveTo(60, 62 + bob); x.lineTo(60, 70 + bob); x.lineWidth = 4; x.strokeStyle = INK; x.stroke();
      D.bombBody(x, 50, 75 + bob * 0.5, 11, '#2b3150');
      ear(21, hy + 4); ear(79, hy + 4);
      headBall(50);
      hairCap(50, 1);
      D.rr(x, 21, hy - 19, 58, 6, 3); D.fs(x, shade(acc, -0.4), 2.6);
      D.rr(x, 44, hy - 20, 12, 8, 2); D.fs(x, '#8b93a6', 2.4);
    } else {
      // ----- PERFIL (esquerda) -----
      boot(44 + s * 9, 91 + (s > 0 ? -2 : 0), 10.5); boot(56 - s * 9, 91 + (s < 0 ? -2 : 0), 10.5);
      // mochila nas costas
      D.bombBody(x, 67, 72 + bob * 0.5, 9.5, '#2b3150');
      suitPath(37, 63, 60 + bob * 0.5, 88); D.fs(x, suitFill(), 3.6);
      D.rr(x, 37, 78, 26, 5, 2); D.fs(x, shade(body, -0.45), 0);
      bombBadge(44, 70 + bob * 0.5, 4.2);
      ear(62, hy + 4);
      headBall(48);
      hairCap(48, 2);
      // óculos de lado
      x.beginPath(); x.moveTo(30, hy - 16); x.quadraticCurveTo(54, hy - 24, 76, hy - 10); x.lineWidth = 6; x.strokeStyle = INK; x.stroke(); x.lineWidth = 3.4; x.strokeStyle = shade(acc, -0.4); x.stroke();
      goggleLens(30, hy - 16, 6.5);
      bigEye(31, hy + 7, 5.6, 8.2);
      x.beginPath(); x.moveTo(26, hy - 4.5); x.quadraticCurveTo(31, hy - 7, 36, hy - 5); x.lineWidth = 2.6; x.strokeStyle = shade(hair, -0.3); x.stroke();
      x.save(); x.globalAlpha = 0.55; D.ell(x, 26, hy + 17, 4.5, 3); x.fillStyle = '#ff7a8a'; x.fill(); x.restore();
      x.beginPath(); x.moveTo(20, hy + 17); x.quadraticCurveTo(25, hy + 19, 29, hy + 16); x.quadraticCurveTo(28, hy + 23, 23, hy + 22.5); x.closePath(); D.fs(x, '#8a2a3a', 2.2);
      // mão balançando na frente
      glove(48 - s * 9, 74 + bob, 7);
    }
    x.restore();
    return c;
  }

  // ================= INIMIGOS =================
  const ENEMY = {
    gosma(x, f) {
      const s = f ? 4 : 0;
      x.beginPath();
      x.moveTo(50, 22 + s);
      x.bezierCurveTo(68, 22 + s, 92 - s, 62, 90 + s, 80);
      x.bezierCurveTo(88, 94, 12, 94, 10 - s, 80);
      x.bezierCurveTo(8 + s, 62, 32, 22 + s, 50, 22 + s);
      D.fs(x, D.rg(x, 50, 60, 42, '#d4ff9a', '#3fae4a'), 4);
      D.shine(x, 34, 44, 7, 4, -0.6, 0.7);
      D.eye(x, 39, 60, 8, 0, 0.3); D.eye(x, 61, 60, 8, 0, 0.3);
      x.beginPath(); x.arc(50, 74, 6, 0.15, Math.PI - 0.15); x.lineWidth = 3; x.strokeStyle = INK; x.stroke();
    },
    morcego(x, f) {
      const wing = (sgn) => {
        x.beginPath();
        const ty = f ? 18 : 62;
        x.moveTo(50 + sgn * 12, 50);
        x.quadraticCurveTo(50 + sgn * 30, ty - 4, 50 + sgn * 47, ty);
        x.quadraticCurveTo(50 + sgn * 40, ty + 12, 50 + sgn * 38, ty + 18);
        x.quadraticCurveTo(50 + sgn * 30, ty + 10, 50 + sgn * 26, ty + 20);
        x.quadraticCurveTo(50 + sgn * 18, 60, 50 + sgn * 12, 62);
        x.closePath();
        D.fs(x, D.lg(x, 0, 20, 0, 80, '#9a4fb0', '#4a1f5e'), 3.4);
      };
      wing(-1); wing(1);
      D.poly(x, [[36, 36], [38, 18], [46, 32]]); D.fs(x, '#7a3a90', 3);
      D.poly(x, [[64, 36], [62, 18], [54, 32]]); D.fs(x, '#7a3a90', 3);
      D.circ(x, 50, 52, 20); D.fs(x, D.rg(x, 50, 52, 20, '#c27ad6', '#5d2a72'), 3.8);
      D.eye(x, 42, 49, 6.5, 0, 0.3, 'angry'); D.eye(x, 58, 49, 6.5, 0, 0.3, 'angryR');
      D.poly(x, [[44, 62], [47, 69], [49, 62]]); D.fs(x, '#ffffff', 2);
      D.poly(x, [[51, 62], [53, 69], [56, 62]]); D.fs(x, '#ffffff', 2);
    },
    fantasma(x, f) {
      x.beginPath();
      x.moveTo(16, 84);
      x.lineTo(16, 46);
      x.bezierCurveTo(16, 4, 84, 4, 84, 46);
      x.lineTo(84, 84);
      const ph = f ? 6 : 0;
      for (let k = 0; k < 4; k++) {
        const x0 = 84 - k * 17;
        x.quadraticCurveTo(x0 - 4, 96 - ph, x0 - 8.5, 86);
        x.quadraticCurveTo(x0 - 13, 76 + ph, x0 - 17, 86);
      }
      x.closePath();
      D.fs(x, D.lg(x, 0, 10, 0, 92, '#ffffff', '#c9c4f2'), 4);
      D.shine(x, 32, 26, 8, 4, -0.6, 0.8);
      D.ell(x, 39, 45, 5, 8); x.fillStyle = INK; x.fill(); D.ell(x, 61, 45, 5, 8); x.fill();
      D.circ(x, 37.5, 42, 1.8); x.fillStyle = '#fff'; x.fill(); D.circ(x, 59.5, 42, 1.8); x.fill();
      D.ell(x, 50, 63, 4.5, f ? 6 : 4); x.fillStyle = INK; x.fill();
      x.save(); x.globalAlpha = 0.5; D.ell(x, 28, 56, 5, 3); x.fillStyle = '#ff9ab0'; x.fill(); D.ell(x, 72, 56, 5, 3); x.fill(); x.restore();
    },
    cuspidor(x, f) {
      D.ell(x, 50, 92, 22, 5); x.fillStyle = 'rgba(0,0,0,0.15)'; x.fill();
      x.beginPath(); x.moveTo(50, 22); x.quadraticCurveTo(40, 4, 26, 10); x.quadraticCurveTo(34, 22, 50, 22); D.fs(x, '#4fc35a', 3);
      x.beginPath(); x.moveTo(50, 22); x.quadraticCurveTo(62, 2, 76, 8); x.quadraticCurveTo(66, 22, 50, 22); D.fs(x, '#3a9a46', 3);
      D.circ(x, 50, 52, 32); D.fs(x, D.rg(x, 50, 52, 32, '#ffbe8a', '#d9572e'), 4);
      D.shine(x, 34, 34, 8, 5, -0.6, 0.6);
      D.eye(x, 38, 46, 8, 0.2, 0.4, 'angry'); D.eye(x, 62, 46, 8, -0.2, 0.4, 'angryR');
      const l = f ? 22 : 16;
      D.rr(x, 39, 60, 22, l, 8); D.fs(x, D.lg(x, 0, 60, 0, 60 + l, '#e6744a', '#a8401e'), 3.4);
      D.ell(x, 50, 60 + l, 9, 4.5); D.fs(x, '#3a1410', 3);
    },
    cacador(x, f) {
      const horn = (sgn) => {
        x.beginPath(); x.moveTo(50 + sgn * 18, 30);
        x.quadraticCurveTo(50 + sgn * 36, 22, 50 + sgn * 36, 4);
        x.quadraticCurveTo(50 + sgn * 26, 18, 50 + sgn * 8, 24); x.closePath();
        D.fs(x, D.lg(x, 0, 4, 0, 30, '#fff3c0', '#f0b53a'), 3.2);
      };
      horn(-1); horn(1);
      D.circ(x, 50, 54, 34); D.fs(x, D.rg(x, 50, 54, 34, '#ff7a7a', '#a8233a'), 4);
      D.shine(x, 32, 36, 9, 5, -0.6, 0.5);
      D.eye(x, 37, 49, 9, 0.3, 0.3, 'angry'); D.eye(x, 63, 49, 9, -0.3, 0.3, 'angryR');
      D.rr(x, 30, 66, 40, f ? 16 : 12, 6); D.fs(x, '#3a0f1a', 3.2);
      x.fillStyle = '#ffffff';
      for (let k = 0; k < 5; k++) { D.poly(x, [[32 + k * 7.5, 67], [39 + k * 7.5, 67], [35.5 + k * 7.5, 73]]); x.fill(); }
    },
    bombinha(x, f) {
      D.ell(x, f ? 34 : 38, 90, 10, 6); D.fs(x, '#ffb03a', 3); D.ell(x, f ? 66 : 62, 90, 10, 6); D.fs(x, '#ffb03a', 3);
      D.bombBody(x, 50, 56, 30, '#2b3150');
      D.eye(x, 40, 56, 7.5, 0.2, 0.2, 'angry'); D.eye(x, 60, 56, 7.5, -0.2, 0.2, 'angryR');
      x.beginPath(); x.arc(50, 74, 6, Math.PI + 0.3, -0.3); x.lineWidth = 3; x.strokeStyle = '#ffffff'; x.stroke();
      D.star(x, 74, 12, f ? 9 : 6, 3, 5); D.fs(x, f ? '#ffe36a' : '#ff8a3a', 2);
    },
    tanque(x, f) {
      x.lineWidth = 4; x.strokeStyle = INK;
      for (let k = 0; k < 3; k++) {
        const y = 42 + k * 16, o = (k === 1) === !!f ? 4 : 0;
        x.beginPath(); x.moveTo(24, y); x.lineTo(8, y + 6 + o); x.stroke();
        x.beginPath(); x.moveTo(76, y); x.lineTo(92, y + 6 + (4 - o)); x.stroke();
      }
      D.ell(x, 50, 22, 15, 11); D.fs(x, '#3a4060', 3.4);
      D.circ(x, 44, 20, 3); x.fillStyle = '#ffe36a'; x.fill(); D.circ(x, 56, 20, 3); x.fill();
      D.ell(x, 50, 58, 30, 34); D.fs(x, D.rg(x, 50, 58, 32, '#dfe5f2', '#5a6480'), 4);
      x.beginPath(); x.moveTo(50, 25); x.lineTo(50, 92); x.lineWidth = 3; x.strokeStyle = INK; x.stroke();
      for (const [px, py] of [[36, 46], [64, 46], [33, 66], [67, 66], [40, 82], [60, 82]]) { D.circ(x, px, py, 3); D.fs(x, '#8b93a6', 2); }
      D.shine(x, 36, 38, 7, 4, -0.7, 0.75);
    },
    ninja(x, f) {
      D.ell(x, f ? 34 : 38, 90, 10, 6); D.fs(x, '#1d1b2a', 3); D.ell(x, f ? 66 : 62, 90, 10, 6); D.fs(x, '#1d1b2a', 3);
      x.beginPath(); x.moveTo(72, 34); x.quadraticCurveTo(88, f ? 30 : 40, 96, f ? 26 : 44); x.lineWidth = 6; x.strokeStyle = INK; x.stroke(); x.lineWidth = 3.5; x.strokeStyle = '#e43b44'; x.stroke();
      D.circ(x, 50, 54, 33); D.fs(x, D.rg(x, 50, 54, 33, '#5a6aa8', '#1c2348'), 4);
      D.rr(x, 18, 28, 64, 11, 5); D.fs(x, D.lg(x, 0, 28, 0, 39, '#ff6a6a', '#b8233a'), 3);
      D.rr(x, 24, 44, 52, 18, 9); D.fs(x, '#ffd3a8', 3);
      D.eye(x, 39, 53, 6, 0.3, 0, 'angry'); D.eye(x, 61, 53, 6, 0.3, 0, 'angryR');
      D.shine(x, 34, 74, 6, 3, -0.4, 0.3);
    }
  };

  function enemy(type, frame) {
    const { c, x } = mk(SPR);
    ENEMY[type](x, frame);
    return c;
  }

  // ================= CHEFÕES =================
  function crown(x, cx, cy, w, h) {
    x.beginPath();
    x.moveTo(cx - w / 2, cy); x.lineTo(cx - w / 2, cy - h * 0.55); x.lineTo(cx - w * 0.28, cy - h * 0.25);
    x.lineTo(cx, cy - h); x.lineTo(cx + w * 0.28, cy - h * 0.25); x.lineTo(cx + w / 2, cy - h * 0.55); x.lineTo(cx + w / 2, cy);
    x.closePath();
    D.fs(x, D.lg(x, 0, cy - h, 0, cy, '#fff2a0', '#f0a91a'), 3.2);
    D.circ(x, cx, cy - h * 0.35, w * 0.07); D.fs(x, '#e43b44', 2);
    D.circ(x, cx - w * 0.3, cy - h * 0.18, w * 0.05); D.fs(x, '#41a6f6', 2);
    D.circ(x, cx + w * 0.3, cy - h * 0.18, w * 0.05); D.fs(x, '#41a6f6', 2);
  }
  function fur(x, cx, cy, r, n, amp) {
    x.beginPath();
    for (let k = 0; k <= n * 2; k++) {
      const a = k * Math.PI / n, rr = k % 2 ? r : r + amp;
      x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    x.closePath();
  }

  const BOSSES = {
    gosmarei(x, f) {
      const s = f ? 3 : 0;
      x.beginPath(); x.moveTo(50, 26 + s);
      x.bezierCurveTo(78, 26 + s, 98 - s, 66, 96 + s, 84);
      x.bezierCurveTo(94, 98, 6, 98, 4 - s, 84);
      x.bezierCurveTo(2 + s, 66, 22, 26 + s, 50, 26 + s);
      D.fs(x, D.rg(x, 50, 62, 50, '#d4ff9a', '#2f8f3d'), 3);
      D.shine(x, 28, 46, 9, 5, -0.6, 0.7);
      D.eye(x, 38, 60, 9, 0.2, 0.3, 'angry'); D.eye(x, 62, 60, 9, -0.2, 0.3, 'angryR');
      D.rr(x, 36, 74, 28, f ? 12 : 8, 5); D.fs(x, '#1d5e29', 2.6);
      D.ell(x, 50, 80 + (f ? 3 : 0), 6, 3); x.fillStyle = '#ff7a8a'; x.fill();
      crown(x, 50, 30 + s, 34, 24);
    },
    escorpiao(x, f) {
      for (let k = 0; k < 3; k++) { x.beginPath(); x.moveTo(30, 66 + k * 8); x.lineTo(12, 76 + k * 8 + (f && k === 1 ? 3 : 0)); x.moveTo(70, 66 + k * 8); x.lineTo(88, 76 + k * 8 + (!f && k === 1 ? 3 : 0)); x.lineWidth = 3.4; x.strokeStyle = INK; x.stroke(); }
      // rabo
      const segs = [[62, 48, 8], [70, 36, 7.5], [74, 24, 7], [70, 13, 6.5]];
      for (const [sx, sy, r] of segs) { D.circ(x, sx, sy, r); D.fs(x, D.rg(x, sx, sy, r, '#f6c98a', '#a8642e'), 2.6); }
      D.poly(x, [[64, 8], [54, 4], [60, 14]]); D.fs(x, '#e43b44', 2.6);
      // pinças
      const claw = (sgn) => {
        const cx = 50 + sgn * 34, cy = f ? 52 : 56;
        D.circ(x, cx, cy, 11); D.fs(x, D.rg(x, cx, cy, 11, '#f6c98a', '#a8642e'), 3);
        D.poly(x, [[cx - 4 * sgn, cy - 6], [cx + 2 * sgn, cy - 16], [cx + 8 * sgn, cy - 10]]); D.fs(x, '#c98a4b', 2.6);
      };
      claw(-1); claw(1);
      D.ell(x, 50, 70, 26, 18); D.fs(x, D.rg(x, 50, 70, 26, '#f6c98a', '#9b5a2a'), 3.6);
      for (let k = 0; k < 3; k++) { x.beginPath(); x.arc(50, 58 + k * 10, 22 - k * 3, 0.5, Math.PI - 0.5); x.lineWidth = 2; x.strokeStyle = 'rgba(29,27,42,0.5)'; x.stroke(); }
      D.eye(x, 42, 62, 6, 0, 0.3, 'angry'); D.eye(x, 58, 62, 6, 0, 0.3, 'angryR');
    },
    yeti(x, f) {
      const arm = (sgn) => { D.ell(x, 50 + sgn * 38, f ? 60 + sgn * 6 : 60 - sgn * 6, 11, 18, sgn * 0.3); D.fs(x, D.rg(x, 50 + sgn * 38, 60, 16, '#ffffff', '#b8cde0'), 3); };
      arm(-1); arm(1);
      fur(x, 50, 58, 36, 18, 4); D.fs(x, D.rg(x, 50, 58, 40, '#ffffff', '#a9c3db'), 3);
      D.poly(x, [[28, 30], [18, 6], [36, 22]]); D.fs(x, '#d9dce8', 3);
      D.poly(x, [[72, 30], [82, 6], [64, 22]]); D.fs(x, '#d9dce8', 3);
      D.rr(x, 28, 34, 44, 38, 18); D.fs(x, D.lg(x, 0, 34, 0, 72, '#8ab4dc', '#4a76a8'), 3);
      D.eye(x, 40, 46, 6.5, 0, 0.3, 'angry'); D.eye(x, 60, 46, 6.5, 0, 0.3, 'angryR');
      D.rr(x, 38, 56, 24, f ? 13 : 9, 5); D.fs(x, '#2a1830', 2.6);
      D.poly(x, [[40, 56], [44, 62], [47, 56]]); D.fs(x, '#ffffff', 1.6); D.poly(x, [[53, 56], [56, 62], [60, 56]]); D.fs(x, '#ffffff', 1.6);
    },
    planta(x, f) {
      x.beginPath(); x.moveTo(46, 98); x.quadraticCurveTo(44, 80, 50, 70); x.lineTo(54, 70); x.quadraticCurveTo(50, 80, 54, 98); D.fs(x, '#2f8a3a', 3);
      const leaf = (sgn) => { x.beginPath(); x.moveTo(50, 92); x.quadraticCurveTo(50 + sgn * 30, 70, 50 + sgn * 46, 86); x.quadraticCurveTo(50 + sgn * 26, 98, 50, 92); D.fs(x, D.lg(x, 0, 70, 0, 98, '#7ee07a', '#2f8a3a'), 3); };
      leaf(-1); leaf(1);
      D.circ(x, 50, 42, 38); D.fs(x, D.rg(x, 50, 42, 38, '#d48aff', '#5d1d8a'), 3.6);
      for (const [sx, sy, r] of [[30, 22, 5], [68, 18, 4], [78, 40, 4.5], [22, 44, 3.5]]) { D.circ(x, sx, sy, r); D.fs(x, '#f0c6ff', 0); }
      const m = f ? 16 : 10;
      D.ell(x, 50, 54, 26, m); D.fs(x, '#3a0a1a', 3);
      x.fillStyle = '#ffffff';
      for (let k = 0; k < 6; k++) {
        D.poly(x, [[28 + k * 8.4, 54 - m + 1], [35 + k * 8.4, 54 - m + 1], [31.5 + k * 8.4, 54 - m + 8]]); x.fill();
        D.poly(x, [[28 + k * 8.4, 54 + m - 1], [35 + k * 8.4, 54 + m - 1], [31.5 + k * 8.4, 54 + m - 8]]); x.fill();
      }
      D.eye(x, 38, 26, 7, 0, 0.4, 'angry'); D.eye(x, 62, 26, 7, 0, 0.4, 'angryR');
    },
    prensa(x, f) {
      D.rr(x, 40, f ? 4 : 10, 20, 18, 3); D.fs(x, D.lg(x, 40, 0, 60, 0, '#dfe5f2', '#6a7490'), 3);
      D.rr(x, 30, 22, 40, 8, 3); D.fs(x, '#3a4060', 3);
      D.rr(x, 10, 28, 80, 50, 12); D.fs(x, D.lg(x, 0, 28, 0, 78, '#e8edf6', '#6a7490'), 3.6);
      for (const [rx, ry] of [[16, 34], [84, 34], [16, 72], [84, 72]]) { D.circ(x, rx, ry, 2.4); D.fs(x, '#8b93a6', 1.6); }
      D.rr(x, 20, 38, 60, 20, 8); D.fs(x, '#1d1b2a', 3);
      const glow = f ? '#ff9a9a' : '#ff4040';
      D.rr(x, 25 + (f ? 4 : 0), 42, 20, 12, 5); D.fs(x, D.rg(x, 35, 48, 10, '#ffffff', glow), 0);
      D.rr(x, 55 - (f ? 4 : 0), 42, 20, 12, 5); D.fs(x, D.rg(x, 65, 48, 10, '#ffffff', glow), 0);
      D.rr(x, 30, 62, 40, 8, 3); D.fs(x, '#3a4060', 2.4);
      D.rr(x, 4, 78, 92, 18, 9); D.fs(x, '#2a2f48', 3.4);
      for (let k = 0; k < 6; k++) { D.circ(x, 14 + k * 14.4, 87, 5); D.fs(x, f ? '#566c86' : '#8b93a6', 2.4); }
      D.rr(x, 0, 40, 10, 26, 4); D.fs(x, '#566c86', 3); D.rr(x, 90, 40, 10, 26, 4); D.fs(x, '#566c86', 3);
    },
    dragao(x, f) {
      const wing = (sgn) => {
        const ty = f ? 6 : 58;
        x.beginPath(); x.moveTo(50 + sgn * 14, 50);
        x.quadraticCurveTo(50 + sgn * 34, ty, 50 + sgn * 50, ty + 2);
        x.lineTo(50 + sgn * 44, ty + 20); x.lineTo(50 + sgn * 36, ty + 14); x.lineTo(50 + sgn * 30, ty + 28);
        x.quadraticCurveTo(50 + sgn * 20, 60, 50 + sgn * 14, 64); x.closePath();
        D.fs(x, D.lg(x, 0, 0, 0, 90, '#d04a3a', '#6a1414'), 3.2);
      };
      wing(-1); wing(1);
      D.ell(x, 50, 70, 24, 24); D.fs(x, D.rg(x, 50, 70, 24, '#ff8a5a', '#b02a1a'), 3.6);
      D.ell(x, 50, 76, 13, 16); D.fs(x, D.lg(x, 0, 60, 0, 92, '#fff0a0', '#f0a91a'), 2.6);
      for (let k = 0; k < 3; k++) { x.beginPath(); x.moveTo(40, 68 + k * 8); x.lineTo(60, 68 + k * 8); x.lineWidth = 1.8; x.strokeStyle = 'rgba(29,27,42,0.4)'; x.stroke(); }
      D.poly(x, [[34, 22], [26, 2], [42, 16]]); D.fs(x, '#fff3dc', 3); D.poly(x, [[66, 22], [74, 2], [58, 16]]); D.fs(x, '#fff3dc', 3);
      D.circ(x, 50, 34, 21); D.fs(x, D.rg(x, 50, 34, 21, '#ff8a5a', '#b02a1a'), 3.6);
      D.ell(x, 50, 46, 14, 9); D.fs(x, '#e0533a', 3);
      D.circ(x, 45, 45, 1.6); x.fillStyle = INK; x.fill(); D.circ(x, 55, 45, 1.6); x.fill();
      D.eye(x, 41, 30, 6.5, 0, 0.2, 'angry'); D.eye(x, 59, 30, 6.5, 0, 0.2, 'angryR');
      if (f) { x.save(); x.globalAlpha = 0.6; D.circ(x, 40, 54, 5); x.fillStyle = '#9aa0b0'; x.fill(); D.circ(x, 60, 56, 4); x.fill(); x.restore(); }
    },
    reifantasma(x, f) {
      x.beginPath(); x.moveTo(8, 88); x.lineTo(8, 50); x.bezierCurveTo(8, 6, 92, 6, 92, 50); x.lineTo(92, 88);
      const ph = f ? 6 : 0;
      for (let k = 0; k < 5; k++) { const x0 = 92 - k * 16.8; x.quadraticCurveTo(x0 - 4, 99 - ph, x0 - 8.4, 90); x.quadraticCurveTo(x0 - 12.6, 80 + ph, x0 - 16.8, 90); }
      x.closePath();
      D.fs(x, D.lg(x, 0, 10, 0, 96, '#ffffff', '#a59cf0'), 3.6);
      D.shine(x, 26, 30, 9, 5, -0.6, 0.8);
      D.poly(x, [[24, 40], [44, 48], [40, 56], [24, 52]]); D.fs(x, '#29235e', 2.4);
      D.poly(x, [[76, 40], [56, 48], [60, 56], [76, 52]]); D.fs(x, '#29235e', 2.4);
      D.circ(x, 34, 49, 2.4); x.fillStyle = '#ff5a5a'; x.fill(); D.circ(x, 66, 49, 2.4); x.fill();
      D.ell(x, 50, 70, 13, f ? 9 : 6); D.fs(x, '#29235e', 2.6);
      crown(x, 50, 18, 36, 20);
    },
    tatu(x, f) {
      D.ell(x, 84, 64, 11, 9); D.fs(x, D.rg(x, 84, 64, 11, '#f0d6ff', '#a888c8'), 3);
      D.circ(x, 88, 62, 1.8); x.fillStyle = INK; x.fill();
      D.ell(x, 80, 52, 4, 6, 0.4); D.fs(x, '#d8b8f0', 2.4);
      D.circ(x, 48, 52, 42); D.fs(x, D.rg(x, 48, 52, 42, '#c8a8ff', '#3a2480'), 3.8);
      x.save(); D.circ(x, 48, 52, 40); x.clip();
      for (let k = 0; k < 6; k++) { const y = 18 + k * 14 + (f ? 7 : 0); x.beginPath(); x.moveTo(0, y); x.quadraticCurveTo(48, y + 10, 100, y); x.lineWidth = 3; x.strokeStyle = 'rgba(29,27,42,0.6)'; x.stroke(); }
      x.restore();
      for (const [sx, sy] of [[30, 30], [62, 70], [40, 68]]) { D.poly(x, [[sx, sy - 7], [sx + 4, sy], [sx, sy + 7], [sx - 4, sy]]); D.fs(x, '#e8d8ff', 2); }
      D.shine(x, 30, 26, 10, 5, -0.6, 0.6);
    },
    mago(x, f) {
      x.beginPath(); x.moveTo(50, 30); x.lineTo(14, 98); x.lineTo(86, 98); x.closePath(); D.fs(x, D.lg(x, 0, 30, 0, 98, '#9a4fd0', '#3a1460'), 3.4);
      for (const [sx, sy] of [[32, 80], [62, 70], [50, 90]]) { D.star(x, sx, sy, 4, 1.8, 5); D.fs(x, '#ffe36a', 0); }
      D.circ(x, 50, 40, 15); D.fs(x, D.lg(x, 0, 25, 0, 55, '#ffe1c2', '#f3b98a'), 3);
      x.beginPath(); x.moveTo(36, 44); x.quadraticCurveTo(50, 90, 64, 44); x.quadraticCurveTo(50, 54, 36, 44); D.fs(x, D.lg(x, 0, 44, 0, 80, '#ffffff', '#c9cfe2'), 3);
      D.eye(x, 44, 38, 4.5, 0, 0.3, 'angry'); D.eye(x, 56, 38, 4.5, 0, 0.3, 'angryR');
      x.beginPath(); x.moveTo(26, 30); x.lineTo(74, 30); x.lineTo(56, 2); x.quadraticCurveTo(48, 0, 46, 8); x.closePath(); D.fs(x, D.lg(x, 0, 0, 0, 30, '#5a6ad8', '#1c2a7a'), 3.4);
      D.star(x, 52, 16, 6, 2.6, 5); D.fs(x, '#ffe36a', 2);
      D.rr(x, 84, 20, 5, 78, 2); D.fs(x, '#a8642e', 2.6);
      D.circ(x, 86.5, 16, f ? 9 : 7); D.fs(x, D.rg(x, 86.5, 16, 9, '#ffffff', f ? '#73eff7' : '#ffcd38'), 3);
    },
    crash(x, f) {
      const arm = (sgn) => { D.circ(x, 50 + sgn * 42, f ? 62 - sgn * 6 : 62 + sgn * 6, 9); D.fs(x, D.rg(x, 50 + sgn * 42, 62, 9, '#ff8a8a', '#a8233a'), 3); };
      arm(-1); arm(1);
      D.bombBody(x, 50, 60, 36, '#2b2440');
      D.poly(x, [[26, 52], [44, 58], [40, 66], [26, 62]]); D.fs(x, '#ff4040', 2.6);
      D.poly(x, [[74, 52], [56, 58], [60, 66], [74, 62]]); D.fs(x, '#ff4040', 2.6);
      D.rr(x, 32, 72, 36, f ? 14 : 10, 5); D.fs(x, '#ffffff', 3);
      x.beginPath(); for (let k = 1; k < 5; k++) { x.moveTo(32 + k * 7.2, 72); x.lineTo(32 + k * 7.2, 72 + (f ? 14 : 10)); } x.lineWidth = 2; x.strokeStyle = INK; x.stroke();
      crown(x, 46, 30, 34, 20);
      D.star(x, 78, 8, f ? 9 : 6, 3, 6); D.fs(x, f ? '#ffe36a' : '#ff8a3a', 2);
    }
  };

  function boss(id, frame) {
    const { c, x } = mk(BOSS);
    BOSSES[id](x, frame);
    return c;
  }

  // ================= OBJETOS =================
  function bomb(f) {
    const { c, x } = mk(SPR);
    const r = [30, 31.5, 33][f];
    D.bombBody(x, 48, 58, r);
    return c;
  }

  function door(open) {
    const { c, x } = mk(SPR);
    x.beginPath(); x.moveTo(8, 98); x.lineTo(8, 40); x.arc(50, 40, 42, Math.PI, 0); x.lineTo(92, 98); x.closePath();
    D.fs(x, D.lg(x, 0, 0, 0, 98, '#a7b0c9', '#566c86'), 3.6);
    x.beginPath(); x.moveTo(20, 98); x.lineTo(20, 42); x.arc(50, 42, 30, Math.PI, 0); x.lineTo(80, 98); x.closePath();
    if (open) {
      const g = x.createRadialGradient(50, 62, 2, 50, 62, 40);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, '#9af6ff'); g.addColorStop(0.6, '#3b5dc9'); g.addColorStop(1, '#1c1a48');
      D.fs(x, g, 3.2);
      x.save(); x.clip();
      x.lineWidth = 3; x.strokeStyle = 'rgba(255,255,255,0.55)';
      for (let k = 0; k < 3; k++) { x.beginPath(); x.arc(50, 62, 8 + k * 9, k, k + 4); x.stroke(); }
      x.restore();
    } else {
      D.fs(x, D.lg(x, 20, 0, 80, 0, '#c98a4b', '#7a4a22'), 3.2);
      x.lineWidth = 2.4; x.strokeStyle = 'rgba(29,27,42,0.55)';
      for (let k = 1; k < 4; k++) { x.beginPath(); x.moveTo(20 + k * 15, 14); x.lineTo(20 + k * 15, 98); x.stroke(); }
      D.rr(x, 22, 52, 56, 6, 2); D.fs(x, '#3a4060', 2);
      D.circ(x, 70, 70, 3.5); D.fs(x, '#ffcd38', 2.2);
    }
    return c;
  }

  const ICON = {
    bomba(x) { D.bombBody(x, 46, 58, 26); },
    fogo(x) { D.flame(x, 50, 58, 32, 44); D.fs(x, D.lg(x, 0, 14, 0, 92, '#ffe36a', '#ef5a2a'), 3.4); D.flame(x, 50, 70, 16, 24); D.fs(x, '#fff3b0', 0); },
    superfogo(x) { D.flame(x, 50, 58, 34, 46); D.fs(x, D.lg(x, 0, 12, 0, 92, '#ff8a3a', '#b8233a'), 3.4); D.flame(x, 50, 70, 18, 26); D.fs(x, '#ffe36a', 0); D.star(x, 50, 66, 10, 4.5, 5); D.fs(x, '#ffffff', 2); },
    patins(x) {
      x.beginPath(); x.moveTo(24, 22); x.lineTo(50, 22); x.lineTo(52, 50); x.quadraticCurveTo(80, 52, 80, 66); x.lineTo(20, 66); x.closePath();
      D.fs(x, D.lg(x, 0, 22, 0, 66, '#7ad0ff', '#2a76c8'), 3.4);
      D.rr(x, 16, 64, 68, 9, 4); D.fs(x, '#f4f4f4', 3);
      D.circ(x, 28, 82, 8); D.fs(x, '#ffcd38', 3); D.circ(x, 72, 82, 8); D.fs(x, '#ffcd38', 3);
      x.beginPath(); x.moveTo(30, 34); x.lineTo(46, 34); x.moveTo(30, 44); x.lineTo(48, 44); x.lineWidth = 3; x.strokeStyle = '#ffffff'; x.stroke();
    },
    chute(x) {
      x.beginPath(); x.moveTo(30, 12); x.lineTo(54, 12); x.lineTo(56, 52); x.quadraticCurveTo(86, 54, 88, 72); x.lineTo(88, 82); x.lineTo(26, 82); x.closePath();
      D.fs(x, D.lg(x, 0, 12, 0, 82, '#ff9a6a', '#c8402a'), 3.4);
      D.rr(x, 24, 78, 66, 10, 4); D.fs(x, '#3a2030', 3);
      x.beginPath(); x.moveTo(34, 30); x.lineTo(52, 30); x.moveTo(34, 42); x.lineTo(54, 42); x.lineWidth = 3.4; x.strokeStyle = '#ffe36a'; x.stroke();
    },
    escudo(x) {
      x.beginPath(); x.moveTo(50, 10); x.quadraticCurveTo(70, 20, 86, 18); x.quadraticCurveTo(88, 66, 50, 92); x.quadraticCurveTo(12, 66, 14, 18); x.quadraticCurveTo(30, 20, 50, 10); x.closePath();
      D.fs(x, D.lg(x, 0, 10, 0, 92, '#9af6ff', '#2a76c8'), 3.6);
      D.star(x, 50, 48, 16, 7, 5); D.fs(x, '#ffffff', 2.6);
    },
    coracao(x) { D.heart(x, 50, 54, 30); D.fs(x, D.rg(x, 50, 50, 34, '#ff9aa6', '#c8233a'), 3.6); D.shine(x, 36, 38, 7, 4, -0.6, 0.8); },
    fantasma(x) { x.save(); x.translate(8, 6); x.scale(0.84, 0.84); ENEMY.fantasma(x, 0); x.restore(); },
    relogio(x) {
      D.rr(x, 40, 8, 20, 10, 3); D.fs(x, '#ffcd38', 3);
      D.circ(x, 50, 56, 36); D.fs(x, D.lg(x, 0, 20, 0, 92, '#ffe36a', '#d98a1a'), 3.6);
      D.circ(x, 50, 56, 28); D.fs(x, '#ffffff', 2.6);
      x.beginPath(); x.moveTo(50, 56); x.lineTo(50, 36); x.moveTo(50, 56); x.lineTo(64, 62); x.lineWidth = 4; x.strokeStyle = INK; x.stroke();
      D.circ(x, 50, 56, 3); x.fillStyle = '#e43b44'; x.fill();
    }
  };

  function item(type) {
    const { c, x } = mk(SPR);
    D.rr(x, 7, 7, 86, 86, 22); D.fs(x, D.lg(x, 0, 7, 0, 93, '#6a8cff', '#2a3fa0'), 4);
    D.rr(x, 14, 13, 72, 34, 16); x.fillStyle = 'rgba(255,255,255,0.18)'; x.fill();
    x.save(); x.translate(17, 16); x.scale(0.66, 0.66);
    ICON[type](x);
    x.restore();
    return c;
  }

  function icon(type) {
    const { c, x } = mk(SPR);
    if (type === 'moeda') return coin(0);
    ICON[type](x);
    return c;
  }

  function coin(f) {
    const { c, x } = mk(SPR);
    const w = [30, 21, 7, 21][f];
    D.ell(x, 50, 50, w, 30); D.fs(x, D.lg(x, 50 - w, 0, 50 + w, 0, '#ffe98a', '#d98a00'), 3.6);
    if (w > 12) {
      D.ell(x, 50, 50, w * 0.72, 22); x.lineWidth = 2.4; x.strokeStyle = 'rgba(160,90,0,0.6)'; x.stroke();
      x.save(); x.translate(50, 50); x.scale(w / 30, 1); D.star(x, 0, 0, 12, 5, 5); x.restore(); D.fs(x, '#fff3b0', 0);
      D.shine(x, 50 - w * 0.45, 34, w * 0.2, 6, -0.4, 0.7);
    }
    return c;
  }

  function projectile(col) {
    const { c, x } = mk(48);
    const g = x.createRadialGradient(42, 40, 3, 50, 50, 46);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, shade(col, 0.4)); g.addColorStop(0.75, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    D.circ(x, 50, 50, 46); x.fillStyle = g; x.fill();
    D.circ(x, 50, 50, 30); x.lineWidth = 5; x.strokeStyle = INK; x.stroke();
    return c;
  }

  function heart(full) {
    const { c, x } = mk(64);
    D.heart(x, 50, 54, 32);
    D.fs(x, full ? D.rg(x, 50, 50, 36, '#ff9aa6', '#c8233a') : '#4a4f6a', 6);
    if (full) D.shine(x, 34, 36, 8, 5, -0.6, 0.8);
    return c;
  }

  // ================= TERRENO DE CADA MUNDO =================
  const TILE = 96;
  function tiles(world) {
    const W = world;
    const R0 = CB.rng(world.id.length * 31 + 7);
    const floor = [0, 1].map(k => {
      const { c, x } = mk(TILE);
      x.fillStyle = D.lg(x, 0, 0, 0, 100, shade(W.floor[k], 0.06), shade(W.floor[k], -0.06)); x.fillRect(0, 0, 100, 100);
      floorDeco(x, W, k, CB.rng(world.id.length * 13 + k * 101));
      x.fillStyle = 'rgba(0,0,0,0.06)'; x.fillRect(0, 96, 100, 4); x.fillRect(96, 0, 4, 100);
      x.fillStyle = 'rgba(255,255,255,0.07)'; x.fillRect(0, 0, 100, 3); x.fillRect(0, 0, 3, 100);
      return c;
    });
    const wall = (() => {
      const { c, x } = mk(TILE);
      x.fillStyle = shade(W.wall, -0.35); x.fillRect(0, 0, 100, 100);
      for (let row = 0; row < 4; row++) {
        const off = row % 2 ? -25 : 0;
        for (let k = 0; k < 3; k++) {
          D.rr(x, off + k * 50 + 2, row * 25 + 2, 46, 21, 6);
          D.fs(x, D.lg(x, 0, row * 25, 0, row * 25 + 23, W.wallHi, W.wall), 0);
          x.fillStyle = 'rgba(255,255,255,0.18)'; D.rr(x, off + k * 50 + 6, row * 25 + 4, 30, 5, 2.5); x.fill();
        }
      }
      return c;
    })();
    const pillar = (() => {
      const { c, x } = mk(TILE);
      x.fillStyle = shade(W.wall, -0.4); x.fillRect(0, 0, 100, 100);
      D.rr(x, 4, 3, 92, 92, 16); D.fs(x, D.lg(x, 0, 3, 0, 95, W.wallHi, shade(W.wall, -0.15)), 4);
      D.rr(x, 16, 14, 68, 64, 12); D.fs(x, D.lg(x, 0, 14, 0, 78, shade(W.wallHi, 0.15), W.wall), 0);
      D.rr(x, 12, 9, 40, 8, 4); x.fillStyle = 'rgba(255,255,255,0.45)'; x.fill();
      return c;
    })();
    void R0;
    const soft = softBlock(W);
    return { floor, wall, pillar, soft };
  }

  function floorDeco(x, W, k, R) {
    x.save();
    switch (W.id) {
      case 'jardim': case 'floresta':
        x.strokeStyle = W.det; x.lineWidth = 3;
        for (let i = 0; i < 4; i++) {
          const px = 12 + R() * 76, py = 20 + R() * 70;
          x.beginPath(); x.moveTo(px - 4, py); x.quadraticCurveTo(px - 5, py - 7, px - 7, py - 10); x.moveTo(px, py); x.lineTo(px, py - 12); x.moveTo(px + 4, py); x.quadraticCurveTo(px + 5, py - 7, px + 7, py - 10); x.stroke();
        }
        if (W.id === 'jardim' && k === 0 && R() < 0.7) { const px = 20 + R() * 60, py = 20 + R() * 60; for (let a = 0; a < 5; a++) { D.circ(x, px + Math.cos(a * 1.26) * 4, py + Math.sin(a * 1.26) * 4, 3); x.fillStyle = '#ffffff'; x.fill(); } D.circ(x, px, py, 2.5); x.fillStyle = '#ffcd38'; x.fill(); }
        break;
      case 'deserto':
        x.strokeStyle = W.det; x.lineWidth = 3;
        for (let i = 0; i < 3; i++) { const py = 20 + i * 28 + R() * 8; x.beginPath(); x.moveTo(8, py); x.quadraticCurveTo(30, py - 8, 50, py); x.quadraticCurveTo(70, py + 8, 92, py); x.stroke(); }
        break;
      case 'gelo':
        x.strokeStyle = W.det; x.lineWidth = 2.5;
        for (let i = 0; i < 3; i++) { const px = 15 + R() * 70, py = 15 + R() * 70; x.beginPath(); x.moveTo(px - 5, py); x.lineTo(px + 5, py); x.moveTo(px, py - 5); x.lineTo(px, py + 5); x.stroke(); }
        x.fillStyle = 'rgba(255,255,255,0.25)'; D.rr(x, 10, 10, 50, 10, 5); x.fill();
        break;
      case 'fabrica':
        x.strokeStyle = 'rgba(29,27,42,0.25)'; x.lineWidth = 2.4; D.rr(x, 6, 6, 88, 88, 8); x.stroke();
        for (const [px, py] of [[14, 14], [86, 14], [14, 86], [86, 86]]) { D.circ(x, px, py, 3.2); x.fillStyle = W.det; x.fill(); }
        if (k) { x.strokeStyle = W.det; x.lineWidth = 3; for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(30 + i * 15, 40); x.lineTo(40 + i * 15, 60); x.stroke(); } }
        break;
      case 'vulcao':
        x.strokeStyle = '#ff6a2a'; x.lineWidth = 2.4; x.globalAlpha = 0.6;
        x.beginPath(); const sx = 10 + R() * 30; x.moveTo(sx, 10 + R() * 20); x.lineTo(sx + 20, 40 + R() * 10); x.lineTo(sx + 14, 60 + R() * 20); x.lineTo(sx + 40, 80); x.stroke();
        break;
      case 'ceu':
        x.fillStyle = 'rgba(255,255,255,0.35)';
        for (let i = 0; i < 2; i++) { const px = 20 + R() * 60, py = 20 + R() * 60; D.circ(x, px, py, 8); x.fill(); D.circ(x, px + 9, py + 2, 6); x.fill(); D.circ(x, px - 9, py + 2, 6); x.fill(); }
        break;
      default: // pedras (cemitério, caverna, fortaleza)
        x.strokeStyle = 'rgba(0,0,0,0.18)'; x.lineWidth = 2.4;
        D.rr(x, 4, 4, 44, 44, 8); x.stroke(); D.rr(x, 52, 4, 44, 44, 8); x.stroke(); D.rr(x, 4, 52, 92, 44, 8); x.stroke();
        x.fillStyle = W.det; for (let i = 0; i < 3; i++) { D.circ(x, 10 + R() * 80, 10 + R() * 80, 2.2); x.fill(); }
    }
    x.restore();
  }

  function softBlock(W) {
    const { c, x } = mk(TILE);
    const [a, b, cc] = W.softC;
    switch (W.soft) {
      case 'arbusto':
        for (const [px, py, r] of [[30, 40, 24], [70, 40, 24], [50, 28, 24], [28, 68, 24], [72, 68, 24], [50, 70, 26]]) { D.circ(x, px, py, r); D.fs(x, D.rg(x, px, py, r, b, cc), 3.4); }
        for (const [px, py, r] of [[30, 40, 21.5], [70, 40, 21.5], [50, 28, 21.5], [28, 68, 21.5], [72, 68, 21.5], [50, 70, 23.5]]) { D.circ(x, px, py, r); x.fillStyle = D.rg(x, px, py, r, b, a); x.fill(); }
        for (const [px, py] of [[34, 34], [62, 58], [44, 74], [72, 34]]) { D.circ(x, px, py, 4.5); D.fs(x, '#ff4a5a', 2); D.circ(x, px - 1.4, py - 1.4, 1.3); x.fillStyle = '#fff'; x.fill(); }
        break;
      case 'arenito':
        D.rr(x, 4, 6, 92, 88, 14); D.fs(x, D.lg(x, 0, 6, 0, 94, b, cc), 4);
        x.strokeStyle = 'rgba(29,27,42,0.35)'; x.lineWidth = 3;
        x.beginPath(); x.moveTo(8, 38); x.quadraticCurveTo(50, 30, 92, 38); x.moveTo(8, 66); x.quadraticCurveTo(50, 74, 92, 66); x.stroke();
        D.rr(x, 14, 12, 50, 9, 4.5); x.fillStyle = 'rgba(255,255,255,0.35)'; x.fill();
        break;
      case 'gelo':
        D.rr(x, 5, 5, 90, 90, 14); D.fs(x, D.lg(x, 0, 5, 100, 95, '#e8f8ff', a, cc), 4);
        x.save(); x.globalAlpha = 0.7; x.fillStyle = '#ffffff';
        D.poly(x, [[16, 70], [60, 16], [74, 16], [24, 80]]); x.fill(); D.poly(x, [[46, 84], [84, 38], [88, 48], [56, 86]]); x.fill(); x.restore();
        D.rr(x, 5, 5, 90, 90, 14); x.lineWidth = 3; x.strokeStyle = 'rgba(255,255,255,0.7)'; x.stroke();
        break;
      case 'tronco':
        D.rr(x, 4, 14, 92, 72, 16); D.fs(x, D.lg(x, 0, 14, 0, 86, b, cc), 4);
        x.strokeStyle = 'rgba(29,27,42,0.35)'; x.lineWidth = 2.6;
        for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(30 + i * 20, 22); x.quadraticCurveTo(34 + i * 20, 50, 30 + i * 20, 78); x.stroke(); }
        D.ell(x, 16, 50, 12, 33); D.fs(x, D.lg(x, 0, 17, 0, 83, '#f6d8a0', '#d9a860'), 3.6);
        D.ell(x, 16, 50, 6, 18); x.lineWidth = 2.4; x.strokeStyle = 'rgba(120,70,20,0.6)'; x.stroke();
        D.ell(x, 76, 90, 8, 4); x.fillStyle = '#4fc35a'; x.fill();
        break;
      case 'caixote':
        D.rr(x, 5, 5, 90, 90, 8); D.fs(x, D.lg(x, 0, 5, 0, 95, b, a), 4);
        x.strokeStyle = cc; x.lineWidth = 9; x.beginPath(); x.moveTo(18, 18); x.lineTo(82, 82); x.stroke();
        D.rr(x, 5, 5, 90, 90, 8); x.lineWidth = 11; x.strokeStyle = cc; x.stroke();
        D.rr(x, 5, 5, 90, 90, 8); x.lineWidth = 4; x.strokeStyle = INK; x.stroke();
        for (const [px, py] of [[13, 13], [87, 13], [13, 87], [87, 87]]) { D.circ(x, px, py, 3); x.fillStyle = '#8b93a6'; x.fill(); }
        break;
      case 'magma':
        x.beginPath(); x.moveTo(12, 90); x.lineTo(6, 46); x.quadraticCurveTo(14, 10, 50, 8); x.quadraticCurveTo(88, 10, 94, 50); x.lineTo(88, 90); x.closePath();
        D.fs(x, D.lg(x, 0, 8, 0, 90, b, a), 4);
        x.lineWidth = 3.4; x.strokeStyle = cc; x.shadowColor = cc; x.shadowBlur = 6;
        x.beginPath(); x.moveTo(22, 70); x.lineTo(40, 52); x.lineTo(34, 36); x.moveTo(40, 52); x.lineTo(62, 60); x.lineTo(74, 40); x.moveTo(62, 60); x.lineTo(66, 84); x.stroke();
        x.shadowBlur = 0;
        D.shine(x, 34, 24, 12, 5, -0.3, 0.25);
        break;
      case 'lapide':
        D.ell(x, 50, 92, 40, 6); x.fillStyle = 'rgba(40,60,30,0.6)'; x.fill();
        x.beginPath(); x.moveTo(16, 92); x.lineTo(16, 40); x.arc(50, 40, 34, Math.PI, 0); x.lineTo(84, 92); x.closePath();
        D.fs(x, D.lg(x, 0, 6, 0, 92, b, cc), 4);
        D.rr(x, 44, 26, 12, 40, 3); D.fs(x, a, 0); D.rr(x, 32, 36, 36, 11, 3); D.fs(x, a, 0);
        x.fillStyle = 'rgba(255,255,255,0.3)'; D.rr(x, 24, 18, 22, 6, 3); x.fill();
        break;
      case 'cristal':
        D.ell(x, 50, 90, 42, 8); x.fillStyle = 'rgba(0,0,0,0.25)'; x.fill();
        for (const [px, w, h, col] of [[24, 14, 56, a], [74, 14, 50, a], [50, 18, 80, b]]) {
          D.poly(x, [[px - w, 92], [px - w, 92 - h * 0.7], [px, 92 - h], [px + w, 92 - h * 0.7], [px + w, 92]]);
          D.fs(x, D.lg(x, px - w, 0, px + w, 0, shade(col, 0.4), shade(col, -0.25)), 3.6);
          D.poly(x, [[px - w * 0.4, 88], [px - w * 0.4, 92 - h * 0.65], [px, 92 - h * 0.9], [px, 88]]); x.fillStyle = 'rgba(255,255,255,0.35)'; x.fill();
        }
        break;
      case 'nuvem':
        for (const [px, py, r] of [[28, 56, 22], [50, 40, 28], [74, 54, 22], [50, 70, 24]]) { D.circ(x, px, py, r); D.fs(x, '#ffffff', 4); }
        for (const [px, py, r] of [[28, 56, 19.5], [50, 40, 25.5], [74, 54, 19.5], [50, 70, 21.5]]) { D.circ(x, px, py, r); x.fillStyle = D.rg(x, px, py, r, '#ffffff', cc); x.fill(); }
        break;
      default: { // tijolo
        D.rr(x, 4, 4, 92, 92, 10); D.fs(x, shade(cc, -0.2), 4);
        x.save(); D.rr(x, 6, 6, 88, 88, 8); x.clip();
        for (let row = 0; row < 4; row++) {
          const off = row % 2 ? -22 : 0;
          for (let k = 0; k < 3; k++) {
            D.rr(x, off + k * 44 + 6, row * 22 + 7, 40, 18, 4); D.fs(x, D.lg(x, 0, row * 22 + 7, 0, row * 22 + 25, b, a), 0);
          }
        }
        x.restore();
        D.rr(x, 4, 4, 92, 92, 10); x.lineWidth = 4; x.strokeStyle = INK; x.stroke();
      }
    }
    return c;
  }

  // ================= CACHE =================
  const cache = {};
  function get(key, make) { return cache[key] || (cache[key] = make()); }

  CB.Px = {
    shade, flipX, whiteOf,
    player(skin, dir, frame) { return get('pl_' + skin.id + '_' + dir + '_' + frame, () => player(skin, dir, frame)); },
    playerWhite(skin, dir, frame) { return get('plw_' + skin.id + '_' + dir + '_' + frame, () => whiteOf(this.player(skin, dir, frame))); },
    enemy(type, frame) { return get('en_' + type + '_' + frame, () => enemy(type, frame)); },
    enemyWhite(type, frame) { return get('enw_' + type + '_' + frame, () => whiteOf(this.enemy(type, frame))); },
    boss(id, frame) { return get('bo_' + id + '_' + frame, () => boss(id, frame)); },
    bossWhite(id, frame) { return get('bow_' + id + '_' + frame, () => whiteOf(this.boss(id, frame))); },
    bomb(f) { return get('bomb' + f, () => bomb(f)); },
    bombWhite(f) { return get('bombw' + f, () => whiteOf(bomb(f))); },
    door(open) { return get('door' + (open ? 1 : 0), () => door(open)); },
    item(t) { return get('it_' + t, () => item(t)); },
    icon(t) { return get('ic_' + t, () => icon(t)); },
    coin(f) { return get('coin' + f, () => coin(f)); },
    heart(full) { return get('heart' + (full ? 1 : 0), () => heart(full)); },
    projectile(col) { return get('pj' + col, () => projectile(col)); },
    tiles(w) { return get('tiles' + w, () => tiles(CB.WORLDS[w])); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
