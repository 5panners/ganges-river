// Sculpted characters, animals and boats.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { blob, tint, build, G, C, U, clamp, lerp, HOLI, mat4, decimate, mergeParts, rigMeshes } from './kit.js';

const cache = new Map(), once = (k, f) => cache.get(k) || cache.set(k, f()).get(k);
export const STYLES = ['Arjun the boatman', 'Meera the dancer', 'Chiku the langur', 'Sheru the tiger'];
const SK = '#a8653c', SK2 = '#b8754a', GOLD = '#f2b233', FUR = '#a9a49b', PALE = '#ddd8cc', INK = '#1d1a1c', CREAM = '#fff2df', TIGER = '#f0801a';
/* Characters are assembled from separate one-colour pieces so every colour edge is a real, crisp edge.
   aPat picks a per-pixel pattern in the material: 1 = tiger stripes, 2 = pleated skirt. q = detail divisor (1 near, 2+ far). */
function paint(g, c, pat = 0) { const n = g.attributes.position.count, t = c === 'T', k = C(t ? '#fff' : c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = k.r; a[i * 3 + 1] = k.g; a[i * 3 + 2] = k.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('aMask', new THREE.BufferAttribute(new Float32Array(n).fill(t ? 1 : 0), 1)); g.setAttribute('aPat', new THREE.BufferAttribute(new Float32Array(n).fill(pat), 1)); return g; }
const clays = new Map(), kitOf = (q, id) => { let ci = 0;  const sg = n => Math.max(q > 1 ? 4 : 5, Math.round(n / q)); return {
  clay: (c, cell, k, L, pat) => { const key = id + ci++, near = clays.get(key) || clays.set(key, blob(L.map(p => ({ ...p, c: '#fff' })), { cell: cell * 1.12, k })).get(key); return paint(q > 1 ? decimate(near, cell * 2.3) : near.clone(), c, pat); }, // the far version is thinned per piece, so colours stay crisp
  ball: (c, p, s, r) => paint(new THREE.SphereGeometry(1, sg(Math.max(...[s].flat()) < .03 ? 8 : 14), sg(Math.max(...[s].flat()) < .03 ? 6 : 10)).applyMatrix4(mat4(p, r, typeof s === 'number' ? [s, s, s] : s)), c),
  cap: (c, p, r, th, rot, n = 18) => paint(new THREE.SphereGeometry(r, sg(n), sg(8), 0, 6.2832, 0, th).applyMatrix4(mat4(p, rot)), c),
  ring: (c, y, rx, rz, t, r = [0, 0, 0], z = 0, x = 0) => paint(new THREE.TorusGeometry(1, t / rx, sg(6), sg(24)).applyMatrix4(mat4([0, 0, 0], [Math.PI / 2, 0, 0], [rx, rz, rx])).applyMatrix4(mat4([x, y, z], r)), c),
  tube: (c, P, r, n = 24, closed = false) => paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(...p)), closed), sg(n), r, sg(6), closed), c),
}; };
const loop = (sx, y0, y1, z, z0 = 0) => Array.from({ length: 14 }, (_, i) => { const a = i / 14 * 6.2832, k = Math.cos(a); return [sx * k, (y0 + y1) / 2 + (y0 - y1) / 2 * k, z0 + Math.sin(a) * z]; });
function eyes(K, x, y, z, r, white, iris, lid, th, tilt, q) { const o = []; for (const s of [-1, 1]) { const p = [s * x, y, z], f = [Math.PI / 2, 0, -s * .1]; o.push(K.ball(white, p, r), K.cap(iris, p, r * 1.025, .62, f), K.cap('#120a08', p, r * 1.045, .36, f), K.cap(lid, p, r * 1.09, th, [tilt, 0, -s * .12])); if (q < 2) o.push(K.ball('#ffffff', [p[0] + r * .24, y + r * .32, z + r * .97], r * .13)); } return o; }

