// Küçük, elle çizilmiş SVG çiçek simgeleri (emoji yok).
const S = (inner, vb = '0 0 44 44') => `<svg viewBox="${vb}" aria-hidden="true">${inner}</svg>`;
const INK = '#4a1320';

function rose(c) {
  return S(`
    <path d="M22 41 V30" stroke="#557440" stroke-width="1.2" fill="none"/>
    <path d="M22 35 c-4 -1 -6 -3 -7 -6 c4 0 6 2 7 5" fill="#6f8f5a"/>
    <circle cx="22" cy="18" r="12" fill="${c}"/>
    <path d="M22 18 m0 -1.8 a1.8 1.8 0 1 1 -1.8 1.8 a3.8 3.8 0 0 1 3.8 -3.8 a5.8 5.8 0 0 1 5.8 5.8 a7.8 7.8 0 0 1 -7.8 7.8 a9.6 9.6 0 0 1 -9.6 -9.6"
      fill="none" stroke="${INK}" stroke-opacity=".32" stroke-width="1" stroke-linecap="round"/>`);
}

function tulip(c) {
  return S(`
    <path d="M22 42 V26" stroke="#557440" stroke-width="1.2" fill="none"/>
    <path d="M22 38 c-6 -2 -9 -7 -9 -13 c5 2 8 6 9 11" fill="#6f8f5a"/>
    <path d="M12 9 c0 10 3 17 10 17 c7 0 10 -7 10 -17 l-5 5 l-5 -8 l-5 8 z" fill="${c}"/>
    <path d="M17 14 l5 -8 l5 8" fill="none" stroke="${INK}" stroke-opacity=".25"/>`);
}

function daisy() {
  let p = '';
  for (let i = 0; i < 14; i++) p += `<ellipse cx="22" cy="10" rx="2.6" ry="8" fill="#fbf8f1" stroke="#d9cfc3" stroke-width=".6" transform="rotate(${(i * 360) / 14} 22 20)"/>`;
  return S(`${p}<circle cx="22" cy="20" r="5" fill="#e8ad1c"/><circle cx="22" cy="20" r="5" fill="none" stroke="#b9770f" stroke-width=".8"/>`);
}

function sunflower() {
  let p = '';
  for (let i = 0; i < 16; i++) p += `<path d="M22 2 c3 4 3 8 0 11 c-3 -3 -3 -7 0 -11z" fill="#f2b623" transform="rotate(${(i * 360) / 16} 22 22)"/>`;
  return S(`${p}<circle cx="22" cy="22" r="8.5" fill="#3d2711"/><circle cx="22" cy="22" r="5" fill="none" stroke="#6b4a22" stroke-dasharray="1 1.6"/>`);
}

function lavender() {
  let b = '';
  for (let i = 0; i < 7; i++) {
    const y = 6 + i * 3.2;
    const s = 1 - i * 0.05;
    b += `<ellipse cx="${19.6}" cy="${y}" rx="${2.2 * s}" ry="${3 * s}" fill="#8c6fb8" transform="rotate(-25 19.6 ${y})"/><ellipse cx="24.4" cy="${y}" rx="${2.2 * s}" ry="${3 * s}" fill="#7a5aa6" transform="rotate(25 24.4 ${y})"/>`;
  }
  return S(`<path d="M22 42 V6" stroke="#557440" stroke-width="1.2"/>${b}<ellipse cx="22" cy="3.6" rx="1.6" ry="2.4" fill="#a68bd2"/>`);
}

function gyp() {
  const pts = [[12, 14], [16, 9], [21, 12], [26, 8], [31, 13], [14, 20], [20, 18], [27, 17], [33, 20], [23, 6], [18, 24], [29, 23]];
  const st = pts.map(([x, y]) => `<path d="M22 40 Q22 30 ${x} ${y}" stroke="#7d9566" stroke-width=".6" fill="none"/>`).join('');
  const dots = pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.1" fill="#fbf8f3" stroke="#cfc6ba" stroke-width=".5"/>`).join('');
  return S(st + dots);
}

function eucalyptus() {
  let l = '';
  const leaves = [[15, 34, 5.5], [29, 30, 5.2], [16, 23, 4.6], [28, 19, 4.2], [18, 12, 3.6], [26, 8, 3.2]];
  for (const [x, y, r] of leaves) l += `<circle cx="${x}" cy="${y}" r="${r}" fill="#8ea89c" stroke="#6f8f84" stroke-width=".6"/>`;
  return S(`<path d="M22 43 C 21 30, 23 18, 22 4" stroke="#6d5a48" stroke-width="1.1" fill="none"/>${l}`);
}

