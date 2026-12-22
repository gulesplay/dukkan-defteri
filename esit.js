// Ortak defter: değişiklikleri cihazda saklar, sunucuya yollar, ötekilerin yazdığını alır.
// İnternet yokken yazılanlar sırada bekler. Aynı kaydın farklı yerlerini iki kişi düzeltirse ikisi de kalır.
const Esit = (() => {
  const ayni = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const kopya = x => JSON.parse(JSON.stringify(x));

  /* ---- defteri tek tek satırlara ayırma ve geri kurma ---- */
  function duzle(S) {
    const d = { 'ac:0': S.ac };
    for (const t of ['parca', 'kisi', 'k']) for (const x of S[t]) d[t + ':' + x.id] = x;
    for (const { kl, ...j } of S.is) { d['is:' + j.id] = j; for (const x of kl) d[`kl:${j.id}:${x.id}`] = x; }
    return d;
  }
  function kur(d) {
    const S = { ac: { n: 0, h: 0, ...d['ac:0'] }, parca: [], kisi: [], is: [], k: [] }, kl = [];
    for (const a in d) { const t = a.split(':')[0]; if (t === 'kl') kl.push([+a.split(':')[1], { ...d[a] }]); else if (t !== 'ac') S[t].push(t === 'is' ? { ...d[a], kl: [] } : { ...d[a] }); }
    const J = new Map(S.is.map(j => [j.id, j])), P = new Set(S.parca.map(p => p.id)), K = new Set(S.kisi.map(p => p.id));
    for (const [id, x] of kl) J.get(id)?.kl.push(x);
    // Silinmiş işin kaporası veya teslimi gösterilmez; silinmiş kişi ve parçanın yeri boş kalmaz
    S.k = S.k.filter(e => !e.isid || J.has(e.isid));
    const bak = x => { if (x.kid && !K.has(x.kid)) { K.add(x.kid); S.kisi.push({ id: x.kid, ad: 'Silinmiş kişi', t: 'm', gizli: true }); } if (x.pid && !P.has(x.pid)) { P.add(x.pid); S.parca.push({ id: x.pid, ad: 'Silinmiş parça', al: 0, sat: 0, min: 0, gizli: true }); } };
    S.k.forEach(bak); for (const j of S.is) { bak(j); j.kl.forEach(bak); j.kl.sort((a, b) => a.id - b.id); }
    for (const t of ['parca', 'kisi', 'is', 'k']) S[t].sort((a, b) => a.id - b.id);
    return S;
  }
  // a'dan b'ye geçmek için gereken değişiklikler
  function fark(a, b) {
    const l = [];
    for (const k in b) {
      if (!a[k]) { l.push({ a: k, p: b[k], s: 2 }); continue; }
      const p = {}; for (const f of new Set([...Object.keys(a[k]), ...Object.keys(b[k])])) if (!ayni(a[k][f] ?? null, b[k][f] ?? null)) p[f] = b[k][f] ?? null;
      if (Object.keys(p).length) l.push({ a: k, p, s: 0 });
    }
    for (const k in a) if (!b[k]) l.push({ a: k, p: null, s: 1 });
    return l;
  }
  function uygula(d, l) {
    for (const { a, p, s } of l) {
      if (s === 1) { delete d[a]; continue; }
      if (s === 0 && !d[a]) continue;
      const y = s === 2 ? { ...p } : { ...d[a], ...p }; for (const f in y) if (y[f] === null || y[f] === undefined) delete y[f]; d[a] = y;
    }
    return d;
  }

  /* ---- cihazdaki saklama ---- */
  let db;
  // iPhone'da kayıt alanı ilk açılışta bazen cevap vermez; beklemeyip yeniden istenir
  const sureli = (p, ms) => Promise.race([p, new Promise((_, ol) => setTimeout(() => ol(Error('SURE')), ms))]);
  const ac = async () => { for (let i = 0; ; i++) try { return await sureli(ac1(), 3000); } catch (h) { if (i === 3) throw h; } };
  const ac1 = () => new Promise((ok, ol) => { const r = indexedDB.open('dukkan-defteri', 1); r.onupgradeneeded = () => r.result.createObjectStore('d'); r.onsuccess = () => ok(db = r.result); r.onerror = () => ol(r.error); });
  const al = k => new Promise((ok, ol) => { const r = db.transaction('d').objectStore('d').get(k); r.onsuccess = () => ok(r.result); r.onerror = () => ol(r.error); });
  const koy = o => new Promise((ok, ol) => { if (kapali) return ok(); const t = db.transaction('d', 'readwrite'), s = t.objectStore('d'); for (const k in o) s.put(o[k], k); t.oncomplete = ok; t.onerror = t.onabort = () => ol(t.error); });

  let ben = null, uzak = {}, ver = 0, kuyruk = [], no = 0, kanal = null, kapali = false;
  let durum = 'bekle', haber = () => {}, calisiyor = false, tekrar = false, bekle = 0, zaman;
  const de = (d, yeni) => { durum = d; haber(yeni); };

  async function rpc(f, b) {
    let r; try { r = await fetch(`${AYAR.url}/rest/v1/rpc/${f}`, { method: 'POST', headers: { apikey: AYAR.key, 'Content-Type': 'application/json' }, body: JSON.stringify(b), signal: AbortSignal.timeout?.(20000) }); } catch { throw Error('AG'); }
    if (r.ok) return r.status === 204 ? null : r.json();
    const h = await r.json().catch(() => ({})); throw Error(['KOD', 'VAR', 'COK'].includes(h.message) ? h.message : 'AG');
  }

  async function esitle() {
    if (!ben?.kod || kapali) return; if (calisiyor) { tekrar = true; return; }
    calisiyor = true; clearTimeout(zaman);
    try {
      do {
        tekrar = false; const n = kuyruk.slice(0, 200);
        const r = await rpc('defter_esit', { p_kod: ben.kod, p_cihaz: ben.cihaz, p_ad: ben.ad, p_ver: ver, p_liste: n });
        if (kapali || !ben) return;
        uygula(uzak, n); kuyruk.splice(0, n.length);
        for (const x of r.satirlar) if (x.s) delete uzak[x.a]; else uzak[x.a] = x.v;
        ver = r.ver; if (r.dahasi || kuyruk.length) tekrar = true;
        if (n.length || r.satirlar.length) await koy({ uzak, ver, kuyruk });
        bekle = 0; if (r.kanal !== kanal) { kanal = r.kanal; dinle(); }
        de(kuyruk.length ? 'yolla' : 'tamam', r.satirlar.length > 0);
      } while (tekrar);
    } catch (h) { if (h.message === 'KOD') de('kod'); else { bekle = Math.min(30000, bekle * 2 || 2000); de('yok'); } }
    finally { calisiyor = false; zaman = setTimeout(esitle, bekle || (document.hidden ? 120000 : 25000)); }
  }

  /* ---- anında haber: biri yazınca sunucu "değişti" der, cihaz gelip alır ---- */
  let ws, kalp, wsBekle = 0;
  function dinle() {
    clearInterval(kalp); if (ws) { ws.onclose = null; ws.close(); ws = null; }
    if (!kanal || kapali) return; let r = 0; const konu = 'realtime:' + kanal;
    try { ws = new WebSocket(`${AYAR.url.replace(/^http/, 'ws')}/realtime/v1/websocket?apikey=${encodeURIComponent(AYAR.key)}&vsn=1.0.0`); } catch { return; }
    const at = (topic, event, payload) => { const ref = String(++r); ws?.readyState === 1 && ws.send(JSON.stringify({ topic, event, payload, ref, join_ref: '1' })); };
    ws.onopen = () => { wsBekle = 0; at(konu, 'phx_join', { config: { broadcast: { self: false, ack: false }, presence: { key: '' }, postgres_changes: [], private: false } }); kalp = setInterval(() => at('phoenix', 'heartbeat', {}), 25000); };
    ws.onmessage = e => { try { if (JSON.parse(e.data).event === 'broadcast') esitle(); } catch {} };
    ws.onclose = () => { clearInterval(kalp); ws = null; wsBekle = Math.min(60000, wsBekle * 2 || 3000); setTimeout(() => ws || dinle(), wsBekle); };
  }
  const uyan = () => { bekle = 0; esitle(); if (!ws || ws.readyState > 1) dinle(); };

  const HARF = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
  const kodUret = () => { let s = ''; while (s.length < 12) { const b = crypto.getRandomValues(new Uint8Array(1))[0]; if (b < 240) s += HARF[b % 30]; } return s; };
  const kodOku = s => String(s).toUpperCase().replace(/İ/g, 'I').replace(/[^A-Z0-9]/g, '');
  const kodYaz = s => s.match(/.{1,4}/g).join('-');

  async function baglan(ad, kod, cihaz = crypto.randomUUID?.() ?? '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16))) {
    await rpc('defter_esit', { p_kod: kod, p_cihaz: cihaz, p_ad: ad, p_ver: 0, p_liste: [] });
    ben = { ad, kod, cihaz }; uzak = {}; ver = 0; kuyruk = []; no = 0; await koy({ ben, uzak, ver, kuyruk, no }); await esitle();
  }

  return {
    duzle, kur, fark, uygula, kopya, kodOku, kodYaz, esitle,
    async basla(f) {
      haber = f; await ac(); navigator.storage?.persist?.();
      // Aynı cihazda iki pencere açılırsa sonuncusu çalışır, öteki durur
      await sureli(new Promise(ok => navigator.locks ? navigator.locks.request('dukkan-defteri', { steal: true }, () => { ok(); return new Promise(() => {}); }).catch(() => { kapali = true; ws?.close(); de('kapali'); }) : ok()), 3000).catch(() => {});
      [ben, uzak, ver, kuyruk, no] = await Promise.all(['ben', 'uzak', 'ver', 'kuyruk', 'no'].map(al)); uzak ??= {}; ver ??= 0; kuyruk ??= []; no ??= 0;
      addEventListener('online', uyan); addEventListener('focus', () => bekle && uyan()); document.addEventListener('visibilitychange', () => document.hidden || uyan());
      esitle(); return ben;
    },
    defter: () => kur(uygula({ ...uzak }, kuyruk)),
    async ekle(l) { if (!l.length || kapali) return; for (const x of kopya(l)) kuyruk.push({ no: ++no, ...x }); de('yolla'); try { await koy({ kuyruk, no }); } catch { de('dolu'); } esitle(); },
    ben: () => ben, durum: () => durum, bekleyen: () => kuyruk.length,
    varMi: () => rpc('defter_var', {}),
    baglan, async kurYeni(ad) { const kod = kodUret(); await rpc('defter_kur', { kod }); await baglan(ad, kod); return kod; },
    cihazlar: () => rpc('defter_cihazlar', { p_kod: ben.kod }),
    async adDegis(ad) { ben = { ...ben, ad }; await koy({ ben }); esitle(); },
    async kodDegis() { const y = kodUret(); await rpc('defter_kod', { p_kod: ben.kod, p_yeni: y }); ben = { ...ben, kod: y }; await koy({ ben }); esitle(); return y; },
    async kodGir(kod) { await rpc('defter_esit', { p_kod: kod, p_cihaz: ben.cihaz, p_ad: ben.ad, p_ver: ver, p_liste: [] }); ben = { ...ben, kod }; await koy({ ben }); de('bekle'); esitle(); }
  };
})();
if (typeof module !== 'undefined') module.exports = Esit;
