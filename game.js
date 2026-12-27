// Deer on the High Street: hunt the escaped herd, or be the deer. Units are metres; x is east, z is south, origin at the Magna Carta fountain.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.186.1/build/three.module.min.js';

const $ = id => document.getElementById(id), { sin, cos, PI, hypot, min, max, abs, atan2, floor, round, random } = Math;
const clamp = (v, a, b) => max(a, min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const turn = (a, b) => { let d = (b - a) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; return d; };
let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const pick = a => a[floor(rnd() * a.length)];
const LIM = { x0: -615, x1: 445, z0: -305, z1: 405 };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ============ renderer, sky, light ============ */
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true });
renderer.setPixelRatio(min(devicePixelRatio, 1.75));
renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(58, 1, .15, 1500);
scene.fog = new THREE.Fog(0xc4d8e4, 140, 620);
const hemi = new THREE.HemisphereLight(0xdcecff, 0x8a8468, 1.6), sun = new THREE.DirectionalLight(0xfff0d8, 3);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .06;
Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 320 });
scene.add(hemi, sun, sun.target);
const skyU = { top: { value: new THREE.Color() }, bot: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, glow: { value: new THREE.Color() }, stars: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform vec3 top,bot,sunDir,glow;uniform float stars;varying vec3 d;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(bot,top,pow(y,.55));float s=max(dot(v,sunDir),0.);c+=glow*(pow(s,6.)*.25+pow(s,900.)*3.);
  if(v.y>.02){vec2 p=v.xz/(v.y+.12)*1.6;float f=n(p)*.5+n(p*2.1)*.28+n(p*4.3)*.15+n(p*9.)*.07;float a=smoothstep(.5,.78,f)*smoothstep(.02,.2,v.y);c=mix(c,mix(bot,vec3(1.),.55-stars*.5),a*.75);
  vec2 q=floor(v.xz/(v.y+.3)*140.);c+=stars*step(.9975,h(q))*(1.-a);}
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  }` }));
sky.renderOrder = -100; scene.add(sky);

/* ============ textures ============ */
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
const tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
const noise = (g, w, h, a, n, s = 2) => { for (let i = 0; i < n; i++) { g.fillStyle = rnd() < .5 ? `rgba(0,0,0,${a * rnd()})` : `rgba(255,255,255,${a * rnd()})`; g.fillRect(rnd() * w, rnd() * h, s, s); } };
const brick = (g, w, h, cols, mortar) => { g.fillStyle = mortar; g.fillRect(0, 0, w, h); const ch = h / 80, bw = w / 52; for (let r = 0; r < 80; r++) for (let i = -1; i < 53; i++) { g.fillStyle = pick(cols); g.fillRect((i + (r % 2) * .5) * bw, r * ch, bw - 1.4, ch - 1.3); } };
const WALL = {
  red: g => brick(g, 2048, 1024, ['#97503c', '#a35a43', '#8d4836', '#a9644c', '#7f4031', '#9b553f'], '#b9a593'),
  yellow: g => brick(g, 2048, 1024, ['#c3a878', '#b89c6c', '#cdb487', '#ad9266', '#bfa57a', '#a58d68'], '#cfc4ad'),
  modern: g => brick(g, 2048, 1024, ['#8f5a47', '#86523f', '#96614d', '#7c4b3b'], '#8a7468'),
  modernY: g => brick(g, 2048, 1024, ['#cbbd9e', '#c2b392', '#d3c6a9', '#b8a987'], '#cfc6b2'),
  white: g => { g.fillStyle = '#efeade'; g.fillRect(0, 0, 2048, 1024); noise(g, 2048, 1024, .05, 26000, 3); for (let i = 0; i < 70; i++) { g.fillStyle = 'rgba(90,80,60,.035)'; g.fillRect(rnd() * 2048, 0, 4 + rnd() * 18, 1024); } },
};
// One tile is 4 bays x 2 storeys, each 512px square standing for about 3m.
const glass = (g, x, y, w, h) => { const l = g.createLinearGradient(x, y, x + w, y + h); l.addColorStop(0, '#5d7484'); l.addColorStop(.5, '#2d3c47'); l.addColorStop(1, '#40525d'); g.fillStyle = l; g.fillRect(x, y, w, h); if (rnd() < .6) { g.fillStyle = 'rgba(238,232,215,.55)'; const c = w * (.12 + rnd() * .14); g.fillRect(x, y, c, h); g.fillRect(x + w - c, y, c, h); } };
const sash = (g, x, y, kind) => {
  const modern = kind.startsWith('modern'), w = modern ? 250 : 178, h = modern ? 330 : 256, X = x + 256 - w / 2, Y = y + (modern ? 92 : 118);
  if (!modern && kind !== 'white') { g.fillStyle = kind === 'red' ? '#c9b99c' : '#b06a4c'; g.beginPath(); g.moveTo(X - 26, Y - 44); g.lineTo(X + w + 26, Y - 44); g.lineTo(X + w + 6, Y - 6); g.lineTo(X - 6, Y - 6); g.fill(); }
  g.fillStyle = modern ? '#33383b' : '#f7f5ee'; g.fillRect(X - 10, Y - 10, w + 20, h + 20); glass(g, X, Y, w, h);
  g.fillStyle = modern ? '#33383b' : '#f7f5ee';
  if (modern) { g.fillRect(X + w * .5 - 5, Y, 10, h); g.fillRect(X, Y + h * .72, w, 8); }
  else { g.fillRect(X, Y + h / 2 - 6, w, 12); for (const f of [1 / 3, 2 / 3]) g.fillRect(X + w * f - 3, Y, 6, h); for (const f of [.25, .75]) g.fillRect(X, Y + h * f - 2, w, 5); }
  g.fillStyle = modern ? '#6b6f70' : '#d9d2c0'; g.fillRect(X - 26, Y + h + 8, w + 52, 18); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(X - 26, Y + h + 26, w + 52, 7); g.fillRect(X, Y, w, 10); g.fillRect(X, Y, 7, h);
  return [X, Y, w, h];
};
const arch = (g, x, y, w, h, frame) => { const p = i => { g.beginPath(); g.moveTo(x - i, y + h + i); g.lineTo(x - i, y + w / 2); g.arc(x + w / 2, y + w / 2, w / 2 + i, PI, 0); g.lineTo(x + w + i, y + h + i); g.closePath(); }; p(16); g.fillStyle = frame; g.fill(); p(0); g.fillStyle = '#33434d'; g.fill(); g.save(); p(0); g.clip(); g.fillStyle = '#e8e2d2'; for (let i = 1; i < 4; i++) g.fillRect(x + w * i / 4 - 2, y, 4, h); for (let i = 1; i < 9; i++) g.fillRect(x, y + h * i / 9, w, 4); g.restore(); };
const M = {}, lit = [], std = o => new THREE.MeshStandardMaterial({ roughness: .92, ...o });
for (const [k, f] of Object.entries(WALL)) {
  const base = canvas(2048, 1024, f); M[k + 'P'] = std({ map: tex(base), vertexColors: true });
  const glow = canvas(512, 256, g => { g.fillStyle = '#000'; g.fillRect(0, 0, 512, 256); });
  const win = canvas(2048, 1024, g => { g.drawImage(base, 0, 0); const e = glow.getContext('2d'); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const [x, y, w, h] = sash(g, i * 512, j * 512, k); if (rnd() < .5) { e.fillStyle = pick(['#ffcf86', '#ffe0a8', '#f7b869']); e.fillRect(x / 4, y / 4, w / 4, h / 4); e.fillStyle = '#0006'; e.fillRect(x / 4 + w / 8 - 1, y / 4, 2, h / 4); e.fillRect(x / 4, y / 4 + h / 8, w / 4, 2); } } });
  M[k] = std({ map: tex(win), emissiveMap: tex(glow), emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true }); lit.push([M[k], 1]);
}
for (const k of ['red', 'yellow']) M[k + 'C'] = std({ map: tex(canvas(1024, 1024, g => { g.drawImage(M[k + 'P'].map.image, 0, 0, 1024, 1024); for (const x of [150, 662]) arch(g, x, 230, 212, 610, '#d8ccb2'); })), vertexColors: true });
const tiles = (cols, n) => canvas(512, 512, g => { const h = 512 / n, w = 512 / n * .8; for (let r = 0; r < n; r++) for (let i = -1; i < n * 1.3; i++) { g.fillStyle = pick(cols); g.fillRect((i + (r % 2) / 2) * w, r * h, w - 1, h - 1.5); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect((i + (r % 2) / 2) * w, r * h + h - 3, w, 2.5); } });
M.tile = std({ map: tex(tiles(['#7d4a37', '#86513c', '#744231', '#8d5a45', '#6d4233'], 18)), vertexColors: true, side: THREE.DoubleSide });
M.slate = std({ map: tex(tiles(['#59626b', '#525a63', '#626b74', '#4c545c'], 16)), vertexColors: true, side: THREE.DoubleSide, roughness: .7 });
M.flat = std({ color: 0x8b8d8b, vertexColors: true, side: THREE.DoubleSide });
M.solid = std({ vertexColors: true });
const speck = (base, a, n, s) => tex(canvas(512, 512, g => { g.fillStyle = base; g.fillRect(0, 0, 512, 512); noise(g, 512, 512, a, n, s); }));
const slabs = (cols, joint, nx, ny) => tex(canvas(512, 512, g => { g.fillStyle = joint; g.fillRect(0, 0, 512, 512); const w = 512 / nx, h = 512 / ny; for (let r = 0; r < ny; r++) for (let i = -1; i <= nx; i++) { g.fillStyle = pick(cols); g.fillRect((i + (r % 2) / 2) * w + 1, r * h + 1, w - 2, h - 2); } noise(g, 512, 512, .07, 5000); }));
const gm = o => new THREE.MeshStandardMaterial({ roughness: 1, depthWrite: false, ...o });
const G = {
  grass: gm({ map: tex(canvas(1024, 1024, g => { g.fillStyle = '#6a8a45'; g.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 30000; i++) { g.strokeStyle = pick(['#5c7c3a', '#76964e', '#668840', '#7f9c56', '#55743a']); g.globalAlpha = .5; const x = rnd() * 1024, y = rnd() * 1024; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd() * 6 - 3, y - 5 - rnd() * 6); g.stroke(); } })) }),
  asphalt: gm({ map: speck('#5b5d5f', .22, 26000, 2) }), park: gm({ map: speck('#6e7072', .2, 20000, 2) }),
  slab: gm({ map: slabs(['#b9b3a7', '#c2bcb0', '#b0aa9f', '#bdb6a8'], '#8f897e', 8, 10) }),
  sett: gm({ map: slabs(['#a5806c', '#9b7663', '#b08b76', '#a98873', '#937062'], '#7c685c', 20, 40) }),
  kerb: gm({ color: 0xc9c6bd }), white: gm({ color: 0xf2f2ec, polygonOffset: true }), yellowL: gm({ color: 0xe0b92e }),
  gravel: gm({ map: speck('#8d8478', .45, 40000, 4) }), pitch: gm({ color: 0x5f8b45 }), water: gm({ color: 0x4d7f92, roughness: .15 }), play: gm({ color: 0x9a5f45 }),
};

/* ============ geometry collector ============ */
class Geo { constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  quad(a, b, c, d, n, uv, col = [1, 1, 1]) { const k = this.p.length / 3; this.p.push(...a, ...b, ...c, ...d); for (let j = 0; j < 4; j++) { this.n.push(...n); this.c.push(...col); } this.u.push(...uv); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  tri(a, b, c, n, uv, col = [1, 1, 1]) { const k = this.p.length / 3; this.p.push(...a, ...b, ...c); for (let j = 0; j < 3; j++) { this.n.push(...n); this.c.push(...col); } this.u.push(...uv); this.i.push(k, k + 1, k + 2); }
  box(x, y, z, w, h, d, a, col) { // centred on x,z with its base at y; a turns it about y
    const C = cos(a), S = sin(a), P = (i, j, k) => [x + i * w / 2 * C + k * d / 2 * S, y + (j + 1) * h / 2, z - i * w / 2 * S + k * d / 2 * C], N = (i, k) => [i * C + k * S, 0, -i * S + k * C], uv = [0, 0, 1, 0, 1, 1, 0, 1];
    this.quad(P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1), N(0, 1), uv, col); this.quad(P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1), N(0, -1), uv, col);
    this.quad(P(1, -1, 1), P(1, -1, -1), P(1, 1, -1), P(1, 1, 1), N(1, 0), uv, col); this.quad(P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1), N(-1, 0), uv, col);
    this.quad(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), [0, 1, 0], uv, col); }
  mesh(mat, shadow = true) { const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['color', this.c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(this.i); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = shadow; return m; } }
// Splits a big static mesh into 130m squares so the camera and shadow pass can skip what they cannot see.
const chunks = (geo, mat) => { const cells = new Map(); for (let t = 0; t < geo.i.length; t += 3) { const [a, b, c] = [geo.i[t], geo.i[t + 1], geo.i[t + 2]], k = floor((geo.p[a * 3] + geo.p[b * 3] + geo.p[c * 3]) / 390) + ',' + floor((geo.p[a * 3 + 2] + geo.p[b * 3 + 2] + geo.p[c * 3 + 2]) / 390); let g = cells.get(k); if (!g) { g = new Geo(); g.map = new Map(); cells.set(k, g); }
  for (const i of [a, b, c]) { let j = g.map.get(i); if (j === undefined) { j = g.p.length / 3; g.map.set(i, j); for (const [d, n] of [['p', 3], ['n', 3], ['u', 2], ['c', 3]]) for (let q = 0; q < n; q++) g[d].push(geo[d][i * n + q]); } g.i.push(j); } }
  for (const g of cells.values()) town.add(g.mesh(mat)); };
const hex = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const pairs = p => { const o = []; for (let i = 0; i < p.length; i += 2) o.push([p[i], p[i + 1]]); return o; };
const inside = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const nearSeg = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1e-9), 0, 1), px = a[0] + dx * t, pz = a[1] + dz * t; return [hypot(x - px, z - pz), px, pz]; };

/* ============ collision grid ============ */
const CELL = 8, grid = new Map(), solids = [], gk = (x, z) => floor(x / CELL) * 4096 + floor(z / CELL);
const addSeg = (a, b, h, poly) => { const s = { a, b, h, poly }; for (let i = floor((min(a[0], b[0]) - 1) / CELL); i <= floor((max(a[0], b[0]) + 1) / CELL); i++) for (let j = floor((min(a[1], b[1]) - 1) / CELL); j <= floor((max(a[1], b[1]) + 1) / CELL); j++) { const k = i * 4096 + j; (grid.get(k) || grid.set(k, []).get(k)).push(s); } };
const addPost = (x, z, r, h) => addSeg([x, z], [x, z + .01], h, null), around = (x, z) => grid.get(gk(x, z)) || [];
const pgrid = new Map(), addPoly = p => { const xs = p.map(q => q[0]), zs = p.map(q => q[1]); for (let i = floor(min(...xs) / 16); i <= floor(max(...xs) / 16); i++) for (let j = floor(min(...zs) / 16); j <= floor(max(...zs) / 16); j++) { const k = i * 4096 + j; (pgrid.get(k) || pgrid.set(k, []).get(k)).push(p); } };
const indoors = (x, z) => (pgrid.get(floor(x / 16) * 4096 + floor(z / 16)) || []).find(p => inside(x, z, p));
const heights = new Map();
function collide(o, r, y) { // push a circle out of walls it cannot clear at height y
  let hit = false;
  for (let k = 0; k < 2; k++) for (const s of [...around(o.x, o.z)]) { if (y > s.h - .25) continue; const [d, px, pz] = nearSeg(o.x, o.z, s.a, s.b); if (d < r) { hit = true; const f = d || 1e-4; o.x = px + (o.x - px) / f * r; o.z = pz + (o.z - pz) / f * r; } }
  const p = indoors(o.x, o.z); if (p) { hit = true; let b = [1e9]; p.forEach((q, i) => { const d = nearSeg(o.x, o.z, q, p[(i + 1) % p.length]); if (d[0] < b[0]) b = d; }); const l = b[0] || 1; o.x = b[1] + (b[1] - o.x) / l * r; o.z = b[2] + (b[2] - o.z) / l * r; }
  return hit;
}

/* ============ load ============ */
const D = await fetch('egham.json').then(r => r.json()).catch(e => { $('go').textContent = 'Could not load the map'; throw e; });
const by = t => D.filter(r => r.t === t), roads = by('r').map(r => ({ ...r, p: pairs(r.p) })), nodes = by('n');
const town = new THREE.Group(); scene.add(town);

/* ---- ground, painted in layers so nothing z-fights ---- */
let layer = -90;
const ground = (geo, mat) => { if (!geo.p.length) return; const m = geo.mesh(mat); m.castShadow = false; m.renderOrder = layer++; m.frustumCulled = false; town.add(m); };
const fillPoly = (geo, p, s) => { const v = p.map(q => new THREE.Vector2(...q)), k = geo.p.length / 3; for (const q of p) { geo.p.push(q[0], 0, q[1]); geo.n.push(0, 1, 0); geo.u.push(q[0] / s, q[1] / s); geo.c.push(1, 1, 1); } for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(v, [])) { const A = p[a], B = p[b], C = p[c], up = (B[1] - A[1]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[1] - A[1]) > 0; geo.i.push(k + a, k + (up ? b : c), k + (up ? c : b)); } };
const ribbon = (geo, p, w, s, off = 0, caps = true) => {
  for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i], l = hypot(bx - ax, bz - az); if (l < .05) continue; const nx = -(bz - az) / l, nz = (bx - ax) / l, h = w / 2, P = (x, z, o) => [x + nx * o, 0, z + nz * o]; const q = [P(ax, az, off - h), P(ax, az, off + h), P(bx, bz, off + h), P(bx, bz, off - h)]; geo.quad(...q, [0, 1, 0], q.flatMap(v => [v[0] / s, v[2] / s])); }
  if (caps) for (const [x, z] of p) { const n = 10, c = []; for (let i = 0; i < n; i++) c.push([x + cos(i / n * 2 * PI) * w / 2, z + sin(i / n * 2 * PI) * w / 2]); fillPoly(geo, c, s); }
};
{ const g = new Geo(); fillPoly(g, [[-1600, -1600], [1600, -1600], [1600, 1600], [-1600, 1600]], 9); ground(g, G.grass);
  const A = {}, area = (k, s) => { A[k] = new Geo(); for (const a of by('a')) if (a.k === k) fillPoly(A[k], pairs(a.p), s); return A[k]; };
  ground(area('pave', 4), G.slab); ground(area('grass', 9), G.grass); ground(area('wood', 9), G.grass); ground(area('pitch', 9), G.pitch); ground(area('play', 9), G.play); ground(area('water', 9), G.water); ground(area('park', 5), G.park);
  const pave = new Geo(), sett = new Geo(), kerb = new Geo(), tar = new Geo(), foot = new Geo(), wl = new Geo(), yl = new Geo(), rail = new Geo();
  const main = /primary|secondary|tertiary|residential|unclassified|living/;
  for (const r of roads) {
    if (r.c === 'precinct') { ribbon(pave, r.p, 15, 4); ribbon(sett, r.p, r.w, 4); }
    else if (r.c === 'pedestrian') ribbon(sett, r.p, 5, 4);
    else if (r.c === 'service' || r.c === 'track') ribbon(tar, r.p, r.w, 5);
    else if (main.test(r.c)) { ribbon(r.c === 'primary' ? kerb : pave, r.p, r.w + (r.c === 'primary' ? .6 : r.n === 'High Street' ? 7 : 4.2), 4); if (r.c !== 'primary') ribbon(kerb, r.p, r.w + .36, 4); ribbon(tar, r.p, r.w, 5); }
    else ribbon(foot, r.p, r.w, 4);
    const len = r.p.slice(1).reduce((s, q, i) => s + hypot(q[0] - r.p[i][0], q[1] - r.p[i][1]), 0);
    if (/primary|secondary|tertiary/.test(r.c) && len > 12) { let on = 0; for (let i = 1; i < r.p.length; i++) { const [a, b] = [r.p[i - 1], r.p[i]], l = hypot(b[0] - a[0], b[1] - a[1]); if (r.w > 5) for (let s = 0; s < l; s += .5) { if ((on++ % 12) < 5) { const f = t => [lerp(a[0], b[0], t / l), lerp(a[1], b[1], t / l)]; ribbon(wl, [f(s), f(min(l, s + .5))], .12, 1, 0, false); } } } }
    if (/High Street|Church Road|Station Road/.test(r.n || '') && !/pedestrian|cycle|foot|precinct/.test(r.c) && len > 14) for (const s of [-1, 1]) for (const o of [.25, .5]) ribbon(yl, r.p, .09, 1, s * (r.w / 2 - o), false);
  }
  for (const n of nodes) if (n.k === 'zebra') for (let i = -n.w / 2 + .3; i < n.w / 2; i += 1.1) { const C = cos(n.a), S = sin(n.a), x = n.x - S * i, z = n.z + C * i; ribbon(wl, [[x - C * 1.3, z - S * 1.3], [x + C * 1.3, z + S * 1.3]], .55, 1, 0, false); }
  for (const r of by('rail')) ribbon(rail, pairs(r.p), 4.2, 4);
  ground(rail, G.gravel); ground(foot, G.park); ground(area('square', 4), G.slab); ground(pave, G.slab); ground(kerb, G.kerb); ground(tar, G.asphalt); ground(sett, G.sett); ground(yl, G.yellowL); ground(wl, G.white);
}
/* ---- buildings ---- */
const solid = new Geo(), geos = {}, geo = k => geos[k] ||= new Geo(), blds = by('b').map(b => ({ ...b, p: pairs(b.p) })), ST = 3;
const clip = (p, f) => { const o = []; p.forEach((a, i) => { const b = p[(i + 1) % p.length], fa = f(a), fb = f(b); if (fa <= 0) o.push(a); if (fa * fb < 0) { const t = fa / (fa - fb); o.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]); } }); return o; };
const doors = [], DOOR = ['#1f3a2c', '#7a1f1c', '#1d2f4d', '#2a2a2a', '#5b6f7c', '#e5e1d6', '#4b2c20', '#8a6b2f'].map(hex);
const shops = by('s');
for (const b of blds) {
  const { p } = b, H = b.r === 'canopy' ? 4.6 : b.k === 'stjohns' ? 10 : b.k === 'chapel' ? 6 : b.k === 'garage' ? 2.5 : b.l * ST + (b.k === 'house' ? -.3 : .3); b.h = H;
  const tone = .9 + rnd() * .16, tint = b.m === 'white' ? pick([[1, 1, 1], [1, .97, .88], [.97, .92, .82], [.93, .95, .97], [1, .93, .86]]) : [tone, tone * (.97 + rnd() * .05), tone];
  const cu = cos(b.g), su = sin(b.g); let e0 = 1e9, e1 = -1e9, d0 = 1e9, d1 = -1e9;
  for (const [x, z] of p) { const e = x * cu + z * su, d = -x * su + z * cu; e0 = min(e0, e); e1 = max(e1, e); d0 = min(d0, d); d1 = max(d1, d); }
  const W = (d1 - d0) / 2, sl = min(.8, 4.4 / W) * (b.k === 'stjohns' ? .7 : 1), flat = b.r === 'flat' || b.r === 'canopy';
  // The roof is the minimum of a few sloping planes: two for a gable, four for a hip.
  const pl = flat ? [] : [q => sl * ((-q[0] * su + q[1] * cu) - d0), q => sl * (d1 - (-q[0] * su + q[1] * cu)), ...(b.r === 'hip' ? [q => sl * (q[0] * cu + q[1] * su - e0), q => sl * (e1 - q[0] * cu - q[1] * su)] : [])];
  const top = q => flat ? 0 : max(0, min(...pl.map(f => f(q))));
  if (b.r === 'canopy') { const g = geo('solid0'); for (const y of [H, H + .7]) { const n = g.p.length / 3; fillPoly(g, p, 1); for (let i = n; i < g.p.length / 3; i++) g.p[i * 3 + 1] = y; } p.forEach((a, i) => { const q = p[(i + 1) % p.length], l = hypot(q[0] - a[0], q[1] - a[1]) || 1; g.quad([a[0], H, a[1]], [q[0], H, q[1]], [q[0], H + .7, q[1]], [a[0], H + .7, a[1]], [(q[1] - a[1]) / l, 0, -(q[0] - a[0]) / l], [0, 0, 1, 0, 1, 1, 0, 1]); }); const c = p.reduce((s, q) => [s[0] + q[0] / p.length, s[1] + q[1] / p.length], [0, 0]); for (const q of p.filter((_, i) => i % 3 === 0)) { const x = lerp(q[0], c[0], .2), z = lerp(q[1], c[1], .2); solid.box(x, 0, z, .3, H, .3, 0, [.8, .8, .8]); addPost(x, z, .2, 9); } continue; }
  addPoly(p); heights.set(p, H);
  p.forEach((a, i) => {
    const q = p[(i + 1) % p.length], l = hypot(q[0] - a[0], q[1] - a[1]); if (l < .05) return; addSeg(a, q, 99, p);
    const dx = (q[0] - a[0]) / l, dz = (q[1] - a[1]) / l, n = [dz, 0, -dx], blind = b.b[i] === '1' || l < 1.9 || b.k === 'garage', church = b.k === 'chapel' || b.k === 'stjohns';
    const g = geo(church ? (l > 5 ? b.m + 'C' : b.m + 'P') : b.m + (blind ? 'P' : '')), bays = church ? max(1, round(l / 3.6)) / 2 : blind ? l / 12 : max(1, round(l / 3.1)) / 4, u = floor(rnd() * 4) / 4, v = church ? 1 : H / ST / 2;
    // The first storey has to line up with the texture's lower row; walls are seen from outside so u runs backwards.
    g.quad([q[0], 0, q[1]], [a[0], 0, a[1]], [a[0], H, a[1]], [q[0], H, q[1]], n, [u, 0, u + bays, 0, u + bays, v, u, v], tint);
    if (!flat) { const ts = [0, 1]; for (let x = 0; x < pl.length; x++) for (let y = 0; y < x; y++) { const fa = pl[x](a) - pl[y](a), fb = pl[x](q) - pl[y](q); if (fa * fb < 0) ts.push(fa / (fa - fb)); } ts.sort((x, y) => x - y); const hung = b.k !== 'stjohns' && b.m === 'red' && l > 6 && rnd() < .15, gg = geo(b.m + 'P');
      for (let k = 1; k < ts.length; k++) { const A = [a[0] + dx * l * ts[k - 1], a[1] + dz * l * ts[k - 1]], B = [a[0] + dx * l * ts[k], a[1] + dz * l * ts[k]], ha = top(A), hb = top(B); if (max(ha, hb) > .05) gg.quad([B[0], H, B[1]], [A[0], H, A[1]], [A[0], H + ha, A[1]], [B[0], H + hb, B[1]], n, [0, 0, l * (ts[k] - ts[k - 1]) / 12, 0, l * (ts[k] - ts[k - 1]) / 12, ha / 6, 0, hb / 6], tint); } }
    else if (b.k !== 'garage') { const c = b.m === 'white' ? [.9, .88, .82] : [.72, .7, .66]; solid.box((a[0] + q[0]) / 2 - n[0] * .1, H, (a[1] + q[1]) / 2 - n[2] * .1, l + .1, .5, .3, -atan2(dz, dx), c); }
    // eaves / gutter
    if (!flat && min(top(a), top(q)) < .1 && l > 2) solid.box((a[0] + q[0]) / 2 + n[0] * .12, H - .12, (a[1] + q[1]) / 2 + n[2] * .12, l, .2, .32, -atan2(dz, dx), [.86, .85, .82]);
    if (i === b.f && b.k === 'house') { const at = ((floor(rnd() * max(1, round(l / 3.1))) + .5) / max(1, round(l / 3.1))) * l; doors.push([a[0] + dx * at + n[0] * .06, a[1] + dz * at + n[2] * .06, -atan2(dz, dx) + PI]); }
  });
  if (flat) { const g = geo('flat'), n = g.p.length / 3; fillPoly(g, p, 4); for (let i = n; i < g.p.length / 3; i++) g.p[i * 3 + 1] = H + .05; if (b.l > 2 && W > 5) { const c = [(e0 + e1) / 2, (d0 + d1) / 2], x = c[0] * cu - c[1] * su, z = c[0] * su + c[1] * cu; if (inside(x, z, p)) solid.box(x, H, z, 4, 1.7, 3, -b.g, [.62, .63, .63]); } }
  else {
    const g = geo(b.s ? 'slate' : 'tile'), t = .85 + rnd() * .3, col = [t, t, t];
    pl.forEach((f, i) => { let r = p; pl.forEach((o, j) => { if (i !== j) r = clip(r, q => f(q) - o(q)); }); if (r.length < 3) return; const hx = f([1, 0]) - f([0, 0]), hz = f([0, 1]) - f([0, 0]), L = hypot(hx, 1, hz), n = [-hx / L, 1 / L, -hz / L], k = g.p.length / 3, s = hypot(hx, hz) || 1;
      for (const q of r) { g.p.push(q[0], H + f(q), q[1]); g.n.push(...n); g.u.push((q[0] * hz - q[1] * hx) / s / 4, f(q) / sl * hypot(1, sl) / 4); g.c.push(...col); }
      for (const T of THREE.ShapeUtils.triangulateShape(r.map(q => new THREE.Vector2(...q)), [])) g.i.push(...T.map(x => x + k)); });
    if (b.k !== 'garage' && b.k !== 'stjohns' && b.k !== 'chapel' && W > 2.4) for (const e of e1 - e0 > 9 ? [e0 + 1.1, e1 - 1.1] : [e0 + .6]) { const d = (d0 + d1) / 2 + .5, x = e * cu - d * su, z = e * su + d * cu; if (!inside(x, z, p)) continue; const y = H + top([x, z]) - .5; solid.box(x, y, z, .7, 1.7, 1.1, -b.g, b.m === 'yellow' ? [.55, .42, .25] : [.33, .13, .09]); for (const o of [-.28, .28]) solid.box(x - o * su, y + 1.7, z + o * cu, .24, .4, .24, 0, [.5, .2, .11]); }
  }
}
for (const [x, z, a] of doors) { const S = sin(a), C = cos(a); solid.box(x, 0, z, 1.36, 2.55, .14, a, [.93, .92, .88]); solid.box(x + S * .06, .08, z + C * .06, 1.02, 2.1, .14, a, pick(DOOR)); solid.box(x + S * .35, 0, z + C * .35, 1.4, .14, .8, a, [.6, .58, .54]); }

/* ---- shopfronts with real names ---- */
const BRAND = { Tesco: ['#f4f4f2', '#00539f'], Boots: ['#0b2a6b', '#fff'], 'Boots Opticians': ['#0b2a6b', '#fff'], Costa: ['#6d1f37', '#fff'], Subway: ['#0b5c37', '#ffd23c'], Superdrug: ['#e6337a', '#fff'], Specsavers: ['#0c8a43', '#fff'], Iceland: ['#d3222a', '#fff'], Ladbrokes: ['#d71920', '#fff'], 'William Hill': ['#0c2340', '#f6e94b'], 'Caffè Nero': ['#101418', '#8fc1e3'], 'Holland & Barrett': ['#0b5a41', '#fff'], 'Card Factory': ['#123a8c', '#fff'], Timpson: ['#8a1a20', '#fff'], Starbucks: ['#0a5c43', '#fff'], Everyman: ['#141414', '#f2efe6'], "Domino's": ['#0b648f', '#fff'], Poundstretcher: ['#1d3c8f', '#ffdf3a'], Nationwide: ['#1a2350', '#fff'], 'Blue Cross': ['#16357f', '#fff'], 'British Heart Foundation': ['#d2232a', '#fff'], "Papa John's": ['#0c5a3e', '#fff'], 'The Red Lion': ['#7a1518', '#f3dca0'], 'The Crown': ['#152c23', '#e8cf8c'], "The King's Arms": ['#1a2433', '#e8cf8c'], 'The White Lion': ['#222', '#fff'], Magnet: ['#1b1b1b', '#fff'], "Kaspa's": ['#2a1230', '#ff8ac0'], 'Liberto Lounge': ['#2d4a4a', '#f3dca0'] };
const PAL = [['#20352b', '#f1ead6'], ['#23303f', '#fff'], ['#6b2430', '#f6e8d0'], ['#efe9da', '#252525'], ['#2f5b66', '#fff'], ['#3a3a3a', '#f7d774'], ['#8c5a2b', '#fff6e2'], ['#4f6a3b', '#fff']];
const SN = 128, signC = canvas(2048, 2048, g => { g.textAlign = 'center'; g.textBaseline = 'middle'; shops.forEach((s, i) => { s.col = BRAND[s.n] || pick(PAL); const x = i % 4 * 512, y = floor(i / 4) * 64; g.fillStyle = s.col[0]; g.fillRect(x, y, 512, 64); let f = 42; const serif = /pub|restaurant|jewel|book|funeral|cafe/.test(s.k); do g.font = `700 ${f--}px ${serif ? 'Georgia,serif' : 'Cabin,Arial,sans-serif'}`; while (g.measureText(s.n).width > 480); g.fillStyle = s.col[1]; g.fillText(s.n, x + 256, y + 34); }); });
const frontC = canvas(1024, 512, g => { for (const [i, fr] of ['#2b2f31', '#efece2'].entries()) { const X = i * 512; g.fillStyle = fr; g.fillRect(X, 0, 512, 512); for (const [x, w, d] of [[16, 170], [326, 170], [204, 104, 1]]) { const y = 20, h = d ? 470 : 380, l = g.createLinearGradient(X + x, y, X + x + w, y + h); l.addColorStop(0, '#7d919b'); l.addColorStop(.45, '#36454d'); l.addColorStop(1, '#5a6b70'); g.fillStyle = l; g.fillRect(X + x, y, w, h); if (!d) for (let k = 0; k < 14; k++) { g.fillStyle = pick(['#c78b52', '#d9c9a0', '#8ca27a', '#b2574d', '#6d8ba3', '#e8dfc9']) + 'bb'; const bh = 20 + rnd() * 60; g.fillRect(X + x + 6 + rnd() * (w - 40), y + h - bh - 4, 14 + rnd() * 24, bh); } g.fillStyle = '#ffffff22'; g.beginPath(); g.moveTo(X + x + w * .2, y); g.lineTo(X + x + w * .5, y); g.lineTo(X + x + w * .25, y + h); g.lineTo(X + x, y + h); g.fill(); if (d) { g.fillStyle = '#d8d8d2'; g.fillRect(X + x + w - 18, y + 210, 6, 80); } } } });
const glowC = canvas(256, 128, g => { g.fillStyle = '#000'; g.fillRect(0, 0, 256, 128); for (const X of [0, 128]) { g.fillStyle = '#ffd9a0'; g.fillRect(X + 4, 5, 42, 95); g.fillRect(X + 82, 5, 42, 95); g.fillStyle = '#c99a5c'; g.fillRect(X + 51, 5, 26, 117); } });
const signs = new Geo(), fronts = new Geo();
for (const [i, s] of shops.entries()) {
  const [ax, az, bx, bz] = s.p, l = hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l, n = [dz, 0, -dx], O = (t, o, y) => [ax + dx * t + n[0] * o, y, az + dz * t + n[2] * o], rot = -atan2(dz, dx);
  const units = max(1, round(l / 5)), sty = rnd() < .5 ? 0 : .5; s.x = (ax + bx) / 2; s.z = (az + bz) / 2; s.nx = n[0]; s.nz = n[2];
  for (let k = 0; k < units; k++) { const t0 = l * k / units + (k ? 0 : .12), t1 = l * (k + 1) / units - (k === units - 1 ? .12 : 0); fronts.quad(O(t1, .1, 0), O(t0, .1, 0), O(t0, .1, 2.62), O(t1, .1, 2.62), n, [sty, 0, sty + .5, 0, sty + .5, 1, sty, 1]); }
  const m = O(l / 2, .16, 0), c = hex(s.col[0]); solid.box(m[0], 2.6, m[2], l - .1, .72, .36, rot, c); solid.box(m[0], 3.32, m[2], l, .1, .5, rot, c.map(v => v * .7 + .1));
  for (const t of [.1, l - .1]) { const q = O(t, .1, 0); solid.box(q[0], 0, q[2], .24, 2.6, .26, rot, c.map(v => v * .8 + .05)); }
  const w = min(l - .3, 5.2), hh = min(.62, w / 8 * 1.15), u = i % 4 / 4, v = 1 - floor(i / 4) / 32, y = 2.96; signs.quad(O(l / 2 + w / 2, .352, y - hh / 2), O(l / 2 - w / 2, .352, y - hh / 2), O(l / 2 - w / 2, .352, y + hh / 2), O(l / 2 + w / 2, .352, y + hh / 2), n, [u + .002, v - 1 / 32 + .001, u + .248, v - 1 / 32 + .001, u + .248, v - .001, u + .002, v - .001]);
}
const signT = tex(signC); M.sign = std({ map: signT, emissiveMap: signT, emissive: 0xffffff, emissiveIntensity: 0, polygonOffset: true, polygonOffsetFactor: -1 });
M.front = std({ map: tex(frontC), emissiveMap: tex(glowC), emissive: 0xffffff, emissiveIntensity: 0, roughness: .35 }); lit.push([M.sign, .45], [M.front, 1.1]);
town.add(signs.mesh(M.sign, false), fronts.mesh(M.front)); 

/* ---- landmark models ---- */
const stone = [.78, .73, .62];
const part = (g, m, x, y, z, parent = town) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
const stoneM = std({ color: 0xcfc4ab }), darkM = std({ color: 0x2b2e30, roughness: .6 }), goldM = std({ color: 0xc9a13b, metalness: .6, roughness: .35 });
{ // St John the Baptist: west portico, tower, elliptical drum with clocks, hemispherical dome
  const x = 138, z = 1; solid.box(x + .6, 10, z, 6.4, 5.2, 8, 0, [.62, .5, .32]); for (const y of [10, 15.2]) solid.box(x + .6, y, z, 7, .5, 8.6, 0, stone);
  for (const s of [-1, 1]) for (const e of [-1, 1]) solid.box(x + .6 + s * 3.2, 10.5, z + e * 4, .7, 4.7, .7, 0, stone);
  const drum = part(new THREE.CylinderGeometry(3, 3.2, 3.6, 28), stoneM, x + .6, 17.5, z); drum.scale.x = .8; const dome = part(new THREE.SphereGeometry(3.05, 28, 14, 0, 2 * PI, 0, PI / 2), stoneM, x + .6, 19.3, z); dome.scale.x = .8;
  part(new THREE.CylinderGeometry(.05, .05, 2.6), darkM, x + .6, 23.4, z); part(new THREE.SphereGeometry(.25), goldM, x + .6, 22.7, z); part(new THREE.BoxGeometry(1.3, .35, .05), goldM, x + .6, 24.4, z);
  for (const s of [-1, 1]) for (const e of [-1, 1]) part(new THREE.ConeGeometry(.3, 1.3, 8), stoneM, x + .6 + s * 3, 16.4, z + e * 3.8);
  const clock = tex(canvas(256, 256, g => { g.fillStyle = '#16233a'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill(); g.strokeStyle = '#e2c261'; g.lineWidth = 6; g.stroke(); g.fillStyle = '#e2c261'; g.translate(128, 128); for (let i = 0; i < 12; i++) { g.rotate(PI / 6); g.fillRect(-4, -112, 8, 26); } g.rotate(.9); g.fillRect(-5, -66, 10, 70); g.rotate(2.2); g.fillRect(-4, -98, 8, 102); }));
  for (const [cx, cz, r] of [[-2.55, 0, -PI / 2], [2.55, 0, PI / 2], [0, 3.15, 0], [0, -3.15, PI]]) { const c = part(new THREE.CircleGeometry(1.15, 28), std({ map: clock }), x + .6 + cx, 17.6, z + cz); c.rotation.y = r; }
  for (const s of [-5, -1.8, 1.8, 5]) { part(new THREE.CylinderGeometry(.42, .5, 7.4, 14), stoneM, 133.4, 3.7, z + s); addPost(133.4, z + s, .5, 9); } solid.box(134.4, 7.4, z, 3.2, 1, 12.6, 0, stone);
  const pd = new Geo(); pd.tri([132.8, 8.4, z - 6.4], [132.8, 8.4, z + 6.4], [132.8, 11, z], [-1, 0, 0], [0, 0, 1, 0, .5, 1], stone); pd.quad([132.8, 8.4, z + 6.4], [136, 8.4, z + 6.4], [136, 11, z], [132.8, 11, z], [0, .9, .4], [0, 0, 1, 0, 1, 1, 0, 1], stone); pd.quad([136, 8.4, z - 6.4], [132.8, 8.4, z - 6.4], [132.8, 11, z], [136, 11, z], [0, .9, -.4], [0, 0, 1, 0, 1, 1, 0, 1], stone); town.add(pd.mesh(M.solid));
}
{ // Lychgate: the medieval church's porch, timber on a low brick wall under a tiled gable, on the path to the church
  const g = new THREE.Group(), wood = std({ color: 0x4a3323 }), bm = M.redP.clone(); bm.vertexColors = false; g.position.set(120.3, 0, -43.5); g.rotation.y = atan2(-3.5, -13.3);
  for (const s of [-1, 1]) { const w = part(new THREE.BoxGeometry(.3, .9, 3.4), std({ color: 0x8d4f3b }), s * 1.6, .45, 0, g); for (const e of [-1.5, 0, 1.5]) part(new THREE.BoxGeometry(.2, 1.7, .2), wood, s * 1.6, 1.7, e, g); part(new THREE.BoxGeometry(.24, .24, 3.7), wood, s * 1.6, 2.6, 0, g); const r = part(new THREE.BoxGeometry(2.7, .16, 4.2), std({ color: 0x7d4a37 }), s * .98, 3.45, 0, g); r.rotation.z = -s * .78; }
  for (const e of [-1.5, 1.5]) { part(new THREE.BoxGeometry(3.4, .24, .24), wood, 0, 2.6, e, g); const t = part(new THREE.CylinderGeometry(0, 1.65, 1.6, 3, 1), std({ color: 0xeae3d2 }), 0, 3.4, e, g); t.scale.z = .04; }
  town.add(g); const C = cos(g.rotation.y), S = sin(g.rotation.y), T = (x, z) => [g.position.x + x * C + z * S, g.position.z - x * S + z * C]; for (const s of [-1.6, 1.6]) addSeg(T(s, -1.7), T(s, 1.7), 9, null);
}
const fountain = nodes.find(n => n.k === 'fountain'), jets = [];
{ // Magna Carta fountain: a stone scroll with water running down it
  const { x, z } = fountain; part(new THREE.CylinderGeometry(2.3, 2.5, .5, 32), stoneM, x, .25, z); part(new THREE.CylinderGeometry(2.05, 2.05, .06, 32), std({ color: 0x5b93a6, roughness: .1 }), x, .5, z);
  const g = new THREE.Group(); g.position.set(x, .4, z); g.rotation.y = -.46; const txt = tex(canvas(256, 512, c => { c.fillStyle = '#d9cfb4'; c.fillRect(0, 0, 256, 512); c.fillStyle = '#6d614a'; c.font = 'italic 30px Georgia'; c.textAlign = 'center'; c.fillText('Magna Carta', 128, 50); for (let y = 80; y < 470; y += 13) c.fillRect(24, y, 200 - rnd() * 30, 3); }));
  part(new THREE.BoxGeometry(1.5, 2.7, .28), [stoneM, stoneM, stoneM, stoneM, std({ map: txt }), std({ map: txt })], 0, 1.6, 0, g); for (const y of [.3, 2.98]) { const r = part(new THREE.CylinderGeometry(.27, .27, 1.8, 16), stoneM, 0, y, .05, g); r.rotation.z = PI / 2; }
  const wt = tex(canvas(64, 256, c => { for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(225,245,255,${rnd() * .5})`; c.fillRect(rnd() * 64, rnd() * 256, 1 + rnd() * 2, 20 + rnd() * 60); } })); for (const s of [-1, 1]) { const w = part(new THREE.PlaneGeometry(1.4, 2.6), std({ map: wt, transparent: true, roughness: .1, depthWrite: false }), 0, 1.55, s * .16, g); w.castShadow = false; if (s < 0) w.rotation.y = PI; } jets.push(wt); town.add(g);
  for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * PI, b = (i + 1) / 10 * 2 * PI; addSeg([x + cos(a) * 2.4, z + sin(a) * 2.4], [x + cos(b) * 2.4, z + sin(b) * 2.4], 3, null); } }
{ const n = nodes.find(n => n.k === 'war'); if (n) { for (const [y, w, h, d] of [[0, 1.8, .25, 1.8], [.25, 1.2, .3, 1.2], [.55, .6, .8, .6], [1.35, .28, 2.5, .22], [2.95, 1.05, .28, .2]]) solid.box(n.x, y, n.z, w, h, d, 0, stone); addPost(n.x, n.z, .8, 9); } }
{ // the Red Lion's hanging sign and tile-hung look, plus signs for the other pubs
  for (const s of shops.filter(s => s.k === 'pub')) { const x = s.x + s.nx * .9, z = s.z + s.nz * .9, a = -atan2(s.nz, s.nx); solid.box(x, 4.9, z, 1.5, .08, .08, a, [.1, .1, .1]); solid.box(x + s.nx * .2, 3.7, z + s.nz * .2, .95, 1.1, .08, a, hex(s.col[0])); } }

