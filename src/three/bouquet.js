import * as THREE from 'three';
import { FLOWERS, FLOWER_BY_ID, TULIP_COLORS, LILY_COLORS, WRAPS, RIBBONS, resolveCenter } from '../data.js';
import { HEAD_TYPES, buildHead, buildGyp, stemMaterial, fillerLeafGeometry, fillerLeafMat } from './flowers.js';
import { buildWrap } from './wrap.js';
import { rng, GOLDEN, clamp, lerp } from './geom.js';

/*
 * Yerleşim modeli
 * - Saplar bağlama noktasında (orijin) toplanır.
 * - Çiçek başları, merkezi C=(0,Cy,0) ve yarıçapı Rd olan bir kubbenin (top) üst kapağına dizilir;
 *   böylece dış halkadaki çiçekler yana, izleyiciye bakar (gerçek el buketi gibi).
 * - Başlar önce altın açıyla dağıtılır, sonra yarıçaplarına göre birbirinden itilir (relaxation).
 * - Ambalaj kağıdının ağız yüksekliği ve yarıçapı, başların gerçek konumlarından hesaplanır:
 *   hiçbir baş kağıdın içine girmez, ağız her başın en az bir yarıçap altında kalır.
 */

const STEM_BOTTOM = -1.2;
const UP = new THREE.Vector3(0, 1, 0);
const HEAD_SCALE = 1.6;
const THETA_MAX = 1.1; // kubbe kapağının açısı (dikeyden)

