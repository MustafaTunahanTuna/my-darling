import './style.css';
import {
  FLOWERS, FLOWER_BY_ID, COLOR_OPTIONS, WRAPS, RIBBONS, LAYOUTS,
  MAX_PER_TYPE, MAX_TOTAL, NOTE_MAX, FROM_MAX,
  defaultState, totalCount, headCount, resolveCenter, encodeState, decodeState, sanitize,
} from './data.js';
import { flowerIcon, wrapArt, layoutArt } from './icons.js';
import { Stage } from './three/stage.js';
import { composeImage, saveImage } from './snapshot.js';

// Hediye dosyası üretmek için sayfanın ilk halini (DOM değişmeden önce) sakla.
const ORIGINAL_HTML = '<!doctype html>\n' + document.documentElement.outerHTML;

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let state = defaultState();
let step = 0;
let stage = null;
const DEFAULT_NOTE = 'Bu çiçekler, sana söylemeye kelimelerin yetmediği her şey için.';

const STEPS = [
  { id: 'flowers', label: 'Çiçekler', title: 'Hangi <em>çiçekler</em> olsun?', lead: 'Buketine girecek çiçekleri ve adetlerini seç. Her türden en fazla 15, toplamda 40 dal.' },
  { id: 'layout', label: 'Düzen', title: 'Nasıl <em>dizilsin?</em>', lead: 'Ortaya bir odak çiçeği seç; diğerleri onun etrafında açılsın.' },
  { id: 'wrap', label: 'Ambalaj', title: '<em>Kağıt</em> ve kurdele', lead: 'Buketi saracak kağıdı ve bağlayacak kurdeleyi seç.' },
  { id: 'note', label: 'Not', title: 'Kartına <em>birkaç satır</em>', lead: 'Kısa ve içten. Buketin yanında, küçük bir kartta duracak.' },
];

// ---------------- Ekranlar ----------------
function show(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('is-active', s.id === id));
  if (id === 'present') stage && stage.start();
  else if (stage) setTimeout(() => { if (!$('#present').classList.contains('is-active')) stage.stop(); }, 950);
}

function splitWords(el) {
  const words = el.textContent.trim().split(/\s+/);
  el.innerHTML = words.map((w, i) => `<span class="w" style="animation-delay:${0.25 + i * 0.14}s">${esc(w)}</span>`).join(' ');
}

// ---------------- Sihirbaz ----------------
function renderSteps() {
  $('#wzSteps').innerHTML = STEPS.map((s, i) => `
    <li class="${i < step ? 'is-done' : ''} ${i === step ? 'is-current' : ''}">
      <span class="num">0${i + 1}</span><span class="label">${s.label}</span>
    </li>`).join('');
  $('#wzStepCount').textContent = `Adım ${step + 1} / ${STEPS.length}`;
  $('#backBtn').style.visibility = 'visible';
  const last = step === STEPS.length - 1;
  $('#nextBtn').innerHTML = last ? 'Buketi hazırla <span class="arrow" aria-hidden="true">&rarr;</span>' : 'İleri <span class="arrow" aria-hidden="true">&rarr;</span>';
}

function flowerRow(f) {
  const n = state.counts[f.id];
  const color = iconColor(f);
  const opts = f.colorKey ? COLOR_OPTIONS[f.colorKey] : null;
  const chips = opts ? `<div class="chips" role="group" aria-label="${f.name} rengi">${opts.map((c) => `
      <button type="button" class="chip" data-act="color" data-key="${f.colorKey}" data-val="${c.id}" aria-pressed="${state[f.colorKey] === c.id}"${c.hint ? ` title="${c.hint}"` : ''}>
        <span class="dot" style="background:${c.color}"></span>${c.name}</button>`).join('')}</div>` : '';
  return `
    <li class="flower-row ${n ? 'has-count' : ''}" data-id="${f.id}">
      <span class="flower-icon">${flowerIcon(f.group, color)}</span>
      <div class="flower-text">
        <span class="flower-name">${f.name}</span>
        <span class="flower-note">${f.note}</span>
        ${chips}
      </div>
      <div class="stepper" role="group" aria-label="${f.name} adedi">
        <button type="button" data-act="dec" aria-label="${f.name} azalt">&minus;</button>
        <output aria-live="polite">${n}</output>
        <button type="button" data-act="inc" aria-label="${f.name} artır">+</button>
      </div>
    </li>`;
}

function pickedColor(f) {
  const opts = COLOR_OPTIONS[f.colorKey];
  return opts.find((c) => c.id === state[f.colorKey]) || opts[0];
}

