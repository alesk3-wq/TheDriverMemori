import * as THREE from 'three';
import { top, submit, isOnline, ready } from './ranking.js';

// ---------- Mundo ----------
const HX = 60, HZ = 36;                 // meia largura/profundidade da garagem (m)
const START = { x: -50, z: 0, h: 0 };
const PILLAR_X = [-36, -18, 0, 18, 36], PILLAR_Z = [-14, 14], PH = 0.9;
const CONES = [-30, -22, -14, -6, 2].map(x => ({ x, z: -25 }));
const BOX = { x: 40, z: 25, hx: 6, hz: 3 };
const CORNERS = [[52, 28], [52, -28], [-52, -28], [-52, 28]];
const PARKED_X = [-40, -34, -28, -10, -4, 10, 16, 22];
const LIMIT = 60;

const TASKS = [
  ['burnout', 'Burnout', 'parado'],
  ['freio', 'Curva no freio de mão', ''],
  ['slalom', 'Slalom', '5 cones'],
  ['c180', 'Giro 180°', ''],
  ['c360', 'Giro 360°', ''],
  ['jturn', 'Ré + 180°', ''],
  ['speed', 'Velocidade', '100 km/h'],
  ['brake', 'Frenagem', 'na faixa'],
  ['lap', 'Volta', '4 cantos'],
];

// ---------- Render estilo 32 bits ----------
const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.setPixelRatio(1);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0a09);
scene.fog = new THREE.Fog(0x0b0a09, 18, 85);
const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 200);

function resize() {
  const h = 270, w = Math.round(h * innerWidth / innerHeight);
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// Vértices "presos" numa grade baixa: o tremido típico dos consoles da época
function retro(mat) {
  mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <project_vertex>',
      `#include <project_vertex>
       vec2 g = vec2(200.0, 120.0);
       gl_Position.xy = floor(gl_Position.xy / gl_Position.w * g + 0.5) / g * gl_Position.w;`);
  };
  return mat;
}
const lam = (o) => retro(new THREE.MeshLambertMaterial(o));

function tex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const noise = (g, w, h, base, amp) => {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = base + (Math.random() - .5) * amp;
    g.fillStyle = `rgb(${v},${v * .97},${v * .92})`; g.fillRect(x, y, 1, 1);
  }
};

const floorTex = tex(64, 64, (g, w, h) => {
  noise(g, w, h, 92, 26);
  g.fillStyle = 'rgba(40,36,30,.5)';
  for (let i = 0; i < 6; i++) g.fillRect(Math.random() * w, Math.random() * h, 3 + Math.random() * 6, 2 + Math.random() * 4);
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 0, w, 1); g.fillRect(0, 0, 1, h);
}, HX / 4, HZ / 4);
const wallTex = tex(64, 64, (g, w, h) => {
  noise(g, w, h, 120, 22);
  g.fillStyle = '#1d4f8f'; g.fillRect(0, 34, w, 8);
  g.fillStyle = '#e9e2d0'; g.fillRect(0, 42, w, 2);
}, 12, 1);
const pillarTex = tex(32, 64, (g, w, h) => {
  noise(g, w, h, 130, 22);
  for (let i = -2; i < 6; i++) {
    g.fillStyle = i % 2 ? '#111' : '#ffcc00';
    g.beginPath(); g.moveTo(i * 8, 64); g.lineTo(i * 8 + 8, 64); g.lineTo(i * 8 + 20, 50); g.lineTo(i * 8 + 12, 50); g.fill();
  }
  g.fillStyle = '#1d4f8f'; g.fillRect(4, 14, 24, 16);
  g.fillStyle = '#fff'; g.font = 'bold 12px monospace'; g.fillText('P2', 9, 26);
});
const ceilTex = tex(32, 32, (g, w, h) => noise(g, w, h, 46, 14), HX / 3, HZ / 3);
const hatchTex = tex(32, 32, (g, w, h) => {
  g.fillStyle = '#b3160d'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#f2f2f2';
  for (let i = -32; i < 64; i += 12) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 6, 0); g.lineTo(i + 38, 32); g.lineTo(i + 32, 32); g.fill(); }
}, 3, 2);
const checkTex = tex(16, 16, (g) => {
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#111' : '#eee'; g.fillRect(x * 4, y * 4, 4, 4); }
}, 1, 4);
const glowTex = tex(64, 64, (g, w) => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,170,70,.55)'); r.addColorStop(1, 'rgba(255,170,70,0)');
  g.fillStyle = r; g.fillRect(0, 0, w, w);
});
const smokeTex = tex(32, 32, (g, w) => {
  const r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  r.addColorStop(0, 'rgba(230,225,215,.9)'); r.addColorStop(1, 'rgba(230,225,215,0)');
  g.fillStyle = r; g.fillRect(0, 0, w, w);
});

