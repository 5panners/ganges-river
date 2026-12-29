// Shared building blocks: procedural textures, materials, a static-geometry batcher and an SDF modeller.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const U = { time: { value: 0 }, night: { value: 0 } };
export const SUN = new THREE.Vector3(-0.60, 0.21, -0.77).normalize();   // visible sun disc
export const KEY = new THREE.Vector3(-0.70, 0.62, 0.42).normalize();     // key light, cheated round so facades catch it
export const C = h => new THREE.Color(h);
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const HOLI = ['#ff2e88', '#ffc21a', '#19b8ff', '#7a2cff', '#22c55e', '#ff5a1f', '#ff1744'];

/* ---------- atmospheric fog: warms up when you look towards the sun ---------- */
const S = THREE.ShaderChunk;
S.fog_pars_vertex = `#ifdef USE_FOG
varying float vFogDepth; varying vec3 vFogDir;
#endif`;
S.fog_vertex = `#ifdef USE_FOG
vFogDepth = length(mvPosition.xyz); vFogDir = (vec4(mvPosition.xyz,0.)*viewMatrix).xyz;
#endif`;
S.fog_pars_fragment = `#ifdef USE_FOG
uniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogDir; uniform float fogDensity;
#endif`;
S.fog_fragment = `#ifdef USE_FOG
float fogFactor = 1.0 - exp(-pow(max(fogDensity*vFogDepth,0.),1.45));
float fs = pow(max(dot(normalize(vFogDir+1e-5),vec3(${SUN.x.toFixed(4)},${SUN.y.toFixed(4)},${SUN.z.toFixed(4)})),0.),5.);
gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor + (fogColor.b>fogColor.r ? vec3(.18,.30,.6) : vec3(1.0,.42,.12))*fs*.6, fogFactor*.92);
#endif`;

// every rigged vertex here follows exactly one part, so read one matrix instead of blending four
S.skinbase_vertex = '#ifdef USE_SKINNING\nmat4 boneMatX = getBoneMatrix( skinIndex.x );\n#endif';
S.skinnormal_vertex = '#ifdef USE_SKINNING\nobjectNormal = mat3( boneMatX ) * objectNormal;\n#endif';
S.skinning_vertex = '#ifdef USE_SKINNING\ntransformed = ( boneMatX * vec4( transformed, 1.0 ) ).xyz;\n#endif';

// one invalid pixel would be smeared over the whole screen by bloom: clamp every lit surface
S.opaque_fragment = 'outgoingLight = min(max(outgoingLight, vec3(0.)), vec3(48.));\n' + S.opaque_fragment;

/* ---------- canvas textures ---------- */
function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); draw(g, w, h); return c; }
function toTex(c, srgb, rx = 1, ry = 1) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
function normalMap(c, k = 2) {
  const w = c.width, h = c.height, s = c.getContext('2d').getImageData(0, 0, w, h).data;
  const o = canvas(w, h, () => { }), g = o.getContext('2d'), im = g.createImageData(w, h), d = im.data;
  const H = (x, y) => s[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const nx = (H(x - 1, y) - H(x + 1, y)) * k, ny = (H(x, y + 1) - H(x, y - 1)) * k, l = 1 / Math.hypot(nx, ny, 1), i = (y * w + x) * 4;
    d[i] = (nx * l * .5 + .5) * 255; d[i + 1] = (ny * l * .5 + .5) * 255; d[i + 2] = (l * .5 + .5) * 255; d[i + 3] = 255;
  }
  g.putImageData(im, 0, 0); return o;
}
function speckle(g, w, h, n, a, R, dark = '60,35,20', light = '255,245,225') {
  for (let i = 0; i < n; i++) { const r = 1 + R() * R() * 26; g.fillStyle = `rgba(${R() < .55 ? dark : light},${a * R()})`; g.beginPath(); g.ellipse(R() * w, R() * h, r, r * (.4 + R()), R() * 3, 0, 7); g.fill(); }
}
// multifoil Mughal arch, base at (x,y) growing upward
function arch(g, x, y, w, h) {
  const n = 7, sp = y - h * .58, pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n, a = Math.PI * (1 - t), pk = Math.pow(1 - Math.abs(t - .5) * 2, 3) * h * .1; pts.push([x + w / 2 + Math.cos(a) * w / 2, sp - Math.sin(a) * h * .34 - pk]); }
  g.beginPath(); g.moveTo(x, y); g.lineTo(x, sp);
  for (let i = 0; i < n; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1], mx = (ax + bx) / 2, my = (ay + by) / 2, cx = x + w / 2, cy = sp; g.quadraticCurveTo(mx + (mx - cx) * .22, my + (my - cy) * .22, bx, by); }
  g.lineTo(x + w, y); g.closePath();
}

