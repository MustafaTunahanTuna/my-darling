import * as THREE from 'three';
import {
  petalGeometry, placePetal, merge, prep, tube, colorize, hexToRgb, lerp, rng, GOLDEN,
} from './geom.js';

// ---------- Malzemeler (paylaşımlı) ----------
const matCache = new Map();
function cached(key, make) {
  if (!matCache.has(key)) {
    const m = make();
    m.userData.shared = true;
    matCache.set(key, m);
  }
  return matCache.get(key);
}

export function plantMat() {
  return cached('plant', () => new THREE.MeshStandardMaterial({
    color: 0xffffff, vertexColors: true, roughness: 0.72, metalness: 0, side: THREE.DoubleSide,
  }));
}

export function petalMat(hex, { sheen = 1, rough = 0.52, sheenTint = null } = {}) {
  return cached(`petal:${hex}:${sheen}:${rough}`, () => {
    const c = new THREE.Color(hex);
    const sh = sheenTint ? new THREE.Color(sheenTint) : c.clone().lerp(new THREE.Color(0xffffff), 0.55);
    return new THREE.MeshPhysicalMaterial({
      color: c, vertexColors: true, roughness: rough, metalness: 0,
      sheen, sheenColor: sh, sheenRoughness: 0.45, side: THREE.DoubleSide,
    });
  });
}

function tint(geo, rgb) {
  const c = geo.attributes.color;
  for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * rgb[0], c.getY(i) * rgb[1], c.getZ(i) * rgb[2]);
  return geo;
}

const GREEN = hexToRgb('#4e6d3b');
const DARK_GREEN = hexToRgb('#3c5a2e');

// ---------- Geometri önbelleği: her tür bir kez üretilir, tüm örnekler paylaşır ----------
const geoCache = new Map();
function geo(key, make) {
  if (!geoCache.has(key)) {
    const g = make();
    g.userData.shared = true;
    geoCache.set(key, g);
  }
  return geoCache.get(key);
}

function sepals(n, len, wid, lean, y = 0, r = 0.01) {
  const list = [];
  for (let i = 0; i < n; i++) {
    const g = petalGeometry({
      len, wid, cup: 0.4, curl: 0.5, peak: 0.8, roundness: 1, baseW: 0.3, segU: 3, segV: 5, shade: [0.8, 1.05],
    });
    tint(g, DARK_GREEN);
    placePetal(g, { angle: (i / n) * Math.PI * 2 + 0.3, lean, r, y });
    list.push(g);
  }
  return list;
}

// ----- Gül: altın açıyla spiral dizilmiş, içte sıkı, dışta açılıp uçları kıvrılan katmanlar
function roseGeometry() {
  return geo('rose', () => {
    const list = [];
    const n = 26;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const te = Math.pow(t, 0.85);
      const g = petalGeometry({
        len: lerp(0.07, 0.185, te),
        wid: lerp(0.075, 0.215, te),
        cup: lerp(1.15, 0.55, t),
        curl: lerp(-0.7, 0.25, Math.pow(t, 0.8)),
        tipCurl: lerp(0.0, 1.0, Math.pow(t, 1.6)),
        edgeRoll: lerp(0.1, 1.1, t),
        peak: 1.55, roundness: 0.5, baseW: 0.22, segU: 8, segV: 9,
        shade: [lerp(0.5, 0.68, t), lerp(0.86, 1.0, t)],
      });
      placePetal(g, {
        angle: i * GOLDEN,
        lean: lerp(0.05, 1.2, Math.pow(t, 1.35)),
        r: lerp(0.006, 0.034, t),
        y: lerp(0.04, 0.0, t),
      });
      list.push(g);
    }
    return merge(list);
  });
}

function roseCalyx() {
  return geo('roseCalyx', () => {
    const rec = new THREE.SphereGeometry(0.032, 12, 8);
    rec.scale(1, 0.9, 1);
    rec.translate(0, 0.0, 0);
    prep(rec, GREEN);
    return merge([rec, ...sepals(5, 0.085, 0.032, 1.9, 0.0, 0.02)]);
  });
}