scene.add(new THREE.HemisphereLight(0xffe2b8, 0x2a2622, 2.2));
const sun = new THREE.DirectionalLight(0xffd7a0, 1.2); sun.position.set(20, 30, 10); scene.add(sun);

const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); scene.add(m); return m; };
const plane = (w, d, mat, x, z, y = 0.01) => { const m = add(new THREE.PlaneGeometry(w, d), mat, x, y, z); m.rotation.x = -Math.PI / 2; return m; };

// chão, teto, paredes
plane(HX * 2, HZ * 2, lam({ map: floorTex }), 0, 0, 0);
const ceil = plane(HX * 2, HZ * 2, retro(new THREE.MeshBasicMaterial({ map: ceilTex, color: 0x9a8f80 })), 0, 0, 5); ceil.rotation.x = Math.PI / 2;
const wallMat = lam({ map: wallTex });
[[0, -HZ, HX * 2, 0], [0, HZ, HX * 2, Math.PI], [-HX, 0, HZ * 2, Math.PI / 2], [HX, 0, HZ * 2, -Math.PI / 2]].forEach(([x, z, w, r]) => {
  const m = add(new THREE.PlaneGeometry(w, 5), wallMat, x, 2.5, z); m.rotation.y = r;
});

// obstáculos (AABB) para colisão
const OBST = [];
const pillarMat = lam({ map: pillarTex });
for (const x of PILLAR_X) for (const z of PILLAR_Z) {
  add(new THREE.BoxGeometry(PH * 2, 5, PH * 2), pillarMat, x, 2.5, z);
  OBST.push({ x, z, hx: PH, hz: PH });
}

// luminárias e "poças" de luz
const lampMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
const glowMat = new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
for (let x = -48; x <= 48; x += 16) for (const z of [-25, 0, 25]) {
  add(new THREE.BoxGeometry(3, 0.12, 0.4), lampMat, x, 4.9, z);
  plane(14, 14, glowMat, x, z, 0.03);
}

// faixas de vaga junto às paredes
const lineMat = new THREE.MeshBasicMaterial({ color: 0xd8d2c0 });
const yelMat = new THREE.MeshBasicMaterial({ color: 0xe0b400 });
for (let x = -57; x <= 57; x += 3) for (const s of [-1, 1]) plane(0.15, 5, lineMat, x, s * (HZ - 2.5), 0.02);
// faixas de pista
for (let x = -56; x <= 56; x += 6) { plane(3, 0.25, yelMat, x, 7, 0.02); plane(3, 0.25, yelMat, x, -7, 0.02); }

// carros estacionados (sedans quadradões, todos diferentes)
const PARK_COLORS = [0x4a6b3a, 0x2f4d7a, 0x8a8a84, 0x6b3b2a, 0xb59a4a, 0x2a2a2a, 0x7a2f45, 0x3f6f73];
function makeCar(color) {
  const g = new THREE.Group();
  const body = lam({ color }), dark = lam({ color: 0x151515 }), glass = lam({ color: 0x223040 }), chrome = lam({ color: 0xbfbfbf });
  const b = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.62, 1.9), body); b.position.y = 0.62; g.add(b);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 1.7), body); hood.position.set(1.4, 0.97, 0); g.add(hood);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 1.7), glass); cab.position.set(-0.3, 1.2, 0); g.add(cab);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 1.72), body); roof.position.set(-0.35, 1.5, 0); g.add(roof);
  const bump = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 1.95), chrome); bump.position.set(2.33, 0.42, 0); g.add(bump);
  const bump2 = bump.clone(); bump2.position.x = -2.33; g.add(bump2);
  const hl = new THREE.MeshBasicMaterial({ color: 0xfff2c0 }), tl = new THREE.MeshBasicMaterial({ color: 0xff2a10 });
  for (const s of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.34), hl); h.position.set(2.31, 0.7, s * 0.68); g.add(h);
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.42), tl); t.position.set(-2.31, 0.7, s * 0.65); g.add(t);
  }
  const wheels = [];
  for (const [wx, wz] of [[1.45, 0.92], [1.45, -0.92], [-1.45, 0.92], [-1.45, -0.92]]) {
    const piv = new THREE.Group(); piv.position.set(wx, 0.38, wz);
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.3, 8), dark); w.rotation.x = Math.PI / 2;
    piv.add(w); g.add(piv); wheels.push(piv);
  }
  g.userData.wheels = wheels;
  return g;
}
PARKED_X.forEach((x, i) => {
  for (const s of [-1, 1]) {
    if ((i + (s > 0 ? 1 : 0)) % 3 === 0) continue; // algumas vagas vazias
    const c = makeCar(PARK_COLORS[(i * 2 + (s > 0)) % PARK_COLORS.length]);
    const z = s * (HZ - 2.4);
    c.position.set(x, 0, z); c.rotation.y = Math.PI / 2; scene.add(c);
    OBST.push({ x, z, hx: 1.0, hz: 2.3 });
  }
});