/* ---- walls, fences, hedges ---- */
for (const l of by('l')) { const p = pairs(l.p), [h, w, c] = l.k === 'hedge' ? [1.4, .8, [.09, .17, .05]] : l.k === 'wall' ? [1.2, .25, [.36, .16, .11]] : [1.35, .07, [.27, .19, .12]]; for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], L = hypot(b[0] - a[0], b[1] - a[1]); if (L < .1) continue; solid.box((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, L + w * .5, h, w, -atan2(b[1] - a[1], b[0] - a[0]), c); addSeg(a, b, h, null); } }

/* ---- trees and furniture ---- */
const forest = (g, m, list, f) => { const cells = Map.groupBy(list, n => floor(n.x / 110) + ',' + floor(n.z / 110)); for (const l of cells.values()) { const o = inst(g, m, l, f); o.computeBoundingSphere(); o.frustumCulled = true; } };
const inst = (g, m, list, f) => { const o = new THREE.InstancedMesh(g, m, list.length), t = new THREE.Object3D(); list.forEach((n, i) => { t.rotation.set(0, 0, 0); t.scale.set(1, 1, 1); f(t, n, i, o); t.updateMatrix(); o.setMatrixAt(i, t.matrix); }); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; town.add(o); return o; };
{ const T = nodes.filter(n => n.k === 'tree'); const cr = new Geo(), v = new THREE.Vector3();
  for (const [x, y, z, r] of [[0, 0, 0, 1], [.62, -.25, .2, .66], [-.5, -.2, .42, .68], [-.1, -.15, -.62, .7], [.1, .55, .05, .66]]) { const g = new THREE.IcosahedronGeometry(r, 1), P = g.attributes.position, k = cr.p.length / 3; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const j = 1 + .12 * sin(v.x * 9 + y * 5) * cos(v.y * 8 + v.z * 7); cr.p.push(x + v.x * j, y + v.y * j, z + v.z * j); const nx = x * .6 + v.x, ny = y * .6 + v.y, nz = z * .6 + v.z, L = hypot(nx, ny, nz) || 1; cr.n.push(nx / L, ny / L, nz / L); cr.u.push(0, 0); const s = .72 + .28 * clamp((y + v.y + 1) / 2, 0, 1) + (rnd() - .5) * .12; cr.c.push(s, s, s); cr.i.push(k + i); } }
  const crown = cr.mesh(std({})).geometry, C = ['#5f8440', '#6d9148', '#4f7439', '#7a994c', '#587d45'].map(c => new THREE.Color(c));
  for (const n of T) { n.s = .75 + rnd() * .6; n.r = rnd() * 6; addPost(n.x, n.z, .4, 9); }
  forest(new THREE.CylinderGeometry(.13, .24, 3.4, 7), std({ color: 0x5f4a38 }), T, (t, n) => { t.position.set(n.x, 1.7 * n.s, n.z); t.scale.setScalar(n.s); });
  forest(crown, std({ vertexColors: true }), T, (t, n, i, o) => { t.position.set(n.x, 4.9 * n.s, n.z); t.rotation.y = n.r; t.scale.set(2.3 * n.s, 2.5 * n.s, 2.3 * n.s); o.setColorAt(i, C[floor(n.r * 9) % 5]); });
  // a far belt of woodland hides the edge of the map
  const far = []; for (let i = 0; i < 620; i++) { const a = i / 620 * 2 * PI, k = i % 3; far.push([-85 + cos(a) * (680 + k * 24 + rnd() * 14), 50 + sin(a) * (500 + k * 24 + rnd() * 14), 4.5 + rnd() * 3.5]); }
  const f = inst(crown, std({ vertexColors: true }), far, (t, n, i, o) => { t.position.set(n[0], n[2] * .7, n[1]); t.scale.set(n[2] * 1.3, n[2] * 1.2, n[2] * 1.3); t.rotation.y = i; o.setColorAt(i, C[i % 5]); }); f.castShadow = false; }
