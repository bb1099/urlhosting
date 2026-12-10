/* LumenPDF v2 — hand-rolled PDF writer + EAN-13. No libraries, no network.
   Multi-page A4: delivery protocols (driver sign-off), barcode sheets, product labels. */
(function (global) {
  /* EAN-13 encoding tables */
  const L = ['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
  const G = ['0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111'];
  const R = ['1110010','1100110','1101100','1000010','1011100','1001110','1010000','1000100','1001000','1110100'];
  const PARITY = ['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];

  function ean13Bits(upc) {
    upc = String(upc);
    if (upc.length !== 13) return null;
    let bits = '101';
    const par = PARITY[parseInt(upc[0], 10)];
    for (let i = 1; i <= 6; i++) bits += (par[i-1] === 'L' ? L : G)[parseInt(upc[i], 10)];
    bits += '01010';
    for (let i = 7; i <= 12; i++) bits += R[parseInt(upc[i], 10)];
    bits += '101';
    return bits;
  }

  const W = 595.28, H = 841.89;
  function esc(s) { return String(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)'); }
  function text(x, y, size, str, bold) {
    return 'BT /' + (bold ? 'F2' : 'F1') + ' ' + size + ' Tf 1 0 0 1 ' + x.toFixed(2) + ' ' + y.toFixed(2) + ' Tm (' + esc(str) + ') Tj ET';
  }
  function line(x1, y1, x2, y2) { return x1 + ' ' + y1 + ' m ' + x2 + ' ' + y2 + ' l S'; }
  function bar(x, y, w, h) { return x.toFixed(2) + ' ' + y.toFixed(2) + ' ' + w.toFixed(2) + ' ' + h.toFixed(2) + ' re f'; }

  function buildPDF(pages) { // pages: array of ops-arrays
    const objects = [];
    objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
    const kids = pages.map((_, i) => (3 + i * 2) + ' 0 R').join(' ');
    objects[2] = '<< /Type /Pages /Kids [' + kids + '] /Count ' + pages.length + ' >>';
    pages.forEach((ops, i) => {
      const content = ops.join('\n');
      objects[3 + i * 2] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Resources << /Font << /F1 1001 0 R /F2 1002 0 R >> >> /Contents ' + (4 + i * 2) + ' 0 R >>';
      objects[4 + i * 2] = '<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream';
    });
    const nPages = pages.length;
    const fontIdx = 3 + nPages * 2;
    objects[fontIdx] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
    objects[fontIdx + 1] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>';
    let pdf = '%PDF-1.4\n';
    const offsets = [];
    const total = fontIdx + 2;
    for (let i = 1; i < total; i++) {
      if (!objects[i]) continue;
      offsets[i] = pdf.length;
      pdf += i + ' 0 obj\n' + objects[i] + '\nendobj\n';
    }
    const xref = pdf.length;
    pdf += 'xref\n0 ' + total + '\n0000000000 65535 f \n';
    for (let i = 1; i < total; i++) pdf += (offsets[i] || 0).toString().padStart(10, '0') + ' 00000 n \n';
    pdf += 'trailer\n<< /Size ' + total + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF';
    return new Blob([pdf], { type: 'application/pdf' });
  }

  const INK = '0.12 0.12 0.14 rg 0.12 0.12 0.14 RG';

  /* one label with EAN-13 barcode; (x,y) = top-left of the label cell */
  function labelOps(ops, x, y, lw, lh, productKey, variantKey, upc, serial) {
    ops.push('0.5 w 0.6 0.6 0.62 RG');
    ops.push('q ' + x.toFixed(2) + ' ' + (y - lh).toFixed(2) + ' ' + lw.toFixed(2) + ' ' + lh.toFixed(2) + ' re S Q');
    ops.push(INK);
    ops.push(text(x + 10, y - 16, 9, productKey.replace('/', ' '), true));
    ops.push(text(x + 10, y - 27, 7.5, variantKey));
    if (serial) ops.push(text(x + 10, y - 38, 7.5, 'Seriale: ' + serial));
    const bits = ean13Bits(upc);
    if (bits) {
      const mw = 1.85, bh = 42, bx = x + 12, by = y - lh + 14;
      for (let b = 0; b < bits.length; b++) if (bits[b] === '1') ops.push(bar(bx + b * mw, by, mw, bh));
      ops.push(text(bx, y - lh + 4, 9, String(upc).replace(/(\d)(\d{6})(\d{6})/, '$1 $2 $3'), true));
    }
  }

  /* labels sheet pages: 2 columns x 6 rows */
  function labelsPages(items) { // items: {productKey, variantKey, upc, serial}
    const pages = [];
    const COLS = 2, ROWS = 6, MX = 36, TOP = H - 50, LW = (W - 2 * MX) / COLS - 10, LH = 108;
    for (let p = 0; p < Math.max(1, Math.ceil(items.length / (COLS * ROWS))); p++) {
      const ops = [INK];
      ops.push(text(MX, H - 34, 13, 'Ottica Lumen — Etichette barcode', true));
      ops.push(text(MX, H - 48, 8, 'foglio ' + (p + 1) + ' · scannerizzabili con Count / POS · EAN-13'));
      for (let i = 0; i < COLS * ROWS; i++) {
        const item = items[p * COLS * ROWS + i];
        if (!item) break;
        const col = i % COLS, row = Math.floor(i / COLS);
        labelOps(ops, MX + col * (LW + 20), TOP - row * (LH + 12), LW, LH, item.productKey, item.variantKey, item.upc, item.serial);
      }
      ops.push(text(MX, 26, 7.5, 'Ottica Lumen · Potenza — generato dal sistema (dati demo)'));
      pages.push(ops);
    }
    return pages;
  }

  /* delivery protocol page 1: for the driver */
  function protocolPage(del, totalUnits) {
    const ops = [INK, '0.7 w'];
    ops.push(text(40, H - 60, 18, 'Protocollo di consegna', true));
    ops.push(text(40, H - 78, 10, 'Ottica Lumen · Via Pretoria 84, Potenza · documento di ricezione merce'));
    ops.push(line(40, H - 90, W - 40, H - 90));
    ops.push(text(40, H - 112, 11, 'Consegna', true)); ops.push(text(140, H - 112, 11, del.id));
    ops.push(text(40, H - 128, 11, 'Fornitore', true)); ops.push(text(140, H - 128, 11, del.supplierName));
    ops.push(text(40, H - 144, 11, 'Data', true)); ops.push(text(140, H - 144, 11, new Date().toLocaleDateString('it-IT')));
    ops.push(text(40, H - 160, 11, 'Totale unita', true)); ops.push(text(140, H - 160, 11, String(totalUnits)));
    ops.push(text(40, H - 186, 10, 'Contenuto previsto', true));
    let y = H - 202;
    del.lines.forEach(l => {
      ops.push(text(40, y, 9.5, l.productKey.replace('/', ' ') + '  ·  ' + l.variantKey + '  ·  ×' + l.qty));
      y -= 15;
    });
    y -= 12;
    ops.push(text(40, y, 9, 'Il corriere consegna i colli indicati. Il personale scannerizza ogni etichetta EAN-13', false));
    ops.push(text(40, y - 12, 9, 'del foglio allegato in Count (Fotocamera) al momento della ricezione.', false));
    y -= 60;
    ops.push(text(40, y, 9, 'Firma corriere', false));
    ops.push(text(W - 220, y, 9, 'Firma ricevente (negozio)', false));
    ops.push(line(40, y - 8, 240, y - 8));
    ops.push(line(W - 220, y - 8, W - 40, y - 8));
    ops.push(text(40, 26, 7.5, 'Ottica Lumen · Potenza — generato dal sistema (dati demo)'));
    return ops;
  }

  /* full delivery doc: protocol page + barcode pages (one label per expected unit) */
  function deliveryDoc(del) {
    const items = [];
    del.lines.forEach(l => { for (let i = 0; i < l.qty; i++) items.push({ productKey: l.productKey, variantKey: l.variantKey, upc: l.upc, serial: null }); });
    const pages = [protocolPage(del, items.length)].concat(labelsPages(items));
    return buildPDF(pages);
  }

  /* product labels for existing units (Etichette app): EAN-13 + serial */
  function unitsLabelsDoc(units) {
    const items = units.map(u => ({ productKey: u.productKey, variantKey: u.variantKey, upc: u.upc, serial: u.serial }));
    return buildPDF(labelsPages(items));
  }

  /* catalog demo sheet: one label per catalog UPC */
  function catalogSheetDoc() {
    return null; // built by caller with products data
  }
  function catalogDoc(products) {
    const items = [];
    products.forEach(p => p.variants.forEach(v => items.push({ productKey: p.brand + '/' + p.model, variantKey: v.color + '/' + v.size, upc: v.upc, serial: null })));
    return buildPDF(labelsPages(items));
  }

  function download(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  global.LumenPDF = { deliveryDoc, unitsLabelsDoc, catalogDoc, ean13Bits, buildPDF, download };
})(window);
