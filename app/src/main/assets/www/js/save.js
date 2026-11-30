/* CrashBomber - progresso salvo no aparelho */
(function (G) {
  'use strict';
  const CB = (G.CB = G.CB || {});
  const KEY = 'crashbomber-save-v1';

  function defaults() {
    return { coins: 0, unlocked: 1, stars: {}, best: {}, upgrades: {}, skins: ['classico'], skin: 'classico', sound: true, music: true, seenHelp: false, plays: 0 };
  }

  const Save = {
    data: null,
    load() {
      let d = null;
      try { d = JSON.parse(G.localStorage.getItem(KEY)); } catch (e) { d = null; }
      const def = defaults();
      if (!d || typeof d !== 'object') d = def;
      for (const k in def) if (d[k] === undefined) d[k] = def[k];
      if (!Array.isArray(d.skins)) d.skins = ['classico'];
      d.unlocked = Math.max(1, Math.min(CB.TOTAL_LEVELS, d.unlocked | 0));
      this.data = d;
      return d;
    },
    save() {
      try { G.localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { /* sem armazenamento */ }
    },
    totalStars() { let s = 0; for (const k in this.data.stars) s += this.data.stars[k]; return s; },
    skin() { return CB.SKINS.find(s => s.id === this.data.skin) || CB.SKINS[0]; }
  };

  CB.Save = Save;
})(typeof window !== 'undefined' ? window : globalThis);