function hashState(s) {
  const str = JSON.stringify([s.counts, s.center, s.layout, s.tulipColor, s.lilyColor]);
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function dirFrom(theta, phi) {
  return new THREE.Vector3(Math.sin(theta) * Math.cos(phi), Math.cos(theta), Math.sin(theta) * Math.sin(phi));
}

// Sap: alttan bağlama noktasından geçip (spiral bağlama gibi çaprazlanarak) çiçek başına uzanır;
// uca yakın kıvrılıp başın baktığı yöne (normal) hizalanır.
function stemGeometry(tip, normal, r, radius) {
  const h = new THREE.Vector3(tip.x, 0, tip.z);
  const spread = h.length();
  if (spread > 1e-4) h.normalize();
  const bottom = new THREE.Vector3(-h.x * (0.04 + spread * 0.08) + (r() - 0.5) * 0.03, STEM_BOTTOM + r() * 0.06, -h.z * (0.04 + spread * 0.08) + (r() - 0.5) * 0.03);
  const knot = new THREE.Vector3((r() - 0.5) * 0.04, 0, (r() - 0.5) * 0.04);
  const bendLen = Math.min(0.16, tip.distanceTo(knot) * 0.18);
  const nearTip = tip.clone().addScaledVector(normal, -bendLen);
  const mid = knot.clone().lerp(nearTip, 0.5);
  const curve = new THREE.CatmullRomCurve3([bottom, knot, mid, nearTip, tip]);
  const g = new THREE.TubeGeometry(curve, 30, radius, 5, false);
  return { geo: g, curve };
}

function headRadius(id) {
  const f = FLOWER_BY_ID[id];
  return HEAD_TYPES[f.group].footprint * HEAD_SCALE;
}

/** Başları kubbeye yerleştirir ve çakışmaları giderir. */
function layoutHeads(list, centerId, r) {
  const N = list.length;
  const rad = list.map((id, i) => headRadius(id) * (i === 0 && centerId ? 1.12 : 1));
  // kapak alanı: başlar sıkı dizilsin (hafif örtüşme serbest)
  let area = 0;
  for (const q of rad) area += Math.PI * (q * 0.86) ** 2;
  const capFrac = 2 * Math.PI * (1 - Math.cos(THETA_MAX));
  const Rd = clamp(Math.sqrt(area / capFrac), 0.3, 1.35);
  // Top yüksekte durur ki kağıt konisi dik ve zarif olsun (ağız yarıçapı ~ koni yüksekliği)
  const Cy = 1.3 + Rd * 0.12;
  const C = new THREE.Vector3(0, Cy, 0);

  // başlangıç: altın açı dağılımı (merkez çiçek tepede)
  const pts = [];
  for (let i = 0; i < N; i++) {
    let theta, phi;
    if (i === 0 && centerId) { theta = 0; phi = 0; } else {
      const u = (i + (centerId ? 0 : 0.5)) / Math.max(1, N - (centerId ? 0.35 : 0));
      theta = Math.acos(1 - u * (1 - Math.cos(THETA_MAX)));
      phi = i * GOLDEN + 0.4 + (r() - 0.5) * 0.2;
    }
    pts.push(dirFrom(theta, phi));
  }

  // relaxation: birim küre üzerinde açısal mesafe ile çalış
  const minAng = (a, b) => ((rad[a] + rad[b]) * 0.9) / Rd;
  const tmp = new THREE.Vector3();
  for (let it = 0; it < 60; it++) {
    let moved = 0;
    for (let a = 0; a < N; a++) {
      for (let b = a + 1; b < N; b++) {
        const ang = pts[a].angleTo(pts[b]);
        const need = minAng(a, b);
        if (ang >= need) continue;
        const push = (need - ang) * 0.5 + 1e-4;
        tmp.subVectors(pts[b], pts[a]);
        if (tmp.lengthSq() < 1e-8) tmp.set(r() - 0.5, 0, r() - 0.5);
        tmp.normalize();
        const fixedA = a === 0 && centerId;
        const wa = fixedA ? 0 : 0.5, wb = fixedA ? 1 : 0.5;
        pts[a].addScaledVector(tmp, -push * wa * 2).normalize();
        pts[b].addScaledVector(tmp, push * wb * 2).normalize();
        moved++;
      }
    }
    // kapağın dışına taşanları geri çek, alt yarıya inmesin
    for (let a = 0; a < N; a++) {
      const th = Math.acos(clamp(pts[a].y, -1, 1));
      if (th > THETA_MAX + 0.08) {
        const phi = Math.atan2(pts[a].z, pts[a].x);
        pts[a].copy(dirFrom(THETA_MAX + 0.08, phi));
      }
    }
    if (!moved) break;
  }

  return {
    Rd, C,
    heads: list.map((id, i) => {
      const n = pts[i].clone();
      const tip = C.clone().addScaledVector(n, Rd * (1 + (r() - 0.5) * 0.04));
      return { id, n, tip, rad: rad[i], theta: Math.acos(clamp(n.y, -1, 1)) };
    }),
  };
}

/**
 * Seçimden buket sahnesini kurar.
 * Dönen items: büyüme animasyonu için (obj, head, delay) listesi.
 */
export function buildBouquet(state) {
  const seed = hashState(state);
  const r = rng(seed);
  const root = new THREE.Group();
  const items = [];

  // --- başlık çiçekleri listesi
  const centerId = resolveCenter(state);
  const heads = [];
  for (const f of FLOWERS) {
    if (f.kind !== 'head') continue;
    for (let i = 0; i < (state.counts[f.id] || 0); i++) heads.push(f.id);
  }
  if (centerId) heads.splice(heads.indexOf(centerId), 1);

  if (state.layout === 'rings') {
    const order = [centerId, ...FLOWERS.filter((f) => f.kind === 'head' && f.id !== centerId && f.id !== 'lavender').map((f) => f.id), 'lavender'];
    heads.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  } else {
    for (let i = heads.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [heads[i], heads[j]] = [heads[j], heads[i]];
    }
    // lavanta başakları dış tarafta daha iyi durur: karışık sırayı koruyup sona al
    heads.sort((a, b) => (a === 'lavender') - (b === 'lavender'));
  }
  const list = centerId ? [centerId, ...heads] : heads;
  const { Rd, C, heads: placed } = layoutHeads(list, centerId, r);

  const tulipColor = (TULIP_COLORS.find((c) => c.id === state.tulipColor) || TULIP_COLORS[0]).color;
  const lilyColor = LILY_COLORS.find((c) => c.id === state.lilyColor) || LILY_COLORS[0];
  const stemMat = stemMaterial();
  const FLOWER_START = 0.55;

  placed.forEach((p, i) => {
    const f = FLOWER_BY_ID[p.id];
    const type = HEAD_TYPES[f.group];
    const tip = p.tip.clone().addScaledVector(p.n, type.lift || 0);
    const obj = new THREE.Group();
    const thick = f.group === 'sunflower' ? 0.017 : f.group === 'lavender' ? 0.006 : f.group === 'tulip' || f.group === 'lily' ? 0.014 : 0.011;
    const { geo, curve } = stemGeometry(tip, p.n, r, thick);
    obj.add(new THREE.Mesh(geo, stemMat));
    const head = buildHead(f.group, { roseColor: f.color, tulipColor, lilyColor, variant: i });
    head.position.copy(tip);
    head.quaternion.setFromUnitVectors(UP, curve.getTangentAt(1));
    head.rotateY(r() * Math.PI * 2);
    const isCenter = i === 0 && centerId;
    head.scale.setScalar(HEAD_SCALE * (isCenter ? 1.12 : 1) * (0.94 + r() * 0.12));
    obj.add(head);
    root.add(obj);
    items.push({ obj, head, delay: FLOWER_START + i * 0.06, baseScale: head.scale.x });
  });
  let order = placed.length;

  // --- cipso: başların aralarına, biraz içeriden
  // az çiçekte buket dolgun dursun: seçime ek, otomatik birkaç dal cipso ve okaliptüs
  const few = placed.length < 8;
  const nG = (state.counts.gyp || 0) + (few ? Math.max(0, 3 - (state.counts.gyp || 0)) : 0);
  for (let i = 0; i < nG; i++) {
    const u = (i + 0.5) / nG;
    const theta = Math.acos(1 - u * (1 - Math.cos(THETA_MAX)));
    const n = dirFrom(theta, i * GOLDEN + 2.1);
    const tip = C.clone().addScaledVector(n, Rd * 0.94 - 0.12);
    const obj = new THREE.Group();
    const { geo, curve } = stemGeometry(tip, n, r, 0.005);
    obj.add(new THREE.Mesh(geo, stemMat));
    const head = buildGyp(seed + i * 101);
    head.position.copy(tip);
    head.quaternion.setFromUnitVectors(UP, curve.getTangentAt(1));
    head.rotateY(r() * 6);
    head.scale.setScalar(1.45 + r() * 0.35);
    obj.add(head);
    root.add(obj);
    items.push({ obj, head, delay: FLOWER_START + 0.1 + order * 0.04, baseScale: head.scale.x });
    order++;
  }

  // --- ambalaj ölçüsü: başların gerçek konumlarından
  let mouthY = Infinity, mouthR = 0;
  for (const p of placed) {
    const h = Math.hypot(p.tip.x, p.tip.z);
    mouthY = Math.min(mouthY, p.tip.y - p.rad);
    mouthR = Math.max(mouthR, h + p.rad);
  }
  if (!placed.length) { mouthY = 0.9; mouthR = 0.6; }
  const topY = clamp(mouthY, 0.5, 1.8);
  const topR = Math.max(0.45, mouthR + 0.05);

  // --- okaliptüs: ağız çevresinde, buketi çerçeveler (kağıdın üstünden taşar)
  const nE = (state.counts.eucalyptus || 0) + (placed.length < 10 ? Math.max(0, 4 - (state.counts.eucalyptus || 0)) : 0);
  for (let i = 0; i < nE; i++) {
    const phi = (i / Math.max(1, nE)) * Math.PI * 2 + r() * 0.5 + 0.7;
    const theta = THETA_MAX + 0.05 + (r() - 0.5) * 0.2;
    const n = dirFrom(theta, phi);
    const tip = C.clone().addScaledVector(n, Rd * 0.72);
    const out = n.clone().lerp(UP, 0.35).normalize();
    const obj = new THREE.Group();
    const { geo, curve } = stemGeometry(tip, out, r, 0.007);
    obj.add(new THREE.Mesh(geo, stemMat));
    const head = buildHead('eucalyptus', { variant: i });
    head.position.copy(tip);
    head.quaternion.setFromUnitVectors(UP, curve.getTangentAt(1));
    head.rotateY(r() * 6);
    head.scale.setScalar(1.2 + r() * 0.3);
    obj.add(head);
    root.add(obj);
    items.push({ obj, head, delay: FLOWER_START - 0.15 + i * 0.06, baseScale: head.scale.x });
  }

  // --- otomatik yoğun dolgu: başların hemen altında yaprak katmanı + ağızda yaprak yakası
  const filler = buildFiller({ C, Rd, topY, topR, seed, count: placed.length });
  root.add(filler);

  // --- ambalaj
  const wrapDef = WRAPS.find((w) => w.id === state.wrap) || WRAPS[0];
  const ribbonDef = RIBBONS.find((x) => x.id === state.ribbon) || RIBBONS[0];
  const wrap = buildWrap({ wrap: wrapDef, ribbonColor: ribbonDef.color, topY, topR, seed: (seed % 97) + 1 });
  root.add(wrap.group);

  const lastDelay = items.reduce((m, it) => Math.max(m, it.delay), 0);
  const maxY = placed.reduce((m, p) => Math.max(m, p.tip.y + p.rad), C.y + Rd);
  return {
    root, items, wrap, filler,
    duration: lastDelay + 1.3,
    height: { min: STEM_BOTTOM, max: maxY + 0.1 },
    // kağıdın dış katmanı, kenar kıvrımı ve taşan yeşillik payı dahil
    width: Math.max(topR * 1.12 + 0.22, Rd + 0.45) * 2,
  };
}

// Yaprak dolgusu: iki InstancedMesh (uzun yaprak + yuvarlak yaprak). Seçimden bağımsız.
function buildFiller({ C, Rd, topY, topR, seed, count }) {
  const r = rng(seed ^ 0x5bd1e995);
  const group = new THREE.Group();
  const greens = ['#3d6634', '#4b7a3d', '#587f45', '#35592e', '#6a8d57', '#47703f'].map((c) => new THREE.Color(c));
  const silver = ['#86a294', '#7d9a8c', '#93ab9e'].map((c) => new THREE.Color(c));
  const longT = [];
  const roundT = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const q2 = new THREE.Quaternion();
  const s = new THREE.Vector3();

  const push = (arr, pos, dir, scale, color) => arr.push({ pos, dir, scale, color, roll: r() * Math.PI * 2 });

  // 1) kubbe altı katman: iki kabuk, başların hemen altında; tepeden bakınca saplar görünmesin
  const capN = Math.round(clamp(110 + count * 10 + Rd * Rd * 160, 130, 520));
  for (let i = 0; i < capN; i++) {
    const u = (i + 0.5) / capN;
    const theta = Math.acos(1 - u * (1 - Math.cos(THETA_MAX + 0.35)));
    const n = dirFrom(theta, i * GOLDEN + r() * 0.3);
    const shell = i % 3 === 0 ? 0.58 : 0.72;
    const pos = C.clone().addScaledVector(n, Math.max(0.06, Rd * (shell + r() * 0.06) - 0.03));
    const tilt = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.9);
    const dir = n.clone().add(tilt).normalize();
    // yaprak uçları başların biraz altında kalsın: boy kubbe yarıçapına göre
    const leafLen = clamp(0.24 * Rd + 0.06, 0.15, 0.32) * (0.85 + r() * 0.3);
    if (r() < 0.72) push(longT, pos, dir, leafLen / 0.17, greens[Math.floor(r() * greens.length)]);
    else push(roundT, pos, dir, (leafLen * 0.85) / 0.11, silver[Math.floor(r() * silver.length)]);
  }

  // 2) ağızdaki yaprak yakası: sapların görünmesini engeller
  const collarN = Math.round(clamp((Math.PI * 2 * topR) / 0.07, 26, 110));
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < collarN; i++) {
      const a = (i / collarN) * Math.PI * 2 + row * 0.08 + r() * 0.06;
      const rr = topR * (row ? 0.72 : 0.86) - 0.02;
      const pos = new THREE.Vector3(Math.cos(a) * rr, topY - 0.06 + r() * 0.04 + row * 0.04, Math.sin(a) * rr);
      const radial = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      const dir = radial.multiplyScalar(row ? 0.35 : 0.5).add(new THREE.Vector3(0, 1, 0)).add(new THREE.Vector3(r() - 0.5, 0, r() - 0.5).multiplyScalar(0.3)).normalize();
      if (r() < 0.8) push(longT, pos, dir, 1.7 + r() * 0.6, greens[Math.floor(r() * greens.length)]);
      else push(roundT, pos, dir, 1.6 + r() * 0.5, silver[Math.floor(r() * silver.length)]);
    }
  }

  const make = (kind, arr) => {
    if (!arr.length) return;
    const inst = new THREE.InstancedMesh(fillerLeafGeometry(kind), fillerLeafMat(), arr.length);
    arr.forEach((t, i) => {
      q.setFromUnitVectors(UP, t.dir);
      q2.setFromAxisAngle(UP, t.roll);
      q.multiply(q2);
      s.setScalar(t.scale);
      m.compose(t.pos, q, s);
      inst.setMatrixAt(i, m);
      inst.setColorAt(i, t.color);
    });
    inst.instanceColor.needsUpdate = true;
    inst.castShadow = true;
    inst.receiveShadow = true;
    inst.computeBoundingSphere();
    group.add(inst);
  };
  make('long', longT);
  make('round', roundT);
  return group;
}