const lamps = nodes.filter(n => n.k === 'lamp').map(n => ({ x: n.x, z: n.z }));
for (const r of roads) if (/secondary|tertiary|residential|precinct|unclassified/.test(r.c)) { let s = 14, k = 0; for (let i = 1; i < r.p.length; i++) { const [a, b] = [r.p[i - 1], r.p[i]], l = hypot(b[0] - a[0], b[1] - a[1]); while (s < l) { const o = (k++ % 2 ? 1 : -1) * (r.w / 2 + .7), x = lerp(a[0], b[0], s / l) - (b[1] - a[1]) / l * o, z = lerp(a[1], b[1], s / l) + (b[0] - a[0]) / l * o; if (!indoors(x, z) && !lamps.some(q => hypot(q.x - x, q.z - z) < 16) && !roads.some(q => q !== r && /secondary|tertiary|resid|service/.test(q.c) && q.p.some((v, j) => j && nearSeg(x, z, q.p[j - 1], v)[0] < q.w / 2 + .2))) lamps.push({ x, z, a: atan2(-(x - lerp(a[0], b[0], s / l)), -(z - lerp(a[1], b[1], s / l))) }); s += 27; } s -= l; } }
for (const n of lamps) { solid.box(n.x, 0, n.z, .2, 1, .2, 0, [.09, .12, .11]); solid.box(n.x, 1, n.z, .11, 4.4, .11, 0, [.09, .12, .11]); addPost(n.x, n.z, .2, 9); }
const lampM = std({ color: 0xf4efe0, emissive: 0xffc777, emissiveIntensity: 0 }); inst(new THREE.CylinderGeometry(.26, .15, .5, 8), lampM, lamps, (t, n) => t.position.set(n.x, 5.65, n.z)); inst(new THREE.ConeGeometry(.36, .25, 8), darkM, lamps, (t, n) => t.position.set(n.x, 6.02, n.z)); lit.push([lampM, 2.4]);
for (const n of nodes) { const { x, z, k } = n;
  if (k === 'bench') { const a = rnd() < .5 ? .45 : 2; solid.box(x, .42, z, 1.6, .07, .5, a, [.3, .17, .09]); solid.box(x - sin(a) * .24, .5, z - cos(a) * .24, 1.6, .45, .06, a, [.3, .17, .09]); solid.box(x, 0, z, 1.3, .42, .35, a, [.07, .07, .07]); addPost(x, z, .5, .8); }
  if (k === 'bin') { solid.box(x, 0, z, .5, 1.05, .5, .4, [.06, .09, .08]); addPost(x, z, .3, 1.1); }
  if (k === 'bollard') { solid.box(x, 0, z, .16, 1, .16, 0, [.05, .05, .05]); addPost(x, z, .15, 1); }
  if (k === 'post') { part(new THREE.CylinderGeometry(.24, .24, 1.45, 18), std({ color: 0xb8141b, roughness: .45 }), x, .75, z); part(new THREE.CylinderGeometry(.29, .29, .14, 18), std({ color: 0xb8141b, roughness: .45 }), x, 1.53, z); solid.box(x, 0, z, .5, .16, .5, 0, [.03, .03, .03]); addPost(x, z, .3, 1.7); }
  if (k === 'phone') { solid.box(x, 0, z, .95, 2.45, .95, .4, [.5, .02, .03]); solid.box(x, .6, z, .99, 1.5, .7, .4, [.42, .5, .52]); solid.box(x, .6, z, .7, 1.5, .99, .4, [.42, .5, .52]); addPost(x, z, .6, 3); }
  if (k === 'bus') { solid.box(x, 0, z, .09, 2.8, .09, 0, [.6, .6, .6]); solid.box(x, 2.3, z, .5, .6, .07, .4, [.75, .04, .05]); addPost(x, z, .1, 3); } }

