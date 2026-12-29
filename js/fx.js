// Sky, river, flames, colour powder, cloth and the final cinematic grade.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { U, SUN, C, rng, HOLI } from './kit.js';

const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
float fbm3(vec2 p){float a=.55,s=0.;for(int i=0;i<3;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}`;

// The costly cloud layers are baked once per level into a cube map; stars, moon, sun and aurora stay live on top.
export function makeSky() {
  const VS = `varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`;
  const base = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { sun: { value: SUN }, night: { value: 0 } }, vertexShader: VS,
    fragmentShader: `varying vec3 d;uniform vec3 sun;uniform float night;const float time=40.;${NOISE}
    vec4 dark(vec3 v){float y=max(v.y,0.),s=max(dot(v,sun),0.);vec3 c=mix(vec3(.10,.24,.42),vec3(.045,.05,.20),smoothstep(0.,.3,y));c=mix(c,vec3(.010,.012,.06),smoothstep(.2,.9,y));
      vec2 p=mat2(.8,.6,-.6,.8)*v.xz/(max(v.y,-.05)+.12)+4.7;p+=vec2(fbm(p*1.3+2.),fbm(p*1.3+9.))*1.1-.55;float n=fbm(p*.75+time*.006);
      float mw=exp(-pow(abs(dot(v,normalize(vec3(.75,.45,-.5)))),2.)*22.);c+=mw*vec3(.20,.12,.34)*(.35+fbm(v.xz*7.+v.y*5.)*1.2)*smoothstep(.05,.35,v.y);
      float cl=smoothstep(.46,.82,n)*smoothstep(.015,.18,v.y);c=mix(c,vec3(.16,.19,.38)+vec3(.55,.65,.95)*pow(s,9.)*1.1,cl*.75);
      float d2=length(v-sun);c+=vec3(.35,.5,1.)*(exp(-d2*7.)*.55+exp(-d2*22.)*.8);return vec4(c,1.-cl*.75);}
    vec4 day(vec3 v){float y=max(v.y,0.),s=max(dot(v,sun),0.);
      vec3 c=mix(vec3(1.25,.60,.30),vec3(.88,.42,.42),smoothstep(0.,.14,y));c=mix(c,vec3(.33,.36,.62),smoothstep(.08,.42,y));c=mix(c,vec3(.07,.15,.38),smoothstep(.32,1.,y));
      c+=vec3(1.5,.62,.16)*pow(s,7.)*.65+vec3(2.6,1.3,.45)*pow(s,70.)*.8;
      vec2 p=mat2(.8,.6,-.6,.8)*v.xz/(max(v.y,-.05)+.12)+4.7;p+=vec2(fbm(p*1.3+2.),fbm(p*1.3+9.))*1.1-.55;float n=fbm(p*.75+vec2(time*.004,0.)),n2=fbm(p*1.9+7.+n*1.3);float cl=smoothstep(.43,.80,n*.68+n2*.38)*smoothstep(.015,.16,v.y);
      float lit=smoothstep(.25,.85,fbm(p*.75+sun.xz*.35+vec2(time*.004,0.)));
      vec3 cc=mix(vec3(1.75,.82,.40),vec3(.52,.27,.42),lit);cc+=vec3(1.5,.7,.25)*pow(s,9.)*(1.-lit*.6);
      c=mix(c,cc,cl*.86);
      float wisps=smoothstep(.52,.75,fbm(vec2(p.x*.4,p.y*2.6)+3.))*smoothstep(.1,.35,v.y);c=mix(c,vec3(1.35,.7,.55),wisps*.34);return vec4(c,1.);}
    void main(){vec3 v=normalize(d);gl_FragColor=night>.5?dark(v):day(v);}` });
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: SUN }, time: U.time, night: U.night, map: { value: null } }, vertexShader: VS,
    fragmentShader: `varying vec3 d;uniform samplerCube map;uniform vec3 sun;uniform float time,night;${NOISE}
    void main(){vec3 v=normalize(d);vec4 b=textureCube(map,v);vec3 c=b.rgb;
      if(night>.5){
        if(v.y>.02){vec3 q=v*260.,id=floor(q);float r=h21(id.xy+id.z*17.3);if(r>.9935)c+=b.a*smoothstep(.42,.0,length(fract(q)-.5))*(1.2+sin(time*2.+r*900.)*.4)*mix(vec3(.7,.85,1.6),vec3(1.7,1.2,.8),step(.997,r))*smoothstep(.02,.25,v.y);}
        if(v.y>.04&&v.y<.75){float a=atan(v.x,-v.z),cur=fbm3(vec2(a*5.+time*.03,time*.05)),au=smoothstep(.0,.16,v.y-.05-cur*.22)*exp(-max(v.y-.08-cur*.22,0.)*7.),ry=vn(vec2(a*38.,time*.5));c+=b.a*mix(vec3(.02,.75,.55),vec3(.55,.12,.85),smoothstep(.12,.42,v.y))*au*(.25+.75*ry*ry)*.55;}
        float d2=length(v-sun);if(d2<.075)c=mix(c,vec3(3.1,3.2,3.4)*(.62+.5*fbm((v.xy-sun.xy)*38.)),smoothstep(.071,.067,d2));
      }else c+=vec3(42.,25.,11.)*smoothstep(.99935,.99972,dot(v,sun));
      gl_FragColor=vec4(c,1.);}` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), m); s.frustumCulled = false; s.renderOrder = 10; // drawn last: only visible pixels are shaded
  const cubes = []; s.bake = (renderer, size = 1024) => { const sc = new THREE.Scene(), q = new THREE.Mesh(s.geometry, base); q.frustumCulled = false; sc.add(q); for (const n of [0, 1]) { base.uniforms.night.value = n; const t = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false }); new THREE.CubeCamera(.1, 10, t).update(renderer, sc); cubes.push(t.texture); } base.dispose(); s.use(0); };
  s.use = n => { m.uniforms.map.value = cubes[n]; }; return s;
}

export function makeWater(res) {
  // tileable wave normals from random integer-frequency sines
  const N = 256, R = rng(3), w = [], d = new Uint8Array(N * N * 4);
  for (let i = 0; i < 46; i++) { const f = 1 + R() * R() * 15, a = R() * 6.283; w.push([Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), R() * 6.283, 1 / Math.pow(f, 1.02)]); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let gx = 0, gy = 0; for (const [fx, fy, p, a] of w) { const c = Math.cos((fx * x + fy * y) / N * 6.283 + p) * a; gx += c * fx; gy += c * fy; } const k = .1, l = 1 / Math.hypot(gx * k, gy * k, 1), i = (y * N + x) * 4; d[i] = (gx * k * l * .5 + .5) * 255; d[i + 1] = (gy * k * l * .5 + .5) * 255; d[i + 2] = (l * .5 + .5) * 255; d[i + 3] = 255; }
  const nt = new THREE.DataTexture(d, N, N); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.minFilter = THREE.LinearMipmapLinearFilter; nt.magFilter = THREE.LinearFilter; nt.generateMipmaps = true; nt.anisotropy = 8; nt.needsUpdate = true;
  const NF = 22;
  const w3 = new Reflector(new THREE.PlaneGeometry(1400, 700), {
    textureWidth: res[0], textureHeight: res[1], clipBias: .002, multisample: 0,
    shader: {
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, nt: { value: null }, night: U.night, time: { value: 0 }, sun: { value: SUN.clone() }, foam: { value: Array.from({ length: NF }, () => new THREE.Vector4(0, 999, 1, 1)) }, eye: { value: new THREE.Vector3() } },
      vertexShader: `uniform mat4 textureMatrix;varying vec4 uvR;varying vec3 wp;void main(){uvR=textureMatrix*vec4(position,1.);wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
      fragmentShader: `uniform sampler2D tDiffuse,nt;uniform float night;uniform vec3 color,sun;uniform float time;uniform vec4 foam[${NF}];varying vec4 uvR;varying vec3 wp;${NOISE}
      vec2 N(vec2 p){return texture2D(nt,p).xy*2.-1.;}
      void main(){
        vec3 V=cameraPosition-wp;float dist=length(V);V/=dist;vec2 p=wp.xz;
        vec2 n=N(p*.021+vec2(time*.010,time*.003))*.95+N(p*.067+vec2(-time*.017,time*.012))*.75+N(p*.19+vec2(time*.03,-time*.035))*.5+N(p*.53+vec2(-time*.05,time*.03))*.26;
        // ripples and foam ringed around everything floating
        float fo=0.;for(int i=0;i<${NF};i++){vec4 f=foam[i];if(abs(p.y-f.y)>abs(f.w)+4.||abs(p.x-f.x)>f.z+4.)continue;vec2 q=abs(p-f.xy)-abs(f.zw);float e=length(max(q,0.))+min(max(q.x,q.y),0.);if(f.w<0.)e=(length((p-f.xy)/f.zw)-1.)*min(f.z,-f.w);
          if(e>-1.&&e<4.){float w=exp(-max(e,0.)*1.0);fo+=smoothstep(.42,.0,e+vn(p*5.+time*.8)*.34)*.9;fo+=smoothstep(.72,.95,sin(e*5.-time*3.+vn(p*1.5)*3.))*w*.16;n+=normalize(p-f.xy+.001)*cos(e*6.-time*4.)*w*.5;}}
        float shore=min(wp.z+2.,0.);float sh=min(abs(wp.z+2.),abs(wp.z+181.));fo+=smoothstep(1.3,0.,sh+vn(p*1.6+vec2(0.,time*.5))*1.2)*.8;
        float fade=1./(1.+dist*.018);vec3 nn=normalize(vec3(n.x*.36*fade,1.,n.y*.36*fade));
        float nv=clamp(dot(nn,V),0.,1.);float fr=.035+.965*pow(1.-nv,4.2);
        vec2 uv=uvR.xy/uvR.w+vec2(n.x,-abs(n.y))*vec2(.055,.085)*mix(.5,1.,fade);
        vec3 re=min(max(texture2D(tDiffuse,clamp(uv,.002,.998)).rgb,0.),vec3(6.));
        vec3 body=mix(vec3(.012,.115,.115),vec3(.045,.24,.19),smoothstep(-.7,1.1,n.x+n.y)*.75);
        body=mix(body,body*vec3(.22,.34,.75)+vec3(0.,.004,.02),night);vec3 wm=mix(vec3(.42,.21,.06),vec3(.05,.12,.26),night);body+=wm*pow(max(dot(normalize(vec3(sun.x,0.,sun.z)),-V),0.),3.)*.28;
        vec3 c=mix(body,re,clamp(fr*1.12+.10,0.,1.));
        float far=smoothstep(8.,110.,dist);vec3 hv=normalize(V+sun);vec3 ng=normalize(vec3(n.x*.55,1.,n.y*.55));
        c+=mix(vec3(9.,4.6,1.6),vec3(1.3,1.9,3.2),night)*pow(max(dot(ng,hv),0.),mix(420.,70.,far))*mix(1.,.16,far);c+=mix(vec3(1.4,.7,.25),vec3(.35,.55,1.),night)*pow(max(dot(nn,hv),0.),60.)*.45;
        fo*=.55+.45*vn(p*9.);c=mix(c,mix(vec3(1.05,.92,.82),vec3(.16,.42,.55),night),clamp(fo,0.,.85));
        float fg=1.-exp(-pow(.0036*dist,1.45));float fs=pow(max(dot(-V,sun),0.),5.);c=mix(c,color+mix(vec3(1.,.42,.12),vec3(.18,.30,.6),night)*fs*.6,fg*.92);
        gl_FragColor=vec4(c,1.);}` }
  });
  w3.rotation.x = -Math.PI / 2; w3.position.set(0, 0, -90); w3.material.uniforms.nt.value = nt; w3.material.uniforms.time = U.time; w3.material.uniforms.night = U.night; w3.material.extensions = {};
  w3.renderOrder = 5; w3.reflect = w3.onBeforeRender; w3.onBeforeRender = () => { }; return w3; // reflection is rendered explicitly, before the main pass
}