// Lilyum: geriye kıvrık altı sivri yaprak, ortada koyu kalp ve uzun stamenler
function lily(c) {
  const petal = c.petal || '#fbf8f1';
  const heart = c.heart || '#e9edc9';
  const spot = c.spot;
  let p = '';
  for (let i = 0; i < 6; i++) {
    p += `<g transform="rotate(${i * 60} 22 22)">
      <path d="M22 22 C 17 16, 17 8, 22 1.5 C 23.5 5, 26.5 7, 25.5 4.5 C 27 10, 26 16, 22 22 Z" fill="${petal}" stroke="rgba(74,19,32,.28)" stroke-width=".6"/>
      <path d="M22 21 C 21 16, 21 11, 22 7" stroke="${heart}" stroke-width="3" stroke-linecap="round" fill="none" opacity=".9"/>
      ${spot ? `<circle cx="20.8" cy="13" r=".7" fill="${spot}"/><circle cx="23.1" cy="15.5" r=".6" fill="${spot}"/><circle cx="21.6" cy="10" r=".5" fill="${spot}"/>` : ''}
    </g>`;
  }
  let st = '';
  for (let i = 0; i < 6; i++) {
    const ang = ((i * 60 + 30) * Math.PI) / 180;
    const x = 22 + Math.cos(ang) * 9, y = 22 + Math.sin(ang) * 9;
    st += `<path d="M22 22 Q ${(22 + x) / 2 + 1} ${(22 + y) / 2 - 1} ${x.toFixed(1)} ${y.toFixed(1)}" stroke="#b9c48a" stroke-width=".7" fill="none"/><ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="1.8" ry=".9" fill="#9a4515" transform="rotate(${i * 60 + 30} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
  }
  return S(p + st + `<circle cx="22" cy="22" r="1.4" fill="#8aa05c"/>`);
}

export function flowerIcon(group, color) {
  switch (group) {
    case 'rose': return rose(color);
    case 'tulip': return tulip(color);
    case 'lily': return lily(color);
    case 'daisy': return daisy();
    case 'sunflower': return sunflower();
    case 'lavender': return lavender();
    case 'gyp': return gyp();
    case 'eucalyptus': return eucalyptus();
    default: return '';
  }
}

// Ambalaj önizlemesi: kağıt koni silüeti
export function wrapArt(w) {
  return `<svg viewBox="0 0 80 90" aria-hidden="true">
    <path d="M10 22 Q 20 12 28 20 Q 34 8 44 18 Q 54 8 60 20 Q 68 12 72 24 L 44 72 L 36 72 Z" fill="${w.inner}" stroke="rgba(0,0,0,.08)"/>
    <path d="M4 30 Q 16 22 24 32 L 40 76 Z" fill="${w.outer}" stroke="rgba(0,0,0,.12)"/>
    <path d="M76 30 Q 64 22 56 32 L 40 76 Z" fill="${w.outerBack}" stroke="rgba(0,0,0,.12)"/>
    <path d="M18 30 Q 40 40 62 30 L 42 76 L 38 76 Z" fill="${w.outer}" stroke="rgba(0,0,0,.12)"/>
    <path d="M36 76 L 34 88 M 44 76 L 46 88" stroke="#557440" stroke-width="1.4"/>
  </svg>`;
}

// Düzen önizlemeleri
export function layoutArt(kind) {
  const golden = Math.PI * (3 - Math.sqrt(5));
  const cols = ['#a3202f', '#e597a6', '#f2b623', '#8c6fb8', '#efe7da'];
  let out = '';
  const n = 26;
  for (let i = 0; i < n; i++) {
    const r = Math.sqrt(i / n) * 34;
    const a = i * golden;
    const x = 40 + Math.cos(a) * r;
    const y = 40 + Math.sin(a) * r;
    let c;
    if (i === 0) c = cols[0];
    else if (kind === 'rings') c = cols[1 + Math.min(3, Math.floor((i / n) * 4))];
    else c = cols[(i * 7 + 3) % cols.length];
    out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${i === 0 ? 6.5 : 5}" fill="${c}" stroke="rgba(74,19,32,.18)" stroke-width=".6"/>`;
  }
  return `<svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="39" fill="none" stroke="rgba(107,30,46,.15)"/>${out}</svg>`;
}