// Simge rengi: renk seçeneği olan türlerde seçili renk
function iconColor(f) {
  if (!f.colorKey) return f.swatch;
  const c = pickedColor(f);
  return f.group === 'lily' ? c : c.color;
}

function tallyHtml() {
  const t = totalCount(state);
  return `<div class="tally"><span class="big" id="tallyNum">${t}</span><span class="of">/ ${MAX_TOTAL} dal</span></div>
          <p class="wz-hint" id="wzHint"></p>`;
}

function pageFlowers() {
  const heads = FLOWERS.filter((f) => f.kind === 'head');
  const fillers = FLOWERS.filter((f) => f.kind === 'filler');
  return `
    <div>
      <p class="eyebrow group-label">Çiçekler</p>
      <ul class="flower-list">${heads.map(flowerRow).join('')}</ul>
      <p class="eyebrow group-label">Dolgu ve yeşillik</p>
      <ul class="flower-list">${fillers.map(flowerRow).join('')}</ul>
    </div>`;
}

function pageLayout() {
  const center = resolveCenter(state);
  const heads = FLOWERS.filter((f) => f.kind === 'head' && state.counts[f.id] > 0);
  return `
    <div>
      <div class="option-block">
        <p class="eyebrow option-title">Ortadaki çiçek</p>
        <div class="cards">${heads.map((f) => `
          <button type="button" class="opt" data-act="center" data-val="${f.id}" aria-pressed="${center === f.id}">
            <span class="art">${flowerIcon(f.group, iconColor(f))}</span>
            <span class="t">${f.name}</span><span class="s">${state.counts[f.id]} dal</span>
          </button>`).join('')}
        </div>
      </div>
      <div class="option-block">
        <p class="eyebrow option-title">Çevresi</p>
        <div class="cards is-wide">${LAYOUTS.map((l) => `
          <button type="button" class="opt" data-act="layout" data-val="${l.id}" aria-pressed="${state.layout === l.id}">
            <span class="art">${layoutArt(l.id)}</span>
            <span class="t">${l.name}</span><span class="s">${l.note}</span>
          </button>`).join('')}
        </div>
      </div>
    </div>`;
}

function pageWrap() {
  return `
    <div>
      <div class="option-block">
        <p class="eyebrow option-title">Ambalaj kağıdı</p>
        <div class="cards">${WRAPS.map((w) => `
          <button type="button" class="opt" data-act="wrap" data-val="${w.id}" aria-pressed="${state.wrap === w.id}">
            <span class="art">${wrapArt(w)}</span>
            <span class="t">${w.name}</span><span class="s">${w.note}</span>
          </button>`).join('')}
        </div>
      </div>
      <div class="option-block">
        <p class="eyebrow option-title">Kurdele</p>
        <div class="ribbons" role="group" aria-label="Kurdele rengi">${RIBBONS.map((r) => `
          <button type="button" class="chip" data-act="ribbon" data-val="${r.id}" aria-pressed="${state.ribbon === r.id}">
            <span class="dot" style="background:${r.color}"></span>${r.name}</button>`).join('')}
        </div>
      </div>
    </div>`;
}

function pageNote() {
  return `
    <div>
      <label class="field">
        <span class="label"><span class="eyebrow">Mesajın</span><span class="count" id="noteCount">${state.note.length} / ${NOTE_MAX}</span></span>
        <textarea id="noteInput" maxlength="${NOTE_MAX}" rows="5" placeholder="${esc(DEFAULT_NOTE)}">${esc(state.note)}</textarea>
      </label>
      <label class="field">
        <span class="label"><span class="eyebrow">Kimden</span></span>
        <input id="fromInput" type="text" maxlength="${FROM_MAX}" autocomplete="off" placeholder="Adın ya da sana özel bir hitap" value="${esc(state.from)}" />
      </label>
    </div>`;
}

function renderPage(dir = 1) {
  const s = STEPS[step];
  const body = { flowers: pageFlowers, layout: pageLayout, wrap: pageWrap, note: pageNote }[s.id]();
  $('#wzBody').innerHTML = `
    <div class="wz-page ${dir < 0 ? 'is-back' : ''}">
      <div class="wz-intro">
        <p class="eyebrow">0${step + 1} &mdash; ${s.label}</p>
        <h2>${s.title}</h2>
        <p>${s.lead}</p>
        ${s.id === 'flowers' ? tallyHtml() : ''}
      </div>
      ${body}
    </div>`;
  $('#wzBody').scrollTop = 0;
  renderSteps();
  if (s.id === 'flowers') updateCounts();
  if (s.id === 'note') bindNote();
}