export function makeMaterials() {
  const R = rng(7), M = {};
  const std = o => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, ...o });

  // sandstone blocks (4 m tile)
  const blocks = [];
  for (let r = 0; r < 8; r++) { let x = -R() * 90; while (x < 512) { const w = 70 + R() * 90; blocks.push([x, r * 64, w, 64, R()]); x += w; } }
  const stoneA = canvas(512, 512, (g, w, h) => {
    g.fillStyle = '#dccdb6'; g.fillRect(0, 0, w, h);
    for (const [x, y, bw, bh, v] of blocks) { const l = 205 + v * 45; g.fillStyle = `rgb(${l},${l * .93},${l * .82})`; g.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3); }
    speckle(g, w, h, 900, .16, R); g.strokeStyle = 'rgba(70,40,25,.5)'; g.lineWidth = 2; for (const [x, y, bw, bh] of blocks) g.strokeRect(x, y, bw, bh);
  });
  const stoneH = canvas(512, 512, (g, w, h) => { g.fillStyle = '#333'; g.fillRect(0, 0, w, h); for (const [x, y, bw, bh, v] of blocks) { const l = 150 + v * 60 | 0; g.fillStyle = `rgb(${l},${l},${l})`; g.beginPath(); g.roundRect(x + 2.5, y + 2.5, bw - 5, bh - 5, 6); g.fill(); } speckle(g, w, h, 1400, .16, R, '0,0,0', '255,255,255'); });
  M.stone = std({ map: toTex(stoneA, 1), normalMap: toTex(normalMap(stoneH, 2.2)), roughness: .8 });

  // carved temple stone: horizontal mouldings and niches
  const carveH = canvas(512, 512, (g, w, h) => {
    g.fillStyle = '#777'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) { const y = i * 64; let gr = g.createLinearGradient(0, y, 0, y + 22); gr.addColorStop(0, '#222'); gr.addColorStop(.5, '#fff'); gr.addColorStop(1, '#333'); g.fillStyle = gr; g.fillRect(0, y, w, 22);
      for (let j = 0; j < 8; j++) { g.fillStyle = '#ccc'; g.beginPath(); g.ellipse(j * 64 + 32, y + 43, 20, 17, 0, 0, 7); g.fill(); g.fillStyle = '#333'; g.beginPath(); g.ellipse(j * 64 + 32, y + 45, 11, 10, 0, 0, 7); g.fill(); g.fillStyle = '#eee'; g.beginPath(); g.arc(j * 64 + 32, y + 46, 6, 0, 7); g.fill(); g.fillStyle = '#ddd'; g.fillRect(j * 64 - 4, y + 22, 8, 42); } }
  });
  const carveA = canvas(512, 512, (g, w, h) => { g.fillStyle = '#efe6d8'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'multiply'; g.globalAlpha = .55; g.drawImage(carveH, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; speckle(g, w, h, 500, .14, R); });
  M.carved = std({ map: toTex(carveA, 1), normalMap: toTex(normalMap(carveH, 3)), roughness: .72 });

  // painted plaster
  const plA = canvas(512, 512, (g, w, h) => { g.fillStyle = '#efe9e0'; g.fillRect(0, 0, w, h); speckle(g, w, h, 1100, .13, R); for (let i = 0; i < 60; i++) { const x = R() * w, gr = g.createLinearGradient(0, 0, 0, h * R()); gr.addColorStop(0, `rgba(70,45,30,${R() * .22})`); gr.addColorStop(1, 'rgba(70,45,30,0)'); g.fillStyle = gr; g.fillRect(x, 0, 2 + R() * 10, h); } });
  const plH = canvas(256, 256, (g, w, h) => { g.fillStyle = '#888'; g.fillRect(0, 0, w, h); speckle(g, w, h, 1200, .2, R, '0,0,0', '255,255,255'); });
  M.plaster = std({ map: toTex(plA, 1), normalMap: toTex(normalMap(plH, 1.1)), roughness: .86 });

  // facade: 8 x 4 bays of 4 m; albedo, height and lit windows painted together
  const bw = 256, FW = 2048, FH = 1024;
  const fA = canvas(FW, FH, g => { g.save(); g.scale(4, 2); g.drawImage(plA, 0, 0); g.restore(); }), fH = canvas(FW, FH, g => { g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, FW, FH); }), fE = canvas(FW, FH, g => { g.fillStyle = '#000'; g.fillRect(0, 0, FW, FH); });
  const a = fA.getContext('2d'), hh = fH.getContext('2d'), e = fE.getContext('2d');
  const shutters = ['#1f7a78', '#a8322a', '#2c5f9e', '#7a4a22', '#3f7d3a', '#8a2a5b'];
  for (let by = 0; by < 4; by++) for (let bx = 0; bx < 8; bx++) {
    const X = bx * bw, Y = by * bw, kind = R(), lit = R() < .5, sh = shutters[R() * shutters.length | 0];
    // pilasters + frieze
    for (const [g, c1, c2] of [[a, 'rgba(255,250,240,.55)', 'rgba(80,45,30,.45)'], [hh, '#d8d8d8', '#404040']]) {
      g.fillStyle = c1; g.fillRect(X, Y, 14, bw); g.fillRect(X + bw - 14, Y, 14, bw); g.fillRect(X, Y, bw, 20);
      g.fillStyle = c2; g.fillRect(X + 14, Y + 20, 3, bw); g.fillRect(X + bw - 17, Y + 20, 3, bw); g.fillRect(X, Y + 20, bw, 5);
    }
    for (let i = 0; i < 16; i++) { hh.fillStyle = '#fff'; hh.beginPath(); hh.arc(X + 8 + i * 16, Y + 11, 5, 0, 7); hh.fill(); a.fillStyle = 'rgba(150,60,30,.35)'; a.beginPath(); a.arc(X + 8 + i * 16, Y + 11, 5, 0, 7); a.fill(); }
    const wins = kind < .62 ? [[58, 140]] : [[28, 88], [140, 88]];
    for (const [ox, ww] of wins) {
      const x = X + ox, y = Y + 226, wh = 178;
      a.fillStyle = 'rgba(255,248,232,.75)'; arch(a, x - 13, y, ww + 26, wh + 16); a.fill(); a.strokeStyle = 'rgba(120,60,35,.55)'; a.lineWidth = 3; a.stroke();
      hh.fillStyle = '#e8e8e8'; arch(hh, x - 13, y, ww + 26, wh + 16); hh.fill();
      hh.fillStyle = '#0c0c0c'; arch(hh, x, y, ww, wh); hh.fill();
      const gr = a.createLinearGradient(0, y - wh, 0, y); gr.addColorStop(0, '#0d0908'); gr.addColorStop(1, '#3a241a'); a.fillStyle = gr; arch(a, x, y, ww, wh); a.fill();
      a.save(); arch(a, x, y, ww, wh); a.clip();
      if (R() < .55) { a.fillStyle = sh; a.fillRect(x, y - wh, ww * .27, wh); a.fillRect(x + ww * .73, y - wh, ww * .27, wh); a.fillStyle = 'rgba(0,0,0,.28)'; for (let i = 0; i < 22; i++) { a.fillRect(x + 3, y - wh + i * 9, ww * .27 - 6, 3); a.fillRect(x + ww * .73 + 3, y - wh + i * 9, ww * .27 - 6, 3); } }
      else { a.strokeStyle = 'rgba(205,160,110,.8)'; a.lineWidth = 3; for (let i = -12; i < 24; i++) { a.beginPath(); a.moveTo(x + i * 13, y); a.lineTo(x + i * 13 + wh, y - wh); a.moveTo(x + i * 13, y - wh); a.lineTo(x + i * 13 + wh, y); a.stroke(); } }
      a.restore();
      if (lit) { e.save(); arch(e, x, y, ww, wh); e.clip(); const rg = e.createRadialGradient(x + ww / 2, y - wh * .45, 4, x + ww / 2, y - wh * .45, wh * .75); rg.addColorStop(0, '#ffcf7a'); rg.addColorStop(.5, '#d9691c'); rg.addColorStop(1, '#200800'); e.fillStyle = rg; e.fillRect(x, y - wh, ww, wh); e.fillStyle = 'rgba(0,0,0,.85)'; for (let i = 1; i < 4; i++) e.fillRect(x + ww * i / 4 - 2, y - wh, 4, wh); e.fillRect(x, y - wh * .5, ww, 5); e.restore(); }
      a.fillStyle = 'rgba(255,248,232,.9)'; a.fillRect(x - 18, y, ww + 36, 12); a.fillStyle = 'rgba(50,25,15,.5)'; a.fillRect(x - 18, y + 12, ww + 36, 8); hh.fillStyle = '#fff'; hh.fillRect(x - 18, y, ww + 36, 13);
    }
  }
  M.facade = std({ map: toTex(fA, 1), normalMap: toTex(normalMap(fH, 2.6)), emissiveMap: toTex(fE, 1), emissive: C('#ffffff'), emissiveIntensity: 1.5 });

  // wood planks (2 m tile, 8 planks along u)
  const woodH = canvas(512, 512, (g, w, h) => { for (let i = 0; i < 8; i++) { const l = 150 + R() * 70 | 0; g.fillStyle = `rgb(${l},${l},${l})`; g.fillRect(0, i * 64, w, 64); for (let j = 0; j < 26; j++) { g.strokeStyle = `rgba(0,0,0,${R() * .3})`; g.lineWidth = 1 + R() * 1.5; const y = i * 64 + R() * 64; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(170, y + R() * 12 - 6, 340, y + R() * 12 - 6, 512, y); g.stroke(); } g.fillStyle = '#000'; g.fillRect(0, i * 64, w, 4); for (const x of [14, 270]) { g.fillStyle = '#111'; g.beginPath(); g.arc(x, i * 64 + 34, 5, 0, 7); g.fill(); } } });
  const woodA = canvas(512, 512, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.globalAlpha = .72; g.drawImage(woodH, 0, 0); g.globalAlpha = 1; speckle(g, w, h, 300, .12, R); });
  M.wood = std({ map: toTex(woodA, 1), normalMap: toTex(normalMap(woodH, 2)), roughness: .68 });

  // block-printed cloth
  const cl = canvas(512, 512, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const cx = x * 128 + 64, cy = y * 128 + 64; g.save(); g.translate(cx, cy); if ((x + y) % 2) { g.fillStyle = '#ffd76a'; for (let i = 0; i < 8; i++) { g.rotate(Math.PI / 4); g.beginPath(); g.ellipse(0, 26, 8, 20, 0, 0, 7); g.fill(); } g.fillStyle = '#b01030'; g.beginPath(); g.arc(0, 0, 11, 0, 7); g.fill(); } else { g.strokeStyle = '#ffd76a'; g.lineWidth = 7; g.beginPath(); g.arc(0, 8, 24, .4, 5.4); g.quadraticCurveTo(28, -40, 0, -46); g.stroke(); g.fillStyle = '#fff0b8'; g.beginPath(); g.arc(0, 8, 9, 0, 7); g.fill(); } g.restore(); }
    g.fillStyle = '#ffcf4a'; for (let i = 0; i < 32; i++) { for (const y of [0, 508]) { g.beginPath(); g.arc(i * 16 + 8, y, 6, 0, 7); g.fill(); } }
  });
  M.cloth = std({ map: toTex(cl, 1), roughness: .8, side: THREE.DoubleSide });
  M.gold = std({ color: C('#ffae2b'), metalness: 1, roughness: .28, envMapIntensity: 1.5, emissive: C('#6b3000'), emissiveIntensity: .25 });
  M.paint = std({ roughness: .42 });
  M.matte = std({ roughness: .9 });
  M.straw = std({ map: toTex(canvas(256, 256, (g, w, h) => { g.fillStyle = '#e9cf98'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { g.strokeStyle = `rgba(${R() < .5 ? '90,55,20' : '255,235,180'},${R() * .5})`; const x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + R() * 8 - 4, y + 22); g.stroke(); } }), 1, 3, 1), roughness: .95, side: THREE.DoubleSide });
  const sandH = canvas(512, 512, (g, w, h) => { g.fillStyle = '#888'; g.fillRect(0, 0, w, h); speckle(g, w, h, 5000, .12, R, '0,0,0', '255,255,255'); for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(255,255,255,.13)'; g.lineWidth = 6; g.beginPath(); const y = i * 12.8; g.moveTo(0, y); g.bezierCurveTo(170, y + 14, 340, y - 14, 512, y); g.stroke(); } });
  M.sand = std({ map: toTex(canvas(512, 512, (g, w, h) => { g.fillStyle = '#f0dcb8'; g.fillRect(0, 0, w, h); speckle(g, w, h, 1500, .035, R); }), 1), normalMap: toTex(normalMap(sandH, 1.6)), roughness: .95 });

  // rangoli
  const rang = canvas(1024, 1024, (g, w) => {
    g.translate(w / 2, w / 2); const ring = (n, r, l, wd, c) => { for (let i = 0; i < n; i++) { g.save(); g.rotate(i / n * Math.PI * 2); g.fillStyle = c; g.beginPath(); g.moveTo(0, r); g.quadraticCurveTo(wd, r + l * .5, 0, r + l); g.quadraticCurveTo(-wd, r + l * .5, 0, r); g.fill(); g.restore(); } };
    g.fillStyle = '#7d0f3c'; g.beginPath(); g.arc(0, 0, 505, 0, 7); g.fill(); ring(24, 370, 130, 60, '#ffb400'); ring(24, 385, 90, 36, '#ff3d00'); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 372, 0, 7); g.fill(); g.fillStyle = '#0d7f8c'; g.beginPath(); g.arc(0, 0, 360, 0, 7); g.fill();
    ring(16, 210, 150, 66, '#ff2e88'); ring(16, 225, 105, 38, '#ffd6e8'); g.fillStyle = '#ffc21a'; g.beginPath(); g.arc(0, 0, 215, 0, 7); g.fill(); ring(12, 70, 140, 62, '#d8101f'); ring(12, 85, 95, 34, '#fff3c4'); g.fillStyle = '#7a2cff'; g.beginPath(); g.arc(0, 0, 78, 0, 7); g.fill(); ring(8, 8, 62, 26, '#ffe14d');
    for (let i = 0; i < 48; i++) { const t = i / 48 * Math.PI * 2; g.fillStyle = '#fff'; g.beginPath(); g.arc(Math.cos(t) * 366, Math.sin(t) * 366, 9, 0, 7); g.fill(); }
  });
  M.rangoli = new THREE.MeshStandardMaterial({ map: toTex(rang, 1), transparent: true, alphaTest: .4, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2 });

  // leaf cards and peacock fan
  M.leaf = std({ map: toTex(canvas(256, 256, g => { for (let i = 0; i < 130; i++) { const t = R() * 7, r = Math.sqrt(R()) * 108; g.save(); g.translate(128 + Math.cos(t) * r, 128 + Math.sin(t) * r); g.rotate(R() * 7); const l = 120 + R() * 120; g.fillStyle = `rgb(${l * .75},${l},${l * .35})`; g.beginPath(); g.ellipse(0, 0, 15, 6, 0, 0, 7); g.fill(); g.restore(); } }), 1), alphaTest: .4, side: THREE.DoubleSide, roughness: .7 }); M.leaf.emissive = C('#7d8a3a'); M.leaf.emissiveMap = M.leaf.map; M.leaf.emissiveIntensity = .55;
  M.fan = std({ map: toTex(canvas(512, 512, g => { g.translate(256, 500); for (let r = 0; r < 5; r++) for (let i = 0; i <= 18; i++) { const t = -Math.PI / 2 + (i / 18 - .5) * 2.7, l = 105 + r * 32, x = Math.cos(t) * l, y = Math.sin(t) * l * .96; g.strokeStyle = '#2d7a3c'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(x, y); g.stroke(); for (const [s, c] of [[15, '#2f9e57'], [11, '#c98a22'], [7.5, '#13b5c9'], [4, '#14148a']]) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, s, s * .8, t, 0, 7); g.fill(); } } }), 1), alphaTest: .5, side: THREE.DoubleSide, roughness: .35, metalness: .3 });
  M.worldUV = { stone: .25, carved: .28, plaster: .25, wood: .5, sand: .12, cloth: .4 };
  return M;
}