// cones do slalom
const coneMat = lam({ color: 0xff6a00 }), coneWhite = lam({ color: 0xf2f2f2 });
for (const c of CONES) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.9, 6), coneMat); m.position.y = 0.45; g.add(m);
  const r = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.14, 6), coneWhite); r.position.y = 0.5; g.add(r);
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.7), coneMat); base.position.y = 0.03; g.add(base);
  g.position.set(c.x, 0, c.z); scene.add(g); c.mesh = g; c.wob = 0;
}
// área de frenagem, linha de largada e marcas dos cantos
plane(BOX.hx * 2, BOX.hz * 2, new THREE.MeshBasicMaterial({ map: hatchTex, transparent: true, opacity: 0.85 }), BOX.x, BOX.z, 0.03);
plane(1, 6, new THREE.MeshBasicMaterial({ map: checkTex }), START.x + 3, START.z, 0.03);
const cornerMarks = CORNERS.map(([x, z]) => {
  const m = add(new THREE.RingGeometry(5.2, 6, 20), new THREE.MeshBasicMaterial({ color: 0x8a7a55, transparent: true, opacity: 0.7 }), x, 0.04, z);
  m.rotation.x = -Math.PI / 2; return m;
});

// carro do jogador
const car = makeCar(0xc8321e);
scene.add(car);

// fumaça
const smoke = [];
for (let i = 0; i < 60; i++) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, opacity: 0 }));
  s.visible = false; scene.add(s); smoke.push({ s, life: 0 });
}
let smokeI = 0;
function puff(x, z, power) {
  const p = smoke[smokeI++ % smoke.length];
  p.s.position.set(x + (Math.random() - .5) * .4, 0.35, z + (Math.random() - .5) * .4);
  p.life = 1; p.max = 0.9 + Math.random() * .6; p.size = 0.8; p.vy = 0.6 + Math.random() * .4; p.pow = power;
  p.s.visible = true;
}