/* ---- railway: rails, platforms, crossing gates ---- */
const tracks = by('rail').map(r => pairs(r.p));
for (const p of tracks) for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], l = hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, r = -atan2(b[1] - a[1], b[0] - a[0]); for (const o of [-.72, .72]) solid.box((a[0] + b[0]) / 2 + nx * o, 0, (a[1] + b[1]) / 2 + nz * o, l + .05, .13, .08, r, [.35, .33, .31]); if (abs(a[0]) < 500) for (let s = 0; s < l; s += .9) solid.box(lerp(a[0], b[0], s / l), 0, lerp(a[1], b[1], s / l), .24, .05, 2.5, r, [.3, .28, .25]); }
for (const a of by('a')) if (a.k === 'platform') { const p = pairs(a.p), g = new Geo(), n = 0; fillPoly(g, p, 4); for (let i = 1; i < g.p.length; i += 3) g.p[i] = .75; p.forEach((q, i) => { const s = p[(i + 1) % p.length]; g.quad([q[0], 0, q[1]], [s[0], 0, s[1]], [s[0], .75, s[1]], [q[0], .75, q[1]], [0, .3, 1], [0, 0, 1, 0, 1, .2, 0, .2]); addSeg(q, s, .75, null); }); const m = G.slab.clone(); m.depthWrite = true; m.side = THREE.DoubleSide; town.add(g.mesh(m)); solids.push(p); }
const gates = nodes.filter(n => n.k === 'lc').map(n => { const r = roads.filter(r => /tertiary|residential|unclass/.test(r.c)).map(r => { let b = [1e9]; for (let i = 1; i < r.p.length; i++) { const d = nearSeg(n.x, n.z, r.p[i - 1], r.p[i]); if (d[0] < b[0]) b = [d[0], atan2(r.p[i][1] - r.p[i - 1][1], r.p[i][0] - r.p[i - 1][0])]; } return b; }).sort((a, b) => a[0] - b[0])[0]; return { x: n.x, z: n.z, a: r[1], arms: [] }; });
for (const g of gates.slice(0, 1)) for (const s of [-1, 1]) { const o = new THREE.Group(), C = cos(g.a), S = sin(g.a); o.position.set(g.x + C * s * 7 - S * 4 * s, 0, g.z + S * s * 7 + C * 4 * s); o.rotation.y = -g.a + (s > 0 ? PI / 2 : -PI / 2); part(new THREE.BoxGeometry(.4, 1.3, .4), darkM, 0, .65, 0, o); const arm = new THREE.Group(); arm.position.y = 1.1; const st = tex(canvas(256, 16, c => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#c81e1e' : '#f5f5f0'; c.fillRect(i * 32, 0, 32, 16); } })); part(new THREE.BoxGeometry(8, .16, .08), std({ map: st }), 4, 0, 0, arm); o.add(arm); town.add(o); g.arms.push(arm); }

for (const [k, g] of Object.entries(geos)) if (g.p.length) chunks(g, k === 'solid0' ? std({ color: 0xe6e8e6, side: THREE.DoubleSide }) : M[k]);
chunks(solid, M.solid);

/* ============ the deer ============ */
// Lofts an ellipse along a spine: rows of [x along body, y centre, half width, half height]
const loft = (rows, col, seg = 14) => { const g = new Geo(); rows.forEach(([z, y, w, h, c], i) => { for (let j = 0; j <= seg; j++) { const a = j / seg * 2 * PI, X = sin(a) * w, Y = -cos(a) * h; g.p.push(X, y + Y, z); g.n.push(0, 1, 0); g.u.push(0, 0); g.c.push(...(col ? col(z, -cos(a), abs(sin(a))) : c || [1, 1, 1])); if (i && j) { const k = i * (seg + 1) + j; g.i.push(k, k - 1, k - seg - 2, k, k - seg - 2, k - seg - 1); } } }); const m = g.mesh(M.solid); m.geometry.computeVertexNormals(); return m; };
const COAT = hex('#8a5230'), DARK = hex('#5e3820'), CREAM = hex('#d9bf98'), mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], clamp(t, 0, 1)));
function makeDeer() {
  const d = new THREE.Group(), body = new THREE.Group(); d.add(body); body.position.y = 1.12;
  const coat = (z, v) => v < -.55 ? mix(COAT, CREAM, (-v - .55) * 1.6) : mix(COAT, DARK, (v - .35) * .9);
  body.add(loft([[-.79, .06, .02, .03], [-.76, .06, .12, .15], [-.68, .05, .19, .24], [-.5, .03, .235, .28], [-.25, 0, .235, .27], [0, -.02, .24, .28], [.25, -.01, .245, .31], [.45, .02, .225, .32], [.6, .06, .17, .27], [.7, .1, .09, .17], [.74, .12, .02, .04]], (z, v, s) => z < -.6 ? mix(coat(z, v), CREAM, (-z - .6) * 7) : coat(z, v)));
  const tail = loft([[0, 0, .05, .05], [-.09, -.05, .055, .06], [-.2, -.14, .02, .03]], (z, v) => v > 0 ? DARK : CREAM, 8); tail.position.set(0, .2, -.76); body.add(tail);
  const neck = new THREE.Group(); neck.position.set(0, .14, .52); body.add(neck);
  const nk = loft([[-.12, -.05, .15, .24], [.1, -.02, .135, .2], [.35, .02, .105, .145], [.6, .04, .082, .11], [.76, .04, .075, .095]], (z, v) => v < -.5 ? mix(DARK, CREAM, .25) : mix(COAT, DARK, .35)); nk.rotation.x = -.98; neck.add(nk);
  const head = new THREE.Group(); head.position.set(0, .69, .44); neck.add(head);
  head.add(loft([[-.13, .02, .03, .04], [-.1, .02, .085, .09], [0, .02, .1, .115], [.1, 0, .088, .1], [.2, -.03, .062, .072], [.32, -.05, .05, .056], [.38, -.055, .045, .048], [.41, -.055, .015, .02]], (z, v) => z > .37 ? hex('#1d1512') : z > .27 && v < 0 ? CREAM : v < -.5 ? mix(COAT, CREAM, .5) : COAT));
  const black = std({ color: 0x120c08, roughness: .15 }); for (const s of [-1, 1]) { part(new THREE.SphereGeometry(.021, 10, 8), black, s * .083, .045, .1, head); part(new THREE.SphereGeometry(.013, 6, 6), black, s * .026, -.045, .405, head);
    const ear = part(new THREE.SphereGeometry(.075, 10, 8), std({ color: 0x7d4a2b }), s * .165, .1, -.07, head); ear.scale.set(1.5, .62, .32); ear.rotation.z = s * .35; const inn = part(new THREE.SphereGeometry(.05, 8, 6), std({ color: 0xd9bf98 }), s * .17, .1, -.052, head); inn.scale.set(1.5, .55, .2); inn.rotation.z = s * .35;
    // antlers: a swept beam with four tines
    const am = std({ color: 0xa58a66, roughness: .7 }), V = (x, y, z) => new THREE.Vector3(s * x, y, z), tube = (p, r) => part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 12, r, 6), am, 0, 0, 0, head);
    tube([V(.05, .11, -.04), V(.14, .28, -.16), V(.27, .5, -.2), V(.3, .76, -.08), V(.24, .92, .02)], .017); tube([V(.08, .16, -.07), V(.1, .2, .07), V(.09, .32, .16)], .012); tube([V(.17, .33, -.18), V(.23, .37, -.03), V(.22, .48, .07)], .011); tube([V(.29, .62, -.17), V(.38, .72, -.12), V(.4, .84, -.08)], .011); tube([V(.29, .8, -.06), V(.35, .9, -.08), V(.36, .98, -.08)], .009); }
  const legs = [], limb = (r0, r1, l, c0, c1) => { const g = new THREE.CylinderGeometry(r0, r1, l, 10, 4), P = g.attributes.position, c = []; for (let i = 0; i < P.count; i++) c.push(...mix(c0, c1, .5 - P.getY(i) / l)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.translate(0, -l / 2, 0); return new THREE.Mesh(g, M.solid); };
  for (const [x, z, back] of [[-.13, .42, 0], [.13, .42, 0], [-.13, -.52, 1], [.13, -.52, 1]]) { const hip = new THREE.Group(), knee = new THREE.Group(); hip.position.set(x, back ? .02 : -.08, z); const u = limb(back ? .135 : .095, .042, back ? .62 : .54, COAT, DARK), l = limb(.04, .027, .5, DARK, mix(DARK, COAT, .5)); if (back) u.scale.z = 1.35; knee.position.y = back ? -.6 : -.52; const hoof = new THREE.Mesh(new THREE.CylinderGeometry(.034, .05, .08, 8), darkM); hoof.position.y = -.5; knee.add(l, hoof); hip.add(u, knee); body.add(hip); legs.push({ hip, knee, back }); part(new THREE.SphereGeometry(.043, 8, 8), std({ color: 0x5e3820 }), 0, 0, 0, knee); }
  d.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return { g: d, body, neck, head, legs, tail };
}
const bakeV = new THREE.Vector3(), bakeN = new THREE.Matrix3();
const bake = (root, skip = []) => { root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), out = new Geo(), gone = []; const walk = o => { if (skip.includes(o)) return; if (o.isMesh) { const m = inv.clone().multiply(o.matrixWorld), g = o.geometry, P = g.attributes.position, N = g.attributes.normal, C = o.material.vertexColors && g.attributes.color, k = out.p.length / 3, c = o.material.color; bakeN.getNormalMatrix(m); for (let i = 0; i < P.count; i++) { bakeV.fromBufferAttribute(P, i).applyMatrix4(m); out.p.push(bakeV.x, bakeV.y, bakeV.z); bakeV.fromBufferAttribute(N, i).applyMatrix3(bakeN).normalize(); out.n.push(bakeV.x, bakeV.y, bakeV.z); out.u.push(0, 0); out.c.push(...(C ? [C.getX(i), C.getY(i), C.getZ(i)] : [c.r, c.g, c.b])); } const n = g.index ? g.index.count : P.count; for (let i = 0; i < n; i++) out.i.push(k + (g.index ? g.index.getX(i) : i)); gone.push(o); } o.children.forEach(walk); }; root.children.forEach(walk); gone.forEach(o => o.removeFromParent()); const m = out.mesh(M.solid); root.add(m); return m; };
const proto = makeDeer(); { const { body, neck, head, tail, legs } = proto; body.name = 'body'; neck.name = 'neck'; head.name = 'head'; tail.name = 'tail'; legs.forEach((l, i) => { bake(l.knee); bake(l.hip, [l.knee]); l.hip.name = 'hip' + i; l.knee.name = 'knee' + i; });
  const horn = new THREE.Group(); horn.name = 'horn'; head.children.filter(o => o.geometry.type === 'TubeGeometry').forEach(o => horn.add(o)); head.add(horn); bake(horn); bake(head, [horn]); }
const cloneDeer = () => { const g = proto.g.clone(), n = k => g.getObjectByName(k); return { g, body: n('body'), neck: n('neck'), head: n('head'), tail: n('tail'), horn: n('horn'), legs: [0, 1, 2, 3].map(i => ({ hip: n('hip' + i), knee: n('knee' + i), back: i > 1 })) }; };
const deer = Object.assign(cloneDeer(), { x: -4, z: 9, y: 0, vy: 0, yaw: 1.95, v: 0, ph: 0, eat: 0, air: false, kx: 0, kz: 0 }); scene.add(deer.g);
function poseDeer(deer, dt, t) {
  const v = deer.v, run = clamp((v - 5) / 6, 0, 1), go = clamp(v / 1.5, 0, 1); deer.ph += dt * (v * lerp(1.9, 1.05, run) + (go ? 1 : 0)); const f = deer.ph;
  // walk: four-beat; gallop: fore and hind pairs nearly together
  const off = [0, PI, PI * 1.5, PI * .5], gal = [0, .5, 2.7, 3.2], amp = go * lerp(.42, .8, run);
  deer.legs.forEach((l, i) => { const a = f + lerp(off[i], gal[i], run), s = sin(a), c = cos(a); if (deer.air) { l.hip.rotation.x = l.back ? .9 : -1.1; l.knee.rotation.x = l.back ? .5 : 1.4; return; } l.hip.rotation.x = -s * amp + (l.back ? -.12 * go : 0); l.knee.rotation.x = max(0, c) * amp * (l.back ? 1.1 : 1.5) + (l.back ? .12 : 0); });
  deer.body.position.y = 1.12 + abs(sin(f)) * .035 * go + sin(f + 1) * .1 * run * go; deer.body.rotation.x = sin(f + .8) * .11 * run + (deer.air ? -clamp(deer.vy * .06, -.3, .3) : 0);
  const e = deer.eat > 0 ? clamp(min(deer.eat, 1.9 - deer.eat) * 3.5, 0, 1) : 0, idle = 1 - go; deer.neck.rotation.x = lerp(sin(f * 2) * .05 * go + run * .32 + sin(t * .7) * .03, 2.05, e); deer.head.rotation.x = lerp(.28 - run * .2, -.95 + sin(t * 14) * .1 * e, e); deer.head.rotation.y = idle * (1 - e) * sin(t * .5) * sin(t * .23) * .6; deer.tail.rotation.y = sin(t * 9) * .3 * max(0, sin(t * .8)); deer.tail.rotation.x = -run * 1.2;
  deer.g.position.set(deer.x, deer.y, deer.z); deer.g.rotation.y = deer.yaw;
}