/* ---------- geometry helpers ---------- */
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const G = {
  box: (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cyl: (a, b, h, n = 12, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open),
  sph: (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b),
  ico: (r, d = 1) => { const g = new THREE.IcosahedronGeometry(r, d), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) n.setXYZ(i, p.getX(i) / r, p.getY(i) / r, p.getZ(i) / r); return g; },
  lathe: (pts, n = 20) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n),
  torus: (r, t, a = 8, b = 24) => new THREE.TorusGeometry(r, t, a, b).rotateX(Math.PI / 2),
  disc: r => new THREE.CircleGeometry(r, 48).rotateX(-Math.PI / 2),
  tube: (pts, r, seg = 16, n = 6) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), seg, r, n),
  dome: (r, h = r * 1.15, n = 24) => G.lathe([[r * .93, 0], [r * 1.04, h * .12], [r * 1.07, h * .28], [r * .98, h * .48], [r * .74, h * .7], [r * .4, h * .88], [r * .12, h * .98], [.001, h * 1.08]], n),
  finial: s => G.lathe([[.001, 0], [.16 * s, .02 * s], [.2 * s, .14 * s], [.1 * s, .28 * s], [.05 * s, .32 * s], [.13 * s, .44 * s], [.1 * s, .56 * s], [.03 * s, .64 * s], [.05 * s, .75 * s], [.001, 1.05 * s]], s < 1.2 ? 7 : 12)
};
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
export const mat4 = (p = [0, 0, 0], r = [0, 0, 0], s = 1) => new THREE.Matrix4().compose(V(...p), _q.clone().setFromEuler(new THREE.Euler(...r)), typeof s === 'number' ? V(s, s, s) : V(...s));

