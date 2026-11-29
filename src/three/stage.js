import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildBouquet, animateBouquet, disposeBouquet } from './bouquet.js';
import { petalGeometry, prep, rng } from './geom.js';

function softDotTexture() {
  const S = 64;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,245,235,0.65)');
  g.addColorStop(1, 'rgba(255,240,230,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const clampSafe = (v) => Math.min(0.6, Math.max(0, v));

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    const isMobile = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
    this.isMobile = isMobile;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setClearColor(0x000000, 0);

    const scene = (this.scene = new THREE.Scene());
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.38;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
    this.camera.position.set(0, 2.5, 7);
    this.controls = new OrbitControls(this.camera, canvas);
    Object.assign(this.controls, {
      enableDamping: true, dampingFactor: 0.06, enablePan: false, autoRotate: true, autoRotateSpeed: 0.55,
      minPolarAngle: 0.45, maxPolarAngle: 1.85, rotateSpeed: 0.7, zoomSpeed: 0.6,
    });
    this.controls.target.set(0, 0.25, 0);
    this.controls.addEventListener('start', () => { this.controls.autoRotate = false; clearTimeout(this._rt); });
    this.controls.addEventListener('end', () => {
      clearTimeout(this._rt);
      this._rt = setTimeout(() => { this.controls.autoRotate = true; }, 3500);
    });

    // Işıklar: gökyüzü/yer, sıcak ana ışık (gölgeli), pembe kenar ışığı, yumuşak dolgu
    scene.add(new THREE.HemisphereLight('#fff4ec', '#7a4a4a', 1.05));
    const key = new THREE.DirectionalLight('#fff0e0', 2.4);
    key.position.set(2.8, 5.2, 3.6);
    key.castShadow = true;
    key.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
    Object.assign(key.shadow.camera, { left: -2.2, right: 2.2, top: 2.4, bottom: -2.2, near: 1, far: 14 });
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.025;
    key.shadow.radius = 3;
    scene.add(key);
    this.keyLight = key;
    const rim = new THREE.DirectionalLight('#ffb7c5', 2.2);
    rim.position.set(-3.5, 2.6, -4.2);
    scene.add(rim);
    const fill = new THREE.DirectionalLight('#ffe9d6', 0.55);
    fill.position.set(-4, 0.5, 3);
    scene.add(fill);

    this.world = new THREE.Group();
    scene.add(this.world);

    this._initParticles();
    this._initPetals();

    this.bouquet = null;
    this.t0 = 0;
    // Kendi saatimiz: THREE.Timer, document.hidden=true iken (bazı gömülü tarayıcı panellerinde
    // görünür olsa bile) delta'yı 0 döndürüp animasyonu dondurabiliyor. Burada dt doğrudan
    // performance.now() ile ölçülür, 1/30 s ile sınırlanır ve NaN'a karşı korunur.
    this._last = performance.now();
    this._t = 0;
    this.onReveal = null;
    document.addEventListener('visibilitychange', () => {
      this._last = performance.now();
      // gizliyken geçen süre failsafe'i tetiklemesin
      if (!document.hidden) this._wall0 = performance.now() - (this.animT || 0) * 1000;
    });
    this.running = false;
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
    this.resize();
  }

  _initParticles() {
    const n = this.isMobile ? 70 : 120;
    const pos = new Float32Array(n * 3);
    const seeds = [];
    const r = rng(5);
    for (let i = 0; i < n; i++) {
      const s = { x: (r() - 0.5) * 9, y: (r() - 0.5) * 6, z: (r() - 0.5) * 6 - 0.5, sp: 0.05 + r() * 0.12, ph: r() * 6.28 };
      seeds.push(s);
      pos.set([s.x, s.y, s.z], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.PointsMaterial({
      size: 0.09, map: softDotTexture(), transparent: true, depthWrite: false, opacity: 0.85,
      color: '#fff1e6', sizeAttenuation: true, blending: THREE.AdditiveBlending,
    });
    this.motes = new THREE.Points(g, m);
    this.moteSeeds = seeds;
    this.scene.add(this.motes);
  }

  _initPetals() {
    const n = this.isMobile ? 16 : 26;
    const geo = prep(petalGeometry({ len: 0.11, wid: 0.1, cup: 0.5, curl: 0.4, peak: 1.4, roundness: 0.5, baseW: 0.2, segU: 4, segV: 5, shade: [0.8, 1] }));
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
    const inst = new THREE.InstancedMesh(geo, mat, n);
    const palette = ['#b3243a', '#e69aa8', '#f3c9cf', '#c8455a', '#f7e6e1'].map((c) => new THREE.Color(c));
    const r = rng(9);
    this.petalSeeds = [];
    for (let i = 0; i < n; i++) {
      inst.setColorAt(i, palette[Math.floor(r() * palette.length)]);
      this.petalSeeds.push({
        x: (r() - 0.5) * 8, y: r() * 7 - 3, z: (r() - 0.5) * 5 - 0.8, sp: 0.18 + r() * 0.22,
        rx: r() * 6, ry: r() * 6, wr: 0.6 + r() * 1.2, ph: r() * 6.28, sc: 0.7 + r() * 0.6,
      });
    }
    inst.instanceColor.needsUpdate = true;
    inst.frustumCulled = false;
    this.petals = inst;
    this.scene.add(inst);
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._v = new THREE.Vector3();
    this._s = new THREE.Vector3();
  }

  setState(state) {
    if (this.bouquet) {
      this.world.remove(this.bouquet.root);
      disposeBouquet(this.bouquet);
    }
    this.bouquet = buildBouquet(state);
    this.world.add(this.bouquet.root);
    this.replay();
  }

  replay() {
    // animasyon zamanı karelerle biriktirilir: sekme takılırsa animasyon atlanmaz, kaldığı yerden sürer
    this._last = performance.now();
    this.animT = 0;
    this.animDone = false;
    this._revealed = false;
    this._wall0 = performance.now();
    if (this.bouquet) animateBouquet(this.bouquet, 0);
    this.camera.position.set(0, 2.5, 7);
    const hb = this.bouquet ? this.bouquet.height : { min: -1.2, max: 1.8 };
    this.controls.target.set(0, (hb.min + hb.max) / 2, 0);
    this.controls.autoRotate = true;
    this.fit(false);
  }

  get animTime() { return this.animT || 0; }
  get animDuration() { return this.bouquet ? this.bouquet.duration : 0; }

  _tick() {
    const now = performance.now();
    let dt = (now - this._last) / 1000;
    this._last = now;
    if (!Number.isFinite(dt) || dt < 0) dt = 0;
    dt = Math.min(dt, 1 / 30);
    this._t += dt;
    return dt;
  }

  // Büyüme animasyonunu ilerletir; her koşulda buketin son haline ulaşmasını garanti eder.
  _advance(dt) {
    const b = this.bouquet;
    if (!b || this.animDone) return;
    const end = b.duration + 0.2;
    if (!Number.isFinite(this.animT)) this.animT = end;
    this.animT += dt;
    // failsafe: gerçek zamanda süre + 1.5 sn geçtiyse (saat takıldıysa) son hale zorla
    if (performance.now() - this._wall0 > (end + 1.5) * 1000) this.animT = end;
    const at = Math.min(this.animT, end);
    animateBouquet(b, at);
    if (!this._revealed && at >= Math.max(1.0, b.duration - 0.4)) {
      this._revealed = true;
      if (this.onReveal) this.onReveal();
    }
    if (this.animT >= end) this.animDone = true;
  }

  /**
   * Canlı kameradan bağımsız, sabit "vitrin" açısından senkron render alır (rAF gerekmez).
   * Önden, hafif yukarıdan; buket kadrajı dikey olarak doldurur. Arka plan saydamdır.
   * frame: { top, bottom, shiftX } piksel olarak buketin yerleşeceği bant ve yatay kaydırma.
   * Dönen değer: çizilmiş bir 2D canvas. Canlı görünüm aynı görev içinde geri yüklenir.
   */
  snapshot(width = 1080, height = 1350, frame = {}) {
    const b = this.bouquet;
    if (!b) return null;
    this.finish();
    const { top = 0.1 * height, bottom = 0.03 * height, shiftX = 0 } = frame;
    const r = this.renderer;
    const prevPR = r.getPixelRatio();
    const prevSize = r.getSize(new THREE.Vector2());
    const prevPos = b.root.position.clone();
    const prevRot = b.root.rotation.clone();
    b.root.position.set(0, 0, 0);
    b.root.rotation.set(0, 0, 0);

    const cam = new THREE.PerspectiveCamera(28, width / height, 0.1, 80);
    const fov = THREE.MathUtils.degToRad(cam.fov);
    const bandH = (height - top - bottom) / height; // buketin kaplayacağı dikey oran
    const h = b.height.max - b.height.min + 0.15;
    const w = Math.max(2.6, b.width);
    const bandW = Math.max(0.5, (width - 2 * Math.abs(shiftX) - 90) / width); // kaydırma sonrası kenarlara taşmasın
    const dv = (h / 2) / Math.tan(fov / 2) / bandH;
    const dh = (w / 2) / (Math.tan(fov / 2) * cam.aspect) / bandW;
    const dist = Math.max(dv, dh);
    const target = new THREE.Vector3(0, (b.height.min + b.height.max) / 2 + 0.05, 0);
    const dir = new THREE.Vector3(0, 0.36, 1).normalize();
    cam.position.copy(target).addScaledVector(dir, dist);
    cam.lookAt(target);
    // bant merkezini görüntü merkezine göre kaydır (yukarıda başlık payı)
    const offY = -((top - bottom) / 2);
    cam.setViewOffset(width, height, -shiftX, offY, width, height);
    cam.updateProjectionMatrix();

    const out = document.createElement('canvas');
    out.width = width;
    out.height = height;
    try {
      r.setPixelRatio(1);
      r.setSize(width, height, false);
      r.render(this.scene, cam);
      // preserveDrawingBuffer olmadan: aynı görevde kopyala
      out.getContext('2d').drawImage(r.domElement, 0, 0, width, height);
    } finally {
      r.setPixelRatio(prevPR);
      r.setSize(prevSize.x, prevSize.y, false);
      b.root.position.copy(prevPos);
      b.root.rotation.copy(prevRot);
      r.render(this.scene, this.camera);
    }
    return out;
  }

  // Animasyonu atlayıp son hale getir (ör. kullanıcı etkileşimi ya da test)
  finish() {
    if (!this.bouquet) return;
    this.animT = this.bouquet.duration + 0.2;
    this.animDone = false;
    this._advance(0);
  }

  // Ekranın UI ile kaplanan kısımları (oran olarak). Buket kalan alana sığdırılır.
  setSafeArea(area, animate = true) {
    const safe = { left: 0, right: 0, top: 0, bottom: 0, ...area };
    for (const k of Object.keys(safe)) safe[k] = Number.isFinite(safe[k]) ? clampSafe(safe[k]) : 0;
    this.safe = safe;
    this.fit(animate);
  }

  _targetView() {
    const s = this.safe || { left: 0, right: 0, top: 0, bottom: 0 };
    const availW = Math.max(0.35, 1 - s.left - s.right);
    const availH = Math.max(0.35, 1 - s.top - s.bottom);
    const aspect = (this.width * availW) / (this.height * availH);
    const fov = THREE.MathUtils.degToRad(this.camera.fov);
    const h = this.bouquet ? this.bouquet.height.max - this.bouquet.height.min + 0.35 : 3.6;
    const w = this.bouquet ? Math.max(3.0, this.bouquet.width) : 3.2;
    const dv = (h / 2) / Math.tan(fov / 2) / availH;
    const dh = (w / 2) / (Math.tan(fov / 2) * aspect) / availH;
    return {
      dist: Math.max(dv, dh) * 1.04,
      ox: ((s.right - s.left) / 2),
      oy: ((s.bottom - s.top) / 2),
    };
  }

  fit(animate = false) {
    // görünmeyen (0 boyutlu) pencerede hesap yapma; ilk gerçek boyutta yeniden çağrılır
    if (!this.width || !this.height) return;
    const v = this._targetView();
    this.controls.minDistance = v.dist * 0.55;
    this.controls.maxDistance = v.dist * 1.4;
    if (!this.view || !animate) {
      this.view = { ...v };
      this._viewAnim = null;
      const dir = this.camera.position.clone().sub(this.controls.target);
      if (dir.lengthSq() < 1e-6) dir.set(0, 0.34, 1);
      dir.normalize();
      this.camera.position.copy(this.controls.target).addScaledVector(dir, v.dist);
      this._applyOffset();
    } else {
      this._viewAnim = { from: { ...this.view, dist: this.camera.position.distanceTo(this.controls.target) }, to: v, t: 0 };
    }
  }

  _applyOffset() {
    const { width: w, height: h } = this;
    if (Math.abs(this.view.ox) > 1e-4 || Math.abs(this.view.oy) > 1e-4) {
      this.camera.setViewOffset(w, h, this.view.ox * w, this.view.oy * h, w, h);
    } else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  resize() {
    const w = this.canvas.clientWidth || innerWidth;
    const h = this.canvas.clientHeight || innerHeight;
    if (!w || !h) return;
    this.width = w;
    this.height = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.fit(false);
  }

  start() {
    if (this.running) return;
    this.running = true;
    const loop = () => {
      if (!this.running) return;
      this._raf = requestAnimationFrame(loop);
      this.frame();
    };
    loop();
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this._raf);
  }

  frame() {
    const dt = this._tick();
    const t = this._t;
    if (this.bouquet) {
      this._advance(dt);
      this.bouquet.root.position.y = Math.sin(t * 0.7) * 0.03;
      this.bouquet.root.rotation.z = Math.sin(t * 0.5) * 0.012;
    }
    // ışık parçacıkları
    const p = this.motes.geometry.attributes.position;
    for (let i = 0; i < this.moteSeeds.length; i++) {
      const s = this.moteSeeds[i];
      s.y += s.sp * dt;
      if (s.y > 3.2) s.y = -3.2;
      p.setXYZ(i, s.x + Math.sin(t * 0.4 + s.ph) * 0.25, s.y, s.z + Math.cos(t * 0.3 + s.ph) * 0.2);
    }
    p.needsUpdate = true;
    this.motes.material.opacity = 0.65 + Math.sin(t * 0.8) * 0.15;
    // süzülen taç yaprakları
    for (let i = 0; i < this.petalSeeds.length; i++) {
      const s = this.petalSeeds[i];
      s.y -= s.sp * dt;
      if (s.y < -3.2) { s.y = 3.4; s.x = (Math.random() - 0.5) * 8; }
      this._v.set(s.x + Math.sin(t * s.wr + s.ph) * 0.35, s.y, s.z + Math.cos(t * s.wr * 0.7 + s.ph) * 0.25);
      this._e.set(s.rx + t * s.wr, s.ry + t * 0.6, Math.sin(t + s.ph) * 0.8);
      this._q.setFromEuler(this._e);
      this._s.setScalar(s.sc);
      this._m.compose(this._v, this._q, this._s);
      this.petals.setMatrixAt(i, this._m);
    }
    this.petals.instanceMatrix.needsUpdate = true;
    if (this._viewAnim) {
      const a = this._viewAnim;
      a.t = Math.min(1, a.t + dt / 0.8);
      const e = 1 - (1 - a.t) ** 3;
      this.view.ox = a.from.ox + (a.to.ox - a.from.ox) * e;
      this.view.oy = a.from.oy + (a.to.oy - a.from.oy) * e;
      const dist = a.from.dist + (a.to.dist - a.from.dist) * e;
      const dir = this.camera.position.clone().sub(this.controls.target).normalize();
      this.camera.position.copy(this.controls.target).addScaledVector(dir, dist);
      this.view.dist = dist;
      this._applyOffset();
      if (a.t >= 1) this._viewAnim = null;
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
