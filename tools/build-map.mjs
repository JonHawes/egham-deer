// Turns an Overpass API dump of Egham into the compact records the game loads.
// Usage: node build-map.mjs <overpass.json> <out.json>
// Map data (c) OpenStreetMap contributors, ODbL.
import fs from 'node:fs';
const [,, src, out] = process.argv;
const els = JSON.parse(fs.readFileSync(src, 'utf8')).elements;

// Local metres: origin at the Magna Carta fountain, x east, z south.
const LAT = 51.43228, LON = -0.54624, KX = 111320 * Math.cos(LAT * Math.PI / 180), KZ = 111260;
const r1 = v => Math.round(v * 10) / 10;
const pt = p => [r1((p.lon - LON) * KX), r1((LAT - p.lat) * KZ)];
const B = { x0: -640, x1: 470, z0: -330, z1: 430 };
const inB = ([x, z], m = 0) => x > B.x0 - m && x < B.x1 + m && z > B.z0 - m && z < B.z1 + m;
const hash = n => { let h = (n ^ 0x9e3779b9) >>> 0; h = Math.imul(h ^ h >>> 16, 0x45d9f3b); h = Math.imul(h ^ h >>> 16, 0x45d9f3b); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
let seed = 7; const rnd = () => hash(seed++);
const area = p => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; };
const mid = p => p.reduce((a, q) => [a[0] + q[0] / p.length, a[1] + q[1] / p.length], [0, 0]);
const inside = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const near = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz || 1e-9; const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L)); const px = a[0] + dx * t, pz = a[1] + dz * t; return [Math.hypot(x - px, z - pz), px, pz, t]; };
const flat = p => p.flat();
const rec = [];

/* ---------- roads ---------- */
const W = { primary: 7.5, secondary: 6.6, tertiary: 6, residential: 5.2, unclassified: 5.4, living_street: 4.6, service: 3.6, pedestrian: 4, footway: 1.8, cycleway: 2.2, path: 1.4, steps: 2, track: 2.6 };
const roads = [];
for (const e of els) {
  const t = e.tags || {};
  if (e.type !== 'way' || !W[t.highway] || t.tunnel || t.covered === 'yes') continue;
  if (t.area === 'yes') { const p = e.geometry.map(pt).slice(0, -1); if (p.some(q => inB(q))) rec.push({ t: 'a', k: 'square', p: flat(p) }); continue; }
  const runs = [[]];
  for (const q of e.geometry.map(pt)) if (inB(q, 60)) runs.at(-1).push(q); else runs.push([]);
  let w = W[t.highway];
  if (t.lanes === '1' && w > 5) w = 4.2;
  const precinct = e.id === 419950517;              // the 20mph access-only stretch
  if (t.footway === 'crossing') continue;
  for (const p of runs) if (p.length > 1) roads.push({ t: 'r', c: precinct ? 'precinct' : t.highway, w, n: t.footway === 'sidewalk' ? undefined : t.name, o: t.oneway === 'yes' ? 1 : undefined, p });
}
const mainRoads = roads.filter(r => /primary|secondary|tertiary|residential|unclassified|living|precinct|pedestrian/.test(r.c));
const facing = roads.filter(r => !/footway|cycleway|path|steps|track|primary/.test(r.c));
const toRoad = (x, z, list) => { let b = [1e9]; for (const r of list) for (let i = 1; i < r.p.length; i++) { const d = near(x, z, r.p[i - 1], r.p[i]); if (d[0] < b[0]) b = [...d, r]; } return b; };

