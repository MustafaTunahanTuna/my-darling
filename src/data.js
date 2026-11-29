// Katalog, varsayılan seçimler ve URL kodlama yardımcıları.

export const MAX_PER_TYPE = 15;
export const MAX_TOTAL = 40;
export const NOTE_MAX = 200;
export const FROM_MAX = 40;

// kind: 'head' => buketin gövdesini oluşturan çiçek, 'filler' => dolgu / yeşillik
export const FLOWERS = [
  { id: 'roseRed', name: 'Kırmızı Gül', note: 'Tutkunun en eski dili', kind: 'head', group: 'rose', color: '#9e1b2c', swatch: '#a3202f' },
  { id: 'rosePink', name: 'Pembe Gül', note: 'Zarafet ve şükran', kind: 'head', group: 'rose', color: '#e58fa0', swatch: '#e597a6' },
  { id: 'roseWhite', name: 'Beyaz Gül', note: 'Saf, sessiz bir söz', kind: 'head', group: 'rose', color: '#f4eee4', swatch: '#efe7da' },
  { id: 'tulip', name: 'Lale', note: 'Kusursuz bir aşk', kind: 'head', group: 'tulip', swatch: '#e7829a', colorKey: 'tulipColor' },
  { id: 'lily', name: 'Lilyum', note: 'Asalet ve derin bir tutku', kind: 'head', group: 'lily', swatch: '#f4ede2', colorKey: 'lilyColor' },
  { id: 'daisy', name: 'Papatya', note: 'Masumiyet, neşe', kind: 'head', group: 'daisy', swatch: '#f7f3ea' },
  { id: 'sunflower', name: 'Ayçiçeği', note: 'Hep sana dönük', kind: 'head', group: 'sunflower', swatch: '#f2b623' },
  { id: 'lavender', name: 'Lavanta', note: 'Huzur ve bağlılık', kind: 'head', group: 'lavender', swatch: '#8c6fb8' },
  { id: 'gyp', name: 'Cipso', note: 'Bulut gibi dolgu', kind: 'filler', group: 'gyp', swatch: '#fbf8f3' },
  { id: 'eucalyptus', name: 'Okaliptüs', note: 'Gümüşi yeşillik', kind: 'filler', group: 'eucalyptus', swatch: '#8fa79c' },
];

export const FLOWER_BY_ID = Object.fromEntries(FLOWERS.map((f) => [f.id, f]));

export const TULIP_COLORS = [
  { id: 'pink', name: 'Pembe', color: '#e9849c' },
  { id: 'yellow', name: 'Sarı', color: '#f3c94b' },
  { id: 'purple', name: 'Mor', color: '#7d4b8f' },
  { id: 'white', name: 'Beyaz', color: '#f5efe6' },
  { id: 'red', name: 'Kırmızı', color: '#c3283a' },
];

// Lilyum: petal = yaprak zemin rengi, heart = orta (taban) rengi, spot = benek rengi
export const LILY_COLORS = [
  { id: 'white', name: 'Beyaz', hint: 'Casablanca', color: '#f6f1e8', petal: '#fbf8f1', heart: '#e9edc9', spot: null },
  { id: 'pink', name: 'Pembe', hint: 'Stargazer', color: '#e07a9c', petal: '#f4c6d4', heart: '#c42d68', spot: '#8e1748' },
  { id: 'orange', name: 'Turuncu', hint: 'Kaplan', color: '#ef8a2c', petal: '#f59a3a', heart: '#e2701c', spot: '#5a2410' },
];

export const COLOR_OPTIONS = { tulipColor: TULIP_COLORS, lilyColor: LILY_COLORS };

export const WRAPS = [
  { id: 'kraft', name: 'Kraft', note: 'Doğal, sıcak', outer: '#b3845a', outerBack: '#c9a27a', inner: '#efe5d6', innerBack: '#f6efe4', rough: 0.92 },
  { id: 'pink', name: 'Pudra Pembe', note: 'Yumuşak, romantik', outer: '#e2aeb2', outerBack: '#eec7c7', inner: '#f7e9e5', innerBack: '#fbf2ef', rough: 0.8 },
  { id: 'cream', name: 'Krem', note: 'Sade, zamansız', outer: '#ebe1cf', outerBack: '#f3ece0', inner: '#fbf8f2', innerBack: '#fffdf9', rough: 0.85 },
  { id: 'black', name: 'Gece Siyahı', note: 'Şık, iddialı', outer: '#1f1b1d', outerBack: '#2c2729', inner: '#e3d3c4', innerBack: '#efe4d8', rough: 0.6 },
];