/* ============ flower tubs ============ */
const tubs = []; { const spots = []; const along = (test, off, step) => { for (const r of roads) if (test(r)) { let s = 5, k = 0; for (let i = 1; i < r.p.length; i++) { const [a, b] = [r.p[i - 1], r.p[i]], l = hypot(b[0] - a[0], b[1] - a[1]); while (s < l) { const o = (k++ % 2 ? 1 : -1) * (r.w / 2 + off); spots.push([lerp(a[0], b[0], s / l) - (b[1] - a[1]) / l * o, lerp(a[1], b[1], s / l) + (b[0] - a[0]) / l * o]); s += step; } s -= l; } } };
  along(r => r.c === 'precinct', 1.5, 21); along(r => r.n === 'High Street' && /secondary|unclass/.test(r.c), 1.6, 58); along(r => /Station Road|Church Road/.test(r.n || '') && /secondary|tertiary|service/.test(r.c), 1.5, 70); spots.push([126, -14], [-150, 150], [-370, 130], [40, 370], [-52, 318], [-140, 170]);
  const fl = new THREE.SphereGeometry(.085, 6, 5), FC = [0xe0345a, 0xffc928, 0xf4f0ff, 0xb14ad0, 0xff7a3a].map(c => std({ color: c })), pot = new THREE.CylinderGeometry(.52, .38, .55, 14), potM = std({ color: 0x3b3f3c }), lf = new THREE.SphereGeometry(.47, 10, 6, 0, 2 * PI, 0, PI / 2), lfM = std({ color: 0x4d7a34 });
  for (const [x, z] of spots) { if (tubs.length >= 40 || indoors(x, z) || around(x, z).some(s => nearSeg(x, z, s.a, s.b)[0] < .9) || tubs.some(q => hypot(q.x - x, q.z - z) < 9)) continue; const g = new THREE.Group(), top = new THREE.Group(); g.position.set(x, 0, z); part(pot, potM, 0, .275, 0, g); part(lf, lfM, 0, .52, 0, top); const c = pick(FC); for (let i = 0; i < 11; i++) { const a = i * 2.4, r = .12 + .33 * (i / 11); part(fl, i % 4 ? c : FC[2], cos(a) * r, .96 - r * .75, sin(a) * r, top).castShadow = false; } g.add(top); scene.add(g); addPost(x, z, .5, .7); tubs.push({ x, z, top, id: round(x) + ',' + round(z) }); } }

/* ============ walkers ============ */
const LINES = ['Is that a deer?', 'Oh! Hello.', 'Someone ring the council.', 'You lost, mate?', 'Mind the antlers!', 'Get a photo, quick!', 'He was in Tesco earlier.', 'Shoo! No, wait, stay.', 'Never seen that in Staines.', 'Is it from the Great Park?', 'Not the begonias!', 'Morning.', 'Bit bold, isn’t he?', 'Only in Egham.'];
const mainWalk = roads.filter(r => /High Street|Station Road|Church Road|Magna|Town Walk/.test(r.n || '') && !/cycle|foot/.test(r.c) || r.c === 'pedestrian' || r.c === 'precinct');
const wLen = r => r.p.slice(1).reduce((s, q, i) => s + hypot(q[0] - r.p[i][0], q[1] - r.p[i][1]), 0);
const walks = mainWalk.map(r => ({ r, L: wLen(r) })).filter(w => w.L > 25 && w.r.c !== 'primary');
const at = (p, s) => { for (let i = 1; i < p.length; i++) { const l = hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (s <= l || i === p.length - 1) { const t = min(1, s / (l || 1)); return [lerp(p[i - 1][0], p[i][0], t), lerp(p[i - 1][1], p[i][1], t), (p[i][0] - p[i - 1][0]) / (l || 1), (p[i][1] - p[i - 1][1]) / (l || 1)]; } s -= l; } };
const people = []; { const cm = c => std({ color: c }), SK = [0xf0c8a4, 0xd9a47a, 0x8d5a3c, 0x5d3a28, 0xf3d3b8].map(cm), TOP = [0x8c2f39, 0x2f4b6e, 0x3f6b4f, 0xd9b44a, 0xe8e4da, 0x4a4a55, 0xb7633f, 0x6c4a7d].map(cm), LEG = [0x27303f, 0x3a3a3a, 0x6b5a45, 0x1f2a24].map(cm), HAIR = [0x2a1c14, 0x6b4526, 0xb9b3a8, 0xc79a56, 0x111111].map(cm);
  const tor = new THREE.CapsuleGeometry(.19, .42, 4, 10), hd = new THREE.SphereGeometry(.125, 12, 10), hr = new THREE.SphereGeometry(.137, 12, 8, 0, 2 * PI, 0, PI * .55), lg = new THREE.CapsuleGeometry(.075, .68, 3, 8), ar = new THREE.CapsuleGeometry(.05, .5, 3, 6), bag = new THREE.BoxGeometry(.12, .32, .3); lg.translate(0, -.4, 0); ar.translate(0, -.27, 0);
  for (let i = 0; i < 46; i++) { const w = i < 24 ? walks.filter(w => w.r.c === 'precinct' || w.r.n === 'High Street' || w.r.c === 'pedestrian')[i % walks.filter(w => w.r.c === 'precinct' || w.r.n === 'High Street' || w.r.c === 'pedestrian').length] : pick(walks), g = new THREE.Group(), top = pick(TOP), leg = pick(LEG); part(tor, top, 0, 1.18, 0, g).scale.z = .72; part(hd, pick(SK), 0, 1.66, 0, g); part(hr, pick(HAIR), 0, 1.69, -.015, g).rotation.x = -.25; const L = [-.1, .1].map(x => part(lg, leg, x, .86, 0, g)), A = [-.25, .25].map(x => part(ar, top, x, 1.42, 0, g)); if (rnd() < .4) part(bag, pick(TOP), 0, -.62, 0, A[0]); g.scale.setScalar(.9 + rnd() * .16); scene.add(g);
    people.push({ g, L, A, w, s: rnd() * w.L, dir: rnd() < .5 ? 1 : -1, off: w.r.w / 2 + .9 + rnd() * .9, side: rnd() < .5 ? 1 : -1, sp: 1 + rnd() * .5, ph: rnd() * 6, x: 0, z: 0, ox: 0, oz: 0, yaw: 0, cool: rnd() * 4 }); } }
const pick2 = a => a[floor(random() * a.length)], HLINES = ['Are you from the council?', 'They went that way!', 'Mind where you point that.', 'There’s one by the church!', 'One ate my hanging basket.', 'About time someone came.', 'I’m not a deer, mate.'];
const says = []; function say(p, text) { if (says.length > 3) return; const el = document.createElement('div'); el.className = 'say'; el.textContent = text; $('says').append(el); says.push({ p, el, t: 2.8 }); p.cool = 9 + random() * 8; }
function walkPeople(dt) { for (const p of people) { const [x, z, dx, dz] = at(p.w.r.p, p.s), foe = hunt.on ? nearestDeer(p.x, p.z) || deer : deer, hx = p.x - foe.x, hz = p.z - foe.z, d = hypot(hx, hz), far = hypot(p.x - deer.x, p.z - deer.z), scared = p.panic > 0 || d < 5.5 && foe.v > 7, stop = d < 5 && !scared && (!hunt.on || foe !== deer); p.cool -= dt; p.panic = max(0, (p.panic || 0) - dt);
    if (p.down) { p.g.rotation.x += (-PI / 2 - p.g.rotation.x) * min(1, dt * 7); p.g.position.y = .16; p.g.visible = far < 170; continue; }
    if (!stop) { p.s += p.dir * p.sp * dt * (scared ? 2.5 : 1); if (p.s > p.w.L || p.s < 0) { p.dir *= -1; p.s = clamp(p.s, 0, p.w.L); } }
    if (d < 1.5 || scared && d < 6) { const f = (scared ? 4 : 2.5) * dt / (d || 1); p.ox += hx * f; p.oz += hz * f; } else { p.ox *= 1 - dt * .5; p.oz *= 1 - dt * .5; }
    if ((d < 6 || hunt.on && far < 5) && p.cool < 0 && far < 45) say(p, scared ? pick2(['Whoa!', 'Get down!', 'Blimey!']) : hunt.on && d >= 6 ? pick2(HLINES) : pick2(LINES));
    const o = { x: x - dz * p.off * p.side + p.ox, z: z + dx * p.off * p.side + p.oz }; if (far < 60) collide(o, .3, 0); const mv = hypot(o.x - p.x, o.z - p.z) / dt; p.x = o.x; p.z = o.z;
    const want = stop ? atan2(foe.x - p.x, foe.z - p.z) : atan2(dx * p.dir, dz * p.dir); p.yaw += turn(p.yaw, want) * min(1, dt * 7); p.ph += dt * min(mv, 4) * 4.2; const a = min(mv / 1.4, 1.3) * .5 * (mv > .15 ? 1 : 0); p.L[0].rotation.x = sin(p.ph) * a; p.L[1].rotation.x = -sin(p.ph) * a; p.A[0].rotation.x = -sin(p.ph) * a * .8; p.A[1].rotation.x = scared ? -2.7 : stop && d < 4 ? -1.3 : sin(p.ph) * a * .8; p.g.position.set(p.x, 0, p.z); p.g.rotation.y = p.yaw; p.g.visible = far < 170; } }

/* ============ traffic, on the left ============ */
const rk = q => q.join(), net = new Map(); for (const r of roads) if (/primary|secondary|tertiary|residential|unclassified/.test(r.c)) for (const [p, w] of [[r.p, 0], ...(r.o ? [] : [[[...r.p].reverse(), 1]])]) { const e = { p, r, L: wLen({ p }), rev: w }; (net.get(rk(p[0])) || net.set(rk(p[0]), []).get(rk(p[0]))).push(e); }
const edges = [...net.values()].flat(), busy = edges.filter(e => /primary|secondary|tertiary/.test(e.r.c) && e.L > 15), cars = [];
{ const col = [0xb9bdc0, 0x1d2023, 0xeceded, 0x7c1b22, 0x23406b, 0x5b6063, 0x2f5a45], glassM = std({ color: 0x1b2730, roughness: .1 }), tyre = new THREE.CylinderGeometry(.32, .32, .22, 14); tyre.rotateZ(PI / 2); const hl = std({ color: 0xffffff, emissive: 0xfff2d0, emissiveIntensity: .2 }), tl = std({ color: 0x9a1212, emissive: 0xff1c10, emissiveIntensity: .25 }); lit.push([hl, 3], [tl, 1.5]);
  const shape = pts => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(s, { depth: 1.6, bevelEnabled: true, bevelSize: .09, bevelThickness: .09, bevelSegments: 2, steps: 1 }); g.translate(0, 0, -.8); g.rotateY(-PI / 2); return g; };
  const hull = shape([[-2, .32], [2, .32], [2.02, .7], [1.85, .82], [.95, .95], [-1.95, .98], [-2.05, .6]]), cab = shape([[1, .95], [.3, 1.42], [-1.35, 1.44], [-1.9, .98]]), roof = new THREE.BoxGeometry(1.5, .06, 1.7);
  for (let i = 0; i < 26; i++) { const g = new THREE.Group(), m = std({ color: col[i % 7], roughness: .35, metalness: .25 }); part(hull, m, 0, 0, 0, g); part(cab, glassM, 0, 0, 0, g).scale.x = .88; part(roof, m, 0, 1.52, -.52, g); for (const x of [-.8, .8]) for (const z of [-1.25, 1.25]) part(tyre, darkM, x, .32, z, g); for (const x of [-.62, .62]) { part(new THREE.BoxGeometry(.36, .14, .06), hl, x, .68, 2.1, g); part(new THREE.BoxGeometry(.32, .16, .06), tl, x, .76, -2.1, g); } scene.add(g); const e = pick(busy); cars.push({ g, e, s: rnd() * e.L, v: 6, x: 0, z: 0, yaw: null, hx: 0, hz: 1, wait: 0 }); } }
let gateDown = false, T = 0, tick = 0, step = 0; const v3 = new THREE.Vector3(), eye = new THREE.Vector3(-14, 5, 22);
function drive(dt) { for (const c of cars) { const lane = c.e.r.o ? (c.e.r.w > 5 ? c.e.r.w / 4 : 0) : c.e.r.w / 4, lim = /primary/.test(c.e.r.c) ? 14 : /secondary|tertiary/.test(c.e.r.c) ? 9 : 6.5; let go = lim;
    const see = (x, z, r, w) => { const ax = x - c.x, az = z - c.z, f = ax * c.hx + az * c.hz, l = abs(ax * c.hz - az * c.hx); return f > 0 && f < r && l < w ? f : 0; };
    const f = see(deer.x, deer.z, 15, 1.9); if (f) { go = min(go, max(0, (f - 4.2) * 1.1)); if (c.v < 1 && f < 7) { c.wait += dt; if (c.wait > 2.5) { beep(c); c.wait = -4 - random() * 4; } } }
    if (hunt.on) for (const h of herd) if (!h.dead) { const f = see(h.x, h.z, 14, 1.9); if (f) go = min(go, max(0, (f - 4.2) * 1.1)); }
    for (const o of cars) if (o !== c && o.hx * c.hx + o.hz * c.hz > -.3) { const f = see(o.x, o.z, 13, 1.5); if (f) go = min(go, max(0, (f - 5.8) * 1.1)); }
    if (gateDown) for (const g of gates) { const f = see(g.x, g.z, 18, 3.5); if (f > 6) go = min(go, max(0, (f - 9.5) * 1.2)); }
    if (go < .5) c.stuck = (c.stuck || 0) + dt; else c.stuck = 0; c.v += clamp(go - c.v, -14 * dt, 3.5 * dt); c.s += c.v * dt;
    let guard = 0; while (c.s > c.e.L && guard++ < 5) { c.s -= c.e.L; const end = c.e.p.at(-1), prev = c.e.p.at(-2), a = atan2(end[1] - prev[1], end[0] - prev[0]), next = (net.get(rk(end)) || []).filter(e => abs(turn(a, atan2(e.p[1][1] - e.p[0][1], e.p[1][0] - e.p[0][0]))) < 2.3), big = next.filter(e => /primary|secondary|tertiary/.test(e.r.c)); const o = big.length && random() < .85 ? big : next; if (o.length) c.e = o[floor(random() * o.length)]; else respawn(c); }
    if (c.stuck > 25 && hypot(c.x - deer.x, c.z - deer.z) > 60) respawn(c);
    const [x, z, dx, dz] = at(c.e.p, c.s), tx = x + dz * lane * (c.e.r.o ? (cars.indexOf(c) % 2 ? 1 : -1) : 1), tz = z - dx * lane * (c.e.r.o ? (cars.indexOf(c) % 2 ? 1 : -1) : 1), w = atan2(dx, dz); if (c.yaw === null) { c.x = tx; c.z = tz; c.yaw = w; } const k = 1 - Math.exp(-dt * 6); c.x += (tx - c.x) * k; c.z += (tz - c.z) * k; c.yaw += turn(c.yaw, w) * k; c.hx = sin(c.yaw); c.hz = cos(c.yaw); c.g.position.set(c.x, 0, c.z); c.g.rotation.y = c.yaw; 
    const rx = deer.x - c.x, rz = deer.z - c.z, lf = rx * c.hx + rz * c.hz, ls = rx * c.hz - rz * c.hx; if (deer.y < 1.3 && abs(lf) < 2.5 && abs(ls) < 1.35) { const s = ls < 0 ? -1 : 1; if (abs(lf) > 1.9) { deer.x += c.hx * (lf < 0 ? -1 : 1) * (2.5 - abs(lf)); deer.z += c.hz * (lf < 0 ? -1 : 1) * (2.5 - abs(lf)); } else { deer.x += c.hz * s * (1.35 - abs(ls)); deer.z -= c.hx * s * (1.35 - abs(ls)); } if (c.v > 4 && lf > 0) { c.v = 0; deer.kx += c.hx * 6; deer.kz += c.hz * 6; deer.vy = 3; deer.air = true; beep(c); } } } }
