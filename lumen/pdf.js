/* LumenPDF — hand-rolled EAN-13 + PDF writer. No libraries, no network.
   LumenPDF.deliverySheet(delivery) → downloads a real, printable, scannable PDF. */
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

  /* minimal PDF builder: A4 portrait, Helvetica, vector rects */
  function esc(s) { return String(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)'); }
  const W = 595.28, H = 841.89;

  function buildPDF(ops) {
    const content = ops.join('\n');
    const objects = [];
    objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
    objects[2] = '<< /Type /Pages /Kids [3 0 R] /Count 1 >>';
    objects[3] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>';
    objects[4] = '<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream';
    objects[5] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
    objects[6] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>';
    let pdf = '%PDF-1.4\n';
    const offsets = [];
    for (let i = 1; i <= 6; i++) {
      offsets[i] = pdf.length;
      pdf += i + ' 0 obj\n' + objects[i] + '\nendobj\n';
    }
    const xref = pdf.length;
    pdf += 'xref\n0 7\n0000000000 65535 f \n';
    for (let i = 1; i <= 6; i++) pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
    pdf += 'trailer\n<< /Size 7 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF';
    return pdf;
  }

  function text(x, y, size, str, bold) {
    return 'BT /' + (bold ? 'F2' : 'F1') + ' ' + size + ' Tf 1 0 0 1 ' + x.toFixed(2) + ' ' + y.toFixed(2) + ' Tm (' + esc(str) + ') Tj ET';
  }
  function bar(x, y, w, h) { return x.toFixed(2) + ' ' + y.toFixed(2) + ' ' + w.toFixed(2) + ' ' + h.toFixed(2) + ' re f'; }

  /* sheet: one page of labels, 2 columns, for a delivery's expected units */
  function deliverySheet(delivery) {
    const ops = ['0.15 0.15 0.17 rg']; // dark ink
    ops.push('q');
    ops.push(text(40, H - 46, 16, 'Ottica Lumen — Consegna in arrivo', true));
    ops.push(text(40, H - 64, 10, delivery.id + '  ·  ' + delivery.supplierName + '  ·  foglio barcode per ricezione merce'));
    ops.push(text(40, H - 78, 9, 'Ogni etichetta: EAN-13 scansionabile. Scansiona con Count per registrare l\'unita.'));

    // collect one label per expected unit instance
    const labels = [];
    delivery.lines.forEach(l => { for (let i = 0; i < (l.qty - (l.received || 0)); i++) labels.push(l); });
    const COLS = 2, LW = 250, LH = 92, MX = 40, TOP = H - 100;
    labels.slice(0, 16).forEach((l, i) => {
      const col = i % COLS, row = Math.floor(i / COLS);
      const x = MX + col * (W - 2 * MX) / COLS + 8;
      const y = TOP - (row + 1) * LH - 8;
      ops.push('0.55 0.55 0.58 RG 0.5 w');
      ops.push('q ' + (MX + col * (W - 2 * MX) / COLS) + ' ' + (y - 6) + ' ' + ((W - 2 * MX) / COLS - 8) + ' ' + (LH) + ' re S Q');
      ops.push(text(x, y + LH - 16, 9, l.productKey.replace('/', ' '), true));
      ops.push(text(x, y + LH - 28, 8, l.variantKey + (l.received ? '' : '')));
      // barcode: 95 modules, 1.9pt each ≈ 180pt
      const bits = ean13Bits(l.upc);
      const mw = 1.9, bx = x + 10, by = y + 18, bh = 44;
      for (let b = 0; b < bits.length; b++)
        if (bits[b] === '1') ops.push(bar(bx + b * mw, by, mw, bh));
      ops.push(text(bx, y + 8, 9, String(l.upc).replace(/(\d)(\d{6})(\d{6})/, '$1 $2 $3'), true));
    });
    if (!labels.length) ops.push(text(40, H - 110, 10, 'Nessuna unita in attesa per questa consegna.'));
    ops.push(text(40, 30, 8, 'Ottica Lumen · Potenza — documento generato dal sistema, dati demo', false));
    ops.push('Q');
    const pdf = buildPDF(ops);
    return new Blob([pdf], { type: 'application/pdf' });
  }

  function download(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  global.LumenPDF = { deliverySheet, ean13Bits, download };
})(window);