// Collects static geometry by material and spatial chunk, then bakes it into few meshes.
export class Kit {
  constructor(M, chunk = 70) { this.M = M; this.b = new Map(); this.chunk = chunk; this.stack = [new THREE.Matrix4()]; }
  push(p, r, s) { this.stack.push(this.stack.at(-1).clone().multiply(mat4(p, r, s))); return this; }
  pop() { this.stack.pop(); return this; }
  add(name, geo, p, c = '#ffffff', r, s) {
    let g = geo.clone(); g.applyMatrix4(mat4(p, r, s));
    const top = this.stack.at(-1), us = this.M.worldUV[name];
    if (us) { if (g.index) g = g.toNonIndexed(); const P = g.attributes.position, N = g.attributes.normal, uv = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i += 3) { let nx = 0, ny = 0, nz = 0; for (let k = 0; k < 3; k++) { nx += Math.abs(N.getX(i + k)); ny += Math.abs(N.getY(i + k)); nz += Math.abs(N.getZ(i + k)); } for (let k = i; k < i + 3; k++) { const x = P.getX(k), y = P.getY(k), z = P.getZ(k); const [a, b] = ny > nx && ny > nz ? [x, z] : nx > nz ? [z, y] : [x, y]; uv[k * 2] = a * us; uv[k * 2 + 1] = b * us; } } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
    if (!g.attributes.color) { const col = c.isColor ? c : C(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    g.applyMatrix4(top); g.computeBoundingBox();
    const cx = Math.floor((g.boundingBox.min.x + g.boundingBox.max.x) / 2 / this.chunk), key = name + '|' + cx;
    (this.b.get(key) || this.b.set(key, []).get(key)).push(g); return this;
  }
  bake(parent, { shadow = true } = {}) {
    for (const [k, list] of this.b) { const g = mergeGeometries(list), m = new THREE.Mesh(g, this.M[k.split('|')[0]]); m.castShadow = shadow; m.receiveShadow = true; m.matrixAutoUpdate = false; parent.add(m); list.length = 0; }
    this.b.clear(); return parent;
  }
}
// quick group from a mini kit
export function build(M, fn, opts) { const k = new Kit(M, 1e6), g = new THREE.Group(); fn(k); k.bake(g, opts); g.traverse(o => { if (o.isMesh) o.matrixAutoUpdate = true; }); return g; }

/* ---------- SDF modeller: smooth-blended primitives -> mesh (surface nets) ----------
   prims: {a,b,r,r2} tapered capsule, or {e,s,rx} ellipsoid; c = colour | 'T' (tint mask) | fn(x,y,z); k = blend; m = mirror in x */
export function blob(list, { cell = .04, k = .06 } = {}) {
  const P = [];
  for (const p of list) { P.push(p); if (p.m) { const f = v => v && [-v[0], v[1], v[2]]; P.push({ ...p, a: f(p.a), b: f(p.b), e: f(p.e), rz: p.rz && -p.rz }); } }
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of P) { p.col = p.c === 'T' ? null : typeof p.c === 'function' ? p.c : C(p.c); p.cr = Math.cos(p.rx || 0); p.sr = Math.sin(p.rx || 0); p.cz = Math.cos(p.rz || 0); p.sz = Math.sin(p.rz || 0); for (let i = 0; i < 3; i++) { const R = p.e ? Math.max(...p.s) : 0; for (const [v, r] of p.e ? [[p.e, (p.rx || p.rz) ? R : p.s[i]]] : [[p.a, p.r], [p.b, p.r2 ?? p.r]]) { lo[i] = Math.min(lo[i], v[i] - r); hi[i] = Math.max(hi[i], v[i] + r); } } }
  const pd = cell * 2.5; for (let i = 0; i < 3; i++) { lo[i] -= pd; hi[i] += pd; }
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / cell) + 1), [nx, ny, nz] = n;
  const one = (p, x, y, z) => {
    if (p.e) { let X = x - p.e[0], Y = y - p.e[1], Z = z - p.e[2]; if (p.rx) { const t = Y * p.cr + Z * p.sr; Z = Z * p.cr - Y * p.sr; Y = t; } if (p.rz) { const t = X * p.cz + Y * p.sz; Y = Y * p.cz - X * p.sz; X = t; } const a = p.s[0], b = p.s[1], c = p.s[2]; X /= a; Y /= b; Z /= c; const k0 = Math.sqrt(X * X + Y * Y + Z * Z); if (k0 < 1e-4) return -Math.min(a, b, c); X /= a; Y /= b; Z /= c; return k0 * (k0 - 1) / Math.sqrt(X * X + Y * Y + Z * Z); }
    const A = p.a, D = p.ab, ax = x - A[0], ay = y - A[1], az = z - A[2]; let t = (ax * D[0] + ay * D[1] + az * D[2]) * p.il; t = t < 0 ? 0 : t > 1 ? 1 : t; const u = ax - D[0] * t, v = ay - D[1] * t, w = az - D[2] * t; return Math.sqrt(u * u + v * v + w * w) - p.r - p.dr * t;
  };
  for (const p of P) if (!p.e) { p.ab = [0, 1, 2].map(i => p.b[i] - p.a[i]); p.il = 1 / (p.ab[0] ** 2 + p.ab[1] ** 2 + p.ab[2] ** 2 + 1e-9); p.dr = (p.r2 ?? p.r) - p.r; }
  let L = P; // primitives that matter in the current block
  const f = (x, y, z) => { let d = 1e3; for (let i = 0; i < L.length; i++) { const p = L[i], q = one(p, x, y, z), kk = p.k ?? k, e = d - q, h = kk - (e < 0 ? -e : e); d = q < d ? q : d; if (h > 0) d -= h * h / kk * .25; } return d; };
  const F = new Float32Array(nx * ny * nz).fill(1), I = (x, y, z) => x + nx * (y + ny * z);
  // only evaluate blocks close to the surface, and only with the primitives that reach them
  const B = 6, bx = Math.ceil(nx / B), by = Math.ceil(ny / B), bz = Math.ceil(nz / B), LL = new Array(bx * by * bz), rad = B * .5 * cell * 1.7321 * 1.9, live = [];
  for (let z = 0; z < bz; z++) for (let y = 0; y < by; y++) for (let x = 0; x < bx; x++) {
    const cx = lo[0] + (x + .5) * B * cell, cy = lo[1] + (y + .5) * B * cell, cz = lo[2] + (z + .5) * B * cell; L = P.filter(p => one(p, cx, cy, cz) - rad < (p.k ?? k) + cell * 3); if (!L.length) continue; LL[x + bx * (y + by * z)] = L; live.push([x * B, y * B, z * B]);
    for (let c = z * B, C1 = Math.min(nz, c + B); c < C1; c++) for (let b = y * B, B1 = Math.min(ny, b + B); b < B1; b++) for (let a = x * B, A1 = Math.min(nx, a + B); a < A1; a++) F[I(a, b, c)] = f(lo[0] + a * cell, lo[1] + b * cell, lo[2] + c * cell);
  }
  const idx = new Int32Array(F.length).fill(-1), pos = [], col = [], mask = [], nor = [], tri = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const v = new Float64Array(8);
  for (const [x0, y0, z0] of live) for (let z = z0, z1 = Math.min(nz - 1, z0 + B); z < z1; z++) for (let y = y0, y1 = Math.min(ny - 1, y0 + B); y < y1; y++) for (let x = x0, x1 = Math.min(nx - 1, x0 + B); x < x1; x++) {
    let s = 0; for (let i = 0; i < 8; i++) { v[i] = F[I(x + (i & 1), y + (i >> 1 & 1), z + (i >> 2))]; if (v[i] < 0) s++; } if (!s || s === 8) continue;
    let px = 0, py = 0, pz = 0, c = 0; for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); px += lerp(a & 1, b & 1, t); py += lerp(a >> 1 & 1, b >> 1 & 1, t); pz += lerp(a >> 2, b >> 2, t); c++; }
    const X = lo[0] + (x + px / c) * cell, Y = lo[1] + (y + py / c) * cell, Z = lo[2] + (z + pz / c) * cell, h = cell * .4; L = LL[x0 / B + bx * (y0 / B + by * (z0 / B))];
    idx[I(x, y, z)] = pos.length / 3; pos.push(X, Y, Z);
    const gx = f(X + h, Y, Z) - f(X - h, Y, Z), gy = f(X, Y + h, Z) - f(X, Y - h, Z), gz = f(X, Y, Z + h) - f(X, Y, Z - h), l = 1 / (Math.sqrt(gx * gx + gy * gy + gz * gz) || 1); nor.push(gx * l, gy * l, gz * l);
    let W = 0, r = 0, g = 0, b = 0, ma = 0; const ds = L.map(p => one(p, X, Y, Z)), mn = Math.min(...ds); L.forEach((p, i) => { const w = Math.exp(-(ds[i] - mn) / (cell * .22)); if (w < .01) return; const q = p.col === null ? null : typeof p.col === 'function' ? p.col(X, Y, Z) : p.col; W += w; if (q) { r += q.r * w; g += q.g * w; b += q.b * w; } else { r += w; g += w; b += w; ma += w; } }); col.push(r / W, g / W, b / W); mask.push(ma / W);
  }
  for (const [x0, y0, z0] of live) for (let z = Math.max(1, z0), z1 = Math.min(nz - 1, z0 + B); z < z1; z++) for (let y = Math.max(1, y0), y1 = Math.min(ny - 1, y0 + B); y < y1; y++) for (let x = Math.max(1, x0), x1 = Math.min(nx - 1, x0 + B); x < x1; x++) {
    const s = F[I(x, y, z)] < 0, q = (a, b, c, d) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; s ? tri.push(a, b, c, a, c, d) : tri.push(a, c, b, a, d, c); };
    if (s !== F[I(x + 1, y, z)] < 0) q(idx[I(x, y - 1, z - 1)], idx[I(x, y, z - 1)], idx[I(x, y, z)], idx[I(x, y - 1, z)]);
    if (s !== F[I(x, y + 1, z)] < 0) q(idx[I(x - 1, y, z - 1)], idx[I(x - 1, y, z)], idx[I(x, y, z)], idx[I(x, y, z - 1)]);
    if (s !== F[I(x, y, z + 1)] < 0) q(idx[I(x - 1, y - 1, z)], idx[I(x, y - 1, z)], idx[I(x, y, z)], idx[I(x - 1, y, z)]);
  }
  // fix winding against normals once
  { const [a, b, c] = tri, p = i => V(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); let w = 0; for (let i = 0; i < tri.length; i += 3) { const A = p(tri[i]), B = p(tri[i + 1]).sub(A), D = p(tri[i + 2]).sub(A); B.cross(D); const j = tri[i] * 3; w += Math.sign(B.x * nor[j] + B.y * nor[j + 1] + B.z * nor[j + 2]); if (i > 600) break; } if (w < 0) for (let i = 0; i < tri.length; i += 3) { const t = tri[i]; tri[i] = tri[i + 1]; tri[i + 1] = t; } }
  const g = new THREE.BufferGeometry(); const at = (a, n) => new THREE.Float32BufferAttribute(a, n);
  g.setAttribute('position', at(pos, 3)); g.setAttribute('normal', at(nor, 3)); g.setAttribute('color', at(col, 3)); g.setAttribute('aMask', at(mask, 1)); g.setAttribute('uv', at(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(tri); return g;
}
export function tint(g, c) { const o = g.clone(), a = o.attributes.color.clone(), m = o.attributes.aMask, k = C(c); for (let i = 0; i < a.count; i++) { const t = m.getX(i); a.setXYZ(i, a.getX(i) * lerp(1, k.r, t), a.getY(i) * lerp(1, k.g, t), a.getZ(i) * lerp(1, k.b, t)); } o.setAttribute('color', a); return o; }
export function instanced(geo, mat, items, { shadow = false } = {}) { const m = new THREE.InstancedMesh(geo, mat, items.length); items.forEach((it, i) => { m.setMatrixAt(i, it.m); if (it.c) m.setColorAt(i, it.c.isColor ? it.c : C(it.c)); }); m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; return m; }
// cheap distant version of any mesh: merge vertices that share a grid cell, drop collapsed triangles
export function decimate(g, cell) { const p = g.attributes.position, n = p.count, map = new Map(), re = new Uint32Array(n), keep = []; for (let i = 0; i < n; i++) { const q = Math.round(p.getX(i) / cell) + 512 + 1024 * (Math.round(p.getY(i) / cell) + 512 + 1024 * (Math.round(p.getZ(i) / cell) + 512)); let j = map.get(q); if (j === undefined) { map.set(q, j = keep.length); keep.push(i); } re[i] = j; }
  const o = new THREE.BufferGeometry(); for (const k in g.attributes) { const a = g.attributes[k], s = a.itemSize, d = new a.array.constructor(keep.length * s); keep.forEach((v, j) => { for (let c = 0; c < s; c++) d[j * s + c] = a.array[v * s + c]; }); o.setAttribute(k, new THREE.BufferAttribute(d, s, a.normalized)); }
  const ix = [], src = g.index ? g.index.array : null, m = src ? src.length : n; for (let i = 0; i < m; i += 3) { const a = re[src ? src[i] : i], b = re[src ? src[i + 1] : i + 1], c = re[src ? src[i + 2] : i + 2]; if (a !== b && b !== c && a !== c) ix.push(a, b, c); } o.setIndex(ix); return o; }
// Draw many separately moving parts in one call. The parts stay in the scene as invisible "bones", so all animation
// code keeps working; the GPU places each part from a small matrix texture. Hidden or tiny parts collapse to nothing.
const ID = new THREE.Matrix4(), rigDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), eye = { x: 0, y: 0, z: 0, lim: 0 }, rigs = [];
class Parts extends THREE.Skeleton {
  constructor(nodes, root) { super(nodes, nodes.map(() => ID)); this.root = root; this.rad = nodes.map(o => { o.geometry.boundingSphere || o.geometry.computeBoundingSphere(); return o.geometry.boundingSphere.radius + o.geometry.boundingSphere.center.length(); }); }
  update() { const M = this.boneMatrices, B = this.bones; for (let i = 0; i < B.length; i++) { const e = B[i].matrixWorld.elements, q = i * 16; let p = B[i], on = true; while (p && p !== this.root) { if (!p.visible) { on = false; break; } p = p.parent; } if (on && eye.lim) { const dx = e[12] - eye.x, dy = e[13] - eye.y, dz = e[14] - eye.z, r = this.rad[i], k = Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6]); on = r * r * k > (dx * dx + dy * dy + dz * dz) * eye.lim * eye.lim; } if (on) for (let j = 0; j < 16; j++) M[q + j] = e[j]; else { M.fill(0, q, q + 16); M[q + 15] = 1; } } if (this.boneTexture) this.boneTexture.needsUpdate = true; }
}
export function mergeParts(geos) { let nv = 0, ni = 0; for (const g of geos) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const keys = ['position', 'normal', 'uv', 'color', 'aPat'].filter(k => k !== 'aPat' || geos.some(g => g.attributes.aPat)), out = new THREE.BufferGeometry(), size = { position: 3, normal: 3, uv: 2, color: 3, aPat: 1 }, ix = nv < 65535 ? new Uint16Array(ni) : new Uint32Array(ni), bone = new Uint16Array(nv * 2); let v = 0, q = 0;
  const D = keys.map(k => new Float32Array(nv * size[k])); geos.forEach((g, b) => { const n = g.attributes.position.count; keys.forEach((k, j) => { const a = g.attributes[k], S = size[k], d = D[j]; for (let i = 0; i < n; i++) for (let c = 0; c < S; c++) d[(v + i) * S + c] = a ? a.getComponent(i, c) : k === 'color' ? 1 : 0; }); for (let i = 0; i < n; i++) bone[(v + i) * 2] = b; const m = g.index ? g.index.count : n; for (let i = 0; i < m; i++) ix[q++] = v + (g.index ? g.index.getX(i) : i); v += n; });
  keys.forEach((k, j) => { const S = size[k]; if (k === 'normal') { const d = new Int8Array(nv * 4); for (let i = 0; i < nv; i++) for (let c = 0; c < 3; c++) d[i * 4 + c] = Math.round(D[j][i * 3 + c] * 127); out.setAttribute(k, new THREE.BufferAttribute(d, 4, true)); } else if (k === 'color') { const d = new Uint16Array(nv * 4).fill(65535); for (let i = 0; i < nv; i++) for (let c = 0; c < 3; c++) d[i * 4 + c] = Math.round(clamp(D[j][i * 3 + c], 0, 1) * 65535); out.setAttribute(k, new THREE.BufferAttribute(d, 4, true)); } else out.setAttribute(k, new THREE.BufferAttribute(D[j], S)); });
  out.setAttribute('skinIndex', new THREE.BufferAttribute(bone, 2)); out.setIndex(new THREE.BufferAttribute(ix, 1)); packed.add(out); return out; }