/* ---------- flames: camera-facing instanced quads ---------- */
export class Flames {
  constructor(scene, max = 900, cool = false) {
    const q = new THREE.PlaneGeometry(1, 1.0).translate(0, .42, 0), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv;
    this.p = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.k = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2); this.p.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('ip', this.p); g.setAttribute('ik', this.k); g.instanceCount = 0; this.g = g; this.max = max;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { time: U.time }, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 ip;attribute vec2 ik;uniform float time;varying vec2 u;varying float s,big;void main(){u=uv;s=ik.x;big=ip.w;vec3 P=ip.xyz;if(ik.y>.5){P.x=mod(P.x+time*.35+160.,320.)-160.;P.y+=sin(time*1.4+P.x)*.03;}vec3 f=cameraPosition-P;vec2 r=normalize(vec2(f.z,-f.x)+1e-4);vec3 w=P+vec3(r.x,0.,r.y)*position.x*ip.w+vec3(0.,position.y*ip.w*1.55,0.);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);if(ip.w<.01)gl_Position=vec4(2.,2.,2.,1.);}`,
      fragmentShader: `varying vec2 u;varying float s,big;uniform float time;${NOISE}
      void main(){vec2 p=vec2(u.x*2.-1.,u.y);float t=time*(big<.6?1.3:2.1)+s*17.;p.y=clamp(p.y,0.,1.);float n=fbm3(vec2(p.x*1.7+s*9.,p.y*2.1-t*1.25)),n2=fbm3(vec2(p.x*3.6-s,p.y*4.-t*2.3));
        p.x+=(n-.5)*p.y*1.35;float w=.62*(1.-pow(p.y,1.25))*smoothstep(-.02,.16,p.y);float d=w-abs(p.x)-(n2-.4)*.36*(p.y+.15);
        float a=smoothstep(0.,.20,d);float core=smoothstep(.10,.44,d);
        vec3 c=mix(vec3(1.7,.20,.015),vec3(3.0,1.05,.10),smoothstep(0.,.26,d));c=mix(c,vec3(4.2,2.7,.95),core);
        a*=smoothstep(1.,.7,u.y);float gl=exp(-dot(vec2(u.x-.5,(u.y-.33)*1.1),vec2(u.x-.5,(u.y-.33)*1.1))*26.);
        c=c*a+vec3(1.,.36,.06)*max(gl-.13,0.)*.30;gl_FragColor=vec4(${cool ? 'c.bgr*vec3(.55,.85,.75)+vec3(0.,c.r*.16,0.)' : 'c'},1.);}` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh); this.n = 0;
  }
  add(x, y, z, size, drift = 0) { const i = this.n++; if (i >= this.max) return i; this.p.setXYZW(i, x, y, z, size); this.k.setXY(i, Math.random(), drift); this.g.instanceCount = this.n; this.p.needsUpdate = this.k.needsUpdate = true; return i; }
  set(i, x, y, z, size) { this.p.setXYZW(i, x, y, z, size); this.p.needsUpdate = true; }
}

/* ---------- powder / splash / sparks: GPU-integrated particle ring buffer ---------- */
export class Puffs {
  constructor(scene, max, additive) {
    const g = new THREE.BufferGeometry(); this.max = max; this.i = 0; this.lo = max; this.hi = -1;
    this.a = { position: 3, vel: 4, col: 3, dat: 4 }; for (const k in this.a) { const at = new THREE.BufferAttribute(new Float32Array(max * this.a[k]), this.a[k]); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, at); this.a[k] = at; }
    for (let i = 0; i < max; i++) this.a.dat.setX(i, -99);
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { time: U.time, night: U.night, px: { value: 800 } },
      // dat: birth, life, size, drag ; vel.w: gravity
      vertexShader: `attribute vec4 vel,dat;attribute vec3 col;uniform float time,px;varying vec4 c;varying float r;void main(){float a=time-dat.x,l=a/dat.y;c=vec4(col,1.);r=fract(dat.x*91.7+position.x*3.);if(l<0.||l>1.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;return;}float e=(1.-exp(-dat.w*a))/dat.w;vec3 p=position+vel.xyz*e;p.y+=.5*vel.w*a*a;c.a=smoothstep(0.,.05,l)*pow(max(1.-l,0.),1.25);vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(dat.z*(${additive ? '1.-.5*l' : '.45+1.5*sqrt(l)'})*px/-m.z,300.);}`,
      fragmentShader: `varying vec4 c;varying float r;uniform float night;${NOISE}void main(){vec2 p=gl_PointCoord-.5;float d=length(p)*2.;${additive ? 'float a=pow(max(1.-d,0.),2.)*c.a;gl_FragColor=vec4(c.rgb*a*3.,a);' : 'float n=fbm3(gl_PointCoord*3.2+r*40.);float a=smoothstep(1.,.15,d+n*.75-.28)*c.a*.62;if(a<.004)discard;gl_FragColor=vec4(c.rgb*(.62+.75*n+ (.5-gl_PointCoord.y)*.45)*(1.-night*.5),a);'}}` });
    this.pts = new THREE.Points(g, this.m); this.pts.frustumCulled = false; this.pts.renderOrder = 6; this.pts.layers.set(1); scene.add(this.pts);
  }
  emit(x, y, z, vx, vy, vz, col, size, life, drag = 2, grav = -1) { const i = this.i; this.i = (i + 1) % this.max; const a = this.a; a.position.setXYZ(i, x, y, z); a.vel.setXYZW(i, vx, vy, vz, grav); a.col.setXYZ(i, col.r, col.g, col.b); a.dat.setXYZW(i, U.time.value, life, size, drag); if (i < this.lo) this.lo = i; if (i > this.hi) this.hi = i; }
  flush() { if (this.hi < 0) return; for (const k in this.a) { const t = this.a[k]; t.addUpdateRange(this.lo * t.itemSize, (this.hi - this.lo + 1) * t.itemSize); t.needsUpdate = true; } this.lo = this.max; this.hi = -1; } // upload only what changed
}
const HC = HOLI.map(C), WHITE = C('#fff2e4'), GOLD = C('#ffb04a');
export class FX {
  constructor(scene) { this.flames = new Flames(scene); this.dust = new Puffs(scene, 3200, false); this.spark = new Puffs(scene, 1600, true); }
  holi(x, y, z, n = 40, pow = 6, ci = -1, size = 1.5, up = 1) { const c0 = ci < 0 ? Math.random() * HC.length | 0 : ci; for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = Math.random() * pow, c = HC[(c0 + (Math.random() < .2 ? 1 : 0)) % HC.length]; this.dust.emit(x, y, z, Math.cos(a) * r, (Math.random() * .9 + .1) * pow * up, Math.sin(a) * r, c, size * (.5 + Math.random()), 1.4 + Math.random() * 2, 2.6, -.8); } return c0; }
  splash(x, z, p = 1) { for (let i = 0; i < 46 * p; i++) { const a = Math.random() * 6.283, r = (.6 + Math.random() * 2.6) * p; this.dust.emit(x, .05, z, Math.cos(a) * r, 3 + Math.random() * 6 * p, Math.sin(a) * r, WHITE, .2 + Math.random() * .4, .6 + Math.random() * .7, .6, -15); } }
  sparks(x, y, z, n = 20, p = 4, c = GOLD, life = 1) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, b = Math.random() * 2 - 1, r = Math.random() * p, q = Math.sqrt(1 - b * b); this.spark.emit(x, y, z, Math.cos(a) * r * q, b * r + p * .4, Math.sin(a) * r * q, c, .16 + Math.random() * .22, life * (.5 + Math.random()), 1.6, -5); } }
  firework(x, y, z) { const c = HC[Math.random() * HC.length | 0]; for (let i = 0; i < 110; i++) { const a = Math.random() * 6.283, b = Math.random() * 2 - 1, q = Math.sqrt(1 - b * b), r = 15 + Math.random() * 3; this.spark.emit(x, y, z, Math.cos(a) * r * q, b * r, Math.sin(a) * r * q, i % 5 ? c : GOLD, 1.1, 1.4 + Math.random() * .9, 1.5, -3); } }
}

/* ---------- cloth & crowd vertex animation ---------- */
export function waveCloth(mat, amp = .3) { const m = mat.clone(); m.onBeforeCompile = s => { s.uniforms.time = U.time; s.vertexShader = 'uniform float time;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed=position;
  #ifdef USE_INSTANCING
  float ph=instanceMatrix[3].x*.7+instanceMatrix[3].z*1.3;
  #else
  float ph=0.;
  #endif
  float fw=uv.x;transformed.z+=(sin(uv.x*6.5-time*6.+ph)*.6+sin(uv.x*11.-time*9.3+ph*2.)*.25)*fw*float(${amp});transformed.y+=sin(uv.x*5.-time*4.5+ph)*fw*float(${amp * .35});`); }; m.customProgramCacheKey = () => 'cloth' + amp; return m; }