// ---------- Som (motor e pneu) ----------
let ac = null, eng, engGain, scr, scrGain, master, muted = false;
function audioStart() {
  if (ac) { ac.resume?.(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0.16; master.connect(ac.destination);
    eng = ac.createOscillator(); eng.type = 'sawtooth';
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    engGain = ac.createGain(); engGain.gain.value = 0.5;
    eng.connect(lp).connect(engGain).connect(master); eng.start();
    const buf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    scr = ac.createBufferSource(); scr.buffer = buf; scr.loop = true;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 6;
    scrGain = ac.createGain(); scrGain.gain.value = 0;
    scr.connect(bp).connect(scrGain).connect(master); scr.start();
  } catch { ac = null; }
}

// ---------- Entrada ----------
const keys = {};
const MAP = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'hb', ShiftLeft: 'burn', ShiftRight: 'burn' };
addEventListener('keydown', e => {
  if (document.activeElement?.tagName === 'INPUT') return;
  if (remap) return;
  if (MAP[e.code]) { keys[MAP[e.code]] = true; e.preventDefault(); }
  if (e.code === 'KeyR' && mode !== 'menu') { e.preventDefault(); newRun(); }
  if (e.code === 'KeyM') { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.16; }
  if (e.code === 'Escape' && mode !== 'menu') showMenu();
});
addEventListener('keyup', e => { if (MAP[e.code]) keys[MAP[e.code]] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

// Controle (Gamepad API). Padrão: ✕/A ou RT acelera, □/X ou LT freia/ré,
// ○/B burnout, △/Y ou LB/RB freio de mão, analógico/direcional vira.
const PAD_DEFAULT = { up: [0, 7], down: [2, 6], burn: [1], hb: [3, 4, 5] };
const PAD_KEY = 'garagem60.pad.';
const padMap = id => { try { return JSON.parse(localStorage.getItem(PAD_KEY + id)) || PAD_DEFAULT; } catch { return PAD_DEFAULT; } };
const input = { up: 0, down: 0, steer: 0, hb: false, burn: false };
let usedPad = false, usedKb = false, prevBtn = [], remap = null;

function pollInput() {
  let up = keys.up ? 1 : 0, down = keys.down ? 1 : 0, steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  let hb = !!keys.hb, burn = !!keys.burn;
  const kbAny = up || down || steer || hb || burn;
  let padAny = false;
  const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(g => g && g.connected) : [];
  pads.forEach((gp, n) => {
    const val = i => { const b = gp.buttons[i]; return b ? (b.pressed ? Math.max(b.value, 1 * (b.value < 0.1)) : (b.value > 0.15 ? b.value : 0)) : 0; };
    const any = list => Math.max(0, ...list.map(val));
    const prs = i => gp.buttons[i]?.pressed;
    // tela de configuração: o primeiro botão apertado vira o comando atual
    if (remap && n === 0) {
      const i = gp.buttons.findIndex((b, j) => b.pressed && !prevBtn[j]);
      prevBtn = gp.buttons.map(b => b.pressed);
      if (i >= 0) remapPress(gp.id, i);
      return;
    }
    const m = padMap(gp.id);
    let ax = gp.axes[0] || 0;
    ax = Math.abs(ax) < 0.18 ? 0 : Math.sign(ax) * (Math.abs(ax) - 0.18) / 0.82;
    let dp = (prs(15) ? 1 : 0) - (prs(14) ? 1 : 0);
    if (!dp && gp.mapping !== 'standard') for (const a of [6, 9]) {   // direcional de joystick genérico
      const v = gp.axes[a];
      if (a === 6 && Math.abs(v) > 0.5) dp = Math.sign(v);
      if (a === 9 && v > -1.1 && v < 1.1 && Math.abs(v) > 0.05) { if (v > 0.3 && v < 0.8) dp = -1; else if (v > -0.5 && v < 0) dp = 1; }
    }
    const pUp = any(m.up), pDown = any(m.down), pSteer = dp || ax, pHb = any(m.hb) > 0, pBurn = any(m.burn) > 0;
    if (pUp || pDown || pSteer || pHb || pBurn) padAny = true;
    up = Math.max(up, pUp); down = Math.max(down, pDown);
    if (!steer) steer = pSteer;
    hb ||= pHb; burn ||= pBurn;
    // Start: iniciar / tentar de novo / reiniciar · Select: menu
    if (n === 0) {
      const edge = i => prs(i) && !prevBtn[i];
      if (edge(9)) {
        if (mode === 'menu') $('form').requestSubmit();
        else newRun();
      } else if (edge(0) && mode === 'done') newRun();
      if (edge(8) && mode !== 'menu') showMenu();
      prevBtn = gp.buttons.map(b => b.pressed);
    }
  });
  Object.assign(input, { up: Math.min(up, 1), down: Math.min(down, 1), steer: clamp(steer, -1, 1), hb, burn });
  if (mode === 'run') { if (padAny) usedPad = true; if (kbAny) usedKb = true; }
}

// Configurar controle genérico: aperte o botão de cada comando
const REMAP_STEPS = [['up', 'Acelerar'], ['down', 'Frear / ré'], ['burn', 'Burnout'], ['hb', 'Freio de mão']];
function startRemap() {
  const gp = [...(navigator.getGamepads?.() || [])].find(g => g && g.connected);
  if (!gp) { $('padInfo').textContent = 'Conecte o controle e aperte qualquer botão.'; return; }
  remap = { step: 0, map: {} };
  prevBtn = gp.buttons.map(b => b.pressed);
  showRemap();
}
function showRemap() {
  $('padInfo').textContent = remap ? `Aperte o botão para: ${REMAP_STEPS[remap.step][1]}` : '';
}
function remapPress(id, i) {
  const [k] = REMAP_STEPS[remap.step];
  if (Object.values(remap.map).some(v => v[0] === i)) return; // botão já usado
  remap.map[k] = [i];
  if (++remap.step >= REMAP_STEPS.length) {
    try { localStorage.setItem(PAD_KEY + id, JSON.stringify(remap.map)); } catch {}
    remap = null; padStatus('Controle configurado ✓');
  } else showRemap();
}
let padMsg = '', padMsgT = 0;
function padStatus(extra) {
  if (extra) { padMsg = extra; padMsgT = 3; }
  padDiag();
}
// Diagnóstico ao vivo no menu: mostra o controle detectado e o que está apertado
function padDiag() {
  if (remap) return;
  const gps = [...(navigator.getGamepads?.() || [])].filter(g => g && g.connected);
  $('padCfg').hidden = !gps.length;
  if (padMsgT > 0) { $('padInfo').textContent = padMsg; return; }
  if (!gps.length) {
    $('padInfo').textContent = navigator.getGamepads
      ? '🎮 Nenhum controle detectado. Com esta página em foco, aperte um botão do controle.'
      : '🎮 Este navegador não suporta controle. Use Chrome, Edge ou Firefox.';
    return;
  }
  $('padInfo').textContent = gps.map(gp => {
    const on = gp.buttons.map((b, i) => b.pressed ? i : -1).filter(i => i >= 0);
    const ax = gp.axes.slice(0, 2).map(v => v.toFixed(1)).join(' ');
    return `🎮 ${gp.id.slice(0, 40)} · ${gp.mapping === 'standard' ? 'padrão' : 'genérico'} · botões: ${on.join(' ') || '—'} · eixos: ${ax}`;
  }).join(' | ');
}
addEventListener('gamepadconnected', () => padStatus());
addEventListener('gamepaddisconnected', () => { remap = null; padStatus(); });

// ---------- Estado da corrida ----------
let mode = 'menu';          // menu | count | run | done
let player = '';
let S;                      // estado do carro e das manobras
const $ = id => document.getElementById(id);

function resetState() {
  S = {
    x: START.x, z: START.z, h: START.h, vx: 0, vz: 0, yaw: 0, steer: 0,
    hbWas: false, hbDir: 1, t: 0, countT: 3, done: {}, nDone: 0,
    burn: 0, boost: 0, spin: false, ep: null, slalom: { n: 0 }, boxArmed: false, corners: new Set(),
    camH: START.h, cam: null, slide: 0, toastT: 0,
  };
  for (const c of CONES) c.wob = 0;
  cornerMarks.forEach(m => m.material.color.set(0x8a7a55));
}
resetState();

function buildList() {
  $('list').innerHTML = TASKS.map(([id, name, note]) =>
    `<li id="t-${id}">${name}${note ? `<small>${note}</small>` : ''}</li>`).join('');
}
buildList();

function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); S.toastT = 1.4; }