function respawn(c) { for (let i = 0; i < 20; i++) { c.e = busy[floor(random() * busy.length)]; const q = c.e.p[0]; if (hypot(q[0] - deer.x, q[1] - deer.z) > 120) break; } c.s = 0; c.yaw = null; c.v = 6; c.stuck = 0; }

/* ============ the train ============ */
const train = { cars: [], s: -1, v: 0, wait: 22, hold: 0 }; { const runs = []; for (const start of tracks) { let p = [...start], grew = true; const used = new Set([start]); while (grew) { grew = false; for (const q of tracks) if (!used.has(q)) { if (rk(q[0]) === rk(p.at(-1))) { p = [...p, ...q.slice(1)]; used.add(q); grew = true; } else if (rk(q.at(-1)) === rk(p[0])) { p = [...q.slice(0, -1), ...p]; used.add(q); grew = true; } } } runs.push({ p, L: wLen({ p }) }); } runs.sort((a, b) => b.L - a.L); train.runs = [runs[0], runs.find(r => rk(r.p[0]) !== rk(runs[0].p[0])) || runs[0]]; 
  const side = tex(canvas(1024, 160, g => { g.fillStyle = '#1f3f7a'; g.fillRect(0, 0, 1024, 160); g.fillStyle = '#d8dadb'; g.fillRect(0, 0, 1024, 96); g.fillStyle = '#c8202f'; g.fillRect(0, 96, 1024, 10); g.fillStyle = '#18222b'; g.fillRect(30, 30, 964, 48); for (const x of [250, 700]) { g.fillStyle = '#c8202f'; g.fillRect(x, 14, 74, 140); g.fillStyle = '#18222b'; g.fillRect(x + 8, 28, 26, 60); g.fillRect(x + 40, 28, 26, 60); } })), sm = std({ map: side, roughness: .5 }), em = std({ color: 0xe8c229 }), rm = std({ color: 0x777b7e }); for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(2.7, 2.7, 19.4), [sm, sm, rm, rm, i ? rm : em, i === 4 ? em : rm]); m.castShadow = true; m.visible = false; scene.add(m); train.cars.push(m); } }
const pathS = (p, x, z) => { let s = 0, b = [1e9, 0]; for (let i = 1; i < p.length; i++) { const l = hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]), d = nearSeg(x, z, p[i - 1], p[i]); if (d[0] < b[0]) b = [d[0], s + hypot(d[1] - p[i - 1][0], d[2] - p[i - 1][1])]; s += l; } return b[1]; };
function runTrain(dt) { const T = train; if (T.s < 0) { gateDown = false; T.wait -= dt; if (T.wait > 0) return; T.run = T.runs[floor(random() * 2)]; T.s = 100; T.v = 16; T.stop = pathS(T.run.p, 20, 290) + 48; T.done = false; T.cars.forEach(c => c.visible = true); return; }
  const left = T.stop - T.s; if (!T.done) { T.v = max(.6, min(17, Math.sqrt(max(0, left) * 1.8))); if (left < .5) { T.v = 0; T.hold += dt; if (T.hold > 7) { T.done = true; T.hold = 0; } } } else T.v = min(20, T.v + dt * 1.3);
  T.s += T.v * dt; if (T.s > T.run.L) { T.s = -1; T.wait = 45 + random() * 40; T.cars.forEach(c => c.visible = false); return; }
  gateDown = gates.some(g => { const gs = pathS(T.run.p, g.x, g.z) - T.s; return gs < 150 && gs > -108; });
  T.cars.forEach((c, i) => { const s = T.s - i * 20 - 10, a = at(T.run.p, max(0, s - 7)), b = at(T.run.p, max(.1, s + 7)); c.position.set((a[0] + b[0]) / 2, 2, (a[1] + b[1]) / 2); c.rotation.y = atan2(b[0] - a[0], b[1] - a[1]); const S = sin(c.rotation.y), C = cos(c.rotation.y), x = deer.x - c.position.x, z = deer.z - c.position.z, lf = x * S + z * C, ls = x * C - z * S; if (abs(lf) < 9.9 && abs(ls) < 1.9) { const k = ls < 0 ? -1 : 1; deer.x += C * k * (1.95 - abs(ls)); deer.z -= S * k * (1.95 - abs(ls)); if (T.v > 3) { deer.kx = C * k * 7; deer.kz = -S * k * 7; deer.vy = 4; deer.air = true; note('Mind the train', 'That was close. The railway is best crossed at the gates.'); } } }); }

/* ============ sound ============ */
let ac = null, sound = false; const tone = (f0, f1, d, type, vol, x = 0) => { if (!ac || !sound) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + x; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d); };
const beep = c => { const d = hypot(c.x - deer.x, c.z - deer.z); if (d < 40) { tone(420, 415, .22, 'square', .05 * (1 - d / 40)); tone(420, 415, .3, 'square', .05 * (1 - d / 40), .3); } }, clop = () => tone(620 + random() * 160, 180, .05, 'triangle', .13);
const bark = () => { tone(330, 150, .28, 'sawtooth', .16); tone(300, 130, .34, 'square', .07, .03); };

/* ============ landmarks ============ */
const PLACES = [
  ['Magna Carta fountain', fountain.x, fountain.z, 9, 'A stone scroll with water running down it. The charter was sealed at Runnymede in 1215, just north of here.'],
  ['St John the Baptist', 133, -3, 14, 'Built 1817 to 1820 by Henry Rhodes, in the style of Sir John Soane. Look up for the domed clock tower.'],
  ['The Lychgate', 120, -44, 7, 'The porch of the old medieval church, saved when it was pulled down. Grade II* listed.'],
  ['The Red Lion', -92, 40, 13, 'A 16th-century inn. A stone tablet on it is dated 1521.'],
  ['Egham Museum', -124, 26, 12, 'In the old Literary Institute, an 18th-century house in red brick.'],
  ['United Church of Egham', -83, 14, 14, 'The other High Street church, from the end of the 19th century.'],
  ['War memorial', nodes.find(n => n.k === 'war')?.x ?? 0, nodes.find(n => n.k === 'war')?.z ?? 0, 9, 'By the bend where the High Street meets Church Road.'],
  ['Magna Square', -128, 160, 17, 'Egham’s newest square, with the Everyman cinema on it.'],
  ['The Crown', -240, 85, 13, 'Pub at number 38, near the west end of the shops.'],
  ['Strode’s College', -290, 20, 30, 'A school first stood here among Strode’s almshouses.'],
  ['The King’s Arms', -494, 48, 14, 'A 17th-century pub in painted brick, under a slate roof.'],
  ['Egham station', -52, 318, 17, 'On the Waterloo to Reading line. Trains do not stop for deer.'],
  ['Walnut Tree Gardens', -345, 131, 24, 'A small park behind the High Street. Good grass.'],
  ['Manorcrofts recreation ground', 37, 378, 45, 'Open space south of the railway. Gallop.'],
  ['The White Lion', 298, -176, 15, 'The pub at the far east end, number 115.'],
  ['Egham fire station', 226, -55, 17, 'At the east end of the High Street.'],
].map(([n, x, z, r, d]) => ({ n, x, z, r, d }));
let found = new Set(), eaten = new Set(), noteT = 0; const KEY = 'egham-deer';
const state = () => ({ f: [...found], e: [...eaten], p: [deer.x, deer.z, deer.yaw], day });
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ f: [...found], e: [...eaten] })); } catch {} };
const tally = () => { $('nl').textContent = `${found.size}/${PLACES.length}`; $('nf').textContent = `${eaten.size}/${tubs.length}`; };
function note(h, t) { const b = document.createElement('b'); b.textContent = h; $('note').replaceChildren(b, t); $('note').classList.add('on'); noteT = 6; }
const load = s => { if (!s) return; found = new Set((s.f || []).filter(n => PLACES.some(p => p.n === n))); eaten = new Set((s.e || []).filter(i => tubs.some(t => t.id === i))); for (const t of tubs) t.top.visible = !eaten.has(t.id); if (s.p) [deer.x, deer.z, deer.yaw] = s.p; };

/* ============ time of day ============ */
const DAYS = [{ n: 'Day', top: 0x4a87bd, bot: 0xc9dde8, sun: 0xfff0d6, si: 2.7, hs: 0xdcecff, hg: 0x8d866a, hi: 2.5, az: -.7, el: .85, w: 0, st: 0, ex: .82 }, { n: 'Dusk', top: 0x4a5a8c, bot: 0xf2b48a, sun: 0xffa562, si: 2.5, hs: 0xc9b6d0, hg: 0x7a6250, hi: 1.7, az: -1.25, el: .3, w: .75, st: 0, ex: .9 }, { n: 'Night', top: 0x070d20, bot: 0x1d2a45, sun: 0x9db8ff, si: .55, hs: 0x3a4f80, hg: 0x1c1f28, hi: 1.5, az: .8, el: .8, w: 1.15, st: 1, ex: 1 }];
let day = 0; const sunDir = new THREE.Vector3(), pool = Array.from({ length: 6 }, () => { const l = new THREE.PointLight(0xffb969, 0, 24, 1.6); l.position.y = 5.3; scene.add(l); return l; });
function setDay(i) { day = i; const d = DAYS[i]; skyU.top.value.set(d.top); skyU.bot.value.set(d.bot); skyU.glow.value.set(d.sun); skyU.stars.value = d.st; scene.fog.color.set(d.bot); sun.color.set(d.sun); sun.intensity = d.si; hemi.color.set(d.hs); hemi.groundColor.set(d.hg); hemi.intensity = d.hi; sunDir.set(sin(d.az) * cos(d.el), sin(d.el), cos(d.az) * cos(d.el)); skyU.sunDir.value.copy(sunDir); renderer.toneMappingExposure = d.ex; for (const [m, k] of lit) m.emissiveIntensity = k * d.w; for (const l of pool) l.intensity = 60 * d.w * (i === 2 ? 1 : .4); $('bTime').textContent = DAYS[(i + 1) % 3].n; }

/* ============ minimap ============ */
const MS = 1.6, MX = -700, MZ = -400, mapC = canvas(1240 * MS, 900 * MS, g => { g.scale(MS, MS); g.translate(-MX, -MZ); g.fillStyle = '#b9cf9f'; g.fillRect(MX, MZ, 1240, 900); const path = p => { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); }; for (const a of by('a')) { path(pairs(a.p)); g.fillStyle = { grass: '#a5c587', wood: '#7ea566', park: '#d9d8d2', pave: '#e6e1d3', square: '#e6e1d3', pitch: '#9cc27c', water: '#8ab8cc' }[a.k] || '#d8d4c8'; g.fill(); } g.lineCap = g.lineJoin = 'round'; for (const p of tracks) { path(p); g.strokeStyle = '#666'; g.lineWidth = 2; g.stroke(); } for (const [w, c] of [[3, '#8f8c84'], [0, 0]]) for (const r of roads) { if (/foot|cycle|path|steps/.test(r.c)) continue; path(r.p); g.strokeStyle = c || (r.n === 'High Street' ? '#ffd84a' : '#fff'); g.lineWidth = r.w + 1 + w; g.stroke(); } for (const b of blds) { path(b.p); g.fillStyle = '#a98f7f'; g.fill(); } });
const mg = $('map').getContext('2d'); function drawMap() { const s = 352, k = 1.35; mg.save(); mg.clearRect(0, 0, s, s); mg.beginPath(); mg.arc(s / 2, s / 2, s / 2, 0, 7); mg.clip(); mg.fillStyle = '#b9cf9f'; mg.fillRect(0, 0, s, s); mg.translate(s / 2, s / 2); mg.scale(k, k); mg.drawImage(mapC, (MX - deer.x), (MZ - deer.z), 1240, 900); for (const p of hunt.on ? herd.filter(h => !h.dead).map(h => ({ x: h.x, z: h.z, n: 0, h: 1 })) : PLACES) { let x = p.x - deer.x, z = p.z - deer.z; const d = hypot(x, z), m = 118; if (d > m) { if (found.has(p.n)) continue; x *= m / d; z *= m / d; } mg.beginPath(); mg.arc(x, z, d > m ? 3 : 5, 0, 7); mg.fillStyle = p.h ? '#8a4b1f' : found.has(p.n) ? '#1e4d36' : '#b3261e'; mg.fill(); mg.strokeStyle = '#fff'; mg.lineWidth = 1.5; mg.stroke(); } mg.rotate(-(hunt.on ? look.yaw : deer.yaw) + PI); mg.beginPath(); mg.moveTo(0, -10); mg.lineTo(7, 8); mg.lineTo(0, 4); mg.lineTo(-7, 8); mg.closePath(); mg.fillStyle = '#14181a'; mg.strokeStyle = '#fff'; mg.lineWidth = 2; mg.stroke(); mg.fill(); mg.restore(); }

/* ============ input ============ */
const K = {}, look = { yaw: 1.95, pitch: .2, dist: 6, idle: 9 }, joy = { x: 0, y: 0 }; let playing = false;
const MOVE = { KeyW: 1, KeyA: 1, KeyS: 1, KeyD: 1, ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1, Space: 1 };
addEventListener('keydown', e => { if (!playing || e.ctrlKey || e.metaKey) return; if (MOVE[e.code]) e.preventDefault(); if (e.repeat) return; K[e.code] = 1; if (hunt.on) { if (e.code === 'KeyR') reload(); if (e.code === 'KeyF') fire(); if (e.code === 'KeyC') hunt.scope = !hunt.scope; } else { if (e.code === 'KeyE') eat(); if (e.code === 'KeyQ') call(); } if (e.code === 'KeyT' && !hunt.on) setDay((day + 1) % 3); if (e.code === 'Space') jump(); });
addEventListener('keyup', e => { K[e.code] = 0; }); addEventListener('blur', () => { for (const k in K) K[k] = 0; });
const view = $('view'), ptr = new Map(); let tap = null, noLock = false; const locked = () => document.pointerLockElement === view;
// Where the browser refuses to capture the mouse, drag to look and click to fire instead.
const grab = () => { if (noLock) return; try { const q = view.requestPointerLock(); q?.catch?.(() => { noLock = true; }); } catch { noLock = true; } }; document.addEventListener('pointerlockerror', () => { noLock = true; });
const turnLook = (x, y) => { const f = hunt.on ? .0024 * cam.fov / 62 : .0034; look.yaw -= x * f; look.pitch = clamp(look.pitch + y * f * (hunt.on ? 1 : .75), hunt.on ? -1.2 : -.12, 1.2); };
view.addEventListener('pointerdown', e => { if (hunt.on && e.pointerType === 'mouse') { if (e.button === 2) { hunt.scope = true; return; } if (locked()) { if (e.button === 0) fire(); return; } grab(); }  tap = [e.clientX, e.clientY, performance.now()]; ptr.set(e.pointerId, [e.clientX, e.clientY]); view.setPointerCapture(e.pointerId); if (e.pointerType === 'touch') document.body.classList.add('touch'); });
view.addEventListener('pointermove', e => { const o = ptr.get(e.pointerId); if (!o) return; turnLook((e.clientX - o[0]) * 1.6, (e.clientY - o[1]) * 1.6); look.idle = 0; ptr.set(e.pointerId, [e.clientX, e.clientY]); });
for (const t of ['pointerup', 'pointercancel']) view.addEventListener(t, e => { if (hunt.on && e.button === 2) hunt.scope = false; if (ptr.delete(e.pointerId) && hunt.on && noLock && e.pointerType === 'mouse' && t === 'pointerup' && tap && hypot(e.clientX - tap[0], e.clientY - tap[1]) < 6 && performance.now() - tap[2] < 300) fire(); });
view.addEventListener('contextmenu', e => e.preventDefault()); addEventListener('mousemove', e => { if (hunt.on && locked()) turnLook(e.movementX, e.movementY); }); view.addEventListener('wheel', e => { e.preventDefault(); if (hunt.on) { hunt.scope = e.deltaY < 0; return; } look.dist = clamp(look.dist * (1 + Math.sign(e.deltaY) * .12), 2.6, 22); }, { passive: false });
const pad = $('pad'), stick = pad.firstElementChild, padMove = e => { const r = pad.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; const l = hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.x = x; joy.y = y; stick.style.transform = `translate(${x * 40}px,${y * 40}px)`; };
pad.addEventListener('pointerdown', e => { pad.setPointerCapture(e.pointerId); padMove(e); }); pad.addEventListener('pointermove', e => { if (pad.hasPointerCapture(e.pointerId)) padMove(e); }); for (const t of ['pointerup', 'pointercancel']) pad.addEventListener(t, () => { joy.x = joy.y = 0; stick.style.transform = ''; });
$('bEat').onclick = () => eat(); $('bJump').onpointerdown = () => jump(); $('bFire').onpointerdown = () => fire(); $('bScope').onclick = () => { hunt.scope = !hunt.scope; }; $('bLoad').onclick = () => reload(); $('bCall').onclick = () => call(); $('bRun').onclick = e => { K.run = !K.run; e.currentTarget.textContent = K.run ? 'Walk' : 'Run'; };
$('bTime').onclick = e => { setDay((day + 1) % 3); e.currentTarget.blur(); }; $('bSound').onclick = e => { ac ||= new AudioContext(); ac.resume(); sound = !sound; e.currentTarget.textContent = sound ? 'Sound on' : 'Sound off'; e.currentTarget.blur(); };
const jump = () => { if (!deer.air && deer.eat <= 0) { deer.vy = hunt.on ? 5.4 : 6.6; deer.air = true; } };
const nearTub = () => tubs.find(t => !eaten.has(t.id) && hypot(t.x - deer.x, t.z - deer.z) < 2.3);
function eat() { if (deer.eat > 0 || deer.air) return; deer.eat = 1.9; const t = nearTub(); if (t) { deer.face = atan2(t.x - deer.x, t.z - deer.z); setTimeout(() => { t.top.visible = false; eaten.add(t.id); tally(); save(); if (eaten.size === tubs.length) note('Every tub in Egham', 'Runnymede in Bloom will be in touch.'); }, 1000); const p = people.find(p => hypot(p.x - deer.x, p.z - deer.z) < 14); if (p) say(p, 'Oi! Those are the council’s!'); } else deer.face = null; }
function call() { bark(); deer.neck.rotation.x = -.3; for (const p of people) if (hypot(p.x - deer.x, p.z - deer.z) < 9) { const d = hypot(p.x - deer.x, p.z - deer.z) || 1; p.ox += (p.x - deer.x) / d * 1.2; p.oz += (p.z - deer.z) / d * 1.2; p.cool = 0; } }

