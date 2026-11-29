// Buketin "vitrin" görselini 2D canvas'ta kompoze eder ve indirir / paylaşır.

const SERIF = '"Cormorant Garamond", "Cormorant", "EB Garamond", "Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", "Hoefler Text", Georgia, serif';
const SANS = '"Avenir Next", "Segoe UI", "Helvetica Neue", -apple-system, system-ui, sans-serif';

export const SNAP_W = 1080;
export const SNAP_H = 1350;

// Uygulamadaki sunum arka planının (CSS) canvas karşılığı
function paintBackground(ctx, W, H, dark) {
  const lin = ctx.createLinearGradient(0, 0, 0, H);
  if (dark) {
    lin.addColorStop(0, '#efd1c8');
    lin.addColorStop(0.55, '#d79a98');
    lin.addColorStop(1, '#8d3e4f');
  } else {
    lin.addColorStop(0, '#f2d7cf');
    lin.addColorStop(0.55, '#e2aaa6');
    lin.addColorStop(1, '#a45563');
  }
  ctx.fillStyle = lin;
  ctx.fillRect(0, 0, W, H);
  if (!dark) {
    const bottom = ctx.createRadialGradient(W / 2, H, 0, W / 2, H, H * 0.75);
    bottom.addColorStop(0, 'rgba(185,112,122,0.9)');
    bottom.addColorStop(1, 'rgba(185,112,122,0)');
    ctx.fillStyle = bottom;
    ctx.fillRect(0, 0, W, H);
  }
  // merkezde sıcak ışık halesi (elips)
  ctx.save();
  ctx.translate(W / 2, H * 0.42);
  ctx.scale(1, 0.85);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, W * 0.62);
  glow.addColorStop(0, 'rgba(255,244,236,0.95)');
  glow.addColorStop(0.45, 'rgba(246,214,205,0.6)');
  glow.addColorStop(1, 'rgba(246,214,205,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-W, -H, W * 2, H * 2);
  ctx.restore();
}

// Harf aralıklı küçük başlık (Safari'de ctx.letterSpacing olmayabilir)
function spacedText(ctx, text, cx, y, spacing) {
  const chars = [...text];
  const widths = chars.map((c) => ctx.measureText(c).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1);
  let x = cx - total / 2;
  ctx.textAlign = 'left';
  chars.forEach((c, i) => {
    ctx.fillText(c, x, y);
    x += widths[i] + spacing;
  });
}

function wrapLines(ctx, text, maxW) {
  const out = [];
  for (const para of text.split(/\n/)) {
    const words = para.split(/\s+/).filter(Boolean);
    let line = '';
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width <= maxW || !line) line = test;
      else { out.push(line); line = w; }
      // çok uzun tek kelimeyi böl
      while (ctx.measureText(line).width > maxW && line.length > 1) {
        let k = line.length - 1;
        while (k > 1 && ctx.measureText(line.slice(0, k)).width > maxW) k--;
        out.push(line.slice(0, k));
        line = line.slice(k);
      }
    }
    out.push(line);
  }
  return out.filter((l, i, a) => l || (i > 0 && i < a.length - 1));
}