function complete(id) {
  if (S.done[id] || mode !== 'run') return;
  S.done[id] = true; S.nDone++;
  $('t-' + id).classList.add('ok');
  toast(TASKS.find(t => t[0] === id)[1] + ' ✓');
  if (S.nDone === TASKS.length) finish(true);
}

function newRun() {
  resetState(); buildList();
  usedPad = false; usedKb = false;
  mode = 'count';
  $('start').hidden = true; $('end').hidden = true; $('hudwrap').hidden = false;
  $('timer').classList.remove('warn'); $('timer').textContent = '0,00';
  audioStart();
}

function showMenu() {
  mode = 'menu'; resetState();
  $('end').hidden = true; $('hudwrap').hidden = true; $('start').hidden = false;
  renderRank('rank', 'src');
  $('name').focus();
}

const fmt = t => t.toFixed(2).replace('.', ',');

async function finish(ok) {
  mode = 'done';
  const t = Math.min(S.t, LIMIT);
  $('end').hidden = false;
  if (ok) {
    $('endTitle').textContent = 'Aprovado, ' + player;
    $('endTitle').className = '';
    $('endTime').textContent = fmt(t) + ' s';
    $('endTime').className = 'big';
    $('endMsg').textContent = 'Salvando no ranking…';
    await submit(player, t, usedPad ? 'controle' : 'teclado');
    const list = await renderRank('rank2', 'src2', t);
    const pos = list.findIndex(r => r.name.toLowerCase() === player.toLowerCase());
    $('endMsg').textContent = pos >= 0 ? `Você está em ${pos + 1}º lugar.` : 'Tempo registrado.';
  } else {
    $('endTitle').textContent = 'Reprovado';
    $('endTime').textContent = 'Tempo esgotado';
    $('endTime').className = 'big fail';
    $('endMsg').textContent = `Você fez ${S.nDone} de ${TASKS.length} manobras. Tente de novo.`;
    renderRank('rank2', 'src2');
  }
  $('again').focus();
}

async function renderRank(tableId, srcId, myTime) {
  const tb = $(tableId).tBodies[0];
  tb.innerHTML = '<tr><td></td><td>Carregando…</td><td></td></tr>';
  const list = await top(10);
  tb.innerHTML = '';
  if (!list.length) tb.innerHTML = '<tr><td></td><td>Ninguém passou ainda. Seja o primeiro.</td><td></td></tr>';
  list.forEach((r, i) => {
    const tr = tb.insertRow();
    if (myTime !== undefined && r.name.toLowerCase() === player.toLowerCase()) tr.className = 'me';
    tr.insertCell().textContent = (i + 1) + 'º';
    tr.insertCell().textContent = r.name;
    const dev = tr.insertCell(); dev.className = 'dev';
    if (r.input) { dev.textContent = r.input === 'controle' ? '🎮' : '⌨️'; dev.title = r.input; }
    tr.insertCell().textContent = fmt(r.time) + ' s';
  });
  $(srcId).textContent = isOnline() ? 'Ranking online' : 'Ranking local (só neste navegador)';
  return list;
}