// ----- Lale: iki halka halinde 6 kupa yaprak, uçları içe kapanır
function tulipGeometry() {
  return geo('tulip', () => {
    const list = [];
    for (let k = 0; k < 6; k++) {
      const inner = k % 2 === 0;
      const g = petalGeometry({
        len: inner ? 0.25 : 0.265, wid: inner ? 0.17 : 0.19, cup: 0.95,
        curl: -0.42, tipCurl: 0.22, peak: 1.25, roundness: 0.62, baseW: 0.3,
        segU: 9, segV: 11, shade: [0.62, 1.0],
      });
      placePetal(g, { angle: (k * Math.PI) / 3, lean: inner ? 0.1 : 0.2, r: inner ? 0.018 : 0.034, y: inner ? 0.006 : 0 });
      list.push(g);
    }
    return merge(list);
  });
}

function tulipBase() {
  return geo('tulipBase', () => {
    const g = new THREE.SphereGeometry(0.028, 10, 6);
    g.scale(1, 1.1, 1);
    return merge([prep(g, GREEN)]);
  });
}

// ----- Papatya: ince uzun beyaz yapraklar + kabarık sarı merkez
function daisyPetals() {
  return geo('daisyPetals', () => {
    const list = [];
    const n = 22;
    const r = rng(7);
    for (let i = 0; i < n; i++) {
      const g = petalGeometry({
        len: 0.12 + r() * 0.02, wid: 0.032, cup: 0.3, curl: 0.3, tipCurl: 0.2,
        peak: 1, roundness: 0.22, baseW: 0.35, segU: 3, segV: 6, shade: [0.82, 1.0], notch: 0.05,
      });
      placePetal(g, { angle: (i / n) * Math.PI * 2 + r() * 0.08, lean: 1.28 + (i % 2) * 0.12, r: 0.028, y: 0.004 });
      list.push(g);
    }
    return merge(list);
  });
}

function daisyCenter() {
  return geo('daisyCenter', () => {
    const c = new THREE.IcosahedronGeometry(0.036, 3);
    const p = c.attributes.position;
    const cols = new Float32Array(p.count * 3);
    const yellow = hexToRgb('#e8ad1c');
    const deep = hexToRgb('#b9770f');
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const bump = 1 + 0.06 * Math.sin(v.x * 260) * Math.sin(v.z * 260);
      v.multiplyScalar(bump);
      v.y *= 0.5;
      p.setXYZ(i, v.x, v.y + 0.012, v.z);
      const t = Math.max(0, v.y / 0.018);
      cols[i * 3] = lerp(deep[0], yellow[0], t);
      cols[i * 3 + 1] = lerp(deep[1], yellow[1], t);
      cols[i * 3 + 2] = lerp(deep[2], yellow[2], t);
    }
    c.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    c.computeVertexNormals();
    return merge([prep(c), ...sepals(10, 0.04, 0.018, 1.7, -0.004, 0.02)]);
  });
}

// ----- Ayçiçeği: iki halka sivri sarı yaprak + Fibonacci çekirdekli kahverengi disk
function sunflowerPetals() {
  return geo('sunPetals', () => {
    const list = [];
    const r = rng(11);
    for (let ring = 0; ring < 2; ring++) {
      const n = 19;
      for (let i = 0; i < n; i++) {
        const g = petalGeometry({
          len: 0.15 + r() * 0.025 - ring * 0.01, wid: 0.06, cup: 0.4, curl: 0.25 + r() * 0.2, tipCurl: 0.15,
          peak: 0.9, roundness: 0.95, baseW: 0.3, segU: 5, segV: 7, shade: [0.78, 1.0], tint: '#d9821a',
          wave: 0.12, waveSeed: r() * 6,
        });
        placePetal(g, {
          angle: ((i + ring * 0.5) / n) * Math.PI * 2 + r() * 0.05,
          lean: ring ? 1.3 : 1.45, r: 0.095, y: ring ? 0.008 : 0, roll: (r() - 0.5) * 0.3,
        });
        list.push(g);
      }
    }
    return merge(list);
  });
}