// Not kartı: krem, ince altın iç çerçeve, hafif gölge, hafif eğik
function drawCard(ctx, W, H, note, from) {
  const cardW = 430;
  const pad = 40;
  const textW = cardW - pad * 2;
  let size = 33;
  let lines;
  for (;;) {
    ctx.font = `italic 400 ${size}px ${SERIF}`;
    lines = wrapLines(ctx, note, textW);
    if (lines.length <= 7 || size <= 24) break;
    size -= 2;
  }
  if (lines.length > 9) { lines = lines.slice(0, 9); lines[8] = lines[8].replace(/\s*\S*$/, '') + '…'; }
  const lh = Math.round(size * 1.38);
  const eyebrowH = 44;
  const fromH = from ? 56 : 0;
  const cardH = pad + eyebrowH + lines.length * lh + 8 + fromH + pad - 6;
  const x = W - cardW - 46;
  const y = H - cardH - 56;

  ctx.save();
  ctx.translate(x + cardW / 2, y + cardH / 2);
  ctx.rotate((-1.6 * Math.PI) / 180);
  ctx.translate(-cardW / 2, -cardH / 2);
  ctx.shadowColor = 'rgba(74,19,32,0.38)';
  ctx.shadowBlur = 46;
  ctx.shadowOffsetY = 20;
  ctx.fillStyle = '#fcf8f3';
  ctx.fillRect(0, 0, cardW, cardH);
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(176,137,87,0.45)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(12.5, 12.5, cardW - 25, cardH - 25);

  ctx.fillStyle = '#b08957';
  ctx.font = `500 15px ${SANS}`;
  ctx.textBaseline = 'alphabetic';
  const eyebrow = 'SEVGİYLE';
  let ex = pad;
  for (const c of eyebrow) { ctx.fillText(c, ex, pad + 18); ex += ctx.measureText(c).width + 5; }

  ctx.fillStyle = '#34191f';
  ctx.font = `italic 400 ${size}px ${SERIF}`;
  ctx.textAlign = 'left';
  lines.forEach((l, i) => ctx.fillText(l, pad, pad + eyebrowH + size + i * lh));

  if (from) {
    ctx.fillStyle = '#6b1e2e';
    ctx.font = `italic 400 ${Math.round(size * 0.97)}px ${SERIF}`;
    ctx.textAlign = 'right';
    ctx.fillText(`— ${from}`, cardW - pad, cardH - pad + 4);
  }
  ctx.restore();
}

/**
 * Görseli üretir. bouquetCanvas: stage.snapshot() çıktısı (saydam arka plan).
 */
export async function composeImage({ stage, note, from, dark }) {
  try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch { /* yok say */ }
  const W = SNAP_W, H = SNAP_H;
  const hasCard = Boolean(note && note.trim());
  const shot = stage.snapshot(W, H, { top: 190, bottom: 36, shiftX: hasCard ? -70 : 0 });
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');
  paintBackground(ctx, W, H, dark);
  if (shot) ctx.drawImage(shot, 0, 0);

  // başlık
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#4a1320';
  ctx.font = `italic 400 92px ${SERIF}`;
  ctx.fillText('Senin için', W / 2, 118);
  ctx.fillStyle = 'rgba(74,19,32,0.62)';
  ctx.font = `500 16px ${SANS}`;
  const sub = (from && from.trim() ? `${from.trim()} hazırladı` : 'sevgiyle hazırlandı').toLocaleUpperCase('tr-TR');
  spacedText(ctx, sub, W / 2, 158, 6);

  if (hasCard) drawCard(ctx, W, H, note.trim(), (from || '').trim());
  return cv;
}

function canvasToBlob(cv) {
  return new Promise((resolve, reject) => {
    cv.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob başarısız'))), 'image/png');
  });
}

const isIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isTouch = () => matchMedia('(pointer: coarse)').matches;

/**
 * Kaydetme akışı: mobilde paylaşım menüsü, masaüstünde doğrudan indirme,
 * ikisi de olmazsa görseli üst katmanda gösterip "basılı tut, kaydet" ipucu.
 * Dönüş: 'shared' | 'downloaded' | 'overlay' | 'cancelled'
 */
export async function saveImage(cv, { onOverlay } = {}) {
  const blob = await canvasToBlob(cv);
  const file = typeof File === 'function' ? new File([blob], 'buket.png', { type: 'image/png' }) : null;
  if (isTouch() && file && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Senin için bir buket' });
      return 'shared';
    } catch (e) {
      if (e && e.name === 'AbortError') return 'cancelled';
      // paylaşım başarısızsa aşağıdaki yollara düş
    }
  }
  const url = URL.createObjectURL(blob);
  if (isIOS()) {
    onOverlay && onOverlay(url);
    return 'overlay';
  }
  const a = document.createElement('a');
  a.href = url;
  a.download = 'buket.png';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 4000);
  return 'downloaded';
}