// ---------- Animasyon ----------
const easeOutBack = (t) => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2; };
const easeOutCubic = (t) => 1 - (1 - t) ** 3;

export function animateBouquet(b, time) {
  // kağıt önce açılır; saplar ancak kağıt neredeyse tam boyuttayken büyümeye başlar
  const tw = clamp(time / 0.6, 0, 1);
  const e = easeOutCubic(tw);
  b.wrap.paper.scale.set(lerp(0.8, 1, e), lerp(0.55, 1, e), lerp(0.8, 1, e));
  b.wrap.paper.visible = time > 0;
  const tb = clamp((time - 0.5) / 0.6, 0, 1);
  b.wrap.bow.scale.setScalar(Math.max(0.0001, tb > 0 ? easeOutBack(tb) : 0));
  b.wrap.bow.visible = tb > 0;

  // dolgu yaprakları: kağıdın içinden kabarır
  const tf = clamp((time - 0.35) / 0.8, 0, 1);
  const ef = tf > 0 ? easeOutBack(tf) : 0;
  b.filler.visible = tf > 0;
  b.filler.scale.set(lerp(0.6, 1, ef), lerp(0.5, 1, ef), lerp(0.6, 1, ef));

  for (const it of b.items) {
    const t = clamp((time - it.delay) / 1.0, 0, 1);
    it.obj.visible = t > 0;
    // sap kağıdın içinde kalsın diye büyüme ölçeği 0.55'ten başlar
    const s = t > 0 ? lerp(0.55, 1, easeOutCubic(t)) : 0.0001;
    it.obj.scale.setScalar(s);
    const hb = clamp((time - it.delay - 0.15) / 0.9, 0, 1);
    const hs = hb > 0 ? lerp(0.05, 1, easeOutBack(hb)) : 0.0001;
    it.head.scale.setScalar(it.baseScale * hs);
  }
}

export function disposeBouquet(b) {
  b.root.traverse((o) => {
    if (!o.isMesh) return;
    if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) if (m && !m.userData.shared) m.dispose();
    if (o.isInstancedMesh) o.dispose();
  });
}