let sunTex = null;
function sunflowerTexture() {
  if (sunTex) return sunTex;
  const S = 512;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, '#5b4a1a');
  g.addColorStop(0.18, '#3d2a10');
  g.addColorStop(0.8, '#2b1a0b');
  g.addColorStop(1, '#4a2c12');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const N = 900;
  for (let k = 1; k < N; k++) {
    const rr = Math.sqrt(k / N) * (S / 2) * 0.97;
    const a = k * GOLDEN;
    const x = S / 2 + Math.cos(a) * rr;
    const y = S / 2 + Math.sin(a) * rr;
    const s = 2.2 + (rr / (S / 2)) * 4.2;
    const l = 14 + Math.random() * 14 + (rr < S * 0.1 ? 12 : 0);
    ctx.fillStyle = `hsl(${28 + Math.random() * 10}, 55%, ${l}%)`;
    ctx.beginPath();
    ctx.ellipse(x, y, s, s * 0.8, a, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,220,150,0.08)';
    ctx.beginPath();
    ctx.arc(x - s * 0.25, y - s * 0.25, s * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  sunTex = new THREE.CanvasTexture(cv);
  sunTex.colorSpace = THREE.SRGBColorSpace;
  sunTex.anisotropy = 4;
  return sunTex;
}

function sunflowerDisc() {
  return geo('sunDisc', () => {
    const R = 0.108;
    const g = new THREE.CircleGeometry(R, 48);
    // halka bölmeleri ekleyerek kubbe ver
    const ring = new THREE.RingGeometry(0.0001, R, 48, 10);
    const p = ring.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      const rr = Math.sqrt(x * x + y * y) / R;
      p.setZ(i, 0.022 * (1 - rr * rr) + 0.004);
    }
    g.dispose();
    ring.rotateX(-Math.PI / 2);
    ring.computeVertexNormals();
    return prep(ring);
  });
}

function sunflowerMat() {
  return cached('sunDisc', () => {
    const t = sunflowerTexture();
    return new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 2.5, roughness: 0.9, side: THREE.DoubleSide });
  });
}

function sunflowerBack() {
  return geo('sunBack', () => {
    const b = new THREE.SphereGeometry(0.1, 20, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    b.scale(1, 0.32, 1);
    prep(b, GREEN);
    return merge([b, ...sepals(14, 0.06, 0.03, 1.75, -0.02, 0.08)]);
  });
}

// ----- Lavanta: sap üzerinde halkalar halinde küçük mor tomurcuklar
function lavenderGeometry(variant = 0) {
  return geo(`lavender${variant}`, () => {
    const r = rng(31 + variant * 17);
    const list = [];
    const whorls = 12 + variant;
    const len = 0.36 + variant * 0.03;
    const stemTop = new THREE.Vector3(0, len, 0);
    list.push(tube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.003, len * 0.5, 0), stemTop], 0.006, { segs: 6, radial: 4, color: GREEN }));
    const dark = hexToRgb('#4f3478');
    const light = hexToRgb('#a68bd2');
    const bud = new THREE.SphereGeometry(1, 6, 4);
    for (let j = 0; j < whorls; j++) {
      const t = j / (whorls - 1);
      const y = 0.03 + t * (len - 0.03);
      const per = j > whorls - 3 ? 3 : 6;
      const ringR = 0.016 * (1 - t * 0.55);
      const size = 1 - t * 0.45;
      for (let k = 0; k < per; k++) {
        const a = (k / per) * Math.PI * 2 + j * 0.5 + r() * 0.3;
        const g = bud.clone();
        g.scale(0.0095 * size, 0.017 * size, 0.0095 * size);
        g.rotateZ(-0.5 - r() * 0.2);
        g.rotateY(a + Math.PI / 2);
        g.translate(Math.cos(a) * ringR, y + r() * 0.008, -Math.sin(a) * ringR);
        const c = [lerp(dark[0], light[0], t * 0.8 + r() * 0.2), lerp(dark[1], light[1], t * 0.8 + r() * 0.2), lerp(dark[2], light[2], t * 0.8 + r() * 0.2)];
        list.push(colorize(prep(g), c));
      }
    }
    bud.dispose();
    return merge(list);
  });
}