/* ============ the hunt ============ */
const HERD = 20, LIMIT = 300, MAG = 5, hunt = { on: false, scope: false, ammo: MAG, cool: 0, load: 0, kick: 0, time: LIMIT, score: 0, strikes: 0, shots: 0, hits: 0, over: false, zoom: 0 };
const herd = Array.from({ length: HERD }, (_, i) => { const d = cloneDeer(), stag = i % 3 === 0; d.horn.visible = stag; d.size = stag ? 1 : .8 + (i % 4) * .04; d.g.scale.setScalar(d.size); d.g.visible = false; scene.add(d.g); return Object.assign(d, { stag, x: 0, z: 0, y: 0, vy: 0, yaw: 0, v: 0, ph: i, eat: 0, air: false, dead: false, flee: 0, think: 0, head2: 0, t: i * 7 }); });
const nearestDeer = (x, z) => { let b = null, m = 1e9; for (const h of herd) if (!h.dead) { const d = (h.x - x) ** 2 + (h.z - z) ** 2; if (d < m) { m = d; b = h; } } return b; };
// Rifle, held in camera space
const gun = new THREE.Group(); { const wood = std({ color: 0x6a3f22, roughness: .55 }), steel = std({ color: 0x4a4f54, roughness: .4 }), rod = (r, l, y, z, m = steel, r2 = r) => { const o = part(new THREE.CylinderGeometry(r2, r, l, 14), m, 0, y, z, gun); o.rotation.x = -PI / 2; return o; }; rod(.011, .72, .012, -.62); part(new THREE.BoxGeometry(.042, .05, .5), wood, 0, -.018, -.4, gun); part(new THREE.BoxGeometry(.046, .062, .26), steel, 0, 0, -.1, gun); const st = part(new THREE.BoxGeometry(.045, .11, .36), wood, 0, -.055, .16, gun); st.rotation.x = -.2; rod(.017, .26, .072, -.12); rod(.024, .06, .072, -.27); rod(.022, .05, .072, .02); const bolt = part(new THREE.CylinderGeometry(.006, .006, .07), steel, .045, .005, -.02, gun); bolt.rotation.z = 1.2; part(new THREE.SphereGeometry(.012, 10, 8), steel, .078, -.008, -.02, gun);
  const sleeve = std({ color: 0x3c4a35 }), skin = std({ color: 0xd9a47a }); for (const [x, y, z, tx, ty, tz] of [[.02, -.06, .02, .24, -.3, .42], [-.01, -.055, -.38, -.3, -.34, .1]]) { part(new THREE.SphereGeometry(.036, 12, 10), skin, x, y, z, gun); const a = new THREE.Vector3(x, y, z), b = new THREE.Vector3(tx, ty, tz), m = part(new THREE.CylinderGeometry(.055, .036, a.distanceTo(b), 12), sleeve, 0, 0, 0, gun); m.position.copy(a).lerp(b, .5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), b.sub(a).normalize()); } gun.traverse(o => { o.castShadow = o.receiveShadow = false; }); }
const flash = new THREE.Mesh(new THREE.PlaneGeometry(.34, .34), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: tex(canvas(64, 64, g => { const l = g.createRadialGradient(32, 32, 2, 32, 32, 32); l.addColorStop(0, '#fff'); l.addColorStop(.3, '#ffd070'); l.addColorStop(1, '#ff700000'); g.fillStyle = l; g.fillRect(0, 0, 64, 64); })) })); flash.position.set(0, .012, -1.02); flash.visible = false; gun.add(flash); cam.add(gun); scene.add(cam); gun.visible = false;
const puffs = Array.from({ length: 5 }, () => { const m = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(48), 3)), new THREE.PointsMaterial({ size: .09, transparent: true, color: 0xcbb79a })); m.visible = false; m.frustumCulled = false; m.vel = new Float32Array(48); scene.add(m); return m; }); let puffN = 0;
const puff = (p, col) => { const m = puffs[puffN++ % 5], a = m.geometry.attributes.position; for (let i = 0; i < 16; i++) { a.setXYZ(i, p.x, p.y, p.z); m.vel[i * 3] = (random() - .5) * 3; m.vel[i * 3 + 1] = random() * 2.6; m.vel[i * 3 + 2] = (random() - .5) * 3; } a.needsUpdate = true; m.material.color.set(col); m.life = .7; m.visible = true; };
function spawn(h, i) { for (let k = 0; k < 300; k++) { const near = i < 5, x = near ? deer.x + (random() - .5) * 170 : -470 + random() * 790, z = near ? deer.z + (random() - .5) * 100 : -130 + random() * 330, d = hypot(x - deer.x, z - deer.z); if (d < (near ? 24 : 60) || indoors(x, z) || around(x, z).some(s => nearSeg(x, z, s.a, s.b)[0] < 1.4)) continue; h.x = x; h.z = z; break; } Object.assign(h, { y: 0, vy: 0, v: 0, yaw: random() * 6.28, dead: false, fall: 0, flee: 0, think: random(), eat: 0, air: false, want: 0 }); h.g.visible = true; h.g.rotation.set(0, h.yaw, 0); }
function reset() { for (const h of herd) h.g.visible = false; for (const p of people) { p.down = false; p.panic = 0; p.g.rotation.x = 0; } gun.visible = false; deer.g.visible = true; cam.fov = innerWidth < innerHeight ? 72 : 58; cam.updateProjectionMatrix(); $('end').hidden = true; if (document.pointerLockElement) document.exitPointerLock(); }
function start(h) { const touch = matchMedia('(pointer:coarse)').matches || document.body.classList.contains('touch'); reset(); document.body.className = 'playing' + (h ? ' hunt' : '') + (touch ? ' touch' : ''); playing = true; for (const k in K) K[k] = 0; document.activeElement?.blur(); hunt.on = h; setDay(0);
  if (!h) { look.yaw = deer.yaw; look.pitch = .2; note("You are the deer", `Shift to gallop, Space to jump, E to eat, Q to bark. Find the ${PLACES.length} landmarks marked in red on the map.`); return; }
  Object.assign(hunt, { scope: false, ammo: MAG, cool: 0, load: 0, kick: 0, time: LIMIT, score: 0, strikes: 0, shots: 0, hits: 0, over: false }); Object.assign(deer, { x: -30, z: 25, y: 0, vy: 0, air: false, v: 0, eat: 0, kx: 0, kz: 0 }); deer.g.visible = false; gun.visible = true; look.yaw = 2.04; look.pitch = 0; herd.forEach(spawn); if (!ac) try { ac = new AudioContext(); sound = true; $('bSound').textContent = 'Sound on'; } catch {} if (!touch) grab(); huntHud(); note('Twenty deer are loose in Egham', 'Brown dots on the map are deer. Hit three people and you are finished.'); }
function movePlayer(dt) { if (hunt.over) return; let ix = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0) + joy.x, iz = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0) - joy.y; const l = max(1, hypot(ix, iz)), sp = hunt.scope ? 1.7 : K.ShiftLeft || K.ShiftRight || K.run ? 8 : 4.6; ix *= sp / l; iz *= sp / l; const S = sin(look.yaw), C = cos(look.yaw), k = min(1, dt * 10);
  hunt.vx = lerp(hunt.vx || 0, S * iz - C * ix, k); hunt.vz = lerp(hunt.vz || 0, C * iz + S * ix, k); deer.x += (hunt.vx + deer.kx) * dt; deer.z += (hunt.vz + deer.kz) * dt; deer.kx *= 1 - min(1, dt * 3); deer.kz *= 1 - min(1, dt * 3); collide(deer, .4, deer.y); deer.x = clamp(deer.x, LIM.x0, LIM.x1); deer.z = clamp(deer.z, LIM.z0, LIM.z1); deer.v = hypot(hunt.vx, hunt.vz); deer.yaw = look.yaw;
  const gy = surface(deer.x, deer.z); if (deer.air) { deer.vy -= 17 * dt; deer.y += deer.vy * dt; if (deer.y <= gy && deer.vy < 0) { deer.y = gy; deer.vy = 0; deer.air = false; } } else if (deer.y > gy + .05) deer.air = true; else deer.y = gy; step += deer.v * dt; if (!deer.air && step > 1.7) { step = 0; tone(150, 70, .06, 'sine', .1); } }
function aimCam(dt) { hunt.zoom += ((hunt.scope && hunt.load <= 0 ? 1 : 0) - hunt.zoom) * min(1, dt * 12); hunt.kick *= 1 - min(1, dt * 7); const f = lerp(innerWidth < innerHeight ? 78 : 64, 15, hunt.zoom); if (abs(f - cam.fov) > .05) { cam.fov = f; cam.updateProjectionMatrix(); } const bob = calm ? 0 : sin(step * 3.7) * .025 * min(1, deer.v / 4), sway = calm ? 0 : hunt.zoom * .0016, yaw = look.yaw + sin(T * .9) * sway, pit = look.pitch - hunt.kick * .05 + sin(T * 1.3) * sway; cam.position.set(deer.x, deer.y + 1.66 + bob, deer.z); eye.copy(cam.position); cam.lookAt(cam.position.x + sin(yaw) * cos(pit), cam.position.y - sin(pit), cam.position.z + cos(yaw) * cos(pit));
  const z = hunt.zoom, ld = hunt.load > 0 ? sin(min(1, hunt.load / 1.7) * PI) : 0; gun.position.set(lerp(.2, 0, z), lerp(-.21, -.085, z) + bob * .3 - ld * .16, lerp(-.62, -.3, z) + hunt.kick * .09); gun.rotation.set(hunt.kick * .1 - ld * .5, lerp(.045, 0, z), ld * .3); gun.visible = z < .8; flash.visible = hunt.flash > 0; hunt.flash = (hunt.flash || 0) - dt; $('scope').style.opacity = z > .8 ? 1 : 0; $('cross').style.opacity = z > .4 ? 0 : 1; }
function reload() { if (!hunt.on || hunt.over || hunt.load > 0 || hunt.ammo === MAG) return; hunt.load = 1.7; for (const x of [.3, .6, .9, 1.4]) tone(900, 300, .05, 'square', .05, x); huntHud(); }
// Distance along a ray (o, unit d) to a capsule a-b of radius r, or Infinity
const rayCap = (o, d, a, b, r) => { let lo = Infinity; const n = max(1, Math.ceil(a.distanceTo(b) / (r * .7))); for (let i = 0; i <= n; i++) { const x = lerp(a.x, b.x, i / n) - o.x, y = lerp(a.y, b.y, i / n) - o.y, z = lerp(a.z, b.z, i / n) - o.z, t = x * d.x + y * d.y + z * d.z, m = x * x + y * y + z * z - t * t; if (t > 0 && m < r * r) lo = min(lo, t - Math.sqrt(r * r - m)); } return lo; };
const A3 = new THREE.Vector3(), B3 = new THREE.Vector3(), D3 = new THREE.Vector3();
function wallHit(o, d, far) { const fl = d.y < 0 ? -o.y / d.y : Infinity, end = min(far, fl, 320); for (let t = .3; t < end; t += .15) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (y > 26) return Infinity; const p = indoors(x, z); if (p && y < (heights.get(p) || 9)) return t; for (const s of around(x, z)) if (!s.poly && y < s.h && nearSeg(x, z, s.a, s.b)[0] < (s.h > 5 ? .2 : .1)) return t; } return end; }
function fire() { if (!hunt.on || hunt.over || hunt.cool > 0 || hunt.load > 0) return; if (!hunt.ammo) { reload(); return; } hunt.ammo--; hunt.shots++; hunt.cool = .85; hunt.kick = 1; hunt.flash = .05; tone(190, 34, .34, 'sawtooth', .3); tone(1500, 90, .09, 'square', .16); tone(700, 320, .05, 'square', .05, .42); tone(420, 800, .05, 'square', .05, .58);
  cam.updateMatrixWorld(); const o = cam.position.clone(), d = cam.getWorldDirection(D3).clone(); if (hunt.zoom < .5) { d.x += (random() - .5) * .012; d.y += (random() - .5) * .012; d.z += (random() - .5) * .012; d.normalize(); }
  let best = Infinity, what = null, crown = false; for (const h of herd) if (!h.dead && hypot(h.x - o.x, h.z - o.z) < 300) { const S = sin(h.yaw), C = cos(h.yaw), k = h.size; A3.set(h.x - S * .6 * k, h.y + 1.12 * k, h.z - C * .6 * k); B3.set(h.x + S * .55 * k, h.y + 1.14 * k, h.z + C * .55 * k); let t = rayCap(o, d, A3, B3, .33 * k); if (t < best) { best = t; what = h; crown = false; } h.g.updateMatrixWorld(true); h.head.getWorldPosition(A3); t = rayCap(o, d, A3, A3, .2 * k); if (t < best) { best = t; what = h; crown = true; } B3.set(h.x + S * .5 * k, h.y + 1.25 * k, h.z + C * .5 * k); t = rayCap(o, d, B3, A3, .13 * k); if (t < best) { best = t; what = h; crown = false; } A3.set(h.x, h.y + .15, h.z); B3.set(h.x, h.y + .9 * k, h.z); }
  for (const p of people) if (!p.down) { A3.set(p.x, .25, p.z); B3.set(p.x, 1.62, p.z); const t = rayCap(o, d, A3, B3, .24); if (t < best) { best = t; what = p; } } for (const c of cars) { A3.set(c.x - c.hx * 1.4, .75, c.z - c.hz * 1.4); B3.set(c.x + c.hx * 1.4, .75, c.z + c.hz * 1.4); const t = rayCap(o, d, A3, B3, .75); if (t < best) { best = t; what = c; } }
  const w = wallHit(o, d, best); if (w < best) { best = w; what = null; } if (best < 320) puff(A3.copy(o).addScaledVector(d, best), what && herd.includes(what) ? 0xa8754a : 0xd2cabb);
  for (const h of herd) if (!h.dead && hypot(h.x - deer.x, h.z - deer.z) < 75) { h.flee = 4 + random() * 3; h.think = 0; } for (const p of people) if (hypot(p.x - deer.x, p.z - deer.z) < 40) { p.panic = 4 + random() * 3; if (random() < .3) p.cool = 0; }
  if (herd.includes(what)) { what.dead = true; what.fall = 0; what.side = random() < .5 ? 1 : -1; hunt.hits++; const m = round(best), pts = 100 + min(200, m * 2) + (crown ? 100 : 0) + (what.stag ? 50 : 0); hunt.score += pts; pop(`+${pts}`, `${what.stag ? 'Stag' : 'Hind'} at ${m}m${crown ? ', head shot' : ''}`); if (herd.every(h => h.dead)) finish('All twenty deer accounted for'); }
  else if (people.includes(what)) { what.down = true; hunt.strikes++; hunt.score = max(0, hunt.score - 300); pop('−300', 'That was a person', true); for (const p of people) if (p !== what && hypot(p.x - what.x, p.z - what.z) < 30) p.panic = 8; if (hunt.strikes >= 3) finish('Three people hit. Hand over the rifle'); else note('You hit a person', `Strike ${hunt.strikes} of 3. Check what is behind the deer before you fire.`); }
  else if (cars.includes(what)) { beep(what); hunt.score = max(0, hunt.score - 25); pop('−25', 'Someone’s car', true); } huntHud(); }
