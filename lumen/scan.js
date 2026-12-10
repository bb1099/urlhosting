/* Lumen camera scan — BarcodeDetector native, html5-qrcode CDN fallback.
   Usage: LumenScan.openCamera().then(code => ...) */
(function (global) {
  let stream = null, loop = false;
  async function openCamera() {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;inset:0;z-index:100;background:#111;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:20px';
    wrap.innerHTML = '<div style="color:#edede9;font-size:12px;letter-spacing:.2em;text-transform:uppercase">Inquadra il codice</div>' +
      '<video playsinline style="max-width:92vw;max-height:60vh;border:2px solid #edede9"></video>' +
      '<button id="ls-close" style="padding:12px 22px;border:1px solid #edede9;background:none;color:#edede9;font-size:12px;letter-spacing:.15em;text-transform:uppercase;cursor:pointer">Annulla</button>';
    document.body.appendChild(wrap);
    const video = wrap.querySelector('video');
    const close = () => { loop = false; if (stream) stream.getTracks().forEach(t => t.stop()); wrap.remove(); };
    wrap.querySelector('#ls-close').onclick = close;
    return new Promise(resolve => {
      const done = code => { close(); resolve(code); };
      navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then(s => {
        stream = s; video.srcObject = s; video.setAttribute('playsinline', true); video.play();
        if ('BarcodeDetector' in window) {
          const det = new BarcodeDetector({ formats: ['qr_code', 'ean_13', 'ean_8', 'code_128'] });
          loop = true;
          (async function tick() {
            if (!loop) return;
            try { const codes = await det.detect(video); if (codes.length) return done(codes[0].rawValue); } catch (e) {}
            requestAnimationFrame(tick);
          })();
        } else {
          // fallback: html5-qrcode from CDN
          const s2 = document.createElement('script');
          s2.src = 'https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js';
          s2.onload = () => {
            const h = new Html5Qrcode('ls-video-fallback');
            const old = wrap.querySelector('video'); const holder = document.createElement('div'); holder.id = 'ls-video-fallback';
            holder.style.cssText = 'max-width:92vw'; old.replaceWith(holder);
            h.start({ facingMode: 'environment' }, { fps: 10 }, txt => { h.stop().catch(()=>{}); done(txt); }).catch(() => {});
          };
          document.head.appendChild(s2);
        }
      }).catch(() => { alert('Fotocamera non disponibile.'); close(); resolve(null); });
    });
  }
  global.LumenScan = { openCamera };
})(window);
