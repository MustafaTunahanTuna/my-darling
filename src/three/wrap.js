import * as THREE from 'three';
import { ribbonGeometry, rng, smooth, clamp, lerp } from './geom.js';

const BOTTOM = -0.98;
const NECK = 0.085; // bağlama noktasındaki yarıçap

function profile(y, topY, topR) {
  if (y < 0) return NECK + (-y / -BOTTOM) * 0.075 + smooth(-0.15, -0.0, y) * 0.0;
  const t = y / topY;
  // tepe noktalarında yatay açılmayı sınırla: kağıt yukarı doğru dikleşir
  const tt = t <= 1 ? t : 1 + (t - 1) * 0.45;
  return NECK + (topR - NECK) * Math.pow(tt, 0.92);
}

/** Konik, dalgalı ve pliseli tek bir kağıt paneli. Ön yüz dışa bakar. */
function panelGeometry({ center, span, topY, topR, peak, folds, foldAmp, rOff, seed, flare, extra = 0 }) {
  const r = rng(seed);
  const segU = 20, segV = 30;
  const pos = [], uvs = [], idx = [];
  const phase = r() * 6;
  const crink = r() * 10;
  const lean = (r() - 0.5) * 0.12;
  for (let j = 0; j <= segV; j++) {
    const v = j / segV;
    for (let i = 0; i <= segU; i++) {
      const u = i / segU;
      const a = center + (u - 0.5) * span;
      const cu = (u - 0.5) * 2;
      const edgeTop = topY + extra + peak * Math.pow(Math.cos(cu * Math.PI * 0.5), 1.4) + 0.04 * Math.sin(u * 9 + phase);
      const y = lerp(BOTTOM, edgeTop, v);
      const above = clamp(y / topY, 0, 1.4);
      let rad = profile(y, topY, topR) * (1 + rOff);
      // pliseler
      // yalnız dışa doğru (kağıt hiçbir yerde ağız profilinin içine girmez)
      rad += foldAmp * above * (0.5 + 0.5 * Math.sin(u * Math.PI * folds + phase)) * (0.5 + 0.5 * above);
      // panel kenarları biraz dışarıda (üst üste binme hissi)
      rad += 0.035 * above * Math.pow(Math.abs(cu), 3);
      // üst kenar dışa kıvrılır
      rad += flare * smooth(0.78, 1, v) * above;
      // hafif buruşukluk
      rad += (0.01 + 0.006 * Math.sin(a * 21 + y * 13 + crink) + 0.004 * Math.sin(a * 47 - y * 29)) * above;
      const aa = a + lean * above;
      pos.push(Math.sin(aa) * rad, y, Math.cos(aa) * rad);
      uvs.push(u, v);
    }
  }
  const row = segU + 1;
  for (let j = 0; j < segV; j++) {
    for (let i = 0; i < segU; i++) {
      const a = j * row + i, b = a + 1, c = a + row, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

let paperTex = null;
function paperTexture() {
  if (paperTex) return paperTex;
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, S, S);
  const img = ctx.getImageData(0, 0, S, S);
  const r = rng(99);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = 128 + (r() - 0.5) * 50;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = n;
  }
  ctx.putImageData(img, 0, 0);
  // lifler
  ctx.globalAlpha = 0.12;
  for (let k = 0; k < 220; k++) {
    ctx.strokeStyle = r() > 0.5 ? '#ffffff' : '#000000';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    const x = r() * S, y = r() * S, a = r() * Math.PI;
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14);
    ctx.stroke();
  }
  paperTex = new THREE.CanvasTexture(cv);
  paperTex.wrapS = paperTex.wrapT = THREE.RepeatWrapping;
  paperTex.repeat.set(3, 5);
  return paperTex;
}

function paperMats(front, back, rough) {
  const tex = paperTexture();
  const common = { roughness: rough, metalness: 0, bumpMap: tex, bumpScale: 0.6 };
  return {
    front: new THREE.MeshStandardMaterial({ ...common, color: front, side: THREE.FrontSide }),
    back: new THREE.MeshStandardMaterial({ ...common, color: back, side: THREE.BackSide }),
  };
}

function addPanel(group, geo, mats) {
  const a = new THREE.Mesh(geo, mats.front);
  const b = new THREE.Mesh(geo, mats.back);
  for (const m of [a, b]) { m.castShadow = true; m.receiveShadow = true; group.add(m); }
}