function pop(a, b, bad) { const e = document.createElement('div'), s = document.createElement('small'); e.className = 'pop' + (bad ? ' bad' : ''); e.textContent = a; s.textContent = b; e.append(s); $('pops').replaceChildren(e); setTimeout(() => e.remove(), 1700); }
const huntHud = () => { $('hs').textContent = hunt.score; $('hd').textContent = `${herd.filter(h => h.dead).length}/${HERD}`; const t = max(0, Math.ceil(hunt.time)); $('ht').textContent = `${floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; $('hx').textContent = `${hunt.strikes}/3`; $('ammo').textContent = hunt.load > 0 ? 'Reloading' : hunt.ammo ? `${hunt.ammo} of ${MAG} rounds` : 'Empty. Press R'; };
const best = () => { try { return +localStorage.getItem('egham-hunt') || 0; } catch { return 0; } }, showBest = () => { const b = best(); $('best').textContent = b ? `Best score: ${b}` : ''; };
function finish(why) { if (hunt.over) return; hunt.over = true; hunt.scope = false; const left = max(0, floor(hunt.time)), clear = herd.every(h => h.dead); if (clear) hunt.score += left * 5; const old = best(), rec = hunt.score > old; if (rec) try { localStorage.setItem('egham-hunt', hunt.score); } catch {} huntHud(); setTimeout(() => { if (!hunt.on || !hunt.over) return; if (document.pointerLockElement) document.exitPointerLock(); $('why').textContent = why; $('final').textContent = hunt.score; $('stats').textContent = `${herd.filter(h => h.dead).length} of ${HERD} deer, ${hunt.shots ? round(hunt.hits / hunt.shots * 100) : 0}% accuracy, ${hunt.strikes} ${hunt.strikes === 1 ? 'person' : 'people'} hit.${clear ? ` Time bonus ${left * 5}.` : ''} ${rec ? 'A new best.' : `Best so far: ${old}.`}`; $('end').hidden = false; showBest(); $('again').focus(); }, 1300); }
// Score a heading by how far a deer could run that way before a building stops it
const clear = (x, z, a, n) => { for (let s = 2; s <= n; s += 2) if (indoors(x + sin(a) * s, z + cos(a) * s)) return s - 2; return n; };
function hunting(dt) { hunt.cool -= dt; if (hunt.load > 0 && (hunt.load -= dt) <= 0) { hunt.ammo = MAG; huntHud(); }
  if (!hunt.over) { hunt.time -= dt; if (tick % 10 === 0) huntHud(); if (hunt.time < 100 && day === 0) { setDay(1); note('The light is going', 'Not long left.'); } if (hunt.time <= 0) finish('Out of time'); }
  for (const m of puffs) if (m.visible) { m.life -= dt; const a = m.geometry.attributes.position; for (let i = 0; i < 16; i++) { m.vel[i * 3 + 1] -= 6 * dt; a.setXYZ(i, a.getX(i) + m.vel[i * 3] * dt, max(.02, a.getY(i) + m.vel[i * 3 + 1] * dt), a.getZ(i) + m.vel[i * 3 + 2] * dt); } a.needsUpdate = true; m.material.opacity = m.life / .7; if (m.life <= 0) m.visible = false; }
  for (const h of herd) { h.t += dt; if (h.dead) { h.fall = min(1, h.fall + dt * 2.2); h.g.rotation.order = 'YXZ'; h.g.rotation.z = h.side * PI / 2 * h.fall ** 2; h.g.position.y = h.y * (1 - h.fall) + .2 * h.fall; continue; }
    const dx = h.x - deer.x, dz = h.z - deer.z, d = hypot(dx, dz); h.g.rotation.z = 0; h.g.visible = d < 330; if (d < (deer.v > 6 ? 19 : 11) && h.flee < 1) { h.flee = 3; h.think = 0; }
    h.flee = max(0, h.flee - dt); h.think -= dt; h.eat = max(0, h.eat - dt);
    if (h.think <= 0) { const run = h.flee > 0; h.think = run ? .45 : 1.5 + random() * 3; if (!run && random() < .45) { h.want = 0; if (random() < .7) h.eat = 1.9; } else { const out = h.x < -500 || h.x > 330 || h.z < -170 || h.z > 250, goal = out ? atan2(-90 - h.x, 40 - h.z) : run ? atan2(dx, dz) : h.yaw + (random() - .5) * 1.6; let b = -1e9; for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI + random() * .4, sc = clear(h.x, h.z, a, run ? 22 : 12) * (run ? 1 : 1.2) + cos(a - goal) * (run ? 11 : 6) + cos(a - h.yaw) * 3; if (sc > b) { b = sc; h.head2 = a; } } h.want = run ? 10.5 + random() * 2 : 1.5; } }
    if (h.eat > 0) h.want = 0; h.v += clamp((h.want || 0) - h.v, -dt * 9, dt * 12); h.yaw += clamp(turn(h.yaw, h.head2), -dt * 4.5, dt * 4.5) * (h.v > .3 ? 1 : 0); const ox = h.x, oz = h.z; h.x += sin(h.yaw) * h.v * dt; h.z += cos(h.yaw) * h.v * dt;
    // hop anything low that is in the way
    if (!h.air && h.v > 1) { const fx = h.x + sin(h.yaw) * 1.5, fz = h.z + cos(h.yaw) * 1.5; if (around(fx, fz).some(s => s.h < 1.6 && nearSeg(fx, fz, s.a, s.b)[0] < .8)) { h.vy = 6.2; h.air = true; h.v = max(h.v, 4); } }
    if (h.air) { h.vy -= 17 * dt; h.y += h.vy * dt; if (h.y <= 0) { h.y = 0; h.vy = 0; h.air = false; } } else h.y = surface(h.x, h.z);
    if (collide(h, .55, max(h.y, 1.5)) && h.v > 1 && hypot(h.x - ox, h.z - oz) < h.v * dt * .4) h.think = min(h.think, .05); poseDeer(h, dt, h.t); } }

/* ============ main loop ============ */
let last = performance.now();
const surface = (x, z) => solids.some(p => inside(x, z, p)) ? .75 : 0;
function moveDeer(dt) {
  let ix = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0) + joy.x, iz = (K.KeyS || K.ArrowDown ? 1 : 0) - (K.KeyW || K.ArrowUp ? 1 : 0) + joy.y; const m = min(1, hypot(ix, iz)); let want = 0;
  if (m > .12 && deer.eat <= 0) { const dir = look.yaw + atan2(-ix, -iz); deer.yaw += clamp(turn(deer.yaw, dir), -dt * 5.5, dt * 5.5); want = m * (K.ShiftLeft || K.ShiftRight || K.run ? 12.5 : 4.2) * (abs(turn(deer.yaw, dir)) > 1.4 ? .35 : 1); }
  if (deer.eat > 0) { deer.eat -= dt; if (deer.face != null) deer.yaw += turn(deer.yaw, deer.face) * min(1, dt * 6); }
  deer.v += clamp(want - deer.v, -dt * 18, dt * 11); const ox = deer.x, oz = deer.z; deer.x += sin(deer.yaw) * deer.v * dt + deer.kx * dt; deer.z += cos(deer.yaw) * deer.v * dt + deer.kz * dt; deer.kx *= 1 - min(1, dt * 3); deer.kz *= 1 - min(1, dt * 3);
  // two circles, hips and chest, so the long body cannot poke through walls
  for (const [o, r] of [[.55, .42], [-.45, .4], [1.15, .25]]) { const q = { x: deer.x + sin(deer.yaw) * o, z: deer.z + cos(deer.yaw) * o }, X = q.x, Z = q.z; if (collide(q, r, deer.y)) { deer.x += q.x - X; deer.z += q.z - Z; } }
  if (m > .12) { const real = hypot(deer.x - ox, deer.z - oz) / dt; if (real < deer.v * .5) deer.v = max(real, 1); }
  const cx = clamp(deer.x, LIM.x0, LIM.x1), cz = clamp(deer.z, LIM.z0, LIM.z1); if (cx !== deer.x || cz !== deer.z) { deer.x = cx; deer.z = cz; if (noteT <= 0) note('That is far enough', 'You can smell the High Street behind you.'); }
  const gy = surface(deer.x, deer.z); if (deer.air) { deer.vy -= 17 * dt; deer.y += deer.vy * dt; if (deer.y <= gy && deer.vy < 0) { deer.y = gy; deer.vy = 0; deer.air = false; clop(); } } else if (deer.y > gy + .05) deer.air = true; else deer.y = gy;
  step += deer.v * dt; if (!deer.air && step > (deer.v > 7 ? 1.3 : .62)) { step = 0; clop(); } look.idle += dt;
  if (deer.v > 1 && look.idle > 1.6 && !joy.y) { const back = abs(turn(look.yaw, deer.yaw)); if (back < 2.4) look.yaw += turn(look.yaw, deer.yaw) * min(1, dt * 1.1); } }
function moveCam(dt, snap) { const cy = cos(look.pitch), hx = -sin(look.yaw), hz = -cos(look.yaw); let d = look.dist; const X = deer.x, Z = deer.z, Y = deer.y + 1.65; for (let s = .6; s < d; s += .3) { const x = X + hx * cy * s, z = Z + hz * cy * s; const p = indoors(x, z) || around(x, z).find(q => q.poly && nearSeg(x, z, q.a, q.b)[0] < .5)?.poly; if (p && Y + sin(look.pitch) * s < (heights.get(p) || 9) + 2) { d = max(1.4, s - .5); break; } } moveCam.d = lerp(moveCam.d ?? d, d, d < (moveCam.d ?? d) ? 1 : min(1, dt * 3)); d = moveCam.d; v3.set(X + hx * cy * d, max(.35, Y + sin(look.pitch) * d), Z + hz * cy * d); eye.lerp(v3, snap ? 1 : 1 - Math.exp(-dt * 14)); cam.position.copy(eye); cam.lookAt(X, Y - .1, Z); }
function roadHere() { let b = [6.5]; for (const r of roads) if (r.n && !/cycle/.test(r.c)) for (let i = 1; i < r.p.length; i++) { const d = nearSeg(deer.x, deer.z, r.p[i - 1], r.p[i])[0] - r.w / 2; if (d < b[0]) b = [d, r.n]; } return b[1]; }
function frame(now) { const raw = (now - last) / 1000; last = now; sim(min(.05, max(.001, raw))); pace(raw); requestAnimationFrame(frame); }
// Try a lower resolution when frames run long, and undo it if that did not help (some displays are capped at 30).
let ratio = min(devicePixelRatio, 1.75), acc = 0, cnt = 0, before = 0, settled = false;
const setRatio = v => { ratio = v; renderer.setPixelRatio(v); size(); };
function pace(t) { if (settled || t > .2 || T < 3) return; acc += t; if (++cnt < 70) return; const avg = acc / cnt; acc = cnt = 0; if (before && avg > before * .9) { setRatio(ratio / .8); settled = true; } else if (avg > .024 && ratio > .75) { before = avg; setRatio(ratio * .8); } else before = 0; }
function sim(dt) { T += dt; tick++;
  if (playing) hunt.on ? movePlayer(dt) : moveDeer(dt); poseDeer(deer, dt, T); if (hunt.on) hunting(dt); walkPeople(dt); drive(dt); runTrain(dt); if (!calm) for (const w of jets) w.offset.y += dt * .7;
  for (const g of gates) for (const a of g.arms) a.rotation.z += ((gateDown ? 0 : 1.35) - a.rotation.z) * min(1, dt * 1.5);
  if (playing) hunt.on ? aimCam(dt) : moveCam(dt); else { const a = calm ? .6 : .6 + sin(T * .06) * .35; cam.position.set(deer.x + sin(a) * 5.2, 1.9, deer.z + cos(a) * 5.2); { const o = innerWidth > 760 ? 1.7 : 0; cam.lookAt(deer.x - cos(a) * o, innerWidth > 760 ? 1.5 : .2, deer.z + sin(a) * o); } eye.copy(cam.position); }
  sun.target.position.set(round(deer.x), 0, round(deer.z)); sun.position.copy(sun.target.position).addScaledVector(sunDir, 150); sky.position.set(cam.position.x, 0, cam.position.z);
  if (tick % 15 === 0) { if (day) { const L = [...lamps].sort((a, b) => hypot(a.x - deer.x, a.z - deer.z) - hypot(b.x - deer.x, b.z - deer.z)); pool.forEach((l, i) => { l.position.x = L[i].x; l.position.z = L[i].z; }); }
    if (playing) { $('sname').textContent = roadHere() || (deer.z > 335 && deer.x > -30 && deer.x < 200 ? 'Manorcrofts' : 'Egham'); const t = !hunt.on && nearTub(), h = t && deer.eat <= 0 ? (document.body.classList.contains('touch') ? 'Eat these flowers' : 'Press E to eat these flowers') : ''; $('hint').textContent = h; $('hint').style.display = h ? 'block' : 'none';
      if (!hunt.on) for (const p of PLACES) if (!found.has(p.n) && hypot(p.x - deer.x, p.z - deer.z) < p.r) { found.add(p.n); tally(); save(); note(p.n, p.d + (found.size === PLACES.length ? ' That is every landmark in Egham.' : '')); break; } } }
  if (tick % 3 === 0 && playing) drawMap(); if (noteT > 0 && (noteT -= dt) <= 0) $('note').classList.remove('on');
  for (let i = says.length - 1; i >= 0; i--) { const s = says[i]; s.t -= dt; v3.set(s.p.x, 2.15, s.p.z).project(cam); s.el.style.display = v3.z < 1 ? '' : 'none'; s.el.style.transform = `translate(${(v3.x + 1) / 2 * innerWidth}px,${(1 - v3.y) / 2 * innerHeight}px) translate(-50%,-100%)`; if (s.t < 0) { s.el.remove(); says.splice(i, 1); } }
  renderer.shadowMap.needsUpdate = tick % 2 === 1; renderer.render(scene, cam); }
const size = () => { renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.fov = innerWidth < innerHeight ? 72 : 58; cam.updateProjectionMatrix(); }; addEventListener('resize', size); size();
let saved = null; try { saved = JSON.parse(localStorage.getItem(KEY)); } catch {}
const boot = d => { load(d && d.f ? d : saved); setDay(d?.day || 0); tally(); $('go').disabled = $('goDeer').disabled = false; $('go').textContent = 'Start the hunt'; showBest(); $('go').onclick = $('again').onclick = () => start(true); $('goDeer').onclick = () => start(false); $('quit').onclick = () => { document.body.className = ''; playing = false; hunt.on = false; reset(); }; requestAnimationFrame(frame); };
const hot = window.claude?.hot; hot?.snapshot?.(state); hot?.ready ? hot.ready(boot) : boot(hot?.data);
window.game = { hunt, herd, fire, reload, start, cam, deer, look, sim, setDay, K, cars, people, tubs, train, PLACES, renderer, indoors, moveCam }; // for poking at from the console
