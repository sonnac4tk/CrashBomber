/* CrashBomber - pixel art toda desenhada no código (sem imagens externas) */
(function (G) {
  'use strict';
  const CB = (G.CB = G.CB || {});
  const OUT = '#0b0c14';

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  // pequena "prancheta" de pixels
  function Px(w, h) {
    const c = canvas(w, h), x = c.getContext('2d');
    const P = {
      c, x, w, h,
      p(i, j, col) { x.fillStyle = col; x.fillRect(Math.round(i), Math.round(j), 1, 1); return P; },
      r(i, j, ww, hh, col) { x.fillStyle = col; x.fillRect(Math.round(i), Math.round(j), Math.round(ww), Math.round(hh)); return P; },
      ell(cx, cy, rx, ry, col) {
        x.fillStyle = col;
        for (let j = Math.floor(cy - ry); j <= Math.ceil(cy + ry); j++) for (let i = Math.floor(cx - rx); i <= Math.ceil(cx + rx); i++) {
          const dx = (i + 0.5 - cx) / rx, dy = (j + 0.5 - cy) / ry;
          if (dx * dx + dy * dy <= 1) x.fillRect(i, j, 1, 1);
        }
        return P;
      },
      circ(cx, cy, r, col) { return P.ell(cx, cy, r, r, col); },
      poly(pts, col) {
        x.fillStyle = col;
        const ys = pts.map(p => p[1]), y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
        for (let j = y0; j <= y1; j++) {
          const yy = j + 0.5, xs = [];
          for (let k = 0; k < pts.length; k++) {
            const a = pts[k], b = pts[(k + 1) % pts.length];
            if ((a[1] <= yy && b[1] > yy) || (b[1] <= yy && a[1] > yy)) xs.push(a[0] + (yy - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
          }
          xs.sort((m, n) => m - n);
          for (let k = 0; k + 1 < xs.length; k += 2) x.fillRect(Math.round(xs[k]), j, Math.max(0, Math.round(xs[k + 1]) - Math.round(xs[k])), 1);
        }
        return P;
      },
      line(x0, y0, x1, y1, col) {
        const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1;
        for (let k = 0; k <= n; k++) P.p(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, col);
        return P;
      },
      // contorno escuro em volta de tudo que foi desenhado
      outline(col) {
        const d = x.getImageData(0, 0, w, h), a = d.data, add = [];
        const op = (i, j) => i >= 0 && j >= 0 && i < w && j < h && a[(j * w + i) * 4 + 3] > 40;
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
          if (op(i, j)) continue;
          if (op(i - 1, j) || op(i + 1, j) || op(i, j - 1) || op(i, j + 1)) add.push(i, j);
        }
        x.fillStyle = col || OUT;
        for (let k = 0; k < add.length; k += 2) x.fillRect(add[k], add[k + 1], 1, 1);
        return P;
      }
    };
    return P;
  }

  function flipX(src) {
    const c = canvas(src.width, src.height), x = c.getContext('2d');
    x.translate(src.width, 0); x.scale(-1, 1); x.drawImage(src, 0, 0);
    return c;
  }
  // versão toda branca (piscar quando leva dano)
  function whiteOf(src) {
    const c = canvas(src.width, src.height), x = c.getContext('2d');
    x.drawImage(src, 0, 0);
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height);
    return c;
  }

  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    if (f < 0) { r *= 1 + f; g *= 1 + f; b *= 1 + f; } else { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
    return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  }

  // ================= JOGADOR =================
  // dir: 0 baixo, 1 cima, 2 esquerda, 3 direita
  function player(skin, dir, frame) {
    const P = Px(16, 16), body = skin.body, acc = skin.acc;
    const step = frame % 2 === 1;
    // pés
    if (dir >= 2) {
      P.r(step ? 4 : 6, 13, 3, 2, acc).r(step ? 8 : 7, 13, 3, 2, shade(acc, -0.3));
    } else {
      P.r(5, step ? 13 : 14, 3, 2, acc).r(9, step ? 14 : 13, 3, 2, acc);
    }
    // corpo
    P.r(5, 9, 7, 4, body).r(5, 12, 7, 1, shade(body, -0.3)).r(5, 10, 7, 1, shade(body, 0.2));
    P.r(7, 10, 3, 2, '#ffcd38');
    // mãos
    if (dir === 0 || dir === 1) { P.circ(4.5, 10.5 + (step ? 0.5 : 0), 1.6, '#f4f4f4').circ(12.5, 10.5 + (step ? 0 : 0.5), 1.6, '#f4f4f4'); }
    else P.circ(dir === 2 ? 5 : 11, 10.5, 1.6, '#f4f4f4');
    // cabeça (capacete)
    P.ell(8.5, 5.5, 5.2, 4.6, '#f4f4f4').r(4, 8, 9, 1, '#c2c3c7');
    if (dir === 0) {
      P.r(5, 4, 7, 4, '#ffcc99').r(6, 5, 1, 2, OUT).r(10, 5, 1, 2, OUT).r(7, 7, 3, 1, '#d08060');
    } else if (dir === 2) {
      P.r(3, 4, 6, 4, '#ffcc99').r(4, 5, 1, 2, OUT).r(4, 7, 2, 1, '#d08060');
    } else if (dir === 3) {
      P.r(8, 4, 6, 4, '#ffcc99').r(12, 5, 1, 2, OUT).r(11, 7, 2, 1, '#d08060');
    } else {
      P.r(6, 3, 5, 1, '#ffffff');
    }
    // antena
    P.r(8, 1, 1, 1, '#c2c3c7').circ(8.5, 0.9, 1.3, acc);
    P.outline();
    return P.c;
  }

  // ================= INIMIGOS =================
  const ENEMY = {
    gosma(P, f) {
      const s = f ? 0.6 : 0;
      P.ell(8, 10.5 + s * 0.5, 6.2 + s, 4.6 - s, '#a7f070').ell(8, 12 + s * 0.5, 6 + s, 2.6, '#38b764').ell(6, 8.5, 1.8, 1.2, '#e6ffd0');
      P.r(5, 9, 2, 2, '#ffffff').r(9, 9, 2, 2, '#ffffff').p(6, 10, OUT).p(10, 10, OUT);
    },
    morcego(P, f) {
      if (f) { P.poly([[7, 8], [1, 4], [2, 10]], '#5d275d').poly([[9, 8], [15, 4], [14, 10]], '#5d275d'); }
      else { P.poly([[7, 8], [1, 12], [3, 6]], '#5d275d').poly([[9, 8], [15, 12], [13, 6]], '#5d275d'); }
      P.circ(8, 8.5, 3.6, '#7a3a7a').r(6, 4, 1, 2, '#7a3a7a').r(10, 4, 1, 2, '#7a3a7a');
      P.r(6, 8, 1, 1, '#ff4040').r(9, 8, 1, 1, '#ff4040').p(7, 10, '#ffffff').p(9, 10, '#ffffff');
    },
    fantasma(P, f) {
      P.ell(8, 7, 5.5, 5, '#e0e8ff').r(2.5, 7, 11, 5, '#e0e8ff');
      for (let i = 0; i < 4; i++) P.r(3 + i * 3 + (f ? 1 : 0), 12, 2, 2, '#e0e8ff');
      P.ell(6, 7, 1.2, 1.8, '#29366f').ell(10, 7, 1.2, 1.8, '#29366f').r(7, 10, 2, 1, '#29366f');
    },
    cuspidor(P, f) {
      P.ell(8, 9.5, 5.5, 5, '#ef7d57').ell(8, 11, 5, 3, '#c85a3a');
      P.r(6, 12, 4, 3, '#c85a3a').ell(8, 14, 2.4, 1.4 + (f ? 0.5 : 0), OUT);
      P.r(4, 6, 3, 3, '#ffffff').r(9, 6, 3, 3, '#ffffff').r(5, 7, 1, 2, OUT).r(10, 7, 1, 2, OUT);
      P.r(3, 3, 2, 3, '#38b764').r(11, 3, 2, 3, '#38b764');
    },
    cacador(P, f) {
      P.circ(8, 8.5, 6, '#b13e53').ell(8, 11, 5, 2.4, '#8a2a3a');
      P.poly([[3, 4], [2, 0], [6, 3]], '#ffcd38').poly([[13, 4], [14, 0], [10, 3]], '#ffcd38');
      P.poly([[4, 6], [7, 8], [4, 9]], '#ffffff').poly([[12, 6], [9, 8], [12, 9]], '#ffffff');
      P.r(5, 11, 6, 1, OUT);
      for (let i = 0; i < 3; i++) P.p(5 + i * 2 + (f ? 1 : 0), 12, '#ffffff');
    },
    bombinha(P, f) {
      P.r(f ? 4 : 5, 13, 3, 2, '#ffcd38').r(f ? 10 : 9, 13, 3, 2, '#ffcd38');
      P.circ(8, 8.5, 5.5, '#333c57').circ(6.5, 6.5, 1.5, '#566c86');
      P.r(7, 1, 2, 2, '#566c86').r(9, 0, 2, 1, '#c7b08b');
      P.p(10 + (f ? 1 : 0), 0, f ? '#ffcd38' : '#ef7d57');
      P.r(5, 8, 2, 2, '#ffffff').r(9, 8, 2, 2, '#ffffff').p(6, 9, '#b13e53').p(9, 9, '#b13e53');
    },
    tanque(P, f) {
      for (let i = 0; i < 3; i++) { P.r(2, 6 + i * 3 + (f && i === 1 ? 1 : 0), 2, 1, OUT); P.r(12, 6 + i * 3 + (!f && i === 1 ? 1 : 0), 2, 1, OUT); }
      P.ell(8, 9, 5.8, 6, '#566c86').ell(8, 8, 4.5, 4.6, '#8b93a6').r(7.5, 3, 1, 12, '#333c57');
      P.ell(8, 3.5, 3, 2, '#333c57').p(6, 3, '#ffcd38').p(9, 3, '#ffcd38');
    },
    ninja(P, f) {
      P.r(f ? 4 : 5, 13, 3, 2, OUT).r(f ? 10 : 9, 13, 3, 2, OUT);
      P.r(5, 9, 6, 4, '#29366f').circ(8, 6.5, 4.6, '#29366f');
      P.r(3.5, 5, 9, 3, '#ffcc99').r(5, 6, 2, 1, OUT).r(9, 6, 2, 1, OUT);
      P.r(3, 3, 10, 1, '#b13e53').r(12, 2, 3, 1, '#b13e53').r(13, 4 + (f ? 1 : 0), 2, 1, '#b13e53');
    }
  };

  function enemy(type, frame) {
    const P = Px(16, 16);
    ENEMY[type](P, frame);
    P.outline();
    return P.c;
  }

  // ================= CHEFÕES (32x32) =================
  const BOSS = {
    gosmarei(P, f) {
      const s = f ? 1 : 0;
      P.ell(16, 21 + s * 0.5, 13 + s, 9.5 - s, '#38b764').ell(16, 18, 12, 9, '#a7f070').ell(11, 14, 3.5, 2.5, '#e6ffd0');
      P.r(10, 17, 4, 4, '#ffffff').r(18, 17, 4, 4, '#ffffff').r(12, 18, 2, 2, OUT).r(19, 18, 2, 2, OUT);
      P.r(12, 24, 8, 2, '#1d5e29');
      P.poly([[9, 10], [10, 3], [13, 7], [16, 2], [19, 7], [22, 3], [23, 10]], '#ffcd38').r(9, 9, 15, 2, '#f5b700');
      P.p(16, 5, '#b13e53').p(12, 7, '#41a6f6').p(20, 7, '#41a6f6');
    },
    escorpiao(P, f) {
      P.ell(16, 21, 10, 7, '#9b6636').ell(16, 19, 9, 6, '#c98a4b');
      P.circ(5, 22 + (f ? -1 : 0), 4, '#c98a4b').circ(27, 22 + (f ? 0 : -1), 4, '#c98a4b').r(3, 24, 3, 2, OUT).r(26, 24, 3, 2, OUT);
      for (let i = 0; i < 4; i++) P.circ(17 + i * 1.5, 12 - i * 3, 2.6 - i * 0.2, i % 2 ? '#b07a45' : '#c98a4b');
      P.poly([[21, 2], [26, 1], [23, 5]], '#b13e53');
      P.r(12, 18, 3, 3, OUT).r(18, 18, 3, 3, OUT).p(13, 18, '#ff4040').p(19, 18, '#ff4040');
      for (let i = 0; i < 3; i++) { P.r(7, 25 + i * 2, 3, 1, OUT); P.r(22, 25 + i * 2, 3, 1, OUT); }
    },
    yeti(P, f) {
      P.circ(16, 18, 12, '#e8f4ff').ell(16, 24, 11, 6, '#c6dcee');
      P.ell(4, 20 + (f ? 2 : 0), 3.5, 6, '#e8f4ff').ell(28, 20 + (f ? 0 : 2), 3.5, 6, '#e8f4ff');
      P.ell(16, 15, 7, 6, '#73a0c8').r(11, 13, 4, 3, '#ffffff').r(17, 13, 4, 3, '#ffffff').r(12, 14, 2, 2, OUT).r(18, 14, 2, 2, OUT);
      P.r(12, 18, 8, 3, OUT).r(13, 18, 2, 1, '#ffffff').r(17, 18, 2, 1, '#ffffff');
      P.poly([[8, 9], [5, 2], [11, 7]], '#c2c3c7').poly([[24, 9], [27, 2], [21, 7]], '#c2c3c7');
    },
    planta(P, f) {
      P.poly([[2, 30], [10, 22], [14, 30]], '#38b764').poly([[30, 30], [22, 22], [18, 30]], '#38b764').r(14, 22, 4, 8, '#257179');
      P.circ(16, 14, 12, '#7a3fa0').circ(11, 9, 2, '#c6a0e0').circ(21, 8, 1.6, '#c6a0e0').circ(24, 15, 1.5, '#c6a0e0');
      const m = f ? 5 : 3;
      P.ell(16, 17, 8, m, '#5d1d2d');
      for (let i = 0; i < 5; i++) { P.poly([[9 + i * 3.4, 17 - m], [11 + i * 3.4, 17 - m], [10 + i * 3.4, 19 - m]], '#ffffff'); P.poly([[9 + i * 3.4, 17 + m], [11 + i * 3.4, 17 + m], [10 + i * 3.4, 15 + m]], '#ffffff'); }
      P.r(11, 7, 3, 3, '#ffcd38').r(18, 7, 3, 3, '#ffcd38').p(12, 8, OUT).p(19, 8, OUT);
    },
    prensa(P, f) {
      P.r(13, 1 + (f ? 2 : 0), 6, 6, '#566c86').r(10, 6, 12, 3, '#333c57');
      P.r(4, 9, 24, 15, '#8b93a6').r(4, 9, 24, 2, '#c2c3c7').r(4, 22, 24, 2, '#566c86');
      P.r(7, 13, 18, 5, OUT).r(9 + (f ? 3 : 0), 14, 5, 3, '#ff4040').r(18 + (f ? -2 : 0), 14, 5, 3, '#ff4040');
      P.r(2, 24, 28, 6, '#333c57');
      for (let i = 0; i < 7; i++) P.circ(5 + i * 3.7, 27, 1.4, f ? '#566c86' : '#8b93a6');
      P.r(1, 12, 3, 8, '#566c86').r(28, 12, 3, 8, '#566c86');
    },
    dragao(P, f) {
      if (f) { P.poly([[10, 14], [0, 2], [3, 18]], '#8a2a2a').poly([[22, 14], [32, 2], [29, 18]], '#8a2a2a'); }
      else { P.poly([[10, 14], [0, 24], [3, 10]], '#8a2a2a').poly([[22, 14], [32, 24], [29, 10]], '#8a2a2a'); }
      P.ell(16, 20, 9, 9, '#e04a2a').ell(16, 23, 5.5, 6, '#ffcd38');
      P.circ(16, 10, 7, '#e04a2a').ell(16, 14, 5, 3, '#c03a20');
      P.poly([[10, 6], [8, 0], [13, 4]], '#f4f4f4').poly([[22, 6], [24, 0], [19, 4]], '#f4f4f4');
      P.r(11, 8, 3, 3, '#ffcd38').r(18, 8, 3, 3, '#ffcd38').p(12, 9, OUT).p(19, 9, OUT);
      P.p(14, 14, OUT).p(18, 14, OUT);
      if (f) P.r(13, 16, 6, 2, '#ffcd38');
    },
    reifantasma(P, f) {
      P.ell(16, 13, 12, 11, '#c6c0ff').r(4, 13, 24, 12, '#c6c0ff');
      for (let i = 0; i < 6; i++) P.r(4 + i * 4 + (f ? 2 : 0), 25, 3, 4, '#c6c0ff');
      P.ell(16, 18, 10, 5, '#a8a0f0');
      P.poly([[8, 9], [14, 12], [8, 13]], '#29366f').poly([[24, 9], [18, 12], [24, 13]], '#29366f');
      P.ell(16, 19, 4, f ? 3 : 2, '#29366f');
      P.poly([[8, 4], [9, -1], [12, 2], [16, -2], [20, 2], [23, -1], [24, 4]], '#ffcd38').p(16, 1, '#b13e53');
    },
    tatu(P, f) {
      P.circ(16, 16, 13, '#4a3490').circ(16, 15, 11.5, '#7a5ac9');
      for (let i = 0; i < 4; i++) P.r(4, 7 + i * 5 + (f ? 2 : 0), 24, 1, '#4a3490');
      P.circ(11, 9, 2.5, '#b48cff').circ(22, 20, 2, '#b48cff');
      P.ell(27, 22, 4, 3, '#c6a0e0').p(28, 21, OUT).p(30, 23, '#ff8080');
    },
    mago(P, f) {
      P.poly([[16, 8], [3, 31], [29, 31]], '#5d275d').poly([[16, 12], [9, 31], [23, 31]], '#7a3a7a');
      P.circ(16, 13, 5, '#ffcc99').r(13, 12, 2, 2, OUT).r(18, 12, 2, 2, OUT);
      P.poly([[11, 15], [21, 15], [16, 27]], '#f4f4f4');
      P.poly([[8, 10], [24, 10], [17, -1]], '#29366f').poly([[15, 2], [18, 4], [16, 6]], '#ffcd38');
      P.r(26, 6, 2, 25, '#8a5a32').poly([[25, 2], [30, 2], [27, 8]], f ? '#ffffff' : '#ffcd38');
    },
    crash(P, f) {
      P.circ(16, 18, 12.5, '#1a1c2c').circ(12, 13, 3, '#566c86');
      P.r(13, 3, 6, 4, '#566c86').line(18, 3, 22, 0, '#c7b08b').circ(23, 0.5, f ? 2 : 1.3, '#ffcd38');
      P.poly([[8, 14], [14, 17], [8, 18]], '#ff4040').poly([[24, 14], [18, 17], [24, 18]], '#ff4040');
      P.r(10, 23, 12, 3, '#ffffff');
      for (let i = 0; i < 4; i++) P.r(11 + i * 3, 23, 1, 3, OUT);
      P.poly([[7, 9], [8, 3], [11, 6], [16, 1], [21, 6], [24, 3], [25, 9]], '#ffcd38');
      P.ell(2, 22 + (f ? -2 : 0), 3, 3.5, '#b13e53').ell(30, 22 + (f ? 0 : -2), 3, 3.5, '#b13e53');
    }
  };

  function boss(id, frame) {
    const P = Px(32, 32);
    BOSS[id](P, frame);
    P.outline();
    return P.c;
  }

  // ================= OBJETOS =================
  function bomb(f) {
    const P = Px(16, 16), r = [5.2, 5.6, 6.0][f];
    P.circ(8, 9, r, '#1a1c2c').circ(6.3, 7, 1.6, '#566c86').p(5.5, 6.5, '#c2c3c7');
    P.r(7, 2, 3, 2, '#566c86').r(10, 1, 2, 1, '#c7b08b');
    P.outline();
    return P.c;
  }

  function door(open) {
    const P = Px(16, 16);
    P.r(1, 1, 14, 14, '#566c86').r(2, 2, 12, 13, '#333c57');
    if (open) {
      P.r(3, 3, 10, 12, OUT).ell(8, 9, 4, 5, '#3b5dc9').ell(8, 9, 2.5, 3.5, '#41a6f6').ell(8, 9, 1, 1.8, '#73eff7');
    } else {
      P.r(3, 3, 10, 12, '#8a5a32').r(3, 3, 10, 1, '#b07a45');
      for (let i = 0; i < 3; i++) P.r(4 + i * 3, 4, 1, 11, '#5e3b20');
      P.r(11, 9, 1, 2, '#ffcd38');
    }
    P.r(5, 0, 6, 2, '#8b93a6');
    P.outline();
    return P.c;
  }

  const ICON = {
    bomba(P) { P.circ(8, 9, 4, '#1a1c2c').circ(6.8, 7.6, 1, '#8b93a6').r(9, 3, 2, 2, '#566c86').p(11, 2, '#ffcd38'); },
    fogo(P) { P.poly([[8, 2], [13, 9], [11, 14], [5, 14], [3, 9]], '#ef7d57').poly([[8, 6], [11, 11], [10, 13], [6, 13], [5, 11]], '#ffcd38'); },
    superfogo(P) { P.poly([[8, 1], [14, 9], [11, 14], [5, 14], [2, 9]], '#b13e53').poly([[8, 5], [11, 10], [10, 13], [6, 13], [5, 10]], '#ffcd38').p(8, 11, '#ffffff'); },
    patins(P) { P.r(4, 5, 5, 6, '#41a6f6').r(4, 9, 9, 3, '#41a6f6').r(4, 12, 9, 1, '#f4f4f4').circ(5.5, 14, 1.2, '#ffcd38').circ(11, 14, 1.2, '#ffcd38'); },
    chute(P) { P.r(5, 3, 4, 7, '#ef7d57').r(5, 9, 8, 4, '#ef7d57').r(5, 12, 8, 1, '#8a2a2a').r(5, 5, 4, 1, '#ffcd38'); },
    escudo(P) { P.poly([[3, 3], [13, 3], [13, 8], [8, 14], [3, 8]], '#41a6f6').poly([[5, 5], [11, 5], [11, 8], [8, 12], [5, 8]], '#73eff7').r(7, 5, 2, 6, '#f4f4f4'); },
    coracao(P) { P.circ(5.5, 6.5, 2.7, '#e43b44').circ(10.5, 6.5, 2.7, '#e43b44').poly([[3, 7], [13, 7], [8, 13]], '#e43b44').p(5, 5, '#ffffff'); },
    fantasma(P) { P.ell(8, 7, 4, 4, '#e0e8ff').r(4, 7, 8, 5, '#e0e8ff').r(4, 12, 2, 1, '#e0e8ff').r(7, 12, 2, 1, '#e0e8ff').r(10, 12, 2, 1, '#e0e8ff').r(6, 6, 1, 2, '#29366f').r(9, 6, 1, 2, '#29366f'); },
    relogio(P) { P.circ(8, 8.5, 5, '#ffcd38').circ(8, 8.5, 4, '#f4f4f4').r(8, 5, 1, 4, OUT).r(8, 8, 3, 1, OUT).r(7, 2, 3, 2, '#ffcd38'); }
  };

  function item(type) {
    const P = Px(16, 16);
    P.r(1, 1, 14, 14, '#29366f').r(2, 2, 12, 12, '#3b5dc9').r(2, 2, 12, 1, '#73a0e8');
    P.outline();
    const Q = Px(16, 16);
    ICON[type](Q);
    Q.outline();
    P.x.drawImage(Q.c, 0, 0);
    return P.c;
  }

  function coin(f) {
    const P = Px(16, 16), w = [4.5, 3.2, 1.4, 3.2][f];
    P.ell(8, 8, w, 4.5, '#f5b700');
    if (w > 2) P.ell(8, 8, w - 1.4, 3.1, '#ffcd38').r(8, 6, 1, 4, '#b07d00');
    P.outline();
    return P.c;
  }

  function projectile(col) {
    const P = Px(8, 8);
    P.circ(4, 4, 2.8, col).circ(3.4, 3.4, 1.2, '#ffffff');
    P.outline();
    return P.c;
  }

  // ================= TERRENO DE CADA MUNDO =================
  function tiles(world) {
    const W = world;
    const floor = [0, 1].map(k => {
      const P = Px(16, 16);
      P.r(0, 0, 16, 16, W.floor[k]);
      const R = CB.rng(world.id.length * 31 + k * 7);
      for (let i = 0; i < 5; i++) P.p(Math.floor(R() * 16), Math.floor(R() * 16), W.det);
      P.r(0, 15, 16, 1, shade(W.floor[k], -0.08));
      return P.c;
    });
    // parede da borda
    const wall = (() => {
      const P = Px(16, 16);
      P.r(0, 0, 16, 16, W.wall);
      for (let row = 0; row < 4; row++) {
        const off = row % 2 ? 4 : 0;
        P.r(0, row * 4, 16, 1, shade(W.wall, -0.35));
        for (let k = -1; k < 3; k++) P.r(off + k * 8, row * 4, 1, 4, shade(W.wall, -0.35));
        P.r(0, row * 4 + 1, 16, 1, W.wallHi);
      }
      return P.c;
    })();
    // pilar
    const pillar = (() => {
      const P = Px(16, 16);
      P.r(0, 0, 16, 16, shade(W.wall, -0.35)).r(0, 0, 15, 15, W.wallHi).r(2, 2, 12, 12, W.wall);
      P.r(1, 1, 3, 1, '#ffffff').r(1, 1, 1, 3, '#ffffff');
      P.r(3, 13, 12, 1, shade(W.wall, -0.2)).r(13, 3, 1, 11, shade(W.wall, -0.2));
      return P.c;
    })();
    const soft = softBlock(W);
    return { floor, wall, pillar, soft };
  }

  function softBlock(W) {
    const [a, b, c] = W.softC;
    const P = Px(16, 16);
    switch (W.soft) {
      case 'arbusto':
        P.circ(5, 6, 4.5, a).circ(11, 6, 4.5, a).circ(8, 11, 5.5, a).circ(4.5, 5, 2, b).circ(10, 4.5, 2, b).circ(7, 10, 2, b);
        P.p(4, 9, '#e43b44').p(12, 11, '#e43b44').p(9, 6, '#ffcd38'); break;
      case 'arenito':
        P.r(1, 1, 14, 14, a).r(1, 1, 14, 3, b).r(1, 7, 14, 1, c).r(1, 11, 14, 1, c).p(4, 5, c).p(11, 9, c).p(6, 13, b); break;
      case 'gelo':
        P.r(1, 1, 14, 14, a).r(1, 1, 14, 2, b).r(1, 1, 2, 14, b).line(4, 12, 11, 4, '#ffffff').line(6, 13, 12, 7, b).r(12, 3, 2, 2, '#ffffff'); break;
      case 'tronco':
        P.r(1, 2, 14, 12, a).r(1, 2, 14, 2, b).r(1, 12, 14, 2, c);
        P.ell(3, 8, 2, 5.5, '#e0b070').ell(3, 8, 1, 3, c);
        for (let i = 6; i < 15; i += 4) P.r(i, 5, 1, 6, c); break;
      case 'caixote':
        P.r(1, 1, 14, 14, a).r(1, 1, 14, 2, b).r(1, 13, 14, 2, c).r(1, 1, 2, 14, c).r(13, 1, 2, 14, c);
        P.line(3, 3, 12, 12, c).line(3, 12, 12, 3, c).line(4, 3, 12, 11, b); break;
      case 'magma':
        P.circ(8, 8.5, 7, a).circ(6, 6, 4, b).line(3, 11, 7, 8, c).line(7, 8, 9, 12, c).line(9, 4, 12, 9, c).p(5, 5, shade(b, 0.2)); break;
      case 'lapide':
        P.r(3, 14, 10, 2, '#5d5c7a').ell(8, 6, 5, 4, a).r(3, 6, 10, 9, a).r(3, 6, 2, 9, b);
        P.r(7, 5, 2, 7, c).r(5, 7, 6, 2, c); break;
      case 'cristal':
        P.poly([[2, 15], [4, 4], [7, 15]], a).poly([[6, 15], [8, 1], [11, 15]], b).poly([[10, 15], [13, 5], [15, 15]], a);
        P.line(8, 3, 8, 13, '#ffffff').p(4, 7, '#ffffff').p(13, 8, '#ffffff'); break;
      case 'nuvem':
        P.circ(5, 9, 4.5, b).circ(11, 9, 4.5, b).circ(8, 6, 5, b).r(2, 10, 12, 4, a).r(2, 13, 12, 1, c).p(6, 4, '#ffffff'); break;
      default: // tijolo
        P.r(0, 0, 16, 16, c);
        for (let row = 0; row < 4; row++) {
          const off = row % 2 ? 4 : 0;
          for (let k = -1; k < 3; k++) P.r(off + k * 8 + 1, row * 4 + 1, 6, 2, a).r(off + k * 8 + 1, row * 4 + 1, 6, 1, b);
        }
    }
    P.outline();
    return P.c;
  }

  // ================= CACHE =================
  const cache = {};
  function get(key, make) { return cache[key] || (cache[key] = make()); }

  CB.Px = {
    shade, flipX, whiteOf, Px,
    player(skin, dir, frame) {
      return get('pl_' + skin.id + '_' + dir + '_' + frame, () => player(skin, dir, frame));
    },
    playerWhite(skin, dir, frame) { return get('plw_' + skin.id + '_' + dir + '_' + frame, () => whiteOf(this.player(skin, dir, frame))); },
    enemy(type, frame) { return get('en_' + type + '_' + frame, () => enemy(type, frame)); },
    enemyWhite(type, frame) { return get('enw_' + type + '_' + frame, () => whiteOf(this.enemy(type, frame))); },
    boss(id, frame) { return get('bo_' + id + '_' + frame, () => boss(id, frame)); },
    bossWhite(id, frame) { return get('bow_' + id + '_' + frame, () => whiteOf(this.boss(id, frame))); },
    bomb(f) { return get('bomb' + f, () => bomb(f)); },
    door(open) { return get('door' + (open ? 1 : 0), () => door(open)); },
    item(t) { return get('it_' + t, () => item(t)); },
    coin(f) { return get('coin' + f, () => coin(f)); },
    projectile(col) { return get('pj' + col, () => projectile(col)); },
    tiles(w) { return get('tiles' + w, () => tiles(CB.WORLDS[w])); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
