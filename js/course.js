// The crossing: every platform and hazard is a pure function of shared time T, so all players see the same river.
import * as THREE from 'three';
import { build, G, C, clamp, lerp, HOLI, rng, instanced, mat4, blob } from './kit.js';
import { Flames } from './fx.js';
import { buildNight } from './night.js';
import { makeElephant, hull, garland, cowGeo, peacock, makeCharacter } from './actors.js';

export const FINISH_Z = -186.5, START_Z = 3;
const TAU = 6.2832;

export function makeCourse(parent, M, fx0, level = 1) {
  const scene = new THREE.Group(); parent.add(scene); const fx = { flames: new Flames(scene, 400, level === 2), dust: fx0.dust, spark: fx0.spark, sparks: (...a) => fx0.sparks(...a) };
  const P = [], rows = [], R = rng(5), hazards = [], pickups = [];
  const add = (row, o) => { const p = { type: 'pad', x: 0, y: 0, z: 0, hx: 1, hz: 1, top: .6, bx: 0, tilt: 0, k: 26, c: 5, sx: 0, sz: 0, vx: 0, vz: 0, load: 0, sink: 0, row, dx: 0, ...o }; p.x = p.px = p.bx; P.push(p); (rows[row] ||= []).push(p); if (p.mesh) { scene.add(p.mesh); p.mesh.position.set(p.x, p.y, p.z); } return p; };
  let r = 0, isl, bp, boom, arm, night = null;
  const posts = (k, hx, hz, y = .5) => { for (const x of [-hx, hx]) for (const z of [-hz, hz]) { k.add('wood', G.cyl(.13, .16, 3.6, 8), [x, y - 1.2, z], '#8a5a34'); k.add('gold', G.sph(.15, 10, 8), [x, y + .66, z]); } };
  const deck = (d, hz, hx, label) => { const g = build(M, k => { k.add('wood', G.box(hx * 2, .22, hz * 2), [0, .5, 0], '#d39a5e'); for (const z of [-hz, hz]) { k.add('wood', G.cyl(.11, .11, hx * 2 + .3, 8), [0, .5, z], '#e8b04a', [0, 0, Math.PI / 2]); } posts(k, hx, hz); k.add('cloth', G.box(hx * 1.1, .03, hz * 1.7), [0, .625, 0], '#c2183f'); for (const s of [-1, 1]) { k.add('wood', G.cyl(.07, .08, 4.4, 8), [s * hx, 2.6, hz], '#e8b04a'); garland(k, [s * hx, 4.5, hz], [s * (hx - 1.6), 1.2, hz], .1, 14, .085); k.add('cloth', G.box(.08, 1.7, .9), [s * hx, 3.8, hz - .5], s > 0 ? '#ff7a00' : '#e0115f'); k.add('gold', G.lathe([[0, 0], [.3, 0], [.36, .16], [.28, .14]], 14), [s * (hx - .5), .62, hz - .4]); } }); const p = add(r, { bx: 0, z: -d, hx, hz, top: .62, mesh: g, cp: true, label }); for (const s of [-1, 1]) fx.flames.add(s * (hx - .5), .74, -d + hz - .4, .8); return p; };

  // ---- start ghat
  add(r++, { type: 'ground', z: 5, hz: 7, hx: 30, top: .9, cp: true, label: 'Near ghat' });

  if (level === 1) {
  // ---- lotus floats: they sink under you
  const lotus = i => build(M, k => { const c = HOLI[i % 7]; k.add('paint', G.lathe([[0, 0], [1.25, 0], [1.5, .22], [1.46, .34], [0, .34]], 28), [0, -.12, 0], '#2f8f5b'); for (let ring = 0; ring < 2; ring++) for (let j = 0; j < 12; j++) { const a = (j + ring * .5) / 12 * TAU, q = 1.42 + ring * .18; k.add('paint', G.sph(1, 10, 8), [Math.cos(a) * q, .16 - ring * .14, Math.sin(a) * q], ring ? '#ffc4dc' : '#ff4f93', [0, -a, ring ? -.35 : .5], [.46, .09, .26]); } for (let j = 0; j < 26; j++) { const a = j / 26 * TAU; k.add('matte', G.ico(.125, 0), [Math.cos(a) * 1.24, .27, Math.sin(a) * 1.24], j % 2 ? '#ff8a00' : '#ffd21a', [j, j, 0]); } k.add('matte', G.cyl(1.14, 1.14, .05, 28), [0, .24, 0], c); k.add('matte', G.cyl(.8, .8, .06, 28), [0, .245, 0], '#fff3d0'); k.add('matte', G.cyl(.45, .45, .07, 20), [0, .25, 0], c); });
  [7, 12, 17, 22].forEach((d, i) => { for (const x of i % 2 ? [-5, 0, 5] : [-2.6, 2.6]) add(r, { type: 'float', round: true, bx: x, z: -d, hx: 1.42, hz: 1.42, top: .29, tilt: .5, k: 40, c: 5, sinks: true, mesh: lotus(r + (x | 0) + 5), mv: T => Math.sin(T * .55 + d + x) * .7, by: T => .12 + Math.sin(T * 1.3 + x + d) * .06 }); r++; });

  deck(27.3, 1.8, 5, 'Boatmen’s jetty'); r++;

  // ---- river boats gliding across: they roll with your weight
  const boat = (c, cc) => build(M, k => { hull(k, 11, 2.7, 1.05, c, '#ffc21a', '#3a2016', 1.0); k.add('wood', G.box(8.4, .1, 2.35), [0, .1, 0], '#d9a066'); for (let i = -4; i <= 4; i++) k.add('wood', G.box(.09, .05, 2.4), [i, .17, 0], '#8a5530'); for (const s of [-1, 1]) { k.add('wood', G.cyl(.05, .05, 2.9, 6), [s * 4.55, 1.6, 0], '#e8b04a'); garland(k, [s * 4.55, 3, 0], [s * 5.4, 1.1, 0], .15, 10, .08); k.add('cloth', G.box(.5, .32, .03), [s * 4.28, 2.8, 0], cc); garland(k, [s * 4.2, .3, 1.3], [0, .02, 1.36], .1, 18, .075); garland(k, [s * 4.2, .3, -1.3], [0, .02, -1.36], .1, 18, .075); } k.add('wood', G.cyl(.04, .04, 4.6, 6), [3.4, .28, .9], '#c08a55', [0, .1, 1.5]); });
  [32.8, 38.3, 43.8].forEach((d, i) => { add(r, { type: 'boat', bx: 0, z: -d, hx: 4.4, hz: 1.28, top: .15, tilt: 1, k: 30, c: 3.2, mesh: boat(['#1382b8', '#d3342b', '#2a9a58'][i], ['#ff7a00', '#ffd21a', '#ff2e88'][i]), mv: T => Math.sin(T * (.52 + i * .07) + i * 2.1) * 6, by: T => .42 + Math.sin(T * 1.1 + i) * .07 }); r++; });

  deck(49, 2, 5, 'Bamboo bridge'); r++;

  // ---- bamboo beams: hold your balance
  const beam = (d0, d1, xs, sway, gust) => { const L = d1 - d0; for (const x of xs) { const g = build(M, k => { for (const s of [-.085, .085]) k.add('paint', G.cyl(.105, .105, L, 10), [s, -.1, 0], '#d9b04a', [Math.PI / 2, 0, 0]); for (let i = 0; i <= L / 1.1; i++) k.add('paint', G.torus(.125, .025, 6, 14), [0, -.1, -L / 2 + i * 1.1], '#9a6a1e', [Math.PI / 2, 0, 0], [1.75, 1, 1]); for (let i = 1; i < L / 3.4; i++) { const z = -L / 2 + i * 3.4; k.add('wood', G.cyl(.06, .08, 3.4, 7), [.45, -1.2, z], '#b98a4a', [0, 0, .36]); k.add('wood', G.cyl(.06, .08, 3.4, 7), [-.45, -1.2, z], '#b98a4a', [0, 0, -.36]); k.add('cloth', G.cyl(.15, .15, .28, 10), [0, -.1, z], HOLI[i % 7], [Math.PI / 2, 0, 0], [1.6, 1, 1]); } }); add(r, { type: 'beam', bx: x, z: -(d0 + d1) / 2, hx: .2, hz: L / 2 + .06, top: .62, mesh: g, mv: sway ? T => Math.sin(T * .8 + x) * sway : null, gust, y: 0, meshY: .62 }); } r++; };
  beam(51, 65, [-3.4, 0, 3.4], 0, 1);

  // ---- sandbar camp
  isl = add(r, { type: 'ground', z: -75, hz: 10.2, hx: 11.6, top: .7, cp: true, label: 'Holi sandbar', cpz: -67 }); r++;
  scene.add(build(M, k => {
    k.push([0, 0, -75]); k.add('sand', G.lathe([[0, .72], [6, .72], [11, .7], [11.9, .62], [12.5, .15], [13.1, -.6], [14, -2.5]].reverse(), 56).scale(1, 1, .86), [0, 0, 0], '#e8c592');
    for (let i = 0; i < 15; i++) { const a = i / 15 * TAU, x = Math.cos(a) * 11.3, z = Math.sin(a) * 9; if (Math.abs(x) < 6) continue; k.add('wood', G.cyl(.06, .08, 4.2, 6), [x, 2.6, z], '#a87440'); k.add('gold', G.finial(.5), [x, 4.7, z]); k.add('cloth', G.box(1.3, .8, .04), [x + .68, 4.1, z], ['#ff6a00', '#e0115f', '#0e9aa7'][i % 3], [0, .3, 0]); }
    for (const [x, z, c] of [[-9, -2, '#ff8a00'], [9.2, 3, '#d81b60']]) { k.add('cloth', G.lathe([[2.5, 0], [2.45, 1.7], [.1, 3.6]], 10), [x, .7, z], c); k.add('gold', G.finial(.9), [x, 4.3, z]); k.add('cloth', G.lathe([[2.55, 1.75], [2.75, 1.4]], 10), [x, .7, z], '#fff0c8'); k.add('matte', G.box(1.1, 1.7, .2), [x, 1.5, z + 2.35], '#2a0d18'); }
    for (const [x, z] of [[-5.6, 4], [5.8, -4.6]]) { for (let i = 0; i < 9; i++) k.add('stone', G.ico(.26, 1), [x + Math.cos(i * .7) * .95, .8, z + Math.sin(i * .7) * .95], '#8f8078'); for (let i = 0; i < 5; i++) k.add('wood', G.cyl(.09, .11, 1.6, 6), [x, 1.1, z], '#5a3420', [1.05, i * 1.26, 0]); }
    for (let i = 0; i < 8; i++) { const s = i % 2 ? 1 : -1; k.add('matte', G.lathe([[.75, 0], [.4, .4], [.12, .8], [.001, .95]], 16), [s * (4.6 + (i % 3) * .5), .7, 6 - i * 1.7], HOLI[i % 7]); }
    k.add('matte', cowGeo(), [-7.2, .7, 6.4], '#ffffff', [0, 2.4, 0], 1.1); k.add('matte', cowGeo(), [7.8, .7, 7.2], '#ffffff', [0, -2, 0], 1); k.pop();
  }));
  for (const [x, z] of [[-5.6, 4], [5.8, -4.6]]) for (let i = 0; i < 5; i++) fx.flames.add(x + (R() - .5) * .7, 1, -75 + z + (R() - .5) * .7, 1.5 + R());
  { const m = new THREE.Mesh(G.disc(3.2), M.rangoli); m.position.set(0, .74, -75); m.receiveShadow = true; scene.add(m); const p = peacock(M); p.position.set(-8.6, .7, -79.5); p.rotation.y = .5; scene.add(p); }

  // ---- log rafts that tip, with colour cannons raking across
  const raft = i => build(M, k => { for (let j = 0; j < 9; j++) { const x = (j - 4) * .43; k.add('wood', G.cyl(.215, .215, 3.3 + (j % 2) * .2, 10), [x, 0, 0], j % 2 ? '#c98f55' : '#b87c45', [Math.PI / 2, 0, 0]); for (const s of [-1, 1]) k.add('matte', G.cyl(.17, .17, .02, 10), [x, 0, s * (1.66 + (j % 2) * .1)], '#f0cf9a', [Math.PI / 2, 0, 0]); } for (const z of [-1.05, 1.05]) k.add('wood', G.cyl(.09, .09, 3.9, 8), [0, .2, z], '#8a5530', [0, 0, Math.PI / 2]); k.add('cloth', G.box(1.7, .03, 1.5), [0, .235, 0], ['#e0115f', '#ff7a00', '#0e9aa7', '#7a1fa2'][i % 4]); for (const x of [-1.8, 1.8]) { k.add('wood', G.cyl(.04, .05, 1.8, 6), [x, 1, 1.35], '#e8b04a'); k.add('gold', G.sph(.09, 8, 6), [x, 1.95, 1.35]); } });
  [88.6, 94, 99.4, 104.8].forEach((d, i) => { for (const x of i % 2 ? [-1.8, 4.6] : [-4.6, 1.8]) add(r, { type: 'raft', bx: x, z: -d, hx: 1.9, hz: 1.62, top: .22, tilt: 3.1, k: 24, c: 3.4, mesh: raft(i), mv: T => Math.sin(T * .6 + i * 1.7) * 1.3, by: T => .22 + Math.sin(T * 1.2 + i + x) * .05 }); r++; });
  const cannon = (z, dir, ph, ci) => { const x0 = -dir * 11.5, g = build(M, k => { k.add('wood', G.box(3, .35, 2.4), [0, .1, 0], '#b87c45'); k.add('gold', G.lathe([[0, 0], [.42, 0], [.5, .3], [.36, .6], [.34, 1.7], [.46, 1.85], [.4, 1.9], [.28, 1.85], [.26, .4]], 20), [dir * .1, 1, 0], '#ffffff', [0, 0, -dir * 1.45]); k.add('cloth', G.cyl(.42, .42, .3, 16), [dir * .8, 1.08, 0], HOLI[ci], [0, 0, Math.PI / 2]); for (const s of [-1, 1]) k.add('wood', G.torus(.45, .08, 8, 18), [0, .7, s * .55], '#8a2f22', [Math.PI / 2, 0, 0]); for (let i = 0; i < 3; i++) k.add('matte', G.lathe([[.4, 0], [.2, .3], [.001, .5]], 12), [-dir * .9, .28, (i - 1) * .7], HOLI[(ci + i) % 7]); }); g.position.set(x0, 0, z); scene.add(g); hazards.push({ type: 'cannon', z, dir, ph, ci, x0, per: 3.4, sp: 13, g, last: -1 }); };
  cannon(-94, 1, 0, 0); cannon(-104.8, -1, 1.6, 2); cannon(-58, 1, .8, 1); 

  deck(110.4, 1.9, 5, 'Elephant bathing ghat'); r++;

  // ---- bathing elephants
  [116.1, 121.9, 127.7].forEach((d, i) => { for (const s of [-1, 1]) { const e = makeElephant(M, SILKS[(i * 2 + (s > 0)) % 5]); e.root.rotation.y = Math.PI; const ph = i * 1.9 + s; add(r, { type: 'ele', bx: s * 3, z: -d, hx: 1.15, hz: 1.75, top: 3.02, tilt: .35, k: 40, c: 6, mesh: e.root, anim: e, ph, mv: T => Math.sin(T * .5 + ph) * 1.1, by: T => -1.85 + Math.sin(T * .9 + ph) * .3 }); } r++; });

  // ---- the great spinning boom
  const boomG = build(M, k => { k.add('wood', G.cyl(6.1, 5.8, .4, 40), [0, .42, 0], '#c08a55'); k.add('stone', G.torus(6.05, .2, 8, 48), [0, .5, 0], '#c9583a'); k.add('carved', G.lathe([[.9, 0], [.9, .3], [.5, .6], [.42, 1.6], [.7, 1.9], [.3, 2.2], [0, 2.3]], 18), [0, .6, 0], '#f0b070'); k.add('gold', G.finial(1.2), [0, 2.85, 0]); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; k.add('matte', G.ico(.14, 1), [Math.cos(a) * 6.02, .72, Math.sin(a) * 6.02], i % 2 ? '#ff8a00' : '#ffd21a'); } }); const rg = new THREE.Mesh(G.disc(5.5), M.rangoli); rg.position.y = .635; rg.receiveShadow = true; boomG.add(rg);
  const bz = -138; bp = add(r, { type: 'boom', round: true, bx: 0, z: bz, hx: 6, hz: 6, top: .63, mesh: boomG, cp: true, cpz: bz + 5.1, label: 'Spinning mela wheel' }); r++;
  arm = build(M, k => { k.add('paint', G.cyl(.15, .15, 11.4, 10), [0, 0, 0], '#e0b545', [0, 0, Math.PI / 2]); for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) k.add('cloth', G.cyl(.185, .185, .38, 10), [s * (1.4 + i * .8), 0, 0], HOLI[i % 7], [0, 0, Math.PI / 2]); k.add('gold', G.sph(.27, 14, 10), [s * 5.75, 0, 0]); for (let i = 0; i < 5; i++) k.add('cloth', G.box(.3, .34, .02), [s * (2 + i * .8), -.25, 0], HOLI[(i + 3) % 7]); } }); arm.position.set(0, 1.08, bz); scene.add(arm);
  boom = { type: 'boom', p: bp, arm, w: 1.12, bz, ang: T => T * 1.12 % TAU }; hazards.push(boom);

  // ---- fire barges
  [148.4, 154.8, 161.2].forEach((d, i) => { const per = 3.6, jets = [-1.6, 1.6], g = build(M, k => { k.add('wood', G.box(6.6, .3, 4), [0, .1, 0], '#8f5a36'); k.add('wood', G.box(6.9, .5, .16), [0, -.08, 2], '#c8322a'); k.add('wood', G.box(6.9, .5, .16), [0, -.08, -2], '#c8322a'); for (const x of jets) { k.add('gold', G.lathe([[0, 0], [.95, 0], [1.05, .1], [.85, .06], [0, .03]], 26), [x, .255, 0]); for (let j = 0; j < 6; j++) k.add('stone', G.cyl(.09, .12, .1, 8), [x + Math.cos(j * 1.05) * .5, .32, Math.sin(j * 1.05) * .5], '#3a2a24'); } for (const x of [-3.2, 3.2]) for (const z of [-1.85, 1.85]) { k.add('wood', G.cyl(.07, .07, 1.3, 8), [x, .8, z], '#5a3420'); k.add('gold', G.lathe([[.05, 0], [.24, .15], [.28, .26], [.2, .2]], 12), [x, 1.4, z]); } }); const p = add(r, { type: 'fire', bx: 0, z: -d, hx: 3.25, hz: 2, top: .27, tilt: .25, k: 40, c: 6, mesh: g, by: T => .2 + Math.sin(T + i) * .04, mv: T => Math.sin(T * .5 + i * 2) * 1.4 }); r++;
    const lamps = []; for (const x of [-3.2, 3.2]) for (const z of [-1.85, 1.85]) lamps.push([x, z, fx.flames.add(0, 0, 0, .55)]);
    jets.forEach((jx, j) => { const f = []; for (let q = 0; q < 7; q++) f.push([q ? Math.cos(q * 1.05) * .5 : 0, q ? Math.sin(q * 1.05) * .5 : 0, fx.flames.add(0, 0, 0, 0)]); hazards.push({ type: 'fire', p, jx, ph: j * per / 2 + i * .7, per, f, lamps: j ? null : lamps, on: 0, phase: T => ((T + j * per / 2 + i * .7) % per) / per }); }); });

  deck(167, 1.8, 5, 'Last beam'); r++;
  beam(168.8, 181.2, [-3, 0, 3], .55, 1.5);
  } else { night = buildNight({ scene, M, fx, add, deck, hazards, next: () => r++, row: () => r }); ({ isl, bp, arm, boom } = night); }
  add(r, { type: 'ground', z: -188, hz: 7, hx: 30, top: .9, last: true });

  /* pickups: marigolds (−0.3 s each) and mirchi (chilli boost) */
  const mg = build(M, k => { for (let i = 0; i < 26; i++) { const y = 1 - i / 25 * 2, q = Math.sqrt(1 - y * y), a = i * 2.4; k.add('matte', G.ico(.11, 0), [Math.cos(a) * q * .2, y * .17, Math.sin(a) * q * .2], i % 3 ? '#ff8a00' : '#ffd21a'); } }), mgeo = mg.children[0].geometry;
  const chilliGeo = blob([{ a: [0, .28, 0], b: [.05, .02, 0], r: .13, r2: .12, c: '#f01010' }, { a: [.05, .02, 0], b: [.2, -.34, 0], r: .12, r2: .02, c: '#e00808' }, { e: [0, .37, 0], s: [.1, .05, .1], c: '#2f9a3a', k: .02 }, { a: [0, .38, 0], b: [-.08, .56, 0], r: .03, c: '#2f9a3a', k: .02 }], { cell: .02, k: .05 });
  const orb = night && night.orb, pick = (kind, p, ox, oz, h = 1) => { const m = kind > 1 ? orb(kind - 2) : new THREE.Mesh(kind ? chilliGeo : mgeo, kind ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .18, emissive: '#7a0a00', emissiveIntensity: .8 }) : M.matte); if (kind < 2) { m.scale.setScalar(kind ? 1.35 : 1.25); m.castShadow = true; m.layers.set(1); } scene.add(m); pickups.push({ kind, p, ox, oz, h, m, x: 0, y: 0, z: 0, taken: new Map() }); };
  if (night) night.pickups(pick, P); else {
  for (const p of P) { if (p.type === 'float' && p.row % 2) pick(0, p, 0, 0, 1); if (p.type === 'boat') for (const x of [-3.2, 3.2]) pick(0, p, x, 0); if (p.type === 'beam') for (const z of [-3.6, 0, 3.6]) pick(0, p, 0, z, .95); if (p.type === 'raft') pick(0, p, 1.25, 0); if (p.type === 'ele') pick(0, p, 0, 0, 1.15); if (p.type === 'fire') for (const x of [-1.6, 1.6]) pick(0, p, x, 0, 1); }
  for (let i = 0; i < 6; i++) pick(0, isl, Math.sin(i * 1.05) * 3.2, Math.cos(i * 1.05) * 3.2); for (let i = 0; i < 6; i++) pick(0, bp, Math.sin(i * 1.05) * 3.6, Math.cos(i * 1.05) * 3.6);
  pick(1, isl, 0, -1.5, 1.1); pick(1, P.find(p => p.type === 'boat'), 0, 0, 1.1); pick(1, P.filter(p => p.cp)[4], 3.2, 0, 1.1); pick(1, bp, -4.2, 0, 1.1); pick(1, P.filter(p => p.type === 'raft')[3], -1, 0, 1.1);
  }

  const surf = (p, x, z) => p.y + p.top + (x - p.x) * p.sx + (z - p.z) * p.sz;
  const inside = (p, x, z, pad = 0) => { if (p.solid === false) return false; const dx = Math.abs(x - p.x), dz = Math.abs(z - p.z); return p.round ? dx * dx + dz * dz < (p.hx + pad) ** 2 : dx < p.hx + pad && dz < p.hz + pad; };
  const course = { level, root: scene, P, rows, hazards, pickups, surf, inside, boom, isl,
    step(T, dt, players) { // platform motion + weight response
      for (const p of P) { p.px = p.x; p.x = p.bx + (p.mv ? p.mv(T) : 0); p.dx = p.x - p.px; if (Math.abs(p.dx) > .6) p.dx = 0; if (p.by) p.y = p.by(T); if (p.ph !== undefined && p.type === 'ghost') { const f = ((T / 7 + p.ph) % 1 + 1) % 1; p.f = f; p.solid = f < .72; }
        if (!p.tilt && !p.sinks) continue; let mx = 0, mz = 0, n = 0; for (const q of players) if (q.on === p) { mx += (q.x - p.x) / p.hx; mz += (q.z - p.z) / p.hz; n++; }
        p.vx += (-p.k * p.sx - p.c * p.vx - mx * p.tilt * 1.9 / Math.max(1, p.hx * .55) + Math.sin(T * 1.7 + p.z) * .16 * p.tilt) * dt; p.vz += (-p.k * p.sz - p.c * p.vz - mz * p.tilt * 1.9 / Math.max(1, p.hz * .55) + Math.sin(T * 1.4 + p.z * 2) * .16 * p.tilt) * dt; p.sx = clamp(p.sx + p.vx * dt, -.5, .5); p.sz = clamp(p.sz + p.vz * dt, -.5, .5);
        if (p.sinks) { p.sink = clamp(p.sink + (n ? .19 + .06 * n : -.5) * dt, 0, .95); p.y -= p.sink; } else { p.load = lerp(p.load, n, 1 - Math.exp(-dt * 6)); p.y -= p.load * .035; } } },
    fireOn(h, T) { const f = h.phase(T); return f < .42 ? 1 : f > .86 ? .15 : 0; }, // .15 = warning flicker
    gust: T => Math.sin(T * .9) * .55 + Math.sin(T * 2.3 + 1) * .3 + Math.sin(T * .37 + 2) * .35,
    cannonX(h, T) { const f = (T + h.ph) % h.per; return { x: h.x0 + h.dir * (1.4 + f * h.sp), live: f * h.sp < 23, n: Math.floor((T + h.ph) / h.per), f }; },
    draw(T, dt, me, fz) { const near = z => fz.some(f => Math.abs(z - f + 25) < 68);
      for (const p of P) if (p.mesh) { p.mesh.visible = p.cp || near(p.z); if (!p.mesh.visible) continue; p.mesh.position.set(p.x, p.y + (p.meshY || 0), p.z); if (p.tilt || p.sinks) p.mesh.rotation.set(-Math.atan(p.sz), p.type === 'ele' ? Math.PI : 0, Math.atan(p.sx) * (p.type === 'ele' ? -1 : 1)); if (p.anim) p.anim.animate(T, p.ph); }
      arm.rotation.y = -boom.ang(T); if (night) night.draw(T, dt, fz, course);
      for (const h of hazards) { if (h.type === 'fire') { const s = course.fireOn(h, T); h.on = lerp(h.on, s, 1 - Math.exp(-dt * 12)); const y = surf(h.p, h.p.x + h.jx, h.p.z); h.f.forEach(([x, z, i], q) => fx.flames.set(i, h.p.x + h.jx + x, y + .05, h.p.z + z, h.on < .04 ? .16 : h.on * (q ? 1.75 : 2.7))); if (h.on > .6 && Math.random() < dt * 22) fx.spark.emit(h.p.x + h.jx, y + 1, h.p.z, Math.random() * 2 - 1, 5, Math.random() * 2 - 1, C('#ff9a3a'), .2, 1, .5, -1); if (h.lamps) for (const [x, z, i] of h.lamps) fx.flames.set(i, h.p.x + x, surf(h.p, h.p.x + x, h.p.z + z) + 1.38, h.p.z + z, .6); }
        if (h.type === 'cannon') { const c = course.cannonX(h, T); if (c.n !== h.last) { h.last = c.n; h.boom = true; for (let i = 0; i < 20; i++) fx.dust.emit(h.x0 + h.dir * 1.8, 1.25, h.z, h.dir * (2 + Math.random() * 9), Math.random() * 2, Math.random() * 3 - 1.5, C(HOLI[h.ci]), 1.4, 1.4, 2.5, -.4); } if (c.live) for (let i = 0; i < 2; i++) fx.dust.emit(c.x + Math.random() * .8, 1.1 + Math.random() * .9, h.z + Math.random() * 1.1 - .55, h.dir * 3, Math.random(), Math.random() - .5, C(HOLI[(h.ci + (Math.random() < .3 ? 1 : 0)) % 7]), 1.5, 1.1, 2, -.5); h.g.position.y = Math.sin(T + h.z) * .05; h.g.rotation.z = -h.dir * Math.max(0, .12 - c.f * .3); } }
      for (const c of pickups) { c.x = c.p.x + c.ox; c.z = c.p.z + c.oz; c.y = surf(c.p, c.x, c.z) + c.h + Math.sin(T * 2.4 + c.ox + c.z) * .1; c.m.position.set(c.x, c.y, c.z); c.m.rotation.y = T * 2; c.m.visible = near(c.z) && !(me && me.every(q => c.taken.has(q))); }
    } };
  return course;
}
const SILKS = ['#e0115f', '#ff7a00', '#1f8fbf', '#7a1fa2', '#1e9e4e'];
