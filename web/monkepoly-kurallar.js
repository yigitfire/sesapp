// Monkepoly kuralları. Sadece veri ve saf fonksiyonlar: arayüz yok, ağ yok.
// Oyunu "masa sahibi"nin (oyunu kuranın) uygulaması yürütür: oyuncuların istekleri ona gider,
// o kurallara göre uygular ve yeni durumu herkese yollar. Böylece herkes aynı tahtayı görür.

export const BASLANGIC_PARASI = 15000
export const BASLANGIC_ODULU = 2000
export const KEFALET = 500
export const MAX_OYUNCU = 6

// Mülk grupları (renk tahtadaki şerit rengi).
export const GRUPLAR = {
  A: {renk: '#8a4b2a', ev: 500},
  B: {renk: '#9fd8f2', ev: 500},
  C: {renk: '#d6338f', ev: 1000},
  D: {renk: '#f5961e', ev: 1000},
  E: {renk: '#e2231a', ev: 1500},
  F: {renk: '#fbe014', ev: 1500},
  G: {renk: '#14a259', ev: 2000},
  H: {renk: '#0b66b5', ev: 2000},
}

// 40 kare. tur: mulk | havalimani | idare | kart | vergi | baslangic | kafes | mola | kafeseGir
const m = (ad, grup, fiyat, kira) => ({tur: 'mulk', ad, grup, fiyat, kira})
export const KARELER = [
  {tur: 'baslangic', ad: 'Başlangıç'},
  m('Kars', 'A', 600, [20, 100, 300, 900, 1600, 2500]),
  {tur: 'kart', ad: 'Sürpriz', deste: 'surpriz'},
  m('Erzurum', 'A', 600, [40, 200, 600, 1800, 3200, 4500]),
  {tur: 'vergi', ad: 'Gelir Vergisi', tutar: 2000},
  {tur: 'havalimani', ad: 'Esenboğa Havalimanı', kisa: 'Esenboğa', fiyat: 2000},
  m('Trabzon', 'B', 1000, [60, 300, 900, 2700, 4000, 5500]),
  {tur: 'kart', ad: 'Muz Kartı', deste: 'muz'},
  m('Samsun', 'B', 1000, [60, 300, 900, 2700, 4000, 5500]),
  m('Sivas', 'B', 1200, [80, 400, 1000, 3000, 4500, 6000]),
  {tur: 'kafes', ad: 'Kafes'},
  m('Konya', 'C', 1400, [100, 500, 1500, 4500, 6250, 7500]),
  {tur: 'idare', ad: 'Elektrik İdaresi', kisa: 'Elektrik', fiyat: 1500},
  m('Kayseri', 'C', 1400, [100, 500, 1500, 4500, 6250, 7500]),
  m('Eskişehir', 'C', 1600, [120, 600, 1800, 5000, 7000, 9000]),
  {tur: 'havalimani', ad: 'Adnan Menderes Havalimanı', kisa: 'A. Menderes', fiyat: 2000},
  m('Gaziantep', 'D', 1800, [140, 700, 2000, 5500, 7500, 9500]),
  {tur: 'kart', ad: 'Sürpriz', deste: 'surpriz'},
  m('Adana', 'D', 1800, [140, 700, 2000, 5500, 7500, 9500]),
  m('Mersin', 'D', 2000, [160, 800, 2200, 6000, 8000, 10000]),
  {tur: 'mola', ad: 'Muz Molası'},
  m('Bursa', 'E', 2200, [180, 900, 2500, 7000, 8750, 10500]),
  {tur: 'kart', ad: 'Muz Kartı', deste: 'muz'},
  m('Antalya', 'E', 2200, [180, 900, 2500, 7000, 8750, 10500]),
  m('Bodrum', 'E', 2400, [200, 1000, 3000, 7500, 9250, 11000]),
  {tur: 'havalimani', ad: 'Sabiha Gökçen Havalimanı', kisa: 'S. Gökçen', fiyat: 2000},
  m('İzmir', 'F', 2600, [220, 1100, 3300, 8000, 9750, 11500]),
  m('Çeşme', 'F', 2600, [220, 1100, 3300, 8000, 9750, 11500]),
  {tur: 'idare', ad: 'Su İdaresi', kisa: 'Su İdaresi', fiyat: 1500},
  m('Ankara', 'F', 2800, [240, 1200, 3600, 8500, 10250, 12000]),
  {tur: 'kafeseGir', ad: 'Kafese Gir'},
  m('Kadıköy', 'G', 3000, [260, 1300, 3900, 9000, 11000, 12750]),
  m('Beşiktaş', 'G', 3000, [260, 1300, 3900, 9000, 11000, 12750]),
  {tur: 'kart', ad: 'Sürpriz', deste: 'surpriz'},
  m('Nişantaşı', 'G', 3200, [280, 1500, 4500, 10000, 12000, 14000]),
  {tur: 'havalimani', ad: 'İstanbul Havalimanı', kisa: 'İstanbul Hvl.', fiyat: 2000},
  {tur: 'kart', ad: 'Muz Kartı', deste: 'muz'},
  m('Etiler', 'H', 3500, [350, 1750, 5000, 11000, 13000, 15000]),
  {tur: 'vergi', ad: 'Lüks Vergisi', tutar: 1000},
  m('Bebek', 'H', 4000, [500, 2000, 6000, 14000, 17000, 20000]),
]
export const KAFES_KARESI = 10
export const satilabilir = k => ['mulk', 'havalimani', 'idare'].includes(KARELER[k].tur)
export const fiyatAl = k => KARELER[k].fiyat
export const grupKareleri = g => KARELER.map((x, i) => x.grup === g ? i : -1).filter(i => i >= 0)