// ----- Okaliptüs: kırmızımsı sap, çift çift yuvarlak gümüşi yapraklar
function eucalyptusGeometry(variant = 0) {
  return geo(`euc${variant}`, () => {
    const r = rng(53 + variant * 29);
    const L = 0.62 + variant * 0.06;
    const bend = (variant % 2 ? 1 : -1) * 0.1;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(bend * 0.4, L * 0.4, 0.02),
      new THREE.Vector3(bend, L * 0.75, -0.02), new THREE.Vector3(bend * 1.4, L, 0.0),
    ]);
    const list = [tube(curve.points, 0.006, { segs: 18, radial: 4, color: hexToRgb('#6d5a48'), taper: 0.6 })];
    const leafRgb = hexToRgb('#8ea89c');
    const leafRgb2 = hexToRgb('#6f8f84');
    const tan = new THREE.Vector3();
    const p = new THREE.Vector3();
    let pair = 0;
    for (let t = 0.12; t <= 1.0; t += 0.085) {
      curve.getPointAt(Math.min(t, 1), p);
      curve.getTangentAt(Math.min(t, 0.999), tan);
      const s = lerp(1.15, 0.5, t);
      const base = pair % 2 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
      for (let side = -1; side <= 1; side += 2) {
        const sideV = base.clone().multiplyScalar(side);
        sideV.sub(tan.clone().multiplyScalar(sideV.dot(tan))).normalize();
        const dir = sideV.clone().multiplyScalar(0.8).addScaledVector(tan, 0.6).normalize();
        const zAx = tan.clone().sub(dir.clone().multiplyScalar(tan.dot(dir))).normalize();
        const xAx = new THREE.Vector3().crossVectors(dir, zAx).normalize();
        const m = new THREE.Matrix4().makeBasis(xAx, dir, zAx).setPosition(p);
        const g = petalGeometry({
          len: 0.085 * s, wid: 0.08 * s, cup: 0.18, curl: 0.2, peak: 1.0, roundness: 0.6, baseW: 0.12,
          segU: 5, segV: 5, shade: [0.85, 1.05],
        });
        tint(g, r() > 0.5 ? leafRgb : leafRgb2);
        g.applyMatrix4(m);
        list.push(g);
      }
      pair++;
    }
    return merge(list);
  });
}

// ----- Cipso: dallanan ince saplar + yüzlerce minik beyaz çiçek (InstancedMesh)
const gypDotGeo = () => geo('gypDot', () => prep(new THREE.IcosahedronGeometry(0.0115, 1)));
const gypMat = () => cached('gypMat', () => new THREE.MeshStandardMaterial({ color: '#fbf7f0', roughness: 0.6, emissive: '#3a3530', emissiveIntensity: 0.25 }));

export function buildGyp(seed) {
  const r = rng(seed);
  const group = new THREE.Group();
  const stems = [];
  const dots = [];
  const mainTop = new THREE.Vector3((r() - 0.5) * 0.05, 0.2, (r() - 0.5) * 0.05);
  stems.push(tube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.1, 0), mainTop], 0.004, { segs: 6, radial: 3, color: hexToRgb('#7d9566') }));
  const branches = 7 + Math.floor(r() * 4);
  for (let b = 0; b < branches; b++) {
    const a = r() * Math.PI * 2;
    const len = 0.08 + r() * 0.1;
    const from = mainTop.clone().multiplyScalar(0.5 + r() * 0.5);
    const tip = from.clone().add(new THREE.Vector3(Math.cos(a) * len * 0.8, len * (0.4 + r() * 0.6), Math.sin(a) * len * 0.8));
    stems.push(tube([from, from.clone().lerp(tip, 0.5).add(new THREE.Vector3(0, 0.01, 0)), tip], 0.0025, { segs: 4, radial: 3, color: hexToRgb('#8aa070') }));
    const cluster = 6 + Math.floor(r() * 6);
    for (let k = 0; k < cluster; k++) {
      const d = new THREE.Vector3(r() - 0.5, r() * 0.7, r() - 0.5).normalize().multiplyScalar(0.012 + r() * 0.03);
      dots.push(tip.clone().add(d));
    }
  }
  const stemMesh = new THREE.Mesh(merge(stems), plantMat());
  group.add(stemMesh);
  const inst = new THREE.InstancedMesh(gypDotGeo(), gypMat(), dots.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  dots.forEach((p, i) => {
    const s = 0.75 + r() * 0.5;
    sc.set(s, s * 0.85, s);
    q.setFromEuler(new THREE.Euler(r() * 3, r() * 3, 0));
    m.compose(p, q, sc);
    inst.setMatrixAt(i, m);
  });
  inst.castShadow = true;
  inst.receiveShadow = false;
  group.add(inst);
  return group;
}