// near = full mesh for the main view; far = light mesh for the distance and for the mirror
export function rigMeshes(root, nodes, mat, near, far, cast) { const sk = new Parts(nodes, root), sph = new THREE.Sphere(new THREE.Vector3(), 1), mk = (g, l) => { const m = new THREE.SkinnedMesh(g, mat); m.bindMode = 'detached'; m.bind(sk, ID); m.boundingSphere = sph; m.castShadow = cast; m.receiveShadow = true; m.customDepthMaterial = rigDepth; m.matrixAutoUpdate = false; m.updateMatrixWorld = m.updateWorldMatrix = () => { }; m.layers.mask = l; root.add(m); return m; }; for (const o of nodes) o.layers.mask = 0; const r = { hi: mk(near, 2), lo: mk(far, 4), sph, sk, far: false, set(f) { r.far = f; r.hi.layers.mask = f ? 0 : 2; r.lo.layers.mask = f ? 6 : 4; } }; return r; }
export function rigGroup(root, cellZ = 18, cell = .075) { root.updateMatrixWorld(true); const groups = new Map(), mats = new Map(), P = new THREE.Vector3();
  root.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.layers.mask || o.geometry.isInstancedBufferGeometry || Object.keys(o.geometry.morphAttributes).length) return; const m = o.material; if (!m.isMeshStandardMaterial || m.transparent || m.alphaTest || Object.hasOwn(m, 'onBeforeCompile') || o.matrixWorld.determinant() <= 0) return; o.geometry.boundingSphere || o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius > 14) return; P.setFromMatrixPosition(o.matrixWorld); const k = m.uuid + Math.round(P.z / cellZ) + o.castShadow; (groups.get(k) || groups.set(k, []).get(k)).push(o); });
  for (const L of groups.values()) { if (L.length < 2) continue; const m = L[0].material, mat = mats.get(m) || mats.set(m, m.clone()).get(m), lo = new Map(), thin = g => { let d = lo.get(g); if (!d) { d = g; if (g.index && g.index.count > 900) { const t = decimate(g, cell); if (t.index.count < g.index.count * .75) d = t; } lo.set(g, d); } return d; }; const r = rigMeshes(root, L, mat, mergeParts(L.map(o => o.geometry)), mergeParts(L.map(o => thin(o.geometry))), L[0].castShadow); rigs.push(r); } }