// Kartlar. e: etki
export const KARTLAR = {
  muz: [
    {y: "Başlangıç'a ilerle ve ₺2.000 al.", e: {git: 0}},
    {y: "Bebek'e ilerle. Muzlarını orada ye.", e: {git: 39}},
    {y: "Ankara'ya ilerle.", e: {git: 29}},
    {y: "Bursa'ya ilerle, İskender seni bekliyor.", e: {git: 21}},
    {y: 'En yakın havalimanına uç. Sahibi varsa ona iki kat kira öde.', e: {havalimani: true}},
    {y: "İstanbul Havalimanı'na uç.", e: {git: 35}},
    {y: 'Muz borsasında kazandın: ₺1.500 al.', e: {para: 1500}},
    {y: 'Kafesten Çıkış kartı. Saklayabilir ya da satabilirsin.', e: {cikis: true}},
    {y: '3 kare geri git. Muz kabuğuna bastın.', e: {geri: 3}},
    {y: 'Kafese gir. Başlangıç\'tan geçme, ödül alma.', e: {kafes: true}},
    {y: 'Evlerin boyanacak: her ev için ₺250, her otel için ₺1.000 öde.', e: {tamir: [250, 1000]}},
    {y: 'Muz kamyonuyla hız yaptın: ₺150 ceza öde.', e: {para: -150}},
    {y: 'Grubun reisi seçildin: her oyuncuya ₺500 öde.', e: {herkese: 500}},
    {y: 'Bananacoin\'in değerlendi: ₺1.000 al.', e: {para: 1000}},
    {y: 'Muz tarlan ürün verdi: ₺1.500 al.', e: {para: 1500}},
    {y: 'Maymun bakım ücreti: ₺500 öde.', e: {para: -500}},
  ],
  surpriz: [
    {y: "Başlangıç'a ilerle ve ₺2.000 al.", e: {git: 0}},
    {y: 'ATM fazladan para verdi: ₺2.000 al.', e: {para: 2000}},
    {y: 'Veteriner faturası: ₺500 öde.', e: {para: -500}},
    {y: 'Eski telefonunu sattın: ₺500 al.', e: {para: 500}},
    {y: 'Kafesten Çıkış kartı. Saklayabilir ya da satabilirsin.', e: {cikis: true}},
    {y: 'Kafese gir. Başlangıç\'tan geçme, ödül alma.', e: {kafes: true}},
    {y: 'Doğum günün kutlu olsun! Her oyuncudan ₺100 al.', e: {herkesten: 100}},
    {y: 'Vergi iaden yattı: ₺200 al.', e: {para: 200}},
    {y: 'Diş doktoru: ₺1.000 öde.', e: {para: -1000}},
    {y: 'Kurs taksidi: ₺500 öde.', e: {para: -500}},
    {y: 'Arkadaşına bilgisayar kurdun: ₺250 al.', e: {para: 250}},
    {y: 'Yol çalışması: her ev için ₺400, her otel için ₺1.150 öde.', e: {tamir: [400, 1150]}},
    {y: 'Maymun güzellik yarışmasında birinci oldun: ₺100 al.', e: {para: 100}},
    {y: 'Uzak bir akraban sana muz bahçesi bıraktı: ₺1.000 al.', e: {para: 1000}},
    {y: 'Sigortan ödendi: ₺1.000 al.', e: {para: 1000}},
    {y: 'Tatil kumbaran doldu: ₺1.000 al.', e: {para: 1000}},
  ],
}

