/* Lumen Optik — shared data layer (prototype)
   Master DB in localStorage. One origin, five apps, one source of truth. */
(function (global) {
  const KEY = 'lumen_db_v1';
  const now = () => new Date().toISOString();

  /* ---------- SEED CATALOG (Frames-Data-style; demo data) ---------- */
  const SEED_PRODUCTS = [
    { brand: 'Ray-Ban',  model: 'RB2140',  name: 'Original Wayfarer', upcPrefix: 'RB2140', wholesale: 68,  retail: 149,
      shapes: { lens: 'round', color: '#1a1a1a' }, variants: [
        { color: '901 Schwarz', size: 47, upc: '0805289448901' },
        { color: '901 Schwarz', size: 50, upc: '0805289448902' },
        { color: '902 Tortoise', size: 47, upc: '0805289448919' } ] },
    { brand: 'Ray-Ban',  model: 'RB5234',  name: 'Optics rectangle', upcPrefix: 'RB5234', wholesale: 74,  retail: 159,
      shapes: { lens: 'rect', color: '#233040' }, variants: [
        { color: '8078 Schwarz', size: 52, upc: '0805289558801' },
        { color: '2000 Havanne', size: 52, upc: '0805289558818' } ] },
    { brand: 'Gucci',    model: 'GG0061S', name: 'Square sunglasses', upcPrefix: 'GG0061', wholesale: 145, retail: 329,
      shapes: { lens: 'rect', color: '#111111' }, variants: [
        { color: '807 Schwarz', size: 58, upc: '0889652123401' },
        { color: '04P4 Gold/Braun', size: 58, upc: '0889652123418' } ] },
    { brand: 'Oakley',   model: 'OX8046',  name: 'Convex', upcPrefix: 'OX8046', wholesale: 92, retail: 199,
      shapes: { lens: 'wrap', color: '#2d4a3e' }, variants: [
        { color: '4054 Slate', size: 56, upc: '0888392446601' } ] },
    { brand: 'Persol',   model: 'PO3007S', name: 'Cellor edition', upcPrefix: 'PO3007', wholesale: 118, retail: 259,
      shapes: { lens: 'round', color: '#5a3a22' }, variants: [
        { color: '95/58 Tortoise', size: 58, upc: '0809913445701' } ] },
    { brand: 'Tom Ford', model: 'TH1352',  name: 'Optics classic', upcPrefix: 'TH1352', wholesale: 132, retail: 289,
      shapes: { lens: 'rect', color: '#3a2a1a' }, variants: [
        { color: 'FMV/80 Havanne', size: 80, upc: '0664689911201' } ] },
    { brand: 'Versace',  model: 'VBS142',  name: 'Medusa icon', upcPrefix: 'VBS142', wholesale: 121, retail: 275,
      shapes: { lens: 'cat', color: '#101018' }, variants: [
        { color: '04P4 Schwarz/Gold', size: 54, upc: '0809415533401' } ] },
    { brand: 'Ray-Ban',  model: 'RB3025',  name: 'Aviator classic', upcPrefix: 'RB3025', wholesale: 71, retail: 155,
      shapes: { lens: 'drop', color: '#222' }, variants: [
        { color: '001/58 Gold-Grün', size: 58, upc: '0805289330801' },
        { color: '002/58 Silber-Blau', size: 58, upc: '0805289330818' } ] }
  ];

  const STATUSES = ['RECEIVED','LABELED','FLOOR','HOLD','REPAIR','RESERVED','SOLD','RETURNED'];

  function seedUnits() {
    // Pre-counted demo stock so CRM/POS/Shop have something to show.
    const units = []; let n = 1;
    SEED_PRODUCTS.forEach(p => p.variants.forEach(v => {
      const stock = 2 + (n % 3);
      for (let i = 0; i < stock; i++) {
        const serial = 'LUM-' + String(n).padStart(4, '0') + '-' + serialTail(n);
        units.push({
          serial, upc: v.upc, sku: p.upcPrefix + '-' + v.color.split(' ')[0].replace(/\//g,'') + '-' + v.size,
          productKey: p.brand + '/' + p.model, variantKey: v.color + '/' + v.size,
          status: 'FLOOR', location: 'Wall ' + 'ABC'[n % 3] + ' · Shelf ' + (1 + (n % 4)),
          events: [{ t: now(), type: 'RECEIVED', by: 'seed', note: 'Demo-Vorbestand' },
                   { t: now(), type: 'FLOOR', by: 'seed', note: 'Regalplatziert' }]
        });
        n++;
      }
    }));
    return units;
  }
  let tailCounter = 0;
  function serialTail(n) {
    tailCounter++;
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let t = '';
    let x = n * 7919 + tailCounter;
    for (let i = 0; i < 4; i++) { t += chars[x % chars.length]; x = Math.floor(x / chars.length) + n; }
    return t;
  }

  /* ---------- DB ---------- */
  function load() {
    let db;
    try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { db = null; }
    if (!db || !db.products) {
      db = { products: SEED_PRODUCTS, units: seedUnits(), orders: [], quarant: [],
             countLog: [], meta: { seeded: now(), counts: { scans: 0 } } };
      save(db);
    }
    return db;
  }
  function save(db) { localStorage.setItem(KEY, JSON.stringify(db)); }

  /* ---------- API ---------- */
  const api = {
    STATUSES,
    load, save,
    products() { return load().products; },
    units() { return load().units; },
    orders() { return load().orders; },
    findProductByUPC(upc) {
      for (const p of load().products)
        for (const v of p.variants)
          if (v.upc === upc.trim()) return { product: p, variant: v };
      return null;
    },
    findUnit(serial) {
      const s = serial.trim().toUpperCase();
      return load().units.find(u => u.serial === s) || null;
    },
    variantUnits(productKey, variantKey) {
      return load().units.filter(u => u.productKey === productKey && u.variantKey === variantKey);
    },
    sellableUnits(productKey, variantKey) {
      return this.variantUnits(productKey, variantKey).filter(u => u.status === 'FLOOR');
    },
    countScan(upc, opts) {  // the counting flow entry: UPC -> match or quarantine
      const db = load();
      db.meta.counts.scans++;
      const m = this.findProductByUPC(upc);
      if (!m) {
        db.quarant.push({ upc: upc.trim(), at: now() });
        save(db);
        return { ok: false, reason: 'NO_MATCH', quarantine: true };
      }
      return { ok: true, product: m.product, variant: m.variant };
    },
    createUnit(upc, location, by) {  // confirm in counting app
      const db = load();
      const m = this.findProductByUPC(upc);
      if (!m) return { ok: false };
      const n = db.units.length + 1;
      const serial = 'LUM-' + String(n).padStart(4, '0') + '-' + serialTail(n);
      const v = m.variant, p = m.product;
      db.units.push({
        serial, upc: v.upc, sku: p.upcPrefix + '-' + v.color.split(' ')[0].replace(/\//g,'') + '-' + v.size,
        productKey: p.brand + '/' + p.model, variantKey: v.color + '/' + v.size,
        status: 'FLOOR', location: location || 'Wall A · Shelf 1',
        events: [{ t: now(), type: 'RECEIVED', by: by || 'count', note: 'Erstzählung' },
                 { t: now(), type: 'FLOOR', by: by || 'count', note: location || '' }]
      });
      db.countLog.push({ at: now(), upc: v.upc, serial });
      save(db);
      return { ok: true, serial };
    },
    moveUnit(serial, status, location, by, note) {
      const db = load();
      const u = db.units.find(x => x.serial === serial.trim().toUpperCase());
      if (!u) return { ok: false };
      if (status) u.status = status;
      if (location) u.location = location;
      u.events.push({ t: now(), type: status || 'MOVE', by: by || 'system', note: note || location || '' });
      save(db);
      return { ok: true, unit: u };
    },
    sell(serials, customer, by) {  // POS
      const db = load();
      let total = 0, items = [];
      for (const s of serials) {
        const u = db.units.find(x => x.serial === s.trim().toUpperCase());
        if (!u || (u.status !== 'FLOOR' && u.status !== 'RESERVED')) return { ok: false, reason: 'NOT_SELLABLE', serial: s };
        const p = db.products.find(p => p.brand + '/' + p.model === u.productKey);
        const v = p.variants.find(v => v.color + '/' + v.size === u.variantKey);
        total += p.retail;
        items.push({ serial: u.serial, name: p.brand + ' ' + p.model, variant: u.variantKey, price: p.retail });
        u.status = 'SOLD'; u.location = '—';
        u.events.push({ t: now(), type: 'SOLD', by: by || 'pos', note: customer ? 'Kunde: ' + customer : '' });
      }
      const receipt = { id: 'R' + Date.now().toString(36).toUpperCase(), at: now(), items, total, customer: customer || 'Barverkauf' };
      save(db);
      return { ok: true, receipt };
    },
    placeOrder(customer, productKey, variantKey, type) {  // shop: click&collect
      const db = load();
      const avail = db.units.filter(u => u.productKey === productKey && u.variantKey === variantKey && u.status === 'FLOOR');
      if (!avail.length) return { ok: false, reason: 'OUT_OF_STOCK' };
      const u = avail[0];
      u.status = 'RESERVED'; u.location = 'Reserve — Auftrag';
      const order = { id: 'W' + Date.now().toString(36).toUpperCase(), at: now(), customer,
                      productKey, variantKey, unit: u.serial, type: type || 'click-collect', status: 'OPEN' };
      u.events.push({ t: now(), type: 'RESERVED', by: 'webshop', note: 'Auftrag ' + order.id });
      db.orders.push(order);
      save(db);
      return { ok: true, order };
    },
    fulfillOrder(orderId, by) {  // CRM: pick & finish web order
      const db = load();
      const o = db.orders.find(o => o.id === orderId);
      if (!o || o.status !== 'OPEN') return { ok: false };
      const res = this.sell([o.unit], o.customer, by || 'web');
      if (!res.ok) return res;
      o.status = 'FULFILLED'; o.receipt = res.receipt.id;
      save(db);
      return { ok: true, receipt: res.receipt };
    },
    stockByVariant() {  // shop + crm dashboard
      const db = load();
      const out = {};
      db.products.forEach(p => p.variants.forEach(v => {
        const key = p.brand + '/' + p.model + '|' + v.color + '/' + v.size;
        out[key] = { product: p, variant: v,
          onHand: db.units.filter(u => u.productKey === p.brand + '/' + p.model && u.variantKey === v.color + '/' + v.size && u.status !== 'SOLD').length };
      }));
      return out;
    },
    exportJSON() { return JSON.stringify(load(), null, 2); },
    importJSON(str) {
      const db = JSON.parse(str);
      if (!db.products || !db.units) return { ok: false };
      save(db); return { ok: true };
    },
    reset() { localStorage.removeItem(KEY); load(); }
  };

  global.Lumen = api;
})(window);
