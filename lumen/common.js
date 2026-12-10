/* Lumen shared UI helpers */
function frameSVG(shape, color, size) {
  const s = size || 120;
  let c = color || '#1a1a1a';
  // on dark backgrounds: lift very dark frame colors to bone
  const m = /^#([0-9a-f]{6})$/i.exec(c);
  if (m) {
    const r = parseInt(m[1].slice(0,2),16), g = parseInt(m[1].slice(2,4),16), b = parseInt(m[1].slice(4,6),16);
    if (0.2126*r + 0.7152*g + 0.0722*b < 110) c = '#d6d6d2';
  }
  let lens = '';
  if (shape === 'round') lens = '<circle cx="30" cy="26" r="16"/><circle cx="74" cy="26" r="16"/>';
  else if (shape === 'rect') lens = '<rect x="14" y="12" width="32" height="28" rx="5"/><rect x="58" y="12" width="32" height="28" rx="5"/>';
  else if (shape === 'wrap') lens = '<path d="M12 30 Q14 10 34 12 L44 20 Q46 34 30 34 Z"/><path d="M92 30 Q90 10 70 12 L60 20 Q58 34 74 34 Z"/>';
  else if (shape === 'cat') lens = '<path d="M12 34 Q12 10 40 14 L44 30 Q42 38 24 36 Z"/><path d="M92 34 Q92 10 64 14 L60 30 Q62 38 80 36 Z"/>';
  else if (shape === 'drop') lens = '<path d="M14 16 Q14 8 26 8 L40 12 Q44 22 36 32 Q22 36 16 28 Z"/><path d="M90 16 Q90 8 78 8 L64 12 Q60 22 68 32 Q82 36 88 28 Z"/>';
  else lens = '<rect x="14" y="12" width="32" height="28" rx="8"/><rect x="58" y="12" width="32" height="28" rx="8"/>';
  return '<svg width="' + s + '" height="' + (s*0.6) + '" viewBox="0 0 104 52" xmlns="http://www.w3.org/2000/svg">' +
    '<g fill="none" stroke="' + c + '" stroke-width="3.5" stroke-linejoin="round">' + lens +
    '<path d="M46 24 Q52 18 58 24"/>' +
    '<path d="M14 22 L2 14 M90 22 L102 14" stroke-width="3"/></g></svg>';
}
function esc(s) { return String(s).replace(/[&<>"]/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m])); }
function eur(n) { return n.toFixed(2).replace('.', ',') + ' €'; }
function statusPill(s) {
  const cls = { FLOOR:'p-mid', RESERVED:'p-dark', HOLD:'p-dark', REPAIR:'p-soft', SOLD:'p-strike', RECEIVED:'p-soft', LABELED:'p-soft', RETURNED:'p-soft' }[s] || 'pill';
  return '<span class="pill ' + cls + '">' + s + '</span>';
}