export const PIYONLAR = ['🐵', '🍌', '🥥', '🦜', '🎩', '🛵', '🎸', '🍉']

const karistir = n => {
  const a = [...Array(n).keys()]
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}
const zarAt = () => 1 + Math.floor(Math.random() * 6)
// Türkçe ekler (ünlü uyumu): ek('Ahmet','a') -> "Ahmet'e", ek('Su İdaresi','i') -> "Su İdaresi'ni".
// tur: 'i' (belirtme), 'a' (yönelme), 'da' (bulunma), 'dan' (ayrılma), 'in' (ilgi).
export function ek(ad, tur) {
  ad = String(ad || '')
  const kucuk = ad.toLocaleLowerCase('tr')
  const sesli = [...kucuk].reverse().find(c => 'aeıioöuü'.includes(c)) || 'e'
  const kalin = 'aıou'.includes(sesli)
  const son = kucuk.slice(-1), sesliyleBiter = 'aeıioöuü'.includes(son)
  const sert = 'fstkçşhp'.includes(son)
  // "İdaresi", "Havalimanı" gibi tamlamalar: kaynaştırma 'n' (İdaresi'ni, Havalimanı'na).
  const tamlama = /(idaresi|havalimanı|vergisi|kartı|molası)$/.test(kucuk)
  const dortlu = kalin ? ('ou'.includes(sesli) ? 'u' : 'ı') : ('öü'.includes(sesli) ? 'ü' : 'i')
  const ikili = kalin ? 'a' : 'e'
  const tampon = tamlama ? 'n' : ''
  let e
  if (tur === 'i') e = (sesliyleBiter ? (tamlama ? 'n' : 'y') : '') + dortlu
  else if (tur === 'a') e = (sesliyleBiter ? (tamlama ? 'n' : 'y') : '') + ikili
  else if (tur === 'da') e = tampon + (sert && !tamlama ? 't' : 'd') + ikili
  else if (tur === 'dan') e = tampon + (sert && !tamlama ? 't' : 'd') + ikili + 'n'
  else if (tur === 'in') e = (sesliyleBiter ? 'n' : '') + dortlu + 'n'
  return ad + "'" + e
}
export const tl = n => '₺' + Math.round(n).toLocaleString('tr-TR')

export function yeniOyun(masaSahibi, oyunId) {
  return {
    id: oyunId, v: 1, sahip: masaSahibi, faz: 'lobi', oyuncular: [], sira: 0,
    adim: 'zar', zar: [1, 1], zarNo: 0, cift: 0, mulk: {}, bekleyen: null, borc: null, takas: null,
    desteler: {muz: karistir(KARTLAR.muz.length), surpriz: karistir(KARTLAR.surpriz.length)},
    kart: null, kartNo: 0, log: [], kazanan: null, baslangic: 0,
  }
}

export const oyuncuAl = (st, id) => st.oyuncular.find(o => o.id === id)
export const siradaki = st => st.oyuncular[st.sira]
const ad = (st, id) => oyuncuAl(st, id)?.ad || 'Biri'
const logla = (st, y) => { st.log.push({z: Date.now(), y}); if (st.log.length > 80) st.log.splice(0, st.log.length - 80) }

export const sahibi = (st, k) => st.mulk[k]?.s || null
export function grubuTamam(st, g, id) {
  return grupKareleri(g).every(k => sahibi(st, k) === id)
}
export function kiraHesapla(st, k, zarToplami, kartla) {
  const kare = KARELER[k], mk = st.mulk[k]
  if (!mk || mk.ipotek) return 0
  if (kare.tur === 'mulk') {
    if (mk.ev > 0) return kare.kira[mk.ev]
    return kare.kira[0] * (grubuTamam(st, kare.grup, mk.s) ? 2 : 1)
  }
  if (kare.tur === 'havalimani') {
    const sayi = KARELER.filter((x, i) => x.tur === 'havalimani' && sahibi(st, i) === mk.s).length
    return 250 * 2 ** (sayi - 1) * (kartla ? 2 : 1)
  }
  if (kare.tur === 'idare') {
    const sayi = KARELER.filter((x, i) => x.tur === 'idare' && sahibi(st, i) === mk.s).length
    return zarToplami * (sayi === 2 ? 100 : 40)
  }
  return 0
}
export function servet(st, id) {
  const o = oyuncuAl(st, id)
  let t = o?.para || 0
  for (const [k, mk] of Object.entries(st.mulk)) {
    if (mk.s !== id) continue
    const kare = KARELER[k]
    t += mk.ipotek ? kare.fiyat / 2 : kare.fiyat
    if (mk.ev) t += mk.ev * GRUPLAR[kare.grup].ev
  }
  return t
}