$('form').addEventListener('submit', e => {
  e.preventDefault();
  player = $('name').value.trim().slice(0, 16);
  if (!player) return;
  try { localStorage.setItem('garagem60.name', player); } catch {}
  $('name').blur();
  newRun();
});
$('again').onclick = () => newRun();
$('menu').onclick = () => showMenu();
$('padCfg').onclick = () => startRemap();
padStatus();
try { $('name').value = localStorage.getItem('garagem60.name') || ''; } catch {}
ready.then(() => renderRank('rank', 'src'));

// ---------- Física ----------
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

function collide() {
  const fx = Math.cos(S.h), fz = Math.sin(S.h);
  let hit = 0;
  for (const off of [1.45, 0, -1.45]) {
    for (let iter = 0; iter < 2; iter++) {
      const cx = S.x + fx * off, cz = S.z + fz * off, r = 1.0;
      let nx = 0, nz = 0, pen = 0;
      for (const o of OBST) {
        const px = clamp(cx, o.x - o.hx, o.x + o.hx), pz = clamp(cz, o.z - o.hz, o.z + o.hz);
        const dx = cx - px, dz = cz - pz, d = Math.hypot(dx, dz);
        if (d < r && d > 1e-6 && r - d > pen) { pen = r - d; nx = dx / d; nz = dz / d; }
      }
      if (cx < -HX + r) { pen = -HX + r - cx; nx = 1; nz = 0; }
      if (cx > HX - r) { pen = cx - (HX - r); nx = -1; nz = 0; }
      if (cz < -HZ + r) { pen = -HZ + r - cz; nx = 0; nz = 1; }
      if (cz > HZ - r) { pen = cz - (HZ - r); nx = 0; nz = -1; }
      if (!pen) break;
      S.x += nx * pen; S.z += nz * pen;
      const vn = S.vx * nx + S.vz * nz;
      if (vn < 0) { S.vx -= 1.35 * vn * nx; S.vz -= 1.35 * vn * nz; S.vx *= 0.8; S.vz *= 0.8; hit = Math.max(hit, -vn); }
      S.yaw *= 0.6;
    }
  }
  return hit;
}