export function crowdMat() { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }); m.onBeforeCompile = s => { s.uniforms.time = U.time; s.vertexShader = 'uniform float time;attribute float aMask;\n' + s.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>
  #ifdef USE_INSTANCING_COLOR
  vColor.xyz=mix(color.xyz,color.xyz*instanceColor.xyz,aMask);
  #endif`).replace('#include <begin_vertex>', `vec3 transformed=position;float ph=instanceMatrix[3].x*3.7+instanceMatrix[3].z*5.1;float sp=2.+fract(ph)*3.;transformed.y+=abs(sin(time*sp+ph))*.07*fract(ph*3.3);transformed.x+=sin(time*sp*.5+ph)*position.y*.045;transformed.z+=cos(time*sp*.7+ph)*position.y*.03;if(abs(position.x)>.24)transformed.y+=sin(time*sp*1.6+ph)*.14*step(1.,position.y);`); }; return m; }

/* ---------- post: bloom pyramid + quarter-res light shafts ---------- */
const PV = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', pm = (uniforms, fragmentShader, o) => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms, vertexShader: PV, fragmentShader, depthTest: false, depthWrite: false, ...o }));
export class Post {
  constructor(renderer) { this.r = renderer; const t = () => ({ t: { value: null }, px: { value: new THREE.Vector2() } });
    // threshold with a soft knee; weighting by brightness stops single hot pixels from sparkling
    this.pre = pm(t(), `uniform sampler2D t;uniform vec2 px;varying vec2 u;vec4 s(vec2 o){vec3 c=min(max(texture2D(t,u+o*px).rgb,0.),vec3(40.));float l=dot(c,vec3(.2126,.7152,.0722)),w=1./(1.+l);return vec4(c*smoothstep(.95,1.4,l)*w,w);}void main(){vec4 a=s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.));gl_FragColor=vec4(a.rgb/a.a,1.);}`);
    this.down = pm(t(), `uniform sampler2D t;uniform vec2 px;varying vec2 u;void main(){vec3 c=texture2D(t,u).rgb*4.;c+=texture2D(t,u+px*vec2(-1.,-1.)).rgb+texture2D(t,u+px*vec2(1.,-1.)).rgb+texture2D(t,u+px*vec2(-1.,1.)).rgb+texture2D(t,u+px*vec2(1.,1.)).rgb;gl_FragColor=vec4(c/8.,1.);}`);
    this.up = pm(t(), `uniform sampler2D t;uniform vec2 px;varying vec2 u;void main(){vec3 c=(texture2D(t,u+px*vec2(-.5,-.5)).rgb+texture2D(t,u+px*vec2(.5,-.5)).rgb+texture2D(t,u+px*vec2(-.5,.5)).rgb+texture2D(t,u+px*vec2(.5,.5)).rgb)*2.;c+=texture2D(t,u+vec2(-px.x,0.)).rgb+texture2D(t,u+vec2(px.x,0.)).rgb+texture2D(t,u+vec2(0.,-px.y)).rgb+texture2D(t,u+vec2(0.,px.y)).rgb;gl_FragColor=vec4(c/12.,1.);}`, { transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    this.ray = pm({ t: { value: null }, sunA: { value: new THREE.Vector3() }, sunB: { value: new THREE.Vector3() }, split: { value: 0 } }, `uniform sampler2D t;uniform vec3 sunA,sunB;uniform float split;varying vec2 u;void main(){bool R=split>.5&&u.x>.5;vec3 s=R?sunB:sunA;vec3 g=vec3(0.);if(s.z>.01){vec2 d=(s.xy-u)/14.*.8,q=u+d*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));float w=1.;for(int i=0;i<14;i++){vec2 qq=clamp(q,.001,.999);if(split>.5)qq.x=R?max(qq.x,.502):min(qq.x,.498);g+=min(texture2D(t,qq).rgb,vec3(12.))*w;q+=d;w*=.905;}g=min(g*.011,vec3(.32))*s.z;}gl_FragColor=vec4(g,1.);}`);
    this.m = []; const o = { type: THREE.HalfFloatType, depthBuffer: false }; for (let i = 0; i < 6; i++) this.m.push(new THREE.WebGLRenderTarget(4, 4, o)); this.rays = new THREE.WebGLRenderTarget(4, 4, o); }
  setSize(w, h) { this.m.forEach((t, i) => t.setSize(Math.max(2, w >> i + 1), Math.max(2, h >> i + 1))); this.rays.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2)); }
  pass(q, src, dst) { const v = q.material.uniforms; v.t.value = src.texture; v.px?.value.set(1 / src.width, 1 / src.height); this.r.setRenderTarget(dst); q.render(this.r); }
  render(rt, gu) { const m = this.m, ac = this.r.autoClear; this.r.autoClear = false; this.pass(this.pre, rt, m[0]); for (let i = 1; i < m.length; i++) this.pass(this.down, m[i - 1], m[i]);
    const s = this.ray.material.uniforms; s.sunA.value.copy(gu.sunA.value); s.sunB.value.copy(gu.sunB.value); s.split.value = gu.split.value; const on = gu.sunA.value.z > .01 || (gu.split.value && gu.sunB.value.z > .01); if (on) this.pass(this.ray, m[1], this.rays); gu.ray.value = on ? 1 : 0;
    for (let i = m.length - 1; i > 0; i--) this.pass(this.up, m[i], m[i - 1]); gu.tBloom.value = m[0].texture; gu.tRay.value = this.rays.texture; gu.tDiffuse.value = rt.texture; this.r.autoClear = ac; }
}

/* ---------- final grade: light shafts, tone map, colour, vignette ---------- */
export const GradeShader = {
  uniforms: { tDiffuse: { value: null }, tBloom: { value: null }, tRay: { value: null }, bloom: { value: .2 }, sunA: { value: new THREE.Vector3() }, sunB: { value: new THREE.Vector3() }, split: { value: 0 }, flash: { value: new THREE.Vector4() }, heat: { value: new THREE.Vector2() }, time: U.time, night: U.night, ray: { value: 1 } },
  vertexShader: `varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader: `uniform sampler2D tDiffuse,tBloom,tRay;uniform float bloom;uniform float split,time,ray,night;uniform vec4 flash;uniform vec2 heat;varying vec2 u;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
  vec3 aces(vec3 v){v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081;v=a/b;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.);}
  void main(){bool R=split>.5&&u.x>.5;vec2 uv=u;vec2 l=split>.5?vec2(fract(u.x*2.),u.y):u;float ht=R?heat.y:heat.x;
    uv+=vec2(sin(u.y*40.+time*9.),cos(u.x*36.+time*8.))*.0016*ht;
    vec3 c=min(max(texture2D(tDiffuse,uv).rgb,0.),vec3(60.))+max(texture2D(tBloom,uv).rgb,0.)*bloom;
    if(ray>.5)c+=texture2D(tRay,u).rgb*mix(vec3(1.,.72,.45),vec3(.5,.75,1.2),night);
    c=aces(max(c*1.12-.018,0.));
    float L=dot(c,vec3(.3,.59,.11));c=mix(vec3(L),c,1.2);c=mix(c,c*c*(3.-2.*c),.5);c+=vec3(.010,.0,.018)*(1.-L);
    vec2 v=l-.5;c*=1.-dot(v,v)*.62;c=mix(c,c*vec3(1.25,.72,.5),ht*smoothstep(.25,.75,length(v)));
    c=mix(c,flash.rgb,flash.a);
    if(split>.5)c*=smoothstep(.0,.0012,abs(u.x-.5)-.001);
    c=mix(c*12.92,1.055*pow(max(c,0.),vec3(.41666))-.055,step(.0031308,c));c+=(h(u)-.5)/200.;gl_FragColor=vec4(c,1.);}` };