function updateCounts() {
  const total = totalCount(state);
  document.querySelectorAll('.flower-row').forEach((row) => {
    const id = row.dataset.id;
    const n = state.counts[id];
    row.querySelector('output').textContent = n;
    row.classList.toggle('has-count', n > 0);
    row.querySelector('[data-act="dec"]').disabled = n <= 0;
    row.querySelector('[data-act="inc"]').disabled = n >= MAX_PER_TYPE || total >= MAX_TOTAL;
  });
  const num = $('#tallyNum');
  if (num) num.textContent = total;
  const hint = $('#wzHint');
  if (hint) {
    if (headCount(state) === 0) hint.textContent = 'En az bir çiçek seçmelisin; cipso ve okaliptüs dolgu sayılır.';
    else if (total >= MAX_TOTAL) hint.textContent = 'Buket doldu. Yeni dal eklemek için birini çıkar.';
    else hint.textContent = '';
  }
  $('#nextBtn').disabled = headCount(state) === 0;
}

function bindNote() {
  const ta = $('#noteInput');
  const fr = $('#fromInput');
  ta.addEventListener('input', () => {
    state.note = ta.value.slice(0, NOTE_MAX);
    $('#noteCount').textContent = `${state.note.length} / ${NOTE_MAX}`;
  });
  fr.addEventListener('input', () => { state.from = fr.value.slice(0, FROM_MAX); });
}

$('#wzBody').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-act]');
  if (!btn) return;
  const act = btn.dataset.act;
  const val = btn.dataset.val;
  if (act === 'inc' || act === 'dec') {
    const id = btn.closest('.flower-row').dataset.id;
    const total = totalCount(state);
    if (act === 'inc' && state.counts[id] < MAX_PER_TYPE && total < MAX_TOTAL) state.counts[id]++;
    if (act === 'dec' && state.counts[id] > 0) state.counts[id]--;
    updateCounts();
    return;
  }
  if (act === 'color') {
    const key = btn.dataset.key;
    state[key] = val;
    const row = btn.closest('.flower-row');
    const f = FLOWER_BY_ID[row.dataset.id];
    row.querySelector('.flower-icon').innerHTML = flowerIcon(f.group, iconColor(f));
    row.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.val === val)));
    return;
  }
  if (['center', 'layout', 'wrap', 'ribbon'].includes(act)) {
    state[act] = val;
    btn.parentElement.querySelectorAll(`[data-act="${act}"]`).forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.val === val)));
  }
});

$('#nextBtn').addEventListener('click', () => {
  if (step === 0 && headCount(state) === 0) return;
  if (step === 0) state.center = resolveCenter(state);
  if (step < STEPS.length - 1) {
    step++;
    renderPage(1);
  } else {
    present(true);
  }
});

$('#backBtn').addEventListener('click', () => {
  if (step > 0) {
    step--;
    renderPage(-1);
  } else show('intro');
});

// ---------------- Sunum ----------------
// Tek dosya çıktısında her şey zaten satır içi; sahne ilk ihtiyaçta kurulur.
function ensureStage() {
  if (!stage) {
    stage = new Stage($('#scene'));
    if ((import.meta.env.DEV || import.meta.env.VITE_DEBUG)) window.__stage = stage;
  }
  return stage;
}

let cardTimer = null;
const isNarrow = () => matchMedia('(max-width: 760px)').matches;

function fillCard() {
  $('#cardNote').textContent = state.note.trim() || DEFAULT_NOTE;
  $('#cardFrom').textContent = state.from.trim();
  const sub = $('#presentSub');
  sub.textContent = state.from.trim() ? `${state.from.trim()} hazırladı` : 'sevgiyle hazırlandı';
}

function setCard(mode) {
  // mode: 'hidden' | 'cover' (kapalı kart) | 'open' | 'collapsed' (mobilde aşağı indirilmiş)
  const card = $('#card');
  card.classList.toggle('is-shown', mode !== 'hidden');
  card.classList.toggle('is-open', mode === 'open');
  card.classList.toggle('is-collapsed', mode === 'collapsed');
  const toggle = $('#cardToggle');
  toggle.classList.toggle('is-on', (mode === 'open' || mode === 'collapsed') && isNarrow());
  toggle.textContent = mode === 'open' ? 'Kartı gizle' : 'Kartı aç';
  $('#hint').classList.toggle('is-hidden', mode === 'open');
  updateSafeArea(true);
}

