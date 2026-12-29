// Level 2, "Night of spirits": the moonlit course, its hazards and its colossal scenery.
import * as THREE from 'three';
import { build, G, C, U, clamp, lerp, instanced, mat4, rng, decimate } from './kit.js';
import { makeElephant, garland } from './actors.js';
import { makeTiger, makeSpirit, spiritMat, spiritGeo, makeShiva, makeGanesha, makeDurga, makeNaga, makeBolt, aura } from './legends.js';

export const SPELLS = [
  { name: 'Vayu’s gust', color: '#7ff5dc', hint: 'Blows nearby rivals away' },
  { name: 'Garuda’s wings', color: '#ffc21a', hint: 'Higher jumps and a long glide' },
  { name: 'Durga’s shield', color: '#ff4a86', hint: 'Shrugs off dangers and one fall' },
  { name: 'Indra’s lightning', color: '#7ab4ff', hint: 'Strikes the racer ahead' }
];

export function buildNight({ scene, M, fx, add, deck, hazards, next, row }) {
  const R = rng(77), spirits = [], tigers = [], ghosts = [], colossi = [], put = (o, x, y, z, ry = 0, s = 1) => { o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); scene.add(o); return o; };

  /* ---- ghost lotuses that fade in and out of the world ---- */
  const proto = build(M, k => { k.add('paint', G.lathe([[0, 0], [1.25, 0], [1.5, .22], [1.42, .32], [0, .32]], 26), [0, -.1, 0], '#4fd6e8'); for (let q = 0; q < 2; q++) for (let j = 0; j < 12; j++) { const a = (j + q * .5) / 12 * 6.283, rr = 1.42 + q * .2; k.add('paint', G.sph(1, 10, 8), [Math.cos(a) * rr, .16 - q * .12, Math.sin(a) * rr], q ? '#7a6bff' : '#a9f4ff', [0, -a, q ? -.3 : .55], [.48, .08, .26]); } for (let j = 0; j < 8; j++) { const a = j / 8 * 6.283; k.add('paint', G.sph(1, 8, 6), [Math.cos(a) * .62, .225, Math.sin(a) * .62], '#ffffff', [0, -a, 0], [.36, .02, .12]); } });
  const ghost = (d, x, ph) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: .2, emissive: C('#2ab8e8'), emissiveIntensity: .7 }), g = new THREE.Mesh(proto.children[0].geometry, m); g.castShadow = true; const p = add(row(), { type: 'ghost', round: true, bx: x, z: -d, hx: 1.42, hz: 1.42, top: .25, mesh: g, ph, mv: T => Math.sin(T * .5 + d + x) * .5, by: T => .14 + Math.sin(T * 1.2 + x + d) * .05 }); p.mat = m; ghosts.push(p); };
  [7, 12, 17, 22].forEach((d, i) => { [-4.4, 0, 4.4].forEach((x, j) => ghost(d, x + (i % 2 ? .8 : -.8), j / 3 - i * .13)); next(); });
  deck(27.3, 1.8, 5, 'Tiger rocks'); next();

  /* ---- rocks where tigers pace ---- */
  const rock = (d, list) => { const p = add(row(), { type: 'rock', bx: 0, z: -d, hx: 6, hz: 2.5, top: .72, mesh: build(M, k => { k.add('stone', G.box(12.1, 1.4, 5.1), [0, .02, 0], '#8c94b8'); for (let i = 0; i < 34; i++) { const a = i / 34 * 6.283, q = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); k.add('stone', G.ico(.55 + R() * .5, 1), [Math.cos(a) * q * 6.1, -.1 + R() * .2, Math.sin(a) * q * 2.6], ['#7a82a6', '#6a7298', '#98a0c4'][i % 3], [R() * 6, R() * 6, 0], [1, .8, .8]); } for (let i = 0; i < 9; i++) k.add('matte', G.sph(1, 10, 6), [(R() - .5) * 11, .7, (R() - .5) * 4], '#3d6a4a', [0, 0, 0], [.5 + R() * .6, .035, .4 + R() * .4]); for (const s of [-1, 1]) { k.add('carved', G.box(.7, 1.9, .7), [s * 5.5, 1.5, -1.9], '#9aa2cc'); k.add('stone', G.sph(.32, 14, 10), [s * 5.5, 2.7, -1.9], '#b8c0e8'); } }) }); for (const s of [-1, 1]) fx.flames.add(s * 5.5, 2.95, -d - 1.9, 1.1);
    list.forEach(([oz, w, ph, white]) => { const t = makeTiger(M, { white, glow: white ? '#6ad8ff' : '#ffc02a' }); t.root.scale.setScalar(1.35); scene.add(t.root); const h = { type: 'tiger', p, oz, w, ph, t, x: T => Math.sin(T * w + ph) * 4.3, v: T => Math.cos(T * w + ph) * 4.3 * w }; hazards.push(h); tigers.push(h); }); next(); return p; };
  rock(33.8, [[0, .62, 0, false]]); rock(41, [[.85, .7, 1, true], [-1, .6, 3.4, false]]);
  const dk = deck(47.4, 1.8, 5, 'Serpent bridge'); dk.boon = 2; dk.boonText = 'Durga lends you her shield'; next();

  /* ---- three serpents, crossed by drifting spirits ---- */
  const spirit = (z, dir, ph, per = 4.6, c = '#5fd8ff') => { const s = makeSpirit(c); s.root.scale.setScalar(1.25); scene.add(s.root); const h = { type: 'spirit', z, dir, ph, per, sp: 6, x0: -dir * 12, s }; hazards.push(h); spirits.push(h); };
  const nagas = []; [-3.6, 0, 3.6].forEach((x, i) => { const n = makeNaga(M, 15.8, ['#1f9a86', '#5a4fd0', '#1c74b8'][i]); n.root.children[0].castShadow = true; add(row(), { type: 'beam', bx: x, z: -57.1, hx: .22, hz: 7.95, top: .64, mesh: n.root, mv: T => Math.sin(T * .75 + x) * .4, gust: .85, meshY: .62 }); nagas.push(n); }); next();
  spirit(-54.5, 1, 0); spirit(-59.5, -1, 1.9, 4.6, '#b07aff');

  /* ---- shrine island ---- */
  const isl = add(row(), { type: 'ground', z: -75, hz: 10.2, hx: 11.6, top: .7, cp: true, label: 'Isle of blessings', cpz: -67 }); next();
  scene.add(build(M, k => { k.push([0, 0, -75]); k.add('sand', G.lathe([[14, -2.5], [13.1, -.6], [12.5, .15], [11.9, .62], [11, .7], [6, .72], [0, .72]], 56).scale(1, 1, .86), [0, 0, 0], '#8f96c4'); for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * 6.283, x = Math.cos(a) * 10.4, z = Math.sin(a) * 8.4; if (Math.abs(x) < 5.6) continue; k.add('carved', G.box(.9, 4.4, .9), [x, 2.6, z], '#a8b0dc'); k.add('stone', G.box(1.3, .3, 1.3), [x, 4.9, z], '#c4cbf0'); k.add('gold', G.lathe([[.05, 0], [.4, .16], [.46, .34], [.34, .28]], 16), [x, 5.05, z]); garland(k, [x, 4.6, z + .5], [x, 2.2, z + .55], 0, 9, .1); } for (let i = 0; i < 7; i++) for (const s of [-1, 1]) k.add('matte', G.ico(.4 + R() * .5, 1), [s * (7.5 + R() * 2), .8, -6 + i * 2], '#4a5f8a', [R() * 6, 0, 0]); k.pop(); }));
  for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * 6.283, x = Math.cos(a) * 10.4; if (Math.abs(x) >= 5.6) fx.flames.add(x, 5.35, -75 + Math.sin(a) * 8.4, 1.3); }
  { const m = new THREE.Mesh(G.disc(3.4), M.rangoli); m.position.set(0, .74, -75); m.receiveShadow = true; scene.add(m); }
  const pet = [[-7.2, -70, .9, true], [7.2, -80, -.7, false]].map(([x, z, ry, w]) => { const t = makeTiger(M, { white: w, glow: w ? '#6ad8ff' : '#ffc02a' }); put(t.root, x, .7, z, ry, 1.9); return t; });

  /* ---- giant elephants wading across: climb from back to back ---- */
  const S = 2.4; [89.4, 95.4, 101.4].forEach((d, i) => { const e = makeElephant(M, ['#7a1fa2', '#e0115f', '#0e9aa7'][i]), g = new THREE.Group(), dir = i % 2 ? -1 : 1, topY = [1.45, 2.1, 2.55][i]; e.root.scale.setScalar(S); e.root.rotation.y = dir * Math.PI / 2; g.add(e.root); add(row(), { type: 'gele', bx: 0, z: -d, hx: 2.25, hz: 1.8, top: 3.02 * S + .05, tilt: .3, k: 40, c: 6, mesh: g, anim: e, ph: i * 2, mv: T => Math.sin(T * .42 + i * 1.6) * 3, by: T => topY - 3.02 * S + Math.sin(T * .8 + i) * .12 }); next(); });
  const dk2 = deck(107.3, 1.8, 5, 'Wheel of blue fire'); dk2.boon = -1; dk2.boonText = 'Ganesha clears your path'; next();

  /* ---- wheel of spirit fire ---- */
  const bz = -117.4, wheel = build(M, k => { k.add('stone', G.cyl(6.1, 5.7, .5, 44), [0, .38, 0], '#8890bc'); k.add('stone', G.torus(6.05, .2, 8, 48), [0, .5, 0], '#5a5fa0'); k.add('carved', G.lathe([[.95, 0], [.95, .3], [.5, .6], [.42, 1.5], [.75, 1.8], [.3, 2.1], [0, 2.2]], 18), [0, .6, 0], '#aab2e4'); k.add('gold', G.finial(1.2), [0, 2.75, 0]); }), rg = new THREE.Mesh(G.disc(5.6), M.rangoli); rg.position.y = .638; rg.receiveShadow = true; wheel.add(rg);
  const bp = add(row(), { type: 'boom', round: true, bx: 0, z: bz, hx: 6, hz: 6, top: .63, mesh: wheel, cp: true, cpz: bz + 5.1, label: 'Jump the blue fire' }); next();
  const arm = build(M, k => { k.add('gold', G.cyl(.09, .09, 11.4, 10), [0, 0, 0], '#ffffff', [0, 0, Math.PI / 2]); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) k.add('gold', G.torus(.17, .035, 6, 14), [s * (1.2 + i * .85), 0, 0], '#fff', [0, 0, Math.PI / 2]); }); arm.position.set(0, 1.02, bz); scene.add(arm);
  const boom = { type: 'boom', cold: true, p: bp, arm, w: 1.2, ang: T => T * 1.2 % 6.2832 }; hazards.push(boom); const armF = []; for (const s of [-1, 1]) for (let i = 0; i < 9; i++) armF.push([s * (1.3 + i * .54), fx.flames.add(0, 0, 0, .8)]);

  /* ---- thunder stones: runes light, then lightning lands ---- */
  [127.6, 133.8, 140].forEach((d, i) => { const p = add(row(), { type: 'storm', bx: 0, z: -d, hx: 3.25, hz: 1.9, top: .5, mesh: build(M, k => { k.add('stone', G.box(6.5, 1, 3.8), [0, -.01, 0], '#7078a4'); k.add('carved', G.box(6.8, .3, 4.1), [0, -.1, 0], '#a0a8d8'); for (const x of [-3.1, 3.1]) for (const z of [-1.7, 1.7]) { k.add('carved', G.box(.36, 1.1, .36), [x, .9, z], '#b0b8e8'); k.add('gold', G.sph(.2, 12, 8), [x, 1.6, z]); } }), mv: T => Math.sin(T * .45 + i * 2) * 1.2 }); next();
    [-1.6, 1.6].forEach((jx, j) => { const mat = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), ru = new THREE.Group(); ru.add(new THREE.Mesh(new THREE.RingGeometry(1.05, 1.2, 40).rotateX(-Math.PI / 2), mat), new THREE.Mesh(new THREE.RingGeometry(.62, .68, 3).rotateX(-Math.PI / 2), mat), new THREE.Mesh(new THREE.RingGeometry(.62, .68, 3).rotateX(-Math.PI / 2).rotateY(Math.PI), mat)); scene.add(ru); const bolt = makeBolt(); scene.add(bolt.root); hazards.push({ type: 'bolt', p, jx, per: 3.8, ru, mat, bolt, last: 0, phase: T => ((T + j * 1.9 + i * .8) % 3.8) / 3.8 }); }); });
  rock(146.6, [[.9, .75, .5, false], [-1, .66, 3, true]]);
  deck(153, 1.8, 5, 'Lotus of the last light'); next();
  [158.4, 163.4].forEach((d, i) => { [-4, 0, 4].forEach((x, j) => ghost(d, x, j / 3 - i * .13)); next(); });
  deck(168.6, 1.8, 5, 'Bridge of moonlight'); next();
  const moon = []; [-3, 0, 3].forEach((x, i) => { const m = new THREE.MeshBasicMaterial({ color: C('#6fb4ff').multiplyScalar(1.15), transparent: true, opacity: .8 }), g = new THREE.Group(), b = new THREE.Mesh(G.box(.42, .1, 10.9), m), h = new THREE.Mesh(G.box(.95, .02, 10.9), new THREE.MeshBasicMaterial({ color: '#234a9a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); g.add(b, h); for (let j = 0; j < 9; j++) { const o = new THREE.Mesh(G.torus(.36, .025, 6, 24), m); o.position.set(0, .0, -4.8 + j * 1.2); g.add(o); } add(row(), { type: 'beam', bx: x, z: -175.8, hx: .2, hz: 5.5, top: .62, mesh: g, mv: T => Math.sin(T * .8 + x) * .6, gust: 1.45, meshY: .57 }); moon.push(m); }); next();
  spirit(-174, 1, .7, 4.6, '#7affc8'); spirit(-178, -1, 2.6, 4.6, '#ff8ae0');
  add(row(), { type: 'ground', z: -188, hz: 7, hx: 30, top: .9, last: true });

  /* ---- colossi: gods, giant elephants, watching tigers ---- */
  const halo = (g, r, y, a, b, z = -.55) => { const q = aura(r, a, b); q.position.set(0, y, z); g.add(q); return q.material.uniforms.pw; };
  const shiva = makeShiva(M); put(shiva, -37, 16.5, -218, .22, 11); const pw = [halo(shiva, 2.3, 1.75, '#5a9dff', '#3a62ff')];
  const streamM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: 2, uniforms: { time: U.time }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float time;void main(){float s=sin(u.x*90.-time*9.+sin(u.y*18.)*2.)*.5+.5,t=sin(u.y*44.+u.x*8.)*.5+.5;gl_FragColor=vec4(vec3(.25,.75,1.5)*(.35+s*.5+t*.45)*smoothstep(0.,.05,u.x),1.);}' });
  { const t = new THREE.Mesh(G.tube([[0, 2.24, 0], [.16, 2.62, .12], [.5, 2.72, .4], [.86, 2.2, .85], [1.02, 1.1, 1.25], [1.08, -1.6, 1.6]], .05, 50, 10), streamM); t.layers.set(1); shiva.add(t); }
  const gan = makeGanesha(M); put(gan, 27, 3, -92, -1.0, 5); pw.push(halo(gan, 1.9, 1.6, '#ffb84a', '#ff6a2a'));
  const dur = makeDurga(M); put(dur.root, -26, 1.2, -62, .85, 4.2); { const q = aura(1.7, '#ff6a9a', '#ff2a5a'); q.position.set(0, 2.6, -.5); dur.root.add(q); pw.push(q.material.uniforms.pw); }
  scene.add(build(M, k => { k.add('stone', G.lathe([[13, -3], [11.5, .2], [9, 1.15], [0, 1.25]], 14), [-26, 0, -62], '#6f78a6'); k.add('stone', G.lathe([[12, -3], [10.5, .1], [8.6, .7], [0, .8]], 14), [27, 0, -92], '#6f78a6'); for (const [cx, cz] of [[-26, -62], [27, -92]]) for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; k.add('gold', G.lathe([[0, 0], [.4, 0], [.5, .25], [.4, .2]], 14), [cx + Math.cos(a) * 8.6, 1.1, cz + Math.sin(a) * 8.6]); } }, { shadow: false }));
  for (const [cx, cz] of [[-26, -62], [27, -92]]) for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; fx.flames.add(cx + Math.cos(a) * 8.6, 1.4, cz + Math.sin(a) * 8.6, 1.4); }
  [[46, -36, -1.0, 7, '#7a1fa2'], [-50, -122, 1.2, 8.5, '#1f5fbf'], [50, -150, -1.4, 7.5, '#e0115f']].forEach(([x, z, ry, s, c], i) => { const e = makeElephant(M, c); e.root.scale.setScalar(s); e.root.rotation.y = ry; scene.add(e.root); const em = new THREE.MeshBasicMaterial({ color: C('#8fe8ff').multiplyScalar(3) }); for (const q of [-1, 1]) { const b = new THREE.Mesh(G.sph(.055, 10, 8), em); b.position.set(q * .49, .03, .46); e.head.add(b); } colossi.push({ e, x, z, ry, s, ph: i * 2 }); });
  const big = [[-13.5, false], [13.5, true]].map(([x, w]) => { const t = makeTiger(M, { white: w, glow: w ? '#6ad8ff' : '#ffb020' }); put(t.root, x, .9, -188.5, x < 0 ? .35 : -.35, 3.6); return t; });

  /* ambient spirits over the water */
  const amb = []; for (let i = 0; i < 54; i++) { const s = R() < .5 ? -1 : 1; amb.push({ m: mat4([s * (13 + R() * 40), 1.8 + R() * 8, -6 - R() * 172], [0, 0, 0], .7 + R() * 1.3) }); } { const m = instanced(decimate(spiritGeo(), .15), spiritMat(true), amb); m.layers.set(1); scene.add(m); }

  const orbM = SPELLS.map(s => new THREE.MeshStandardMaterial({ color: s.color, emissive: s.color, emissiveIntensity: 1.5, roughness: .1 }));
  let mist = 0; return { isl, bp, arm, boom,
    orb(i) { const g = new THREE.Group(); g.add(new THREE.Mesh(G.ico(.24, 3), orbM[i])); for (let q = 0; q < 2; q++) { const t = new THREE.Mesh(G.torus(.38, .025, 6, 28), M.gold); t.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(t.geometry.attributes.position.count * 3).fill(1), 3)); t.rotation.set(q ? 1.2 : .4, 0, q ? .5 : -.6); g.add(t); } g.traverse(o => o.layers.set(1)); return g; },
    pickups(pick, P) { let n = 0; for (const p of P) { if (p.type === 'ghost' && p.bx > -2 && p.bx < 2) pick(0, p, 0, 0, 1); if (p.type === 'rock') { for (const x of [-3, 3]) pick(0, p, x, 0); pick(2 + n++ % 4, p, 0, -1.6, 1); } if (p.type === 'beam') { for (const z of p.hz > 6 ? [-5, 0, 5] : [-3, 2]) pick(0, p, 0, z, .95); } if (p.type === 'gele') pick(0, p, 1, 0, 1); if (p.type === 'storm') for (const x of [-1.6, 1.6]) pick(0, p, x, 0, 1); }
      for (let i = 0; i < 6; i++) { pick(0, isl, Math.sin(i * 1.05) * 3.2, Math.cos(i * 1.05) * 3.2); pick(0, bp, Math.sin(i * 1.05) * 3.6, Math.cos(i * 1.05) * 3.6); } [-4.5, -1.5, 1.5, 4.5].forEach((x, i) => pick(2 + i, isl, x, -5.6, 1)); const cps = P.filter(p => p.cp && p.type === 'pad'); pick(3, cps[0], -3, 0, 1); pick(2, cps[2], 3, 0, 1); pick(5, cps[3], -3, 0, 1); pick(3, cps[4], 3, 0, 1); pick(1, isl, 0, 0, 1.1); pick(1, bp, -4.2, 0, 1.1); },
    draw(T, dt, fz, course) { const near = z => fz.some(f => Math.abs(z - f + 25) < 70);
      for (const p of ghosts) { if (!p.mesh.visible) continue; const f = p.f, blink = f > .56 && f < .72 ? .7 + .3 * Math.sin(T * 12) : 1; p.vis = lerp(p.vis ?? 1, p.solid ? blink : .10, 1 - Math.exp(-dt * 16)); p.mat.opacity = p.vis * .95; p.mat.emissiveIntensity = p.solid ? .75 + (blink < 1 ? .8 : 0) : .25; p.mesh.castShadow = p.solid; if (p.was && !p.solid) for (let i = 0; i < 8; i++) fx.spark.emit(p.x + R() * 2 - 1, .5, p.z + R() * 2 - 1, 0, 1.5, 0, C('#7fe8ff'), .3, 1, .6, .5); p.was = p.solid; }
      for (const h of tigers) { h.t.root.visible = near(h.p.z); if (!h.t.root.visible) continue; const v = h.v(T); h.face = lerp(h.face ?? 0, v > 0 ? 1 : -1, 1 - Math.exp(-dt * 5)); h.t.root.position.set(h.p.x + h.x(T), h.p.y + h.p.top - .02, h.p.z + h.oz); h.t.root.rotation.y = h.face * Math.PI / 2; h.lunge = Math.max(0, (h.lunge || 0) - dt); h.t.root.position.y += Math.sin(h.lunge / .5 * 3.14) * .5; h.t.animate(T + h.ph, clamp(Math.abs(v) / 2, .15, 1.1), h.lunge > 0); }
      for (const h of spirits) { const c = course.cannonX(h, T); h.s.root.visible = near(h.z) && c.f * h.sp < 26; h.s.root.position.set(c.x, 1.55 + Math.sin(T * 2 + h.z) * .18, h.z); h.s.root.rotation.y = h.dir * 1.2; h.s.mat.uniforms.k.value = clamp(c.f * 1.5, 0, 1) * clamp((26 - c.f * h.sp) / 4, 0, 1); }
      arm.visible = near(bz); const a = boom.ang(T); for (const [x, i] of armF) fx.flames.set(i, Math.cos(a) * x, .92, bz + Math.sin(a) * x, near(bz) ? .85 : 0);
      for (const h of hazards) if (h.type === 'bolt') { const f = h.phase(T), x = h.p.x + h.jx, y = h.p.y + h.p.top; h.ru.visible = near(h.p.z); h.ru.position.set(x, y + .03, h.p.z); h.ru.rotation.y = T * (f > .6 ? 4 : .6); const w = f < .12 ? 3 : f > .6 ? 1 + (f - .6) * 6 : .22; h.mat.color.set(f < .12 || f > .6 ? '#9ac8ff' : '#3a6ad8').multiplyScalar(w); h.bolt.set(x, y, h.p.z, near(h.p.z) && f < .12 ? 1 - f / .12 : 0); if (f < h.last - .5 && near(h.p.z)) { h.boom = true; fx.sparks(x, y + .2, h.p.z, 26, 6, C('#9ad0ff')); } h.last = f; }
      nagas.forEach((n, i) => { n.hood.rotation.z = Math.sin(T * 1.1 + i * 2) * .12; n.hood.rotation.y = Math.PI + Math.sin(T * .7 + i) * .3; }); moon.forEach((m, i) => m.opacity = .72 + Math.sin(T * 2 + i) * .16);
      colossi.forEach(c => { c.e.root.position.set(c.x + Math.sin(c.ry) * Math.sin(T * .06 + c.ph) * 12, -c.s * 1.05 + Math.sin(T * .5 + c.ph) * .5, c.z + Math.cos(c.ry) * Math.sin(T * .06 + c.ph) * 12); c.e.root.rotation.z = Math.sin(T * .5 + c.ph) * .025; c.e.animate(T * .5, c.ph); }); pet.forEach((t, i) => t.animate(T + i, .06)); big.forEach((t, i) => t.animate(T * .7 + i * 2, .06)); dur.tiger.animate(T, .05); pw.forEach((u, i) => u.value = .85 + Math.sin(T * 1.1 + i * 2) * .22);
      mist -= dt; if (mist < 0) { mist = .13; const z = fz[0] - 6 - Math.random() * 40, x = (Math.random() - .5) * 60; fx.dust.emit(x, .3, z, .7, .06, 0, C('#5a78b8'), 7, 7, .2, 0); const g = Math.random() * 6.28; fx.spark.emit((Math.random() - .5) * 26, .4 + Math.random() * 3, fz[0] - 3 - Math.random() * 26, Math.cos(g) * .5, .5, Math.sin(g) * .5, C(['#7ff5dc', '#8ab8ff', '#d49aff'][Math.random() * 3 | 0]), .16, 3.4, .3, .05); } } };
}
