/* The night walk: a low-resolution canvas behind the page.
   Scrolling moves the camera along the Danube and the sky towards sunrise. */
(() => {
  const canvas = document.getElementById('scene');
  const ctx = canvas.getContext('2d');
  const strip = document.getElementById('scene-top'), tctx = strip.getContext('2d');
  const stops = [...document.querySelectorAll('[data-stop]')];
  const links = [...document.querySelectorAll('.bar nav a')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let still = false;

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => a.map((v, i) => Math.round(lerp(v, b[i], t)));
  const css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const rnd = (seed) => { const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  /* time of night, 0 = moonrise and 1 = sunrise */
  const NIGHT = [
    { t: 0, top: '#17122e', mid: '#33204a', low: '#7a3f58', hill: '#1c1430', water: '#1b1733', shine: '#8d5a63', street: '#1a1322', shade: '#120d1f' },
    { t: 0.4, top: '#0e0c22', mid: '#1b1534', low: '#35203f', hill: '#120e23', water: '#110f26', shine: '#5a4a6a', street: '#140f1c', shade: '#0b0817' },
    { t: 0.78, top: '#1c1c40', mid: '#4a3158', low: '#a4555c', hill: '#1e1734', water: '#262043', shine: '#a8697a', street: '#1d1626', shade: '#171129' },
    { t: 1, top: '#465a94', mid: '#e8a184', low: '#ffd694', hill: '#6b5270', water: '#a3809a', shine: '#ffe0ae', street: '#5a4452', shade: '#6b4f66' },
  ].map((k) => Object.fromEntries(Object.entries(k).map(([n, v]) => [n, n === 't' ? v : hex(v)])));

  const paletteAt = (t) => {
    let i = 0;
    while (i < NIGHT.length - 2 && t > NIGHT[i + 1].t) i++;
    const a = NIGHT[i], b = NIGHT[i + 1], f = clamp((t - a.t) / (b.t - a.t));
    return Object.fromEntries(Object.keys(a).filter((k) => k !== 't').map((k) => [k, mix(a[k], b[k], f)]));
  };

  const LAMP = hex('#ffc36b');
  const LIT = [hex('#ffcf7d'), hex('#ffb858'), hex('#ffe2a6')];

  let W = 320, H = 200, S = 4, mobile = false, pal = paletteAt(0), T = 0, cam = 0, now = 0;
  const sky = document.createElement('canvas');
  const sctx = sky.getContext('2d');
  let skyKey = '';

  const R = (x, y, w, h, c, a) => { ctx.fillStyle = Array.isArray(c) ? css(c, a) : c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const disc = (g, cx, cy, r, c, a = 1) => {
    g.fillStyle = css(c, a);
    for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r - y * y + r * 0.6)); g.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1); }
  };

  /* 3 x 5 pixel letters for the signs */
  const FONT = { A: [2, 5, 7, 5, 5], C: [7, 4, 4, 4, 7], D: [6, 5, 5, 5, 6], N: [6, 5, 5, 5, 5], U: [5, 5, 5, 5, 7], B: [6, 5, 6, 5, 6], E: [7, 4, 6, 4, 7], G: [7, 4, 5, 5, 7], H: [5, 5, 7, 5, 5], I: [7, 2, 2, 2, 7], L: [4, 4, 4, 4, 7], M: [5, 7, 7, 5, 5], J: [1, 1, 1, 5, 7], O: [7, 5, 5, 5, 7], P: [7, 5, 7, 4, 4], R: [6, 5, 6, 5, 5], S: [7, 4, 7, 1, 7], T: [7, 2, 2, 2, 2], Y: [5, 5, 2, 2, 2], 2: [7, 1, 7, 4, 7] };
  const word = (text, x, y, c, k = 1) => {
    [...text].forEach((ch, i) => (FONT[ch] || []).forEach((row, r) => { for (let b = 0; b < 3; b++) if (row & (4 >> b)) R(x + (i * 4 + b) * k, y + r * k, k, k, c); }));
  };

  const horizon = () => H - 66;
  const ground = () => H - 13;

  function drawSky() {
    const key = `${W}x${H}:${Math.round(T * 160)}`;
    if (key !== skyKey) {
      skyKey = key; sky.width = W; sky.height = H;
      const bands = 16, h = horizon() + 4;
      const col = (b) => { const f = b / (bands - 1); return f < 0.55 ? mix(pal.top, pal.mid, f / 0.55) : mix(pal.mid, pal.low, (f - 0.55) / 0.45); };
      for (let b = 0; b < bands; b++) {
        const y0 = Math.round((b / bands) * h), y1 = Math.round(((b + 1) / bands) * h);
        sctx.fillStyle = css(col(b)); sctx.fillRect(0, y0, W, y1 - y0);
        if (b) { sctx.fillStyle = css(col(b - 1)); for (let x = 0; x < W; x += 2) { sctx.fillRect(x, y0, 1, 1); if (x % 4 === 0) sctx.fillRect(x + 1, y0 + 2, 1, 1); } }
      }
    }
    ctx.drawImage(sky, 0, 0);
    const starry = clamp(1 - (T - 0.62) / 0.25);
    if (starry > 0) for (let i = 0; i < 110; i++) {
      const x = (rnd(i) * W * 1.4 - cam * 0.02 + W * 4) % W, y = rnd(i + 500) * (horizon() - 40);
      if (y * S < 76) continue; /* and the top bar */
      if (T < 0.07 && y > H * 0.1 && y < H * 0.5 && (mobile || x < W * 0.44)) continue; /* keep the headline clear */
      const tw = still ? 0.7 : 0.55 + 0.45 * Math.sin(now / 900 + i * 2.4);
      R(x, y, 1, 1, [255, 240, 220], starry * tw * (0.35 + rnd(i + 90) * 0.65));
    }
    const mx = W * (mobile ? 0.78 : 0.6) - T * W * 0.12, my = (mobile ? lerp(H * 0.57, H * 0.16, clamp(T / 0.1)) : lerp(H * 0.2, H * 0.12, Math.sin(T * Math.PI))) + clamp((T - 0.6) / 0.4) * H * 0.7;
    if (T < 0.97) { disc(ctx, mx, my, 15, [255, 226, 190], 0.05); disc(ctx, mx, my, 10, [250, 230, 200]); R(mx - 4, my - 3, 3, 3, [226, 200, 176]); R(mx + 2, my + 2, 4, 2, [226, 200, 176]); R(mx + 1, my - 6, 2, 2, [226, 200, 176]); }
    const sun = clamp((T - 0.86) / 0.14);
    if (sun > 0) { const sx = W * (mobile ? 0.5 : 0.76), sy = horizon() + 16 - sun * 34; disc(ctx, sx, sy, 28, [255, 226, 160], 0.22); disc(ctx, sx, sy, 20, [255, 232, 176], 0.4); disc(ctx, sx, sy, 14, [255, 244, 214]); }
    return { mx };
  }

  function drawBuda() {
    const off = cam * 0.16, y0 = horizon();
    for (let x = 0; x < W; x++) {
      const u = x + off, h = 15 + 11 * Math.sin(u / 47) + 6 * Math.sin(u / 19 + 2) + 8 * Math.sin(u / 121 + 1);
      R(x, y0 - h, 1, h + 2, pal.hill);
      if (rnd(Math.floor(u)) > 0.86 && T < 0.9 && !(T < 0.07 && x < W * 0.44)) R(x, y0 - h * rnd(Math.floor(u) + 7) * 0.8 - 1, 1, 1, LAMP, 0.55);
    }
    /* the castle, floodlit until morning */
    const cx = 236 - off, base = y0 - 22, glow = mix(hex('#c98a4d'), pal.hill, clamp((T - 0.7) / 0.3) * 0.75), dark = mix(glow, pal.hill, 0.45);
    for (let i = 0; i < 24; i++) R(cx - 6 - i * 0.8, base - 2 + i, 90 + i * 1.6, 1, pal.hill);
    R(cx, base - 12, 78, 13, glow); R(cx + 30, base - 17, 18, 18, glow);
    disc(ctx, cx + 39, base - 18, 6, mix(hex('#6f9a86'), pal.hill, 0.3)); R(cx + 30, base - 17, 18, 5, glow); R(cx + 39, base - 29, 1, 5, glow);
    for (let i = 0; i < 19; i++) R(cx + 2 + i * 4, base - 9, 2, 3, dark), R(cx + 2 + i * 4, base - 4, 2, 3, dark);
  }

  function drawRiver(mx) {
    const y0 = horizon(), y1 = ground() - 6;
    for (let y = y0; y < y1; y += 4) R(0, y, W, 4, mix(mix(pal.water, pal.low, 0.35), pal.water, (y - y0) / (y1 - y0)));
    const drift = still ? 0 : now / 260;
    for (let i = 0; i < 90; i++) {
      const y = y0 + 2 + Math.floor(rnd(i + 40) * (y1 - y0 - 3)), sp = 0.3 + (y - y0) / 60;
      const x = (((rnd(i) * W * 1.3 - cam * 0.3 * sp + drift * sp) % (W + 20)) + W + 20) % (W + 20) - 10;
      R(x, y, 3 + rnd(i + 9) * 7, 1, pal.shine, 0.28);
    }
    const light = T > 0.9 ? [255, 236, 190] : [250, 226, 190], lx = T > 0.9 ? W * (mobile ? 0.5 : 0.76) : mx;
    for (let y = y0 + 1; y < y1; y += 2) { const w = 5 + (y - y0) * 0.35 + Math.sin(y * 1.7 + (still ? 0 : now / 420)) * 3; R(lx - w / 2 + Math.sin(y + (still ? 0 : now / 600)) * 2, y, w, 1, light, T > 0.9 ? 0.7 : 0.3); }
  }

  function drawBridge() {
    const off = cam * 0.55, y0 = horizon() + 6, a = 152 - off, b = 284 - off;
    if (b + 90 < 0) return;
    const stone = mix(hex('#b98352'), pal.hill, 0.25 + clamp((T - 0.7) / 0.3) * 0.35), dim = mix(stone, pal.hill, 0.45);
    const lights = T < 0.92 ? 1 : 0.25;
    R(a - 76, y0 - 4, b - a + 152, 4, dim); R(a - 76, y0 - 5, b - a + 152, 1, stone);
    const chain = (x0, x1, yA, yB, sag) => { for (let x = 0; x <= x1 - x0; x++) { const f = x / (x1 - x0), y = lerp(yA, yB, f) + sag * 4 * f * (1 - f); R(x0 + x, y, 1, 2, dim); if (x % 5 === 0) { R(x0 + x, y - 1, 1, 1, LAMP, lights); R(x0 + x, y + 2, 1, Math.max(0, y0 - 5 - y - 2), dim, 0.55); } } };
    chain(a, b, y0 - 38, y0 - 38, 28); chain(a - 76, a, y0 - 6, y0 - 38, 6); chain(b, b + 76, y0 - 38, y0 - 6, 6);
    for (const x of [a, b]) {
      R(x - 8, y0 - 43, 17, 53, stone); R(x - 10, y0 - 45, 21, 3, mix(stone, LAMP, 0.25)); R(x - 9, y0 + 6, 19, 6, dim);
      R(x - 4, y0 - 26, 9, 22, pal.hill); disc(ctx, x, y0 - 26, 4, pal.hill);
      for (let i = 0; i < 12; i++) R(x - 5 + Math.sin(i * 2 + now / 500 * (still ? 0 : 1)) * 2, y0 + 14 + i * 2, 11 - i * 0.5, 1, LAMP, 0.28 * lights);
    }
  }

  function windows(x, y, cols, rows, w, h, gx, gy, on, seed, dark) {
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const k = rnd(seed + r * 31 + c * 7), lit = k < on, px = x + c * (w + gx), py = y + r * (h + gy);
      R(px - 1, py - 1, w + 2, h + 2, dark);
      R(px, py, w, h, lit ? LIT[Math.floor(k * 97) % 3] : mix(dark, pal.top, 0.35));
      if (lit) R(px + Math.floor(w / 2), py, 1, h, dark, 0.35);
    }
  }
  const tint = (c, k = 0.55) => mix(hex(c), pal.shade, lerp(k, 0.22, clamp((T - 0.8) / 0.2)));
  const doorLight = (x, w, on) => { for (let i = 0; i < 5; i++) R(x - i * 2, ground() + i, w + i * 4, 1, LAMP, 0.32 * on); };

  function hotel(x, on) {
    const w = 104, h = 106, y = ground() - h, wall = tint('#c98f62'), trim = tint('#e8c08f', 0.4), dark = tint('#5b3636', 0.6);
    R(x, y, w, h, wall); R(x - 3, y - 4, w + 6, 5, trim); R(x + 4, y - 14, w - 8, 10, dark); R(x - 2, y + 74, w + 4, 3, trim);
    for (let i = 0; i < 5; i++) { R(x + 11 + i * 19, y - 12, 7, 8, trim); R(x + 13 + i * 19, y - 10, 3, 5, rnd(i + 3) < on ? LIT[0] : dark); }
    windows(x + 9, y + 9, 6, 3, 7, 13, 9, 9, on, 11, dark);
    R(x + 34, y - 27, 37, 11, dark); word('HOTEL', x + 43, y - 24, on > 0.2 ? LIT[2] : trim);
    for (let i = 0; i < 4; i++) R(x + 41 + i * 6, y + 69, 2, 2, LAMP, 0.4 + 0.6 * on);
    R(x + 32, y + 78, 40, 4, tint('#8c2f36', 0.3)); R(x + 42, y + 84, 20, 22, mix(dark, LAMP, 0.75 * on)); R(x + 51, y + 84, 2, 22, dark);
    windows(x + 9, y + 85, 2, 1, 9, 14, 3, 0, on, 77, dark); windows(x + 77, y + 85, 2, 1, 9, 14, 3, 0, on, 79, dark); doorLight(x + 42, 20, on);
  }
  function restaurant(x, on) {
    const w = 66, h = 74, y = ground() - h, wall = tint('#7d3b45'), dark = tint('#341f2c', 0.6), trim = tint('#d9a47a', 0.4);
    R(x, y, w, h, wall); R(x - 2, y - 3, w + 4, 4, trim); windows(x + 8, y + 8, 4, 2, 7, 11, 7, 6, on * 0.7, 201, dark);
    word('DUNACORSO', x + 15, y + 41, on > 0.2 ? LIT[2] : trim);
    for (let i = 0; i < 11; i++) R(x + i * 6, y + 48, 6, 6, i % 2 ? tint('#efd9b5', 0.35) : tint('#a83a3f', 0.35));
    R(x + 5, y + 56, 38, 14, mix(dark, LAMP, 0.7 * on)); R(x + 48, y + 56, 12, 18, mix(dark, LAMP, 0.5 * on));
    for (const p of [12, 27]) { R(x + p, y + 63, 8, 1, dark); R(x + p + 3, y + 64, 1, 6, dark); R(x + p + 3, y + 60, 1, 2, LIT[2], on); } doorLight(x + 48, 12, on);
  }
  /* a night market on the quay: one stall for every project listed on the page */
  const projects = Math.max(1, document.querySelectorAll('.projects > li').length);
  const STALL = 38, GAP = 6, marketWidth = projects * (STALL + GAP) - GAP, MARKET = 849;
  const AWNINGS = ['#a83a3f', '#c98a2e', '#3f7f78', '#7c4a86'];
  const WARES = [
    /* a laptop, a cog, a light bulb, a parcel */
    (x, y, d) => { R(x, y, 11, 7, d); R(x + 1, y + 1, 9, 5, hex('#bfe3d8')); R(x + 2, y + 2, 5, 1, d); R(x + 2, y + 4, 3, 1, d); R(x - 1, y + 7, 13, 1, d); },
    (x, y, d) => { R(x + 4, y, 3, 8, d); R(x + 1, y + 3, 9, 3, d); R(x + 2, y + 1, 7, 6, d); R(x + 4, y + 3, 3, 2, LIT[0]); },
    (x, y, d) => { R(x + 3, y, 5, 5, hex('#fff1c4')); R(x + 2, y + 1, 7, 3, hex('#fff1c4')); R(x + 4, y + 5, 3, 3, d); },
    (x, y, d) => { R(x + 1, y + 1, 10, 7, hex('#8a5a3c')); R(x + 5, y + 1, 2, 7, d); R(x + 1, y + 3, 10, 1, d); },
  ];
  function market(x, on) {
    const g = ground(), dark = tint('#2f2028', 0.55), wood = tint('#8b5b3e', 0.35), plank = tint('#6d4531', 0.4), cream = tint('#f1dfbf', 0.3), item = hex('#2b1c24');
    for (let n = 0; n < projects; n++) {
      const sx = x + n * (STALL + GAP), cloth = tint(AWNINGS[n % AWNINGS.length], 0.25);
      R(sx + 2, g - 34, 2, 34, dark); R(sx + STALL - 4, g - 34, 2, 34, dark);
      R(sx + 4, g - 32, STALL - 8, 19, mix(dark, hex('#ffbf62'), 0.82 * on));
      WARES[n % WARES.length](sx + 13, g - 22, item);
      R(sx + 18, g - 31, 2, 3, dark); R(sx + 17, g - 28, 4, 2, LIT[2], 0.35 + 0.65 * on);
      R(sx + 1, g - 14, STALL - 2, 2, cream); R(sx + 2, g - 12, STALL - 4, 12, wood); for (let k = 1; k < 4; k++) R(sx + 2, g - 12 + k * 3, STALL - 4, 1, plank);
      for (let k = 0; k * 4 < STALL; k++) { const c = k % 2 ? cream : cloth; R(sx + k * 4, g - 41, Math.min(4, STALL - k * 4), 8, c); R(sx + k * 4 + 1, g - 33, Math.min(2, STALL - k * 4 - 1), 1, c); }
      doorLight(sx + 6, STALL - 12, on * 0.8);
    }
    /* the sign hangs on the middle of the row */
    const mid = Math.round(x + marketWidth / 2); R(mid - 19, g - 11, 38, 9, dark); word('PROJECTS', mid - 16, g - 9, on > 0.2 ? LIT[2] : cream);
    /* a string of lights above the roofs */
    const w = marketWidth + 16; for (let k = 0; k <= w; k++) { const f = (k / w) * projects % 1, y = g - 53 + 5 * 4 * f * (1 - f); R(x - 8 + k, y, 1, 1, dark); if (k % 6 === 3) R(x - 8 + k, y + 1, 2, 2, LIT[(k / 3 | 0) % 3], (0.35 + 0.65 * on) * (still ? 1 : 0.75 + 0.25 * Math.sin(now / 500 + k))); }
    for (const p of [-8, marketWidth + 8]) R(x + p, g - 54, 1, 54, dark);
  }
  function university(x, on) {
    const w = 150, h = 92, y = ground() - h, wall = tint('#a24f3f'), stone = tint('#d8b893', 0.42), dark = tint('#3a2230', 0.6), roof = tint('#4b3a4c', 0.5);
    R(x, y, w, h, wall); for (let i = 0; i < 16; i++) R(x + i, y - i, w - i * 2, 1, roof);
    R(x - 2, y, w + 4, 3, stone); R(x - 2, y + 62, w + 4, 2, stone);
    windows(x + 8, y + 12, 3, 2, 7, 15, 7, 9, on, 301, dark); windows(x + 107, y + 12, 3, 2, 7, 15, 7, 9, on, 341, dark);
    windows(x + 8, y + 69, 3, 1, 7, 14, 7, 0, on, 361, dark); windows(x + 107, y + 69, 3, 1, 7, 14, 7, 0, on, 377, dark);
    R(x + 50, y - 18, 50, h + 18, wall); for (let i = 0; i < 22; i++) R(x + 50 + i * 1.15, y - 18 - i, 50 - i * 2.3, 1, roof);
    R(x + 48, y - 19, 54, 3, stone); word('BME', x + 64, y - 11, on > 0.2 ? LIT[2] : stone, 2);
    for (let i = 0; i < 3; i++) { R(x + 55 + i * 15, y + 8, 10, 40, dark); R(x + 56 + i * 15, y + 9, 8, 38, on > 0.3 ? LIT[i] : mix(dark, pal.top, 0.35)); R(x + 59 + i * 15, y + 9, 1, 38, dark); R(x + 56 + i * 15, y + 27, 8, 1, dark); }
    R(x + 62, y + 64, 26, 28, stone); R(x + 66, y + 68, 18, 24, mix(dark, LAMP, 0.8 * on)); R(x + 74, y + 68, 1, 24, dark); R(x + 58, y + 89, 34, 3, stone); doorLight(x + 66, 18, on);
  }
  function tram(x, on) {
    const y = ground() - 31, yellow = tint('#f3b92f', 0.25), dark = tint('#33232c', 0.5);
    R(x - 60, y - 22, 260, 1, dark); for (const p of [-30, 146]) { R(x + p, y - 24, 2, 55, dark); }
    for (const c of [0, 62]) {
      R(x + c, y, 58, 24, yellow); R(x + c + 2, y - 3, 54, 3, tint('#cfc2ae', 0.45)); R(x + c, y + 14, 58, 2, tint('#fff0cf', 0.35)); R(x + c + 3, y + 24, 52, 3, dark);
      for (let i = 0; i < 4; i++) R(x + c + 4 + i * 13, y + 3, 10, 9, mix(dark, hex('#ffe0a0'), 0.25 + 0.7 * on));
      R(x + c + 26, y + 3, 7, 20, dark); R(x + c + 27, y + 4, 5, 18, mix(dark, hex('#ffe0a0'), 0.3 + 0.6 * on));
      for (const p of [9, 43]) disc(ctx, x + c + p, y + 27, 3, dark);
      R(x + c + 28, y - 11, 1, 8, dark); R(x + c + 24, y - 12, 9, 1, dark); R(x + c + 29, y - 22, 1, 11, dark);
    }
    R(x + 58, y + 8, 4, 12, dark); R(x + 50, y - 10, 8, 7, dark); word('2', x + 53, y - 9, LIT[2]); R(x + 119, y + 17, 2, 3, LIT[2], 0.5 + 0.5 * on);
    R(x - 70, ground(), 300, 1, tint('#a89a94', 0.5));
  }
  function bench(x) { const g = ground(), c = tint('#7a4e3a', 0.3); R(x, g - 8, 22, 2, c); R(x, g - 13, 22, 2, c); R(x + 2, g - 13, 1, 13, c); R(x + 19, g - 13, 1, 13, c); }

  function drawEmbankment() {
    const g = ground(), wall = mix(pal.street, pal.shine, 0.14);
    R(0, g - 6, W, 6, wall); R(0, g - 7, W, 1, mix(wall, pal.shine, 0.3)); R(0, g, W, H - g, pal.street);
    const o = ((cam % 14) + 14) % 14; for (let x = -o; x < W; x += 14) { R(x, g - 5, 1, 5, pal.street); R(x + 5, g + 6, 6, 1, mix(pal.street, pal.shine, 0.12)); }
  }
  function drawLamps() {
    const g = ground(), on = clamp(1 - (T - 0.86) / 0.1), first = Math.floor(cam / 92) - 1, iron = tint('#241a2a', 0.4);
    for (let i = first; i < first + Math.ceil(W / 92) + 3; i++) {
      const wx = i * 92 + 30; if ([[470, 650], [MARKET - marketWidth / 2 - 14, MARKET + marketWidth / 2 + 14], [1130, 1290], [1420, 1600]].some(([a, b]) => wx > a && wx < b)) continue;
      const x = wx - cam; R(x, g - 34, 1, 34, iron); R(x - 1, g - 2, 3, 2, iron); R(x - 2, g - 39, 5, 5, mix(iron, LAMP, on)); R(x - 1, g - 41, 3, 2, iron);
      if (on > 0) { disc(ctx, x, g - 37, 12, LAMP, 0.07 * on); disc(ctx, x, g - 37, 7, LAMP, 0.12 * on); for (let k = 0; k < 5; k++) R(x - 5 - k * 2, g + k, 11 + k * 4, 1, LAMP, 0.16 * on); }
    }
  }

  /* the walker, in the suit from the lift photo */
  let step = 0, facing = 1;
  function drawWalker(x, moving) {
    const g = ground() + 5, f = moving ? Math.floor(step / 5) % 4 : 0, bob = f % 2, y = g - 24 - (moving ? bob : 0);
    const suit = hex('#221b2b'), edge = mix(suit, LAMP, 0.36), skin = hex('#b87a52'), hair = hex('#0f0b10');
    const X = (dx, w) => (facing > 0 ? x + dx : x - dx - w);
    const P = (dx, dy, w, h, c) => R(X(dx, w), y + dy, w, h, c);
    P(-3, 0, 7, 3, hair); P(-4, 1, 2, 4, hair); P(-2, 3, 6, 5, skin); P(-3, 3, 2, 2, hair); P(1, 4, 3, 2, hex('#e6d2b4')); P(2, 4, 1, 1, hair); P(0, 7, 3, 1, skin);
    P(-3, 8, 7, 9, suit); P(-4, 9, 1, 7, edge); P(1, 8, 2, 4, hex('#efe6da')); P(2, 9, 1, 4, hex('#4a3a4c'));
    const s = [0, 2, 0, -2][f]; P(-2 - s, 17, 3, 7 - (s ? 1 : 0), suit); P(1 + s, 17, 3, 7, suit); P(-2 - s, 23 - (s ? 1 : 0), 4, 1, hair); P(1 + s, 23, 4, 1, hair);
    P(-1 - s, 9, 2, 7, edge); P(-1 - s, 15, 2, 2, skin);
  }

  /* where the camera stands for each section, in world pixels */
  const WORLD = { moon: 210, letter: 350, guests: 580, projects: 865, university: 1210, tram: 1510, sunrise: 1830 };
  const TIME = { moon: 0, letter: 0.1, guests: 0.26, projects: 0.44, university: 0.6, tram: 0.78, sunrise: 1 };

  function progress() {
    WORLD.guests = mobile ? 546 : 580;
    const mid = scrollY + innerHeight / 2;
    const at = stops.map((s, i) => { const r = s.getBoundingClientRect(); return { k: s.dataset.stop, a: r.top + scrollY + (mobile && i ? innerHeight * 0.32 : Math.min(innerHeight / 2, r.height / 2)), b: r.bottom + scrollY - Math.min(innerHeight / 2, r.height / 2) }; });
    if (mid <= at[0].b) return { x: WORLD[at[0].k], t: TIME[at[0].k] };
    for (let i = 0; i < at.length; i++) {
      if (mid >= at[i].a && mid <= at[i].b) return { x: WORLD[at[i].k], t: TIME[at[i].k] };
      const n = at[i + 1];
      if (n && mid > at[i].b && mid < n.a) { const f = smooth((mid - at[i].b) / (n.a - at[i].b)); if (still) { const k = f < 0.5 ? at[i].k : n.k; return { x: WORLD[k], t: TIME[k] }; } return { x: lerp(WORLD[at[i].k], WORLD[n.k], f), t: lerp(TIME[at[i].k], TIME[n.k], f) }; }
    }
    const l = at[at.length - 1].k; return { x: WORLD[l], t: TIME[l] };
  }

  let pos = null, here = '', dirty = true, last = 0;
  function render() {
    pal = paletteAt(T);
    const { mx } = drawSky(); drawBuda(); drawRiver(mx); drawBridge(); drawEmbankment();
    const near = (c, r) => clamp(1.5 - Math.abs(pos.x - c) / r) * clamp(1 - (T - 0.88) / 0.12) || 0;
    const show = (x, w, fn, on) => { if (x - cam < W + 40 && x + w - cam > -80) fn(x - cam, on); };
    show(490, 104, hotel, near(580, 130)); show(606, 66, restaurant, near(580, 130)); show(MARKET - marketWidth / 2, marketWidth, market, near(865, 130)); show(1135, 150, university, near(1210, 140)); show(1450, 122, tram, near(1510, 140)); show(1850, 22, bench, 0);
    drawLamps();
  }

  function frame(ms) {
    requestAnimationFrame(frame);
    if (document.hidden || ms - last < 33) return;
    const goal = progress(), spot = Object.keys(WORLD).reduce((a, k) => (Math.abs(WORLD[k] - goal.x) < Math.abs(WORLD[a] - goal.x) ? k : a));
    if (spot !== here) { here = spot; const id = '#' + stops.find((s) => s.dataset.stop === spot).id; links.forEach((l) => (l.hash === id ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current'))); }
    if (!pos) pos = { ...goal };
    const dx = goal.x - pos.x;
    if (still && !dirty && Math.abs(dx) < 0.01) return;
    last = ms; if (!still) now = ms;
    const k = still ? 1 : 0.14; pos.x += dx * k; pos.t += (goal.t - pos.t) * k;
    T = pos.t; cam = pos.x - W * (mobile ? 0.5 : 0.755);
    const moving = !still && Math.abs(dx) > 1.5; if (moving) { step += 1; facing = Math.sign(dx); }
    render(); drawWalker(Math.round(W * (mobile ? 0.2 : 0.5)), moving);
    tctx.drawImage(canvas, 0, 0); document.documentElement.classList.toggle('is-dawn', T > 0.88);
    dirty = false;
  }

  function size() {
    const w = document.documentElement.clientWidth, h = innerHeight;
    mobile = w < 960;
    S = Math.max(2, Math.round(h / (mobile ? 250 : 190)));
    W = Math.ceil(w / S); H = Math.ceil(h / S);
    canvas.width = W; canvas.height = H; canvas.style.width = `${W * S}px`; canvas.style.height = `${H * S}px`;
    strip.width = W; strip.height = Math.ceil(100 / S); strip.style.width = canvas.style.width; strip.style.height = `${strip.height * S}px`;
    ctx.imageSmoothingEnabled = false; skyKey = ''; dirty = true;
  }

  const toggle = document.getElementById('motion');
  const setStill = (v) => { still = v; dirty = true; document.documentElement.classList.toggle('is-still', v); toggle.setAttribute('aria-pressed', v); };
  toggle.addEventListener('click', () => setStill(!still));
  reduced.addEventListener('change', (e) => setStill(e.matches));
  let vw = 0;
  addEventListener('resize', () => { if (mobile && document.documentElement.clientWidth === vw) return; vw = document.documentElement.clientWidth; size(); });
  vw = document.documentElement.clientWidth; size(); setStill(reduced.matches); requestAnimationFrame(frame);
})();
