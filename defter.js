// Defterin hesap kısmı. Ekranla ilgisi yok.
// Stok, kasa ve borç hiçbir yerde saklanmaz; hepsi kayıtlardan (S.k) yeniden hesaplanır.
// Böylece bir kayıt düzeltilince veya silinince her şey kendiliğinden doğru kalır.
const Defter = (() => {
  const od = o => (o?.n || 0) + (o?.k || 0) + (o?.h || 0);
  const yuv = n => Math.round(n * 100) / 100;
  // Paranın yönü: +1 giren, -1 çıkan
  const YON = { satis: 1, tahsil: 1, kapora: 1, teslim: 1, gider: -1, alim: -1, odeme: -1, iade: -1, kasafark: 1 };
  const bul = (l, id) => l.find(x => x.id === id);
  // Ekran çizilirken aynı hesap bir kez yapılır; binlerce kayıtta da hızlı kalır
  let not = null;
  const hatirla = (ad, f) => (S, id) => { if (!not) return f(S, id); const a = ad + id; if (!not.has(a)) not.set(a, f(S, id)); return not.get(a); };
  const toplu = f => { if (not) return f(); not = new Map(); try { return f(); } finally { not = null; } };

  const isTop = j => yuv(j.kl.reduce((a, k) => a + k.tutar, 0));
  const kapora = hatirla('k', (S, isid) => S.k.filter(e => e.tip === 'kapora' && e.isid === isid).reduce((a, e) => a + od(e.od), 0));
  const teslim = hatirla('t', (S, isid) => S.k.find(e => e.tip === 'teslim' && e.isid === isid));
  const durum = (S, j) => teslim(S, j.id) ? 'Teslim' : j.d;
  // Teslimde veresiye kalan
  const teslimKalan = (S, e) => yuv(isTop(bul(S.is, e.isid)) - (e.ind || 0) - kapora(S, e.isid) - od(e.od));

  function kasa(S) {
    let n = S.ac.n, b = S.ac.h;
    for (const e of S.k) {
      if (e.tip === 'cevir') { n -= e.top; b += e.top; continue; }
      const y = YON[e.tip]; if (!y) continue;
      n += y * (e.od.n || 0); b += y * ((e.od.k || 0) + (e.od.h || 0));
    }
    return { n: yuv(n), b: yuv(b) };
  }

  const stok = hatirla('s', (S, pid) => {
    let a = bul(S.parca, pid).acilis || 0;
    for (const e of S.k) if (e.pid === pid) {
      if (e.tip === 'satis') a -= e.n;
      if (e.tip === 'alim') a += e.n;
      if (e.tip === 'iade' && e.rafa) a += e.n;
      if (e.tip === 'sayim') a += e.fark;
    }
    for (const j of S.is) for (const k of j.kl) if (k.pid === pid) a -= k.n;
    return yuv(a);
  });

  // Bir kişinin hesap dökümü. Artı: borç büyür. Eksi: borç azalır.
  const dokum = hatirla('d', (S, kid) => {
    const p = bul(S.kisi, kid), l = [];
    if (p.acilis) l.push({ z: p.acz, ad: 'Eski defterden gelen', b: p.acilis });
    for (const e of S.k) {
      const ad = id => bul(S.parca, id)?.ad || 'Parça';
      if (e.tip === 'teslim') {
        const j = bul(S.is, e.isid); if (j.kid !== kid) continue;
        const b = teslimKalan(S, e); if (b) l.push({ z: e.z, ad: `${j.pl} ${j.s}`, b, eid: e.id });
        continue;
      }
      if (e.kid !== kid) continue;
      if (e.tip === 'satis' || e.tip === 'alim') { const b = yuv(e.top - od(e.od)); if (b) l.push({ z: e.z, ad: `${ad(e.pid)} × ${e.n}`, b, eid: e.id }); }
      if (e.tip === 'tahsil' || e.tip === 'odeme') { l.push({ z: e.z, ad: yolYaz(e.od) || 'Borçtan silindi', b: -yuv(od(e.od) + (e.ind || 0)), eid: e.id }); }
      if (e.tip === 'iade') { const b = yuv(e.top - od(e.od)); if (b) l.push({ z: e.z, ad: `İade: ${ad(e.pid)} × ${e.n}`, b: -b, eid: e.id }); }
      if (e.tip === 'hak') l.push({ z: e.z, ad: e.ad, b: e.top, eid: e.id });
    }
    if (p.t === 't') for (const j of S.is) for (const k of j.kl) if (k.kid === kid) l.push({ z: k.z, ad: `${j.pl} ${k.ad}`, b: k.mal });
    return l.sort((a, b) => a.z - b.z);
  });
  const bakiye = hatirla('b', (S, kid) => yuv(dokum(S, kid).reduce((a, x) => a + x.b, 0)));

  // En eski ödenmemiş borcun üstünden kaç gün geçti (ödemeler en eski borçtan düşer)
  function borcGun(S, kid, simdi = Date.now()) {
    const l = dokum(S, kid); let od_ = -l.filter(x => x.b < 0).reduce((a, x) => a + x.b, 0);
    for (const x of l) if (x.b > 0) { if (od_ + .001 >= x.b) od_ -= x.b; else return Math.max(0, Math.round((gunBas(simdi) - gunBas(x.z)) / 864e5)); }
    return 0;
  }
  const gunBas = z => new Date(z).setHours(0, 0, 0, 0);

  function rapor(S, bas, son) {
    const r = { pg: 0, pm: 0, isc: 0, dg: 0, dm: 0, gi: 0, ind: 0, fark: 0 };
    for (const e of S.k) {
      if (e.z < bas || e.z >= son) continue;
      if (e.tip === 'satis') { r.pg += e.top; r.pm += e.al * e.n; }
      if (e.tip === 'iade') { r.pg -= e.top; if (e.rafa) r.pm -= e.al * e.n; }
      if (e.tip === 'gider' || e.tip === 'hak') r.gi += e.top;
      if (e.tip === 'tahsil') r.ind += e.ind || 0;
      if (e.tip === 'kasafark') r.fark += e.od.n;
      if (e.tip === 'teslim') {
        r.ind += e.ind || 0;
        for (const k of bul(S.is, e.isid).kl) {
          if (k.pid) { r.pg += k.tutar; r.pm += k.mal * k.n; }
          else if (k.kid) { r.dg += k.tutar; r.dm += k.mal; }
          else r.isc += k.tutar;
        }
      }
    }
    for (const a in r) r[a] = yuv(r[a]);
    r.net = yuv(r.pg - r.pm + r.isc + r.dg - r.dm - r.gi - r.ind + r.fark);
    return r;
  }

  const tl = n => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 }).format(n) + ' TL';
  const yolYaz = o => [['n', 'Nakit'], ['k', 'Kart'], ['h', 'Havale']].filter(([a]) => o?.[a]).map(([a, t]) => `${t} ${tl(o[a])}`).join(', ');

  // "1.500", "1500,50", "1500.5" hepsini anlar
  function num(v) {
    v = String(v ?? '').replace(/[^\d.,]/g, '');
    if (/^\d{1,3}(\.\d{3})+(,\d*)?$/.test(v)) v = v.replace(/\./g, '');
    return yuv(+v.replace(',', '.') || 0);
  }
  // Büyük küçük harf ve Türkçe harf farkını yok sayar: "yag" ile "Yağ" aynıdır
  const duz = s => String(s ?? '').toLocaleLowerCase('tr').replace(/[ışğüöçâîû]/g, c => 'isguocaiu'['ışğüöçâîû'.indexOf(c)]).trim();
  const rakam = s => String(s ?? '').replace(/\D/g, '').replace(/^90(?=\d{10}$)/, '').replace(/^0/, '');
  const plaka = s => String(s).toLocaleUpperCase('tr').replace(/\s+/g, '').replace(/^(\d+)(\D+)(\d+)$/, '$1 $2 $3');

  const bos = () => ({ ac: { n: 0, h: 0 }, parca: [], kisi: [], is: [], k: [] });

  return { od, yuv, YON, bul, isTop, kapora, teslim, durum, teslimKalan, kasa, stok, dokum, bakiye, borcGun, gunBas, rapor, tl, yolYaz, num, duz, rakam, plaka, bos, toplu };
})();
if (typeof module !== 'undefined') module.exports = Defter;
