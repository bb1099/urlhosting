# Lumen — Piano di migrazione al backend reale

Stato attuale (v12): tutta la logica gira nel browser su `localStorage` (`lumen_db_v2`).
Ogni flow — ricezione, magazzino, ordini, cassa, clienti, reperimenti, PDF, backup —
è già isolato dietro l'API `Lumen.*` in `db.js`. **Nessun flow cambia**: cambia solo
dove stanno i dati. Questo documento è il percorso esatto.

## 0. Principio architetturale

`db.js` è già l'unica porta sui dati. La migrazione sostituisce il driver di
persistenza, non le app:

```
ora:      app → Lumen API → localStorage
dopo:     app → Lumen API → REST → Postgres (Supabase) + auth reale
```

## 1. Piattaforma consigliata: Supabase (Postgres)

Perché: piano gratuito sufficiente per il pilota, auth incluso, realtime incluso
(il "pop-in" sul PC quando il telefono scannerizza), row-level security, Postgres
standard (nessun lock-in). Alternativa equivalente: PocketBase self-hosted su un
VPS da 4 €/mese.

## 2. Schema dati (1:1 con l'attuale JSON)

```sql
products(id, brand, model, name, upc_prefix, wholesale, retail, shapes jsonb, created_at)
variants(id, product_id, color, size, upc unique, ...)
units(serial pk, upc, sku, product_key, variant_key, status, location, sold_to, created_at)
unit_events(id, serial, t, type, by, note)            -- il trace resta immutabile
customers(id, name, phone, email unique, since)        -- password: gestita da Supabase Auth
deliveries(id, supplier, status, eta)
delivery_lines(delivery_id, product_key, variant_key, upc, qty, received)
orders(id, customer_id, product_key, variant_key, unit, type, status, receipt_id)
sourcing(id, customer_id, product_key, variant_key, status, channel, channel_name)
receipts(id, at, items jsonb, total, customer, customer_id)
count_log(t, upc, serial)
quarantine(t, upc)
```

Regola d'oro: **un'unità cambia stato solo tramite transazione** ( vendita
doppia impossibile a livello DB, non più solo lato client).

## 3. Auth

- Clienti: Supabase Auth (email+password). Le password escono da localStorage
  e non si toccano mai in chiaro (oggi il demo le salva in chiaro: la migrazione
  le elimina e gli utenti si re-registrano, oppure migrazione assistita).
- Staff: ruoli (venditore / titolare) via tabella `staff` + RLS: il POS può
  vendere, solo il titolare può azzerare, importare catalogo, vedere i margini.

## 4. Sostituzione del driver (il cuore tecnico)

In `db.js`, ogni metodo già esiste con firma stabile (`Lumen.sell(...)` ecc.).
Due opzioni, in ordine di costo:

1. **Adapter async (consigliato):** i metodi diventano async e le app aggiungono
   `await`. Modifica meccanica su 8 pagine, ~1-2 giorni di lavoro.
2. Sync-cache: il driver REST mantiene un mirror locale in localStorage per
   l'offline (il PWA già esiste) e riconcilia con coda di eventi. Più robusto,
   serve quando il negozio vuole lavorare senza rete: fase 2, non bloccare il
   pilota.

Il localStorage attuale diventa la **cache offline**, non la fonte di verità.

## 5. Realtime (il momento "pop-in")

Supabase Realtime sulle tabelle `units`, `orders`, `deliveries`: la Gestione e il
Sito si aggiornano da soli quando il telefono scannerizza. È già il comportamento
che il demo promette nello stesso browser; con il backend diventa vero tra
dispositivi.

## 6. Cosa NON cambia

- Flussi e UI delle otto app (Count, CRM, POS, Sito, Account, Gestione,
  Barcode, Etichette)
- Il generatore PDF (`pdf.js`): gira nel browser, resta com'è
- La fotocamera (`scan.js`): resta com'è
- Il PWA/service worker: resta, aggiunge solo la riconciliazione offline

## 7. Fiscalità italiana (fase separata, obbligatoria per la vendita reale)

La ricevuta stampata è "documento non fiscale". Per vendere legalmente servono
registratore telematico / invio SdI (Ade, DGFE, lotto ed estremi del documento).
Fornitori: tessera fiscale via API di gestionali italiani già certificati
(Lexviz, Fatture in Cloud API ecc.). Non reinventare: integrare.

## 8. Ordine di lavoro stimato

| Fase | Lavoro | Stima |
|---|---|---|
| 1 | Progetto Supabase + schema + seed | 1 giorno |
| 2 | Adapter async in db.js + await nelle app | 1–2 giorni |
| 3 | Supabase Auth (clienti) + ruoli staff (RLS) | 1 giorno |
| 4 | Realtime sui tre elenchi chiave | mezza giornata |
| 5 | Pilota in negozio su dati veri (solo prenotazioni, non fiscale) | 1 settimana |
| 6 | Offline-first con riconciliazione | fase 2 |
| 7 | Integrazione fiscale (SdI) | fase 2, con consulente |

## 9. Criterio di successo del pilota

Il negozio lavora una settimana intera solo con Lumen: ricezione della merce
vero (scannerizzare il PDF batch), prenotazioni Click & Collect vere dai clienti,
vendita al banco con etichette barcode vere, zero dati persi. Da lì si decide
se integrare il fiscale e passare in produzione piena.