// ---- Yardımcılar (durumu değiştirir) ----
function sonrakiOyuncu(st) {
  const n = st.oyuncular.length
  for (let i = 1; i <= n; i++) {
    const j = (st.sira + i) % n
    if (!st.oyuncular[j].iflas) { st.sira = j; break }
  }
  st.adim = 'zar'
  st.cift = 0
  st.bekleyen = null
}
function paraVer(st, id, miktar) {
  const o = oyuncuAl(st, id)
  if (o) o.para += miktar
}
// Ödeme: yetmiyorsa borç durumu açılır, para alınmaz; oyuncu ev satar / ipotek eder ve öder
// ya da iflas eder. alacakli null ise banka.
function ode(st, id, alacakli, miktar, neden) {
  const o = oyuncuAl(st, id)
  if (miktar <= 0 || !o) return true
  if (o.para >= miktar) {
    o.para -= miktar
    if (alacakli) paraVer(st, alacakli, miktar)
    return true
  }
  st.borc = {kim: id, alacakli, miktar, neden, sonraki: st.adim}
  st.adim = 'borc'
  logla(st, `${o.ad} ${tl(miktar)} ödemeli ama parası yetmiyor (${neden}).`)
  return false
}
function kafeseGonder(st, o) {
  o.konum = KAFES_KARESI
  o.kafes = 1
  st.cift = 0
  logla(st, `${o.ad} kafese girdi! 🐒🔒`)
  st.efekt = 'kafes'
}
function ilerle(st, o, yeni, baslangictanGecebilir = true) {
  if (baslangictanGecebilir && yeni < o.konum) {
    o.para += BASLANGIC_ODULU
    logla(st, `${o.ad} Başlangıç'tan geçti, ${tl(BASLANGIC_ODULU)} aldı.`)
  }
  o.konum = yeni
}
function kartCek(st, deste) {
  const sira = st.desteler[deste]
  let no = sira.shift()
  sira.push(no)
  // Kafesten çıkış kartı oyuncudaysa desteden çekilmez, sıradakine geçilir.
  if (KARTLAR[deste][no].e.cikis && st.oyuncular.some(o => o.cikisKartlari?.includes(deste))) {
    no = sira.shift(); sira.push(no)
  }
  return no
}

// Oyuncu bir kareye geldi: kira, satın alma, kart, vergi...
function kareyeGeldi(st, o, kartla) {
  const k = o.konum, kare = KARELER[k]
  if (kare.tur === 'kafeseGir') return kafeseGonder(st, o)
  if (kare.tur === 'vergi') {
    logla(st, `${o.ad} ${kare.ad} ödedi: ${tl(kare.tutar)}.`)
    st.efekt = 'odeme'
    return ode(st, o.id, null, kare.tutar, kare.ad)
  }
  if (kare.tur === 'kart') {
    const no = kartCek(st, kare.deste), kart = KARTLAR[kare.deste][no]
    st.kart = {deste: kare.deste, no, kim: o.id}
    st.kartNo++
    logla(st, `${o.ad} ${kare.ad} çekti: “${kart.y}”`)
    return kartUygula(st, o, kare.deste, kart.e)
  }
  if (satilabilir(k)) {
    const s = sahibi(st, k)
    if (!s) { st.bekleyen = {tur: 'satin', kare: k}; return }
    if (s === o.id) return
    const sahip = oyuncuAl(st, s)
    if (st.mulk[k].ipotek) { logla(st, `${kare.ad} ipotekli, kira yok.`); return }
    if (sahip?.iflas) return
    const kira = kiraHesapla(st, k, st.zar[0] + st.zar[1], kartla)
    logla(st, `${o.ad}, ${ek(sahip.ad, 'a')} ${kare.ad} kirası ödedi: ${tl(kira)}.`)
    st.efekt = 'odeme'
    return ode(st, o.id, s, kira, kare.ad + ' kirası')
  }
}

