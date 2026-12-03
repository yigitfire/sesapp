// Monkepoly: odadakilerle oynanan emlak ticareti kutu oyunu.
// Kurallar monkepoly-kurallar.js'de. Burada: tahta, ses efektleri, ağ (Trystero aksiyonları).
//
// Ağ: oyunu masa sahibinin uygulaması yürütür. Oyuncunun düğmeleri "istek" yollar (mpIstek);
// masa sahibi kurallara göre uygular, sürüm numarasını artırıp tüm durumu herkese yollar
// (mpDurum). Herkes son durumu bu bilgisayarda saklar: oyun saatlerce sürebilir, uygulama
// kapanıp açılsa da kalınan yerden devam edilir. Masa sahibi çıkarsa sıradaki çevrimiçi
// oyuncu masayı devralır.

import * as K from './monkepoly-kurallar.js'
const {KARELER, GRUPLAR, KARTLAR, PIYONLAR, tl, ek} = K

const DEPO = 'monkepoly'

export function monkepolyKur(o) {
  const {room, benimId, isimAl, renkAl, cevrimici, sesKaydi, rozetGuncelle} = o
  let st = null
  try { st = JSON.parse(localStorage.getItem(DEPO) || 'null') } catch {}
  if (st && (!st.id || !Array.isArray(st.oyuncular))) st = null
  let acik = false, secili = null, hata = '', sessiz = false
  try { sessiz = localStorage.getItem('monkepolySessiz') === '1' } catch {}

  // ---- Ağ ----
  const durumKanali = room.makeAction('mpDurum')
  const istekKanali = room.makeAction('mpIstek')
  const isteKanali = room.makeAction('mpIste')
  const hataKanali = room.makeAction('mpHata')

  const kaydet = () => { try { localStorage.setItem(DEPO, JSON.stringify(st)) } catch {} }
  const sahibiyim = () => st && st.sahip === benimId

  function yayinla(hedef) {
    if (!st) return
    durumKanali.send(st, hedef ? {target: hedef} : undefined).catch(() => {})
  }
  // Gelen durum: aynı oyunsa daha yeni sürüm, başka oyunsa daha yeni kurulan kabul edilir.
  function durumGeldi(yeni, kimden) {
    if (!yeni || typeof yeni !== 'object' || !yeni.id || !Array.isArray(yeni.oyuncular)) return
    if (st && yeni.id === st.id && yeni.v <= st.v) return
    if (st && yeni.id !== st.id && (yeni.olusturma || 0) < (st.olusturma || 0) && st.faz !== 'bitti') return
    // Sahte durum gönderilmesin: masa sahibinden ya da (sahip yokken) oyunculardan biri.
    const sahipVar = cevrimici().has(yeni.sahip)
    if (kimden !== yeni.sahip && (sahipVar || !yeni.oyuncular.some(x => x.id === kimden))) return
    const eski = st
    st = yeni
    kaydet()
    degisti(eski)
  }
  durumKanali.onMessage((v, {userId}) => durumGeldi(v, userId))
  isteKanali.onMessage((v, {peerId}) => { if (st) yayinla(peerId) })
  hataKanali.onMessage((v, {userId}) => { if (st && userId === st.sahip) hataGoster(String(v?.y || '').slice(0, 120)) })
  istekKanali.onMessage((v, {userId, peerId}) => {
    if (!sahibiyim() || !v || typeof v !== 'object') return
    const h = isle(userId, v)
    if (h) hataKanali.send({y: h}, {target: peerId}).catch(() => {})
  })

  // Masa sahibinde isteği uygular, yayınlar. Döner: hata metni.
  function isle(kim, istek) {
    const yeni = structuredClone(st)
    const h = K.uygula(yeni, kim, istek)
    if (h) return h
    yeni.v++
    const eski = st
    st = yeni
    kaydet()
    yayinla()
    degisti(eski)
    return null
  }
  function iste(istek) {
    hataGoster('')
    if (!st) return
    if (sahibiyim()) { const h = isle(benimId, istek); if (h) hataGoster(h); return }
    if (!cevrimici().has(st.sahip)) return hataGoster('Masa sahibi bağlı değil, masayı devralacak biri bekleniyor…')
    const hedef = Object.entries(room.getPeers()).filter(([, b]) => b?.userId === st.sahip).map(([p]) => p)
    istekKanali.send(istek, hedef.length ? {target: hedef} : undefined).catch(() => {})
  }

  function yeniMasa() {
    const eski = st
    st = K.yeniOyun(benimId, Math.random().toString(36).slice(2, 10))
    st.olusturma = Date.now()
    K.uygula(st, benimId, {t: 'otur', ad: isimAl(benimId), renk: renkAl(benimId)})
    kaydet()
    yayinla()
    degisti(eski)
  }

  // Masa sahibi yoksa: oyunculardan çevrimiçi olan ilk kişi masayı devralır.
  setInterval(() => {
    if (!st || st.faz === 'bitti' || st.sahip === benimId) return
    const online = cevrimici()
    if (online.has(st.sahip)) return
    const ilk = st.oyuncular.find(x => online.has(x.id) && !x.iflas)
    if (ilk?.id !== benimId) return
    const yeni = structuredClone(st)
    yeni.sahip = benimId
    yeni.v++
    yeni.log.push({z: Date.now(), y: `Masa ${ek(isimAl(benimId), 'a')} geçti.`})
    st = yeni
    kaydet()
    yayinla()
    degisti(null)
  }, 4000)
  // Odaya girince ya da biri gelince en son durumu iste.
  setTimeout(() => isteKanali.send({}).catch(() => {}), 1500)

  // ---- Ses efektleri (WebAudio ile üretilir) ----
  let sctx = null
  function ses(tur) {
    if (sessiz) return
    try {
      sctx ||= new AudioContext()
      sctx.resume?.()
      const t = sctx.currentTime, cik = sctx.createGain()
      cik.gain.value = .35
      cik.connect(sctx.destination)
      const ton = (f, bas, sure, tip = 'sine', ses = .5, f2) => {
        const os = sctx.createOscillator(), g = sctx.createGain()
        os.type = tip
        os.frequency.setValueAtTime(f, t + bas)
        if (f2) os.frequency.exponentialRampToValueAtTime(f2, t + bas + sure)
        g.gain.setValueAtTime(0, t + bas)
        g.gain.linearRampToValueAtTime(ses, t + bas + .008)
        g.gain.exponentialRampToValueAtTime(.001, t + bas + sure)
        os.connect(g).connect(cik)
        os.start(t + bas); os.stop(t + bas + sure + .02)
      }
      const gurultu = (bas, sure, frekans, ses = .5) => {
        const n = Math.floor(sctx.sampleRate * sure), b = sctx.createBuffer(1, n, sctx.sampleRate), d = b.getChannelData(0)
        for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2
        const k = sctx.createBufferSource(), f = sctx.createBiquadFilter(), g = sctx.createGain()
        k.buffer = b; f.type = 'bandpass'; f.frequency.value = frekans; f.Q.value = 1.2; g.gain.value = ses
        k.connect(f).connect(g).connect(cik)
        k.start(t + bas)
      }
      if (tur === 'zar') for (let i = 0; i < 7; i++) gurultu(i * .07 + Math.random() * .03, .05, 2500 + Math.random() * 2500, .9)
      else if (tur === 'adim') ton(700, 0, .06, 'triangle', .35)
      else if (tur === 'para') { ton(1318, 0, .12, 'square', .12); ton(1760, .09, .35, 'square', .12); gurultu(0, .15, 6000, .25) }
      else if (tur === 'odeme') { ton(660, 0, .12, 'triangle', .4); ton(440, .1, .25, 'triangle', .4) }
      else if (tur === 'satin') { [523, 659, 784, 1046].forEach((f, i) => ton(f, i * .07, .3, 'triangle', .35)) }
      else if (tur === 'insa') { gurultu(0, .08, 900, 1); gurultu(.12, .08, 900, 1); ton(196, 0, .15, 'square', .15) }
      else if (tur === 'kafes') { ton(110, 0, .5, 'square', .25, 70); gurultu(0, .3, 1800, .8); ton(1200, .05, .4, 'triangle', .15, 900) }
      else if (tur === 'kart') gurultu(0, .3, 3500, .6)
      else if (tur === 'sira') { ton(880, 0, .18, 'sine', .35); ton(1175, .15, .35, 'sine', .35) }
      else if (tur === 'kazandi') [523, 659, 784, 1046, 1318].forEach((f, i) => ton(f, i * .12, .5, 'triangle', .35))
    } catch {}
  }

  // ---- Arayüz ----
  const link = Object.assign(document.createElement('link'), {rel: 'stylesheet', href: 'monkepoly.css'})
  document.head.append(link)
  const kok = document.createElement('div')
  kok.id = 'mp'
  kok.innerHTML = `<div class="mpUst"><img src="logo.svg" alt=""><b>MONKEPOLY</b><span class="durum"></span><span class="bos"></span>
    <button class="sesBtn"></button><button class="yeniBtn">Yeni masa</button><button class="kapatBtn">Kapat ✕</button></div>
    <div class="mpGovde"><div class="mpTahtaKutu"><div class="mpTahta"></div></div><div class="mpYan"></div></div>`
  document.body.append(kok)
  const tahta = kok.querySelector('.mpTahta'), yan = kok.querySelector('.mpYan')
  kok.querySelector('.kapatBtn').onclick = () => kapat()
  kok.querySelector('.sesBtn').onclick = () => {
    sessiz = !sessiz
    try { localStorage.setItem('monkepolySessiz', sessiz ? '1' : '0') } catch {}
    sesDugmesi()
  }
  const sesDugmesi = () => { kok.querySelector('.sesBtn').textContent = sessiz ? '🔇 Ses kapalı' : '🔊 Ses açık' }
  sesDugmesi()
  kok.querySelector('.yeniBtn').onclick = () => {
    if (st && st.faz === 'oyun' && !confirmYerine('Süren oyun bitmeden yeni masa kurulsun mu? (Herkes için eski oyun kapanır)')) return
    yeniMasa()
  }
  // Onay: tarayıcı confirm() Tauri'de çalışmayabilir; iki kez basma ile onay.
  let onayBekleyen = 0
  function confirmYerine(metin) {
    if (Date.now() - onayBekleyen < 4000) { onayBekleyen = 0; return true }
    onayBekleyen = Date.now()
    hataGoster(metin + ' Onaylamak için tekrar bas.')
    return false
  }

  // Kare konumu (11x11 ızgara). Alt sıra sağdan sola, sol sütun aşağıdan yukarı, üst soldan
  // sağa, sağ sütun yukarıdan aşağı.
  function yer(k) {
    if (k <= 10) return {r: 11, c: 11 - k, yan: 'alt'}
    if (k <= 20) return {r: 11 - (k - 10), c: 1, yan: 'sol'}
    if (k <= 30) return {r: 1, c: k - 19, yan: 'ust'}
    return {r: k - 29, c: 11, yan: 'sag'}
  }
  // Kutu oyunu görünümü: emoji yerine düz çizim simgeler (siyah çizgi, az renk).
  const SVG = {
    ucak: '<svg viewBox="0 0 24 24"><path d="M12 1.8c.9 0 1.4 1 1.4 2.2v5l8 4.6v2.2l-8-2.5v4.8l2.3 1.8v1.7L12 20.6l-3.7 1v-1.7l2.3-1.8v-4.8l-8 2.5v-2.2l8-4.6V4c0-1.2.5-2.2 1.4-2.2z" fill="#151515"/></svg>',
    ampul: '<svg viewBox="0 0 24 24" fill="none" stroke="#151515" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.5a6.3 6.3 0 0 0-3.7 11.4c.7.6 1.1 1.3 1.1 2.1v.5h5.2V16c0-.8.4-1.5 1.1-2.1A6.3 6.3 0 0 0 12 2.5z" fill="#ffe14d"/><path d="M9.6 19h4.8M10.4 21.4h3.2M12 16.5v-4l-1.6-1.6M12 12.5l1.6-1.6"/></svg>',
    damla: '<svg viewBox="0 0 24 24"><path d="M12 2.2S5.2 10 5.2 14.6a6.8 6.8 0 0 0 13.6 0C18.8 10 12 2.2 12 2.2z" fill="#4aa8ef" stroke="#151515" stroke-width="1.5" stroke-linejoin="round"/><path d="M8.7 15.2a3.4 3.4 0 0 0 3.2 3.2" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>',
    muz: '<svg viewBox="0 0 32 24"><path d="M3.5 11.5c3.2 5.6 10.6 8.4 17.6 5.6 4-1.6 6.6-4.9 7.4-8.6l.3-1.9 1.1-1.2c.3-.4 0-.9-.5-.8l-1.8.5-.6.8c-.9 3.4-3.6 6-7.4 6.9-5.3 1.3-10.9-.5-14.6-3.3-.9-.6-1.9.9-1.5 2z" fill="#ffd93b" stroke="#151515" stroke-width="1.4" stroke-linejoin="round"/><path d="M8 14.2c3.4 2 8 2.6 12 .8" stroke="#c99a10" stroke-width="1.1" fill="none" stroke-linecap="round"/></svg>',
    elmas: '<svg viewBox="0 0 24 24"><path d="M6.2 4h11.6l4 5.2L12 21 2.2 9.2z" fill="#c5ecff" stroke="#151515" stroke-width="1.5" stroke-linejoin="round"/><path d="M2.2 9.2h19.6M9 4l3 5.2L15 4M7.6 9.2 12 21l4.4-11.8" fill="none" stroke="#151515" stroke-width="1"/></svg>',
    vergi: '<svg viewBox="0 0 24 24"><rect x="5.2" y="5.2" width="13.6" height="13.6" transform="rotate(45 12 12)" fill="#fff" stroke="#151515" stroke-width="1.6"/><path d="M10.4 7.5v9c2.6 0 4.4-1.6 4.6-4M8.6 11.2l5-1.9M8.6 13.6l5-1.9" fill="none" stroke="#151515" stroke-width="1.6" stroke-linecap="round"/></svg>',
    kilit: '<svg viewBox="0 0 24 24" fill="none" stroke="#151515" stroke-width="1.8" stroke-linejoin="round"><path d="M7.5 10.5V7.6a4.5 4.5 0 0 1 9 0v2.9"/><rect x="4.5" y="10.5" width="15" height="10.5" rx="1.6" fill="#f39a1e"/><circle cx="12" cy="15.2" r="1.5" fill="#151515" stroke="none"/><path d="M12 16v2.2"/></svg>',
    ok: '<svg viewBox="0 0 64 26"><path d="M2 13 18 2.2v6.6h43.5v8.4H18v6.6z" fill="#e2231a" stroke="#151515" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  }
  const kareEl = []
  for (let k = 0; k < 40; k++) {
    const kare = KARELER[k], y = yer(k), el = document.createElement('div')
    const kose = k % 10 === 0
    el.className = `mpKare ${y.yan}${kose ? ' mpKose' : ''} t-${kare.tur}`
    el.style.gridRow = y.r
    el.style.gridColumn = y.c
    el.dataset.k = k
    const yazi = (sinif, metin) => Object.assign(document.createElement('div'), {className: sinif, textContent: metin})
    const simge = html => { const d = document.createElement('div'); d.className = 'simge'; d.innerHTML = html; return d }
    if (kare.tur === 'kafes') {
      // Kafes köşesi: turuncu kafes içeride, kenarlarda "sadece ziyaret".
      const ic = document.createElement('div'); ic.className = 'kafesIc'
      ic.append(Object.assign(document.createElement('div'), {className: 'parmaklik', textContent: '🐒'}), yazi('ad', 'KAFES'))
      el.append(ic, yazi('ziyaret sol', 'SADECE'), yazi('ziyaret alt', 'ZİYARET'))
    } else if (kose) {
      const ic = document.createElement('div'); ic.className = 'ic'
      if (kare.tur === 'baslangic') ic.append(yazi('ust', `geçerken ${tl(K.BASLANGIC_ODULU)} al`), yazi('ad', 'BAŞLANGIÇ'), simge(SVG.ok))
      if (kare.tur === 'mola') ic.append(yazi('ad', 'MUZ'), simge(SVG.muz), yazi('ad', 'MOLASI'))
      if (kare.tur === 'kafeseGir') ic.append(yazi('ad', 'KAFESE'), simge(SVG.kilit), yazi('ad', 'GİR'))
      el.append(ic)
    } else {
      if (kare.tur === 'mulk') {
        const s = document.createElement('div')
        s.className = 'serit'
        s.style.background = GRUPLAR[kare.grup].renk
        el.append(s)
      }
      const ic = document.createElement('div'); ic.className = 'ic'
      let ad = (kare.kisa || kare.ad).toLocaleUpperCase('tr')
      let sg = null
      if (kare.tur === 'havalimani') { sg = SVG.ucak; ad = ad.replace(' HVL.', '') }
      if (kare.tur === 'idare') sg = kare.ad.startsWith('Elektrik') ? SVG.ampul : SVG.damla
      if (kare.tur === 'vergi') sg = kare.ad.startsWith('Lüks') ? SVG.elmas : SVG.vergi
      if (kare.tur === 'kart' && kare.deste === 'muz') sg = SVG.muz
      ic.append(yazi('ad', ad))
      if (kare.tur === 'kart' && kare.deste === 'surpriz') ic.append(yazi('simge soru', '?'))
      else if (sg) ic.append(simge(sg))
      let alt = ''
      if (kare.fiyat) alt = tl(kare.fiyat)
      if (kare.tur === 'vergi') alt = tl(kare.tutar) + ' öde'
      if (alt) ic.append(yazi('fiyat', alt))
      el.append(ic)
    }
    el.title = kare.ad
    el.onclick = () => { secili = secili === k ? null : k; ciz() }
    tahta.append(el)
    kareEl.push(el)
  }
  // Uzun adlar küçük karelere sığsın: taşan karenin yazısı adım adım küçültülür.
  function yazilariSigdir() {
    for (const el of kareEl) {
      const ic = el.querySelector('.ic, .kafesIc')
      if (!ic) continue
      ic.style.fontSize = ''
      const yazilar = [...el.querySelectorAll('.ad, .fiyat, .ust, .ziyaret')]
      const tasiyor = () => ic.scrollHeight > ic.clientHeight || yazilar.some(x => x.scrollWidth > x.clientWidth)
      for (let o = 1; o > .5 && tasiyor(); o -= .05) ic.style.fontSize = o.toFixed(2) + 'em'
    }
  }
  let sigdirBekliyor = false
  new ResizeObserver(() => {
    if (sigdirBekliyor) return
    sigdirBekliyor = true
    requestAnimationFrame(() => { sigdirBekliyor = false; if (acik) yazilariSigdir() })
  }).observe(tahta)
  // Ortadaki iki kart destesi (süs; çekilen kart ortada açılır).
  const desteler = document.createElement('div')
  desteler.className = 'mpDesteler'
  desteler.innerHTML = `<div class="mpDeste muz"><div class="simge">${SVG.muz}</div><b>MUZ KARTI</b></div><div class="mpDeste surpriz"><div class="soru">?</div><b>SÜRPRİZ</b></div>`
  const orta = document.createElement('div')
  orta.className = 'mpOrta'
  tahta.append(orta)
  const piyonKatmani = document.createElement('div')
  piyonKatmani.className = 'mpPiyonlar'
  tahta.append(piyonKatmani)

  // ---- Animasyon: zar döner, sonra piyon kare kare ilerler ----
  const gorunenKonum = new Map()   // oyuncu -> ekranda durduğu kare
  let zarGosterilen = st?.zarNo || 0, hareketGosterilen = st?.hareket?.no || 0, kartGosterilen = st?.kartNo || 0
  let animasyon = Promise.resolve(), zarDonuyor = false, kartAcik = null
  const bekle = ms => new Promise(r => setTimeout(r, ms))

  function degisti(eski) {
    if (!st) return ciz()
    const yeni = st
    const zarYeni = yeni.zarNo !== zarGosterilen && eski?.id === yeni.id
    const hareketYeni = yeni.hareket && yeni.hareket.no !== hareketGosterilen && eski?.id === yeni.id
    const kartYeni = yeni.kartNo !== kartGosterilen && eski?.id === yeni.id
    zarGosterilen = yeni.zarNo
    hareketGosterilen = yeni.hareket?.no
    kartGosterilen = yeni.kartNo
    const siraBende = yeni.faz === 'oyun' && K.siradaki(yeni)?.id === benimId && (!eski || K.siradaki(eski)?.id !== benimId || eski.faz !== 'oyun')
    animasyon = animasyon.then(async () => {
      if (zarYeni && acik) {
        zarDonuyor = true; ciz(); ses('zar')
        await bekle(650)
        zarDonuyor = false
      }
      // Piyonları kare kare yürüt (sadece zar/kartla ilerleyen; kafes vb. doğrudan atlar).
      const yurut = []
      for (const x of yeni.oyuncular) {
        const once = gorunenKonum.get(x.id)
        if (once === undefined || once === x.konum) { gorunenKonum.set(x.id, x.konum); continue }
        const ileri = (x.konum - once + 40) % 40
        const kafeseGitti = x.konum === K.KAFES_KARESI && x.kafes > 0
        if (acik && (zarYeni || kartYeni || hareketYeni) && !kafeseGitti) yurut.push([x.id, once, ileri])
        else gorunenKonum.set(x.id, x.konum)
      }
      ciz()
      for (const [id, once, ileri] of yurut) {
        for (let i = 1; i <= ileri; i++) {
          gorunenKonum.set(id, (once + i) % 40)
          piyonlariCiz(); ses('adim')
          await bekle(ileri > 12 ? 45 : 150)
        }
      }
      ciz()
      if (kartYeni && yeni.kart) { kartAcik = {...yeni.kart, z: Date.now()}; ses('kart'); ciz(); setTimeout(() => { if (kartAcik?.z && Date.now() - kartAcik.z > 5500) { kartAcik = null; ciz() } }, 6000) }
      const ef = yeni.efekt
      if (ef && ef !== 'zar' && ef !== 'kart' && acik) ses(ef)
      if (yeni.faz === 'bitti' && eski?.faz === 'oyun') ses('kazandi')
      if (siraBende) { ses('sira'); if (!acik) rozetGuncelle?.('Sıra sende!') }
    })
    rozetYaz()
  }

  function rozetYaz() {
    if (!st) return rozetGuncelle?.('')
    if (st.faz === 'lobi') return rozetGuncelle?.(`Masa açık · ${st.oyuncular.length} kişi`)
    if (st.faz === 'bitti') return rozetGuncelle?.('')
    const s = K.siradaki(st)
    rozetGuncelle?.(s?.id === benimId ? 'Sıra sende!' : `${st.oyuncular.filter(x => !x.iflas).length} kişi oynuyor`)
  }

  function hataGoster(h) {
    hata = h
    const el = yan.querySelector('.mpHata')
    if (el) el.textContent = h
  }

  function piyonlariCiz() {
    if (!st || st.faz === 'lobi') { piyonKatmani.replaceChildren(); return }
    const kutu = tahta.getBoundingClientRect()
    const grup = new Map()
    for (const x of st.oyuncular) {
      if (x.iflas) continue
      const k = gorunenKonum.has(x.id) ? gorunenKonum.get(x.id) : x.konum
      if (!gorunenKonum.has(x.id)) gorunenKonum.set(x.id, k)
      if (!grup.has(k)) grup.set(k, [])
      grup.get(k).push(x)
    }
    const var_ = new Set()
    for (const [k, liste] of grup) {
      const r = kareEl[k].getBoundingClientRect()
      liste.forEach((x, i) => {
        let el = piyonKatmani.querySelector(`[data-id="${CSS.escape(x.id)}"]`)
        if (!el) {
          el = document.createElement('div')
          el.className = 'mpPiyon'
          el.dataset.id = x.id
          piyonKatmani.append(el)
        }
        el.textContent = x.piyon
        el.style.borderColor = x.renk
        el.title = x.ad
        el.classList.toggle('siradaki', st.faz === 'oyun' && K.siradaki(st)?.id === x.id)
        const n = liste.length, aci = n > 1 ? (i / n) * Math.PI * 2 : 0, yaricap = n > 1 ? Math.min(r.width, r.height) * (k % 10 === 0 ? .14 : .22) : 0
        // Kafeste: içerideki turuncu kafeste; ziyaretçi: köşenin alt-sol kenarında.
        const kafeste = k === K.KAFES_KARESI && x.kafes, ziyaret = k === K.KAFES_KARESI && !x.kafes
        // Diğer köşelerde piyonlar yazının üstüne binmesin: köşenin tahta içine bakan ucuna.
        const IC_YON = {0: [-1, -1], 20: [1, 1], 30: [-1, 1]}
        const iy = IC_YON[k]
        const dx = kafeste ? r.width * .16 : ziyaret ? -r.width * .3 : iy ? iy[0] * r.width * .3 : 0
        const dy = kafeste ? -r.height * .16 : ziyaret ? r.height * .3 : iy ? iy[1] * r.height * .3 : 0
        const cx = r.left - kutu.left + r.width / 2 + dx + Math.cos(aci) * yaricap
        const cy = r.top - kutu.top + r.height / 2 + dy + Math.sin(aci) * yaricap 
        el.style.left = cx + 'px'
        el.style.top = cy + 'px'
        var_.add(x.id)
      })
    }
    for (const el of [...piyonKatmani.children]) if (!var_.has(el.dataset.id)) el.remove()
  }
  new ResizeObserver(() => { if (acik) piyonlariCiz() }).observe(tahta)

  const zarEl = n => {
    const d = document.createElement('div')
    d.className = 'mpZar' + (zarDonuyor ? ' donuyor' : '')
    const goster = zarDonuyor ? 1 + Math.floor(Math.random() * 6) : n
    const NOKTA = {1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8]}
    for (let i = 0; i < 9; i++) { const n2 = document.createElement('i'); if (NOKTA[goster].includes(i)) n2.style.visibility = 'visible'; d.append(n2) }
    return d
  }
  let zarCevirici = 0
  function dugme(metin, is, sinif = '', kisayol = '') {
    const b = document.createElement('button')
    b.className = sinif
    b.textContent = metin
    if (kisayol) b.append(Object.assign(document.createElement('kbd'), {textContent: kisayol}))
    b.onclick = is
    return b
  }

  // Ana düğme klavyeden: Boşluk = zar at / turu bitir, B = satın al, G = geç.
  let anaIs = null
  document.addEventListener('keydown', e => {
    if (!acik || e.target.closest?.('input, textarea')) return
    if (e.key === 'Escape') { if (kok.querySelector('.mpModal')) kok.querySelector('.mpModal').remove(); else if (secili !== null) { secili = null; ciz() } else kapat(); return }
    if (e.code === 'Space' && anaIs) { e.preventDefault(); anaIs() }
    if (e.key.toLowerCase() === 'b' && st?.adim === 'karar' && K.siradaki(st)?.id === benimId) iste({t: 'satin'})
    if (e.key.toLowerCase() === 'g' && st?.adim === 'karar' && K.siradaki(st)?.id === benimId) iste({t: 'gec'})
  })

  function ortaCiz() {
    orta.replaceChildren(desteler)
    const logo = document.createElement('div')
    logo.className = 'mpLogo'
    logo.innerHTML = '<img src="logo.svg" alt=""><span>MONKEPOLY</span>'
    anaIs = null
    if (!st) {
      orta.append(logo, Object.assign(document.createElement('div'), {className: 'mpSoz', textContent: 'Masada oyun yok'}))
      const d = document.createElement('div'); d.className = 'mpDugmeler'
      d.append(dugme('Yeni masa kur', yeniMasa, 'ana'))
      orta.append(d)
      return
    }
    if (st.faz === 'lobi') return lobiCiz(logo)
    if (st.faz === 'bitti') return bitisCiz(logo)
    orta.append(logo)
    const z = document.createElement('div'); z.className = 'mpZarlar'
    z.append(zarEl(st.zar[0]), zarEl(st.zar[1]))
    orta.append(z)
    clearInterval(zarCevirici)
    if (zarDonuyor) zarCevirici = setInterval(() => { if (!zarDonuyor) return clearInterval(zarCevirici); z.replaceChildren(zarEl(), zarEl()) }, 90)
    const s = K.siradaki(st), ben = K.oyuncuAl(st, benimId), benimSiram = s?.id === benimId
    const soz = document.createElement('div'); soz.className = 'mpSoz'
    const d = document.createElement('div'); d.className = 'mpDugmeler'
    if (st.adim === 'borc' && st.borc) {
      const b = st.borc, borclu = K.oyuncuAl(st, b.kim)
      soz.textContent = `${borclu?.ad} ${tl(b.miktar)} ödemeli (${b.neden}). Ev sat ya da ipotek et.`
      if (b.kim === benimId) {
        d.append(dugme(`Öde (${tl(b.miktar)})`, () => iste({t: 'borcOde'}), 'ana'))
        d.append(dugme('İflas et', () => { if (confirmYerine('Gerçekten iflas mı?')) iste({t: 'iflas'}) }, 'ikincil'))
      }
    } else if (benimSiram && !zarDonuyor) {
      if (st.adim === 'zar') {
        if (ben.kafes) {
          soz.textContent = `Kafestesin 🐒🔒 (${ben.kafes}. tur). Çift atarsan çıkarsın.`
          d.append(dugme('Çift dene', () => iste({t: 'zar'}), 'ana', 'Boşluk'))
          d.append(dugme(`Kefalet öde (${tl(K.KEFALET)})`, () => iste({t: 'kefalet'}), 'ikincil'))
          if (ben.cikisKartlari?.length) d.append(dugme('Çıkış kartını kullan', () => iste({t: 'kartKullan'}), 'ikincil'))
        } else {
          soz.textContent = st.cift ? 'Çift attın, bir daha at!' : 'Sıra sende!'
          d.append(dugme('Zar at', () => iste({t: 'zar'}), 'ana', 'Boşluk'))
        }
        anaIs = () => iste({t: 'zar'})
      } else if (st.adim === 'karar' && st.bekleyen?.tur === 'satin') {
        const k = st.bekleyen.kare, f = K.fiyatAl(k)
        soz.textContent = `${KARELER[k].ad} satılık: ${tl(f)}`
        const al = dugme(`Satın al`, () => iste({t: 'satin'}), 'ana', 'B')
        if (ben.para < f) { al.disabled = true; al.title = 'Paran yetmiyor: ipotek ya da ev satarak para bulabilirsin'; al.style.opacity = .5 }
        d.append(al, dugme('Alma', () => iste({t: 'gec'}), 'ikincil', 'G'))
        if (secili === null) secili = k
      } else if (st.adim === 'bitir') {
        soz.textContent = 'Ev kurabilir, takas yapabilir ya da turu bitirebilirsin.'
        d.append(dugme('Turu bitir', () => iste({t: 'bitir'}), 'ana', 'Boşluk'))
        anaIs = () => iste({t: 'bitir'})
      }
    } else {
      soz.textContent = zarDonuyor ? '🎲 …' : `Sıra ${ek(s?.ad, 'da')}${s?.kafes ? ' (kafeste)' : ''}`
      if (sahibiyim() && s && !cevrimici().has(s.id)) d.append(dugme(`${s.ad} yok, sırasını geç`, () => iste({t: 'siraAtla'}), 'ikincil'))
    }
    orta.append(soz, d)
    const son = document.createElement('div'); son.className = 'mpSonlar'
    for (const l of st.log.slice(-4)) son.append(Object.assign(document.createElement('div'), {textContent: l.y}))
    orta.append(son)
    if (kartAcik) {
      const kart = KARTLAR[kartAcik.deste]?.[kartAcik.no]
      if (kart) {
        const c = document.createElement('div')
        c.className = 'mpKart ' + kartAcik.deste
        c.innerHTML = `<h3></h3><p></p><small>Kapatmak için tıkla</small>`
        c.querySelector('h3').textContent = (kartAcik.deste === 'muz' ? '🍌 Muz Kartı' : '🎁 Sürpriz') + ' · ' + (K.oyuncuAl(st, kartAcik.kim)?.ad || '')
        c.querySelector('p').textContent = kart.y
        c.onclick = () => { kartAcik = null; ciz() }
        orta.append(c)
      }
    }
  }

  function lobiCiz(logo) {
    orta.append(logo)
    const l = document.createElement('div'); l.className = 'mpLobi'
    const masaSahibi = st.oyuncular.find(x => x.id === st.sahip)?.ad || isimAl(st.sahip)
    l.append(Object.assign(document.createElement('div'), {textContent: `${masaSahibi} masayı kurdu. Otur, piyonunu seç; masa sahibi başlatınca oyun başlar.`}))
    const koltuk = document.createElement('div'); koltuk.className = 'koltuklar'
    for (const x of st.oyuncular) {
      const k = document.createElement('div'); k.className = 'koltuk'
      k.style.outline = `3px solid ${x.renk}`
      k.append(Object.assign(document.createElement('div'), {className: 'pyn', textContent: x.piyon}), Object.assign(document.createElement('div'), {textContent: x.ad + (x.id === st.sahip ? ' 👑' : '')}))
      koltuk.append(k)
    }
    l.append(koltuk)
    const ben = K.oyuncuAl(st, benimId)
    if (ben) {
      const p = document.createElement('div'); p.className = 'piyonSec'
      for (const pi of PIYONLAR) {
        const b = document.createElement('button')
        b.textContent = pi
        b.classList.toggle('secili', ben.piyon === pi)
        b.disabled = st.oyuncular.some(x => x.piyon === pi && x.id !== benimId)
        b.onclick = () => iste({t: 'otur', piyon: pi})
        p.append(b)
      }
      l.append(p)
    }
    const d = document.createElement('div'); d.className = 'mpDugmeler'
    if (!ben) d.append(dugme('Masaya otur', () => iste({t: 'otur', ad: isimAl(benimId), renk: renkAl(benimId)}), 'ana'))
    else if (!sahibiyim()) d.append(dugme('Kalk', () => iste({t: 'kalk'}), 'ikincil'))
    if (sahibiyim()) {
      const b = dugme(`Oyunu başlat (${st.oyuncular.length} kişi)`, () => iste({t: 'baslat'}), 'ana')
      if (st.oyuncular.length < 2) { b.disabled = true; b.style.opacity = .5; b.title = 'En az 2 kişi' }
      d.append(b)
    }
    l.append(d)
    orta.append(l)
  }

  function bitisCiz(logo) {
    orta.append(logo)
    const b = document.createElement('div'); b.className = 'mpBitis'
    const kazanan = K.oyuncuAl(st, st.kazanan)
    b.append(Object.assign(document.createElement('div'), {className: 'kupa', textContent: '🏆'}))
    b.append(Object.assign(document.createElement('h2'), {textContent: kazanan ? `${kazanan.piyon} ${kazanan.ad} kazandı!` : 'Oyun bitti'}))
    const ol = document.createElement('ol')
    for (const x of [...st.oyuncular].sort((a, c) => (a.iflas - c.iflas) || K.servet(st, c.id) - K.servet(st, a.id)))
      ol.append(Object.assign(document.createElement('li'), {textContent: `${x.piyon} ${x.ad} — ${x.iflas ? 'iflas' : tl(K.servet(st, x.id))}`}))
    b.append(ol)
    const d = document.createElement('div'); d.className = 'mpDugmeler'
    d.append(dugme('Yeni masa kur', yeniMasa, 'ana'))
    b.append(d)
    orta.append(b)
  }

  function kareleriGuncelle() {
    for (let k = 0; k < 40; k++) {
      const el = kareEl[k], mk = st?.faz !== 'lobi' ? st?.mulk[k] : null
      el.classList.toggle('secili', secili === k)
      el.classList.toggle('ipotekli', !!mk?.ipotek)
      el.querySelector('.sahip')?.remove()
      el.querySelector('.sahipPiyon')?.remove()
      const s = el.querySelector('.serit')
      if (s) {
        s.replaceChildren()
        if (mk?.ev === 5) s.append(Object.assign(document.createElement('i'), {className: 'otel'}))
        else for (let i = 0; i < (mk?.ev || 0); i++) s.append(Object.assign(document.createElement('i'), {className: 'ev'}))
      }
      // Sahibi: karenin dış kenarında sahibinin renginde şerit ve küçük piyonu.
      const sahip = mk ? K.oyuncuAl(st, mk.s) : null
      el.title = KARELER[k].ad + (sahip ? ' · sahibi: ' + sahip.ad : '')
      if (sahip) {
        const r = Object.assign(document.createElement('div'), {className: 'sahip'})
        r.style.setProperty('--sahip', sahip.renk)
        el.append(r)
        const p = Object.assign(document.createElement('span'), {className: 'sahipPiyon', textContent: sahip.piyon})
        p.style.setProperty('--sahip', sahip.renk)
        el.querySelector('.fiyat')?.append(p)
      }
    }
  }

  function yanCiz() {
    yan.replaceChildren()
    const bolum = baslik => {
      const b = document.createElement('div'); b.className = 'mpBolum'
      b.append(Object.assign(document.createElement('h4'), {textContent: baslik}))
      yan.append(b)
      return b
    }
    if (st && st.faz !== 'lobi') {
      const b = bolum('Oyuncular')
      const online = cevrimici()
      for (const x of st.oyuncular) {
        const r = document.createElement('div')
        r.className = 'mpOyuncu' + (st.faz === 'oyun' && K.siradaki(st)?.id === x.id ? ' sirada' : '') + (x.iflas ? ' iflas' : '') + (online.has(x.id) ? '' : ' yok')
        const p = Object.assign(document.createElement('div'), {className: 'pyn', textContent: x.piyon}); p.style.borderColor = x.renk
        const y = document.createElement('div'); y.className = 'yazi'
        const mulkSayi = Object.values(st.mulk).filter(m => m.s === x.id).length
        y.append(Object.assign(document.createElement('b'), {textContent: x.ad + (x.id === benimId ? ' (sen)' : '') + (x.id === st.sahip ? ' 👑' : '')}),
          Object.assign(document.createElement('small'), {textContent: `${mulkSayi} mülk${x.kafes ? ' · 🔒 kafeste' : ''}${x.cikisKartlari?.length ? ' · 🎫 ' + x.cikisKartlari.length : ''}`}))
        r.append(p, y, Object.assign(document.createElement('div'), {className: 'para', textContent: tl(x.para)}))
        if (x.id !== benimId && !x.iflas && st.faz === 'oyun' && K.oyuncuAl(st, benimId) && !K.oyuncuAl(st, benimId).iflas) {
          r.title = 'Takas teklif etmek için tıkla'
          r.onclick = () => takasAc(x.id)
        }
        b.append(r)
      }
    }
    const h = Object.assign(document.createElement('div'), {className: 'mpHata', textContent: hata})
    yan.append(h)
    if (st?.takas) takasBildirimi(bolum('Takas'))
    if (secili !== null) bilgiCiz(bolum('Kare'))
    const ben = st && K.oyuncuAl(st, benimId)
    if (ben && st.faz === 'oyun') {
      const benimkiler = Object.keys(st.mulk).map(Number).filter(k => st.mulk[k].s === benimId).sort((a, c) => a - c)
      if (benimkiler.length) {
        const b = bolum('Mülklerin (tıkla: ev / ipotek)')
        const l = document.createElement('div'); l.className = 'mpMulkler'
        for (const k of benimkiler) {
          const kare = KARELER[k], bt = document.createElement('button')
          bt.textContent = kare.ad + (st.mulk[k].ev ? ` ${st.mulk[k].ev === 5 ? '🏨' : '🏠' + st.mulk[k].ev}` : '')
          bt.style.background = kare.grup ? GRUPLAR[kare.grup].renk : '#6b6b6b'
          bt.classList.toggle('ipotek', st.mulk[k].ipotek)
          bt.onclick = () => { secili = k; ciz() }
          l.append(bt)
        }
        b.append(l)
      }
    }
    if (st) {
      const b = bolum('Olanlar')
      const l = document.createElement('div'); l.className = 'mpLog'
      for (const x of [...st.log].reverse().slice(0, 40)) l.append(Object.assign(document.createElement('div'), {textContent: x.y}))
      b.append(l)
    }
    if (st && sahibiyim() && st.faz === 'oyun') {
      const b = bolum('Masa sahibi')
      const d = document.createElement('div'); d.className = 'mpBilgi'
      const dd = document.createElement('div'); dd.className = 'dugmeler'
      dd.append(dugme('Oyunu bitir (en zengin kazanır)', () => { if (confirmYerine('Oyun bitirilsin mi?')) iste({t: 'bitirOyun'}) }))
      d.append(dd); b.append(d)
    }
  }

  function bilgiCiz(b) {
    const k = secili, kare = KARELER[k], mk = st?.mulk[k]
    const d = document.createElement('div'); d.className = 'mpBilgi'
    const bas = Object.assign(document.createElement('div'), {className: 'baslik', textContent: kare.ad})
    bas.style.background = kare.grup ? GRUPLAR[kare.grup].renk : '#3b3b3b'
    d.append(bas)
    const t = document.createElement('table')
    const satir = (a, c, simdi) => { const r = t.insertRow(); if (simdi) r.className = 'simdi'; r.insertCell().textContent = a; r.insertCell().textContent = c }
    if (kare.tur === 'mulk') {
      satir('Fiyat', tl(kare.fiyat))
      satir('Kira', tl(kare.kira[0]), mk && !mk.ev)
      satir('Rengin hepsi sendeyse', tl(kare.kira[0] * 2))
      for (let i = 1; i <= 4; i++) satir(`${i} ev`, tl(kare.kira[i]), mk?.ev === i)
      satir('Otel', tl(kare.kira[5]), mk?.ev === 5)
      satir('Ev / otel fiyatı', tl(GRUPLAR[kare.grup].ev))
      satir('İpotek değeri', tl(kare.fiyat / 2))
    } else if (kare.tur === 'havalimani') {
      satir('Fiyat', tl(kare.fiyat))
      ;[1, 2, 3, 4].forEach(n => satir(`${n} havalimanı`, tl(250 * 2 ** (n - 1))))
      satir('İpotek değeri', tl(kare.fiyat / 2))
    } else if (kare.tur === 'idare') {
      satir('Fiyat', tl(kare.fiyat))
      satir('1 idare', 'zar × 40')
      satir('2 idare', 'zar × 100')
      satir('İpotek değeri', tl(kare.fiyat / 2))
    } else {
      const ACIKLAMA = {baslangic: `Her geçişte ${tl(K.BASLANGIC_ODULU)} al.`, kafes: 'Kafese giren burada bekler; ziyaretçiler sadece bakar.',
        mola: 'Dinlen, bir muz ye. Bir şey olmaz.', kafeseGir: 'Doğruca kafese!', kart: 'Desteden bir kart çek.', vergi: `${tl(kare.tutar)} öde.`}
      d.append(Object.assign(document.createElement('div'), {textContent: ACIKLAMA[kare.tur] || ''}))
    }
    if (t.rows.length) d.append(t)
    if (mk) {
      const sahip = K.oyuncuAl(st, mk.s)
      d.append(Object.assign(document.createElement('div'), {textContent: `Sahibi: ${sahip?.piyon || ''} ${sahip?.ad || '?'}${mk.ipotek ? ' · ipotekli' : ''}`, style: 'margin-top:6px;font-size:13px'}))
      if (mk.s === benimId && st.faz === 'oyun') {
        const dd = document.createElement('div'); dd.className = 'dugmeler'
        if (kare.tur === 'mulk') {
          const ev = GRUPLAR[kare.grup].ev
          if (!K.grubuTamam(st, kare.grup, benimId)) d.append(Object.assign(document.createElement('div'), {textContent: 'Ev kurmak için bu rengin hepsine sahip olmalısın.', style: 'margin-top:4px;font-size:12px;opacity:.7'}))
          else if (mk.ev < 5) dd.append(dugme(`${mk.ev === 4 ? 'Otel' : 'Ev'} kur (${tl(ev)})`, () => iste({t: 'ev', kare: k})))
          if (mk.ev > 0) dd.append(dugme(`${mk.ev === 5 ? 'Oteli' : 'Ev'} sat (+${tl(ev / 2)})`, () => iste({t: 'evSat', kare: k})))
        }
        if (!mk.ipotek) dd.append(dugme(`İpotek et (+${tl(kare.fiyat / 2)})`, () => iste({t: 'ipotek', kare: k})))
        else dd.append(dugme(`İpoteği kaldır (−${tl(Math.ceil(kare.fiyat / 2 * 1.1))})`, () => iste({t: 'ipotekKaldir', kare: k})))
        d.append(dd)
      }
    }
    b.append(d)
  }

  // ---- Takas ----
  function takasAc(kime) {
    const karsi = K.oyuncuAl(st, kime), ben = K.oyuncuAl(st, benimId)
    if (!karsi || !ben) return
    const m = document.createElement('div'); m.className = 'mpModal'
    const kutu = document.createElement('div'); kutu.className = 'kutu'
    kutu.append(Object.assign(document.createElement('h3'), {textContent: `${karsi.piyon} ${karsi.ad} ile takas`}))
    const iki = document.createElement('div'); iki.className = 'iki'
    const taraf = (oyuncu, baslik) => {
      const t = document.createElement('div'); t.className = 'taraf'
      t.append(Object.assign(document.createElement('b'), {textContent: baslik}))
      const evli = g => K.grupKareleri(g).some(x => st.mulk[x]?.ev)
      for (const k of Object.keys(st.mulk).map(Number).filter(k => st.mulk[k].s === oyuncu.id).sort((a, c) => a - c)) {
        const kare = KARELER[k], l = document.createElement('label')
        const c = Object.assign(document.createElement('input'), {type: 'checkbox', value: k})
        if (kare.grup && evli(kare.grup)) { c.disabled = true; l.title = 'Bu renkte ev var' }
        const r = document.createElement('span'); r.className = 'renk'; r.style.background = kare.grup ? GRUPLAR[kare.grup].renk : '#777'
        l.append(c, r, kare.ad + (st.mulk[k].ipotek ? ' (ipotekli)' : ''))
        t.append(l)
      }
      const p = Object.assign(document.createElement('input'), {type: 'number', min: 0, max: oyuncu.para, step: 100, placeholder: `Para (en çok ${tl(oyuncu.para)})`})
      t.append(p)
      let kart = null
      if (oyuncu.cikisKartlari?.length) {
        const l = document.createElement('label')
        kart = Object.assign(document.createElement('input'), {type: 'checkbox'})
        l.append(kart, 'Kafesten Çıkış kartı')
        t.append(l)
      }
      return {t, al: () => ({para: +p.value || 0, mulk: [...t.querySelectorAll('input[type=checkbox][value]:checked')].map(c => +c.value), kart: kart?.checked ? 1 : 0})}
    }
    const a = taraf(ben, 'Sen veriyorsun'), b = taraf(karsi, `${karsi.ad} veriyor`)
    iki.append(a.t, b.t)
    kutu.append(iki)
    const alt = document.createElement('div'); alt.className = 'alt'
    alt.append(dugme('Vazgeç', () => m.remove()), dugme('Teklif et', () => {
      iste({t: 'takasTeklif', teklif: {kime, ver: a.al(), al: b.al()}})
      m.remove()
    }, 'ana'))
    kutu.append(alt)
    m.append(kutu)
    m.onclick = e => { if (e.target === m) m.remove() }
    kok.append(m)
  }
  function takasBildirimi(b) {
    const t = st.takas, a = K.oyuncuAl(st, t.kimden), c = K.oyuncuAl(st, t.kime)
    const yaz = x => [...x.mulk.map(k => KARELER[k].ad), x.para ? tl(x.para) : '', x.kart ? 'Çıkış kartı' : ''].filter(Boolean).join(', ') || 'hiçbir şey'
    const d = document.createElement('div'); d.className = 'mpBilgi'
    d.append(Object.assign(document.createElement('div'), {textContent: `${a.ad} veriyor: ${yaz(t.ver)}`}),
      Object.assign(document.createElement('div'), {textContent: `${c.ad} veriyor: ${yaz(t.al)}`}))
    const dd = document.createElement('div'); dd.className = 'dugmeler'
    if (t.kime === benimId) dd.append(dugme('Kabul et 🤝', () => iste({t: 'takasCevap', kabul: true})), dugme('Reddet', () => iste({t: 'takasCevap', kabul: false})))
    else if (t.kimden === benimId) dd.append(Object.assign(document.createElement('span'), {textContent: 'Cevap bekleniyor… '}), dugme('Geri çek', () => iste({t: 'takasCevap', iptal: true})))
    d.append(dd)
    b.append(d)
  }

  function ciz() {
    if (!acik) return
    const durum = kok.querySelector('.mpUst .durum')
    durum.textContent = !st ? '' : st.faz === 'lobi' ? 'Masa kuruluyor' : st.faz === 'bitti' ? 'Oyun bitti' :
      `${Math.round((Date.now() - (st.baslangic || Date.now())) / 60e3)} dk · masa sahibi: ${K.oyuncuAl(st, st.sahip)?.ad || isimAl(st.sahip)}`
    kok.querySelector('.yeniBtn').hidden = !st || st.faz === 'lobi'
    kareleriGuncelle()
    ortaCiz()
    yanCiz()
    piyonlariCiz()
  }

  function ac() {
    acik = true
    kok.classList.add('acik')
    if (!st) isteKanali.send({}).catch(() => {})
    if (st) for (const x of st.oyuncular) gorunenKonum.set(x.id, x.konum)
    rozetYaz()
    ciz()
  }
  function kapat() {
    acik = false
    kok.classList.remove('acik')
    rozetYaz()
  }
  rozetYaz()
  // Odaya biri girince ona son durumu yolla (index.html'deki onPeerJoin çağırır).
  const kisiGeldi = peerId => { if (st) setTimeout(() => yayinla(peerId), 800) }
  return {ac, kapat, kisiGeldi, acikMi: () => acik}
}