function headGeo(st, q) {
  const K = kitOf(q, 'h' + st + '_'), o = [];
  if (st < 2) {
    const s = st ? SK2 : SK, DARK = '#170d0b';
    o.push(K.clay(s, .015, .04, [{ e: [0, .22, 0], s: [.168, .19, .172] }, { e: [0, .115, .045], s: [.108, .092, .11] }, { a: [0, -.06, -.012], b: [0, .1, -.005], r: .06 }, { a: [0, .21, .168], b: [0, .168, .19], r: .013, r2: st ? .021 : .026, k: .025 }, { e: [.172, .19, -.005], s: [.02, .042, .03], m: 1, k: .015 }, { e: [.085, .15, .1], s: [.045, .04, .045], m: 1, k: .05 }]));
    o.push(...eyes(K, .067, .216, .132, .043, '#fffaf2', st ? '#5a2c12' : '#3a1d0c', s, st ? .82 : .88, .2, q));
    for (const m of [-1, 1]) o.push(K.tube(DARK, [[m * .032, .278, .163], [m * .07, .29, .15], [m * .108, .274, .124]], st ? .0065 : .0105, 8));
    if (st) {
      for (const m of [-1, 1]) o.push(K.tube(DARK, [[m * .028, .232, .171], [m * .066, .249, .177], [m * .104, .238, .151], [m * .116, .244, .137]], .0055, 10), K.ball(GOLD, [m * .184, .12, 0], [.017, .034, .017]), K.ball('#d1001f', [m * .184, .152, 0], .011));
      o.push(K.tube('#a8283a', [[-.042, .112, .147], [-.014, .105, .16], [0, .108, .163], [.014, .105, .16], [.042, .112, .147]], .0115, 12));
      o.push(K.clay(DARK, .017, .03, [{ e: [0, .25, -.03], s: [.186, .192, .18] }, { a: [0, .3, -.17], b: [0, .1, -.225], r: .06, r2: .05 }]));
      o.push(K.clay(DARK, .017, .02, [0, 1, 2, 3, 4, 5].map(i => ({ e: [i % 2 ? .008 : -.008, .02 - i * .068, -.222 + i * .004], s: [.046 - i * .004, .046, .04 - i * .003] }))));
      o.push(K.ring('#ff8a00', .1, .056, .05, .02, [.2, 0, 0], -.226), K.ring('#fff8ec', .068, .05, .046, .015, [.2, 0, 0], -.224), K.ball(GOLD, [0, -.375, -.2], [.022, .035, .022]));
      o.push(K.tube(GOLD, [[0, .445, -.01], [0, .41, .09], [0, .35, .143], [0, .325, .158]], .006, 10), K.ball(GOLD, [0, .318, .157], [.018, .022, .01]), K.ball('#d1001f', [0, .283, .168], [.0125, .0125, .007]));
    } else {
      o.push(K.tube('#8a3a35', [[-.034, .101, .15], [0, .093, .158], [.034, .101, .15]], .009, 8));
      o.push(K.clay(DARK, .0105, .02, [{ a: [.006, .137, .176], b: [.05, .128, .164], r: .017, r2: .015, m: 1 }, { a: [.05, .128, .164], b: [.088, .142, .138], r: .015, r2: .01, m: 1 }, { a: [.088, .142, .138], b: [.108, .168, .122], r: .01, r2: .005, m: 1 }]));
      for (let i = 0; i < 5; i++) o.push(K.ring('T', .33 + i * .037, .163 - i * i * .0062, .167 - i * i * .0062, .037, [i % 2 ? .1 : -.06, 0, i % 2 ? -.13 : .13], -.012));
      o.push(K.ball('T', [0, .36, -.012], [.158, .155, .16]), K.ball(GOLD, [0, .352, .193], [.026, .034, .014]), K.ball('#d1001f', [0, .352, .205], [.012, .017, .008]));
      o.push(K.ball('#fff4e2', [0, .445, .172], [.02, .075, .009], [-.18, 0, 0]), K.ball('T', [.07, .17, -.195], [.055, .18, .016], [.1, 0, .12]));
    }
  } else if (st === 2) {
    const tuft = Array.from({ length: 13 }, (_, i) => { const a = (i + .5) / 13 * 6.2832, sx = Math.sin(a), cy = Math.cos(a), side = Math.abs(sx); return { a: [sx * .125, .205 + cy * .12, .055], b: [sx * (.165 + .03 * side), .195 + cy * .165 - side * .02, .005], r: .044, r2: .03 }; });
    o.push(K.clay(FUR, .018, .04, [{ e: [0, .22, -.025], s: [.18, .182, .165] }, { a: [0, -.06, -.01], b: [0, .1, -.01], r: .075 }]), K.clay(PALE, .0165, .018, tuft));
    o.push(K.clay('#3a3236', .014, .03, [{ e: [.05, .235, .092], s: [.07, .066, .07], m: 1 }, { e: [0, .165, .1], s: [.082, .072, .075] }]), K.clay('#5a4c4e', .013, .02, [{ e: [0, .137, .142], s: [.056, .042, .046] }]));
    for (const m of [-1, 1]) o.push(K.ball('#3a3236', [m * .2, .235, -.03], [.028, .048, .036]), K.ball('#8a6a66', [m * .212, .235, -.016], [.018, .032, .026]), K.ball('#1a1315', [m * .014, .158, .185], [.007, .006, .006]));
    o.push(...eyes(K, .05, .233, .13, .038, '#fff6e6', '#c8720f', '#4a4045', .72, .15, q));
    o.push(K.tube('#1a1315', [[-.034, .13, .18], [-.016, .119, .188], [0, .117, .19], [.016, .119, .188], [.034, .13, .18]], .005, 12));
  } else {
    o.push(K.clay(TIGER, .017, .04, [{ e: [0, .215, 0], s: [.192, .185, .175] }, { e: [.14, .365, -.01], s: [.055, .06, .03], m: 1, k: .03 }], 1));
    o.push(K.clay(CREAM, .015, .03, [{ e: [.046, .13, .155], s: [.058, .048, .05], m: 1 }, { e: [0, .085, .12], s: [.07, .045, .065] }, { e: [.165, .13, .02], s: [.05, .08, .065], m: 1 }, { a: [0, -.06, -.01], b: [0, .08, 0], r: .085 }]));
    for (const m of [-1, 1]) { o.push(K.ball('#ffc9ad', [m * .14, .366, .016], [.034, .038, .012]), K.ball(CREAM, [m * .072, .283, .14], [.036, .02, .024], [0, m * .4, m * -.25])); for (let i = 0; i < 3 && q < 2; i++) o.push(K.ball('#6b4a3a', [m * (.05 + i % 2 * .02), .14 - i * .013, .202 - i % 2 * .008], .0045)); }
    o.push(...eyes(K, .073, .222, .138, .042, '#fff3c4', '#6fae2a', '#d86f12', .74, .16, q));
    o.push(K.ball('#c9565b', [0, .165, .203], [.03, .019, .018]), K.tube('#3a1c14', [[-.052, .102, .192], [-.022, .093, .204], [0, .112, .204], [.022, .093, .204], [.052, .102, .192]], .0055, 14));
  }
  return mergeGeometries(o);
}
function flare(q, c, pat, { y0, y1, r0, r1, zs, pl = 0, n = 16, bow = .8 }) { // pleated surface of revolution, closed underneath
  const A = q > 1 ? (pat ? 48 : 20) : pat ? 128 : 48, R = q > 1 ? 4 : 8, pos = [], ix = []; for (let j = 0; j <= R + 1; j++) for (let i = 0; i < A; i++) { const a = i / A * 6.2832, t = Math.min(1, j / R), under = j > R, r = (r0 + (r1 - r0) * Math.pow(t, bow)) * (1 + pl * t * Math.cos(a * n)) * (under ? .3 : 1); pos.push(Math.sin(a) * r, y0 + (y1 - y0) * t + (under ? .06 : 0), Math.cos(a) * r * zs); if (j <= R) { const b = (i + 1) % A, p = j * A; ix.push(p + i, p + A + i, p + b, p + b, p + A + i, p + A + b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(ix); g.computeVertexNormals(); return paint(g, c, pat);
}
function bodyGeo(st, q) { // origin at hips
  const K = kitOf(q, 'b' + st + '_'), o = [];
  if (st === 0) {
    o.push(K.clay('#fff4e2', .022, .07, [{ e: [0, .37, 0], s: [.195, .19, .12] }, { e: [0, .14, 0], s: [.165, .2, .13] }, { a: [.12, .47, 0], b: [.225, .46, 0], r: .066, m: 1 }]));
    o.push(flare(q, '#fff4e2', 0, { y0: .05, y1: -.15, r0: .18, r1: .238, zs: .92, pl: .02, n: 8 }), K.ring(GOLD, -.148, .238, .219, .009), K.tube('T', loop(.165, .5, .06, .142), .027, 44, true), K.ring(GOLD, .04, .176, .146, .02), K.ball(GOLD, [0, .04, .155], [.036, .03, .014]), K.ring(GOLD, .54, .066, .064, .012));
    for (let i = 0; i < 3 && q < 2; i++) o.push(K.ball(GOLD, [.012, .47 - i * .055, .117 + i * .003], .009));
  }
  if (st === 1) {
    o.push(K.clay('T', .02, .06, [{ e: [0, .39, 0], s: [.15, .145, .1] }, { e: [.058, .385, .06], s: [.066, .068, .058], m: 1 }, { a: [.1, .47, 0], b: [.185, .46, 0], r: .056, m: 1 }]), K.clay(SK2, .022, .04, [{ e: [0, .17, 0], s: [.112, .19, .088] }]));
    o.push(flare(q, '#e6417f', 2, { y0: .06, y1: -.63, r0: .105, r1: .375, zs: .95, pl: .055 }), K.ring(GOLD, .055, .115, .108, .02), K.ring(GOLD, .285, .125, .1, .008), K.ring(GOLD, .5, .085, .08, .011, [.5, 0, 0], .025), K.ball('#d1001f', [0, .462, .098], [.016, .02, .01]));
    o.push(K.tube('#ffc21a', loop(-.145, .505, .07, .137), .023, 44, true), K.ball('#ffc21a', [-.14, .13, -.19], [.062, .4, .014], [.26, 0, 0]));
  }
  if (st === 2) {
    o.push(K.clay('T', .02, .05, [{ e: [0, .36, -.012], s: [.178, .19, .122] }, { a: [.11, .465, 0], b: [.225, .46, 0], r: .064, m: 1 }]), K.clay(PALE, .02, .05, [{ e: [0, .32, .035], s: [.085, .2, .108] }]), K.clay(FUR, .022, .05, [{ e: [0, .14, 0], s: [.145, .17, .118] }]));
    o.push(flare(q, '#f6e6c6', 0, { y0: .06, y1: -.14, r0: .165, r1: .232, zs: .92, pl: .03, n: 9 }), K.ring('T', -.137, .231, .213, .011), K.ring(GOLD, .055, .165, .134, .02));
    for (const m of [-1, 1]) o.push(K.tube(GOLD, [[m * .05, .53, .07], [m * .075, .42, .122], [m * .082, .3, .125], [m * .1, .2, .098]], .008, 14));
    o.push(K.ring('#ff8a00', .515, .09, .085, .018, [.3, 0, 0], .012), K.tube(FUR, [[0, .02, -.12], [0, -.12, -.33], [0, -.06, -.58], [0, .22, -.7], [0, .5, -.66], [.02, .66, -.54]], .03, 34), K.ball(PALE, [.02, .69, -.51], [.045, .07, .05], [.5, 0, 0]));
  }
  if (st === 3) {
    o.push(K.clay(TIGER, .022, .06, [{ e: [0, .35, 0], s: [.205, .205, .138] }, { e: [0, .1, 0], s: [.178, .17, .142] }, { a: [.13, .465, 0], b: [.21, .46, 0], r: .07, m: 1 }], 1), K.clay(CREAM, .02, .06, [{ e: [0, .37, .05], s: [.12, .13, .112] }, { e: [0, .17, .045], s: [.105, .16, .112] }]));
    o.push(flare(q, 'T', 0, { y0: .06, y1: -.14, r0: .18, r1: .238, zs: .92, pl: .03, n: 9 }), K.ring(GOLD, -.137, .237, .218, .01), K.ring(GOLD, .055, .186, .152, .02), K.ball('#d1001f', [0, .055, .172], [.03, .026, .012]));
    for (let i = 0; i < 18; i++) { const a = i / 18 * 6.2832; o.push(K.ball(i % 2 ? '#ff8a00' : '#ffd21a', [Math.sin(a) * .145, .485 - Math.cos(a) * .075, Math.cos(a) * .135 + .018], .033)); }
    const tp = [[0, .02, -.13], [0, -.08, -.36], [0, .08, -.56], [0, .34, -.61], [0, .46, -.54]], t = K.tube(TIGER, tp, .037, 30); o.push(paint(t, TIGER, 1), K.ball('#20120c', [0, .5, -.505], [.043, .065, .045], [.5, 0, 0]));
  }
  return mergeGeometries(o);
}
function limb(kind, st, q) {
  const K = kitOf(q, kind + st + '_'), s = [SK, SK2, FUR, TIGER][st], pat = st === 3 ? 1 : 0, dk = st === 2 ? INK : st === 3 ? CREAM : s, slv = st === 0 ? '#fff4e2' : 'T', o = [];
  if (kind === 'ua') { o.push(K.clay(s, .017, .02, [{ a: [0, st === 3 ? 0 : -.08, 0], b: [0, -.27, 0], r: st === 3 ? .08 : .05, r2: .044 }], pat)); if (st < 3) o.push(K.clay(slv, .018, .02, [{ a: [0, 0, 0], b: [0, -.115, 0], r: st === 1 ? .056 : .065, r2: st === 1 ? .054 : .062 }]), K.ring(GOLD, -.15, .05, .05, .01)); }
  if (kind === 'la') {
    o.push(K.clay(s, .016, .02, [{ a: [0, 0, 0], b: [0, -.09, 0], r: .044, r2: .042 }, { a: [0, -.09, 0], b: [0, -.225, 0], r: .042, r2: .029 }], pat));
    const f = st === 3 ? .0165 : .0125, F = [-1, 0, 1].map(i => ({ a: [0, -.28, i * f * 1.75], b: [0, -.325 - (i ? 0 : .008), i * f * 2 + .004], r: f, r2: f * .82, k: .006 }));
    o.push(K.clay(dk, q > 1 ? .017 : .0095, .02, [{ e: [0, -.262, .002], s: [st === 3 ? .027 : .021, .042, .036] }, { a: [0, -.25, .028], b: [0, -.285, .053], r: f * 1.05, r2: f * .85, k: .012 }, ...F]));
    if (st === 1) for (let i = 0; i < 3; i++) o.push(K.ring(i % 2 ? '#d1001f' : GOLD, -.17 - i * .019, .04, .04, .0085)); else o.push(K.ring(st === 3 ? '#ff8a00' : GOLD, -.2, .037, .037, .013));
  }
  if (kind === 'ul') { if (st === 1) o.push(K.clay('#c2185b', .024, .02, [{ a: [0, 0, 0], b: [0, -.38, 0], r: .058, r2: .054 }])); else { const c = st === 2 ? '#f6e6c6' : 'T'; o.push(K.clay(c, .022, .03, [{ a: [0, 0, 0], b: [0, -.2, 0], r: .085, r2: .096 }, { a: [0, -.2, 0], b: [0, -.31, 0], r: .096, r2: .08 }]), K.ring(st ? GOLD : '#fff4e2', -.355, .073, .073, .014), K.clay(s, .02, .02, [{ a: [0, -.3, 0], b: [0, -.38, 0], r: .06, r2: .057 }], pat)); } }
  if (kind === 'll') {
    o.push(K.clay(s, .018, .03, [{ a: [0, 0, 0], b: [0, -.34, 0], r: .057, r2: .036 }, { e: [0, -.12, -.018], s: [.05, .1, .046] }], pat));
    if (st === 0) o.push(K.clay('#7a3216', .014, .035, [{ e: [0, -.39, -.015], s: [.045, .036, .06] }, { e: [0, -.4, .075], s: [.046, .03, .075] }, { a: [0, -.4, .14], b: [0, -.37, .17], r: .016, r2: .008 }]), K.ring(GOLD, -.362, .042, .05, .009, [0, 0, 0], -.01));
    else { const T = st === 1 ? .013 : .021, n = st === 1 ? 4 : 3; o.push(K.clay(dk, .013, .025, [{ e: [0, -.375, -.02], s: [.036, .045, .042] }, { a: [0, -.395, -.03], b: [0, -.402, .075], r: .03, r2: .028 }, { e: [0, -.402, .07], s: [st === 1 ? .04 : .05, .024, .04] }, ...Array.from({ length: n }, (_, i) => { const x = (i - (n - 1) / 2) * T * 1.75; return { e: [x, -.407, .112 - Math.abs(x) * .25], s: [T, T * .95, T * 1.3], k: .006 }; })])); if (st === 1) o.push(K.ring(GOLD, -.33, .04, .04, .011), K.ring(GOLD, -.35, .043, .043, .008)); else if (st === 2) o.push(K.ring(GOLD, -.335, .04, .04, .012)); }
  }
  return mergeGeometries(o);
}

export function makeCharacter(st, color) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: st > 1 ? .8 : .62, envMapIntensity: 1.1 }), stain = { value: 0 }, char = { value: 0 };
  mat.onBeforeCompile = s => { s.uniforms.stain = stain; s.uniforms.char_ = char; s.vertexShader = 'attribute float aPat;varying vec3 oP;varying float vPat;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\noP=position;vPat=aPat;');
    s.fragmentShader = `varying vec3 oP;varying float vPat;uniform float stain,char_;float hh(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,45.1)))*43758.5);}float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    if(vPat>1.5){float a=atan(oP.x,oP.z),e=fwidth(oP.y)+1e-4,w=min(.5,length(fwidth(oP.xz))*30.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.54,.01,.105),smoothstep(-w-.02,w+.02,-cos(a*16.)-.1)*.75);float h=smoothstep(-.545+e,-.545-e,oP.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.89,.45,.033),h);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.86,.42),smoothstep(.008+e,.008-e,abs(oP.y+.53))+smoothstep(.004+e,.004-e,abs(oP.y+.49))+smoothstep(.007+e,.007-e,abs(oP.y+.613)));}
    else if(vPat>.5){float v=sin(oP.y*44.+abs(oP.x)*17.+sin(oP.z*17.+abs(oP.x)*9.)*1.4),th=.66+.3*sin(abs(oP.x)*21.+oP.z*13.+oP.y*7.),w=fwidth(v)+.02;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.009,.006),smoothstep(th-w,th+w,v)*(1.-smoothstep(.5,1.6,w)));}
    if(stain>.001||char_>.001){float a1=n3(oP*9.+3.),a2=n3(oP*8.+31.),a3=n3(oP*10.+77.),th=1.02-stain*.5;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.03,.24),smoothstep(th,th+.12,a1)*.85);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.55,.01),smoothstep(th,th+.12,a2)*.85);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.01,.42,1.),smoothstep(th+.04,th+.14,a3)*.85);diffuseColor.rgb*=1.-char_*.88*smoothstep(.2,.6,a1+.25);}`).replace('#include <opaque_fragment>', `outgoingLight+=vec3(1.,.62,.34)*pow(clamp(1.-dot(normalize(vViewPosition),normal),0.,1.),3.2)*.24;\n#include <opaque_fragment>`); };
  mat.customProgramCacheKey = () => 'char2';
  const parts = [], near = [], far = [], mk = (k, f) => { const hi = once(k + st, () => f(1)), m = new THREE.Mesh(hi, mat); parts.push(m); near.push(hi); far.push(once(k + st + 'lo', () => f(2.2))); return m; };
  const root = new THREE.Group(), hips = new THREE.Group(), spine = new THREE.Group(), head = new THREE.Group(); root.add(hips); hips.position.y = .84; hips.add(spine); spine.add(mk('body', q => bodyGeo(st, q))); head.position.y = st > 1 ? .545 : .57; head.add(mk('head', q => headGeo(st, q))); head.scale.setScalar(1.1); spine.add(head);
  const J = (par, x, y, a, b, len) => { const u = new THREE.Group(), l = new THREE.Group(); u.position.set(x, y, 0); u.add(mk(a, q => limb(a, st, q))); l.position.y = -len; l.add(mk(b, q => limb(b, st, q))); u.add(l); par.add(u); return [u, l]; };
  const sh = st === 1 ? .185 : .225, [la, lb] = J(spine, sh, .46, 'ua', 'la', .27), [ra, rb] = J(spine, -sh, .46, 'ua', 'la', .27), [ll, lk] = J(hips, .1, -.04, 'ul', 'll', .38), [rl, rk] = J(hips, -.1, -.04, 'ul', 'll', .38);
  root.scale.setScalar(1.08);
  let ph = 0; const cur = {}, joints = { la, ra, lb, rb, ll, rl, lk, rk, spine, head, hips }, K = 'x z y'.split(' ');
  const skin = (k, L) => once(k + st + color, () => mergeParts(L.map(g => tint(g, color)))), rig = rigMeshes(root, parts, mat, skin('near', near), skin('far', far), true); rig.sph.radius = 2.4;
  return { root, mat, stain, char, detail(near) { if (rig.far === near) rig.set(!near); }, dispose() { root.removeFromParent(); mat.dispose(); rig.sk.dispose(); },
    // s: {speed, state:'run|air|beam|hit|swim|win', lean, vy}
    animate(s, dt) {
      const t = U.time.value, sp = s.speed, P = {}; ph += dt * (3.6 + sp * 1.55) * (sp > .3 ? 1 : 0); const w = Math.sin(ph), run = clamp(sp / 6, 0, 1.2), set = (j, x = 0, z = 0, y = 0) => P[j] = [x, z, y]; let hy = 0;
      const br = Math.sin(t * 2.4);
      if (s.state === 'win') { const b = Math.sin(t * 9); set('la', -.3, 2.6 + b * .25); set('ra', -.3, -2.6 + b * .25); set('lb', -.5 - b * .4); set('rb', -.5 + b * .4); set('ll', -Math.max(b, 0) * .9, .1); set('rl', -Math.max(-b, 0) * .9, -.1); set('lk', Math.max(b, 0) * 1.3); set('rk', Math.max(-b, 0) * 1.3); set('spine', 0, b * .12, b * .3); set('head', 0, -b * .15); hy = Math.abs(b) * .16; }
      else if (s.state === 'air') { const u = s.vy > 0; set('la', u ? -2.3 : -.8, u ? .5 : 1.5); set('ra', u ? -2.3 : -.8, u ? -.5 : -1.5); set('lb', -.5); set('rb', -.5); set('ll', u ? -1 : -.5, .08); set('rl', u ? .5 : .15, -.08); set('lk', u ? 1.4 : .8); set('rk', u ? .9 : .5); set('spine', .15); set('head', -.1); }
      else if (s.state === 'hit' || s.state === 'swim') { const b = Math.sin(t * 22); set('la', -1.5 + b, 1.3); set('ra', -1.5 - b, -1.3); set('lb', -.6); set('rb', -.6); set('ll', b * .8, .3); set('rl', -b * .8, -.3); set('lk', .9); set('rk', .9); set('spine', -.35); set('head', .2); }
      else if (s.state === 'beam') { const f = Math.sin(t * 7) * .1 * (1 + Math.abs(s.lean) * 2); set('la', 0, 1.45 + s.lean * .9 + f); set('ra', 0, -1.45 + s.lean * .9 + f); set('lb', -.15, .1); set('rb', -.15, -.1); set('ll', w * run * .75 - .12, -.08); set('rl', -w * run * .75 - .12, .08); set('lk', Math.max(0, -w) * run + .22); set('rk', Math.max(0, w) * run + .22); set('spine', .08, -s.lean * .55); set('head', -.05, s.lean * .7); hy = -.03; }
      else { const wob = clamp((s.tilt || 0) * 3, -1, 1), aw = Math.abs(wob); set('la', w * run * 1.05 + br * .03, .14 + aw * 1.1); set('ra', -w * run * 1.05 - br * .03, -.14 - aw * 1.1); set('lb', -.25 - run * .95); set('rb', -.25 - run * .95); set('ll', -w * run * 1.05, .02); set('rl', w * run * 1.05, -.02); set('lk', Math.max(0, w * .8 + Math.cos(ph) * .7) * run * 1.25 + .05); set('rk', Math.max(0, -w * .8 - Math.cos(ph) * .7) * run * 1.25 + .05); set('spine', run * .2 + br * .012, wob * .3, w * run * .14); set('head', -run * .1, -wob * .2, -w * run * .1); hy = Math.abs(Math.cos(ph)) * run * .07 - run * .03; }
      if (st === 1) { P.ll[0] *= .55; P.rl[0] *= .55; } // keep Meera's knees inside her skirt
      const e = 1 - Math.exp(-dt * 16); for (const j in P) { const c = cur[j] || (cur[j] = [0, 0, 0]); for (let i = 0; i < 3; i++) c[i] += (P[j][i] - c[i]) * e; joints[j].rotation.set(c[0], c[2], c[1]); } cur.hy = lerp(cur.hy || 0, hy, e); hips.position.y = .84 + cur.hy; rig.sph.center.copy(root.position); rig.sph.center.y += .9;
    } };
}