function kartUygula(st, o, deste, e) {
  st.efekt = 'kart'
  if (e.git !== undefined) { ilerle(st, o, e.git); return kareyeGeldi(st, o) }
  if (e.havalimani) {
    let k = o.konum
    do k = (k + 1) % 40; while (KARELER[k].tur !== 'havalimani')
    ilerle(st, o, k)
    return kareyeGeldi(st, o, true)
  }
  if (e.geri) { o.konum = (o.konum + 40 - e.geri) % 40; return kareyeGeldi(st, o) }
  if (e.kafes) return kafeseGonder(st, o)
  if (e.cikis) { (o.cikisKartlari ||= []).push(deste); return }
  if (e.para > 0) { o.para += e.para; st.efekt = 'para'; return }
  if (e.para < 0) return ode(st, o.id, null, -e.para, 'kart')
  if (e.tamir) {
    let ev = 0, otel = 0
    for (const mk of Object.values(st.mulk)) if (mk.s === o.id) { if (mk.ev === 5) otel++; else ev += mk.ev || 0 }
    const t = ev * e.tamir[0] + otel * e.tamir[1]
    if (t) logla(st, `${o.ad} tamir için ${tl(t)} ödüyor.`)
    return ode(st, o.id, null, t, 'tamir')
  }
  if (e.herkese) {
    const digerleri = st.oyuncular.filter(x => x.id !== o.id && !x.iflas)
    const t = e.herkese * digerleri.length
    if (o.para >= t) { o.para -= t; for (const x of digerleri) x.para += e.herkese; return }
    return ode(st, o.id, null, t, 'herkese ödeme')  // yetmezse bankaya borç gibi işler
  }
  if (e.herkesten) {
    for (const x of st.oyuncular) {
      if (x.id === o.id || x.iflas) continue
      const al = Math.min(Math.max(x.para, 0), e.herkesten)
      x.para -= al
      o.para += al
    }
    st.efekt = 'para'
  }
}

function hareketEt(st, o, toplam) {
  ilerle(st, o, (o.konum + toplam) % 40)
  st.hareket = {kim: o.id, adim: toplam, no: (st.hareket?.no || 0) + 1}
  kareyeGeldi(st, o)
}

function turSonu(st, o) {
  // Bekleyen satın alma ya da borç varsa tur bitmez; yoksa çift attıysa tekrar atar.
  if (st.adim === 'borc' || st.bekleyen) return
  if (st.cift > 0 && o.kafes === 0 && !o.iflas) st.adim = 'zar'
  else st.adim = 'bitir'
}

function iflasEt(st, id) {
  const o = oyuncuAl(st, id)
  if (!o || o.iflas) return
  const alacakli = st.borc?.kim === id ? st.borc.alacakli : null
  const a = alacakli && oyuncuAl(st, alacakli)
  let nakit = Math.max(o.para, 0)
  for (const [k, mk] of Object.entries(st.mulk)) {
    if (mk.s !== id) continue
    const kare = KARELER[k]
    if (mk.ev) nakit += mk.ev * GRUPLAR[kare.grup].ev / 2
    mk.ev = 0
    if (a) mk.s = alacakli
    else delete st.mulk[k]
  }
  if (a) {
    a.para += nakit
    for (const d of o.cikisKartlari || []) (a.cikisKartlari ||= []).push(d)
  }
  o.para = 0
  o.cikisKartlari = []
  o.iflas = true
  logla(st, `${o.ad} iflas etti${a ? `, her şeyi ${ek(a.ad, 'a')} kaldı` : ''}. 💸`)
  const kalan = st.oyuncular.filter(x => !x.iflas)
  if (st.borc?.kim === id) st.borc = null
  if (kalan.length <= 1) {
    st.faz = 'bitti'
    st.kazanan = kalan[0]?.id || null
    if (kalan[0]) logla(st, `🏆 ${kalan[0].ad} kazandı!`)
    return
  }
  if (siradaki(st).id === id) sonrakiOyuncu(st)
}