function placeRigs(cam) { for (const r of rigs) { const B = r.sk.bones; let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (let i = 0; i < B.length; i++) { const e = B[i].matrixWorld.elements, R = r.sk.rad[i] * Math.sqrt(Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6])); x0 = Math.min(x0, e[12] - R); x1 = Math.max(x1, e[12] + R); y0 = Math.min(y0, e[13] - R); y1 = Math.max(y1, e[13] + R); z0 = Math.min(z0, e[14] - R); z1 = Math.max(z1, e[14] + R); } r.sph.center.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); r.sph.radius = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2; const dz = Math.max(z0 - cam.position.z, cam.position.z - z1, 0), far = dz > (r.far ? 28 : 31); if (far !== r.far) r.set(far); } }
// Size-on-screen detail: far pieces swap to a light mesh, and pieces too small to notice are skipped, with a stricter limit for the rippling mirror.
const pieces = [];
export function trackDetail(root, skip) { const done = new Map(); root.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.layers.mask || o.geometry.isInstancedBufferGeometry || !o.material.isMeshStandardMaterial || skip.has(o)) return; const g = o.geometry; g.boundingSphere || g.computeBoundingSphere(); const r = g.boundingSphere.radius; if (r > 14) return; let lo = done.get(g); if (lo === undefined) { lo = null; if (g.index && g.index.count > 2400 && !(o.layers.mask & 4)) { const d = decimate(g, .075); if (d.index.count < g.index.count * .6) { d.boundingSphere = g.boundingSphere; lo = d; } } done.set(g, lo); } pieces.push({ o, r, mask: o.layers.mask, hi: g, lo, far: false, c: g.boundingSphere.center }); }); return [...done.values()].filter(Boolean); }
export function sizeDetail(cam, mirror) { const px = cam.position.x, py = cam.position.y, pz = cam.position.z, lim = mirror ? .0075 : .002; eye.x = px; eye.y = py; eye.z = pz; eye.lim = lim; if (mirror) placeRigs(cam); for (const p of pieces) { const e = p.o.matrixWorld.elements, c = p.c, x = e[0] * c.x + e[4] * c.y + e[8] * c.z + e[12] - px, y = e[1] * c.x + e[5] * c.y + e[9] * c.z + e[13] - py, z = e[2] * c.x + e[6] * c.y + e[10] * c.z + e[14] - pz, d = Math.sqrt(x * x + y * y + z * z) + .01, r = p.r * Math.sqrt(Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6])); p.o.layers.mask = r / d > lim ? p.mask : 0; if (p.lo && !mirror) { const far = d - r > (p.far ? 34 : 37); if (far !== p.far) { p.far = far; p.o.geometry = far ? p.lo : p.hi; } } } }
// Weld identical vertices and store normals/colours in 8 and 16 bits: same picture, a fraction of the vertex work.
const packed = new WeakSet();
export function pack(g) {
  if (packed.has(g) || !g.index || g.isInstancedBufferGeometry || Object.keys(g.morphAttributes).length) return; packed.add(g);
  const A = Object.entries(g.attributes); if (A.some(([, a]) => a.isInterleavedBufferAttribute || !(a.array instanceof Float32Array) || a.usage !== THREE.StaticDrawUsage)) return;
  const n = g.attributes.position.count, out = [];
  for (const [k, a] of A) { const S = a.itemSize, src = a.array; if (k === 'normal') { const d = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) d[i * 4 + c] = Math.round(clamp(src[i * 3 + c], -1, 1) * 127); out.push([k, d, 4, true]); } else if (k === 'color' && S === 3 && src.every(v => v >= 0 && v <= 1)) { const d = new Uint16Array(n * 4); for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) d[i * 4 + c] = Math.round(src[i * 3 + c] * 65535); d[i * 4 + 3] = 65535; } out.push([k, d, 4, true]); } else out.push([k, src, S, false]); }
  const keys = out.map(([, d, S]) => d instanceof Float32Array ? [new Int32Array(d.buffer, d.byteOffset, d.length), S] : [d, S]);
  let size = 1; while (size < n * 2) size *= 2; const tab = new Int32Array(size).fill(-1), re = new Uint32Array(n), keep = new Uint32Array(n); let m = 0;
  for (let i = 0; i < n; i++) { let h = 17; for (const [d, S] of keys) for (let c = 0; c < S; c++) h = Math.imul(h ^ d[i * S + c], 0x9E3779B1) ^ (h >>> 15); h = (h ^ (h >>> 13)) & (size - 1); let j; probe: while ((j = tab[h]) >= 0) { const q = keep[j]; let same = true; for (const [d, S] of keys) { for (let c = 0; c < S; c++) if (d[i * S + c] !== d[q * S + c]) { same = false; break; } if (!same) break; } if (same) break probe; h = (h + 1) & (size - 1); } if (j < 0) { tab[h] = j = m; keep[m++] = i; } re[i] = j; }
  for (const [k, d, S, norm] of out) { const e = new d.constructor(m * S); for (let i = 0; i < m; i++) for (let c = 0; c < S; c++) e[i * S + c] = d[keep[i] * S + c]; g.setAttribute(k, new THREE.BufferAttribute(e, S, norm)); }
  const src = g.index.array, ix = m < 65535 ? new Uint16Array(src.length) : new Uint32Array(src.length); for (let i = 0; i < ix.length; i++) ix[i] = re[src[i]]; g.setIndex(new THREE.BufferAttribute(ix, 1));
}
// reflections use a light stand-in (layer 2) for heavy meshes; the original moves to layer 1, which the mirror ignores
export function reflectLite(root, cell = .22) { const L = [], done = new Map(); root.updateMatrixWorld(true); root.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o.layers.isEnabled(0) && !o.geometry.isInstancedBufferGeometry) { o.geometry.boundingSphere || o.geometry.computeBoundingSphere(); const e = o.matrixWorld.elements; if (o.geometry.boundingSphere.radius * Math.hypot(e[0], e[1], e[2]) < .55) o.layers.set(1); } if (o.isMesh && !o.isSkinnedMesh && o.layers.isEnabled(0) && o.material.isMeshStandardMaterial && !o.geometry.isInstancedBufferGeometry && o.geometry.index && o.geometry.index.count > 2400) L.push(o); });
  for (const o of L) { const e = o.matrixWorld.elements, s = Math.hypot(e[0], e[1], e[2]) || 1, key = o.geometry.uuid + Math.round(s * 4); let g = done.get(key); if (!g) { g = decimate(o.geometry, cell / s); done.set(key, g); } if (g.index.count > o.geometry.index.count * .8) continue; let t; if (o.isInstancedMesh) { t = new THREE.InstancedMesh(g, o.material, o.count); t.instanceMatrix = o.instanceMatrix; t.instanceColor = o.instanceColor; } else t = new THREE.Mesh(g, o.material); t.frustumCulled = o.frustumCulled; if (o.boundingSphere) t.boundingSphere = o.boundingSphere; t.matrixAutoUpdate = false; t.layers.set(2); t.castShadow = o.castShadow; t.receiveShadow = o.receiveShadow; o.add(t); o.layers.set(1); } }
