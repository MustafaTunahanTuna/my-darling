import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Tekrarlanabilir rastgelelik (aynı seçim => aynı buket).
export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return (s >>> 0) / 4294967296;
  };
}

export const GOLDEN = Math.PI * (3 - Math.sqrt(5));
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// Her geometriyi aynı öznitelik setine (position, normal, uv, color) getirir ki birleştirilebilsin.
export function prep(geo, color = [1, 1, 1]) {
  if (!geo.index) {
    const n = geo.attributes.position.count;
    const idx = new (n > 65535 ? Uint32Array : Uint16Array)(n);
    for (let i = 0; i < n; i++) idx[i] = i;
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
  }
  const n = geo.attributes.position.count;
  if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
  if (!geo.attributes.normal) geo.computeVertexNormals();
  if (!geo.attributes.color) {
    const c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { c[i * 3] = color[0]; c[i * 3 + 1] = color[1]; c[i * 3 + 2] = color[2]; }
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  }
  for (const k of Object.keys(geo.attributes)) {
    if (!['position', 'normal', 'uv', 'color'].includes(k)) geo.deleteAttribute(k);
  }
  geo.groups = [];
  return geo;
}

export function merge(list) {
  const g = mergeGeometries(list.map((x) => prep(x)), false);
  list.forEach((x) => x.dispose());
  return g;
}

export function hexToRgb(hex) {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
}

/**
 * Prosedürel taç yaprağı. Taban orijinde, +Y yönünde uzar, iç (çukur) yüzü +Z'ye bakar.
 *  cup     : enine çukurluk (kaşık)
 *  curl    : boyuna bükülme (pozitif => uç dışa kıvrılır, negatif => içe kapanır)
 *  tipCurl : yalnız uç bölgesinde ek kıvrım
 *  edgeRoll: kenarların uca doğru dışa kıvrılması (gül)
 *  peak    : en geniş noktanın konumu üssü, roundness: uç yuvarlaklığı, baseW: taban genişliği oranı
 *  shade   : [taban, uç] parlaklık çarpanı (vertex color)
 */
export function petalGeometry(o = {}) {
  const {
    len = 1, wid = 0.6, cup = 0.3, curl = 0, tipCurl = 0, edgeRoll = 0,
    peak = 1.4, roundness = 0.55, baseW = 0.15, segU = 6, segV = 8,
    shade = [0.75, 1], tint = null, notch = 0, wave = 0, waveSeed = 0, fold = 0,
  } = o;
  const pos = [];
  const uvs = [];
  const cols = [];
  const idx = [];
  // Omurga: yay boyunca integre edilir.
  const spine = [];
  let y = 0, z = 0;
  const steps = segV;
  for (let j = 0; j <= steps; j++) {
    const v = j / steps;
    const a = curl * v + tipCurl * v * v * v;
    spine.push({ y, z, a });
    const ds = len / steps;
    y += Math.cos(a) * ds;
    z -= Math.sin(a) * ds;
  }
  const tintRgb = tint ? hexToRgb(tint) : null;
  for (let j = 0; j <= segV; j++) {
    const v = j / segV;
    const sp = spine[j];
    let w = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(v, peak))), roundness) * (1 - baseW) + baseW * (1 - v);
    if (j === segV) w = notch ? w : 0;
    const halfW = (wid * 0.5) * w;
    const ny = Math.sin(sp.a), nz = Math.cos(sp.a);
    for (let i = 0; i <= segU; i++) {
      const u = (i / segU) * 2 - 1;
      const x = u * halfW;
      let off = cup * halfW * u * u - edgeRoll * halfW * u * u * v * v;
      if (wave) off += wave * halfW * Math.sin(u * 5.3 + waveSeed) * v;
      if (fold) off += fold * halfW * Math.abs(u);
      let yy = sp.y + ny * off;
      if (notch && j === segV) yy -= notch * len * (1 - Math.abs(u));
      pos.push(x, yy, sp.z + nz * off);
      uvs.push(u * 0.5 + 0.5, v);
      const s = lerp(shade[0], shade[1], smooth(0, 0.85, v));
      if (tintRgb) {
        const t = smooth(0.25, 0, v);
        cols.push(lerp(s, tintRgb[0], t), lerp(s, tintRgb[1], t), lerp(s, tintRgb[2], t));
      } else cols.push(s, s, s);
    }
  }
  const row = segU + 1;
  for (let j = 0; j < segV; j++) {
    for (let i = 0; i < segU; i++) {
      const a = j * row + i, b = a + 1, c = a + row, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Taç yaprağını çiçek eksenine yerleştirir: r yarıçapında, lean kadar dışa yatık, angle açısında.
export function placePetal(geo, { angle = 0, lean = 0, r = 0, y = 0, roll = 0 }) {
  const m = new THREE.Matrix4();
  const tmp = new THREE.Matrix4();
  m.makeRotationY(angle);
  m.multiply(tmp.makeTranslation(0, y, -r));
  m.multiply(tmp.makeRotationX(-lean));
  if (roll) m.multiply(tmp.makeRotationY(roll));
  // Yaprağın iç yüzü +Z'de; -r'de durduğu için merkeze bakar.
  geo.applyMatrix4(m);
  return geo;
}

// Eğri boyunca düz şerit (kurdele). widthDir(t, tangent) genişlik yönünü verir.
export function ribbonGeometry(curve, { width = 0.05, segments = 48, widthDir, notch = 0, taper = 0 }) {
  const pos = [];
  const uvs = [];
  const idx = [];
  const cols = [];
  const pts = curve.getSpacedPoints(segments);
  const tan = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    curve.getTangentAt(Math.min(t, 0.9999), tan);
    const wd = widthDir(t, tan).clone();
    wd.sub(tan.clone().multiplyScalar(wd.dot(tan))).normalize();
    const hw = width * 0.5 * (1 - taper * t);
    const p = pts[i];
    for (let k = 0; k < 3; k++) {
      const s = k - 1;
      const q = p.clone().addScaledVector(wd, s * hw);
      if (notch && i === segments && k === 1) q.addScaledVector(tan, -notch);
      pos.push(q.x, q.y, q.z);
      uvs.push(k / 2, t);
      cols.push(1, 1, 1);
    }
  }
  for (let i = 0; i < segments; i++) {
    for (let k = 0; k < 2; k++) {
      const a = i * 3 + k, b = a + 1, c = a + 3, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function tube(points, radius = 0.01, { segs = 16, radial = 5, color = [1, 1, 1], taper = 0 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points);
  const g = new THREE.TubeGeometry(curve, segs, radius, radial, false);
  if (taper) {
    // uçlara doğru incelt
    const p = g.attributes.position;
    const center = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      const ring = Math.floor(i / (radial + 1));
      const t = ring / segs;
      curve.getPointAt(t, center);
      const k = 1 - taper * t;
      p.setXYZ(i, center.x + (p.getX(i) - center.x) * k, center.y + (p.getY(i) - center.y) * k, center.z + (p.getZ(i) - center.z) * k);
    }
    g.computeVertexNormals();
  }
  return prep(g, color);
}

export function colorize(geo, rgb) {
  const n = geo.attributes.position.count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c[i * 3] = rgb[0]; c[i * 3 + 1] = rgb[1]; c[i * 3 + 2] = rgb[2]; }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return geo;
}