/* ---------- buildings ---------- */
// Materials/storeys from the listed-building descriptions, keyed by OSM way id.
const OVER = {
  149928435: { l: 2, m: 'red', r: 'hip' },                 // Red Lion: brick, hipped roof, tile-hung gables
  152323161: { l: 2, m: 'white', r: 'hip', s: 1 },         // King's Arms: painted brick, hipped slate
  150278221: { l: 2, m: 'red' },                           // 176: red brick
  150278231: { l: 2, m: 'white' },                         // 177: stucco
  150278224: { l: 2, m: 'white', r: 'hip' },               // 178: stucco
  282780309: { l: 2, m: 'white', r: 'hip', s: 1 },         // 179: stucco, slate
  149928467: { l: 2 }, 150278219: { l: 3, m: 'red' },
  149928477: { l: 3, m: 'red', k: 'chapel', r: 'gable' },  // United Church
  149928407: { l: 2, m: 'red', k: 'chapel', r: 'gable' },
  133662538: { l: 3, m: 'yellow', k: 'stjohns' },          // St John the Baptist: stock brick
};
const byAddr = { '72': { l: 3, m: 'yellow', r: 'hip', s: 1 }, '80': { l: 2, m: 'white' }, '55': { l: 2, m: 'white', r: 'hip' }, '76': { l: 2, m: 'white' }, '75': { l: 2, m: 'white' }, '169': { l: 2, m: 'white', s: 1 }, '65': { l: 1, m: 'red' } };
const blds = [], edgeCount = new Map(), key = (a, b) => [a, b].map(q => q.join()).sort().join('|');
for (const e of els) {
  if (e.type !== 'way' || !e.tags?.building || !e.geometry) continue;
  let p = e.geometry.map(pt).slice(0, -1).filter((q, i, a) => !i || q.join() !== a[i - 1].join());
  if (p.length < 3 || !inB(mid(p))) continue;
  if (area(p) < 0) p.reverse();
  blds.push({ id: e.id, t: e.tags, p, a: area(p) });
}
for (const b of blds) b.p.forEach((q, i) => { const k = key(q, b.p[(i + 1) % b.p.length]); edgeCount.set(k, (edgeCount.get(k) || 0) + 1); });
const inAny = (x, z) => blds.find(b => Math.abs(b.p[0][0] - x) < 120 && Math.abs(b.p[0][1] - z) < 120 && inside(x, z, b.p));
for (const b of blds) {
  const t = b.t, ty = t.building, c = mid(b.p), h = hash(b.id % 1e9), zone = hash(Math.floor(c[0] / 55) * 971 + Math.floor(c[1] / 55) * 31 + 5000);
  const small = b.a < 45, house = /house|detached|terrace|residential|semi/.test(ty);
  let l = +t['building:levels'] || (/garage|shed|greenhouse|roof/.test(ty) || small ? 1 : ty === 'office' ? 3 : ty === 'apartments' ? 3 : ty === 'retail' ? (h > .45 ? 3 : 2) : 2);
  const z = h < .7 ? zone : hash(b.id % 1e9 + 1);
  let m = z < .5 ? 'red' : z < .72 ? 'yellow' : 'white';
  if (ty === 'apartments' || ty === 'office' || (l > 3)) m = zone < .5 ? 'modern' : 'modernY';
  if (/train_station/.test(ty)) m = 'red';
  if (/college|school/.test(ty)) m = b.id === 151687060 || b.id === 151687044 ? 'red' : 'modern';
  let r = ty === 'roof' ? 'canopy' : (b.a > 520 || ((ty === 'office' || ty === 'apartments' || ty === 'college') && b.a > 260)) || t['roof:shape'] === 'flat' || (small && /garage|yes/.test(ty)) ? 'flat' : (/^detached|semi/.test(ty) || (house && h > .8)) ? 'hip' : 'gable';
  let s = h < .35 ? 1 : 0, k = house ? 'house' : /garage|shed/.test(ty) ? 'garage' : undefined;
  const o = { ...(t['addr:street'] === 'High Street' ? byAddr[t['addr:housenumber']] : null), ...OVER[b.id] };
  l = o.l ?? l; m = o.m ?? m; r = o.r ?? r; s = o.s ?? s; k = o.k ?? k;
  Object.assign(b, { l, m, r, s, k });
  // Ridge: perpendicular to party walls in a terrace, otherwise along the longest wall.
  let best = 0, ang = 0, party = 0, pa = 0; b.blind = '';
  b.p.forEach((q, i) => { const n = b.p[(i + 1) % b.p.length], L = Math.hypot(n[0] - q[0], n[1] - q[1]), sh = edgeCount.get(key(q, n)) > 1;
    const mx = (q[0] + n[0]) / 2 + (n[1] - q[1]) / L * .7, mz = (q[1] + n[1]) / 2 - (n[0] - q[0]) / L * .7;
    const hidden = sh || !!blds.find(o => o !== b && Math.abs(o.p[0][0] - mx) < 100 && Math.abs(o.p[0][1] - mz) < 100 && inside(mx, mz, o.p));
    b.blind += hidden ? '1' : '0';
    if (L > best) { best = L; ang = Math.atan2(n[1] - q[1], n[0] - q[0]); }
    if (sh && L > party) { party = L; pa = Math.atan2(n[1] - q[1], n[0] - q[0]) + Math.PI / 2; } });
  b.g = party > 4 && b.a < 260 ? pa : ang;
  // Front wall: the visible one closest to a street.
  let fs_ = 1e9; b.f = -1;
  b.p.forEach((q, i) => { if (b.blind[i] === '1') return; const n = b.p[(i + 1) % b.p.length], L = Math.hypot(n[0] - q[0], n[1] - q[1]); if (L < 2.4) return;
    const mx = (q[0] + n[0]) / 2, mz = (q[1] + n[1]) / 2, d = toRoad(mx, mz, facing); const dot = ((n[1] - q[1]) * (d[1] - mx) - (n[0] - q[0]) * (d[2] - mz)) / L / (d[0] || 1);
    const sc = d[0] - L * .15 + (dot < .4 ? 30 : 0); if (sc < fs_) { fs_ = sc; b.f = i; } });
  rec.push({ t: 'b', p: flat(b.p), l, m, r, s: s || undefined, k, g: Math.round(b.g * 1000) / 1000, b: b.blind, f: b.f });
}

