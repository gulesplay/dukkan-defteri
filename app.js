// Ekranlar ve formlar. Hesaplar defter.js, ortak kayıt esit.js içinde.
{
const D = Defter, { tl, num, duz, od, bul, yuv } = D;
const $ = i => document.getElementById(i);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const genis = matchMedia('(min-width:900px)');

let S, ek = 'bugun', alt = null, suz = '', par = '', hes = 'm', gunK = 0, donem = 'gun', eskisi = null, zaman, form = null;
// Kayıt numarası: iki cihaz aynı anda yazsa da çakışmaz
let sayac = 0;
const yeniId = () => sayac = Math.max(sayac + 1, Date.now() * 4096 + crypto.getRandomValues(new Uint16Array(1))[0] % 4096);

/* ---- küçük parçalar ---- */
const IK = { bugun: 'M3 11l9-8 9 8v10h-6v-6H9v6H3z', isler: 'M4 16v-4l2-5h12l2 5v4zM4 16v3h3v-3M17 16v3h3v-3M4 12h16', parca: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10', hesap: 'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3', rapor: 'M4 20V10M10 20V4M16 20v-7M22 20H2' };
const AD = { bugun: 'Bugün', isler: 'İşler', parca: 'Parçalar', hesap: 'Hesaplar', rapor: 'Kazanç' };
const pl = p => `<span class="pl"><i>${esc(p)}</i></span>`;
const eksi = n => (n < 0 ? '−' : '') + tl(Math.abs(n));
const tarih = z => new Date(z).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
const saat = z => new Date(z).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
const isoGun = z => { const t = new Date(z); return new Date(t - t.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const gunOku = s => { const [y, a, g] = s.split('-'); return new Date(y, a - 1, g); };
const row = (a, b, r, x = '') => `<${x ? 'button type="button"' : 'div'} class="row" ${x}><b>${a}</b><small>${b}</small><span class="r">${r}</span></${x ? 'button' : 'div'}>`;
const chip = (l, s, a) => `<div class="ch">${l.map(([v, t]) => `<button type="button" data-a="${a}" data-v="${v}" aria-pressed="${v === s}">${t}</button>`).join('')}</div>`;
const btn = (t, x, c = '') => `<button type="button" class="go ${c}" ${x}>${t}</button>`;
const kisi = id => bul(S.kisi, id), parca = id => bul(S.parca, id), is = id => bul(S.is, id);
const yok = t => `<p class="bos">${t}</p>`;
const kes = (l, f, n = 150) => l.slice(0, n).map(f).join('') + (l.length > n ? yok(`${l.length - n} kayıt daha var. Bulmak için arama kutusuna yazın.`) : '');

// Bir kaydı tek satırda anlatır
function anlat(e) {
  const p = parca(e.pid)?.ad, k = kisi(e.kid)?.ad, kalan = t => yuv(t - od(e.od));
  const yol = (t, borc = 'veresiye') => [D.yolYaz(e.od), kalan(t) > 0 ? `${borc} ${tl(kalan(t))}` : ''].filter(Boolean).join(', ');
  switch (e.tip) {
    case 'satis': return { ad: `${p} × ${e.n}${k ? ', ' + k : ''}`, t: e.top, alt: yol(e.top) };
    case 'alim': return { ad: `Mal alındı: ${p} × ${e.n}, ${k}`, t: -e.top, alt: yol(e.top, 'borç') };
    case 'iade': return { ad: `İade: ${p} × ${e.n}${k ? ', ' + k : ''}`, t: -e.top, alt: yol(e.top, 'borçtan düşen') };
    case 'gider': return { ad: e.ad, t: -e.top, alt: D.yolYaz(e.od) };
    case 'hak': return { ad: `${k}: ${e.ad}`, t: -e.top, alt: 'Hakkı yazıldı, daha ödenmedi' };
    case 'tahsil': return { ad: `${k} borcundan ödedi`, t: od(e.od), alt: D.yolYaz(e.od) + (e.ind ? `${od(e.od) ? ', ' : ''}silinen ${tl(e.ind)}` : '') };
    case 'odeme': return { ad: `${k} için ödeme`, t: -od(e.od), alt: D.yolYaz(e.od) };
    case 'kapora': return { ad: `Kapora: ${is(e.isid).pl}`, t: od(e.od), alt: D.yolYaz(e.od) };
    case 'teslim': { const j = is(e.isid), b = D.teslimKalan(S, e); return { ad: `${j.pl} teslim: ${j.s}`, t: yuv(od(e.od) + b), alt: [D.yolYaz(e.od), b > 0 ? 'veresiye ' + tl(b) : ''].filter(Boolean).join(', ') || 'Kaporadan ödendi' }; }
    case 'cevir': return { ad: e.top > 0 ? 'Bankaya yatırıldı' : 'Bankadan çekildi', t: null, alt: tl(Math.abs(e.top)) };
    case 'sayim': return { ad: `Sayım: ${p}`, t: null, alt: `${e.fark > 0 ? '+' : ''}${e.fark} adet` };
    case 'kasafark': return { ad: 'Kasa sayımı farkı', t: e.od.n, alt: e.od.n < 0 ? 'Kasa eksik çıktı' : 'Kasa fazla çıktı' };
  }
}
const kayitRow = (e, g) => { const a = anlat(e), nakitsiz = !od(e.od) && e.tip !== 'gider'; return row(esc(a.ad), (g ? tarih(e.z) : saat(e.z)) + (a.alt ? ' · ' + esc(a.alt) : ''), a.t === null ? '' : `<span class="${a.t < 0 ? 'eksi' : nakitsiz ? '' : 'arti'}">${a.t < 0 ? '−' : '+'}${tl(Math.abs(a.t))}</span>`, `data-f="kayit" data-v="${e.id}"`); };

/* ---- ekranlar ---- */
const isKart = j => { const d = D.durum(S, j), t = D.isTop(j), gec = j.soz && d !== 'Teslim' && gunOku(j.soz) < D.gunBas(Date.now()); return `<button type="button" class="job" data-a="ac" data-e="isler" data-v="${j.id}"><div>${pl(j.pl)}<span class="dr ${d}">${d}</span></div><b>${esc(j.ar)}</b><div><span>${esc(j.s)}<br><small class="${gec ? 'eksi' : ''}">${esc(kisi(j.kid).ad)}${j.soz && d !== 'Teslim' ? ` · söz ${tarih(gunOku(j.soz))}` : ''}</small></span><b>${t ? tl(t) : ''}</b></div></button>`; };
const parcaRow = p => { const a = D.stok(S, p.id), az = a <= p.min; return row(esc(p.ad), [p.kod, p.raf && 'Raf ' + p.raf].filter(Boolean).map(esc).join(' · ') || 'Kod yok', `${tl(p.sat)}<small class="${az ? 'eksi' : ''}">${a} adet${az ? ', azaldı' : ''}</small>`, `data-a="ac" data-e="parca" data-v="${p.id}"`); };
const kisiRow = p => { const b = D.bakiye(S, p.id), g = D.borcGun(S, p.id), soz = p.soz && b > 0; const gec = soz && gunOku(p.soz) < D.gunBas(Date.now()); return row(esc(p.ad), b > 0 ? `<span class="${g > 30 || gec ? 'eksi' : ''}">${g ? g + ' gündür' : 'Bugün'}${soz ? `, söz ${tarih(gunOku(p.soz))}${gec ? ' geçti' : ''}` : ''}</span>` : esc(p.tel || 'Telefon yok'), b ? eksi(b) : 'Borç yok', `data-a="ac" data-e="hesap" data-v="${p.id}"`); };

const EK = {
  bugun() {
    const bas = D.gunBas(Date.now()), d0 = new Date(bas); d0.setDate(d0.getDate() - gunK); const d1 = new Date(d0); d1.setDate(d1.getDate() + 1);
    const l = S.k.filter(e => e.z >= +d0 && e.z < +d1).sort((a, b) => b.z - a.z); let gir = 0, cik = 0;
    for (const e of l) { const y = D.YON[e.tip]; if (!y || !e.od) continue; const t = y * od(e.od); t > 0 ? gir += t : cik -= t; }
    const ks = D.kasa(S), u = [], say = (n, t, x) => n && u.push(`<button type="button" ${x}>${n} ${t}<span>›</span></button>`);
    say(S.is.filter(j => D.durum(S, j) === 'Hazır').length, 'araç hazır, teslim bekliyor', 'data-a="ek" data-v="isler"');
    say(S.parca.filter(p => !p.gizli && D.stok(S, p.id) <= p.min).length, 'parça azaldı', 'data-a="az"');
    say(S.kisi.filter(p => p.t === 'm' && D.bakiye(S, p.id) > 0 && (D.borcGun(S, p.id) > 30 || p.soz && gunOku(p.soz) < bas)).length, 'müşterinin borcu gecikti', 'data-a="hesm"');
    say(S.k.filter(e => e.tip === 'teslim' && e.bakim && gunOku(e.bakim) <= bas + 7 * 864e5 && !S.is.some(j => j.pl === is(e.isid).pl && j.gel > e.z)).length, 'aracın bakım zamanı geldi', 'data-f="bakim"');
    return `<label class="ara"><span class="gor">Her yerde ara</span><input id="ara" type="search" value="${esc(suz)}" placeholder="İsim, plaka, telefon veya parça ara" autocomplete="off"></label><div id="li"></div>
<div id="ana"><div class="kasa"><span>Kasadaki nakit<br><span class="n">${eksi(ks.n)}</span></span><div><span>Banka ve kart<b>${eksi(ks.b)}</b></span></div></div>
${gunK ? '' : `<div class="uy">${u.join('')}</div>`}
<div class="gunl"><div class="gun"><button type="button" data-a="gun" data-v="1" aria-label="Önceki gün">‹</button><h3>${gunK === 0 ? 'Bugün yapılanlar' : gunK === 1 ? 'Dün yapılanlar' : d0.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' })}</h3><button type="button" data-a="gun" data-v="-1" aria-label="Sonraki gün" ${gunK ? '' : 'disabled'}>›</button></div>
<p class="gc">Giren <b class="arti">${tl(yuv(gir))}</b> · Çıkan <b class="eksi">${tl(yuv(cik))}</b></p>${l.map(e => kayitRow(e)).join('') || yok('Bu güne kayıt yazılmamış.')}</div>
<div class="iki">${btn('Kazancım', 'data-a="ek" data-v="rapor"', 'alt')}${btn('Kasayı say', 'data-f="kasasay"', 'alt')}</div></div>`;
  },
  isler() {
    if (!alt) return `${btn('Araç geldi', 'data-f="arac"')}<label class="ara"><span class="gor">Plaka veya isim ara</span><input id="ara" type="search" value="${esc(suz)}" placeholder="Plaka, isim veya araç ara" autocomplete="off"></label><div id="li"></div>`;
    const j = is(alt), k = kisi(j.kid), d = D.durum(S, j), t = D.isTop(j), kp = D.kapora(S, j.id), ts = D.teslim(S, j.id), once = S.is.filter(x => x.pl === j.pl && x.id !== j.id).sort((a, b) => b.gel - a.gel);
    return `<div class="basl">${pl(j.pl)}<button type="button" class="duz" data-f="isduz" data-v="${j.id}">Düzenle</button></div>
<div><h3>${esc(j.ar)}</h3><p>Şikâyet: ${esc(j.s)}${j.km ? `<br>${esc(j.km)} km` : ''}${j.soz ? `<br>Söz verilen gün: ${tarih(gunOku(j.soz))}` : ''}${j.kim ? `<br>İşi açan: ${esc(j.kim)}, ${tarih(j.gel)}` : ''}${j.not ? `<br>Not: ${esc(j.not)}` : ''}</p></div>
<div>${row(esc(k.ad), esc(k.tel || 'Telefon yok, eklemek için dokunun'), '<span class="arti">Düzenle</span>', `data-f="kisiduz" data-v="${k.id}"`)}</div>
${ts ? '<p class="kal">Teslim edildi. Değiştirmek için önce teslimi geri açın.</p>' : chip(['Bekliyor', 'Yapılıyor', 'Hazır'].map(x => [x, x]), d, 'durum')}
<div><h3>Yapılanlar</h3>${j.kl.map(x => row(esc(x.ad), x.pid ? `Parça${x.n > 1 ? ' × ' + x.n : ''}` : x.kid ? `Dışarıda: ${esc(kisi(x.kid).ad)}, bize ${tl(x.mal)}` : 'İşçilik', tl(x.tutar), ts ? '' : `data-f="kalem" data-v="${x.id}"`)).join('') || yok('Henüz bir şey eklenmedi.')}
${kp ? row('Alınan kapora', '', '−' + tl(kp)) : ''}${ts?.ind ? row('İndirim', '', '−' + tl(ts.ind)) : ''}${ts && od(ts.od) ? row('Teslimde ödenen', esc(D.yolYaz(ts.od)), '−' + tl(od(ts.od))) : ''}${row(kp || ts ? 'Kalan' : 'Toplam', kp || ts ? `Toplam ${tl(t)}` : '', tl(ts ? D.teslimKalan(S, ts) : yuv(t - kp)))}</div>
${ts ? btn('Teslim kaydını aç', `data-f="kayit" data-v="${ts.id}"`, 'alt') : `<div class="iki">${btn('İşçilik ekle', 'data-f="iscilik"', 'alt')}${btn('Parça ekle', 'data-f="isparca"', 'alt')}${btn('Dışarı yaptırdım', 'data-f="dis"', 'alt')}${btn('Kapora al', 'data-f="kapora"', 'alt')}</div>
<button type="button" class="onay" data-a="onay" aria-pressed="${!!j.onay}">${j.onay ? `Müşteri fiyatı onayladı, ${tarih(j.onay)} ${saat(j.onay)}` : 'Müşteri fiyatı onayladı mı? Dokunup işaretleyin'}</button>${btn('Parasını al, teslim et', 'data-f="teslim"')}`}
${btn('Müşteriye mesaj', 'data-f="ismesaj"', 'alt')}
${once.length ? `<div><h3>Bu aracın eski işleri</h3>${once.map(x => row(esc(x.s), tarih(x.gel) + (x.km ? ` · ${esc(x.km)} km` : ''), tl(D.isTop(x)), `data-a="ac" data-e="isler" data-v="${x.id}"`)).join('')}</div>` : ''}
${btn('Bütün işler', 'data-a="geri"', 'alt')}`;
  },
  parca() {
    if (!alt) return `${btn('Yeni parça ekle', 'data-f="parcaduz"')}<label class="ara"><span class="gor">Parça ara</span><input id="ara" type="search" value="${esc(suz)}" placeholder="Ad, kod, araç veya raf ara" autocomplete="off"></label>${chip([['', 'Hepsi'], ['az', 'Azalanlar']], par, 'par')}<div id="li"></div>${S.parca.length ? btn('Fiyatlara zam yap', 'data-f="zam"', 'alt') : ''}`;
    const p = parca(alt), a = D.stok(S, p.id), l = S.k.filter(e => e.pid === p.id).sort((x, y) => y.z - x.z), jl = S.is.filter(j => j.kl.some(k => k.pid === p.id));
    return `<div class="basl"><h3>${esc(p.ad)}</h3><button type="button" class="duz" data-f="parcaduz" data-v="${p.id}">Düzenle</button></div>
<div class="kasa"><span>Rafta<br><span class="n">${a} adet</span></span><div><span>Satış<b>${tl(p.sat)}</b></span><span>Alış<b>${tl(p.al)}</b></span><span>Kâr<b>${eksi(yuv(p.sat - p.al))}</b></span></div></div>
<div>${row('Kod', 'Orijinal veya muadil', esc(p.kod || 'Yok'))}${row('Raf', '', esc(p.raf || 'Yok'))}${row('Uyan araçlar', esc(p.uyum || 'Yazılmamış'), '')}</div>
${btn('Sattım', `data-f="satis" data-v="${p.id}"`)}<div class="iki">${btn('Mal aldım', `data-f="alim" data-v="${p.id}"`, 'alt')}${btn('Müşteri iade etti', `data-f="iade" data-v="${p.id}"`, 'alt')}</div>${btn('Rafı saydım, adedi düzelt', `data-f="sayim" data-v="${p.id}"`, 'alt')}
<div><h3>Hareketleri</h3>${l.map(e => kayitRow(e, 1)).join('')}${jl.map(j => row(`${esc(j.pl)} işinde kullanıldı`, tarih(j.gel), '', `data-a="ac" data-e="isler" data-v="${j.id}"`)).join('')}${l.length + jl.length ? '' : yok('Henüz hareket yok.')}</div>${btn('Bütün parçalar', 'data-a="geri"', 'alt')}`;
  },
  hesap() {
    if (!alt) {
      const l = S.kisi.filter(p => p.t === hes && !p.gizli), T = l.reduce((a, p) => a + Math.max(0, D.bakiye(S, p.id)), 0), y = { m: 'Yeni müşteri', t: 'Yeni toptancı veya usta dükkânı', u: 'Yeni çalışan' }[hes];
      return chip([['m', 'Müşteriler'], ['t', 'Toptancılar'], ['u', 'Çalışanlar']], hes, 'hes') + `<div class="kasa"><span>${hes === 'm' ? 'Toplam alacağınız' : 'Toplam borcunuz'}<br><span class="n">${tl(yuv(T))}</span></span></div>${btn(y, 'data-f="kisiduz"', 'alt')}<label class="ara"><span class="gor">Kişi ara</span><input id="ara" type="search" value="${esc(suz)}" placeholder="İsim veya telefon ara" autocomplete="off"></label><div id="li"></div>`;
    }
    const p = kisi(alt), b = D.bakiye(S, p.id), l = [...D.dokum(S, p.id)].reverse(), jl = S.is.filter(j => j.kid === p.id).sort((x, y) => y.gel - x.gel);
    return `<div class="basl"><h3>${esc(p.ad)}</h3><button type="button" class="duz" data-f="kisiduz" data-v="${p.id}">Düzenle</button></div><p>${p.tel ? `<a href="tel:${esc(D.rakam(p.tel))}">${esc(p.tel)}</a>` : 'Telefon yok'}${p.not ? `<br>${esc(p.not)}` : ''}</p>
<div class="kasa"><span>${b < 0 ? (p.t === 'm' ? 'Sizde alacağı var' : 'Fazla ödediniz') : p.t === 'm' ? 'Size borcu' : 'Sizin borcunuz'}<br><span class="n">${tl(Math.abs(b))}</span></span>${p.soz && b > 0 ? `<div><span>Ödeme sözü<b>${tarih(gunOku(p.soz))}</b></span></div>` : ''}</div>
${p.t === 'm' ? (b > 0 ? btn('Para aldım', `data-f="tahsil" data-v="${p.id}"`) + `<div class="iki">${btn('Borç mesajı', `data-f="borcmesaj" data-v="${p.id}"`, 'alt')}${btn('Söz günü yaz', `data-f="soz" data-v="${p.id}"`, 'alt')}</div>` : '') : `${b > 0 || p.t === 'u' ? btn(p.t === 'u' ? 'Para verdim, avans' : 'Ödeme yaptım', `data-f="odeme" data-v="${p.id}"`) : ''}${p.t === 'u' ? btn('Hakkını yaz', `data-f="hak" data-v="${p.id}"`, 'alt') : btn('Mal aldım', `data-f="alim" data-k="${p.id}"`, 'alt')}`}
<div><h3>Hesap dökümü</h3>${l.map(h => row(esc(h.ad), tarih(h.z) + (h.b < 0 ? ' · Ödeme' : ''), `<span class="${h.b < 0 ? 'arti' : ''}">${h.b < 0 ? '−' : '+'}${tl(Math.abs(h.b))}</span>`, h.eid ? `data-f="kayit" data-v="${h.eid}"` : '')).join('') || yok('Açık hesap yok.')}</div>
${jl.length ? `<div><h3>Araçları ve işleri</h3>${jl.map(j => row(`${esc(j.pl)} ${esc(j.ar)}`, `${esc(j.s)} · ${tarih(j.gel)}`, tl(D.isTop(j)), `data-a="ac" data-e="isler" data-v="${j.id}"`)).join('')}</div>` : ''}${btn('Bütün hesaplar', 'data-a="geri"', 'alt')}`;
  },
  rapor() {
    const t = new Date(D.gunBas(Date.now())), son = +new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1), bas = donem === 'gun' ? +t : donem === 'hafta' ? +new Date(t.getFullYear(), t.getMonth(), t.getDate() - 6) : +new Date(t.getFullYear(), t.getMonth(), 1), r = D.rapor(S, bas, son);
    const g = [...Array(7)].map((_, i) => { const a = new Date(t); a.setDate(a.getDate() - 6 + i); const b = new Date(a); b.setDate(b.getDate() + 1); return [i === 6 ? 'Bugün' : a.toLocaleDateString('tr-TR', { weekday: 'short' }), D.rapor(S, +a, +b).net]; }), mx = Math.max(1, ...g.map(x => Math.abs(x[1])));
    const e = n => `<span class="eksi">−${tl(n)}</span>`;
    return chip([['gun', 'Bugün'], ['hafta', 'Son 7 gün'], ['ay', 'Bu ay']], donem, 'donem') + `<div class="kasa"><span>Kazanç<br><span class="n">${eksi(r.net)}</span></span></div><div>${row('Parça satışı', 'Veresiye dahil, iadeler düşülmüş', eksi(r.pg))}${row('Parçaların alış parası', '', e(r.pm))}${row('İşçilik', 'Teslim edilen işler', tl(r.isc))}${r.dg || r.dm ? row('Dışarı yaptırılan', `Ustaya ${tl(r.dm)}`, eksi(yuv(r.dg - r.dm))) : ''}${row('Dükkân gideri', 'Çalışan hakları dahil', e(r.gi))}${r.ind ? row('İndirim ve silinen borç', '', e(r.ind)) : ''}${r.fark ? row('Kasa farkı', '', eksi(r.fark)) : ''}</div>
<h3>Son yedi gün</h3>${g.map(([a, n]) => `<div class="gb"><span>${a}</span><i class="${n < 0 ? 'z' : ''}" style="width:${Math.max(1, Math.abs(n) / mx * 100)}%"></i><b>${eksi(n)}</b></div>`).join('')}
${btn('Excel için kopyala', 'data-f="excel"', 'alt')}`;
  }
};

const uyar = (...a) => { const q = duz(suz), s = duz(a.join(' ')); return !q || s.includes(q) || s.replace(/ /g, '').includes(q.replace(/ /g, '')); };
const SIRA = { Hazır: 0, Yapılıyor: 1, Bekliyor: 2, Teslim: 3 };
const liste = () => D.toplu(liste_);
function liste_() {
  const el = $('li'); if (!el) return;
  const J = () => S.is.filter(j => uyar(j.pl, j.ar, j.s, kisi(j.kid).ad, kisi(j.kid).tel)).sort((a, b) => SIRA[D.durum(S, a)] - SIRA[D.durum(S, b)] || b.gel - a.gel);
  const P = () => S.parca.filter(p => !p.gizli && uyar(p.ad, p.kod, p.uyum, p.raf));
  const K = () => S.kisi.filter(p => !p.gizli && uyar(p.ad, p.tel, D.rakam(p.tel)));
  // Teslim edilen eski işlerden son otuzu görünür, gerisi aramayla bulunur
  const isler = () => { const l = J(); let t = 0; return kes(suz ? l : l.filter(j => D.durum(S, j) !== 'Teslim' || t++ < 30), isKart); };
  if (ek === 'isler') el.innerHTML = `<div class="dik">${isler() || yok(S.is.length ? 'Araç bulunamadı.' : 'Henüz araç yok. Araç gelince üstteki düğmeye basın.')}</div>`;
  if (ek === 'parca') el.innerHTML = kes(P().filter(p => !par || D.stok(S, p.id) <= p.min).sort((a, b) => a.ad.localeCompare(b.ad, 'tr')), parcaRow) || yok(par ? 'Azalan parça yok.' : 'Parça bulunamadı. Üstteki düğmeyle ekleyebilirsiniz.');
  if (ek === 'hesap') el.innerHTML = kes(K().filter(p => p.t === hes).sort((a, b) => D.bakiye(S, b.id) - D.bakiye(S, a.id) || a.ad.localeCompare(b.ad, 'tr')), kisiRow) || yok('Henüz kimse yok.');
  if (ek === 'bugun') { $('ana').hidden = !!suz.trim(); $('ana').style.display = suz.trim() ? 'none' : ''; el.innerHTML = suz.trim() ? K().slice(0, 20).map(kisiRow).join('') + (J().length ? `<div class="dik">${J().slice(0, 20).map(isKart).join('')}</div>` : '') + P().slice(0, 20).map(parcaRow).join('') || yok('Hiçbir yerde bulunamadı.') : ''; }
}
let cizGun;
const ciz = () => D.toplu(ciz_);
function ciz_() {
  if (alt && !bul({ isler: S.is, parca: S.parca, hesap: S.kisi }[ek] || [], alt)) alt = null; // öteki cihazda silinmiş olabilir
  cizGun = new Date().toDateString();
  // Bilgisayarda liste solda, açılan kayıt sağda durur
  const iki = genis.matches && ['isler', 'parca', 'hesap'].includes(ek), a = alt;
  $('tel').classList.toggle('ikili', iki); $('tel').dataset.ek = ek;
  $('bas').textContent = AD[ek]; $('ger').hidden = iki || !alt && (ek !== 'rapor' || genis.matches); $('tarih').textContent = new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' });
  if (iki) {
    alt = null; $('sc').innerHTML = EK[ek](); alt = a;
    $('yan').innerHTML = a ? EK[ek]() : yok({ isler: 'Soldan bir araç seçin.', parca: 'Soldan bir parça seçin.', hesap: 'Soldan bir kişi seçin.' }[ek]);
  } else { $('sc').innerHTML = EK[ek](); $('yan').innerHTML = ''; }
  liste();
  if (iki && a) $('li').querySelector(`[data-v="${a}"]`)?.classList.add('acik');
  $('nav').innerHTML = ['bugun', 'isler', 0, 'parca', 'hesap', 'rapor'].map(k => k ? `<button type="button" data-a="ek" data-v="${k}" ${k === ek ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${IK[k]}"/></svg>${AD[k]}</button>` : `<button type="button" class="plus" data-f="sec" aria-label="Yeni kayıt"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span>Yeni kayıt</span></button>`).join('');
}
const git = e => { ek = e; alt = null; suz = ''; gunK = 0; ciz(); $('sc').scrollTop = 0; };

/* ---- form parçaları ---- */
const I = (id, l, v = '', x = '') => `<label>${l}<input id="f-${id}" value="${esc(v)}" ${x} autocomplete="off"></label>`;
const PR = 'inputmode="decimal"';
const G = (id, l, v = '') => I(id, l, v, 'type="date"');
// Yazdıkça alttan öneri çıkar. on: m müşteri, t toptancı, p parça
const ON = (id, l, on, v = '', vid = '', x = '') => `<div>${I(id, l, v, `data-on="${on}" data-id="${vid}" ${x}`)}<div class="on" id="on-${id}"></div></div>`;
const kisiAl = (l, on, k, x) => ON('k', l, on, k?.ad, k?.id, x);
const parcaAl = p => ON('p', 'Parça adı', 'p', p?.ad, p?.id, 'placeholder="Yazmaya başlayın"') + '<div id="yeni"></div>';
const odeme = (o, b = 'Nasıl ödendi?') => `<fieldset><legend>${b}</legend><div class="ch uclu">${[['n', 'Hepsi nakit'], ['k', 'Hepsi kart'], ['h', 'Hepsi havale']].map(([a, t]) => `<button type="button" data-a="hepsi" data-v="${a}">${t}</button>`).join('')}</div><div class="uclu">${[['n', 'Nakit'], ['k', 'Kart'], ['h', 'Havale']].map(([a, t]) => I('o' + a, t, o?.[a] || '', PR + ' placeholder="0"')).join('')}</div><p class="kal" id="kal" role="status"></p></fieldset>`;
const gunAl = e => G('gun', 'Tarih', isoGun(e?.z ?? Date.now()));

const oku_ = id => $('f-' + id)?.value.trim() ?? '', para = id => num(oku_(id));
const odOku = () => { const o = {}; for (const a of 'nkh') { const v = para('o' + a); if (v) o[a] = v; } return o; };
const dur = m => { throw { m }; };
const gerek = (id, m) => oku_(id) || dur(m);
const adet = () => { const n = num(oku_('n')); return n > 0 ? n : dur('Adet yazın.'); };
const z = e => { const s = oku_('gun'); if (!s || (e && s === isoGun(e.z))) return e?.z ?? Date.now(); if (s === isoGun(Date.now())) return Date.now(); if (gunOku(s) > Date.now()) dur('İleri bir tarih olamaz.'); return gunOku(s).setHours(12); };
// Kayıt ekler; düzeltmeyse eskisinin yerine yazar
// Teslimin numarası işten gelir: iki kişi aynı aracı birden teslim etse de tek kayıt olur
const yaz = o => { const e = form.e, ad = Esit.ben().ad; if (e) { const kim = e.kim; for (const a in e) if (a !== 'id') delete e[a]; Object.assign(e, o, { kim }, kim === ad ? {} : { duzelten: ad }); } else S.k.push({ id: o.tip === 'teslim' ? -o.isid : yeniId(), ...o, kim: ad }); };
function kisiBul(t, id = 'k', zorunlu = 'İsim yazın.') {
  const ad = oku_(id), tel = oku_('tel'), el = $('f-' + id); if (!ad) return zorunlu ? dur(zorunlu) : undefined;
  let p = el.dataset.id && kisi(+el.dataset.id);
  if (!p) p = S.kisi.find(x => x.t === t && duz(x.ad) === duz(ad) && (!tel || !x.tel || D.rakam(x.tel) === D.rakam(tel)));
  if (!p) { p = { id: yeniId(), ad, tel, t }; S.kisi.push(p); } else if (tel) p.tel = tel;
  p.gizli = false; return p.id;
}
function parcaBul(tip, n) {
  const ad = gerek('p', 'Parça adını yazın.'), p = secili(); if (p) { p.gizli = false; return p; }
  const top = para('t'), y = { id: yeniId(), ad, kod: oku_('ykod'), uyum: '', raf: oku_('yraf'), min: 1, al: tip === 'alim' ? yuv(top / n) : para('yal'), sat: tip === 'alim' ? para('ys') : yuv(top / n), acilis: tip === 'alim' || tip === 'iade' ? 0 : n };
  S.parca.push(y); return y;
}
const secili = () => { const el = $('f-p'); if (!el) return; const v = duz(el.value); return el.dataset.id ? parca(+el.dataset.id) : S.parca.find(x => duz(x.ad) === v || x.kod && duz(x.kod) === v); };
const stokBak = (p, n, geri = 0) => { const a = D.stok(S, p.id) + geri; if (n > a) dur(`Stokta ${a} adet var. Rafta daha çok varsa önce parçanın adedini düzeltin.`); };

/* ---- formlar: b başlık, g içerik, k kaydet, d düğme, top ödenecek tutar, mod kalan ne olur ---- */
const F = {
  sec: { b: 'Ne oldu?', g: () => `<div class="sec">${[['arac', 'Araç geldi', 'İşi aç'], ['satis', 'Parça sattım', 'Tezgâhtan satış'], ['tahsilsec', 'Para aldım', 'Borcundan ödedi'], ['odemesec', 'Para verdim', 'Toptancı, usta, avans'], ['gider', 'Gider yaz', 'Kira, elektrik, yemek'], ['alim', 'Mal aldım', 'Toptancıdan parça']].map(x => `<button type="button" data-f="${x[0]}"><b>${x[1]}</b><small>${x[2]}</small></button>`).join('')}</div><div class="ch">${[['parcaduz', 'Yeni parça'], ['kisiduz', 'Yeni kişi'], ['iade', 'Parça iadesi'], ['cevir', 'Bankaya yatır, çek'], ['kasasay', 'Kasayı say']].map(x => `<button type="button" data-f="${x[0]}">${x[1]}</button>`).join('')}</div>` },
  arac: { b: 'Araç geldi', d: 'İşi aç', g: () => ON('pl', 'Plaka', 'pl', '', '', 'placeholder="34 KRL 482" autocapitalize="characters"') + '<div id="bul"></div>' + I('ar', 'Araç', '', 'placeholder="Renault Clio 2016"') + kisiAl('Müşteri adı', 'm') + I('tel', 'Telefon', '', 'type="tel" placeholder="05.."') + I('s', 'Şikâyeti ne?') + '<div class="iki">' + I('km', 'Kilometre', '', 'inputmode="numeric"') + G('soz', 'Ne zamana söz?') + '</div>' + I('not', 'Not', '', 'placeholder="Çizik, bırakılan eşya"'),
    k() { const p = D.plaka(gerek('pl', 'Plakayı yazın.')), kid = kisiBul('m', 'k', 'Müşterinin adını yazın.'), id = yeniId(); S.is.push({ id, pl: p, ar: oku_('ar') || 'Araç yazılmadı', km: oku_('km'), kid, s: gerek('s', 'Şikâyeti yazın.'), not: oku_('not'), soz: oku_('soz'), d: 'Bekliyor', gel: Date.now(), kim: Esit.ben().ad, kl: [] }); ek = 'isler'; alt = id; return 'İş açıldı'; } },
  isduz: { b: 'İşi düzenle', d: 'Kaydet', g: v => { const j = is(+v); return I('pl', 'Plaka', j.pl) + I('ar', 'Araç', j.ar) + kisiAl('Müşteri', 'm', kisi(j.kid)) + I('s', 'Şikâyet', j.s) + '<div class="iki">' + I('km', 'Kilometre', j.km, 'inputmode="numeric"') + G('soz', 'Söz verilen gün', j.soz) + '</div>' + I('not', 'Not', j.not) + (D.teslim(S, j.id) ? '' : btn('Bu işi sil', `data-a="issil" data-v="${j.id}"`, 'sil')); },
    k(v) { const j = is(+v); Object.assign(j, { pl: D.plaka(gerek('pl', 'Plakayı yazın.')), ar: oku_('ar') || 'Araç yazılmadı', kid: kisiBul('m', 'k', 'Müşterinin adını yazın.'), s: gerek('s', 'Şikâyeti yazın.'), km: oku_('km'), soz: oku_('soz'), not: oku_('not') }); return 'İş düzeltildi'; } },
  kisiduz: { b: v => v ? 'Bilgilerini düzenle' : 'Yeni kişi', d: 'Kaydet', g: v => { const p = v ? kisi(+v) : { t: ek === 'hesap' ? hes : 'm' }; return (v ? '' : `<label>Kim?<select id="f-tip">${[['m', 'Müşteri'], ['t', 'Toptancı veya dışarıdaki usta'], ['u', 'Çalışan']].map(([a, t]) => `<option value="${a}" ${a === p.t ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`) + I('ad', 'Adı', p.ad) + I('tel', 'Telefon', p.tel, 'type="tel" placeholder="05.."') + I('not', 'Not', p.not, 'placeholder="Adres, vergi no"') + I('ac', 'Eski defterdeki borç', p.acilis || '', PR + ' placeholder="Yoksa boş bırakın"') + (v ? btn('Bu kişiyi sil', `data-a="kisisil" data-v="${v}"`, 'sil') : ''); },
    k(v) { const ad = gerek('ad', 'Adını yazın.'), a = para('ac'); let p = v && kisi(+v); if (!p) { p = { id: yeniId(), t: oku_('tip') }; S.kisi.push(p); ek = 'hesap'; hes = p.t; alt = p.id; } if (a && a !== p.acilis) p.acz ??= Date.now(); Object.assign(p, { ad, tel: oku_('tel'), not: oku_('not'), acilis: a }); return v ? 'Bilgiler düzeltildi' : 'Kişi eklendi'; } },
  parcaduz: { b: v => v ? 'Parçayı düzenle' : 'Yeni parça', d: 'Kaydet', g: v => { const p = v ? parca(+v) : { min: 1 }; return I('ad', 'Parça adı', p.ad, 'placeholder="İstediğiniz adı yazın"') + '<div class="iki">' + I('al', 'Alış fiyatı', p.al ?? '', PR) + I('sat', 'Satış fiyatı', p.sat ?? '', PR) + (v ? '' : I('n', 'Rafta kaç adet?', '', PR)) + I('min', 'Kaça düşünce uyarsın?', p.min, PR) + I('raf', 'Raf', p.raf) + I('kod', 'Parça kodu', p.kod) + '</div>' + I('uyum', 'Hangi araçlara uyar?', p.uyum) + (v ? btn('Bu parçayı sil', `data-a="parcasil" data-v="${v}"`, 'sil') : ''); },
    k(v) { const ad = gerek('ad', 'Parça adını yazın.'); if (S.parca.some(x => !x.gizli && x.id !== +v && duz(x.ad) === duz(ad) && duz(x.kod) === duz(oku_('kod')))) dur('Aynı adda ve kodda bir parça zaten var.'); const o = { ad, al: para('al'), sat: para('sat'), min: para('min'), raf: oku_('raf'), kod: oku_('kod'), uyum: oku_('uyum') }; if (v) Object.assign(parca(+v), o); else { const id = yeniId(); S.parca.push({ id, ...o, acilis: para('n') }); ek = 'parca'; alt = id; } return v ? 'Parça düzeltildi' : 'Parça eklendi'; } },
  satis: { b: 'Parça sattım', d: 'Satışı kaydet', mod: 'borc', top: () => para('t'), g: (v, e) => parcaAl(parca(e ? e.pid : +v)) + '<div class="iki">' + I('n', 'Kaç adet', e?.n ?? 1, PR) + I('t', 'Toplam tutar', e?.top ?? '', PR) + '</div>' + odeme(e?.od) + kisiAl('Müşteri (borç kalırsa gerekli)', 'm', kisi(e?.kid)) + I('tel', 'Telefon', kisi(e?.kid)?.tel, 'type="tel"') + gunAl(e),
    k(v, e) { const n = adet(), top = para('t') || dur('Tutarı yazın.'), o = odOku(), p = parcaBul('satis', n), al = e && e.pid === p.id ? e.al : p.al; stokBak(p, n, e && e.pid === p.id ? e.n : 0); const kid = kisiBul('m', 'k', top > od(o) ? 'Borç kalıyor, müşterinin adını yazın.' : ''); yaz({ tip: 'satis', z: z(e), pid: p.id, n, top, al, od: o, kid }); return top < al * n ? 'Kaydedildi. Dikkat, alıştan ucuza sattınız' : e ? 'Satış düzeltildi' : 'Satış kaydedildi, stok düştü'; } },
  iade: { b: 'Parça iadesi', d: 'İadeyi kaydet', mod: 'iade', top: () => para('t'), g: (v, e) => parcaAl(parca(e ? e.pid : +v)) + '<div class="iki">' + I('n', 'Kaç adet', e?.n ?? 1, PR) + I('t', 'Geri verilecek tutar', e?.top ?? '', PR) + '</div>' + odeme(e?.od, 'Parayı nasıl geri verdiniz?') + kisiAl('Müşteri (borcundan düşülecekse)', 'm', kisi(e?.kid)) + `<label class="tik"><input type="checkbox" id="f-rafa" ${e && !e.rafa ? '' : 'checked'}>Parça sağlam, rafa geri koydum</label>` + gunAl(e),
    k(v, e) { const n = adet(), top = para('t'), o = odOku(), p = parcaBul('iade', n), kid = kisiBul('m', 'k', top > od(o) ? 'Kalan borçtan düşülecek, müşterinin adını yazın.' : ''); yaz({ tip: 'iade', z: z(e), pid: p.id, n, top, al: e?.al ?? p.al, od: o, kid, rafa: $('f-rafa').checked }); return 'İade kaydedildi'; } },
  gider: { b: 'Gider yaz', d: 'Gideri kaydet', mod: 'tam', top: () => para('t'), g: (v, e) => `<div class="ch">${['Kira', 'Elektrik', 'Su', 'Yemek', 'Yol', 'Vergi'].map(x => `<button type="button" data-a="doldur" data-v="${x}">${x}</button>`).join('')}</div>` + I('s', 'Ne için?', e?.ad) + I('t', 'Tutar', e?.top ?? '', PR) + odeme(e?.od) + gunAl(e),
    k(v, e) { yaz({ tip: 'gider', z: z(e), ad: gerek('s', 'Ne için olduğunu yazın.'), top: para('t') || dur('Tutarı yazın.'), od: odOku() }); return 'Gider kaydedildi'; } },
  alim: { b: 'Mal aldım', d: 'Alımı kaydet', mod: 'alim', top: () => para('t'), g: (v, e, k) => kisiAl('Kimden?', 't', kisi(e ? e.kid : +k)) + parcaAl(parca(e ? e.pid : +v)) + '<div class="iki">' + I('n', 'Kaç adet', e?.n ?? 1, PR) + I('t', 'Toplam tutar', e?.top ?? '', PR) + '</div>' + I('ys', 'Yeni satış fiyatı (tanesi)', '', PR) + odeme(e?.od) + gunAl(e),
    k(v, e) { const n = adet(), top = para('t') || dur('Tutarı yazın.'), kid = kisiBul('t', 'k', 'Kimden aldığınızı yazın.'), p = parcaBul('alim', n); p.al = yuv(top / n); if (para('ys')) p.sat = para('ys'); yaz({ tip: 'alim', z: z(e), pid: p.id, n, top, kid, od: odOku() }); return `Stok arttı, şimdi ${D.stok(S, p.id)} adet`; } },
  tahsilsec: { b: 'Kim ödedi?', g: () => `<div>${S.kisi.filter(p => p.t === 'm' && D.bakiye(S, p.id) > 0).map(p => row(esc(p.ad), esc(p.tel || ''), tl(D.bakiye(S, p.id)), `data-f="tahsil" data-v="${p.id}"`)).join('') || yok('Borçlu müşteri yok.')}</div>` },
  odemesec: { b: 'Kime verdiniz?', g: () => `<div>${S.kisi.filter(p => !p.gizli && (p.t === 'u' || p.t === 't' && D.bakiye(S, p.id) > 0)).map(p => row(esc(p.ad), p.t === 'u' ? 'Çalışan' : 'Toptancı', eksi(D.bakiye(S, p.id)), `data-f="odeme" data-v="${p.id}"`)).join('') || yok('Borcunuz görünmüyor.')}</div>` + btn('Listede yok, gider olarak yaz', 'data-f="gider"', 'alt') },
  tahsil: { b: 'Para aldım', d: 'Kaydet', mod: 'tahsil', top: () => Math.max(0, yuv(borcu() - para('ind'))), g: (v, e) => `<p><b>${esc(kisi(e ? e.kid : +v).ad)}</b>, borcu ${tl(borcu(v, e))}</p>` + odeme(e?.od, 'Ne kadar, nasıl ödedi?') + I('ind', 'Borcundan silinen (indirim)', e?.ind || '', PR + ' placeholder="0"') + G('soz', 'Kalanı ne zaman ödeyecek?', kisi(e ? e.kid : +v).soz) + gunAl(e),
    k(v, e) { const kid = e ? e.kid : +v, o = odOku(), ind = para('ind'); if (!od(o) && !ind) dur('Aldığınız parayı yazın.'); kisi(kid).soz = oku_('soz'); yaz({ tip: 'tahsil', z: z(e), kid, od: o, ind }); return `Kalan borcu: ${eksi(D.bakiye(S, kid))}`; } },
  odeme: { b: 'Para verdim', d: 'Kaydet', mod: 'odeme', top: () => Math.max(0, borcu()), g: (v, e) => { const p = kisi(e ? e.kid : +v); return `<p><b>${esc(p.ad)}</b>, ${p.t === 'u' ? 'içerideki hakkı' : 'borcunuz'} ${eksi(borcu(v, e))}</p>` + odeme(e?.od, 'Ne kadar, nasıl verdiniz?') + gunAl(e); },
    k(v, e) { const kid = e ? e.kid : +v, o = odOku(); if (!od(o)) dur('Verdiğiniz parayı yazın.'); yaz({ tip: 'odeme', z: z(e), kid, od: o }); return `Kalan: ${eksi(D.bakiye(S, kid))}`; } },
  hak: { b: 'Hakkını yaz', d: 'Kaydet', g: (v, e) => I('s', 'Ne için?', e?.ad ?? 'Haftalık') + I('t', 'Tutar', e?.top ?? '', PR) + gunAl(e), k(v, e) { yaz({ tip: 'hak', z: z(e), kid: e ? e.kid : +v, ad: gerek('s', 'Ne için olduğunu yazın.'), top: para('t') || dur('Tutarı yazın.') }); return 'Hakkı yazıldı'; } },
  soz: { b: 'Ne zaman ödeyecek?', d: 'Kaydet', g: v => G('soz', 'Söz verdiği gün', kisi(+v).soz), k(v) { kisi(+v).soz = oku_('soz'); return 'Söz günü yazıldı'; } },
  iscilik: { b: 'İşçilik', d: 'Kaydet', g: (v, e, k, x) => I('s', 'Yapılan iş', x?.ad ?? 'İşçilik') + I('t', 'Tutar', x?.tutar ?? '', PR) + kalemSil(x), k(v, e, x) { kalemYaz(x, { ad: gerek('s', 'Yapılan işi yazın.'), tutar: para('t') }); return 'Kaydedildi'; } },
  isparca: { b: 'Parça', d: 'Kaydet', g: (v, e, k, x) => parcaAl(parca(x?.pid)) + '<div class="iki">' + I('n', 'Kaç adet', x?.n ?? 1, PR) + I('t', 'Müşteriye toplam', x?.tutar ?? '', PR) + '</div>' + kalemSil(x), k(v, e, x) { const n = adet(), p = parcaBul('is', n); stokBak(p, n, x?.pid === p.id ? x.n : 0); kalemYaz(x, { ad: p.ad, pid: p.id, n, mal: x?.pid === p.id ? x.mal : p.al, tutar: para('t') }); return `Kaydedildi, rafta ${D.stok(S, p.id)} kaldı`; } },
  dis: { b: 'Dışarı yaptırdım', d: 'Kaydet', g: (v, e, k, x) => I('s', 'Yapılan iş', x?.ad, 'placeholder="Torna, disk taşlama"') + kisiAl('Kime yaptırdınız?', 't', kisi(x?.kid)) + '<div class="iki">' + I('mal', 'Usta sizden ne alacak?', x?.mal ?? '', PR) + I('t', 'Müşteriye yazılan', x?.tutar ?? '', PR) + '</div><p class="kal">Ustanın alacağı, Toptancılar listesinde sizin borcunuza yazılır.</p>' + kalemSil(x), k(v, e, x) { kalemYaz(x, { ad: gerek('s', 'Yapılan işi yazın.'), kid: kisiBul('t', 'k', 'Kime yaptırdığınızı yazın.'), mal: para('mal'), tutar: para('t'), z: x?.z ?? Date.now() }); return 'Kaydedildi'; } },
  kapora: { b: 'Kapora al', d: 'Kaydet', mod: 'kapora', top: () => 0, g: (v, e) => odeme(e?.od, 'Ne kadar, nasıl verdi?') + gunAl(e), k(v, e) { const o = odOku(); if (!od(o)) dur('Aldığınız kaporayı yazın.'); yaz({ tip: 'kapora', z: z(e), isid: e ? e.isid : alt, od: o }); return 'Kapora yazıldı, teslimde düşülecek'; } },
  teslim: { b: 'Parasını al, teslim et', d: 'Kaydet', mod: 'borc', top: () => yuv(tsKalan() - para('ind')), g: (v, e) => { const j = is(e ? e.isid : alt); return `<p><b>${esc(kisi(j.kid).ad)}</b>, ödenecek ${tl(tsKalan(e))}</p>` + I('ind', 'İndirim', e?.ind || '', PR + ' placeholder="0"') + odeme(e?.od) + G('soz', 'Borç kalırsa ne zaman ödeyecek?', kisi(j.kid).soz) + G('bakim', 'Sonraki bakım hatırlatması', e?.bakim) + gunAl(e); },
    k(v, e) { const isid = e ? e.isid : alt, j = is(isid); if (!e && D.teslim(S, isid)) dur('Bu araç zaten teslim edilmiş.'); if (!j.kl.length) dur('Önce işçilik veya parça ekleyin.'); if (tsKalan() < para('ind')) dur('İndirim veya kapora, tutardan fazla.'); if (oku_('soz')) kisi(j.kid).soz = oku_('soz'); yaz({ tip: 'teslim', z: z(e), isid, ind: para('ind'), od: odOku(), bakim: oku_('bakim') }); return 'Araç teslim edildi'; } },
  sayim: { b: 'Rafı saydım', d: 'Adedi düzelt', g: v => `<p><b>${esc(parca(+v).ad)}</b>, defterde ${D.stok(S, +v)} adet</p>` + I('n', 'Rafta gerçekte kaç adet var?', '', PR), k(v) { gerek('n', 'Saydığınız adedi yazın.'); const f = yuv(num(oku_('n')) - D.stok(S, +v)); if (f) yaz({ tip: 'sayim', z: Date.now(), pid: +v, fark: f }); return f ? 'Adet düzeltildi' : 'Fark yok, defter doğru'; } },
  kasasay: { b: 'Kasayı say', d: 'Kaydet', g: () => `<p>Defterde görünen nakit: <b>${eksi(D.kasa(S).n)}</b></p>` + I('t', 'Kasada gerçekte ne kadar var?', '', PR), k() { gerek('t', 'Saydığınız parayı yazın.'); const f = yuv(para('t') - D.kasa(S).n); if (!S.k.length) { S.ac.n = para('t'); return 'Başlangıç parası yazıldı'; } if (f) yaz({ tip: 'kasafark', z: Date.now(), od: { n: f } }); return f ? `Kasa ${tl(Math.abs(f))} ${f < 0 ? 'eksik' : 'fazla'} çıktı, yazıldı` : 'Kasa tam'; } },
  acilis: { b: 'Defter başlarken', d: 'Kaydet', g: () => '<p>Bu deftere ilk başladığınızda elinizde olan para. Kazanca sayılmaz.</p><div class="iki">' + I('n', 'Kasadaki nakit', S.ac.n || '', PR) + I('h', 'Bankadaki', S.ac.h || '', PR) + '</div>', k() { S.ac = { n: para('n'), h: para('h') }; return 'Başlangıç parası yazıldı'; } },
  cevir: { b: 'Banka işlemi', d: 'Kaydet', g: (v, e) => `<label>Ne yaptınız?<select id="f-y"><option value="1">Kasadan bankaya yatırdım</option><option value="-1" ${e?.top < 0 ? 'selected' : ''}>Bankadan çekip kasaya koydum</option></select></label>` + I('t', 'Tutar', e ? Math.abs(e.top) : '', PR) + gunAl(e), k(v, e) { yaz({ tip: 'cevir', z: z(e), top: +oku_('y') * (para('t') || dur('Tutarı yazın.')) }); return 'Kaydedildi'; } },
  zam: { b: 'Fiyatlara zam yap', d: 'Fiyatları değiştir', g: () => I('y', 'Yüzde kaç?', '', PR + ' placeholder="10"') + '<p class="kal">Bütün parçaların satış fiyatı artar ve en yakın 5 TL’ye yuvarlanır. Alış fiyatları değişmez.</p>', k() { const y = para('y') || dur('Yüzdeyi yazın.'); for (const p of S.parca) p.sat = Math.round(p.sat * (1 + y / 100) / 5) * 5; return `Satış fiyatlarına %${y} zam yapıldı`; } },
  ismesaj: { b: 'Müşteriye mesaj', g: v => { const j = is(alt), t = D.isTop(j), kp = D.kapora(S, j.id), ts = D.teslim(S, j.id), kal = yuv(t - kp - (ts ? (ts.ind || 0) + od(ts.od) : 0)), l = j.kl.map(x => `- ${x.ad}${x.n > 1 ? ' × ' + x.n : ''}: ${tl(x.tutar)}`).join('\n'), sec = v || (ts ? 'fis' : D.durum(S, j) === 'Hazır' ? 'hazir' : 'teklif'), sel = `Merhaba ${kisi(j.kid).ad}, ${j.pl} plakalı aracınız`;
    const M = { teklif: `${sel} için yapılacaklar:\n${l}\nToplam: ${tl(t)}\nOnaylıyor musunuz?`, hazir: `${sel} hazır, alabilirsiniz.\n${l}\nToplam: ${tl(t)}${kp ? `\nKapora: ${tl(kp)}\nKalan: ${tl(kal)}` : ''}`, fis: `${sel} için yapılanlar:\n${l}\nToplam: ${tl(t)}${ts?.ind ? `\nİndirim: ${tl(ts.ind)}` : ''}\nÖdenen: ${tl(yuv(kp + od(ts?.od)))}\nKalan: ${tl(kal)}${j.km ? `\nKilometre: ${j.km}` : ''}` };
    return chip([['teklif', 'Fiyat teklifi'], ['hazir', 'Araç hazır'], ['fis', 'Servis fişi']], sec, 'mesaj') + mesaj(M[sec], kisi(j.kid)); } },
  borcmesaj: { b: 'Borç mesajı', g: v => { const p = kisi(+v); return mesaj(`Merhaba ${p.ad}, dükkânımızdaki kalan hesabınız ${tl(D.bakiye(S, p.id))}. İyi günler dileriz.`, p); } },
  bakim: { b: 'Bakım zamanı gelenler', g: () => S.k.filter(e => e.tip === 'teslim' && e.bakim && gunOku(e.bakim) <= Date.now() + 7 * 864e5).map(e => { const j = is(e.isid); return row(`${esc(j.pl)} ${esc(j.ar)}`, `${esc(kisi(j.kid).ad)} · ${tarih(gunOku(e.bakim))}`, 'Aç', `data-a="ac" data-e="isler" data-v="${j.id}"`); }).join('') },
  excel: { b: 'Excel için kopyala', g: () => '<p>Birini kopyalayın, Excel’de boş bir sayfaya yapıştırın.</p><div class="dik">' + [['k', 'Bütün kayıtlar'], ['kisi', 'Kişiler ve borçlar'], ['parca', 'Parçalar ve stok']].map(([a, t]) => btn(t, `data-a="kopya" data-v="${a}"`, 'alt')).join('') + '</div>' },
  ayar: { b: 'Ayarlar', g: () => `<p class="kal" id="ayd">${esc(DURUM()[1])}</p>` + I('ben', 'Bu cihazı kullanan', Esit.ben().ad) + btn('Adı kaydet', 'data-a="addegis"', 'alt')
    + '<h3>Defteri açabilenler</h3><div id="cih"><p class="bos">Bakılıyor</p></div>'
    + `<h3>Defter</h3>${btn('Defter başlarken elimdeki para', 'data-f="acilis"', 'alt')}${btn('Yedek dosyası al', 'data-a="yedek"', 'alt')}${S.k.length + S.parca.length + S.kisi.length + S.is.length ? '' : '<label class="go alt">Yedekten geri yükle<input type="file" id="geriyuk" accept=".json,application/json" hidden></label>'}`,
    sonra: kisilerCiz },
  kayit: { b: 'Kayıt', g: v => { const e = bul(S.k, +v), a = anlat(e), duzen = F[e.tip] && !['sayim', 'kasafark'].includes(e.tip); return `<div><h3>${esc(a.ad)}</h3><p>${tarih(e.z)} ${saat(e.z)}${a.t !== null ? `<br>Tutar: <b>${eksi(a.t)}</b>` : ''}<br>${esc(a.alt)}${e.kim ? `<br>Yazan: ${esc(e.kim)}${e.duzelten ? `, düzelten: ${esc(e.duzelten)}` : ''}` : ''}</p></div>${duzen ? btn('Düzelt', `data-f="${e.tip}" data-d="${e.id}"`) : ''}${e.tip === 'satis' ? btn('Müşteri iade etti', `data-f="iade" data-v="${e.pid}"`, 'alt') : ''}${e.isid && !(ek === 'isler' && alt === e.isid) ? btn('İşi aç', `data-a="ac" data-e="isler" data-v="${e.isid}"`, 'alt') : ''}${btn(e.tip === 'teslim' ? 'Teslimi geri aç' : 'Bu kaydı sil', `data-a="ksil" data-v="${e.id}"`, 'sil')}`; } }
};
const kalemSil = x => x ? btn('Bunu işten çıkar', `data-a="kalemsil" data-v="${x.id}"`, 'sil') : '';
const kalemYaz = (x, o) => { const j = is(alt); if (x) { for (const a in x) if (a !== 'id') delete x[a]; Object.assign(x, o); } else j.kl.push({ id: yeniId(), ...o }); };
const borcu = (v = form?.v, e = form?.e) => { const kid = e ? e.kid : +v; return yuv(D.bakiye(S, kid) + (e ? od(e.od) + (e.ind || 0) : 0)); };
const tsKalan = (e = form?.e) => { const id = e ? e.isid : alt; return yuv(D.isTop(is(id)) - D.kapora(S, id)); };
const mesaj = (m, p) => { const t = D.rakam(p.tel); return `<textarea id="f-msj" rows="9" aria-label="Mesaj">${esc(m)}</textarea>${t.length === 10 ? `<a class="go" id="wa" target="_blank" rel="noopener" data-t="${t}" href="https://wa.me/90${t}?text=${encodeURIComponent(m)}">WhatsApp’ta aç</a>` : `<p class="kal">WhatsApp için geçerli bir telefon numarası gerekiyor.</p>${btn('Numarasını ekle', `data-f="kisiduz" data-v="${p.id}"`)}`}${btn('Mesajı kopyala', 'data-a="msjkopya"', 'alt')}`; };

/* ---- ödeme kutuları ---- */
// Ana kutu (varsayılan nakit) boşta kalanı kendisi tamamlar: havaleye 500 yazınca nakit o kadar azalır.
function hesapla(kaynak) {
  if (!$('kal') || !$('f-on')) return; const f = F[form.ad], top = f.top();
  if (['on', 'ok', 'oh'].includes(kaynak) && kaynak === 'o' + form.ana) form.ana = null;
  if (form.ana && f.mod !== 'kapora') { const diger = 'nkh'.replace(form.ana, ''); $('f-o' + form.ana).value = Math.max(0, yuv(top - para('o' + diger[0]) - para('o' + diger[1]))) || ''; }
  const o = od(odOku()), d = yuv(top - o);
  $('kal').textContent = f.mod === 'kapora' ? `Alınan: ${tl(o)}` : d < 0 ? (f.mod === 'odeme' ? `Borçtan ${tl(-d)} fazla, avans yazılacak.` : `${tl(-d)} fazla yazdınız.`) : d === 0 ? 'Tam ödendi.' : { borc: `Müşterinin borcuna yazılacak: ${tl(d)}`, alim: `Toptancıya borç kalacak: ${tl(d)}`, tam: `${tl(d)} eksik, nasıl ödendiğini yazın.`, iade: `Müşterinin borcundan düşülecek: ${tl(d)}`, tahsil: `Kalan borcu: ${tl(d)}`, odeme: `Kalan: ${tl(d)}` }[f.mod];
}
function fiyat() { // parça veya adet değişince tutarı doldurur
  if (!form || form.elle || !$('f-p') || !$('f-t')) return; const p = secili(), n = num(oku_('n')); if (p) { $('f-t').value = yuv((form.ad === 'alim' ? p.al : p.sat) * n) || ''; if ($('f-ys') && form.ad === 'alim') $('f-ys').value = p.sat; }
}
function yeniMi() { // listede olmayan parça için ek kutular
  const y = $('yeni'); if (!y) return; const v = oku_('p'), var_ = !v || secili();
  if (var_) y.innerHTML = ''; else if (!y.innerHTML) y.innerHTML = `<div class="kal">Listede yok, yeni parça olarak eklenecek.</div><div class="iki">${form.ad === 'alim' ? '' : I('yal', 'Size kaça gelmişti?', '', PR)}${I('yraf', 'Raf')}${I('ykod', 'Parça kodu')}</div>`;
}
function oner(el) {
  const id = el.id.slice(2), on = el.dataset.on, k = $('on-' + id), q = duz(el.value); if (!k) return;
  let l = [];
  if (q && !el.dataset.id) {
    if (on === 'p') l = S.parca.filter(p => !p.gizli && duz([p.ad, p.kod, p.uyum].join(' ')).includes(q)).map(p => [p.id, p.ad, `${D.stok(S, p.id)} adet, ${tl(p.sat)}`]);
    else if (on === 'pl') l = [...new Map(S.is.map(j => [j.pl, j])).values()].filter(j => duz(j.pl).replace(/ /g, '').includes(q.replace(/ /g, ''))).map(j => [j.id, j.pl, `${j.ar}, ${kisi(j.kid).ad}`]);
    else l = S.kisi.filter(p => p.t === on && !p.gizli && (duz(p.ad).includes(q) || D.rakam(q) && D.rakam(p.tel).includes(D.rakam(q)))).map(p => [p.id, p.ad, p.tel || 'Telefon yok']);
  }
  k.innerHTML = l.slice(0, 4).map(x => `<button type="button" data-a="on" data-i="${id}" data-v="${x[0]}"><b>${esc(x[1])}</b><small>${esc(x[2])}</small></button>`).join('');
}
function onSec(id, v) {
  const el = $('f-' + id), on = el.dataset.on; el.dataset.id = v;
  if (on === 'p') { el.value = parca(+v).ad; form.elle = false; yeniMi(); fiyat(); hesapla(); }
  else if (on === 'pl') { const j = is(+v), k = kisi(j.kid); el.value = j.pl; $('f-ar').value = j.ar; $('f-k').value = k.ad; $('f-k').dataset.id = k.id; $('f-tel').value = k.tel || ''; $('bul').innerHTML = `<p class="kal">Bu araç daha önce geldi: ${esc(j.s)}</p>`; }
  else { const k = kisi(+v); el.value = k.ad; if ($('f-tel')) $('f-tel').value = k.tel || ''; }
  $('on-' + id).innerHTML = '';
}

/* ---- aç, kapat, kaydet ---- */
function ac(ad, v, did, kid) {
  let x = null; if (ad === 'kalem') { x = is(alt).kl.find(k => k.id === +v); ad = x.pid ? 'isparca' : x.kid ? 'dis' : 'iscilik'; }
  const f = F[ad], e = did ? bul(S.k, +did) : null; form = { ad, v, e, x, ana: e ? null : 'n', elle: !!(e || x) };
  $('sh').hidden = false;
  $('sh').innerHTML = `<form novalidate role="dialog" aria-modal="true" aria-label="Form"><header><h3>${e ? 'Kaydı düzelt' : typeof f.b === 'function' ? f.b(v) : f.b}</h3><button type="button" data-a="kapat">Kapat</button></header>${f.g(v, e, kid, x)}<p id="hata" class="eksi" role="alert"></p>${f.d ? `<button class="go">${f.d}</button>` : ''}</form>`;
  fiyat(); hesapla(); f.sonra?.(); if (!('ontouchstart' in window)) $('sh').querySelector('input,.sec button')?.focus({ preventScroll: true });
}
const kapat = () => { $('sh').hidden = true; $('sh').innerHTML = ''; form = null; if (gelen) { gelen = false; S = Esit.defter(); ciz(); } };
function soyle(t, g = true) { $('ts').innerHTML = `<span>${esc(t)}</span>${g ? '<button type="button" data-a="undo">Geri al</button>' : ''}`; $('ts').hidden = false; clearTimeout(zaman); zaman = setTimeout(() => $('ts').hidden = true, 9000); }
// İşi yapar, değişeni ortak deftere yollar; hata çıkarsa defteri olduğu gibi bırakır
function yap(is_) {
  const once = Esit.kopya(Esit.duzle(S)), yer = [ek, alt, hes];
  try {
    let m = is_(); const son = Esit.duzle(S), n = D.kasa(S).n; if (n < 0 && n < D.kasa(Esit.kur(once)).n) m = `${m}. Dikkat, kasadaki nakit eksiye düştü`;
    eskisi = [Esit.kopya(Esit.fark(son, once)), yer]; Esit.ekle(Esit.fark(once, son)); form = null; S = Esit.defter(); kapat(); ciz(); if (m) soyle(m);
  } catch (h) { S = Esit.kur(once);[ek, alt, hes] = yer; if (form?.e) form.e = bul(S.k, form.e.id); if (form?.x) form.x = is(alt).kl.find(k => k.id === form.x.id); if (!h.m) throw h; $('hata') ? ($('hata').textContent = h.m, $('hata').scrollIntoView({ block: 'nearest' })) : soyle(h.m, false); }
}
function kaydet() {
  const f = F[form.ad]; if (!f.k) return;
  yap(() => {
    if ($('f-on')) { const d = yuv(f.top() - od(odOku())); if (d < 0 && !['kapora', 'odeme'].includes(f.mod)) dur('Ödenen para tutardan fazla.'); if (d > 0 && f.mod === 'tam') dur('Ödemenin tamamını yazın.'); }
    return f.k(form.v, form.e, form.x);
  });
}
async function kopyala(t) { try { await navigator.clipboard.writeText(t); soyle('Kopyalandı', false); } catch { soyle('Kopyalanamadı, yazıyı elle seçin', false); } }
const tablo = a => { const s = n => String(n).replace('.', ','); const l = a === 'parca' ? [['Parça', 'Kod', 'Raf', 'Uyan araçlar', 'Adet', 'Alış', 'Satış'], ...S.parca.filter(p => !p.gizli).map(p => [p.ad, p.kod, p.raf, p.uyum, s(D.stok(S, p.id)), s(p.al), s(p.sat)])] : a === 'kisi' ? [['Ad', 'Telefon', 'Tür', 'Kalan'], ...S.kisi.filter(p => !p.gizli).map(p => [p.ad, p.tel, { m: 'Müşteri', t: 'Toptancı', u: 'Çalışan' }[p.t], s(D.bakiye(S, p.id))])] : [['Tarih', 'Saat', 'Kayıt', 'Tutar', 'Açıklama'], ...[...S.k].sort((x, y) => x.z - y.z).map(e => { const n = anlat(e); return [new Date(e.z).toLocaleDateString('tr-TR'), saat(e.z), n.ad, n.t === null ? '' : s(n.t), n.alt]; })]; return l.map(r => r.map(c => String(c ?? '').replace(/[\t\n]/g, ' ')).join('\t')).join('\n'); };

const yerler = {};
const A = {
  ek: git, kapat,
  geri() { if (ek === 'rapor') return git('bugun'); alt = null; ciz(); $('sc').scrollTop = yerler[ek] || 0; },
  ac(v, b) { kapat(); const y = b.dataset.e || ek, ust = $('sc').scrollTop, kal = genis.matches && y === ek; if (!alt) yerler[ek] = ust; if (y !== ek) suz = ''; ek = y; alt = +v; if (y === 'hesap') hes = kisi(alt).t; ciz(); $('sc').scrollTop = kal ? ust : 0; $('yan').scrollTop = 0; },
  az() { git('parca'); par = 'az'; ciz(); }, hesm() { hes = 'm'; git('hesap'); },
  par(v) { par = v; ciz(); }, hes(v) { hes = v; suz = ''; ciz(); }, donem(v) { donem = v; ciz(); }, gun(v) { gunK = Math.max(0, gunK + +v); ciz(); },
  durum(v) { yap(() => { is(alt).d = v; return 'Durum: ' + v; }); },
  onay() { yap(() => { const j = is(alt); j.onay = j.onay ? null : Date.now(); return j.onay ? 'Onay saatiyle yazıldı' : 'Onay kaldırıldı'; }); },
  hepsi(v) { form.ana = v; for (const a of 'nkh') if (a !== v) $('f-o' + a).value = ''; hesapla(); },
  doldur(v) { $('f-s').value = v; }, on: (v, b) => onSec(b.dataset.i, v), mesaj: v => ac('ismesaj', v),
  msjkopya: () => kopyala($('f-msj').value), kopya: v => kopyala(tablo(v)),
  ksil(v) { yap(() => { const e = bul(S.k, +v); if (e.tip === 'kapora' && D.teslim(S, e.isid)) dur('Önce teslimi geri açın.'); S.k = S.k.filter(x => x !== e); return e.tip === 'teslim' ? 'Teslim geri açıldı' : 'Kayıt silindi'; }); },
  kalemsil(v) { yap(() => { const j = is(alt); j.kl = j.kl.filter(k => k.id !== +v); return 'İşten çıkarıldı'; }); },
  issil(v) { yap(() => { if (D.kapora(S, +v)) dur('Bu işte kapora var. Önce kapora kaydını silin.'); S.is = S.is.filter(j => j.id !== +v); alt = null; return 'İş silindi, parçalar rafa döndü'; }); },
  kisisil(v) { yap(() => { if (D.bakiye(S, +v)) dur('Açık hesabı var. Önce hesabı kapatın.'); kisi(+v).gizli = true; ek = 'hesap'; alt = null; return 'Kişi listeden kaldırıldı'; }); },
  parcasil(v) { yap(() => { parca(+v).gizli = true; ek = 'parca'; alt = null; return 'Parça listeden kaldırıldı'; }); },
  undo() { if (!eskisi) return; Esit.ekle(eskisi[0]); S = Esit.defter();[ek, alt, hes] = eskisi[1]; eskisi = null; ciz(); soyle('Geri alındı', false); },
  addegis() { const ad = oku_('ben'); if (!ad) return $('hata').textContent = 'Adınızı yazın.'; Esit.adDegis(ad); kapat(); soyle('Adınız değişti', false); },
  async kisiekle(v, b) { const e = oku_('gmail'); if (!e) return $('hata').textContent = 'Gmail adresini yazın.'; b.disabled = true; $('hata').textContent = ''; try { await Esit.kisiEkle(e); await kisilerCiz(); soyle('Eklendi, artık kendi hesabıyla girebilir', false); } catch (h) { b.disabled = false; $('hata').textContent = h.message === 'ADRES' ? 'Adres eksik görünüyor. Örnek: ahmet@gmail.com' : 'Eklenemedi. İnternet bağlantısına bakın.'; } },
  async cikar(v, b) { if (!b.dataset.emin) { b.dataset.emin = 1; b.textContent = 'Emin misiniz?'; return; } b.disabled = true; try { await Esit.cikar(b.dataset.e || null, b.dataset.c || null); await kisilerCiz(); soyle('Çıkarıldı', false); } catch { b.disabled = false; $('hata').textContent = 'Çıkarılamadı. İnternet bağlantısına bakın.'; } },
  async yedek() {
    const ad = `dukkan-defteri-${isoGun(Date.now())}.json`, f = new File([JSON.stringify({ defter: 1, d: Esit.duzle(S) })], ad, { type: 'application/json' });
    if ('ontouchstart' in window && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch {} return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = ad; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); soyle('Yedek indirildi', false);
  },
  simdi() { Esit.esitle(); }
};

$('tel').addEventListener('click', e => { if (e.target === $('sh')) return kapat(); const b = e.target.closest('[data-a],[data-f]'); if (!b) return; const { a, f, v, d, k } = b.dataset; f ? ac(f, v, d, k) : A[a](v, b); });
$('tel').addEventListener('submit', e => { e.preventDefault(); kaydet(); });
$('tel').addEventListener('keydown', e => { if (e.key === 'Escape') kapat(); });
$('tel').addEventListener('input', e => {
  const t = e.target, i = t.id;
  if (i === 'ara') { suz = t.value; return liste(); }
  if (i === 'f-msj') { const w = $('wa'); if (w) w.href = `https://wa.me/90${w.dataset.t}?text=${encodeURIComponent(t.value)}`; return; }
  if (t.dataset.on) { t.dataset.id = ''; oner(t); }
  if (i === 'f-t') form.elle = true;
  if (i === 'f-p' || i === 'f-n') { yeniMi(); fiyat(); }
  hesapla(i.slice(2));
});

/* ---- ortak defterle bağlantı ---- */
let gelen = false;
const DURUM = () => { const n = Esit.bekleyen(), b = n ? ` ${n} değişiklik gönderilmeyi bekliyor, internet gelince kendiliğinden gider.` : ''; return { tamam: ['Güncel', 'Bütün cihazlar aynı defteri görüyor.'], bekle: ['Bağlanıyor', 'Bağlanıyor.' + b], yolla: ['Gönderiliyor', 'Gönderiliyor.'], yok: [n ? `Çevrimdışı, ${n} bekliyor` : 'Çevrimdışı', 'Şu an bağlantı yok, yazmaya devam edebilirsiniz.' + b], dolu: ['Yer kalmadı', 'Bu cihazda yer kalmadı. Biraz yer açın.'], kapali: ['', ''] }[Esit.durum()]; };
function haber(yeni) {
  if (Esit.durum() === 'kapali') { S = null; document.body.innerHTML = '<div class="kur"><h1>Defter başka pencerede açık</h1><p>Karışmasın diye bu pencere durdu.</p><button class="go" onclick="location.reload()">Burada kullan</button></div>'; return; }
  if (Esit.durum() === 'giris' && S) { S = null; form = null; $('tel').hidden = true; return karsila('Bu cihazın izni kaldırılmış ya da yenilenmesi gerekiyor. Yeniden girin; burada yazdıklarınız duruyor.'); }
  if (!S) return; const d = DURUM(); $('drm').textContent = d[0]; $('drm').dataset.d = Esit.durum(); if ($('ayd')) $('ayd').textContent = d[1];
  if (!yeni) return;
  // Form açıkken ekran değişmez, kapanınca yenilenir
  if (form) { gelen = true; return; }
  S = Esit.defter(); const el = document.activeElement, ara = el?.id === 'ara' && [el.selectionStart, el.selectionEnd], y = [$('sc').scrollTop, $('yan').scrollTop];
  ciz(); $('sc').scrollTop = y[0]; $('yan').scrollTop = y[1]; if (ara) { $('ara').focus({ preventScroll: true }); $('ara').setSelectionRange(...ara); }
}
async function kisilerCiz() {
  let h; try {
    const r = await Esit.kisiler(), at = (oz, ad) => r.sahip ? `<button type="button" class="cik" data-a="cikar" ${oz} aria-label="${esc(ad)} çıkar">Çıkar</button>` : '';
    h = r.uye.map(u => `<div class="uye"><div class="uy"><b>${esc(u.e)}</b><small>${u.s ? 'Defterin sahibi' : 'Kayıt yazabilir'}</small></div>${u.s ? '' : at(`data-e="${esc(u.e)}"`, u.e)}</div>` + (r.cihaz || []).filter(c => c.e === u.e).map(c => `<div class="uye alt"><div class="uy">${esc(c.ad || 'Adsız')}<small>${c.id === Esit.ben().cihaz ? 'Bu cihaz' : `Son bağlantı ${tarih(c.z)} ${saat(c.z)}`}</small></div>${c.id === Esit.ben().cihaz ? '' : at(`data-c="${esc(c.id)}"`, c.ad || 'Cihazı')}</div>`).join('')).join('')
      + (r.sahip ? I('gmail', 'Birini ekle', '', 'type="email" inputmode="email" autocapitalize="none" autocomplete="off" placeholder="Gmail adresi"') + btn('Ekle', 'data-a="kisiekle"', 'alt') : '');
  } catch { h = yok('Liste için internet gerekiyor.'); }
  if ($('cih')) $('cih').innerHTML = h;
}
function defteriAc() { S = Esit.defter(); $('kur').hidden = true; $('tel').hidden = false; ciz(); haber(); }

/* ---- ilk açılış ---- */
const GOOGLE = '<svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.2 5.5-4.7 7.2l7.7 6C44.4 38 47 32 47 24.6z"/><path fill="#FBBC05" d="M10.5 28.6a14.500 14.500 0 0 1 0-9.200l-8-6.200a24 24 0 0 0 0 21.600z"/><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-5 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-8 6.200C6.500 42.600 14.600 48 24 48z"/></svg>';
const GHATA = { VAZGEC: 'Giriş tamamlanmadı. Bir daha deneyin.', ESKI: 'Giriş yarıda kaldı. Bir daha deneyin.', AG: 'Bağlanılamadı. İnternete bakıp tekrar deneyin.' };
function karsila(not = '') {
  const K = $('kur'), ios = /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone;
  K.hidden = false;
  if (ios) { K.innerHTML = `<h1>Dükkân defteri</h1><p>Önce programı ana ekrana ekleyin:</p><ol><li>Safari’de Paylaş’a basın. Göremiyorsanız adres çubuğunun solundaki çizgili düğmeye basın, Paylaş orada.</li><li>“Ana Ekrana Ekle”yi seçin. Listede yoksa önce “Daha Fazla”ya basın.</li><li>Sağ üstteki “Ekle”ye basın.</li><li>Ana ekrandaki Defter simgesinden açın.</li></ol>`; return; }
  K.innerHTML = `<h1>Dükkân defteri</h1><p>Google hesabınızla girin, defteriniz açılsın.</p><p id="kh" class="eksi" role="alert">${esc(not)}</p><button class="go google" type="button" id="gg">${GOOGLE}Google ile gir</button><p class="giz"><a href="gizlilik.html">Gizlilik</a></p>`;
  $('gg').onclick = async () => { const m = window.webkit?.messageHandlers?.giris, a = await Esit.girisAdres(!!m); if (m) m.postMessage(a); else location.href = a; };
}
async function googleGeldi(parca) {
  $('kur').hidden = false; $('kur').innerHTML = '<h1>Dükkân defteri</h1><p>Defteriniz açılıyor</p>';
  try { await Esit.girisBitir(parca); defteriAc(); } catch (h) { karsila(h.message === 'UYE' ? `${h.eposta || 'Bu hesap'} bu defteri açamıyor. Başka hesapla girin ya da defterin sahibi Ayarlar’dan bu adresi eklesin.` : GHATA[h.message] || GHATA.AG); }
}

$('tel').addEventListener('change', async e => {
  if (e.target.id !== 'geriyuk') return;
  try { const j = JSON.parse(await e.target.files[0].text()); if (j.defter !== 1 || !j.d['ac:0']) throw 0; yap(() => { S = Esit.kur(j.d); return 'Yedek geri yüklendi'; }); } catch { $('hata').textContent = 'Bu dosya bir defter yedeği değil.'; }
});
genis.addEventListener('change', () => S && !form && ciz());
setInterval(() => { if (S && !form && cizGun !== new Date().toDateString() && document.activeElement?.id !== 'ara') ciz(); }, 60000);
if ('serviceWorker' in navigator) { const ilk = !navigator.serviceWorker.controller; navigator.serviceWorker.register('sw.js').catch(() => {}); let bir; navigator.serviceWorker.addEventListener('controllerchange', () => { if (ilk || bir) return; bir = 1; const t = setInterval(() => { if (!form && !$('tel').hidden) { clearInterval(t); location.reload(); } }, 1500); }); }
window.googleGeldi = googleGeldi;
const GELEN = /[#&](id_token|error)=/.test(location.hash) ? location.hash.slice(1) : '';
if (GELEN) history.replaceState(null, '', location.pathname);
// Mac programı girişi kendi penceresinde açar, sonuç ona geri verilir
if (/(^|&)state=mac-/.test(GELEN)) { $('kur').innerHTML = '<h1>Giriş tamam</h1><p>Defter programına dönebilirsiniz.</p>'; location.href = 'dukkandefteri://giris#' + GELEN; }
else Esit.basla(haber).then(b => GELEN ? googleGeldi(GELEN) : b ? defteriAc() : karsila(), () => { $('kur').hidden = false; $('kur').innerHTML = '<h1>Defter açılamadı</h1><p>Tarayıcı bu cihazda kayıt tutmaya izin vermiyor. Gizli pencerede açtıysanız normal pencerede açın.</p>'; });
}