export const RIBBONS = [
  { id: 'bordeaux', name: 'Bordo', color: '#6d1a2a' },
  { id: 'blush', name: 'Pudra', color: '#e7b9b6' },
  { id: 'ivory', name: 'Fildişi', color: '#f4ecdd' },
  { id: 'gold', name: 'Altın', color: '#c49a55' },
  { id: 'sage', name: 'Adaçayı', color: '#93a38a' },
  { id: 'black', name: 'Siyah', color: '#1b1819' },
];

export const LAYOUTS = [
  { id: 'mixed', name: 'Karışık', note: 'Doğal, bahçeden yeni toplanmış gibi' },
  { id: 'rings', name: 'Halkalar', note: 'Ortadan dışa, tür tür halkalar' },
];

export function defaultState() {
  return {
    v: 1,
    counts: {
      roseRed: 7,
      rosePink: 4,
      roseWhite: 0,
      tulip: 0,
      daisy: 3,
      sunflower: 0,
      lavender: 3,
      lily: 0,
      gyp: 5,
      eucalyptus: 4,
    },
    tulipColor: 'pink',
    lilyColor: 'white',
    center: 'roseRed',
    layout: 'mixed',
    wrap: 'kraft',
    ribbon: 'bordeaux',
    note: '',
    from: '',
  };
}

export function totalCount(state) {
  return Object.values(state.counts).reduce((a, b) => a + b, 0);
}

export function headCount(state) {
  return FLOWERS.filter((f) => f.kind === 'head').reduce((a, f) => a + (state.counts[f.id] || 0), 0);
}

// Merkez çiçeği, adedi olan bir "head" türü olmalı; değilse ilk uygun türe düşer.
export function resolveCenter(state) {
  const heads = FLOWERS.filter((f) => f.kind === 'head' && state.counts[f.id] > 0);
  if (!heads.length) return null;
  if (heads.some((f) => f.id === state.center)) return state.center;
  return heads[0].id;
}

// Dışarıdan gelen (hash / gömülü) veriyi güvenli biçimde normalize eder.
export function sanitize(raw) {
  const s = defaultState();
  if (!raw || typeof raw !== 'object') return s;
  const counts = {};
  let total = 0;
  for (const f of FLOWERS) {
    let n = Number(raw.counts && raw.counts[f.id]);
    if (!Number.isFinite(n)) n = 0;
    n = Math.max(0, Math.min(MAX_PER_TYPE, Math.round(n)));
    if (total + n > MAX_TOTAL) n = Math.max(0, MAX_TOTAL - total);
    total += n;
    counts[f.id] = n;
  }
  s.counts = counts;
  const pick = (val, list, fallback) => (list.some((x) => x.id === val) ? val : fallback);
  s.tulipColor = pick(raw.tulipColor, TULIP_COLORS, s.tulipColor);
  s.lilyColor = pick(raw.lilyColor, LILY_COLORS, s.lilyColor);
  s.layout = pick(raw.layout, LAYOUTS, s.layout);
  s.wrap = pick(raw.wrap, WRAPS, s.wrap);
  s.ribbon = pick(raw.ribbon, RIBBONS, s.ribbon);
  s.center = typeof raw.center === 'string' && FLOWER_BY_ID[raw.center] ? raw.center : s.center;
  s.note = typeof raw.note === 'string' ? raw.note.slice(0, NOTE_MAX) : '';
  s.from = typeof raw.from === 'string' ? raw.from.slice(0, FROM_MAX) : '';
  return s;
}

// UTF-8 güvenli, URL dostu base64.
export function encodeState(state) {
  const json = JSON.stringify(state);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeState(str) {
  try {
    let b64 = str.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return sanitize(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    return null;
  }
}