/* ---------- shopfronts ---------- */
const shops = [];
const isShop = t => t.name && !/parking|worship|fuel|fire_station|library|parking|community|social_|school|childcare|college|grave|clinic|atm/.test(t.amenity || '') && (t.shop || /cafe|restaurant|fast_food|pub|bank|pharmacy|cinema|post_office|dentist|veterinary/.test(t.amenity || '') || /High Street|Station Road/.test(t['addr:street'] || ''));
for (const e of els) {
  const t = e.tags || {}; if (!isShop(t) || t.highway || t.building === 'college') continue;
  const c = e.type === 'node' ? pt(e) : e.geometry ? mid(e.geometry.map(pt).slice(0, -1)) : null; if (!c || !inB(c)) continue;
  let best = null; const own = e.type === 'way' ? blds.find(b => b.id === e.id) : null;
  const wanted = facing.filter(r => !t['addr:street'] || !/service/.test(r.c));
  for (const b of own ? [own] : blds) { if (Math.hypot(b.p[0][0] - c[0], b.p[0][1] - c[1]) > 90) continue; const isIn = own || inside(...c, b.p);
    b.p.forEach((q, i) => { if (b.blind[i] === '1') return; const n = b.p[(i + 1) % b.p.length], L = Math.hypot(n[0] - q[0], n[1] - q[1]); if (L < 2.6) return;
      const d = near(...c, q, n); if (!own && d[0] > 28) return; const m = own ? [(q[0] + n[0]) / 2, (q[1] + n[1]) / 2] : [d[1], d[2]], rd = toRoad(...m, wanted);
      const dot = ((n[1] - q[1]) * (rd[1] - m[0]) - (n[0] - q[0]) * (rd[2] - m[1])) / L / (rd[0] || 1);
      const sc = (own ? 0 : d[0]) + (isIn ? 0 : 6) + rd[0] * .8 - Math.min(L, 12) * .3 + (dot < .5 ? 25 : 0);
      if (!best || sc < best.sc) best = { sc, b, i, q, n, L, u: (own ? .5 : d[3]) * L }; }); }
  if (best && best.sc < 45) shops.push({ ...best, name: t.name, kind: t.shop || t.amenity || 'office', x: c[0], z: c[1] });
}
const groups = Map.groupBy(shops, s => s.b.id + ':' + s.i);
let ns = 0;
for (const g of groups.values()) {
  g.sort((a, b) => a.u - b.u);
  const { q, n, L } = g[0], dx = (n[0] - q[0]) / L, dz = (n[1] - q[1]) / L;
  // Too many tenants for one wall: share it evenly.
  const even = g.length > 1 && (L / g.length < 4 || g.some((s, i) => i && s.u - g[i - 1].u < 2.4));
  g.forEach((s, i) => {
    let a = even ? L * i / g.length : i ? (g[i - 1].u + s.u) / 2 : 0, b = even ? L * (i + 1) / g.length : i < g.length - 1 ? (s.u + g[i + 1].u) / 2 : L;
    const cap = /Tesco|Iceland|Poundstretcher|Everyman/.test(s.name) ? 18 : 9; a = Math.max(a, s.u - cap / 2); b = Math.min(b, s.u + cap / 2);
    if (b - a < 1.8) return; ns++;
    rec.push({ t: 's', n: s.name, k: s.kind, p: [q[0] + dx * a, q[1] + dz * a, q[0] + dx * b, q[1] + dz * b].map(r1) });
  });
}