function cardMode() {
  const c = $('#card');
  if (!c.classList.contains('is-shown')) return 'hidden';
  if (c.classList.contains('is-collapsed')) return 'collapsed';
  return c.classList.contains('is-open') ? 'open' : 'cover';
}

function updateSafeArea(animate) {
  if (!stage) return;
  const W = innerWidth, H = innerHeight;
  if (!W || !H) return;
  const top = (isNarrow() ? 120 : 86) / H;
  const mode = cardMode();
  if (isNarrow()) {
    const cardH = $('#card').getBoundingClientRect().height;
    const ch = mode === 'open' || mode === 'cover' ? cardH + 24 : 56;
    // mobilde düğme kartın hemen üstünde dursun
    $('#cardToggle').style.bottom = mode === 'open' ? `calc(${cardH + 26}px + env(safe-area-inset-bottom))` : '';
    stage.setSafeArea({ top, bottom: Math.min(0.5, ch / H) }, animate);
  } else {
    const cw = $('#card').getBoundingClientRect().width + 60;
    stage.setSafeArea({ top, bottom: 40 / H, right: mode === 'hidden' ? 0.05 : Math.min(0.42, cw / W), left: 0.02 }, animate);
  }
}

function present(updateHash) {
  state.center = resolveCenter(state);
  if (updateHash) {
    try { history.replaceState(null, '', `#b=${encodeState(state)}`); } catch { /* file:// bazı tarayıcılarda */ location.hash = `b=${encodeState(state)}`; }
  }
  fillCard();
  $('#present').classList.toggle('is-dark-wrap', state.wrap === 'black');
  setCard('hidden');
  show('present');
  const st = ensureStage();
  scheduleCard(st);
  st.resize();
  st.setState(state);
  updateSafeArea(false);
  st.start();
}

// Kart, sahnenin animasyon saatine bağlıdır: çiçekler bitince (stage.onReveal) belirir.
function scheduleCard(st) {
  clearTimeout(cardTimer);
  st.onReveal = () => {
    // önce kapalı kart belirir, sonra kapağı açılır
    setCard('cover');
    clearTimeout(cardTimer);
    cardTimer = setTimeout(() => setCard('open'), 1100);
  };
}

$('#replayBtn').addEventListener('click', () => {
  if (!stage) return;
  setCard('hidden');
  scheduleCard(stage);
  stage.replay();
  updateSafeArea(false);
});

$('#editBtn').addEventListener('click', () => {
  clearTimeout(cardTimer);
  if (stage) stage.onReveal = null;
  closeShare();
  step = 0;
  renderPage(1);
  show('wizard');
});

$('#cardToggle').addEventListener('click', () => setCard(cardMode() === 'open' ? 'collapsed' : 'open'));

function closeShare() {
  $('#shareMenu').classList.remove('is-open');
  $('#shareBtn').setAttribute('aria-expanded', 'false');
}
$('#shareBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  const open = !$('#shareMenu').classList.contains('is-open');
  $('#shareMenu').classList.toggle('is-open', open);
  $('#shareBtn').setAttribute('aria-expanded', String(open));
});
document.addEventListener('click', (e) => { if (!e.target.closest('#shareMenu')) closeShare(); });

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('is-on'), 2600);
}

$('#copyBtn').addEventListener('click', async () => {
  closeShare();
  const url = location.href.split('#')[0] + '#b=' + encodeState(state);
  try {
    await navigator.clipboard.writeText(url);
    toast('Bağlantı kopyalandı');
  } catch {
    const ta = document.createElement('textarea');
    ta.value = url;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    toast(ok ? 'Bağlantı kopyalandı' : 'Kopyalanamadı; adres çubuğundaki bağlantıyı kullan');
  }
});

$('#downloadBtn').addEventListener('click', () => {
  closeShare();
  const code = encodeState(state);
  const inject = `<script>window.__BUKET__=${JSON.stringify(code)};<\/script>`;
  const clean = ORIGINAL_HTML.replace(/<script>window\.__BUKET__=[^<]*<\/script>/g, '');
  const html = clean.replace(/<head>/i, `<head>${inject}`);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'buket.html';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  toast('Hediye dosyası hazır: buket.html');
});

// Görsel olarak indir: sabit vitrin açısından render + kart ve başlıkla kompozisyon
async function buildImage() {
  if (!stage || !stage.bouquet) return null;
  return composeImage({
    stage,
    note: state.note.trim(), // not boşsa görselde kart olmaz
    from: state.from.trim(),
    dark: state.wrap === 'black',
  });
}