// ----- Lilyum: 6 uzun, sivri, geriye kıvrılan yaprak + belirgin stamenler
const lilyTex = new Map();
function lilyTexture(c) {
  if (lilyTex.has(c.id)) return lilyTex.get(c.id);
  const W = 128, H = 256;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  // canvas üstü = yaprak ucu (v=1), altı = taban (v=0)
  const g = ctx.createLinearGradient(0, H, 0, 0);
  g.addColorStop(0, c.heart);
  g.addColorStop(c.id === 'white' ? 0.22 : 0.4, c.id === 'pink' ? c.heart : c.petal);
  g.addColorStop(1, c.petal);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  if (c.id === 'pink') {
    // Stargazer: kenarlar açık pembe-beyaz, ortası koyu pembe
    const edge = ctx.createLinearGradient(0, 0, W, 0);
    edge.addColorStop(0, 'rgba(255,240,244,0.9)');
    edge.addColorStop(0.22, 'rgba(255,240,244,0)');
    edge.addColorStop(0.78, 'rgba(255,240,244,0)');
    edge.addColorStop(1, 'rgba(255,240,244,0.9)');
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, W, H);
  }
  // orta damar
  const mid = ctx.createLinearGradient(W / 2 - 8, 0, W / 2 + 8, 0);
  const vein = c.id === 'white' ? 'rgba(214,226,170,0.85)' : 'rgba(255,255,255,0.35)';
  mid.addColorStop(0, 'rgba(0,0,0,0)');
  mid.addColorStop(0.5, vein);
  mid.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = mid;
  ctx.fillRect(W / 2 - 8, H * 0.15, 16, H * 0.85);
  // benekler
  if (c.spot) {
    const r = rng(c.id.length * 77);
    for (let k = 0; k < 46; k++) {
      const v = 0.15 + r() * 0.45;
      const x = W / 2 + (r() - 0.5) * W * 0.55 * (1 - v * 0.4);
      const y = H * (1 - v);
      ctx.fillStyle = c.spot;
      ctx.globalAlpha = 0.55 + r() * 0.4;
      ctx.beginPath();
      ctx.ellipse(x, y, 1.6 + r() * 2.4, 2 + r() * 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  lilyTex.set(c.id, t);
  return t;
}

function lilyPetalMat(c) {
  return cached(`lily:${c.id}`, () => new THREE.MeshPhysicalMaterial({
    map: lilyTexture(c), roughness: 0.42, sheen: 0.7, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.4,
    side: THREE.DoubleSide,
  }));
}

function lilyPetals() {
  return geo('lilyPetals', () => {
    const list = [];
    for (let k = 0; k < 6; k++) {
      const inner = k % 2 === 1;
      const g = petalGeometry({
        len: inner ? 0.26 : 0.28, wid: inner ? 0.108 : 0.09, cup: 0.32, fold: -0.18,
        curl: 0.55, tipCurl: 1.6, edgeRoll: 0.35, peak: 0.85, roundness: 0.85, baseW: 0.28,
        segU: 6, segV: 12, shade: [1, 1], wave: inner ? 0.12 : 0.06, waveSeed: k,
      });
      placePetal(g, { angle: (k * Math.PI) / 3, lean: inner ? 0.42 : 0.5, r: 0.012, y: inner ? 0.004 : 0 });
      list.push(g);
    }
    return merge(list);
  });
}

function lilyStamens() {
  return geo('lilyStamens', () => {
    const list = [];
    const fil = hexToRgb('#d4dca3');
    const anther = hexToRgb('#8d3a12');
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.5;
      const out = 0.065 + (k % 2) * 0.01;
      const top = new THREE.Vector3(Math.cos(a) * out, 0.19 + (k % 3) * 0.01, Math.sin(a) * out);
      list.push(tube([new THREE.Vector3(Math.cos(a) * 0.006, 0.0, Math.sin(a) * 0.006), new THREE.Vector3(Math.cos(a) * out * 0.4, 0.1, Math.sin(a) * out * 0.4), top], 0.0022, { segs: 8, radial: 3, color: fil }));
      const an = new THREE.SphereGeometry(1, 8, 5);
      an.scale(0.008, 0.008, 0.024);
      an.rotateY(-a);
      an.translate(top.x, top.y + 0.004, top.z);
      list.push(colorize(prep(an), anther));
    }
    // dişi organ (pistil) ve tepecik
    const pTop = new THREE.Vector3(0.014, 0.215, 0.0);
    list.push(tube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.004, 0.11, 0), pTop], 0.003, { segs: 8, radial: 4, color: hexToRgb('#b9c77d') }));
    const st = new THREE.SphereGeometry(0.009, 8, 6);
    st.translate(pTop.x, pTop.y + 0.004, pTop.z);
    list.push(colorize(prep(st), hexToRgb('#6f7f3a')));
    const base = new THREE.SphereGeometry(0.022, 10, 6);
    base.scale(1, 0.9, 1);
    list.push(prep(base, GREEN));
    return merge(list);
  });
}