function step(dt) {
  const live = mode === 'run';
  const k = live ? input : { up: 0, down: 0, steer: 0 };
  const fx = Math.cos(S.h), fz = Math.sin(S.h), rx = -Math.sin(S.h), rz = Math.cos(S.h);
  let vF = S.vx * fx + S.vz * fz, vL = S.vx * rx + S.vz * rz;
  const steerIn = k.steer;
  S.steer += (steerIn - S.steer) * Math.min(1, 10 * dt);

  // Burnout: parado, segura o botão = roda patina e solta fumaça; ao soltar, arranca forte.
  // Andando, o botão dá mais tração bruta e solta a traseira.
  const burnHold = k.burn && !k.down;
  const parked = burnHold && (S.burn > 0 || Math.abs(vF) < 2.5);
  S.spin = false;
  if (parked) {
    vF *= Math.exp(-5 * dt);
    S.burn += dt; S.spin = true;
    if (S.burn > 0.9) complete('burnout');
  } else {
    if (S.burn > 0.25 && !k.down) S.boost = 0.25 + Math.min(S.burn, 1.5) * 0.5;   // largada
    S.burn = 0;
    if (S.boost > 0) { S.boost -= dt; if (k.down) S.boost = 0; else { vF += 20 * dt; S.spin = true; } }
    if (burnHold) { vF += vF < -0.5 ? 26 * dt : 24 * (1 - vF / 40) * dt; S.spin = true; }
    else if (k.up) vF += (vF < -0.5 ? 22 : 16 * (1 - vF / 48)) * k.up * dt;
    if (k.down) vF -= (vF > 0.5 ? 24 : 9) * k.down * dt;
    if (!k.up && !k.down && !burnHold && !(S.boost > 0)) vF -= vF * 0.45 * dt + Math.sign(vF) * Math.min(Math.abs(vF), 1.2 * dt);
  }
  vF = Math.max(vF, -16);
  if (k.hb) vF -= Math.sign(vF) * Math.min(Math.abs(vF), 6 * dt);

  const grip = k.hb ? 1.2 : S.spin && !parked ? 2.4 : 7.5;
  vL *= Math.exp(-grip * dt);

  const speed = Math.hypot(S.vx, S.vz);
  const dir = vF >= 0 ? 1 : -1;
  let target;
  if (k.hb) {
    if (!S.hbWas) S.hbDir = speed > 1 ? dir : 1;
    target = S.steer * 3.4 * clamp(speed / 5, 0, 1) * S.hbDir;
  } else {
    const sf = clamp(Math.abs(vF) / 7, 0, 1) * (1 - 0.35 * clamp(Math.abs(vF) / 45, 0, 1));
    target = S.steer * 2.3 * sf * dir;
    if (parked) target = S.steer * 1.5;            // gira no próprio eixo com a traseira patinando
    else if (S.spin) target *= 1.45;               // traseira sai mais
  }
  S.hbWas = !!k.hb;
  S.yaw += (target - S.yaw) * Math.min(1, (k.hb ? 5 : 8) * dt);
  S.h += S.yaw * dt;

  S.vx = fx * vF + rx * vL; S.vz = fz * vF + rz * vL;
  const px = S.x;
  S.x += S.vx * dt; S.z += S.vz * dt;
  collide();

  S.slide = Math.abs(vL);
  if (!live) return;

  // --- detecção das manobras ---
  // giros: acumula rotação enquanto o carro gira rápido
  const vFnow = S.vx * Math.cos(S.h) + S.vz * Math.sin(S.h);
  if (Math.abs(S.yaw) > 0.9) {
    if (!S.ep) S.ep = { acc: 0, back: vFnow < -4, hb: false, q: 0, v0: speed };
    S.ep.acc += S.yaw * dt; S.ep.q = 0; if (k.hb) S.ep.hb = true;
  } else if (S.ep && (S.ep.q += dt) > 0.35) S.ep = null;
  if (S.ep) {
    const a = Math.abs(S.ep.acc);
    if (S.ep.hb && a > 1.2 && S.ep.v0 > 6) complete('freio');
    if (S.ep.hb && !S.ep.back && a > 2.9) complete('c180');
    if (S.ep.hb && a > 5.9) complete('c360');
    if (S.ep.back && a > 2.6 && vFnow > 1.5) complete('jturn');
  }

  if (speed * 3.6 >= 100) complete('speed');

  // frenagem: entra rápido na faixa e para dentro dela
  const inBox = Math.abs(S.x - BOX.x) < BOX.hx && Math.abs(S.z - BOX.z) < BOX.hz;
  if (inBox && speed * 3.6 > 50) S.boxArmed = true;
  if (!inBox) S.boxArmed = false;
  if (inBox && S.boxArmed && speed < 0.4) complete('brake');

  // slalom: cruza a linha de cada cone, alternando os lados
  const sl = S.slalom;
  CONES.forEach((c, i) => {
    if ((px - c.x) * (S.x - c.x) > 0 || px === S.x) return;
    const dz = S.z - c.z;
    if (Math.abs(dz) > 8) return;
    if (Math.abs(dz) < 1.15) { c.wob = 1; sl.n = 0; if (!S.done.slalom) toast('Cone!'); return; }
    const side = Math.sign(dz), d = Math.sign(S.x - px);
    if (sl.n > 0 && i === sl.last + sl.dir && d === sl.dir && side !== sl.side) sl.n++;
    else { sl.n = 1; sl.dir = d; }
    sl.last = i; sl.side = side;
    if (sl.n >= CONES.length) complete('slalom');
  });

  // volta: 4 cantos e de volta à largada
  CORNERS.forEach(([cx, cz], i) => {
    if (Math.hypot(S.x - cx, S.z - cz) < 7 && !S.corners.has(i)) { S.corners.add(i); cornerMarks[i].material.color.set(0xffd400); }
  });
  if (S.corners.size === 4 && Math.hypot(S.x - START.x, S.z - START.z) < 7) complete('lap');
}

// ---------- Minimapa ----------
const mini = $('mini').getContext('2d');
function drawMini() {
  const W = 200, H = 124, sx = W / (HX * 2), sz = H / (HZ * 2);
  const X = x => (x + HX) * sx, Z = z => (z + HZ) * sz;
  mini.clearRect(0, 0, W, H);
  mini.fillStyle = '#6b6356';
  for (const o of OBST) mini.fillRect(X(o.x - o.hx), Z(o.z - o.hz), o.hx * 2 * sx, o.hz * 2 * sz);
  mini.fillStyle = S.done.brake ? '#5a5040' : '#e8251a';
  mini.fillRect(X(BOX.x - BOX.hx), Z(BOX.z - BOX.hz), BOX.hx * 2 * sx, BOX.hz * 2 * sz);
  mini.fillStyle = S.done.slalom ? '#5a5040' : '#ff8a00';
  for (const c of CONES) mini.fillRect(X(c.x) - 1.5, Z(c.z) - 1.5, 3, 3);
  CORNERS.forEach(([x, z], i) => {
    mini.strokeStyle = S.corners.has(i) ? '#ffd400' : '#8a7a55';
    mini.beginPath(); mini.arc(X(x), Z(z), 7 * sx, 0, 7); mini.stroke();
  });
  mini.fillStyle = '#eee'; mini.fillRect(X(START.x + 3) - 1, Z(-3), 2, 6 * sz);
  mini.save(); mini.translate(X(S.x), Z(S.z)); mini.rotate(S.h);
  mini.fillStyle = '#fff'; mini.beginPath(); mini.moveTo(5, 0); mini.lineTo(-4, -3.5); mini.lineTo(-4, 3.5); mini.fill();
  mini.restore();
}