/* ---------- animals ---------- */
const EL = '#6f6a70', EL2 = '#8d7f80';
export function makeElephant(M, color, howdah = true) {
  const g = new THREE.Group(), mat = M.matte, mesh = (k, L, o) => { const m = new THREE.Mesh(tint(once(k, () => blob(L, o)), color), mat); m.castShadow = true; m.receiveShadow = true; return m; };
  g.add(mesh('elB', [{ e: [0, 2.0, -.1], s: [.98, .95, 1.65], c: EL }, { e: [0, 2.2, .9], s: [.7, .72, .7], c: EL }, ...[.95, -1.15].flatMap(z => [{ a: [.55, 1.7, z], b: [.56, .3, z], r: .4, r2: .29, c: EL, m: 1, k: .3 }, { e: [.56, .16, z + .03], s: [.34, .17, .37], c: EL2, m: 1, k: .1 }]), { a: [0, 2.3, -1.65], b: [.05, 1.1, -1.85], r: .08, r2: .05, c: EL }], { cell: .11, k: .35 }));
  const head = new THREE.Group(); head.position.set(0, 2.45, 1.5); g.add(head);
  const paint = (x, y, z) => { const d = Math.hypot(x, y - .22); if (z < .15) return C(EL); if (d < .09) return C('#ffd21a'); if (d < .16) return C('#d8104a'); if (d < .2) return C('#fff'); if (Math.abs(x) < .4 && y > -.1 && y < .5 && Math.sin(Math.atan2(y - .22, x) * 8) > .45 && d < .42) return C(Math.sin(d * 30) > 0 ? '#19a7c9' : '#ff8a00'); return C(EL); };
  head.add(mesh('elH', [{ e: [0, .1, .1], s: [.56, .62, .55], c: paint }, { e: [.2, .45, .02], s: [.28, .3, .3], c: paint, m: 1 }, { e: [0, -.25, .35], s: [.33, .35, .35], c: paint }, { a: [.26, -.33, .45], b: [.36, -.72, .88], r: .075, r2: .06, c: '#fff4dc', m: 1, k: .03 }, { a: [.36, -.72, .88], b: [.34, -.66, 1.22], r: .06, r2: .02, c: '#fff4dc', m: 1, k: .03 }, { e: [.45, .02, .42], s: [.06, .06, .05], c: '#120a08', m: 1, k: .02 }], { cell: .055, k: .2 }));
  const ears = [-1, 1].map(s => { const e = mesh('elE' + s, [{ e: [s * .42, -.12, 0], s: [.5, .62, .07], c: (x, y) => Math.hypot(x - s * .42, y + .12) > .5 ? C('#c97f86') : C(EL2) }, { e: [s * .35, -.5, 0], s: [.25, .35, .06], c: EL2 }], { cell: .05, k: .15 }); e.position.set(s * .5, .25, -.05); e.castShadow = false; e.layers.set(1); head.add(e); return e; });
  const segs = []; let par = head; for (let i = 0; i < 7; i++) { const r = .25 - i * .025, s = mesh('elT' + i, [{ a: [0, 0, 0], b: [0, -.3, 0], r, r2: r - .025, c: i % 2 && i < 4 ? '#d8104a' : i === 0 ? '#ff8a00' : EL }], { cell: .035 }); s.position.set(0, -.3, i ? 0 : .62); s.castShadow = false; s.layers.set(1); par.add(s); segs.push(s); par = s; }
  // caparison
  g.add(build(M, k => {
    const N = 26, P = [], uv = [], ix = []; for (let i = 0; i <= N; i++) for (let j = 0; j <= 8; j++) { const a = lerp(-1.75, 1.75, i / N), z = lerp(-1.15, .85, j / 8), s = Math.sqrt(Math.max(0, 1 - ((z + .1) / 1.72) ** 2)); P.push(Math.sin(a) * 1.03 * s, 2.0 + Math.cos(a) * 1.02 * s, z); uv.push(i / N * 3, j / 8 * 2); if (i < N && j < 8) { const q = i * 9 + j; ix.push(q, q + 9, q + 1, q + 1, q + 9, q + 10); } }
    const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); c.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); c.setIndex(ix); c.computeVertexNormals(); k.add('cloth', c, [0, 0, 0], color);
    for (const s of [-1, 1]) for (let j = 0; j < 9; j++) k.add('gold', G.sph(.06, 8, 6), [s * 1.0, 1.72, -1.15 + j * .25]);
    k.add('cloth', G.box(1.5, .16, 1.9), [0, 3.0, -.15], '#ffb000'); k.add('gold', G.torus(.62, .045), [0, 2.45, 1.02], '#ffffff', [1.2, 0, 0]);
  }));
  return { root: g, head, animate(t, ph = 0) { ears.forEach((e, i) => e.rotation.y = (i ? 1 : -1) * (-.45 + Math.sin(t * 2.3 + ph) * .38)); segs.forEach((s, i) => { s.rotation.x = (i ? -.10 : -.25) + Math.sin(t * 1.1 + ph - i * .45) * .16 - Math.max(0, Math.sin(t * .37 + ph)) * .30; s.rotation.z = Math.sin(t * .8 + ph + i * .3) * .06; }); head.rotation.x = Math.sin(t * .9 + ph) * .05; } };
}
export function cowGeo(c = '#efe6d8') { return once('cow' + c, () => { const L = [{ e: [0, 1.05, 0], s: [.4, .42, .85], c }, { e: [0, 1.5, .5], s: [.17, .27, .24], c }, { a: [0, 1.2, .7], b: [0, 1.45, 1.15], r: .24, r2: .17, c }, { e: [0, 1.5, 1.3], s: [.16, .17, .24], c }, { e: [0, 1.4, 1.5], s: [.11, .1, .1], c: '#6b4a44' }, { a: [0, 1.15, .85], b: [0, .85, .75], r: .06, r2: .09, c }, ...[.55, -.6].flatMap(z => [{ a: [.22, .95, z], b: [.22, .12, z], r: .13, r2: .06, c, m: 1 }, { e: [.22, .06, z + .02], s: [.08, .07, .1], c: '#3a2a24', m: 1, k: .02 }]), { a: [.1, 1.62, 1.18], b: [.22, 1.95, 1.12], r: .05, r2: .035, c: '#ff5a1f', m: 1, k: .02 }, { a: [.22, 1.95, 1.12], b: [.14, 2.2, 1.18], r: .035, r2: .012, c: '#19b8ff', m: 1, k: .02 }, { a: [.15, 1.55, 1.15], b: [.36, 1.48, 1.1], r: .05, r2: .06, c, m: 1 }, { a: [0, 1.25, -.82], b: [.04, .5, -.95], r: .035, r2: .025, c }, { e: [.04, .42, -.95], s: [.06, .13, .06], c: '#2a1a14' }, { e: [.13, 1.56, 1.38], s: [.03, .035, .035], c: '#120a08', m: 1, k: .01 }]; for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; L.push({ e: [Math.sin(a) * .28, 1.2 + Math.cos(a) * .24 + .05, .88 + Math.cos(a) * -.16], s: [.075, .075, .075], c: i % 2 ? '#ff8a00' : '#ffd21a', k: .02 }); } return blob(L, { cell: .08, k: .16 }); }); }
export function monkeyGeo() { return once('monk', () => blob([{ e: [0, .28, 0], s: [.17, .27, .16], c: FUR }, { e: [0, .62, .05], s: [.14, .14, .13], c: '#c9c4b8' }, { e: [0, .6, .14], s: [.085, .09, .07], c: '#1d1a1c' }, { a: [.13, .42, .02], b: [.17, .15, .18], r: .05, r2: .035, c: FUR, m: 1 }, { a: [.1, .1, .02], b: [.16, .22, .22], r: .08, r2: .05, c: FUR, m: 1 }, { a: [.16, .22, .22], b: [.13, .02, .26], r: .045, r2: .04, c: '#2a2426', m: 1 }, { a: [0, .06, -.12], b: [.05, -.45, -.22], r: .03, r2: .03, c: FUR }, { a: [.05, -.45, -.22], b: [.2, -.6, -.2], r: .03, r2: .04, c: '#efe9dc' }], { cell: .05, k: .07 })); }
export function peacock(M) { return build(M, k => { k.add('paint', once('pea', () => blob([{ e: [0, .42, 0], s: [.14, .16, .26], c: '#0a49b8' }, { a: [0, .5, .18], b: [0, .92, .28], r: .085, r2: .045, c: '#0b5fe0' }, { e: [0, .98, .31], s: [.055, .06, .075], c: '#0b5fe0' }, { a: [0, .97, .36], b: [0, .95, .46], r: .02, r2: .006, c: '#d9c9a0', k: .01 }, { a: [0, 1.03, .29], b: [0, 1.16, .25], r: .008, r2: .025, c: '#13b5c9', k: .01 }, { a: [.05, .3, 0], b: [.05, 0, .02], r: .02, c: '#8a7a60', m: 1, k: .02 }], { cell: .022, k: .06 })), [0, 0, 0]); k.add('fan', new THREE.PlaneGeometry(3.6, 3.6), [0, 1.98, -.2], '#ffffff', [-.18, 0, 0]); }); }
export function personGeo(kind) { return once('per' + kind, () => { const s = SK2, L = kind === 0 ? [{ a: [0, .95, 0], b: [0, .1, 0], r: .17, r2: .27, c: 'T' }, { e: [0, 1.2, 0], s: [.2, .25, .13], c: 'T' }, { e: [0, 1.6, .01], s: [.115, .14, .12], c: s, k: .03 }, { e: [0, 1.63, -.04], s: [.14, .17, .13], c: 'T', k: .02 }, { a: [.2, 1.32, 0], b: [.12, 1.08, .24], r: .055, r2: .045, c: s, m: 1 }] : kind === 1 ? [{ a: [.09, .8, 0], b: [.1, .08, 0], r: .12, r2: .08, c: '#fff4e2', m: 1 }, { e: [0, 1.12, 0], s: [.21, .34, .14], c: 'T' }, { e: [0, 1.6, .01], s: [.115, .14, .12], c: s, k: .03 }, { e: [0, 1.74, -.01], s: [.165, .1, .165], c: 'T', k: .02 }, { a: [.21, 1.36, 0], b: [.36, 1.62, .06], r: .06, r2: .05, c: s, m: 1 }, { a: [.36, 1.62, .06], b: [.3, 1.95, .1], r: .05, r2: .045, c: s, m: 1 }] : [{ e: [0, .2, .1], s: [.34, .17, .3], c: 'T' }, { e: [0, .5, 0], s: [.2, .3, .15], c: 'T' }, { e: [0, .93, .02], s: [.115, .14, .12], c: s, k: .03 }, { e: [0, 1.04, -.02], s: [.15, .09, .15], c: '#ff8a00', k: .02 }, { a: [.2, .66, 0], b: [.24, .3, .24], r: .055, r2: .045, c: s, m: 1 }]; return blob(L, { cell: .098, k: .08 }); }); }