// ---------- Otomatik dolgu yaprakları (seçime bağlı değil, InstancedMesh) ----------
export function fillerLeafGeometry(kind) {
  return geo(`fillLeaf:${kind}`, () => {
    if (kind === 'round') {
      return prep(petalGeometry({ len: 0.11, wid: 0.1, cup: 0.22, curl: 0.25, peak: 1.1, roundness: 0.62, baseW: 0.1, segU: 5, segV: 5, shade: [0.72, 1.05] }));
    }
    return prep(petalGeometry({ len: 0.17, wid: 0.075, cup: 0.18, fold: 0.22, curl: 0.45, tipCurl: 0.3, peak: 1.0, roundness: 0.85, baseW: 0.08, segU: 4, segV: 7, shade: [0.62, 1.05] }));
  });
}

export function fillerLeafMat() {
  return cached('fillLeaf', () => new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.58, side: THREE.DoubleSide }));
}

// ---------- Tür tanımları ----------
// footprint: kubbe üzerindeki yaklaşık kapladığı yarıçap; lift: kubbe yarıçapına ek
export const HEAD_TYPES = {
  rose: { footprint: 0.19, lift: 0 },
  tulip: { footprint: 0.14, lift: -0.04 },
  daisy: { footprint: 0.16, lift: 0.0 },
  sunflower: { footprint: 0.25, lift: 0.02 },
  lavender: { footprint: 0.09, lift: -0.2 },
  lily: { footprint: 0.27, lift: 0 },
};

/** Bir çiçek başını (sapın ucuna takılacak) üretir; yerel +Y = çiçeğin baktığı yön. */
export function buildHead(group, { roseColor, tulipColor, lilyColor, variant = 0 }) {
  const g = new THREE.Group();
  const add = (geometry, mat, cast = true) => {
    const m = new THREE.Mesh(geometry, mat);
    m.castShadow = cast;
    m.receiveShadow = true;
    g.add(m);
    return m;
  };
  switch (group) {
    case 'rose': {
      const white = roseColor === '#f4eee4';
      add(roseGeometry(), petalMat(roseColor, { sheen: 1, rough: white ? 0.6 : 0.5, sheenTint: white ? '#ffffff' : null }));
      add(roseCalyx(), plantMat());
      break;
    }
    case 'tulip':
      add(tulipGeometry(), petalMat(tulipColor, { sheen: 0.8, rough: 0.45 }));
      add(tulipBase(), plantMat(), false);
      break;
    case 'daisy':
      add(daisyPetals(), petalMat('#fbf8f1', { sheen: 0.6, rough: 0.6, sheenTint: '#ffffff' }));
      add(daisyCenter(), plantMat());
      break;
    case 'sunflower':
      add(sunflowerPetals(), petalMat('#f6bd1e', { sheen: 0.5, rough: 0.6, sheenTint: '#ffe08a' }));
      add(sunflowerDisc(), sunflowerMat());
      add(sunflowerBack(), plantMat(), false);
      break;
    case 'lavender':
      add(lavenderGeometry(variant % 3), plantMat());
      break;
    case 'lily':
      add(lilyPetals(), lilyPetalMat(lilyColor));
      add(lilyStamens(), plantMat());
      break;
    case 'eucalyptus':
      add(eucalyptusGeometry(variant % 3), plantMat());
      break;
    default:
      break;
  }
  return g;
}

export function stemMaterial() {
  return cached('stem', () => new THREE.MeshStandardMaterial({ color: '#557440', roughness: 0.6 }));
}

export function disposeCaches() {
  geoCache.forEach((g) => g.dispose());
  geoCache.clear();
}
