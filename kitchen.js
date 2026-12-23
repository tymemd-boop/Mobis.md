/* =========================================================
   Configurator 3D – Bucătărie (proiectare manuală, fără cont)
   Necesită: three.js r128 + OrbitControls și site.js
   (setările și tarifele din window.SITE, culorile din window.PALETTE).
   ========================================================= */
(function () {
  'use strict';

  const SITE = window.SITE, PALETTE = window.PALETTE;
  const stage = document.getElementById('stage');
  const panel = document.getElementById('panel');
  const quick = document.getElementById('kQuick');
  const hint = document.getElementById('kHint');
  const loading = stage.querySelector('.cfg-loading');
  if (!window.THREE || !THREE.OrbitControls) {
    loading.textContent = 'Modelul 3D nu s-a putut încărca. Verifică conexiunea la internet.';
    return;
  }

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const fmt = v => v.toLocaleString('ro-RO').replace(/\./g, ' ');
  const round10 = v => Math.round(v / 10) * 10;

  /* ---------- Dimensiuni constante, cm ---------- */
  const T = 1.8;          // placa PAL
  const PLINTH = 10;      // soclu
  const TOP = 4;          // grosimea blatului
  const BASE_H = 86;      // corp jos, cu soclu și blat
  const WALL_Y = 140;     // de la podea la corpurile suspendate
  const DEPTH = { base: 60, wall: 35, tall: 60 };
  const DIMS = { a: [150, 600, 360], b: [150, 500, 260], h: [220, 300, 260] };

  /* ---------- Corpuri disponibile ----------
     front = fronturile de sus în jos: [fel, înălțime]. Fel: d ușă, dd două uși, s sertar, f rabatabilă,
     ff rabatabilă dublă, o cuptor, m microunde, g / gg sticlă, p panou fix. Înălțime: cm, parte (0…1) sau 0 = restul. */
  const TYPES = {
    door:    { level: 'base', name: '1 ușă', widths: [30, 40, 45, 50, 60], def: 60, front: [['d', 0]], shelves: 1 },
    door2:   { level: 'base', name: '2 uși', widths: [60, 80, 90, 100], def: 80, front: [['dd', 0]], shelves: 1 },
    jolly:   { level: 'base', name: 'Jolly (umplere)', widths: [15, 20, 30], def: 15, front: [['d', 0]], shelves: 2 },
    bopen:   { level: 'base', name: 'Deschis, cu poliță', widths: [20, 25, 30, 40, 60], def: 30, shelves: 1, open: true },
    draw2:   { level: 'base', name: '2 sertare egale', widths: [40, 45, 50, 60, 80, 90], def: 80, front: [['s', .5], ['s', .5]] },
    draw3:   { level: 'base', name: '3 sertare', widths: [30, 40, 45, 50, 60, 80, 90], def: 60, front: [['s', .25], ['s', .25], ['s', .5]] },
    drawhob: { level: 'base', name: '3 sertare + plită', widths: [60, 80, 90], def: 60, front: [['s', .25], ['s', .25], ['s', .5]], hob: true },
    hob:     { level: 'base', name: 'Cuptor + plită', widths: [60], def: 60, front: [['o', 0], ['p', 12]], hob: true },
    sink:    { level: 'base', name: 'Chiuvetă, 1 ușă', widths: [50, 60], def: 60, front: [['d', 0]], sink: true },
    sink2:   { level: 'base', name: 'Chiuvetă, 2 uși', widths: [80, 90], def: 80, front: [['dd', 0]], sink: true },
    sinkd:   { level: 'base', name: 'Chiuvetă, 2 sertare', widths: [60, 80, 90], def: 80, front: [['s', .5], ['s', .5]], sink: true },
    dish:    { level: 'base', name: 'Mașină de vase', widths: [45, 60], def: 60, front: [['w', 0]] },
    corner:  { level: 'base', name: 'Colț drept', widths: [100, 110, 120], def: 110 },
    cornerl: { level: 'base', name: 'Colț în L, 2 uși', widths: [87, 102], def: 87, cornerL: true },

    wdoor:   { level: 'wall', name: '1 ușă', widths: [30, 40, 45, 50, 60], def: 60, front: [['d', 0]], shelves: 1 },
    wdoor2:  { level: 'wall', name: '2 uși', widths: [60, 80, 90], def: 80, front: [['dd', 0]], shelves: 1 },
    wopen:   { level: 'wall', name: 'Deschis, cu polițe', widths: [20, 25, 30, 40, 60, 80], def: 30, shelves: 2, open: true },
    wflap:   { level: 'wall', name: 'Ușă rabatabilă', widths: [50, 60, 80, 90], def: 80, front: [['f', 0]], shelves: 1 },
    wlift:   { level: 'wall', name: 'Rabatabilă dublă', widths: [60, 80, 90], def: 80, front: [['ff', 0]], shelves: 1 },
    wdrip:   { level: 'wall', name: 'Scurgător, rabatabil', widths: [60, 80, 90], def: 80, front: [['ff', 0]], rack: true },
    wrack:   { level: 'wall', name: 'Scurgător, 2 uși', widths: [60, 80, 90], def: 80, front: [['dd', 0]], rack: true },
    hood:    { level: 'wall', name: 'Hotă încorporată', widths: [60, 90], def: 60, front: [['f', 0]], hood: true },
    whood:   { level: 'wall', name: 'Hotă decorativă', widths: [60, 90], def: 60, appliance: true },
    wglass:  { level: 'wall', name: 'Ușă din sticlă', widths: [40, 45, 50, 60, 80], def: 60, front: [['g', 0]], shelves: 2, glass: true },
    wcase:   { level: 'wall', name: 'Vitrină cu LED', widths: [45, 60, 80, 90], def: 60, front: [['G', 0]], shelves: 2, glass: true },
    wcorner: { level: 'wall', name: 'Colț în L, 2 uși', widths: [62], def: 62, cornerL: true },

    pantry:  { level: 'tall', name: 'Turn cu 2 uși', widths: [30, 40, 45, 50, 60], def: 60, front: [['d', 0], ['d', 72]], shelves: 4 },
    ovenc:   { level: 'tall', name: 'Coloană cuptor', widths: [60], def: 60, front: [['d', 0], ['o', 60], ['d', 72]] },
    oven:    { level: 'tall', name: 'Cuptor + microunde', widths: [60], def: 60, front: [['d', 0], ['m', 38], ['o', 60], ['d', 54]] },
    fridge:  { level: 'tall', name: 'Frigider încorporat', widths: [60, 75], def: 60, front: [['d', 0], ['d', 72]], cold: true },
    topen:   { level: 'tall', name: 'Turn deschis', widths: [20, 25, 30, 40], def: 30, shelves: 5, open: true },
    tcase:   { level: 'tall', name: 'Vitrină cu LED', widths: [30, 45, 60], def: 45, front: [['G', 0]], shelves: 5, glass: true },
    ffridge: { level: 'tall', name: 'Frigider separat', widths: [60, 70, 90], def: 60, appliance: true },

    icompact: { level: 'island', name: 'Compactă', widths: [100, 120, 140], def: 120, depth: 70, units: ['dd', 'dd'] },
    istore:   { level: 'island', name: 'Cu sertare', widths: [160, 180, 200, 240], def: 180, depth: 70, units: ['sss', 'ss', 'dd'] },
    ibar:     { level: 'island', name: 'Mic dejun', widths: [160, 180, 200, 240], def: 180, depth: 90, units: ['sss', 'dd'], seats: true },
    idouble:  { level: 'island', name: 'Două fețe', widths: [160, 180, 200, 240], def: 180, depth: 90, units: ['sss', 'dd'], back: true },
    ishelf:   { level: 'island', name: 'Rafturi și bar', widths: [160, 180, 200, 240], def: 180, depth: 90, units: ['dd', 'open', 'dd'], seats: true },
    ifall:    { level: 'island', name: 'Laterale din blat', widths: [160, 180, 200, 240], def: 180, depth: 90, units: ['sss', 'dd'], seats: true, fall: true }
  };
  const LEVELS = { base: 'Jos', wall: 'Suspendate', tall: 'Coloane', island: 'Insule' };
  // Linkurile trimise înainte: corpurile late cu o ușă au acum tipul lor, cu 2 uși
  const RENAMED = { door: 'door2', sink: 'sink2', wdoor: 'wdoor2' };
  // sign: în ce sens crește distanța de la colț când privești peretele din față; o = insulă, liberă în cameră
  const WALLS = { a: { name: 'Spate', sign: 1 }, l: { name: 'Stânga', sign: -1 }, r: { name: 'Dreapta', sign: 1 }, o: { name: 'Insulă', sign: 1 } };
  const SHAPES = { i: ['Pe un perete', 'a'], l: ['L stânga', 'al'], r: ['L dreapta', 'ar'], u: ['În U', 'alr'] };
  const TOPS = [
    ['#e9e6e0', 'Alb marmorat'], ['#c9c5bf', 'Granit gri deschis'], ['#b9b2a7', 'Piatră bej'], ['#8b8c8b', 'Beton gri'], ['#5f564b', 'Beton închis'], ['#2d2c2b', 'Negru granit'],
    ['#c8a57c', 'Stejar deschis', true], ['#a47b52', 'Stejar natural', true], ['#846851', 'Stejar tabac', true], ['#6e4e37', 'Nuc', true]
  ];
  const HANDLES = { bar: 'Mâner', black: 'Bară neagră', knob: 'Buton', profile: 'Profil', push: 'Push-to-open' };
  const FRONTS = { flat: 'Drept', shaker: 'Shaker', rib: 'Riflat' };
  const PLINTHS = { black: 'Neagră', alu: 'Aluminiu', front: 'Ca fronturile' };
  const TONES = { w: ['Caldă', '#ffbe78'], n: ['Neutră', '#fff0da'] };

  /* ---------- Starea (citită din link) ---------- */
  const q = new URLSearchParams(location.search);
  const oneOf = (v, obj, def) => Object.prototype.hasOwnProperty.call(obj, v) ? v : def;
  const qNum = k => { const v = parseInt(q.get(k), 10); return isNaN(v) ? DIMS[k][2] : clamp(v, DIMS[k][0], DIMS[k][1]); };
  const qColor = (k, list, def) => list.some(c => c[0] === '#' + q.get(k)) ? '#' + q.get(k) : def;
  let nextId = 1;
  const state = {
    a: qNum('a'), b: qNum('b'), h: qNum('h'),
    shape: oneOf(q.get('s'), SHAPES, 'l'),
    wh: [60, 72, 90].includes(+q.get('wh')) ? +q.get('wh') : 72,
    c: qColor('c', PALETTE, '#a69a8b'),
    cw: qColor('cw', PALETTE, qColor('c', PALETTE, '#a69a8b')),
    top: qColor('t', TOPS, TOPS[0][0]),
    handle: oneOf(q.get('mn'), HANDLES, 'bar'),
    front: oneOf(q.get('fr'), FRONTS, 'flat'),
    plinth: oneOf(q.get('pl'), PLINTHS, 'black'),
    splash: q.get('sp') !== '0',       // contrablat
    led: q.get('lw') === '1' || q.get('lg') === '1', // LED la blat și în vitrine, împreună
    tone: oneOf(q.get('lt'), TONES, 'w'),
    night: q.get('ni') === '1',
    mods: []
  };
  const ui = { sel: 0, open: new Set(), // open = id-urile corpurilor deschise
    level: 'base', paint: 'c', notes: '', view: '3d' };
  const wallLen = w => (w === 'a' || w === 'o' ? state.a : state.b);
  const walls = () => SHAPES[state.shape][1].split('');
  const tallH = () => WALL_Y + state.wh;
  const byId = id => state.mods.find(m => m.id === id);
  const selected = () => byId(ui.sel);

  /* ---------- Așezarea corpurilor ---------- */
  const depthOf = m => TYPES[m.t].depth || DEPTH[TYPES[m.t].level];
  const isIsland = m => TYPES[m.t].level === 'island';
  function span(m) { // înălțimea ocupată
    const lv = TYPES[m.t].level;
    return lv === 'wall' ? [WALL_Y, tallH()] : lv === 'tall' ? [0, tallH()] : [0, BASE_H];
  }
  const cornerSide = m => (m.u + m.w / 2 < state.a / 2 ? 'l' : 'r');
  // Porțiunile de perete ocupate (corpul de colț în L stă pe doi pereți)
  function arms(m) {
    if (isIsland(m)) return [];
    const list = [{ wall: m.wall, u0: m.u, u1: m.u + m.w }];
    if (TYPES[m.t].cornerL) list.push({ wall: cornerSide(m), u0: 0, u1: m.w });
    return list;
  }
  function rects(m) { // [x0, x1, z0, z1] pe podea; x = 0 la colțul din stânga spate
    const d = depthOf(m);
    if (isIsland(m)) return [[m.u, m.u + m.w, m.v, m.v + d]];
    return arms(m).map(r => r.wall === 'a' ? [r.u0, r.u1, 0, d] : r.wall === 'l' ? [0, d, r.u0, r.u1] : [state.a - d, state.a, r.u0, r.u1]);
  }
  function clash(m, others, gap = 0) {
    const [y0, y1] = span(m), mine = rects(m);
    return others.some(o => {
      if (o.id === m.id) return false;
      const [oy0, oy1] = span(o);
      if (oy0 >= y1 || oy1 <= y0) return false;
      return rects(o).some(b => mine.some(a => a[0] - gap < b[1] && b[0] < a[1] + gap && a[2] - gap < b[3] && b[2] < a[3] + gap));
    });
  }
  function freeSpots(m, wall, extra, others = state.mods) {
    const max = wallLen(wall) - m.w, across = wall === 'a' || wall === 'o' ? state.b : state.a;
    if (max < 0 || depthOf(m) > across) return [];
    let spots;
    if (TYPES[m.t].cornerL) {
      if (wall !== 'a' || state.b < m.w) return [];
      spots = [walls().includes('l') && 0, walls().includes('r') && max].filter(u => u !== false);
    } else {
      const k = wall === 'a' || wall === 'o' ? 0 : 2;
      spots = [...extra, 0, max, ...others.filter(o => o.id !== m.id).flatMap(rects).flatMap(r => [r[k] - m.w, r[k + 1]])];
    }
    return [...new Set(spots.map(u => Math.round(u)))].filter(u => u >= 0 && u <= max && !clash({ ...m, wall, u }, others));
  }
  // Cel mai apropiat loc liber; se lipește de vecini și de colțuri
  function nearest(m, wall, want, others) {
    want = clamp(Math.round(want), 0, Math.max(0, wallLen(wall) - m.w));
    let best = null, score = Infinity;
    freeSpots(m, wall, [want], others).forEach(u => {
      const s = Math.abs(u - want) - (u === want ? 0 : 15);
      if (s < score) { score = s; best = u; }
    });
    return best;
  }
  // Loc pentru insulă, cu trecere liberă de „gap” cm față de corpuri
  function islandSpot(m, others, gap) {
    let best = null, score = Infinity;
    for (let v = 0; v <= state.b - depthOf(m); v += 5) for (let u = 0; u <= state.a - m.w; u += 5) {
      const s = Math.hypot(u - m.u, v - m.v);
      if (s < score && !clash({ ...m, u, v }, others, gap)) { score = s; best = { u, v }; }
    }
    return best;
  }
  // După schimbarea camerei: păstrează ce încape, întoarce câte corpuri au fost scoase
  function refit(list) {
    const kept = [];
    list.forEach(src => {
      const m = { ...src };
      if (kept.length >= 60) return;
      if (isIsland(m)) {
        m.v = clamp(m.v, 0, Math.max(0, state.b - depthOf(m)));
        m.u = clamp(m.u, 0, Math.max(0, state.a - m.w));
        if (m.w > state.a || depthOf(m) > state.b) return;
        if (clash(m, kept)) { const p = islandSpot(m, kept, 0); if (!p) return; Object.assign(m, p); }
        kept.push(m);
        return;
      }
      if (!walls().includes(m.wall)) return;
      const u = nearest(m, m.wall, m.u, kept);
      if (u === null) return;
      if (!freeSpots(m, m.wall, [m.u], kept).includes(m.u)) m.u = u;
      kept.push(m);
    });
    state.mods = kept;
    return list.length - kept.length;
  }
  {
    let island = false;
    refit((q.get('m') || '').split(',').map(s => {
      let [t, wall, u, w, v, f] = s.split('.');
      const has = k => Object.prototype.hasOwnProperty.call(TYPES, k);
      if (has(t) && !TYPES[t].widths.includes(+w) && RENAMED[t]) t = RENAMED[t];
      if (!has(t) || !TYPES[t].widths.includes(+w) || !/^\d+$/.test(u)) return null;
      const m = { id: nextId++, t, wall, u: +u, w: +w };
      if (TYPES[t].level !== 'island') return m;
      if (island || !/^\d+$/.test(v)) return null;
      island = true;
      return { ...m, wall: 'o', v: +v, f: f === '1' ? 1 : 0 };
    }).filter(Boolean));
  }

  /* =======================================================
     SCENA 3D
     ======================================================= */
  const lin = hex => new THREE.Color(hex).convertSRGBToLinear();
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.domElement.className = 'cfg-canvas';
  stage.prepend(renderer.domElement);
  const canvas = renderer.domElement;

  const scene = new THREE.Scene();
  scene.background = lin('#d9cfc3');
  const camera = new THREE.PerspectiveCamera(36, 1, 5, 6000);
  const controls = new THREE.OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, dampingFactor: .08, enablePan: false, minAzimuthAngle: -1.15, maxAzimuthAngle: 1.15, minPolarAngle: .01, maxPolarAngle: Math.PI / 2 - .04 });

  const sky = new THREE.HemisphereLight(0xffffff, lin('#cdbfae'), .72);
  scene.add(sky);
  const sun = new THREE.DirectionalLight(lin('#fff3e2'), .85);
  sun.position.set(-160, 480, 620);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -480, right: 480, top: 480, bottom: -480, near: 10, far: 1600 });
  sun.shadow.bias = -.0006;
  scene.add(sun);
  const fillLight = new THREE.DirectionalLight(0xffffff, .22);
  fillLight.position.set(300, 200, 500);
  scene.add(fillLight);

  /* ---------- Texturi și materiale ---------- */
  const seeded = n => { let v = n % 2147483646 + 1; return () => (v = v * 16807 % 2147483647) / 2147483647; };
  const texCache = {};
  function texture(hex, planks) {
    const id = hex + (planks ? 'p' : '');
    if (texCache[id]) return texCache[id];
    const c = document.createElement('canvas'), x = c.getContext('2d'), rnd = seeded(parseInt(hex.slice(1), 16));
    c.width = 512; c.height = 1024;
    x.fillStyle = hex; x.fillRect(0, 0, 512, 1024);
    for (let i = 0; i < 260; i++) {
      const px = rnd() * 512, fr = .002 + rnd() * .006, ph = rnd() * 6, amp = .4 + rnd() * 2;
      x.strokeStyle = rnd() < .7 ? `rgba(45,26,10,${.03 + rnd() * .11})` : `rgba(255,238,215,${.03 + rnd() * .06})`;
      x.lineWidth = .4 + rnd() * 2;
      x.beginPath();
      for (let y = 0; y <= 1024; y += 16) x.lineTo(px + Math.sin(y * fr + ph) * amp, y);
      x.stroke();
    }
    if (planks) for (let k = 0; k < 8; k++) {
      x.fillStyle = rnd() < .5 ? `rgba(40,22,8,${rnd() * .14})` : `rgba(255,240,220,${rnd() * .1})`;
      x.fillRect(k * 64, 0, 64, 1024);
      x.fillStyle = 'rgba(30,18,8,.4)';
      x.fillRect(k * 64, 0, 1.5, 1024);
      x.fillRect(k * 64, rnd() * 1024, 64, 2);
    }
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    if (planks) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return (texCache[id] = t);
  }
  const mat = (color, roughness, metalness = 0, extra) => new THREE.MeshStandardMaterial({ color: lin(color), roughness, metalness, ...extra });
  const M = {
    base: mat('#fff', .6), wall: mat('#fff', .6), top: mat('#fff', .35), body: mat('#ece7df', .75),
    plinth: mat('#3a342f', .7), steel: mat('#c3c6c8', .32, .75), dark: mat('#2a2a2a', .35, .3),
    black: mat('#14171a', .12, .3), box: mat('#d8d3cb', .7),
    glass: mat('#9fb0b5', .08, .1, { transparent: true, opacity: .35 }),
    smoke: mat('#3b3f41', .06, .2, { transparent: true, opacity: .24 }), alu: mat('#b9bcbe', .35, .7),
    inside: mat('#ece7df', .75), ledWork: mat('#f5efe6', .4), ledGlass: mat('#f5efe6', .4),
    room: mat('#e8e0d5', 1), floor: mat('#fff', .85), outer: mat('#c9b9a4', 1), skirting: mat('#f4efe8', .7)
  };
  M.floor.map = texture('#b08d68', true);
  function paint(material, hex, list) {
    const wood = (list.find(c => c[0] === hex) || [])[2];
    material.map = wood ? texture(hex) : null;
    material.color.copy(lin(wood ? '#ffffff' : hex));
    material.needsUpdate = true;
  }

  /* ---------- LED ---------- */
  // Lumina de pe blat și perete este aceeași pe toată suprafața, în culoarea materialului luminat
  const glowMat = () => new THREE.MeshBasicMaterial({ toneMapped: false });
  const GLOW = { top: glowMat(), wall: glowMat() };
  function setLights() {
    const n = state.night, tone = lin(TONES[state.tone][1]);
    sky.intensity = n ? .2 : .72;
    sun.intensity = n ? .1 : .85;
    fillLight.intensity = n ? .05 : .22;
    renderer.toneMappingExposure = 1;
    scene.background = lin(n ? '#75675a' : '#d9cfc3');
    // culoarea materialului sub lumină, fără puncte mai aprinse și fără umbre; cele închise primesc un plus ca să se vadă
    const light = new THREE.Color(TONES[state.tone][1]), wood = (TOPS.find(c => c[0] === state.top) || [])[2];
    if (!n) light.lerp(new THREE.Color('#ffffff'), .45);
    const lit = (material, hex, power, grain) => {
      const c = new THREE.Color(hex), dark = 1 - (c.r + c.g + c.b) / 3, k = i => c[i] * (.45 + .55 * light[i]) * power + light[i] * dark * .16;
      material.color.setRGB(Math.min(1, k('r')), Math.min(1, k('g')), Math.min(1, k('b'))).convertSRGBToLinear();
      // la lemn culoarea vine din textură, aici rămâne doar cât o luminează ledul
      const map = grain ? texture(hex) : null, own = lin(hex);
      if (map) ['r', 'g', 'b'].forEach(i => { material.color[i] /= Math.max(own[i], .01); });
      if (!!map !== !!material.map) material.needsUpdate = true;
      material.map = map;
    };
    lit(GLOW.top, state.top, .96, wood);
    lit(GLOW.wall, state.splash ? state.top : '#e8e0d5', 1.04, state.splash && wood);
    [['ledWork', state.led, 1.6], ['ledGlass', state.led, 2.4], ['inside', state.led, n ? .85 : .5]].forEach(([k, on, power]) => {
      M[k].emissive.copy(tone);
      M[k].emissiveIntensity = on ? power : 0;
    });
  }

  const BOX = new THREE.BoxGeometry(1, 1, 1);
  const CYL = new THREE.CylinderGeometry(1, 1, 1, 24);
  const PLANE = new THREE.PlaneGeometry(1, 1);
  function box(w, h, d, x, y, z, m, parent) {
    const b = new THREE.Mesh(BOX, m);
    b.scale.set(Math.max(w, .1), Math.max(h, .1), Math.max(d, .1));
    b.position.set(x, y, z);
    b.castShadow = b.receiveShadow = true;
    parent.add(b);
    return b;
  }
  function cyl(r, len, x, y, z, m, parent, axis) {
    const c = new THREE.Mesh(CYL, m);
    c.scale.set(r, len, r);
    if (axis === 'x') c.rotation.z = Math.PI / 2;
    if (axis === 'z') c.rotation.x = Math.PI / 2;
    c.position.set(x, y, z);
    c.castShadow = true;
    parent.add(c);
    return c;
  }

  /* ---------- Camera ---------- */
  const roomGroup = new THREE.Group();
  scene.add(roomGroup);
  function buildRoom() {
    roomGroup.clear();
    const { a: A, b: B, h: H } = state;
    const plane = (w, h, x, y, z, rx, ry, m) => {
      const p = new THREE.Mesh(PLANE, m);
      p.scale.set(w, h, 1);
      p.rotation.set(rx, ry, 0);
      p.position.set(x, y, z);
      p.receiveShadow = m !== M.outer;
      roomGroup.add(p);
    };
    plane(5000, 5000, 0, -.5, 0, -Math.PI / 2, 0, M.outer);
    plane(A, B, 0, 0, B / 2, -Math.PI / 2, 0, M.floor);
    M.floor.map.repeat.set(A / 110, B / 220);
    plane(A, H, 0, H / 2, 0, 0, 0, M.room);
    box(A, 7, 1, 0, 3.5, .5, M.skirting, roomGroup);
    if (walls().includes('l')) { plane(B, H, -A / 2, H / 2, B / 2, 0, Math.PI / 2, M.room); box(1, 7, B, -A / 2 + .5, 3.5, B / 2, M.skirting, roomGroup); }
    if (walls().includes('r')) { plane(B, H, A / 2, H / 2, B / 2, 0, -Math.PI / 2, M.room); box(1, 7, B, A / 2 - .5, 3.5, B / 2, M.skirting, roomGroup); }
  }

  /* ---------- Corpurile 3D ----------
     Local: x = 0…lățime (stânga → dreapta), z = 0…adâncime, fața spre +z */
  const applyMover = m => { const u = m.userData; if (u.axis === 'z') m.position.z = u.cur; else m.rotation[u.axis] = u.cur;
    // ușa deschisă se retrage spre interiorul corpului ei, ca să nu atingă fronturile vecine
    if (u.dx || u.dz) { const k = Math.abs(Math.sin(u.cur)); m.position.x = u.x + u.dx * k; m.position.z = u.z + u.dz * k; }
  };
  let buildOpen = false; // corpul construit acum este deschis?
  const HANDLE_OUT = { bar: 2.5, black: 2.5, knob: 2.8, profile: 1.1, push: 0 }; // cât iese mânerul din front, cm

  // Front riflat: profil ondulat de 1 × 1 × 1, scalat la mărimea frontului
  const ribCache = {};
  function ribGeometry(n) {
    if (ribCache[n]) return ribCache[n];
    const p = new THREE.Shape();
    p.moveTo(-.5, 0);
    for (let i = 0; i < n; i++) [[.12, .45], [.3, 1], [.7, 1], [.88, .45]].forEach(k => p.lineTo((i + k[0]) / n - .5, -k[1]));
    p.lineTo(.5, 0);
    p.lineTo(-.5, 0);
    const g = new THREE.ExtrudeGeometry(p, { depth: 1, bevelEnabled: false });
    g.rotateX(-Math.PI / 2);          // înălțimea devine y, relieful devine z
    g.translate(0, -.5, -.5);
    const pos = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) + .5, pos.getY(i) + .5);
    return (ribCache[n] = g);
  }
  function face(w, h, material, parent) {
    if (state.front === 'rib') {
      const f = new THREE.Mesh(ribGeometry(Math.max(3, Math.round(w / 3))), material);
      f.scale.set(w, h, T);
      f.castShadow = f.receiveShadow = true;
      parent.add(f);
    } else if (state.front === 'shaker' && w > 20 && h > 15) {
      const r = 5.5;
      box(w, h, 1, 0, 0, -.4, material, parent);
      [[w, r, 0, (h - r) / 2], [w, r, 0, (r - h) / 2], [r, h - 2 * r, (w - r) / 2, 0], [r, h - 2 * r, (r - w) / 2, 0]].forEach(k => box(k[0], k[1], T, k[2], k[3], 0, material, parent));
    } else box(w, h, T, 0, 0, 0, material, parent);
  }

  // Un corp cu fronturi. o: { w, d, y0, y1, spec, mat, hl (jos / wall / tall), shelves, inner, bare }
  function unit(parent, movers, o) {
    const g = new THREE.Group(), W = o.w, bz = o.d - 2, inner = o.inner || M.body;
    parent.add(g);

    function handle(p, w, h, side) { // coordonate relative la centrul frontului
      const kind = state.handle, flat = side === 'top' || side === 'bottom', dir = side === 'top' ? 1 : -1;
      if (kind === 'push' || (kind === 'profile' && o.hl === 'wall')) return; // corpurile suspendate nu primesc profil
      if (kind === 'profile') {
        if (flat) box(w, 1.6, 1.4, 0, dir * (h / 2 - .8), 1.2, M.dark, p);
        else box(1.6, h, 1.4, side * (w / 2 - .8), 0, 1.2, M.dark, p);
        return;
      }
      const m = kind === 'black' ? M.dark : M.steel;
      const len = Math.min(24, (flat ? w : h) * .5);
      const y = flat ? dir * (h / 2 - 4) : o.hl === 'base' ? h / 2 - len / 2 - 5 : o.hl === 'wall' ? -h / 2 + len / 2 + 5 : 0;
      const x = flat ? 0 : side * (w / 2 - 4);
      if (kind === 'knob') { const ky = flat ? y : o.hl === 'base' ? h / 2 - 7 : o.hl === 'wall' ? -h / 2 + 7 : 0; cyl(.7, 2, x, ky, 1.8, m, p, 'z'); cyl(1.6, 1.2, x, ky, 3, m, p, 'z'); return; }
      if (flat) box(len, 1.2, 1.4, 0, y, 2.6, m, p); else box(1.2, len, 1.4, x, y, 2.6, m, p);
    }
    function mover(x, y, z, axis, open, into = g) {
      const p = new THREE.Group(), rest = axis === 'z' ? z : 0, to = axis === 'z' ? z + open : open;
      p.position.set(x, y, z);
      p.userData = { axis, rest, open: to, cur: buildOpen ? to : rest };
      applyMover(p);
      movers.push(p);
      into.add(p);
      return p;
    }
    function door(x0, x1, ya, yb, hingeLeft, glass) {
      const w = x1 - x0 - .4, h = yb - ya - .4, s = hingeLeft ? 1 : -1;
      const p = mover(hingeLeft ? x0 + .2 : x1 - .2, (ya + yb) / 2, bz, 'y', -s * Math.PI / 2);
      if (o.corner) Object.assign(p.userData, { x: p.position.x, z: bz, dx: 0, dz: 2.3 });
      else Object.assign(p.userData, { x: p.position.x, z: bz, dx: s * (1.9 + (o.hl === 'wall' && state.handle === 'profile' ? 0 : HANDLE_OUT[state.handle])), dz: 0 });
      applyMover(p);
      const f = new THREE.Group();
      f.position.set(s * w / 2, 0, 1);
      p.add(f);
      if (glass) {
        const frame = glass === 'smoke' ? M.alu : o.mat, r = glass === 'smoke' ? 2 : 5;
        const pane = box(w - r, h - r, .5, 0, 0, 0, glass === 'smoke' ? M.smoke : M.glass, f);
        pane.castShadow = false;
        [[w, r, 0, (h - r) / 2], [w, r, 0, (r - h) / 2], [r, h, (w - r) / 2, 0], [r, h, (r - w) / 2, 0]].forEach(k => box(k[0], k[1], T, k[2], k[3], 0, frame, f));
      } else face(w, h, o.mat, f);
      handle(f, w, h, state.handle === 'profile' && o.hl === 'base' ? 'top' : s); // jos profilul este orizontal, la coloane vertical
    }
    const pair = (ya, yb, glass) => { door(0, W / 2, ya, yb, true, glass); door(W / 2, W, ya, yb, false, glass); };
    function flap(p, h) { // front agățat de marginea de sus
      const f = new THREE.Group();
      f.position.y = -h / 2;
      p.add(f);
      face(W - .4, h - .3, o.mat, f);
      return f;
    }
    function drawer(ya, yb, reach) { // reach: cât se deschide, 0…1
      const w = W - .4, h = yb - ya - .4, dl = o.d - 10, bh = Math.max(6, h * .6);
      const p = mover(W / 2, (ya + yb) / 2, bz + 1, 'z', Math.min(36, dl) * reach);
      face(w, h, o.mat, p);
      box(W - 2 * T - 2, 1, dl, 0, -h / 2 + 3, -dl / 2 - 1, M.box, p);
      [-1, 1].forEach(s => box(1.2, bh, dl, s * (W / 2 - T - 1.6), -h / 2 + 3 + bh / 2, -dl / 2 - 1, M.box, p));
      box(W - 2 * T - 2, bh, 1.2, 0, -h / 2 + 3 + bh / 2, -dl - 1, M.box, p);
      handle(p, w, h, 'top');
    }
    function appliance(ya, yb, micro) {
      const h = yb - ya;
      box(W - 2 * T, h - 1, bz - 4, W / 2, ya + h / 2, bz / 2, M.dark, g);
      box(W - .6, h - .6, 2.4, W / 2, ya + h / 2, bz + 1, M.steel, g);
      if (micro) {
        box(W - 19, h - 6, .5, W / 2 - 7, ya + h / 2, bz + 2.4, M.black, g);
        box(10, h - 6, .5, W - 8.5, ya + h / 2, bz + 2.4, M.dark, g);
        cyl(.7, h - 10, W - 17, ya + h / 2, bz + 4.5, M.steel, g);
        return;
      }
      box(W - 5, h - 13, .5, W / 2, ya + (h - 13) / 2 + 2.5, bz + 2.4, M.black, g);
      box(W - 5, 7, .5, W / 2, yb - 5, bz + 2.4, M.dark, g);
      cyl(.8, W - 16, W / 2, yb - 11.5, bz + 5, M.steel, g, 'x');
    }

    // corpul
    const H = o.y1 - o.y0, cy = (o.y0 + o.y1) / 2;
    [T / 2, W - T / 2].forEach(x => box(T, H, bz, x, cy, bz / 2, o.mat, g));
    [o.y0 + T / 2, o.y1 - T / 2].forEach(y => box(W - 2 * T, T, bz, W / 2, y, bz / 2, o.open ? o.mat : inner, g));
    box(W - 2 * T, H - 2 * T, .8, W / 2, cy, .6, o.open ? o.mat : inner, g);
    for (let k = 1; k <= (o.shelves || 0); k++) {
      const y = o.y0 + H * k / (o.shelves + 1);
      if (o.led) { const p = box(W - 2 * T, .8, bz - 5, W / 2, y, (bz - 5) / 2 + 1, M.glass, g); p.castShadow = false; }
      else box(W - 2 * T, T, bz - 4, W / 2, y, (bz - 4) / 2, o.open ? o.mat : inner, g);
    }
    if (o.led) [T + .9, W - T - .9].forEach(x => { box(1.8, H - 2 * T, 1.8, x, cy, 2, M.ledGlass, g).castShadow = false; });

    // fronturile, de sus în jos
    const spec = o.spec || [], fixed = spec.reduce((a, f) => a + (f[1] >= 1 ? f[1] : f[1] * H), 0), auto = spec.filter(f => !f[1]).length;
    // sertarele se deschid în scară: cel de sus cel mai puțin, cel de jos complet
    const drawers = spec.filter(f => f[0] === 's').length;
    let y = o.y1, nth = 0;
    spec.forEach(([kind, size]) => {
      const h = size >= 1 ? size : size ? size * H : (H - fixed) / auto, ya = y - h, yb = y;
      y = ya;
      if (kind === 'd') door(0, W, ya, yb, o.hinge !== 'right');
      if (kind === 'dd') pair(ya, yb);
      if (kind === 'g' || kind === 'G') { const k = kind === 'G' ? 'smoke' : 'clear'; if (W > 60) pair(ya, yb, k); else door(0, W, ya, yb, true, k); }
      if (kind === 's') drawer(ya, yb, 1 - (drawers - ++nth) / 6); // 24, 30, 36 cm
      if (kind === 'o' || kind === 'm') appliance(ya, yb, kind === 'm');
      if (kind === 'p') { const f = new THREE.Group(); f.position.set(W / 2, (ya + yb) / 2, bz + 1); g.add(f); face(W - .4, h - .4, o.mat, f); }
      if (kind === 'f') handle(flap(mover(W / 2, yb - .2, bz + 1, 'x', -1.45), h - .2), W - .4, h, 'bottom');
      if (kind === 'ff') {
        const top = mover(W / 2, yb - .2, bz + 1, 'x', -Math.PI / 2);
        flap(top, h / 2);
        handle(flap(mover(0, -h / 2, 0, 'x', 1.3, top), h / 2), W - .4, h / 2, 'bottom');
      }
      if (kind === 'w') { // mașina de vase, ușa coboară
        const p = mover(W / 2, ya, bz + 1, 'x', 1.35), f = new THREE.Group();
        f.position.y = h / 2;
        p.add(f);
        face(W - .4, h - .4, o.mat, f);
        handle(f, W - .4, h, 'top');
      }
    });
    return g;
  }

  function hobTop(g, W, z) {
    box(W - 4, .8, 50, W / 2, BASE_H + .4, z, M.black, g);
    [[.3, -.2, 8], [.7, -.2, 6.5], [.3, .2, 6.5], [.7, .2, 8]].forEach(r => cyl(r[2], .2, W * r[0], BASE_H + .9, z + 60 * r[1], M.dark, g));
  }
  function sinkTop(g, W, D) {
    const sw = Math.min(W - 10, 56);
    box(sw, .7, 42, W / 2, BASE_H + .3, D / 2 + 3, M.steel, g);
    box(sw - 5, .5, 36, W / 2, BASE_H + .6, D / 2 + 3, M.dark, g);
    cyl(1.4, 28, W / 2, BASE_H + 14, 9, M.steel, g);
    cyl(1.1, 19, W / 2, BASE_H + 28, 18, M.steel, g, 'z');
    cyl(1.1, 5, W / 2, BASE_H + 26, 27, M.steel, g);
  }
  function stool(g, x, z) {
    cyl(17, 4, x, 66, z, M.base, g);
    cyl(2, 62, x, 33, z, M.dark, g);
    cyl(19, 2, x, 1, z, M.dark, g);
    cyl(11, 1.2, x, 24, z, M.dark, g);
  }

  function buildModule(m) {
    const g = new THREE.Group(), def = TYPES[m.t], movers = [], hits = [];
    const W = m.w, D = depthOf(m), [y0, y1] = span(m), top = BASE_H - TOP;
    const material = def.level === 'wall' ? M.wall : M.base;
    buildOpen = ui.open.has(m.id);
    g.userData = { id: m.id, movers, hits };
    const hit = (w, d, x, z) => {
      const h = new THREE.Mesh(BOX, HIT);
      h.scale.set(w, y1 - y0, d);
      h.position.set(x + w / 2, (y0 + y1) / 2, z + d / 2);
      h.userData.id = m.id;
      g.add(h);
      hits.push(h);
    };
    const low = def.level === 'base' || def.level === 'tall';
    const common = { mat: material, hl: def.level === 'tall' ? 'tall' : def.level, shelves: def.shelves, open: def.open };

    if (def.cornerL) {
      // construit pentru colțul din stânga; pentru dreapta se oglindește
      const k = new THREE.Group(), a = W - D, base = def.level === 'base';
      if (cornerSide(m) === 'r') { k.scale.x = -1; k.position.x = W; }
      g.add(k);
      const ya = base ? PLINTH : y0, yb = base ? top : y1, u = { ...common, w: a, d: D, y0: ya, y1: yb, spec: [['d', 0]], shelves: 1, corner: true };
      unit(k, movers, { ...u, hinge: 'right' }).position.x = D;
      const side = unit(k, movers, u);
      side.rotation.y = Math.PI / 2;
      side.position.z = W;
      box(D - 2, yb - ya, D - 2, (D - 2) / 2, (ya + yb) / 2, (D - 2) / 2, M.body, k);
      if (base) {
        box(a + 7, PLINTH, 2, D + a / 2 - 3.5, PLINTH / 2, D - 7, M.plinth, k);
        box(2, PLINTH, a + 7, D - 7, PLINTH / 2, D + a / 2 - 3.5, M.plinth, k);
        box(W, TOP, D, W / 2, BASE_H - TOP / 2, D / 2, M.top, k);
        box(D, TOP, a, D / 2, BASE_H - TOP / 2, D + a / 2, M.top, k);
      } else {
        box(W - 8, .6, 1.4, W / 2, y0 - .3, 8, M.ledWork, k).castShadow = false;
        box(1.4, .6, W - 12, 8, y0 - .3, W / 2 + 4, M.ledWork, k).castShadow = false;
      }
      hit(W, D + 2, 0, 0);
      const h2 = cornerSide(m) === 'r' ? W - D - 2 : 0;
      hit(D + 2, a, h2, D);
    } else if (def.level === 'island') {
      const over = def.seats ? 30 : 0, back = def.back ? 32 : 0, fall = def.fall ? TOP : 0;
      const body = D - over - back, n = def.units.length, uw = (W - 2 * fall) / n;
      // fronturile spre +z, scaunele spre spate (−z)
      def.units.forEach((k, i) => {
        const o = { ...common, hl: 'base', w: uw, d: body, y0: PLINTH, y1: top, shelves: k[0] === 's' ? 0 : k === 'open' ? 2 : 1, open: k === 'open' };
        o.spec = k === 'open' ? [] : k[0] === 's' ? (k === 'sss' ? [['s', .25], ['s', .25], ['s', .5]] : [['s', .5], ['s', .5]]) : [['dd', 0]];
        unit(g, movers, o).position.set(fall + i * uw, 0, over + back);
      });
      if (back) for (let i = 0; i < n; i++) {
        const b = unit(g, movers, { ...common, hl: 'base', w: uw, d: back, y0: PLINTH, y1: top, shelves: 1, spec: [['dd', 0]] });
        b.rotation.y = Math.PI;
        b.position.set(fall + (i + 1) * uw, 0, back);
      } else box(W - 2 * fall, top - PLINTH, T, W / 2, (top + PLINTH) / 2, over - T / 2 + .2, M.base, g);
      box(W - 2 * fall - 6, PLINTH, body + back - 12, W / 2, PLINTH / 2, over + (body + back) / 2, M.plinth, g);
      box(W, TOP, D, W / 2, BASE_H - TOP / 2, D / 2, M.top, g);
      if (fall) [TOP / 2, W - TOP / 2].forEach(x => box(TOP, top, D, x, top / 2, D / 2, M.top, g));
      if (def.seats) [.3, .7].forEach(k => stool(g, W * k, 4));
      hit(W, D, 0, 0);
    } else if (m.t === 'whood') {
      box(W - 1, 5, 48, W / 2, y0 + 10, 24, M.steel, g);
      box(W - 8, .5, 40, W / 2, y0 + 7.3, 24, M.dark, g);
      box(26, Math.max(20, state.h - y0 - 13), 24, W / 2, (state.h + y0 + 13) / 2, 12, M.steel, g);
      hit(W, D, 0, 0);
    } else if (m.t === 'ffridge') {
      const h = Math.min(y1, 190), split = h * .36;
      box(W - 2, h - 3, D - 5, W / 2, h / 2 + 1.5, (D - 5) / 2 + 1, M.steel, g);
      [[3, split], [split, h]].forEach(r => {
        box(W - 2, r[1] - r[0] - .8, 4, W / 2, (r[0] + r[1]) / 2, D - 2, M.steel, g);
        box(1.6, Math.min(34, (r[1] - r[0]) * .5), 2, 7, r[0] === 3 ? r[1] - 22 : r[0] + 24, D + 1.4, M.dark, g);
      });
      hit(W, D + 2, 0, 0);
    } else {
      const ya = low ? PLINTH : y0, yb = def.level === 'base' ? top : y1;
      const o = { ...common, w: W, d: D, y0: ya, y1: yb, spec: def.front, inner: def.glass ? M.inside : null, led: def.glass };
      if (m.t === 'corner') {
        // ușa stă în partea dinspre cameră, restul intră sub blatul vecin
        const nearStart = m.u + W / 2 < wallLen(m.wall) / 2, hiddenLeft = WALLS[m.wall].sign > 0 ? nearStart : !nearStart;
        const blind = W - 45;
        unit(g, movers, { ...o, w: 45, spec: [['d', 0]], shelves: 1, hinge: hiddenLeft ? 'right' : 'left' }).position.x = hiddenLeft ? blind : 0;
        unit(g, movers, { ...o, w: blind, spec: [['p', 0]], shelves: 0 }).position.x = hiddenLeft ? 0 : 45;
      } else unit(g, movers, o);
      if (low) box(W, PLINTH, 2, W / 2, PLINTH / 2, D - 7, M.plinth, g);
      if (def.level === 'base') box(W, TOP, D, W / 2, BASE_H - TOP / 2, D / 2, M.top, g);
      if (def.hob) hobTop(g, W, D / 2);
      if (def.sink) sinkTop(g, W, D);
      if (m.t === 'dish') box(W - 5, yb - ya - 5, D - 8, W / 2, (ya + yb) / 2, (D - 8) / 2 + 2, M.steel, g);
      if (def.cold) box(W - 2 * T, yb - ya - 4, D - 8, W / 2, (ya + yb) / 2, (D - 8) / 2, M.skirting, g);
      if (def.rack) [.18, .55].forEach(k => {
        const y = y0 + state.wh * k;
        [6, 14, 22, 29].forEach(z => cyl(.35, W - 2 * T, W / 2, y, z, M.steel, g, 'x'));
        for (let x = 8; x < W - 6; x += 5) box(.4, k < .3 ? 9 : 5, .4, x, y + 3, 14, M.steel, g);
      });
      if (def.hood) { box(W - 6, 2.5, D - 5, W / 2, y0 - 1.2, D / 2, M.steel, g); box(W - 14, .4, D - 14, W / 2, y0 - 2.6, D / 2, M.dark, g); }
      else if (def.level === 'wall') box(W - 3, .6, 1.4, W / 2, y0 - .3, 8, M.ledWork, g).castShadow = false;
      hit(W, D + 2, 0, 0);
    }
    return g;
  }
  const HIT = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });

  function placeGroup(g, m) {
    redraw();
    const hw = state.a / 2;
    if (m.wall === 'o') {
      g.rotation.y = m.f ? Math.PI : 0;
      g.position.set(m.f ? m.u + m.w - hw : m.u - hw, 0, m.f ? m.v + depthOf(m) : m.v);
    } else if (m.wall === 'a') { g.position.set(m.u - hw, 0, 0); g.rotation.y = 0; }
    else if (m.wall === 'l') { g.position.set(-hw, 0, m.u + m.w); g.rotation.y = Math.PI / 2; }
    else { g.position.set(hw, 0, m.u); g.rotation.y = -Math.PI / 2; }
  }

  // Contrablatul și lumina LED, calculate din corpurile de pe fiecare perete
  const extras = new THREE.Group();
  scene.add(extras);
  function buildExtras() {
    extras.clear();
    const runs = lv => state.mods.filter(m => TYPES[m.t].level === lv).flatMap(arms);
    const base = runs('base'), upper = runs('wall');
    const along = r => { const g = new THREE.Group(); placeGroup(g, { wall: r.wall, u: r.u0, w: r.u1 - r.u0 }); extras.add(g); return g; };
    // zona de lucru: peretele de deasupra blaturilor, cu tot cu colț
    const zone = base.slice(), taken = w => base.some(r => r.wall === w && r.u0 < 60);
    // colțul: blatul de pe un perete atinge și peretele vecin
    [['l', r => r.u0 < 1], ['r', r => r.u1 > state.a - 1]].forEach(([w, end]) => {
      if (!walls().includes(w)) return;
      const back = base.some(r => r.wall === 'a' && end(r));
      if (!taken(w) && back) zone.push({ wall: w, u0: 0, u1: 60 });
      const u = w === 'l' ? 0 : state.a - 60;
      if (base.some(r => r.wall === w && r.u0 < 1) && !back) zone.push({ wall: 'a', u0: u, u1: u + 60 });
    });
    // porțiuni unite, ca lumina și contrablatul să nu aibă îmbinări între corpuri
    const merge = list => walls().flatMap(wall => {
      const out = [];
      list.filter(r => r.wall === wall && r.u1 > r.u0).sort((x, y) => x.u0 - y.u0).forEach(r => {
        const last = out[out.length - 1];
        if (last && r.u0 <= last.u1 + 1) last.u1 = Math.max(last.u1, r.u1);
        else out.push({ wall, u0: r.u0, u1: r.u1 });
      });
      return out;
    });
    if (state.splash) merge(zone).forEach(r => { const w = r.u1 - r.u0; box(w, WALL_Y - BASE_H, 1.2, w / 2, (WALL_Y + BASE_H) / 2, .6, M.top, along(r)); });
    if (!state.led || !hasWorkLed()) return;
    const glow = (r, material, h, y, z, flat) => {
      const p = new THREE.Mesh(PLANE, material), w = r.u1 - r.u0;
      p.scale.set(w, h, 1);
      p.position.set(w / 2, y, z);
      if (flat) p.rotation.x = -Math.PI / 2;
      along(r).add(p);
    };
    merge(zone.concat(upper)).forEach(r => glow(r, GLOW.wall, WALL_Y - BASE_H, (WALL_Y + BASE_H) / 2, 2.4));
    // pătratul din colț aparține blatului de pe peretele din spate
    const cornerTaken = w => base.some(r => r.wall === 'a' && (w === 'l' ? r.u0 < 60 : r.u1 > state.a - 60));
    merge(base.map(r => (r.wall !== 'a' && cornerTaken(r.wall) ? { ...r, u0: Math.max(60, r.u0) } : r)))
      .forEach(r => glow(r, GLOW.top, DEPTH.base - 1.5, BASE_H + .3, DEPTH.base / 2 + .7, true));
  }

  /* ---------- Cote: lățimea corpurilor și lungimea totală, deasupra mobilei ---------- */
  const dims = new THREE.Group();
  scene.add(dims);
  const LINE = { day: new THREE.MeshBasicMaterial({ color: lin('#3a2f27'), toneMapped: false }), night: new THREE.MeshBasicMaterial({ color: lin('#f1e9de'), toneMapped: false }) };
  const labels = {};
  let labelH = 12; // înălțimea etichetelor, cm; fitCamera o alege ca cifrele să se citească pe orice ecran
  function dimLabel(text, strong) {
    const id = text + (strong ? '!' : '');
    if (!labels[id]) {
      const c = document.createElement('canvas'), x = c.getContext('2d'), font = '700 60px Manrope, Arial, sans-serif';
      x.font = font;
      c.width = Math.ceil(x.measureText(text).width) + 24; c.height = 72;
      x.fillStyle = strong ? '#c3b8a9' : '#1c1815';
      x.fillRect(0, 0, c.width, 72);
      x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillStyle = strong ? '#1c1815' : '#f1e9de';
      x.fillText(text, c.width / 2, 39);
      const map = new THREE.CanvasTexture(c);
      map.encoding = THREE.sRGBEncoding;
      map.minFilter = THREE.LinearFilter;
      labels[id] = { material: new THREE.SpriteMaterial({ map, toneMapped: false, depthTest: false }), ratio: c.width / 72 };
    }
    const s = new THREE.Sprite(labels[id].material), h = strong ? labelH * 1.15 : labelH;
    s.renderOrder = 5;
    s.scale.set(h * labels[id].ratio, h, 1);
    return s;
  }
  // Întinderea mobilei lipite de un perete, cu tot cu corpurile din colț care stau pe peretele vecin
  function runLength(w) {
    if (!state.mods.some(m => arms(m).some(r => r.wall === w))) return null;
    const on = state.mods.filter(m => !isIsland(m)).flatMap(rects).filter(k => (w === 'a' ? k[2] : w === 'l' ? k[0] : state.a - k[1]) < 1);
    const i = w === 'a' ? 0 : 2;
    return [Math.min(...on.map(k => k[i])), Math.max(...on.map(k => k[i + 1]))];
  }
  function buildDims() {
    dims.clear();
    redraw();
    const line = state.night ? LINE.night : LINE.day, above = ui.view === 'top';
    const bar = (g, w, h, x, y, z) => { const b = new THREE.Mesh(BOX, line); b.scale.set(w, h, .5); b.position.set(x, y, z); g.add(b); };
    const chain = (g, list, row, strong, side) => {
      // privit de sus, rândurile stau unul după altul în spatele peretelui
      const gap = labelH * 1.4, y = tallH() + 4 + labelH * .7 + (above ? 0 : row * gap);
      const z = above ? -labelH - row * gap - (strong && side ? labelH * 2.4 : 0) : 3;
      list.forEach(([x0, x1]) => {
        bar(g, x1 - x0, .6, (x0 + x1) / 2, y, z);
        [x0, x1].forEach(x => { const b = new THREE.Mesh(BOX, line); b.scale.set(.6, above ? .6 : 7, above ? 7 : .6); b.position.set(x, y, z); g.add(b); });
        const s = dimLabel(strong ? `Total ${Math.round(x1 - x0)} cm` : String(Math.round(x1 - x0)), strong);
        s.position.set((x0 + x1) / 2, y, z + 1.5);
        g.add(s);
      });
    };
    walls().forEach(w => {
      const total = runLength(w);
      if (!total) return;
      const g = new THREE.Group(), len = wallLen(w);
      placeGroup(g, { wall: w, u: 0, w: len });
      dims.add(g);
      const local = (a, b) => (w === 'l' ? [len - b, len - a] : [a, b]);
      const runs = lv => state.mods.filter(m => lv.includes(TYPES[m.t].level)).flatMap(arms).filter(r => r.wall === w).map(r => local(r.u0, r.u1));
      // coloanele se trec în rândul de sus; fără suspendate ajunge un singur rând
      const split = runs(['wall']).length > 0;
      const rows = (split ? [runs(['base']), runs(['wall', 'tall'])] : [runs(['base', 'tall'])]).filter(k => k.length);
      rows.forEach((k, i) => chain(g, k, i, false, w !== 'a'));
      chain(g, [local(...total)], rows.length, true, w !== 'a');
    });
    const isl = state.mods.find(isIsland);
    if (isl) {
      const s = dimLabel(String(isl.w));
      s.position.set(isl.u + isl.w / 2 - state.a / 2, BASE_H + 4 + labelH, isl.v + depthOf(isl) / 2);
      dims.add(s);
    }
  }

  const kitchen = new THREE.Group();
  scene.add(kitchen);
  const outline = new THREE.LineSegments(new THREE.EdgesGeometry(BOX), new THREE.LineBasicMaterial({ color: lin('#1f7a68') }));
  let groups = {};
  function rebuild() {
    kitchen.clear();
    groups = {};
    paint(M.base, state.c, PALETTE);
    paint(M.wall, state.cw, PALETTE);
    paint(M.top, state.top, TOPS);
    paint(M.plinth, state.plinth === 'front' ? state.c : state.plinth === 'alu' ? '#b9bcbe' : '#2b2724', PALETTE);
    M.plinth.metalness = state.plinth === 'alu' ? .6 : 0;
    buildRoom();
    state.mods.forEach(m => {
      const g = groups[m.id] = buildModule(m);
      placeGroup(g, m);
      kitchen.add(g);
    });
    buildExtras();
    buildDims();
    setLights();
    updateOutline();
  }
  function updateOutline() {
    redraw();
    if (outline.parent) outline.parent.remove(outline);
    const g = groups[ui.sel];
    if (!g) return;
    const m = selected(), [y0, y1] = span(m), d = TYPES[m.t].cornerL ? m.w : depthOf(m) + 1;
    outline.position.set(m.w / 2, (y0 + y1) / 2, d / 2);
    outline.scale.set(m.w + 1, y1 - y0 + 1, d + 1);
    g.add(outline);
  }

  /* ---------- Vedere ---------- */
  let panelSpace = 0;
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    panelSpace = window.matchMedia('(min-width: 981px)').matches ? Math.min(panel.offsetWidth + 48, w * .5) : 0;
    camera.aspect = w / h;
    if (panelSpace) camera.setViewOffset(w, h, panelSpace / 2, 0, w, h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    redraw();
  }
  const home = { target: new THREE.Vector3(), dist: 1 };
  function fitCamera() {
    redraw();
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const aspect = (stage.clientWidth - panelSpace) / stage.clientHeight;
    const dist = Math.max(Math.max(state.h, tallH() + 60) * 1.3 / 2 / t, (state.a + state.b * .35) * 1.12 / 2 / t / aspect) + state.b * .45;
    const az = { i: .3, l: .42, r: -.42, u: 0 }[state.shape];
    labelH = clamp(13 / (stage.clientHeight / (2 * t * dist)), 10, 24);
    buildDims();
    const flat = ui.view === 'front', above = ui.view === 'top';
    controls.target.set(0, state.h * .42, state.b * .3);
    controls.minDistance = dist * .15;
    controls.maxDistance = dist * 1.7;
    if (above) camera.position.set(0, state.h * .42 + dist * 1.15, state.b * .3 + dist * .02);
    else if (flat) camera.position.set(0, state.h * .45, state.b * .3 + dist);
    else camera.position.set(Math.sin(az) * dist, state.h * .42 + dist * .24, state.b * .3 + Math.cos(az) * dist);
    home.target.copy(controls.target);
    home.dist = camera.position.distanceTo(controls.target);
    controls.update();
  }
  // Apropiere instant spre punctul (nx, ny) de sub cursor; la depărtare vederea revine spre centru
  const zoomRay = new THREE.Raycaster(), zoomPlane = new THREE.Plane(), zoomHit = new THREE.Vector3();
  function zoom(f, nx, ny) {
    const target = controls.target, off = camera.position.clone().sub(target), len = off.length();
    const to = clamp(len * f, controls.minDistance, controls.maxDistance);
    if (to < len && nx !== undefined) {
      zoomRay.setFromCamera({ x: nx, y: ny }, camera);
      zoomPlane.setFromNormalAndCoplanarPoint(off.clone().normalize(), target);
      if (zoomRay.ray.intersectPlane(zoomPlane, zoomHit)) {
        target.lerp(zoomHit, 1 - to / len);
        target.set(clamp(target.x, -state.a / 2, state.a / 2), clamp(target.y, 0, state.h), clamp(target.z, 0, state.b));
      }
    } else if (to > len) target.lerp(home.target, home.dist > len ? Math.min(1, (to - len) / (home.dist - len)) : 1);
    camera.position.copy(target).add(off.setLength(to));
  }
  // Două degete pe touchpad (Mac și Windows) sau rotița mouse-ului. Pasul urmează mișcarea degetelor,
  // nu un pas fix pe eveniment. „Ciupirea” ajunge ca wheel + ctrlKey, iar în Safari ca gesturechange.
  const pointer = e => {
    const r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1];
  };
  stage.addEventListener('wheel', e => {
    e.preventDefault();
    e.stopPropagation(); // OrbitControls are zoom cu pas fix
    const px = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
    zoom(Math.exp(e.ctrlKey ? clamp(px, -25, 25) * .011 : clamp(px, -150, 150) * .0018), ...pointer(e));
  }, { passive: false, capture: true });
  if (!('ontouchstart' in window)) {
    let scale = 1;
    stage.addEventListener('gesturestart', e => { e.preventDefault(); scale = e.scale; });
    stage.addEventListener('gesturechange', e => { e.preventDefault(); zoom(scale / e.scale, ...pointer(e)); scale = e.scale; });
    stage.addEventListener('gestureend', e => e.preventDefault());
  }

  // Scena se redesenează doar când se schimbă ceva; umbrele, doar când se mișcă mobila
  let dirty = true;
  renderer.shadowMap.autoUpdate = false;
  function redraw() { dirty = true; }
  function loop() {
    requestAnimationFrame(loop);
    Object.values(groups).forEach(g => g.userData.movers.forEach(p => {
      const u = p.userData, target = ui.open.has(g.userData.id) ? u.open : u.rest;
      if (Math.abs(target - u.cur) > .001) { u.cur += (target - u.cur) * .14; applyMover(p); dirty = true; }
    }));
    const moved = controls.update();
    if (!dirty && !moved) return;
    if (dirty) renderer.shadowMap.needsUpdate = true;
    dirty = false;
    renderer.render(scene, camera);
  }

  /* =======================================================
     MODIFICĂRI + ANULARE
     ======================================================= */
  const history_ = [];
  const snapshot = () => JSON.stringify(state);
  function remember(s) { history_.push(s); if (history_.length > 60) history_.shift(); }
  function mutate(fn) {
    const before = snapshot();
    fn();
    if (snapshot() !== before) remember(before);
    refresh();
  }
  function refresh() {
    if (!selected()) ui.sel = 0;
    ui.open.forEach(id => { if (!byId(id)) ui.open.delete(id); });
    rebuild();
    render();
  }
  function undo() {
    if (!history_.length) return;
    const wasRoom = [state.a, state.b, state.h, state.shape].join();
    Object.assign(state, JSON.parse(history_.pop()));
    refresh();
    if (wasRoom !== [state.a, state.b, state.h, state.shape].join()) fitCamera();
  }
  function lostNote(n) { if (n) toast(n === 1 ? 'Un corp nu mai încăpea și a fost scos' : `${n} corpuri nu mai încăpeau și au fost scoase`); }

  function add(t) {
    if (state.mods.length >= 60) { toast('Ai ajuns la numărul maxim de corpuri'); return null; }
    const cur = selected(), def = TYPES[t];
    if (def.level === 'island') return addIsland(t);
    const order = def.cornerL ? ['a'] : [...new Set([cur && cur.wall !== 'o' ? cur.wall : 'a', ...walls()])];
    // lățimea obișnuită întâi, apoi cele mai înguste
    const widths = [def.def, ...def.widths.filter(w => w < def.def).reverse()];
    for (const w of widths) for (const wall of order) {
      const m = { id: nextId, t, wall, u: 0, w };
      let want = cur && cur.wall === wall ? cur.u + (WALLS[wall].sign > 0 ? cur.w : -w) : 0;
      if (t === 'corner') want = 0;
      const u = nearest(m, wall, want);
      if (u === null) continue;
      m.u = u;
      nextId++;
      mutate(() => { state.mods.push(m); ui.sel = m.id; });
      if (w !== def.def) toast(`A încăput pe lățimea de ${w} cm`);
      return m;
    }
    toast(def.cornerL && state.shape === 'i' ? 'Corpul în L are nevoie de doi pereți: alege forma L sau U' : 'Nu mai este loc pentru acest corp');
    return null;
  }
  function addIsland(t) {
    const def = TYPES[t];
    if (state.mods.some(isIsland)) { toast('Ai deja o insulă. Șterge-o ca să alegi alta'); return null; }
    for (const gap of [90, 75, 60]) for (const w of [def.def, ...def.widths.filter(x => x < def.def).reverse()]) {
      const m = { id: nextId, t, wall: 'o', u: Math.round((state.a - w) / 2), w, v: 155, f: def.seats ? 1 : 0 };
      const p = w <= state.a && islandSpot(m, state.mods, gap);
      if (!p) continue;
      Object.assign(m, p);
      nextId++;
      mutate(() => { state.mods.push(m); ui.sel = m.id; });
      return m;
    }
    toast('Camera este prea mică pentru insulă, cu loc de trecere');
    return null;
  }
  // Schimbă locul corpului cu vecinul lipit de el (dir: în ce sens pe perete). Când una dintre părți
  // este coloană, se mută și corpurile de deasupra sau de dedesubt, ca totul să încapă la loc.
  function swapPlan(m, dir) {
    const fixed = o => !!TYPES[o.t].cornerL || o.t === 'corner', tall = o => TYPES[o.t].level === 'tall';
    if (isIsland(m) || fixed(m)) return null;
    const on = state.mods.filter(o => o.wall === m.wall);
    const row = o => { const x = span(o), y = span(m); return x[0] < y[1] && y[0] < x[1]; };
    const gap = o => (dir > 0 ? o.u - m.u - m.w : m.u - o.u - o.w);
    const next = on.filter(o => o !== m && row(o) && gap(o) >= 0).sort((x, y) => gap(x) - gap(y))[0];
    if (!next || gap(next) > 3) return null;
    const block = seed => {
      const b = { list: [seed], lo: seed.u, hi: seed.u + seed.w };
      for (let grown = tall(m) || tall(next); grown;) {
        grown = false;
        on.forEach(o => {
          if (b.list.includes(o) || o.u >= b.hi || o.u + o.w <= b.lo) return;
          b.list.push(o); b.lo = Math.min(b.lo, o.u); b.hi = Math.max(b.hi, o.u + o.w); grown = true;
        });
      }
      return b;
    };
    const mine = block(m), other = block(next), all = mine.list.concat(other.list);
    if (all.some(fixed) || new Set(all).size < all.length || (dir > 0 ? mine.hi > other.lo : other.hi > mine.lo)) return null;
    const dm = dir > 0 ? other.hi - mine.hi : other.lo - mine.lo, ds = dir > 0 ? mine.lo - other.lo : mine.hi - other.hi;
    const moves = [...mine.list.map(o => [o, o.u + dm]), ...other.list.map(o => [o, o.u + ds])];
    const rest = state.mods.filter(o => !all.includes(o)), moved = moves.map(([o, u]) => ({ ...o, u }));
    if (moved.some((o, i) => clash(o, rest) || clash(o, moved.slice(i + 1)))) return null;
    return { moves, middle: (other.lo + other.hi) / 2 };
  }
  const applySwap = plan => plan.moves.forEach(([o, u]) => { o.u = u; placeGroup(groups[o.id], o); });
  // Cât timp corpul tras trece de mijlocul vecinului, vecinul îi ia locul
  function swapAlong(m, want) {
    for (let i = 0; i < 20; i++) {
      const dir = Math.sign(want - m.u), plan = dir && swapPlan(m, dir);
      if (!plan || !(dir > 0 ? want + m.w > plan.middle : want < plan.middle)) return;
      applySwap(plan);
    }
  }
  function nudge(dir) { // dir: -1 stânga, 1 dreapta, privind peretele din față
    const m = selected();
    if (!m) return;
    const s = dir * WALLS[m.wall].sign;
    const plan = swapPlan(m, s);
    if (plan) { mutate(() => applySwap(plan)); return; }
    const spots = freeSpots(m, m.wall, [m.u + s * 5]).filter(u => (u - m.u) * s > 0).sort((x, y) => (x - y) * s);
    if (!spots.length) { toast('Nu mai este loc în această parte'); return; }
    mutate(() => { m.u = spots[0]; });
  }
  function setWall(wall) {
    const m = selected(), u = nearest(m, wall, m.u);
    if (u === null) { toast('Nu este loc pe acest perete'); return; }
    mutate(() => { m.wall = wall; m.u = u; });
  }
  function setWidth(w) {
    const m = selected(), test = { ...m, w }, u = nearest(test, m.wall, m.u);
    if (u === null || Math.abs(u - m.u) > 60) { toast(`Nu este loc pentru ${w} cm aici`); return; }
    mutate(() => { m.w = w; m.u = u; });
  }
  function duplicate() {
    const m = selected();
    if (!m) return;
    if (isIsland(m)) { toast('Se poate pune o singură insulă'); return; }
    const c = { ...m, id: nextId }, u = nearest(c, m.wall, m.u + (WALLS[m.wall].sign > 0 ? m.w : -m.w));
    if (u === null || state.mods.length >= 60) { toast('Nu mai este loc pe acest perete'); return; }
    c.u = u;
    nextId++;
    mutate(() => { state.mods.push(c); ui.sel = c.id; });
  }
  function remove() { mutate(() => { state.mods = state.mods.filter(m => m.id !== ui.sel); ui.sel = 0; }); }

  /* ---------- Tragere în 3D ---------- */
  const ray = new THREE.Raycaster();
  function aim(e) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 }, camera);
  }
  function floorPoint() { // punctul de sub cursor, la înălțimea blatului insulei
    const o = ray.ray.origin, d = ray.ray.direction, k = (BASE_H - o.y) / d.y;
    return k > 0 && isFinite(k) ? { x: o.x + d.x * k + state.a / 2, z: o.z + d.z * k } : null;
  }
  // Peretele de sub cursor și poziția pe el, măsurată pe planul din fața corpului
  function wallPoint(level, current) {
    const o = ray.ray.origin, d = ray.ray.direction, hw = state.a / 2, dep = DEPTH[level];
    const at = (w, off) => {
      const k = w === 'a' ? (off - o.z) / d.z : w === 'l' ? (off - hw - o.x) / d.x : (hw - off - o.x) / d.x;
      if (!isFinite(k) || k <= 0) return null;
      return { u: w === 'a' ? o.x + d.x * k + hw : o.z + d.z * k, y: o.y + d.y * k };
    };
    const facing = w => (w === 'a' ? d.z < 0 : w === 'l' ? d.x < 0 : d.x > 0);
    const wall = walls().find(w => {
      const p = facing(w) && at(w, 0);
      return p && p.u >= 0 && p.u <= wallLen(w) && p.y >= 0 && p.y <= state.h;
    }) || current;
    const p = wall && at(wall, dep);
    return p ? { wall, u: p.u } : null;
  }
  let drag = null, tap = null, hold = 0;
  function grab(id, pointerId) { // pornește tragerea din punctul țintit de raza curentă
    controls.enabled = false;
    const m = byId(id), isl = isIsland(m), p = isl ? null : wallPoint(TYPES[m.t].level, m.wall), fp = isl && floorPoint();
    drag = { m, before: snapshot(), grab: p && p.wall === m.wall ? p.u - m.u : m.w / 2, wall: m.wall, moved: false, gx: fp ? fp.x - m.u : m.w / 2, gz: fp ? fp.z - m.v : depthOf(m) / 2 };
    canvas.setPointerCapture(pointerId);
  }
  stage.addEventListener('pointerdown', e => {
    clearTimeout(hold);
    if (!e.isPrimary) { // al doilea deget: gata cu tragerea, începe zoomul
      const d = drag;
      tap = drag = null;
      controls.enabled = true;
      extras.visible = dims.visible = true;
      if (d && d.moved) { if (snapshot() !== d.before) remember(d.before); refresh(); }
      return;
    }
    if (e.target !== canvas || e.button) return;
    aim(e);
    const hit = ray.intersectObjects(Object.values(groups).flatMap(g => g.userData.hits))[0];
    const id = hit ? hit.object.userData.id : 0;
    tap = { x: e.clientX, y: e.clientY, id };
    if (!id) return;
    // cu mouse-ul se trage direct; pe ecran tactil, corpul selectat sau cel ținut apăsat (restul rotește camera)
    if (e.pointerType === 'mouse' || id === ui.sel) { grab(id, e.pointerId); return; }
    hold = setTimeout(() => {
      if (!byId(id)) return;
      aim(e);
      grab(id, e.pointerId);
      select(id);
      if (navigator.vibrate) navigator.vibrate(15);
    }, 350);
  }, true);
  canvas.addEventListener('pointermove', e => {
    if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 8) clearTimeout(hold);
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 5) return;
    if (!drag.moved) { drag.moved = true; extras.visible = dims.visible = false; ui.sel = drag.m.id; updateOutline(); }
    aim(e);
    moveTo(drag.m, drag);
  });
  function moveTo(m, d) {
    if (isIsland(m)) {
      const f = floorPoint();
      if (!f) return;
      const u = clamp(Math.round(f.x - d.gx), 0, state.a - m.w), v = clamp(Math.round(f.z - d.gz), 0, state.b - depthOf(m));
      const to = [[u, v], [u, m.v], [m.u, v]].find(k => !clash({ ...m, u: k[0], v: k[1] }, state.mods));
      if (to) { [m.u, m.v] = to; placeGroup(groups[m.id], m); }
      return;
    }
    const p = wallPoint(TYPES[m.t].level, m.wall);
    if (!p) return;
    if (TYPES[m.t].cornerL) { // sare doar între colțuri
      const c = nearest(m, 'a', p.wall === 'l' ? 0 : p.wall === 'r' ? state.a : p.u - m.w / 2);
      if (c !== null) { m.u = c; placeGroup(groups[m.id], m); }
      return;
    }
    if (p.wall !== d.wall) { d.wall = p.wall; d.grab = m.w / 2; }
    const want = p.u - d.grab;
    if (p.wall === m.wall) swapAlong(m, want);
    const u = nearest(m, p.wall, want);
    if (u === null) return;
    m.wall = p.wall;
    m.u = u;
    swapAlong(m, want);
    placeGroup(groups[m.id], m);
  }
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  function endPointer(e) {
    clearTimeout(hold);
    const t = tap, d = drag;
    tap = drag = null;
    controls.enabled = true;
    extras.visible = dims.visible = true;
    redraw();
    if (d && d.moved) { if (snapshot() !== d.before) remember(d.before); refresh(); return; }
    if (e.type === 'pointercancel' || !t || Math.hypot(e.clientX - t.x, e.clientY - t.y) > 5) return;
    select(t.id);
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  function select(id) {
    ui.sel = id;
    updateOutline();
    render();
    const inspector = panel.querySelector('#kEdit');
    if (id && panelSpace) panel.scrollTo({ top: inspector.offsetTop - panel.querySelector('.cp-head').offsetHeight - 10, behavior: 'smooth' });
  }

  // Tragere din listă direct în cameră (calculator)
  panel.addEventListener('dragstart', e => {
    const b = e.target.closest('[data-add]');
    if (b) e.dataTransfer.setData('text/plain', 'corp:' + b.dataset.add);
  });
  stage.addEventListener('dragover', e => e.preventDefault());
  stage.addEventListener('drop', e => {
    e.preventDefault();
    const t = (e.dataTransfer.getData('text/plain') || '').replace(/^corp:/, '');
    if (!Object.prototype.hasOwnProperty.call(TYPES, t)) return;
    const m = add(t);
    if (!m) return;
    aim(e);
    moveTo(m, { wall: m.wall, grab: m.w / 2, gx: m.w / 2, gz: depthOf(m) / 2 });
    refresh();
  });

  /* =======================================================
     PREȚ
     ======================================================= */
  const RATE_KEYS = ['base', 'wall', 'tall', 'drawer', 'islandDrawers', 'island'];
  const rates = SITE.kitchen || {};
  const hasRates = RATE_KEYS.every(k => typeof rates[k] === 'number' && rates[k] >= 0);
  // Tariful corpurilor suspendate este pentru 90 cm înălțime; cele mai joase au reducere
  const wallRate = () => rates.wall * (state.wh < 90 ? 1 - (rates.wallLowDiscount || 0) : 1);
  const hasAsm = typeof rates.assemblyRate === 'number';
  function price() { // null cât timp tarifele nu sunt completate în site.js
    if (!hasRates || !state.mods.length) return null;
    const p = state.mods.reduce((s, m) => {
      const def = TYPES[m.t], meters = (def.cornerL ? 2 * m.w - depthOf(m) : m.w) / 100;
      if (def.appliance) return s;
      if (isIsland(m)) return s + meters * (def.units.some(u => u[0] === 's') ? rates.islandDrawers : rates.island);
      return s + meters * (def.level === 'wall' ? wallRate() : rates[def.level]) + (def.front || []).filter(f => f[0] === 's').length * rates.drawer;
    }, 0);
    return round10(p);
  }

  /* =======================================================
     PANOUL
     ======================================================= */
  const WA_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7.5-.1 1.5-.6 1.8-1.2.2-.6.2-1.1.1-1.2l-.5-.3Z"/></svg>';
  const PAGES = [['dulap.html', 'Dulap'], ['comoda.html', 'Comodă'], ['comoda-tv.html', 'Comodă TV']];

  function icon(t) { // desenat din aceleași date ca modelul 3D
    const def = TYPES[t], lv = def.level;
    const f = (x, y, w, h, c = 'i-box') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1" class="${c}"/>`;
    const l = (a, b, c, d, k = 'i-rod') => `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" class="${k}"/>`;
    let s = '';
    if (lv === 'island') {
      const n = def.units.length, w = 40 / n;
      s = f(4, 15, 40, 22, 'i-frame') + `<path d="M2 14h44" class="i-rod"/>`;
      def.units.forEach((u, i) => {
        const x = 4 + i * w;
        if (u === 'open') s += l(x, 22, x + w, 22, 'i-line') + l(x, 30, x + w, 30, 'i-line');
        else if (u[0] === 's') { const k = u.length; for (let j = 0; j < k; j++) s += f(x + 1, 16 + j * 20 / k, w - 2, 20 / k - 1.5); }
        else s += f(x + 1, 16, w / 2 - 1.5, 19) + f(x + w / 2 + .5, 16, w / 2 - 1.5, 19);
      });
      if (def.seats) s += [14, 34].map(x => `<path d="M${x - 4} 32h8M${x} 32v12M${x - 3} 44h6" class="i-rod" fill="none"/>`).join('');
      if (def.fall) s += '<path d="M3 14v24M45 14v24" class="i-rod"/>';
      return `<svg viewBox="0 0 48 48" aria-hidden="true">${s}</svg>`;
    }
    const narrow = def.def <= 30, tall = lv === 'tall';
    const w = tall ? (narrow ? 14 : 22) : narrow ? 18 : 36, h = tall ? 44 : 32, x = (48 - w) / 2, y = tall ? 2 : lv === 'base' ? 11 : 7;
    if (t === 'whood') return `<svg viewBox="0 0 48 48" aria-hidden="true">${f(18, 3, 12, 26) + f(6, 29, 36, 6) + l(10, 39, 38, 39)}</svg>`;
    if (t === 'ffridge') return `<svg viewBox="0 0 48 48" aria-hidden="true">${f(12, 2, 24, 44) + l(12, 30, 36, 30, 'i-line') + l(16, 20, 16, 27) + l(16, 33, 16, 38)}</svg>`;
    if (def.cornerL) return `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M6 6h36v${lv === 'base' ? 18 : 13}H${lv === 'base' ? 24 : 19}v${lv === 'base' ? 18 : 23}H6z" class="i-box"/>${lv === 'base' ? l(27, 27, 42, 27) + l(27, 27, 27, 42) : l(22, 22, 42, 22) + l(22, 22, 22, 42)}</svg>`;
    s = f(x, y, w, h, 'i-frame') + (lv === 'base' ? l(x - 2, y - 1, x + w + 2, y - 1) : '');
    if (t === 'corner') return `<svg viewBox="0 0 48 48" aria-hidden="true">${s + f(25, y + 2, 15, h - 4) + l(28, y + 5, 28, y + 13) + `<path d="M8 ${y + h - 2}L23 ${y + 2}" class="i-line" stroke-dasharray="2 2"/>`}</svg>`;
    const H = tall ? 212 : 72, k = (h - 2) / H, spec = def.front || [];
    const fixed = spec.reduce((a, r) => a + (r[1] >= 1 ? r[1] : r[1] * H), 0), auto = spec.filter(r => !r[1]).length;
    let py = y + 1;
    spec.forEach(([kind, size]) => {
      const fh = (size >= 1 ? size : size ? size * H : (H - fixed) / auto) * k, a = x + 2, b = w - 4, c = 24;
      const low = lv === 'wall' || (tall && py < y + 3), hy = low ? py + fh - 9 : py + 3;
      if (kind === 'd') s += f(a, py + .5, b, fh - 1.5) + l(a + b - 3, hy, a + b - 3, hy + 5);
      if (kind === 'dd') s += f(a, py + .5, b / 2 - .5, fh - 1.5) + f(c + .5, py + .5, b / 2 - .5, fh - 1.5) + l(c - 3, hy, c - 3, hy + 5) + l(c + 3, hy, c + 3, hy + 5);
      if (kind === 'g' || kind === 'G') s += f(a, py + .5, b, fh - 1.5, 'i-glass') + Array.from({ length: def.shelves }, (_, i) => l(a, py + fh * (i + 1) / (def.shelves + 1), a + b, py + fh * (i + 1) / (def.shelves + 1), 'i-line')).join('') + (kind === 'G' ? l(a + 2, py + 3, a + 2, py + fh - 3, 'i-led') + l(a + b - 2, py + 3, a + b - 2, py + fh - 3, 'i-led') : '');
      if (kind === 's') s += f(a, py + .5, b, fh - 1.5) + l(20, py + 3, 28, py + 3);
      if (kind === 'f') s += f(a, py + .5, b, fh - 1.5) + l(20, py + fh - 4, 28, py + fh - 4);
      if (kind === 'ff') s += f(a, py + .5, b, fh / 2 - 1) + f(a, py + fh / 2 + .5, b, fh / 2 - 1.5) + l(20, py + fh - 4, 28, py + fh - 4);
      if (kind === 'o' || kind === 'm') s += f(a, py + .5, b, fh - 1.5, 'i-glass') + l(a + 3, py + 3, a + b - 3, py + 3);
      if (kind === 'p') s += f(a, py + .5, b, fh - 1.5);
      if (kind === 'w') s += f(a, py + .5, b, fh - 1.5) + l(17, py + 4, 31, py + 4) + `<circle cx="24" cy="${py + fh * .6}" r="6" class="i-line"/>`;
      py += fh;
    });
    if (def.open) for (let i = 1; i <= def.shelves; i++) s += l(x, y + h * i / (def.shelves + 1), x + w, y + h * i / (def.shelves + 1), 'i-line');
    if (def.hob) s += l(10, y - 4, 20, y - 4) + l(28, y - 4, 38, y - 4);
    if (def.sink) s += `<path d="M24 ${y - 1}V${y - 8}h6v3" class="i-rod" fill="none"/>`;
    if (def.cold) s += '<path d="M24 9v10M19.7 11.5l8.6 5M28.3 11.5l-8.6 5" class="i-line"/>';
    if (def.rack) s += [15, 19, 23, 27, 31].map(a => l(a, y + 11, a, y + 17, 'i-line')).join('') + l(12, y + 18, 36, y + 18, 'i-line');
    if (def.hood) s += l(10, 43, 38, 43);
    return `<svg viewBox="0 0 48 48" aria-hidden="true">${s}</svg>`;
  }
  const dimRow = (k, label) => `<div class="cp-dim"><label for="in-${k}">${label}</label>
    <div class="cp-num"><input type="number" id="in-${k}" data-dim="${k}" min="${DIMS[k][0]}" max="${DIMS[k][1]}" inputmode="numeric"><span>cm</span></div>
    <input type="range" data-dim="${k}" min="${DIMS[k][0]}" max="${DIMS[k][1]}" step="5" aria-label="${label}"></div>`;
  const seg = (attr, items) => `<div class="seg">${items.map(([v, l]) => `<button type="button" data-${attr}="${v}">${l}</button>`).join('')}</div>`;
  const swatches = (attr, list) => list.map(c => `<button type="button" class="sw${c[2] ? ' sw--wood' : ''}" data-${attr}="${c[0]}" style="--c:${c[0]}" title="${c[1]}" aria-label="${c[1]}"></button>`).join('');

  panel.innerHTML = `
    <div class="cp-head">
      <nav class="cp-switch" aria-label="Alege produsul">${PAGES.map(p => `<a href="${p[0]}" data-page="${p[0]}">${p[1]}</a>`).join('')}<a href="bucatarie.html" class="is-active" aria-current="page">Bucătărie</a></nav>
      <h1 class="cp-title">Bucătărie la comandă</h1>
      <div class="cp-buy">
        <div class="cp-price"><span id="kPrice"></span>
          <button type="button" class="cp-help" id="kHelp" aria-expanded="false" aria-label="Despre preț">?</button></div>
        <a class="btn btn--wa" id="kWa" target="_blank" rel="noopener">${WA_ICON}<span>Trimite pe WhatsApp</span></a>
      </div>
      <p class="cp-helpbox" id="kHelpBox" hidden>${hasRates ? 'Prețul este aproximativ și include corpurile, sertarele și blatul. Electrocasnicele, chiuveta, bateria și iluminarea LED nu sunt incluse. ' : 'Trimite-ne proiectul pe WhatsApp și îți răspundem cu prețul. '}Prețul final se oferă după luarea măsurilor și stabilirea culorilor.</p>
    </div>
    <section class="cp-sec">
      <h3>1. Camera</h3>
      ${dimRow('a', 'Perete spate')}${dimRow('b', 'Adâncime')}${dimRow('h', 'Înălțime')}
      <div class="cp-opt cp-opt--stack"><span>Pe ce pereți pui mobila</span>${seg('shape', Object.entries(SHAPES).map(([k, v]) => [k, v[0]]))}</div>
    </section>
    <section class="cp-sec">
      <h3>2. Adaugă corpuri</h3>
      <p class="cp-note">Apasă pe un corp ca să-l adaugi, apoi trage-l în 3D unde vrei. Dacă îl tragi peste corpul de alături, cele două își schimbă locurile. Pe telefon, ține apăsat pe corp, apoi trage-l.</p>
      <div class="cp-tabs">${Object.entries(LEVELS).map(([k, v]) => `<button type="button" data-level="${k}">${v}</button>`).join('')}</div>
      <div class="cp-fills k-lib" id="kLib"></div>
    </section>
    <section class="cp-sec" id="kEdit"></section>
    <section class="cp-sec">
      <h3>4. Finisaje</h3>
      <div class="cp-opt cp-opt--stack"><span>Modelul frontului</span>${seg('front', Object.entries(FRONTS))}</div>
      <div class="cp-opt"><span>Culoare</span>${seg('paint', [['c', 'Jos și înalte'], ['cw', 'Suspendate']])}</div>
      <p class="cp-note" id="kColor"></p>
      <div class="cp-swatches">${swatches('color', PALETTE)}</div>
      <h3 class="k-h3">Blat <span class="cp-sub" id="kTop"></span></h3>
      <div class="cp-swatches">${swatches('top', TOPS)}</div>
      <div class="cp-opt k-h3"><span>Contrablat</span>${seg('splash', [[1, 'Ca blatul'], [0, 'Fără']])}</div>
      <div class="cp-opt cp-opt--stack"><span>Mânere</span>${seg('handle', Object.entries(HANDLES))}</div>
      <div class="cp-opt cp-opt--stack"><span>Plintă</span>${seg('plinth', Object.entries(PLINTHS))}</div>
      <div class="cp-opt"><span>Înălțime suspendate</span>${seg('wh', [[60, '60'], [72, '72'], [90, '90 cm']])}</div>
    </section>
    <section class="cp-sec">
      <h3>5. Iluminare LED</h3>
      <div class="cp-services">
        <button type="button" class="svc k-led" data-led>LED la blat și în vitrine<b></b></button>
      </div>
      <div class="cp-opt k-h3"><span>Lumină</span>${seg('tone', Object.entries(TONES).map(([k, v]) => [k, v[0]]))}</div>
      <div class="cp-opt"><span>Vezi camera</span>${seg('night', [[0, 'Ziua'], [1, 'Seara']])}</div>
    </section>
    <section class="cp-sec">
      <h3>6. Detalii</h3>
      <p class="cp-note k-final"><strong>Prețul este aproximativ.</strong> Prețul final se oferă după luarea măsurilor și stabilirea culorilor.</p>
      <p class="cp-note">${hasAsm ? `Montajul costă ${Math.round(rates.assemblyRate * 100)}% din prețul produsului, iar livrarea se stabilește` : 'Livrarea și montajul se stabilesc'} în ofertă, după măsurare.</p>
      <label class="k-notes"><span>Alte dorințe</span><textarea id="kNotes" rows="3" maxlength="600" placeholder="De exemplu: fereastră pe peretele din spate, țevi, electrocasnice…"></textarea></label>
      <a class="cp-link" href="index.html#contact">Solicită măsurarea gratuită la domiciliu</a>
    </section>`;
  const $ = s => panel.querySelector(s);
  const mark = (sel, on) => panel.querySelectorAll(sel).forEach(b => { const v = on(b); b.classList.toggle('is-active', v); b.setAttribute('aria-pressed', String(v)); });

  const PREFIX = { base: 'Jos', wall: 'Sus', tall: 'Coloană', island: 'Insulă' };
  const label = m => `${PREFIX[TYPES[m.t].level]}: ${TYPES[m.t].name[0].toLowerCase() + TYPES[m.t].name.slice(1)}`;
  function renderEditor() {
    const m = selected(), list = [...state.mods].sort((x, y) => 'alro'.indexOf(x.wall) - 'alro'.indexOf(y.wall) || x.u - y.u);
    if (!list.length) {
      $('#kEdit').innerHTML = '<h3>3. Corpurile tale</h3><p class="cp-note">Camera este goală. Corpurile adăugate apar aici.</p>';
      return;
    }
    $('#kEdit').innerHTML = `<h3>3. Corpurile tale <span class="cp-sub">${list.length}</span></h3>
      <div class="k-list">${list.map(x => `<button type="button" data-pick="${x.id}" class="${x.id === ui.sel ? 'is-active' : ''}" aria-pressed="${x.id === ui.sel}">${label(x)} · ${x.w}</button>`).join('')}</div>
      ${m ? `<div class="k-edit">
        <div class="cp-opt"><strong>${label(m)}</strong><button type="button" class="k-del" data-do="remove">Șterge</button></div>
        <div class="cp-opt cp-opt--stack"><span>Lățime, cm</span><div class="seg">${TYPES[m.t].widths.map(w => `<button type="button" data-width="${w}" class="${w === m.w ? 'is-active' : ''}" aria-pressed="${w === m.w}">${w}</button>`).join('')}</div></div>
        ${walls().length > 1 && m.wall !== 'o' && !TYPES[m.t].cornerL ? `<div class="cp-opt"><span>Perete</span><div class="seg">${walls().map(w => `<button type="button" data-wall="${w}" class="${w === m.wall ? 'is-active' : ''}" aria-pressed="${w === m.wall}">${WALLS[w].name}</button>`).join('')}</div></div>` : ''}
        ${TYPES[m.t].cornerL ? '<p class="cp-note">Stă în colț. Săgețile îl mută în celălalt colț, la forma U.</p>'
          : `<div class="cp-opt"><label for="kPos">Distanța de la ${m.wall === 'a' ? 'colțul din stânga' : m.wall === 'o' ? 'stânga' : 'colțul din spate'}</label><div class="cp-num k-pos"><input type="number" id="kPos" min="0" max="${wallLen(m.wall) - m.w}" value="${m.u}" inputmode="numeric"><span>cm</span></div></div>`}
        ${m.wall === 'o' ? `<div class="cp-opt"><label for="kPosV">Distanța de la peretele din spate</label><div class="cp-num k-pos"><input type="number" id="kPosV" min="0" max="${state.b - depthOf(m)}" value="${m.v}" inputmode="numeric"><span>cm</span></div></div>
        <p class="cp-note">Lasă cel puțin 90 cm de trecere între insulă și corpuri.</p>
        <button type="button" class="k-clear" data-do="flip">Întoarce insula</button>` : ''}
      </div>` : '<p class="cp-note">Alege un corp, din listă sau din 3D, ca să-l modifici.</p>'}
      <button type="button" class="k-clear" data-do="clear">Golește camera</button>`;
  }

  function render() {
    panel.querySelectorAll('[data-dim]').forEach(el => { if (document.activeElement !== el || el.type === 'range') el.value = state[el.dataset.dim]; });
    mark('[data-shape]', b => b.dataset.shape === state.shape);
    mark('[data-level]', b => b.dataset.level === ui.level);
    mark('[data-paint]', b => b.dataset.paint === ui.paint);
    mark('[data-color]', b => b.dataset.color === state[ui.paint]);
    mark('[data-top]', b => b.dataset.top === state.top);
    mark('[data-handle]', b => b.dataset.handle === state.handle);
    mark('[data-front]', b => b.dataset.front === state.front);
    mark('[data-plinth]', b => b.dataset.plinth === state.plinth);
    mark('[data-splash]', b => +b.dataset.splash === +state.splash);
    mark('[data-tone]', b => b.dataset.tone === state.tone);
    mark('[data-night]', b => +b.dataset.night === +state.night);
    document.querySelectorAll('[data-led]').forEach(b => {
      const on = state.led, t = b.querySelector('b');
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
      if (t) t.textContent = on ? 'Aprins' : 'Stins';
    });
    document.querySelectorAll('[data-view]').forEach(b => { b.classList.toggle('is-active', b.dataset.view === ui.view); b.setAttribute('aria-pressed', String(b.dataset.view === ui.view)); });
    mark('[data-wh]', b => +b.dataset.wh === state.wh);
    $('#kColor').textContent = colorName(PALETTE, state[ui.paint]);
    $('#kTop').textContent = colorName(TOPS, state.top);
    const lib = Object.entries(TYPES).filter(([, d]) => d.level === ui.level);
    if ($('#kLib').dataset.level !== ui.level) {
      $('#kLib').dataset.level = ui.level;
      $('#kLib').innerHTML = lib.map(([t, d]) => `<button type="button" class="fill" data-add="${t}" draggable="true">${icon(t)}<span>${d.name}</span></button>`).join('');
    }
    renderEditor();

    const p = price(), total = p;
    const cost = total === null ? (hasRates ? '0 lei' : 'Preț la cerere') : fmt(total) + ' lei';
    $('#kPrice').textContent = cost;
    $('.cp-price').classList.toggle('k-ask', total === null);
    document.querySelectorAll('[data-price-mirror]').forEach(el => { el.textContent = cost; el.classList.toggle('k-ask', total === null); });

    syncUrl();
    const wa = 'https://wa.me/' + SITE.whatsapp + '?text=' + encodeURIComponent(summary(total));
    document.querySelectorAll('#kWa, [data-wa-mirror]').forEach(el => { el.href = wa; });
    panel.querySelectorAll('[data-page]').forEach(a => { a.href = a.dataset.page + '?c=' + state.c.slice(1); });

    hint.textContent = state.mods.length ? 'Ține apăsat pe un corp și trage-l ca să-l muți · Trage pe perete ca să rotești' : 'Camera e goală – adaugă primul corp din listă';
    quick.hidden = !selected();
    document.querySelectorAll('[data-action="undo"]').forEach(b => { b.disabled = !history_.length; });
    document.querySelectorAll('[data-action="toggle"]').forEach(b => { b.classList.toggle('is-active', ui.open.size > 0); b.querySelector('span').textContent = ui.open.size ? 'Închide tot' : 'Deschide tot'; });
    const canOpen = selected() && groups[ui.sel] && groups[ui.sel].userData.movers.length > 0;
    document.querySelectorAll('[data-do="open"]').forEach(b => { b.hidden = !canOpen; b.textContent = ui.open.has(ui.sel) ? 'Închide' : 'Deschide'; b.setAttribute('aria-pressed', String(ui.open.has(ui.sel))); });
  }
  const colorName = (list, hex) => (list.find(c => c[0] === hex) || [])[1] || '';

  const hasGlass = () => state.mods.some(m => TYPES[m.t].glass);
  const hasWorkLed = () => state.mods.some(m => TYPES[m.t].level === 'wall' && !TYPES[m.t].hood && !TYPES[m.t].appliance);
  function summary(total) {
    const lines = ['Bună ziua! Am proiectat o bucătărie pe site și doresc o ofertă:',
      `Camera: ${state.a} × ${state.b} cm, înălțime ${state.h} cm (${SHAPES[state.shape][0]})`];
    [...walls(), 'o'].forEach(w => {
      const on = state.mods.filter(m => m.wall === w).sort((x, y) => x.u - y.u);
      if (!on.length) return;
      if (w === 'o') {
        on.forEach(m => lines.push('', `Insulă: ${TYPES[m.t].name}, ${m.w} × ${depthOf(m)} cm (la ${m.u} cm de stânga, ${m.v} cm de peretele din spate)`));
        return;
      }
      lines.push('', `Perete ${WALLS[w].name.toLowerCase()} (de la colțul ${w === 'a' ? 'din stânga' : 'din spate'}):`);
      Object.keys(LEVELS).forEach(lv => {
        const part = on.filter(m => TYPES[m.t].level === lv);
        if (part.length) lines.push(`${LEVELS[lv]}: ` + part.map(m => `${TYPES[m.t].name} ${m.w} cm (la ${m.u})`).join('; '));
      });
    });
    const lengths = walls().map(w => [w, runLength(w)]).filter(k => k[1]).map(([w, k]) => `perete ${WALLS[w].name.toLowerCase()} ${k[1] - k[0]} cm`);
    if (lengths.length) lines.push('', 'Lungime totală: ' + lengths.join(', '));
    lines.push('', `Fronturi jos și înalte: ${colorName(PALETTE, state.c)}`, `Fronturi suspendate: ${colorName(PALETTE, state.cw)}`,
      `Model front: ${FRONTS[state.front]}`, `Blat: ${colorName(TOPS, state.top)}`, `Contrablat: ${state.splash ? 'ca blatul' : 'fără'}`, `Plintă: ${PLINTHS[state.plinth].toLowerCase()}`, `Mânere: ${HANDLES[state.handle]}`, `Înălțime corpuri suspendate: ${state.wh} cm`);
    const led = state.led ? [hasWorkLed() && 'zona de lucru', hasGlass() && 'vitrine'].filter(Boolean) : [];
    lines.push('Iluminare LED: ' + (led.length ? `${led.join(', ')} (lumină ${TONES[state.tone][0].toLowerCase()})` : 'fără'));
    if (ui.notes.trim()) lines.push('Alte dorințe: ' + ui.notes.trim());
    if (total !== null) lines.push(`Preț aproximativ: ${fmt(total)} lei`);
    lines.push('', 'Proiectul: ' + location.href);
    return lines.join('\n');
  }
  function syncUrl() {
    const p = new URLSearchParams({ a: state.a, b: state.b, h: state.h, s: state.shape, wh: state.wh, c: state.c.slice(1), cw: state.cw.slice(1), t: state.top.slice(1), mn: state.handle, fr: state.front, pl: state.plinth, sp: +state.splash, lw: +state.led, lt: state.tone, ni: +state.night });
    const m = state.mods.map(x => [x.t, x.wall, x.u, x.w, ...(x.wall === 'o' ? [x.v, x.f] : [])].join('.')).join(',');
    window.history.replaceState(null, '', location.pathname + '?' + p + (m ? '&m=' + m : ''));
  }

  /* ---------- Evenimente ---------- */
  let dimStart = null; // starea dinainte de a trage de un cursor, ca să nu se piardă corpuri pe drum
  function setDim(k, v, done) {
    if (!dimStart) dimStart = snapshot();
    state[k] = clamp(v, DIMS[k][0], DIMS[k][1]);
    const lost = refit(JSON.parse(dimStart).mods);
    if (done) {
      if (snapshot() !== dimStart) remember(dimStart);
      dimStart = null;
      lostNote(lost);
    }
    refresh();
    if (done) fitCamera();
  }
  panel.addEventListener('input', e => {
    const el = e.target;
    if (el.type === 'range') setDim(el.dataset.dim, +el.value, false);
    if (el.id === 'kNotes') { ui.notes = el.value; render(); }
  });
  panel.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset.dim) { const v = parseInt(el.value, 10); setDim(el.dataset.dim, isNaN(v) ? state[el.dataset.dim] : v, true); el.value = state[el.dataset.dim]; }
    if (el.id === 'kPosV') {
      const m = selected(), v = clamp(parseInt(el.value, 10) || 0, 0, state.b - depthOf(m));
      if (clash({ ...m, v }, state.mods)) toast('Locul este ocupat de alte corpuri');
      else mutate(() => { m.v = v; });
      render();
    }
    if (el.id === 'kPos') {
      const m = selected(), v = parseInt(el.value, 10);
      const want = isNaN(v) ? m.u : clamp(v, 0, wallLen(m.wall) - m.w);
      const exact = freeSpots(m, m.wall, [want]).includes(want), u = exact ? want : nearest(m, m.wall, want);
      if (!exact) toast('Locul este ocupat – am ales cel mai apropiat loc liber');
      mutate(() => { m.u = u; });
    }
  });
  panel.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.type === 'number') e.target.blur(); });
  const doIt = {
    open: () => { if (!ui.open.delete(ui.sel)) ui.open.add(ui.sel); render(); },
    flip: () => mutate(() => { const m = selected(); m.f = m.f ? 0 : 1; }),
    left: () => nudge(-1), right: () => nudge(1), duplicate, remove,
    clear: () => { mutate(() => { state.mods = []; }); toast('Camera a fost golită. Poți reveni cu „Anulează”'); }
  };
  document.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.do) doIt[d.do]();
    else if (d.add) add(d.add);
    else if (d.pick) { ui.sel = +d.pick; updateOutline(); render(); }
    else if (d.level) { ui.level = d.level; render(); }
    else if (d.paint) { ui.paint = d.paint; render(); }
    else if (d.width) setWidth(+d.width);
    else if (d.wall) setWall(d.wall);
    else if (d.color) mutate(() => { state[ui.paint] = d.color; });
    else if (d.top) mutate(() => { state.top = d.top; });
    else if (d.handle) mutate(() => { state.handle = d.handle; });
    else if (d.front) mutate(() => { state.front = d.front; });
    else if (d.plinth) mutate(() => { state.plinth = d.plinth; });
    else if (d.splash) mutate(() => { state.splash = d.splash === '1'; });
    else if (d.tone) mutate(() => { state.tone = d.tone; });
    else if (d.night) mutate(() => { state.night = d.night === '1'; });
    else if (d.led !== undefined) toggleLed();
    else if (d.view) { ui.view = d.view; render(); fitCamera(); }
    else if (d.wh) mutate(() => { state.wh = +d.wh; });
    else if (d.shape) { let lost = 0; mutate(() => { state.shape = d.shape; lost = refit(state.mods); }); lostNote(lost); fitCamera(); }
    else if (b.id === 'kHelp') { const x = $('#kHelpBox'); x.hidden = !x.hidden; b.setAttribute('aria-expanded', String(!x.hidden)); }
    else if (d.action === 'zoom-in') zoom(.85);
    else if (d.action === 'zoom-out') zoom(1.18);
    else if (d.action === 'undo') undo();
    else if (d.action === 'toggle') { ui.open = ui.open.size ? new Set() : new Set(state.mods.map(m => m.id)); render(); }
    else if (d.action === 'download') {
      outline.visible = false;
      renderer.render(scene, camera);
      const link = document.createElement('a');
      link.download = 'bucatarie.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
      outline.visible = true;
      redraw();
    } else if (d.action === 'share') {
      const url = location.href;
      if (navigator.share) navigator.share({ title: 'Bucătărie la comandă', url }).catch(() => {});
      else if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => toast('Linkul proiectului a fost copiat'), () => prompt('Copiază linkul:', url));
      else prompt('Copiază linkul:', url);
    }
  });
  document.addEventListener('keydown', e => {
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && selected()) { e.preventDefault(); remove(); }
  });

  function toggleLed() {
    const on = !state.led;
    mutate(() => { state.led = on; state.night = on; }); // seara se vede cel mai bine
    if (on && !hasWorkLed() && !hasGlass()) toast('Adaugă corpuri suspendate sau o vitrină ca să vezi lumina');
  }

  function toast(msg) {
    let t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
    t.textContent = msg;
    t.classList.add('is-on');
    clearTimeout(t._h);
    t._h = setTimeout(() => t.classList.remove('is-on'), 2600);
  }

  /* ---------- Pornire ---------- */
  new ResizeObserver(resize).observe(stage);
  resize();
  refresh();
  fitCamera();
  loop();
  loading.remove();
  let fitTimer, lastW = window.innerWidth;
  window.addEventListener('resize', () => {
    if (window.innerWidth === lastW) return; // pe telefon, bara browserului schimbă doar înălțimea
    lastW = window.innerWidth;
    clearTimeout(fitTimer);
    fitTimer = setTimeout(fitCamera, 200);
  });
})();