/* ---------- boats ---------- */
export function hull(k, L, W, H, c1, c2, c3, bow = .9) { // long axis x
  const NX = 34, NA = 14, mk = (inn) => { const P = [], ix = [], col = []; for (let i = 0; i <= NX; i++) { const u = i / NX * 2 - 1, au = Math.abs(u), wd = Math.pow(Math.max(0, 1 - Math.pow(au, 2.6)), .72) * (W / 2) + .035, sheer = Math.pow(au, 3.2) * bow, keel = -H * (1 - Math.pow(au, 4) * .9) + sheer; for (let j = 0; j <= NA; j++) { const a = (j / NA) * Math.PI, s = inn ? .93 : 1, y0 = sheer, yy = lerp(y0, keel * s, Math.pow(Math.sin(a), .62)), z = Math.cos(a) * wd * s * 1; P.push(u * L / 2 * (1 + (y0 - yy) * -.03), yy, z); const h = (yy - keel) / (y0 - keel + .001), cc = C(inn ? '#7a4a2a' : h > .84 ? c2 : h > .62 ? c1 : h > .54 ? '#fff3d8' : c3); col.push(cc.r, cc.g, cc.b); if (i < NX && j < NA) { const q = i * (NA + 1) + j; inn ? ix.push(q, q + NA + 1, q + 1, q + 1, q + NA + 1, q + NA + 2) : ix.push(q, q + 1, q + NA + 1, q + 1, q + NA + 2, q + NA + 1); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
  k.add('paint', mk(0), [0, 0, 0]); k.add('paint', mk(1), [0, 0, 0]);
  for (const s of [-1, 1]) { const pts = []; for (let i = 0; i <= 20; i++) { const u = i / 20 * 2 - 1, au = Math.abs(u); pts.push([u * L / 2, Math.pow(au, 3.2) * bow + .03, s * (Math.pow(Math.max(0, 1 - Math.pow(au, 2.6)), .72) * (W / 2) + .03)]); } k.add('wood', G.tube(pts, .06, 22, 5), [0, 0, 0], '#8a5530'); k.add('gold', G.sph(.11, 10, 8), [s * L / 2, bow + .1, 0]);
    // painted eye on the bow
    for (const z of [-1, 1]) { k.add('paint', G.sph(.16, 12, 8), [s * L * .40, .03, z * W * .30], '#fff8e8', [0, 0, 0], [1.5, .8, .35]); k.add('paint', G.sph(.085, 10, 8), [s * L * .40, .03, z * (W * .30 + .035)], '#10131c', [0, 0, 0], [1, 1, .5]); } }
}
export function garland(k, a, b, sag = .5, n = 14, r = .085) { for (let i = 0; i <= n; i++) { const t = i / n; k.add('matte', G.ico(r * 1.1, r > .12 ? 1 : 0), [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - Math.sin(t * Math.PI) * sag, lerp(a[2], b[2], t)], i % 3 === 2 ? '#fff0c8' : i % 2 ? '#ff7a00' : '#ffc400', [i, i, 0]); } }
export function shikara(k, L, W, c, cc) { hull(k, L, W, W * .36, c, '#ffc21a', '#3a2016', .8); k.add('wood', G.box(L * .72, .07, W * .8), [0, -.12, 0], '#c08a55');
  for (const x of [-L * .2, L * .2]) for (const s of [-1, 1]) k.add('wood', G.cyl(.05, .05, 1.9), [x, .8, s * W * .34], '#e8b04a'); k.add('cloth', new THREE.CylinderGeometry(W * .45, W * .45, L * .46, 18, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), [0, 1.62, 0], cc, [0, 0, 0], [1, .55, 1]);
  for (const s of [-1, 1]) garland(k, [-L * .22, 1.66, s * W * .42], [L * .22, 1.66, s * W * .42], .3, 16, .07); k.add('cloth', G.box(L * .3, .25, W * .55), [0, .05, 0], '#c2185b'); }