function showImageOverlay(url) {
  const ov = $('#imgOverlay');
  const img = $('#imgOverlayImg');
  if (img.dataset.url) URL.revokeObjectURL(img.dataset.url);
  img.src = url;
  img.dataset.url = url;
  ov.hidden = false;
}

$('#imgOverlayClose').addEventListener('click', () => {
  const img = $('#imgOverlayImg');
  $('#imgOverlay').hidden = true;
  if (img.dataset.url) { URL.revokeObjectURL(img.dataset.url); delete img.dataset.url; }
  img.removeAttribute('src');
});

let imageBusy = false;
$('#imageBtn').addEventListener('click', async () => {
  closeShare();
  if (imageBusy) return;
  imageBusy = true;
  toast('Görsel hazırlanıyor…');
  try {
    const cv = await buildImage();
    if (!cv) throw new Error('sahne yok');
    const res = await saveImage(cv, { onOverlay: showImageOverlay });
    if (res === 'downloaded') toast('Görsel indirildi: buket.png');
    else if (res === 'shared') toast('Görsel paylaşıldı');
    else if (res === 'overlay') toast('Görsele basılı tutup kaydedebilirsin');
  } catch (e) {
    console.warn(e);
    toast('Görsel hazırlanamadı, tekrar dener misin?');
  } finally {
    imageBusy = false;
  }
});

window.addEventListener('resize', () => {
  if (!stage || !$('#present').classList.contains('is-active')) return;
  $('#cardToggle').classList.toggle('is-on', cardMode() !== 'hidden' && isNarrow());
  updateSafeArea(false);
});

// ---------------- Açılış ----------------
function loadIncoming() {
  const m = location.hash.match(/b=([A-Za-z0-9_-]+)/);
  if (m) {
    const s = decodeState(m[1]);
    if (s) return s;
  }
  if (typeof window.__BUKET__ === 'string') {
    const s = decodeState(window.__BUKET__);
    if (s) return s;
  }
  return null;
}

function boot() {
  const incoming = loadIncoming();
  const title = $('#introTitle');
  if (incoming) {
    state = sanitize(incoming);
    $('#introEyebrow').textContent = 'senin için hazırlandı';
    title.textContent = 'Sana bir buket var';
    $('#introLead').textContent = state.from.trim()
      ? `${state.from.trim()} senin için bir buket hazırladı. Açmaya hazır mısın?`
      : 'Senin için özenle hazırlanmış bir buket ve küçük bir not seni bekliyor.';
    $('#startBtn').innerHTML = 'Aç <span class="arrow" aria-hidden="true">&rarr;</span>';
    $('#startBtn').addEventListener('click', () => present(false));
    ensureStage();
  } else {
    $('#startBtn').addEventListener('click', () => {
      step = 0;
      renderPage(1);
      show('wizard');
      ensureStage();
    });
  }
  splitWords(title);
  requestAnimationFrame(() => { if (!document.querySelector('.screen.is-active')) show('intro'); });
}

boot();

// Geliştirme kolaylığı: konsoldan doğrudan sunum (yalnız dev sunucusunda)
if ((import.meta.env.DEV || import.meta.env.VITE_DEBUG)) {
  window.__present = (raw) => { state = sanitize({ ...defaultState(), ...raw }); present(true); };
  // animasyonu atlayıp belirli bir açıdan bakmak için (az: yatay açı, el: yükseklik oranı)
  window.__show = (raw, az = 0, el = 0.32) => {
    if (raw) window.__present(raw);
    const s = stage;
    s.finish();
    s.controls.autoRotate = false;
    const t = s.controls.target;
    const d = s.camera.position.distanceTo(t);
    s.camera.position.set(t.x + Math.sin(az) * d, t.y + d * el, t.z + Math.cos(az) * d);
    s.controls.update();
    s.frame();
  };
  // görsel üretimini dosyaya kaydet (dev sunucusundaki /__snapshot ara katmanı)
  window.__saveSnapshot = async (name = 'buket') => {
    const cv = await buildImage();
    const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
    const res = await fetch(`/__snapshot?name=${encodeURIComponent(name)}`, { method: 'POST', body: blob });
    return res.text();
  };
  // ekran görüntüsü için: arayüzü gizle, animasyonu atla
  window.__V = async (raw, az = 0, el = 0.3) => {
    window.__show(raw, az, el);
    await new Promise((r) => setTimeout(r, 1100));
    clearTimeout(cardTimer);
    setCard('hidden');
    $('.present-top').style.display = 'none';
    $('#present').style.transition = 'none';
    stage.setSafeArea({}, false);
    window.__show(null, az, el);
  };
}