// big static pieces are culled by box (their bounding spheres always touch the camera)
const FR = new THREE.Frustum(), PM = new THREE.Matrix4(), big = [];
export function trackStatic(o) { const b = new THREE.Box3(); if (o.isInstancedMesh) { o.computeBoundingBox(); b.copy(o.boundingBox); } else { o.geometry.computeBoundingBox(); b.copy(o.geometry.boundingBox); } b.applyMatrix4(o.matrixWorld).expandByScalar(2); b.min.y = Math.min(b.min.y, -b.max.y); if (!o.isInstancedMesh) { o.updateMatrix(); o.matrixAutoUpdate = false; } big.push([o, b]); }
export function cullStatic(cam, focus) { FR.setFromProjectionMatrix(PM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const [o, b] of big) { const near = focus && Math.abs(Math.min(Math.max(focus.z, b.min.z), b.max.z) - focus.z) < 26 && o.castShadow; const v = near || FR.intersectsBox(b); if (o.userData.lod !== undefined) o.visible = v && o.userData.lod; else o.visible = v; } }
// split a scatter list into near/far bank so off-screen life is culled; `detail` lists also swap to a light mesh in the distance
export const lods = [];
export function banked(geo, mat, items, o = {}) { const far = o.detail && decimate(geo, .13); return [items.filter(i => i.m.elements[14] > -90), items.filter(i => i.m.elements[14] <= -90)].flatMap((l, bank) => { if (!l.length) return []; const m = instanced(geo, mat, l, o); m.computeBoundingSphere(); m.boundingSphere.radius += 6; m.frustumCulled = true; if (!o.detail) return m; m.layers.set(1); const q = new THREE.InstancedMesh(far, mat, l.length); q.instanceMatrix = m.instanceMatrix; q.instanceColor = m.instanceColor; q.boundingSphere = m.boundingSphere; q.receiveShadow = false; q.layers.set(1); q.visible = false; m.userData.lod = true; q.userData.lod = false; lods.push({ hi: m, lo: q, z: bank ? -181 : 0 }); return [m, q]; }); }