// ---- İstekleri uygula (sadece masa sahibinde çalışır) ----
// Döner: hata metni ya da null. st yerinde değişir.
export function uygula(st, kim, i) {
  st.efekt = null
  const o = oyuncuAl(st, kim)
  if (st.faz === 'lobi') {
    if (i.t === 'otur') {
      if (o) { if (i.piyon && !st.oyuncular.some(x => x.piyon === i.piyon && x.id !== kim)) o.piyon = i.piyon; if (i.ad) o.ad = String(i.ad).slice(0, 24); if (i.renk) o.renk = i.renk; return null }
      if (st.oyuncular.length >= MAX_OYUNCU) return 'Masa dolu'
      const bos = PIYONLAR.find(p => !st.oyuncular.some(x => x.piyon === p))
      const piyon = PIYONLAR.includes(i.piyon) && !st.oyuncular.some(x => x.piyon === i.piyon) ? i.piyon : bos
      st.oyuncular.push({id: kim, ad: String(i.ad || 'Biri').slice(0, 24), renk: i.renk || '#888', piyon, para: BASLANGIC_PARASI, konum: 0, kafes: 0, cikisKartlari: [], iflas: false})
      return null
    }
    if (i.t === 'kalk') { st.oyuncular = st.oyuncular.filter(x => x.id !== kim); return null }
    if (i.t === 'baslat') {
      if (kim !== st.sahip) return 'Oyunu masa sahibi başlatır'
      if (st.oyuncular.length < 2) return 'En az 2 oyuncu gerekli'
      // Sırayı karıştır: kim önce başlayacak, zar belirlemiş gibi.
      const s = karistir(st.oyuncular.length)
      st.oyuncular = s.map(j => st.oyuncular[j])
      st.faz = 'oyun'
      st.sira = 0
      st.adim = 'zar'
      st.baslangic = Date.now()
      logla(st, `Oyun başladı! İlk sıra ${ek(st.oyuncular[0].ad, 'da')}. 🎲`)
      return null
    }
    return null
  }
  if (st.faz !== 'oyun') return null
  if (!o) return 'Oyuncu değilsin'
  if (o.iflas) return 'İflas ettin'
  const sirada = siradaki(st).id === kim

  switch (i.t) {
    case 'zar': {
      if (!sirada || st.adim !== 'zar') return 'Sıra sende değil'
      const a = zarAt(), b = zarAt()
      st.zar = [a, b]
      st.zarNo++
      st.efekt = 'zar'
      const cift = a === b
      if (o.kafes > 0) {
        if (cift) {
          // Kafesten çift atarak çıkan tekrar atmaz.
          o.kafes = 0
          st.cift = 0
          logla(st, `${o.ad} çift attı (${a}-${b}), kafesten çıktı!`)
          hareketEt(st, o, a + b)
          if (st.adim !== 'borc') st.adim = st.bekleyen ? 'karar' : 'bitir'
          return null
        }
        o.kafes++
        if (o.kafes > 3) {
          logla(st, `${o.ad} 3. denemede de çift atamadı (${a}-${b}), ${tl(KEFALET)} ödeyip çıkıyor.`)
          o.kafes = 0
          if (!ode(st, o.id, null, KEFALET, 'kafes cezası')) { st.borc.sonraki = 'kafesCikis'; st.borc.toplam = a + b; return null }
          hareketEt(st, o, a + b)
          st.adim = st.bekleyen ? 'karar' : st.adim === 'borc' ? 'borc' : 'bitir'
          return null
        }
        logla(st, `${o.ad} kafeste çift atamadı (${a}-${b}).`)
        st.adim = 'bitir'
        return null
      }
      if (cift) {
        st.cift++
        if (st.cift >= 3) {
          logla(st, `${o.ad} üst üste 3 çift attı, kafese! (${a}-${b})`)
          kafeseGonder(st, o)
          st.adim = 'bitir'
          return null
        }
      } else st.cift = 0
      logla(st, `${o.ad} ${a}-${b} attı${cift ? ' (çift!)' : ''}.`)
      hareketEt(st, o, a + b)
      if (st.bekleyen) st.adim = 'karar'
      else turSonu(st, o)
      return null
    }
    case 'satin': {
      if (!sirada || st.adim !== 'karar' || st.bekleyen?.tur !== 'satin') return 'Şu an satın alamazsın'
      const k = st.bekleyen.kare, f = fiyatAl(k)
      if (o.para < f) return 'Paran yetmiyor'
      o.para -= f
      st.mulk[k] = {s: kim, ev: 0, ipotek: false}
      st.bekleyen = null
      st.efekt = 'satin'
      logla(st, `${o.ad} ${ek(KARELER[k].ad, 'i')} satın aldı: ${tl(f)}.`)
      st.adim = 'zar'
      turSonu(st, o)
      return null
    }
    case 'gec': {
      if (!sirada || st.adim !== 'karar') return null
      logla(st, `${o.ad} ${KARELER[st.bekleyen?.kare]?.ad || ''} almadı.`)
      st.bekleyen = null
      st.adim = 'zar'
      turSonu(st, o)
      return null
    }
    case 'bitir': {
      if (!sirada || st.adim !== 'bitir') return 'Önce zar at'
      sonrakiOyuncu(st)
      return null
    }
    case 'kefalet': {
      if (!sirada || st.adim !== 'zar' || !o.kafes) return null
      if (o.para < KEFALET) return 'Paran yetmiyor'
      o.para -= KEFALET
      o.kafes = 0
      st.efekt = 'odeme'
      logla(st, `${o.ad} ${tl(KEFALET)} kefalet ödeyip kafesten çıktı.`)
      return null
    }
    case 'kartKullan': {
      if (!sirada || st.adim !== 'zar' || !o.kafes || !o.cikisKartlari?.length) return null
      o.cikisKartlari.shift()
      o.kafes = 0
      logla(st, `${o.ad} Kafesten Çıkış kartını kullandı.`)
      return null
    }
    case 'ev': case 'evSat': {
      const k = i.kare, mk = st.mulk[k], kare = KARELER[k]
      if (!mk || mk.s !== kim || kare?.tur !== 'mulk') return 'Senin mülkün değil'
      const g = grupKareleri(kare.grup), fiyat = GRUPLAR[kare.grup].ev
      if (i.t === 'ev') {
        if (!grubuTamam(st, kare.grup, kim)) return 'Önce bu rengin hepsine sahip ol'
        if (g.some(x => st.mulk[x].ipotek)) return 'Gruptaki ipotekli mülk var'
        if (mk.ev >= 5) return 'Zaten otel var'
        if (g.some(x => st.mulk[x].ev < mk.ev)) return 'Evleri eşit dağıtmalısın: önce diğerlerine kur'
        if (o.para < fiyat) return 'Paran yetmiyor'
        o.para -= fiyat
        mk.ev++
        st.efekt = 'insa'
        logla(st, `${o.ad} ${ek(kare.ad, 'a')} ${mk.ev === 5 ? 'otel' : mk.ev + '. evi'} kurdu.`)
      } else {
        if (!mk.ev) return 'Ev yok'
        if (g.some(x => st.mulk[x].ev > mk.ev)) return 'Önce evi çok olanlardan sat'
        mk.ev--
        o.para += fiyat / 2
        st.efekt = 'para'
        logla(st, `${o.ad} ${ek(kare.ad, 'dan')} bir ${mk.ev === 4 ? 'otel' : 'ev'} sattı (+${tl(fiyat / 2)}).`)
      }
      return null
    }
    case 'ipotek': case 'ipotekKaldir': {
      const k = i.kare, mk = st.mulk[k], kare = KARELER[k]
      if (!mk || mk.s !== kim) return 'Senin mülkün değil'
      if (i.t === 'ipotek') {
        if (mk.ipotek) return null
        if (kare.grup && grupKareleri(kare.grup).some(x => st.mulk[x]?.ev)) return 'Önce bu renkteki evleri sat'
        mk.ipotek = true
        o.para += kare.fiyat / 2
        st.efekt = 'para'
        logla(st, `${o.ad} ${ek(kare.ad, 'i')} ipotek etti (+${tl(kare.fiyat / 2)}).`)
      } else {
        if (!mk.ipotek) return null
        const t = Math.ceil(kare.fiyat / 2 * 1.1)
        if (o.para < t) return 'Paran yetmiyor'
        o.para -= t
        mk.ipotek = false
        st.efekt = 'odeme'
        logla(st, `${o.ad} ${ek(kare.ad, 'in')} ipoteğini kaldırdı (−${tl(t)}).`)
      }
      return null
    }
    case 'borcOde': {
      if (st.adim !== 'borc' || st.borc?.kim !== kim) return null
      if (o.para < st.borc.miktar) return 'Hâlâ yetmiyor: ev sat ya da ipotek et'
      o.para -= st.borc.miktar
      if (st.borc.alacakli) paraVer(st, st.borc.alacakli, st.borc.miktar)
      logla(st, `${o.ad} borcunu ödedi: ${tl(st.borc.miktar)}.`)
      const b = st.borc
      st.borc = null
      st.efekt = 'odeme'
      if (b.sonraki === 'kafesCikis') {
        st.adim = 'bitir'
        hareketEt(st, o, b.toplam)
        if (st.adim !== 'borc') st.adim = st.bekleyen ? 'karar' : 'bitir'
        return null
      }
      st.adim = b.sonraki === 'borc' ? 'bitir' : b.sonraki
      if (st.adim === 'karar' && !st.bekleyen) st.adim = 'bitir'
      if (st.adim === 'zar' || st.adim === 'bitir') turSonu(st, siradaki(st))
      return null
    }
    case 'iflas': {
      iflasEt(st, kim)
      return null
    }
    case 'takasTeklif': {
      const t = i.teklif
      const karsi = oyuncuAl(st, t?.kime)
      if (!karsi || karsi.iflas || karsi.id === kim) return 'Geçersiz oyuncu'
      if (st.takas) return 'Zaten bekleyen bir takas var'
      const temiz = x => ({para: Math.max(0, Math.floor(+x?.para || 0)), mulk: [...new Set((x?.mulk || []).map(Number))].filter(k => satilabilir(k)), kart: Math.max(0, Math.floor(+x?.kart || 0))})
      st.takas = {kimden: kim, kime: karsi.id, ver: temiz(t.ver), al: temiz(t.al), no: Date.now()}
      const hata = takasKontrol(st, st.takas)
      if (hata) { st.takas = null; return hata }
      logla(st, `${o.ad}, ${ek(karsi.ad, 'a')} takas teklif etti.`)
      return null
    }
    case 'takasCevap': {
      const t = st.takas
      if (!t) return null
      if (i.iptal && t.kimden === kim) { st.takas = null; logla(st, `${o.ad} takas teklifini geri çekti.`); return null }
      if (t.kime !== kim) return null
      if (!i.kabul) { st.takas = null; logla(st, `${o.ad} takası reddetti.`); return null }
      const hata = takasKontrol(st, t)
      if (hata) { st.takas = null; return hata }
      const a = oyuncuAl(st, t.kimden), b = oyuncuAl(st, t.kime)
      a.para += t.al.para - t.ver.para
      b.para += t.ver.para - t.al.para
      for (const k of t.ver.mulk) st.mulk[k].s = b.id
      for (const k of t.al.mulk) st.mulk[k].s = a.id
      for (let n = 0; n < t.ver.kart; n++) b.cikisKartlari.push(a.cikisKartlari.shift())
      for (let n = 0; n < t.al.kart; n++) a.cikisKartlari.push(b.cikisKartlari.shift())
      st.takas = null
      st.efekt = 'satin'
      logla(st, `🤝 ${a.ad} ile ${b.ad} takas yaptı.`)
      return null
    }
    case 'siraAtla': {
      // Sıradaki kişi çıktıysa masa sahibi sırayı geçebilir.
      if (kim !== st.sahip) return null
      if (st.adim === 'borc') return 'Borcu olan oyuncunun sırası geçilemez'
      logla(st, `${siradaki(st).ad} yok, sırası geçildi.`)
      st.bekleyen = null
      sonrakiOyuncu(st)
      return null
    }
    case 'bitirOyun': {
      if (kim !== st.sahip) return null
      st.faz = 'bitti'
      const sirali = st.oyuncular.filter(x => !x.iflas).sort((x, y) => servet(st, y.id) - servet(st, x.id))
      st.kazanan = sirali[0]?.id || null
      logla(st, `Oyun bitirildi. En zengin: ${sirali[0]?.ad} (${tl(servet(st, sirali[0]?.id))}). 🏆`)
      return null
    }
  }
  return null
}

function takasKontrol(st, t) {
  const a = oyuncuAl(st, t.kimden), b = oyuncuAl(st, t.kime)
  if (!a || !b) return 'Oyuncu yok'
  if (a.para < t.ver.para) return `${ek(a.ad, 'in')} parası yetmiyor`
  if (b.para < t.al.para) return `${ek(b.ad, 'in')} parası yetmiyor`
  if ((a.cikisKartlari?.length || 0) < t.ver.kart || (b.cikisKartlari?.length || 0) < t.al.kart) return 'Kart yok'
  for (const [kim, liste] of [[a.id, t.ver.mulk], [b.id, t.al.mulk]]) {
    for (const k of liste) {
      if (sahibi(st, k) !== kim) return 'Mülk artık onun değil'
      const g = KARELER[k].grup
      if (g && grupKareleri(g).some(x => st.mulk[x]?.ev)) return `${KARELER[k].ad}: önce bu renkteki evler satılmalı`
    }
  }
  if (!t.ver.para && !t.al.para && !t.ver.mulk.length && !t.al.mulk.length && !t.ver.kart && !t.al.kart) return 'Boş takas'
  return null
}