// ---------- Loop ----------
let last = performance.now(), acc = 0, menuT = 0, menuDiagT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;

  if (mode === 'count') {
    S.countT -= dt;
    $('count').textContent = S.countT > 0 ? Math.ceil(S.countT) : 'JÁ!';
    if (S.countT <= 0) mode = 'run';
  } else if (S.countT > -0.7) { S.countT -= dt; if (S.countT <= -0.7) $('count').textContent = ''; }

  pollInput();
  if (padMsgT > 0) padMsgT -= dt;
  if (mode === 'menu' && (menuDiagT -= dt) <= 0) { menuDiagT = 0.15; padDiag(); }
  acc += dt;
  while (acc >= 1 / 120) { step(1 / 120); acc -= 1 / 120; }

  if (mode === 'run') {
    S.t += dt;
    $('timer').textContent = fmt(Math.min(S.t, LIMIT));
    $('timer').classList.toggle('warn', S.t > LIMIT - 10);
    if (S.t >= LIMIT) finish(false);
  }
  if (S.toastT > 0 && (S.toastT -= dt) <= 0) $('toast').classList.remove('on');

  // carro
  car.position.set(S.x, 0, S.z);
  car.rotation.y = -S.h;
  const w = car.userData.wheels;
  w[0].rotation.y = w[1].rotation.y = -S.steer * 0.45;
  const speed = Math.hypot(S.vx, S.vz);
  $('speed').firstChild.nodeValue = Math.round(speed * 3.6);

  // fumaça
  const fx = Math.cos(S.h), fz = Math.sin(S.h), rx = -fz, rz = fx;
  const burning = S.spin;
  if ((burning || S.slide > 3.5) && Math.random() < 0.7) {
    for (const s of [-1, 1]) puff(S.x - fx * 1.5 + rx * s * 0.9, S.z - fz * 1.5 + rz * s * 0.9, burning ? 1 : 0.6);
  }
  for (const p of smoke) {
    if (!p.s.visible) continue;
    p.life -= dt / p.max;
    if (p.life <= 0) { p.s.visible = false; continue; }
    p.s.position.y += p.vy * dt;
    const sz = p.size + (1 - p.life) * 2.6;
    p.s.scale.set(sz, sz, 1);
    p.s.material.opacity = p.life * 0.55 * p.pow;
  }
  for (const c of CONES) {
    if (c.wob > 0) { c.wob = Math.max(0, c.wob - dt * 1.5); c.mesh.rotation.z = Math.sin(c.wob * 20) * c.wob * 0.5; }
  }

  // som
  if (ac && engGain) {
    const vF = S.vx * fx + S.vz * fz, gear = Math.abs(vF) % 12;
    const f = burning ? 150 + Math.random() * 10 : 48 + gear * 7 + Math.abs(vF) * 1.6 + (input.up && mode === 'run' ? 14 : 0);
    eng.frequency.setTargetAtTime(f, ac.currentTime, 0.05);
    scrGain.gain.setTargetAtTime(mode === 'run' ? clamp((burning ? 6 : S.slide - 2.5) / 6, 0, 0.6) : 0, ac.currentTime, 0.05);
    engGain.gain.setTargetAtTime(mode === 'menu' ? 0 : 0.5, ac.currentTime, 0.1);
  }

  // câmera
  if (mode === 'menu') {
    menuT += dt * 0.12;
    camera.position.set(S.x + Math.cos(menuT) * 9, 3.2, S.z + Math.sin(menuT) * 9);
    camera.lookAt(S.x, 1, S.z);
    S.camH = S.h; S.cam = null;
  } else {
    S.camH += angDiff(S.h, S.camH) * Math.min(1, 3.5 * dt);
    const tx = S.x - Math.cos(S.camH) * 8.5, tz = S.z - Math.sin(S.camH) * 8.5;
    if (!S.cam) S.cam = new THREE.Vector3(tx, 3.4, tz);
    S.cam.x += (tx - S.cam.x) * Math.min(1, 8 * dt);
    S.cam.z += (tz - S.cam.z) * Math.min(1, 8 * dt);
    camera.position.copy(S.cam);
    camera.lookAt(S.x + Math.cos(S.camH) * 3, 1.1, S.z + Math.sin(S.camH) * 3);
    drawMini();
  }

  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
window.__g = { get S() { return S; }, get mode() { return mode; }, keys, input };
