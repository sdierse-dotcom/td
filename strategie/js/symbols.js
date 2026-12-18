// Einheiten-Symbole im Stil taktischer Lagekarten

function rrect(cx, x, y, w, h, r) {
  cx.beginPath();
  cx.moveTo(x + r, y); cx.lineTo(x + w - r, y); cx.quadraticCurveTo(x + w, y, x + w, y + r);
  cx.lineTo(x + w, y + h - r); cx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  cx.lineTo(x + r, y + h); cx.quadraticCurveTo(x, y + h, x, y + h - r);
  cx.lineTo(x, y + r); cx.quadraticCurveTo(x, y, x + r, y);
  cx.closePath();
}

export function drawSymbol(cx, cls, era, x, y, w, h, fill, ink = '#fff') {
  const air = cls === 'luft' || cls === 'drohne';
  cx.save();
  cx.lineJoin = 'round'; cx.lineCap = 'round';
  if (air) {
    cx.fillStyle = fill; cx.strokeStyle = 'rgba(0,0,0,.45)'; cx.lineWidth = 1.5;
    cx.beginPath(); cx.arc(x, y, h * 0.62, 0, 7); cx.fill(); cx.stroke();
  } else {
    rrect(cx, x - w / 2, y - h / 2, w, h, 4);
    cx.fillStyle = fill; cx.fill();
    cx.strokeStyle = 'rgba(0,0,0,.45)'; cx.lineWidth = 1.5; cx.stroke();
  }
  cx.strokeStyle = ink; cx.fillStyle = ink; cx.lineWidth = Math.max(1.5, h / 11);
  const l = x - w / 2 + 4, r = x + w / 2 - 4, t = y - h / 2 + 4, b = y + h / 2 - 4;
  cx.beginPath();
  switch (cls) {
    case 'infanterie':
      cx.moveTo(l, t); cx.lineTo(r, b); cx.moveTo(r, t); cx.lineTo(l, b); cx.stroke();
      break;
    case 'fernkampf':
      cx.moveTo(l + 2, b); cx.lineTo(x, t); cx.lineTo(r - 2, b); cx.stroke();
      break;
    case 'schnell':
      if (era >= 3) { cx.ellipse(x, y, (r - l) / 2 - 1, (b - t) / 2 - 1, 0, 0, 7); cx.stroke(); }
      else { cx.moveTo(l, b); cx.lineTo(r, t); cx.stroke(); }
      break;
    case 'artillerie':
      cx.arc(x, y, h * 0.18, 0, 7); cx.fill();
      break;
    case 'flak':
      cx.arc(x, y + h * 0.18, (r - l) / 2.6, Math.PI, 0); cx.stroke();
      cx.beginPath(); cx.arc(x, y + h * 0.12, h * 0.1, 0, 7); cx.fill();
      break;
    case 'luft': {
      const s = h * 0.42;
      cx.moveTo(x - s, y + s * 0.2); cx.lineTo(x, y - s * 0.5); cx.lineTo(x + s, y + s * 0.2);
      cx.moveTo(x, y - s * 0.7); cx.lineTo(x, y + s * 0.7); cx.stroke();
      break;
    }
    case 'drohne': {
      const s = h * 0.36;
      cx.moveTo(x, y - s); cx.lineTo(x + s, y); cx.lineTo(x, y + s); cx.lineTo(x - s, y); cx.closePath(); cx.stroke();
      cx.beginPath(); cx.arc(x, y, h * 0.08, 0, 7); cx.fill();
      break;
    }
    case 'siedler':
      cx.moveTo(x - h * 0.3, y + h * 0.28); cx.lineTo(x - h * 0.3, y - h * 0.02); cx.lineTo(x, y - h * 0.3);
      cx.lineTo(x + h * 0.3, y - h * 0.02); cx.lineTo(x + h * 0.3, y + h * 0.28); cx.closePath(); cx.stroke();
      break;
  }
  cx.restore();
}

export { rrect };