/* ---------- areas, lines, street furniture ---------- */
const AK = t => t.natural === 'water' || t.leisure === 'swimming_pool' ? 'water' : t.natural === 'wood' || t.natural === 'scrub' ? 'wood' : t.leisure === 'pitch' ? 'pitch' : t.amenity === 'parking' ? 'park' : t.amenity === 'fuel' ? 'park' : t.leisure === 'playground' ? 'play' : /park|garden|recreation/.test((t.leisure || '') + (t.landuse || '')) || t.landuse === 'grass' || t.landuse === 'meadow' || t.amenity === 'grave_yard' || t.landuse === 'allotments' ? 'grass' : t.landuse === 'retail' || t.landuse === 'commercial' ? 'pave' : t.railway === 'platform' ? 'platform' : null;
const areas = [], trees = [];
for (const e of els) {
  const t = e.tags || {}; if (e.type !== 'way' || t.building || t.highway || !e.geometry) continue;
  const p = e.geometry.map(pt), closed = p[0].join() === p.at(-1).join(), k = AK(t);
  if (k && closed && t.parking !== 'underground' && t.parking !== 'multi-storey' && p.some(q => inB(q, 40))) { const q = p.slice(0, -1); areas.push({ k, q }); rec.push({ t: 'a', k, p: flat(q) }); }
  if (/^(fence|wall|hedge|retaining_wall)$/.test(t.barrier) && p.some(q => inB(q))) rec.push({ t: 'l', k: t.barrier === 'retaining_wall' ? 'wall' : t.barrier, p: flat(p) });
  if (t.railway === 'rail') { const q = p.filter(q => inB(q, 260)); if (q.length > 1) rec.push({ t: 'rail', p: flat(q) }); }
  if (t.natural === 'tree_row') for (let i = 1; i < p.length; i++) { const L = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); for (let s = 0; s < L; s += 7) trees.push([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * s / L, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * s / L, 1]); }
}
const FK = { street_lamp: 'lamp', bus_stop: 'bus', bench: 'bench', waste_basket: 'bin', post_box: 'post', telephone: 'phone', bollard: 'bollard', level_crossing: 'lc', fountain: 'fountain' };
for (const e of els) if (e.type === 'node') { const t = e.tags || {}, p = pt(e); if (!inB(p)) continue;
  if (t.natural === 'tree') trees.push([...p, 1]);
  const k = t.memorial === 'war_memorial' ? 'war' : FK[t.highway] || FK[t.amenity] || FK[t.barrier] || FK[t.railway];
  if (k) rec.push({ t: 'n', k, x: p[0], z: p[1] });
  if (t.highway === 'crossing' && /uncontrolled|marked|traffic_signals|zebra/.test(t.crossing || '') && t['crossing:markings'] !== 'no') { const d = toRoad(...p, mainRoads); if (d[0] < 1) { const r = d[4]; let a = 0, bd = 1e9; for (let i = 1; i < r.p.length; i++) { const q = near(...p, r.p[i - 1], r.p[i]); if (q[0] < bd) { bd = q[0]; a = Math.atan2(r.p[i][1] - r.p[i - 1][1], r.p[i][0] - r.p[i - 1][0]); } } rec.push({ t: 'n', k: 'zebra', x: p[0], z: p[1], a: Math.round(a * 1000) / 1000, w: r.w }); } } }
const free = (x, z, m) => !inAny(x, z) && toRoad(x, z, roads)[0] > m && !areas.some(a => /park$|platform|pitch|pave|water/.test(a.k) && inside(x, z, a.q));
const box = q => [Math.min(...q.map(v => v[0])), Math.min(...q.map(v => v[1])), Math.max(...q.map(v => v[0])), Math.max(...q.map(v => v[1]))];
for (const a of areas) if (a.k === 'wood' || a.k === 'grass') { const [x0, z0, x1, z1] = box(a.q), g = a.k === 'wood' ? 7 : 19;
  for (let x = Math.max(x0, B.x0); x < Math.min(x1, B.x1); x += g) for (let z = Math.max(z0, B.z0); z < Math.min(z1, B.z1); z += g) { const X = x + rnd() * g, Z = z + rnd() * g; if (a.k === 'grass' && rnd() > .55) continue; if (inside(X, Z, a.q) && free(X, Z, 3)) trees.push([X, Z, a.k === 'wood' ? 1 : 0]); } }
for (let i = 0; i < 2600 && trees.length < 1500; i++) { const x = B.x0 + rnd() * (B.x1 - B.x0), z = B.z0 + rnd() * (B.z1 - B.z0); if (free(x, z, 5.5) && !blds.some(b => b.p.some(q => Math.hypot(q[0] - x, q[1] - z) < 3.5))) trees.push([x, z, 0]); }
for (const [x, z] of trees) if (inB([x, z], 40) && !inAny(x, z)) rec.push({ t: 'n', k: 'tree', x: r1(x), z: r1(z) });
for (const r of roads) rec.push({ ...r, p: flat(r.p) });

fs.writeFileSync(out, '[\n' + rec.map(r => JSON.stringify(r)).join(',\n') + '\n]\n');
const n = {}; for (const r of rec) { const k = r.t + (r.t === 'n' || r.t === 'a' ? ':' + r.k : ''); n[k] = (n[k] || 0) + 1; }
console.log(n, 'shops placed', ns, 'of', shops.length, (fs.statSync(out).size / 1024 | 0) + 'KB');
if (process.env.DEBUG) {
  for (const s of rec.filter(r => r.t === 's')) console.log(s.n, s.p.join(' '));
  for (const r of roads.filter(r => /foot|ped/.test(r.c) && r.p.some(q => q[0] > 95 && q[0] < 140 && q[1] > -50 && q[1] < 20))) console.log('FOOT', r.c, r.p.join(' '));
  const pr = roads.find(r => r.c === 'precinct'); console.log('PRECINCT', pr.p.join(' '));
}
