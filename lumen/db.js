/* OTTICA LUMEN — Potenza · shared data layer v2 (prototype)
   One master DB in localStorage. Retail package: catalog, serialized units,
   incoming deliveries from suppliers, customer database, web orders,
   click&collect, POS receipts, sourcing requests through partners.
   Everything starts at ZERO: catalog + partners seeded, stock waits to be scanned. */
(function (global) {
  const KEY = 'lumen_db_v2';
  const SESSION_KEY = 'lumen_session_v2';
  const now = () => new Date().toISOString();

  /* ---------- CATALOG (Frames-Data-style; demo data) ---------- */
  const SEED_PRODUCTS = [
    { brand: 'Ray-Ban',  model: 'RB2140',  name: 'Original Wayfarer', upcPrefix: 'RB2140', wholesale: 68,  retail: 149,
      shapes: { lens: 'round', color: '#1a1a1a' }, variants: [
        { color: '901 Nero', size: 47, upc: '0805289448907' },
        { color: '901 Nero', size: 50, upc: '0805289448921' },
        { color: '902 Tortoise', size: 47, upc: '0805289448914' } ] },
    { brand: 'Ray-Ban',  model: 'RB5234',  name: 'Optics rectangle', upcPrefix: 'RB5234', wholesale: 74,  retail: 159,
      shapes: { lens: 'rect', color: '#233040' }, variants: [
        { color: '8078 Nero', size: 52, upc: '0805289558804' },
        { color: '2000 Havana', size: 52, upc: '0805289558811' } ] },
    { brand: 'Gucci',    model: 'GG0061S', name: 'Square sunglasses', upcPrefix: 'GG0061', wholesale: 145, retail: 329,
      shapes: { lens: 'rect', color: '#111111' }, variants: [
        { color: '807 Nero', size: 58, upc: '0889652123400' },
        { color: '04P4 Oro/Marrone', size: 58, upc: '0889652123417' } ] },
    { brand: 'Oakley',   model: 'OX8046',  name: 'Convex', upcPrefix: 'OX8046', wholesale: 92, retail: 199,
      shapes: { lens: 'wrap', color: '#2d4a3e' }, variants: [
        { color: '4054 Slate', size: 56, upc: '0888392446602' } ] },
    { brand: 'Persol',   model: 'PO3007S', name: 'Cellor edition', upcPrefix: 'PO3007', wholesale: 118, retail: 259,
      shapes: { lens: 'round', color: '#5a3a22' }, variants: [
        { color: '95/58 Tortoise', size: 58, upc: '0809913445706' } ] },
    { brand: 'Tom Ford', model: 'TH1352',  name: 'Optics classic', upcPrefix: 'TH1352', wholesale: 132, retail: 289,
      shapes: { lens: 'rect', color: '#3a2a1a' }, variants: [
        { color: 'FMV/80 Havana', size: 80, upc: '0664689911202' } ] },
    { brand: 'Versace',  model: 'VBS142',  name: 'Medusa icon', upcPrefix: 'VBS142', wholesale: 121, retail: 275,
      shapes: { lens: 'cat', color: '#101018' }, variants: [
        { color: '04P4 Nero/Oro', size: 54, upc: '0809415533406' } ] },
    { brand: 'Ray-Ban',  model: 'RB3025',  name: 'Aviator classic', upcPrefix: 'RB3025', wholesale: 71, retail: 155,
      shapes: { lens: 'drop', color: '#222' }, variants: [
        { color: '001/58 Oro-Verde', size: 58, upc: '0805289330806' },
        { color: '002/58 Argento-Blu', size: 58, upc: '0805289330813' } ] }
  ];

  /* ---------- SUPPLIERS & PARTNERS (demo network) ---------- */
  const SEED_PARTNERS = [
    { id: 'SUP-1', kind: 'supplier', name: 'Distribuzione Ottica Italia', city: 'Milano' },
    { id: 'SUP-2', kind: 'supplier', name: 'Vision Group Sud', city: 'Napoli' },
    { id: 'SUP-3', kind: 'supplier', name: 'Marchetti Occhiali', city: 'Roma' },
    { id: 'PAR-1', kind: 'partner',  name: "Ottica del Corso", city: 'Potenza' },
    { id: 'PAR-2', kind: 'partner',  name: 'Centro Ottico Lucano', city: 'Potenza' }
  ];

  const STATUSES = ['RECEIVED','LABELED','FLOOR','HOLD','REPAIR','RESERVED','SOLD','RETURNED'];

  let tailCounter = 0;
  function serialTail(n) {
    tailCounter++;
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let t = '', x = n * 7919 + tailCounter;
    for (let i = 0; i < 4; i++) { t += chars[x % chars.length]; x = Math.floor(x / chars.length) + n; }
    return t;
  }
  function zero() { return { products: SEED_PRODUCTS, partners: SEED_PARTNERS,
    units: [], orders: [], customers: [], deliveries: [], sourcing: [],
    quarant: [], countLog: [], meta: { seeded: now(), counts: { scans: 0 } } }; }

  /* ---------- DB ---------- */
  function load() {
    let db;
    try { db = JSON.parse(global.localStorage.getItem(KEY)); } catch (e) { db = null; }
    if (!db || !db.products) { db = zero(); save(db); }
    return db;
  }
  function save(db) { global.localStorage.setItem(KEY, JSON.stringify(db)); }
  const nid = p => p + Date.now().toString(36).toUpperCase();

  /* ---------- API ---------- */
  const api = {
    STATUSES, load, save,
    products() { return load().products; },
    addProducts(list) {  // catalog import: [{brand, model, name, upcPrefix, wholesale, retail, shapes:{lens,color}, variants:[{color,size,upc}]}]
      const db = load();
      let added = 0;
      (list || []).forEach(p => {
        if (!p.brand || !p.model || !p.variants || !p.variants.length) return;
        if (db.products.some(x => x.brand === p.brand && x.model === p.model)) return;
        if (!p.shapes || !p.shapes.lens) p.shapes = { lens: 'round', color: '#1a1a1a' };
        db.products.push(p); added++;
      });
      save(db);
      return { ok: true, added };
    },
    units() { return load().units; },
    orders() { return load().orders; },
    customers() { return load().customers; },
    deliveries() { return load().deliveries; },
    sourcing() { return load().sourcing; },
    partners() { return load().partners; },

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
    findCustomer(id) { return load().customers.find(c => c.id === id) || null; },
    findDelivery(id) { return load().deliveries.find(d => d.id === id) || null; },

    /* ----- customer auth (demo: client-side session) ----- */
    registerCustomer(name, email, password, phone) {
      const db = load();
      email = (email || '').trim().toLowerCase();
      if (!name || !email || !password || password.length < 4) return { ok: false, reason: 'INVALID' };
      if (db.customers.some(c => (c.email || '').toLowerCase() === email)) return { ok: false, reason: 'EMAIL_TAKEN' };
      let c = db.customers.find(c => c.name.toLowerCase() === name.trim().toLowerCase());
      if (!c) {
        c = { id: 'C' + (1000 + db.customers.length + 1), name: name.trim(), phone: (phone || '').trim(),
              email, password, since: now(), notes: [] }; // demo only: never store plaintext in production
        db.customers.push(c);
      } else { c.email = email; c.password = password; if (phone) c.phone = phone.trim(); }
      save(db);
      return { ok: true, customer: c };
    },
    loginCustomer(email, password) {
      const db = load();
      email = (email || '').trim().toLowerCase();
      const c = db.customers.find(x => (x.email || '').toLowerCase() === email && x.password === password);
      if (!c) return { ok: false, reason: 'BAD_LOGIN' };
      global.localStorage.setItem(SESSION_KEY, c.id);
      return { ok: true, customer: c };
    },
    sessionCustomer() {
      const id = global.localStorage.getItem(SESSION_KEY);
      return id ? this.findCustomer(id) : null;
    },
    logoutCustomer() { global.localStorage.removeItem(SESSION_KEY); return { ok: true }; },

    /* ----- customer database ----- */
    upsertCustomer(name, phone, email, note) {
      const db = load();
      name = (name || '').trim();
      let c = db.customers.find(c => c.name.toLowerCase() === name.toLowerCase());
      if (c) { if (phone) c.phone = phone; if (email) c.email = email; if (note) (c.notes = c.notes || []).push({ t: now(), note }); }
      else { c = { id: 'C' + (1000 + db.customers.length + 1), name, phone: phone || '', email: email || '', since: now(),
                   notes: note ? [{ t: now(), note }] : [] }; db.customers.push(c); }
      c.purchases = db.units.filter(u => u.soldTo === c.id).length;
      c.reservations = db.orders.filter(o => o.customerId === c.id && o.status === 'OPEN').length;
      save(db);
      return { ok: true, customer: c };
    },
    customerHistory(id) {
      const db = load();
      return {
        orders: db.orders.filter(o => o.customerId === id),
        receipts: db.units.filter(u => u.soldTo === id).map(u => ({ serial: u.serial, productKey: u.productKey, variantKey: u.variantKey, when: (u.events.find(e => e.type === 'SOLD') || {}).t })),
        sourcing: db.sourcing.filter(s => s.customerId === id)
      };
    },

    /* ----- incoming deliveries (supplier purchase orders) ----- */
    createDelivery(supplierId, lines, eta) {
      const db = load();
      const sup = db.partners.find(p => p.id === supplierId);
      if (!sup || sup.kind !== 'supplier' || !lines || !lines.length) return { ok: false };
      const d = { id: nid('D'), supplier: supplierId, supplierName: sup.name,
                  eta: eta || '', status: 'EXPECTED',
                  lines: lines.map(l => ({ productKey: l.productKey, variantKey: l.variantKey,
                                           upc: l.upc || null, qty: l.qty || 1, received: 0 })) };
      db.deliveries.push(d); save(db);
      return { ok: true, delivery: d };
    },
    /* scan during receiving: match an open delivery line by UPC */
    matchDeliveryLine(upc) {
      return load().deliveries
        .filter(d => d.status === 'EXPECTED')
        .flatMap(d => d.lines.map(l => ({ d, l })))
        .find(x => x.l.upc === upc.trim() && x.l.received < x.l.qty) || null;
    },
    receiveDeliveryItem(deliveryId, lineIndex) {
      const db = load();
      const d = db.deliveries.find(x => x.id === deliveryId);
      if (!d || d.status !== 'EXPECTED') return { ok: false };
      const l = d.lines[lineIndex];
      if (!l || l.received >= l.qty) return { ok: false };
      l.received++;
      if (d.lines.every(x => x.received >= x.qty)) d.status = 'RECEIVED';
      save(db);
      return { ok: true, delivery: d };
    },

    /* ----- counting / receiving flow ----- */
    countScan(upc) {
      const db = load();
      db.meta.counts.scans++;
      const m = this.findProductByUPC(upc);
      if (!m) { db.quarant.push({ upc: upc.trim(), at: now() }); save(db); return { ok: false, reason: 'NO_MATCH', quarantine: true }; }
      const expected = this.matchDeliveryLine(upc);
      save(db);
      return { ok: true, product: m.product, variant: m.variant, expectedDelivery: expected ? { id: expected.d.id, supplierName: expected.d.supplierName } : null };
    },
    createUnit(upc, location, by, deliveryId) {
      const db = load();
      const m = this.findProductByUPC(upc);
      if (!m) return { ok: false };
      const n = db.units.length + 1;
      const serial = 'LUM-' + String(n).padStart(4, '0') + '-' + serialTail(n);
      const v = m.variant, p = m.product;
      let note = 'Nuovo ingresso';
      if (deliveryId) {
        const d = db.deliveries.find(x => x.id === deliveryId);
        if (d) {
          note = 'Arrivo da ' + d.supplierName + ' (' + d.id + ')';
          const line = d.lines.find(l => l.upc === v.upc);
          if (line && line.received < line.qty) line.received++;
          if (d.lines.every(x => x.received >= x.qty)) d.status = 'RECEIVED';
        }
      }
      db.units.push({
        serial, upc: v.upc, sku: p.upcPrefix + '-' + v.color.split(' ')[0].replace(/\//g,'') + '-' + v.size,
        productKey: p.brand + '/' + p.model, variantKey: v.color + '/' + v.size,
        status: 'FLOOR', location: location || 'Vetrina A',
        events: [{ t: now(), type: 'RECEIVED', by: by || 'count', note },
                 { t: now(), type: 'FLOOR', by: by || 'count', note: location || '' }]
      });
      db.countLog.push({ at: now(), upc: v.upc, serial });
      save(db);
      return { ok: true, serial };
    },

    /* ----- sourcing: not in stock, arrange with partners ----- */
    requestSourcing(customerName, phone, productKey, variantKey, by) {
      const cust = this.upsertCustomer(customerName, phone).customer;
      const db = load();
      const s = { id: nid('R'), at: now(), customerId: cust.id, customerName: cust.name,
                  productKey, variantKey, status: 'OPEN', channel: null, notes: [] };
      db.sourcing.push(s); save(db);
      return { ok: true, sourcing: s, options: db.partners.filter(p => p.kind === 'partner') };
    },
    arrangeSourcing(sourcingId, partnerId) {
      const db = load();
      const s = db.sourcing.find(x => x.id === sourcingId);
      const p = db.partners.find(x => x.id === partnerId);
      if (!s || !p || s.status !== 'OPEN') return { ok: false };
      s.status = 'ARRANGED'; s.channel = partnerId; s.channelName = p.name;
      s.notes.push({ t: now(), note: 'Affidata a ' + p.name + ' (' + p.city + ')' });
      save(db);
      return { ok: true, sourcing: s };
    },

    /* ----- stock, orders, sales ----- */
    variantUnits(productKey, variantKey) {
      return load().units.filter(u => u.productKey === productKey && u.variantKey === variantKey);
    },
    sellableUnits(productKey, variantKey) {
      return this.variantUnits(productKey, variantKey).filter(u => u.status === 'FLOOR');
    },
    stockByVariant() {
      const db = load(); const out = {};
      db.products.forEach(p => p.variants.forEach(v => {
        const key = p.brand + '/' + p.model + '|' + v.color + '/' + v.size;
        out[key] = { product: p, variant: v,
          onHand: db.units.filter(u => u.productKey === p.brand + '/' + p.model && u.variantKey === v.color + '/' + v.size && u.status !== 'SOLD').length };
      }));
      return out;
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
    sell(serials, customerName, by, customerId) {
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
        const cust = customerId ? customerId : null;
        u.soldTo = cust;
        u.events.push({ t: now(), type: 'SOLD', by: by || 'pos', note: customerName ? 'Cliente: ' + customerName : '' });
      }
      const receipt = { id: 'R' + Date.now().toString(36).toUpperCase(), at: now(), items, total, customer: customerName || 'Vendita al banco', customerId: customerId || null };
      save(db);
      return { ok: true, receipt };
    },
    placeOrder(customerName, productKey, variantKey, type, phone) {
      const cust = this.upsertCustomer(customerName, phone).customer;
      const db = load();
      const avail = db.units.filter(u => u.productKey === productKey && u.variantKey === variantKey && u.status === 'FLOOR');
      if (!avail.length) return { ok: false, reason: 'OUT_OF_STOCK' };
      const u = avail[0];
      u.status = 'RESERVED'; u.location = 'Sospeso — ordine web';
      const order = { id: nid('W'), at: now(), customer: customerName, customerId: cust.id,
                      productKey, variantKey, unit: u.serial, type: type || 'click-collect', status: 'OPEN' };
      u.events.push({ t: now(), type: 'RESERVED', by: 'sito', note: 'Ordine ' + order.id });
      db.orders.push(order);
      save(db);
      return { ok: true, order };
    },
    fulfillOrder(orderId, by) {
      const o = load().orders.find(o => o.id === orderId);
      if (!o || o.status !== 'OPEN') return { ok: false };
      const res = this.sell([o.unit], o.customer, by || 'gestione', o.customerId);
      if (!res.ok) return res;
      const db = load();
      const ord = db.orders.find(x => x.id === orderId);
      ord.status = 'FULFILLED'; ord.receipt = res.receipt.id;
      save(db);
      return { ok: true, receipt: res.receipt };
    },

    addProducts(list) {  // catalog import (JSON array, same schema as seed)
      const db = load();
      let added = 0;
      list.forEach(p => {
        if (!p.brand || !p.model || !p.variants || !p.variants.length) return;
        if (db.products.some(x => x.brand + '/' + x.model === p.brand + '/' + p.model)) return;
        p.upcPrefix = p.upcPrefix || p.model; p.wholesale = Number(p.wholesale) || 0; p.retail = Number(p.retail) || 0;
        p.shapes = p.shapes || { lens: 'rect', color: '#1a1a1a' };
        db.products.push(p); added++;
      });
      save(db);
      return { ok: true, added };
    },
    exportJSON() { return JSON.stringify(load(), null, 2); },
    importJSON(str) {
      const db = JSON.parse(str);
      if (!db.products || !db.units) return { ok: false };
      save(db); return { ok: true };
    },
    reset() { global.localStorage.removeItem(KEY); load(); }
  };

  global.Lumen = api;
})(typeof window !== 'undefined' ? window : globalThis);