// ---------- Kurdele ve fiyonk ----------
function bow(color) {
  const g = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({
    color, roughness: 0.32, metalness: 0.05, sheen: 0.8, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.5),
    sheenRoughness: 0.3, side: THREE.DoubleSide,
  });
  const W = 0.062;
  // boyun etrafındaki bant
  const band = new THREE.CylinderGeometry(NECK + 0.012, NECK + 0.016, W, 40, 1, true);
  const bandMesh = new THREE.Mesh(band, mat);
  bandMesh.castShadow = true;
  g.add(bandMesh);

  const knotZ = 0;
  const deco = new THREE.Group();
  deco.position.z = NECK + 0.03;
  deco.scale.setScalar(1.5);
  g.add(deco);
  const loop = (side) => {
    const s = side;
    const pts = [
      [0, 0, 0], [0.06 * s, 0.05, 0.02], [0.17 * s, 0.1, 0.035], [0.25 * s, 0.07, 0.03],
      [0.26 * s, 0.0, 0.02], [0.2 * s, -0.05, 0.015], [0.08 * s, -0.03, 0.01], [0, 0, 0],
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z + knotZ));
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const axis = new THREE.Vector3(0.8 * s, 0.25, 0.55).normalize();
    return ribbonGeometry(curve, { width: W, segments: 60, widthDir: () => axis });
  };
  const tail = (side) => {
    const s = side;
    const pts = [
      [0, 0, 0], [0.03 * s, -0.08, 0.025], [0.07 * s, -0.22, 0.03], [0.1 * s, -0.36, 0.02], [0.12 * s, -0.48, 0.035],
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z + knotZ));
    const curve = new THREE.CatmullRomCurve3(pts);
    return ribbonGeometry(curve, {
      width: W, segments: 40, notch: 0.035,
      widthDir: (t) => { return new THREE.Vector3(Math.cos(0.4 + t * 1.2), 0, Math.sin(0.4 + t * 1.2) * 0.6 * s).normalize(); },
    });
  };
  for (const s of [-1, 1]) {
    for (const geo of [loop(s), tail(s)]) {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      deco.add(m);
    }
  }
  const knot = new THREE.SphereGeometry(0.03, 16, 10);
  knot.scale(1.1, 0.9, 0.6);
  const km = new THREE.Mesh(knot, mat);
  km.position.set(0, 0, knotZ + 0.005);
  km.castShadow = true;
  deco.add(km);
  return g;
}

/**
 * Ambalaj: iki katman (iç ince kağıt + dış ana kağıt), çift taraflı, dalgalı üst kenar ve kurdele fiyonk.
 * topY/topR buketin kubbesine göre ayarlanır.
 */
export function buildWrap({ wrap, ribbonColor, topY, topR, seed = 1 }) {
  const group = new THREE.Group();
  const paper = new THREE.Group();
  group.add(paper);
  const innerMats = paperMats(wrap.inner, wrap.innerBack, 0.95);
  const outerMats = paperMats(wrap.outer, wrap.outerBack, wrap.rough);

  const nIn = 5;
  for (let i = 0; i < nIn; i++) {
    addPanel(paper, panelGeometry({
      center: (i / nIn) * Math.PI * 2 + 0.3, span: ((Math.PI * 2) / nIn) * 1.5,
      topY, extra: 0.16, topR, peak: 0.24, folds: 3, foldAmp: 0.028,
      rOff: i * 0.006, seed: seed * 13 + i, flare: 0.05,
    }), innerMats);
  }
  const nOut = 4;
  for (let i = 0; i < nOut; i++) {
    addPanel(paper, panelGeometry({
      center: (i / nOut) * Math.PI * 2 + Math.PI / 4, span: ((Math.PI * 2) / nOut) * 1.42,
      topY, extra: -0.04, topR: topR * 1.03, peak: 0.28, folds: 2.5, foldAmp: 0.06,
      rOff: 0.05 + i * 0.008, seed: seed * 31 + i, flare: 0.08,
    }), outerMats);
  }
  const b = bow(ribbonColor);
  group.add(b);
  return { group, paper, bow: b };
}

export const WRAP_BOTTOM = BOTTOM;
